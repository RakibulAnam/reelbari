import type { SceneTimeline } from "../../remotion/schema";
import { MAX_REEL_SEC, sceneDurationInFrames } from "../../remotion/meta";

/** How far over its planned length a voiced reel may run before its silent time is tightened. */
const TOLERANCE = 1.05;
/** The shortest a scene is drawn (meta.ts never plays one under 2 s) */
const MIN_SCENE_SEC = 2;
const TAIL_SEC = 0.5;
/** every scene is rounded to whole frames: aim this much under the longest length, so the sum never ends over it */
const ROUNDING = 0.35;

/** The most a line is said faster: under this nobody hears it, over it a voice sounds hurried. */
export const MAX_HURRY = 1.12;
/** A recording that was already said faster carries it in its name, so a later change never hurries it twice. */
export const HURRIED = /-q\d{3}\.wav$/;

/**
 * How much faster the voices have to be said for a reel to end by the longest length allowed, once its silent time is
 * gone: 1 when it already does, never over MAX_HURRY. Only the maximum is worth this; a 30 s reel may run a little long.
 */
export function hurryFor(t: SceneTimeline): number {
  const over = playedSeconds(t) - Math.max(plannedSeconds(t) ?? 0, MAX_REEL_SEC) + ROUNDING;
  if (over <= ROUNDING) return 1;
  // only what a shorter recording really gives back: a line under the 2 s a scene lasts at least gives nothing
  const talk = t.scenes.reduce((n, s) => n + (s.audioUrl && s.audioDurationSec && !HURRIED.test(s.audioUrl) && s.audioDurationSec + TAIL_SEC > MIN_SCENE_SEC ? s.audioDurationSec : 0), 0);
  return talk <= 0 ? 1 : Math.min(MAX_HURRY, Math.ceil((talk / Math.max(talk * 0.5, talk - over)) * 100) / 100);
}

/** The reel's planned length: the end of the script's last section, when it has a timed script. */
export function plannedSeconds(t: SceneTimeline): number | null {
  const end = t.script?.sections?.at(-1)?.end;
  return typeof end === "number" && end > 0 ? end : null;
}

/** The length a timeline plays for, in seconds, as the renderer will time it. */
export function playedSeconds(t: SceneTimeline): number {
  const fps = t.fps || 30;
  return t.scenes.reduce((a, s) => a + sceneDurationInFrames(s, fps), 0) / fps;
}

/**
 * After voicing, a reel that runs past its planned length (a 30 s reel measured 34 to 42 s: the voices are slower than
 * the written estimate, and action beats keep their planned time on top) has its SILENT time tightened: each scene's
 * extra time beyond its voice (or the 2 s floor of a silent beat) is shortened in proportion, until the reel fits its
 * plan plus 5% or nothing silent is left to cut. Spoken words are never cut or sped up here. Pure.
 */
export function fitVoicedLength(t: SceneTimeline, target = plannedSeconds(t)): SceneTimeline {
  if (!target) return t;
  const played = playedSeconds(t);
  // the overrun allowance never takes a reel past the longest one allowed
  const over = played - Math.min(target * TOLERANCE, target > MAX_REEL_SEC ? target : MAX_REEL_SEC - ROUNDING);
  if (over <= 0.05) return t;
  const floorOf = (s: SceneTimeline["scenes"][number]) => Math.max(MIN_SCENE_SEC, s.audioDurationSec ? s.audioDurationSec + TAIL_SEC : 0);
  const slack = t.scenes.map((s) => Math.max(0, s.durationSec - floorOf(s)));
  const total = slack.reduce((a, b) => a + b, 0);
  if (total <= 0) return t;
  const k = Math.min(1, over / total);
  return { ...t, scenes: t.scenes.map((s, i) => (slack[i] > 0 ? { ...s, durationSec: Math.round((s.durationSec - slack[i] * k) * 100) / 100 } : s)) };
}
