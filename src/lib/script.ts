import { MAX_REEL_SEC, TRIAL_MAX_SEC } from "@/remotion/meta";
import type { SceneTimeline } from "@/remotion/schema";
import { readInput, scriptFit, scriptSeconds, type InputAs } from "./director/plan";
import type { GenerateInput } from "./llm";
import { readGenrePrompt } from "./stock/genres";

/** A project is a script draft until the user approves it; then it is a reel. */
export type ProjectStage = "script" | "approved";

/** Free rewrites per script, to keep AI costs bounded. */
export const MAX_REWRITES = 3;

/** What a script says, scene by scene: the page sends it with "make", so the reel is made from the script that was read. */
export const saidBy = (t: { scenes: { voiceover: string }[] }): string[] => t.scenes.map((s) => s.voiceover.trim());

/** A film made from a pasted text, written out plainly: "Name: words" and (what is seen). */
export const filmText = (t: SceneTimeline): string => t.scenes.map((s) => {
  const who = s.speaker ? t.characters.find((c) => c.id === s.speaker)?.name || (t.things ?? []).find((c) => c.id === s.speaker)?.what.match(/\(([^)]+)\)/)?.[1] || s.speaker : "";
  return [s.shot ? `(${s.shot.replace(/[()]/g, "").trim()})` : "", s.voiceover ? `${who ? `${who}: ` : ""}${s.voiceover}` : ""].filter(Boolean).join("\n");
}).filter(Boolean).join("\n");

/** Same settings as the first draft, plus the current script and what the user wants changed. */
export function rewriteInput(prompt: string, timeline: SceneTimeline, onTrial: boolean, feedback: string): GenerateInput {
  const total = timeline.scenes.reduce((sum, s) => sum + s.durationSec, 0);
  // a story made from chosen genres has no text of the user's: its own logline says what it is about
  const chosen = readGenrePrompt(prompt);
  const topic = (chosen ? timeline.production?.logline : timeline.left ? filmText(timeline) : prompt) || timeline.title, limit = onTrial ? TRIAL_MAX_SEC : MAX_REEL_SEC;
  // the draft says what the text was read as, so a rewrite reads it the same way
  const input = timeline.production?.input;
  const as: InputAs | undefined = input === "script" ? "script" : input ? "idea" : undefined;
  const reading = readInput(topic, as);
  return {
    as,
    topic,
    template: timeline.template,
    aspectRatio: timeline.aspectRatio,
    language: timeline.language,
    voiceProvider: timeline.voice.provider,
    voiceId: timeline.voice.voiceId,
    // the length the script was written for, not the seconds it happens to run (a 13 s script of a 15 s reel
    // must not be rewritten to a 13 s budget, and shrink with every rewrite): the nearest step of the length slider
    // (a pasted script's reel is as long as the script)
    targetSeconds: reading.kind === "script" ? scriptSeconds(reading, scriptFit(reading, limit), limit) : onTrial ? TRIAL_MAX_SEC : Math.min(MAX_REEL_SEC, Math.max(15, Math.round(((chosen && timeline.script?.sections.at(-1)?.end) || total + 1) / 5) * 5)),
    revise: { previous: timeline, feedback },
  };
}
