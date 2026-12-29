import "server-only";
import type { Analysis } from "./director/analysis";
import { HttpError } from "./auth";
import OpenAI from "openai";
import type { Genre } from "./director/craft";
import { checkHarm, checkIdea, looksSensitive } from "./guard";
import { readInput, scriptFit, scriptSeconds, type InputAs } from "./director/plan";
import { inLine, queueFull } from "./draft-queue";
import { DeadlineError, RefusalError, analyzeRequest, generateTimeline, work, writeStory } from "./llm";
import { fitFilm, type Film } from "./script/film";
import { alreadyRead, changedDraft, filmDraft, ideaFilm, readPastedText, shorterFilm, tooManyWords } from "./script/pasted";
import { ideaLanguage, saidAsWritten } from "./script/write";
import { rewriteInput } from "./script";
import { spendAiCall } from "./usage";
import { MAX_REEL_SEC, TRIAL_MAX_SEC } from "../remotion/meta";
import type { Language, SceneTimeline, TemplateId } from "../remotion/schema";

/** Edge voices for the narrator, by language and the gender the analysis chose (the fallback when Gemini is off). */
export const NARRATOR: Record<Language, Record<"male" | "female", string>> = {
  bn: { female: "bn-BD-NabanitaNeural", male: "bn-BD-PradeepNeural" },
  en: { female: "en-US-AriaNeural", male: "en-US-GuyNeural" },
};

export type Composed = { kind: "draft"; timeline: SceneTimeline; source: string } | { kind: "question"; question: string };
export type DraftResult = Composed
  /** longer than the reel: what would be left out (nothing is, until the user agrees), or that it has to be shortened */
  | { kind: "long"; error: string; full: number; limit: number; canCut: boolean; /** the writer can make it fit */ canShorten: boolean; dropped: string[] };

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

export type DraftInput = {
  topic: string; template: TemplateId; language: Language; targetSeconds: number;
  /** script or idea, as the user saw it under the box and could switch */
  as?: InputAs;
  /** the longest reel this account may have (30 s on the free trial) */
  limit: number;
  /** the user agreed to leave out the lines they were shown, because the script is longer than `limit` */
  cutOk?: boolean;
  /** the user asked for the shorter version the writer makes */
  shortOk?: boolean;
};

/**
 * What the text is, and for a script how long its reel is. A script that does not fit is never shortened without a
 * yes: the user is told its length and decides. Free, so it runs before anything is counted or spent.
 */
export function settleInput(input: DraftInput): { as: InputAs; targetSeconds: number } {
  const reading = readInput(input.topic, input.as);
  if (reading.kind !== "script") return { as: "idea", targetSeconds: Math.min(input.limit, input.targetSeconds) };
  if (!reading.lines.length) throw new HttpError(422, "We found no spoken lines in this script. Write what is said, or what the story is about.");
  const fit = scriptFit(reading, input.limit);
  if (fit.tooManyPeople) throw new HttpError(422, "More than 6 people speak in this script. A reel holds at most 6: give some lines to the narrator or to fewer people.");
  if (!fit.fits && !(input.cutOk && fit.canCut)) throw new HttpError(409, `Your script takes about ${Math.round(fit.fullSeconds)} seconds to say, and this reel can be ${input.limit} seconds. ${fit.canCut ? "Shorten it, or agree to leave out the lines shown under the box." : "Please shorten it."}`);
  return { as: "script", targetSeconds: scriptSeconds(reading, fit, input.limit) };
}

/** `tag`: the id the project will be saved under, so this draft's model calls and cost can be read apart from others'.
 *  `ticket`: names this request's place in line, so the page can ask how many are ahead. */
export async function writeDraft(userId: string, input: DraftInput, opts: { tag?: string; ticket?: string } = {}): Promise<DraftResult> {
  const idea = checkIdea(input.topic);
  if (!idea.ok) throw new HttpError(422, idea.reason);
  const harm = checkHarm(input.topic);
  if (!harm.ok) throw new HttpError(422, harm.reason);
  if (input.template === "toon" && input.as !== "idea") {
    const long = (full: number, canCut = false, dropped: string[] = [], canShorten = false): DraftResult => ({ kind: "long", full: Math.round(full), limit: input.limit, canCut, canShorten, dropped: canCut ? dropped : [], error: `Your script takes about ${Math.round(full)} seconds to say, and this reel can be ${input.limit} seconds. ${canShorten ? "We can make it shorter for you." : "Please shorten it."}` });
    const many = tooManyWords(input.topic); if (many) return long(many / 2.5);
    let film = alreadyRead(input.topic);
    if (film === undefined) {
      if (queueFull()) throw new HttpError(503, "Very many people are writing scripts right now. Please try again in a few minutes.");
      await spendAiCall(userId, "draft"); film = await readFilm(input, opts);
    }
    if (!film) throw notFilmed(input.topic);
    // (the reading and what is written after it are one draft of the day's allowance)
    if (film.kind === "idea" && input.as !== "script") { const want = film.stated && film.stated >= 10 ? film.stated : input.targetSeconds; return written(await asked(input, opts, () => ideaFilm(input.topic, ideaLanguage(input.topic, input.language), Math.min(input.limit, want), input.limit))); }
    // "say my own words": an idea is told by the narrator as it is written
    if (film.kind === "idea") film = saidAsWritten(film, input.topic);
    if (!film.beats.length) throw new HttpError(422, "We found no spoken lines in this script. Write what is said, or what the story is about.");
    const fit = fitFilm(film, input.limit), whole = film; if (!fit.fits && input.shortOk) return written(await asked(input, opts, () => shorterFilm(input.topic, whole, input.limit)));
    if (!fit.fits && !(input.cutOk && fit.canCut)) return long(fit.full, fit.canCut, fit.dropped, true);
    return written(fit.film);
  }
  const settled = settleInput(input);
  if (queueFull()) throw new HttpError(503, "Very many people are writing scripts right now. Please try again in a few minutes.");
  await spendAiCall(userId, "draft");
  return composeDraft({ ...input, ...settled }, opts);
}

const written = (film: Film): DraftResult => ({ kind: "draft", source: "llm", timeline: filmDraft(film, NARRATOR) });
const readFilm = (input: DraftInput, opts: { tag?: string; ticket?: string }): Promise<Film | null> => asked(input, opts, () => readPastedText(input.topic, input.language));
/** One job of the reader or the writer: in line, on its own clock, its failures told in the user's terms. */
const asked = <T,>(input: DraftInput, opts: { tag?: string; ticket?: string }, job: () => Promise<T>): Promise<T> =>
  inLine(opts.ticket ?? crypto.randomUUID(), () => work({ budgetMs: DRAFT_BUDGET_MS, tag: opts.tag }, job)).catch((err: unknown) => {
    if (err instanceof RefusalError) throw notFilmed(input.topic); if (err instanceof HttpError) throw err;
    console.error("[draft] the reader or the writer failed:", err instanceof Error ? err.message : err);
    throw new HttpError(503, "The AI writer is not answering right now. Please try again in a minute.");
  });
/** A sensitive topic the model would not take is a "can't make", the same answer as a refusal, not "say it again". */
const notFilmed = (topic: string) => looksSensitive(topic)
  ? new HttpError(422, "We can't make a video about this. Describe a different story or topic.")
  : new HttpError(422, "We could not make a video from this. Describe the story or the topic you want.");

/** The AI part of a draft: in line, then with its own clock, which starts when its turn comes. */
export function composeDraft(input: { topic: string; template: TemplateId; language: Language; targetSeconds: number; as: InputAs; genres?: Genre[] }, opts: { tag?: string; ticket?: string } = {}): Promise<Composed> {
  return inLine(opts.ticket ?? crypto.randomUUID(), () => work({ budgetMs: DRAFT_BUDGET_MS, tag: opts.tag }, () => draft(input)));
}

async function draft(input: { topic: string; template: TemplateId; language: Language; targetSeconds: number; as: InputAs; genres?: Genre[] }): Promise<Composed> {
  // an idea goes to the cheap story models first; whatever they cannot do, the main models do from the start
  const cheap = await writeStory({ ...input, aspectRatio: "9:16", voiceProvider: "edge", voiceId: NARRATOR[input.language].female }).catch((err: unknown) => {
    if (err instanceof RefusalError) throw new HttpError(422, err.message);
    throw err;
  });
  if (cheap && !cheap.timeline) throw notFilmed(input.topic);
  if (cheap?.timeline) return { kind: "draft", source: "llm", timeline: { ...cheap.timeline, voice: { ...cheap.timeline.voice, voiceId: NARRATOR[input.language][narratorGender(cheap.analysis)] } } };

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
  if (!analysis.usable) throw notFilmed(input.topic);
  // a pasted script is made as it is: there is nothing to ask
  if (analysis.question && input.as !== "script") return { kind: "question", question: analysis.question };

  const { timeline, source } = await generateTimeline({
    ...input,
    aspectRatio: "9:16",
    voiceProvider: "edge",
    voiceId: NARRATOR[input.language][narratorGender(analysis)],
    analysis,
  }).catch((err: unknown) => {
    if (err instanceof RefusalError) throw new HttpError(422, err.message);
    throw err;
  });
  return { kind: "draft", timeline, source };
}

const narratorGender = (a: Analysis): "male" | "female" =>
  a.production.narrator?.gender === "male" || (!a.production.narrator && a.characters[0]?.gender === "male") ? "male" : "female";

/** The provider did not answer: no connection, a timeout, rate limited, or a server error (and no AI configured). */
function isOutage(err: unknown): boolean {
  if (err instanceof DeadlineError || err instanceof OpenAI.APIConnectionError) return true;
  if (err instanceof OpenAI.APIError) return err.status === undefined || err.status === 408 || err.status === 429 || err.status === 402 || err.status >= 500 || err.status === 401 || err.status === 403;
  const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err);
  return /abort|timed? ?out|ECONN|ENOTFOUND|EAI_AGAIN|fetch failed|socket|No AI provider|is busy for/i.test(msg);
}

/** A draft with the change its owner asks for: a film by the new writer, a story from the stock by the old one. */
export async function rewriteDraft(prompt: string, prev: SceneTimeline, onTrial: boolean, feedback: string, tag: string): Promise<{ timeline: SceneTimeline; source: string }> {
  return work({ budgetMs: DRAFT_BUDGET_MS, tag }, async () => {
    if (!prev.left) return generateTimeline(rewriteInput(prompt, prev, onTrial, feedback));
    const next = await changedDraft(prev, feedback, onTrial ? TRIAL_MAX_SEC : MAX_REEL_SEC, NARRATOR, prompt).catch((err: unknown) => {
      if (err instanceof RefusalError) throw new HttpError(422, "We can't make this change. Ask for something else.");
      console.error("[rewrite] the writer failed:", err instanceof Error ? err.message : err); throw new HttpError(503, "The AI writer is not answering right now. Please try again in a minute.");
    });
    if (!next) throw new HttpError(422, "The writer could not make this change. Say it in other words."); return { timeline: next, source: "llm" };
  });
}
