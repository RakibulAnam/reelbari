import type { SceneTimeline } from "../../remotion/schema";
import { MAX_REEL_SEC, sceneDurationInFrames } from "../../remotion/meta";

/** How far over its planned length a voiced reel may run before its silent time is tightened. */
const TOLERANCE = 1.05;
/** The shortest a scene is drawn (meta.ts never plays one under 2 s) */
const MIN_SCENE_SEC = 2;
const TAIL_SEC = 0.5;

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
  const over = played - Math.min(target * TOLERANCE, Math.max(target, MAX_REEL_SEC));
  if (over <= 0.05) return t;
  const floorOf = (s: SceneTimeline["scenes"][number]) => Math.max(MIN_SCENE_SEC, s.audioDurationSec ? s.audioDurationSec + TAIL_SEC : 0);
  const slack = t.scenes.map((s) => Math.max(0, s.durationSec - floorOf(s)));
  const total = slack.reduce((a, b) => a + b, 0);
  if (total <= 0) return t;
  const k = Math.min(1, over / total);
  return { ...t, scenes: t.scenes.map((s, i) => (slack[i] > 0 ? { ...s, durationSec: Math.round((s.durationSec - slack[i] * k) * 100) / 100 } : s)) };
}
