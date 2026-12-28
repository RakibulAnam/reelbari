/**
 * Pure timing/dimension helpers with NO React/Remotion imports,
 * so server routes (credit checks, render jobs) can use them safely.
 */
import type { AspectRatio, Scene, SceneTimeline } from "./schema";

export const FPS = 30;
/** The length a free reel is written for. */
export const TRIAL_MAX_SEC = 30;
/** Voices run slower than the estimate (a 30 s story measured up to 42 s), so a story written for a free reel may finish. */
const TRIAL_FINISH_SEC = 45;
/** Where a free reel stops: after its ending when it was written for a free reel, at 30 s when it is a longer story. */
export function trialCapSec(t: SceneTimeline): number {
  const planned = t.script?.sections?.at(-1)?.end || t.scenes.reduce((a, s) => a + s.durationSec, 0);
  return planned <= TRIAL_MAX_SEC + 1 ? TRIAL_FINISH_SEC : TRIAL_MAX_SEC;
}
/** The longest reel anyone can ask for. Reels made before this limit still open and download at their own length. */
export const MAX_REEL_SEC = 70;
/** The most letters of a pasted text (it goes to the server as it is; a long one is told how long its film would be). */
export const MAX_PASTE = 40_000;
const TAIL_PADDING_SEC = 0.5;

export function getDimensions(aspect: AspectRatio) {
  return aspect === "9:16" ? { width: 1080, height: 1920 } : { width: 1920, height: 1080 };
}

/** A scene lasts as long as its voiceover (+ breathing room) or its configured duration, whichever is longer. */
export function sceneDurationInFrames(scene: Scene, fps = FPS): number {
  if (scene.exactSec && scene.audioDurationSec) return Math.max(9, Math.round(scene.exactSec * fps));
  const audio = scene.audioDurationSec ? scene.audioDurationSec + TAIL_PADDING_SEC : 0;
  return Math.max(Math.round(fps * 2), Math.round(Math.max(scene.durationSec, audio) * fps));
}

export function computeTimelineMeta(timeline: SceneTimeline, maxDurationSec: number | null) {
  const fps = timeline.fps ?? FPS;
  const sceneFrames = timeline.scenes.map((s) => sceneDurationInFrames(s, fps));
  const total = sceneFrames.reduce((a, b) => a + b, 0);
  const cap = maxDurationSec ? Math.round(maxDurationSec * fps) : Infinity;
  return {
    ...getDimensions(timeline.aspectRatio),
    fps,
    sceneFrames,
    durationInFrames: Math.max(1, Math.min(total, cap)),
  };
}

