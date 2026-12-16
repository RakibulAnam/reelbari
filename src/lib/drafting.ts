import "server-only";
import { HttpError } from "./auth";
import { checkIdea } from "./guard";
import { offlineAnalysis } from "./director/analysis";
import { analyzeRequest, generateTimeline } from "./llm";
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
export async function writeDraft(userId: string, input: { topic: string; template: TemplateId; language: Language; targetSeconds: number }): Promise<DraftResult> {
  const idea = checkIdea(input.topic);
  if (!idea.ok) throw new HttpError(422, idea.reason);
  await spendAiCall(userId, "draft");

  // the analysis failing is not the user's problem: write from a careful offline reading instead
  const analysis = await analyzeRequest(input).then((r) => r.analysis).catch((err: unknown) => {
    console.error("[draft] analysis failed, writing without it:", err instanceof Error ? err.message : err);
    return offlineAnalysis(input.topic);
  });
  if (!analysis.usable) throw new HttpError(422, "We could not make a video from this. Describe the story or the topic you want.");
  if (analysis.question) return { kind: "question", question: analysis.question };

  const gender: "male" | "female" = analysis.production.narrator?.gender === "male" || (!analysis.production.narrator && analysis.characters[0]?.gender === "male") ? "male" : "female";
  const { timeline, source } = await generateTimeline({
    ...input,
    aspectRatio: "9:16",
    voiceProvider: "edge",
    voiceId: NARRATOR[input.language][gender],
    analysis,
  });
  return { kind: "draft", timeline, source };
}
