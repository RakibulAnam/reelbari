import { MAX_REEL_SEC, TRIAL_MAX_SEC } from "@/remotion/meta";
import type { SceneTimeline } from "@/remotion/schema";
import type { GenerateInput } from "./llm";

/** A project is a script draft until the user approves it; then it is a reel. */
export type ProjectStage = "script" | "approved";

/** Free rewrites per script, to keep AI costs bounded. */
export const MAX_REWRITES = 3;

/** Same settings as the first draft, plus the current script and what the user wants changed. */
export function rewriteInput(prompt: string, timeline: SceneTimeline, onTrial: boolean, feedback: string): GenerateInput {
  const total = timeline.scenes.reduce((sum, s) => sum + s.durationSec, 0);
  return {
    topic: prompt || timeline.title,
    template: timeline.template,
    aspectRatio: timeline.aspectRatio,
    language: timeline.language,
    voiceProvider: timeline.voice.provider,
    voiceId: timeline.voice.voiceId,
    // the length the script was written for, not the seconds it happens to run (a 13 s script of a 15 s reel
    // must not be rewritten to a 13 s budget, and shrink with every rewrite): the nearest step of the length slider
    targetSeconds: onTrial ? TRIAL_MAX_SEC : Math.min(MAX_REEL_SEC, Math.max(15, Math.round((total + 1) / 5) * 5)),
    revise: { previous: timeline, feedback },
  };
}
