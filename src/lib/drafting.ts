import "server-only";
import { HttpError } from "./auth";
import OpenAI from "openai";
import { checkHarm, checkIdea, looksSensitive } from "./guard";
import { DeadlineError, RefusalError, analyzeRequest, generateTimeline, work } from "./llm";
import { spendAiCall } from "./usage";
import type { Language, SceneTimeline, TemplateId } from "../remotion/schema";

/** Edge voices for the narrator, by language and the gender the analysis chose (the fallback when Gemini is off). */
const NARRATOR: Record<Language, Record<"male" | "female", string>> = {
  bn: { female: "bn-BD-NabanitaNeural", male: "bn-BD-PradeepNeural" },
  en: { female: "en-US-AriaNeural", male: "en-US-GuyNeural" },
};

export type DraftResult = { kind: "draft"; timeline: SceneTimeline; source: string } | { kind: "question"; question: string };

/**
 * From what the user typed to a script draft, the same way for the real app and the demo:
 * the free guard, the daily allowance, the analysis (which may ask one question back), then the writer.
 * The user chooses only the art style, the language and the length; voices come from the analysis.
 */
/** The whole draft (analysis, writer, doctor) must finish inside this, below the routes' maxDuration of 300 s; when
 *  it runs out, the AI calls stop and the starter draft is made instead. */
export const DRAFT_BUDGET_MS = Number(process.env.DRAFT_BUDGET_MS) || 240_000;
/** Making the reel (approve): the whole studio must finish inside this, below the route's maxDuration of 300 s, so
 *  the code fallbacks and the refund-on-failure still run before a host kills the function. */
export const APPROVE_BUDGET_MS = Math.min(Number(process.env.APPROVE_BUDGET_MS) || 240_000, 270_000);
/** The analysis gets at most this much of it, so the writer always has its turn. */
const ANALYSIS_BUDGET_MS = 100_000;

/**
 * The free harm guard on what a user asks to CHANGE (a script rewrite, a new version of a reel): the same check the
 * topic gets, so a harmless topic cannot carry a harmful request in through the change text. Call it before the AI
 * call is spent, so a blocked change uses up neither the day's allowance nor a rewrite or version.
 */
export function screenChange(feedback: string): void {
  if (!feedback.trim()) return;
  const harm = checkHarm(feedback);
  if (!harm.ok) throw new HttpError(422, harm.reason);
}

/** `tag`: the id the project will be saved under, so this draft's model calls and cost can be read apart from others'. */
export function writeDraft(userId: string, input: { topic: string; template: TemplateId; language: Language; targetSeconds: number }, opts: { tag?: string } = {}): Promise<DraftResult> {
  return work({ budgetMs: DRAFT_BUDGET_MS, tag: opts.tag }, () => draft(userId, input));
}

async function draft(userId: string, input: { topic: string; template: TemplateId; language: Language; targetSeconds: number }): Promise<DraftResult> {
  const idea = checkIdea(input.topic);
  if (!idea.ok) throw new HttpError(422, idea.reason);
  const harm = checkHarm(input.topic);
  if (!harm.ok) throw new HttpError(422, harm.reason);
  await spendAiCall(userId, "draft");

  // The analysis is also the model's read of whether this can be filmed at all. A refusal is a 422; if no model
  // read the text (provider down, junk answers), no draft is made from it: an offline draft of unread text could
  // put anything on screen.
  // Only a provider that did not answer (no connection, a timeout, a 429 or 5xx) is "try again later"; any other
  // failure (answers no code could read) is not something a retry will change.
  const analysis = await work({ budgetMs: ANALYSIS_BUDGET_MS }, () => analyzeRequest(input)).then((r) => r.analysis).catch((err: unknown) => {
    if (err instanceof RefusalError) throw new HttpError(422, err.message);
    console.error("[draft] analysis failed:", err instanceof Error ? err.message : err);
    if (isOutage(err)) throw new HttpError(503, "The AI writer is not answering right now. Please try again in a minute.");
    if (looksSensitive(input.topic)) throw new HttpError(422, "We can't make a video about this. Describe a different story or topic.");
    throw new HttpError(422, "The AI writer could not work out a video from this. Describe the story or the topic in other words.");
  });
  if (!analysis.usable) {
    // A sensitive topic the model would not take is a "can't make", the same answer as a refusal, not "say it again".
    if (looksSensitive(input.topic)) throw new HttpError(422, "We can't make a video about this. Describe a different story or topic.");
    throw new HttpError(422, "We could not make a video from this. Describe the story or the topic you want.");
  }
  if (analysis.question) return { kind: "question", question: analysis.question };

  const gender: "male" | "female" = analysis.production.narrator?.gender === "male" || (!analysis.production.narrator && analysis.characters[0]?.gender === "male") ? "male" : "female";
  const { timeline, source } = await generateTimeline({
    ...input,
    aspectRatio: "9:16",
    voiceProvider: "edge",
    voiceId: NARRATOR[input.language][gender],
    analysis,
  }).catch((err: unknown) => {
    if (err instanceof RefusalError) throw new HttpError(422, err.message);
    throw err;
  });
  return { kind: "draft", timeline, source };
}

/** The provider did not answer: no connection, a timeout, rate limited, or a server error (and no AI configured). */
function isOutage(err: unknown): boolean {
  if (err instanceof DeadlineError || err instanceof OpenAI.APIConnectionError) return true;
  if (err instanceof OpenAI.APIError) return err.status === undefined || err.status === 408 || err.status === 429 || err.status >= 500 || err.status === 401 || err.status === 403;
  const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err);
  return /abort|timed? ?out|ECONN|ENOTFOUND|EAI_AGAIN|fetch failed|socket|No AI provider/i.test(msg);
}
