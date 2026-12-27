import type { SceneTimeline } from "../schema";
import { planEdits, withoutStitched } from "../edit";
import { computeTimelineMeta } from "../meta";
import { transitionInto, type TransitionPlan } from "../transitions";
import { ensureStaging } from "./direct";
import type { Quality } from "./quality";
import type { Shot, Staging } from "./types";
import { readToon, timedShots, toonHeld } from "../toon/plan";

/**
 * On a weak phone a whole picture stands for two or three frames. Which frame of a shot is on the screen at each of its frames:
 * every cut begins a picture of its own, and what is fast is drawn in full: a join, a whip or a crash of the camera, a blow, and the moment in
 * which the style's one full-rate layer runs. Pure: the preview and the finished video hold the same pictures.
 */
const FAST: Record<string, true> = { whip: true, crash: true };
const BLOWS = /^(?:hit|kick|slap|punch|slam|fall|throw|knock|shove|push|jump|drop)$/;
/** the stretches of a shot that are drawn frame by frame, [from, to) */
export function quickIn(t: SceneTimeline, index: number, dur: number, into: TransitionPlan | null, out: TransitionPlan | null, hold = 1): [number, number][] {
  const s = t.staging?.shots[index] as Shot | undefined, q: [number, number][] = [], fps = t.fps || 30, n = (sec: number) => Math.round(sec * fps);
  if (into) q.push([0, into.inFrames + 1]); if (out) q.push([dur - out.outFrames - 1, dur]);
  (s?.cam ?? []).forEach((k, i, all) => { const m = k.lens?.move; if (!m || !FAST[m.kind]) return; const a = k.t * dur, b = (all[i + 1]?.t ?? 1) * dur; q.push([Math.floor(a + (m.from ?? 0) * (b - a)), Math.ceil(a + (m.to ?? 1) * (b - a)) + 1]); });
  for (const a of s?.actions ?? []) if (BLOWS.test(a.kind)) q.push([Math.round(a.t * dur) - n(0.1), Math.round(a.t * dur) + n(0.34)]);
  return [...q, ...layerIn(t, index, dur, hold)];
}
type Own = { moves?: { t: number; d: number }[]; pages?: { panels?: { t: number }[] }[]; table?: { t: number; d: number; deg?: number; rush?: number }[]; pics?: { t: number; go?: [number, number]; notes?: { t: number }[] }[] };
/**
 * The one layer in which each director lives, while it runs fast (looks/direction/own): the lamp that jumps, a panel that slides in, the
 * table that turns, the notebook that is pushed along and the pen's marks. The drum, the turned cloth and the corner cameras are joins and cuts.
 */
const LAYER: Record<string, (o: Own, dur: number, hold: number) => [number, number][]> = {
  lightShadow: (o, n) => (o.moves ?? []).filter((m) => m.d * n <= 12).map((m) => [m.t * n, (m.t + m.d) * n + 1]),
  halftoneComic: (o, n, hold) => (hold > 2 ? [] : o.pages ?? []).flatMap((p) => ((p.panels?.length ?? 0) > 1 ? p.panels! : [])).map((p) => [p.t * n, p.t * n + 7]),
  clay: (o, n) => (o.table ?? []).filter((m) => m.rush || Math.abs(m.deg ?? 0) / Math.max(1, m.d * n) > 0.8).map((m) => [m.t * n, (m.t + m.d) * n + 1]),
  notebookDoodle: (o, n, hold) => (hold > 2 ? [] : o.pics ?? []).flatMap((p, i, all): [number, number][] => [...(i && p.go && all[i - 1].go && String(p.go) !== String(all[i - 1].go) ? [[p.t * n, p.t * n + 9] as [number, number]] : []), ...(p.notes ?? []).map((q): [number, number] => [q.t * n, q.t * n + 7])]),
};
function layerIn(t: SceneTimeline, index: number, dur: number, hold: number): [number, number][] {
  try {
    const own = (t.staging?.shots[index] as { own?: Record<string, Own> } | undefined)?.own?.[t.template], all = own && LAYER[t.template]?.(own, dur, hold).filter(([a, b]) => Number.isFinite(a) && b > a).map(([a, b]): [number, number] => [Math.max(0, Math.floor(a)), Math.min(dur, Math.ceil(b))]);
    // a shot that is never at rest would gain nothing: then it is held like the others
    return all && all.reduce((n, [a, b]) => n + b - a, 0) <= dur * 0.35 ? all : [];
  } catch { return []; }
}
const kept = new WeakMap<object, Map<string, number[]>>();
/** the drawn frame for each frame of the shot */
export function heldPicture(t: SceneTimeline, index: number, dur: number, q: Quality, into: TransitionPlan | null, out: TransitionPlan | null): number[] {
  let m = kept.get(t); if (!m) kept.set(t, (m = new Map())); const key = `${index}|${dur}|${q.picture}`, had = m.get(key); if (had) return had;
  // where a road runs past, ten pictures a second are a stutter; people who act bear it
  const ride = (t.staging?.shots[index] as Shot | undefined)?.travel, hold = ride && !/boat|nouka|raft|launch/.test(String(ride.carrier)) ? Math.min(2, q.picture) : q.picture;
  const quick = quickIn(t, index, dur, into, out, q.picture), cuts = new Set(((t.staging?.shots[index] as Shot | undefined)?.cam ?? []).map((k) => Math.max(0, Math.ceil(k.t * dur - 1e-6)))), all: number[] = [];
  let base = 0; for (let f = 0; f < dur; f++) { const fast = quick.some(([a, b]) => f >= a && f < b); if (fast || cuts.has(f)) base = f; all.push(base + Math.floor((f - base) / hold) * hold); }
  m.set(key, all); return all;
}
/**
 * The whole reel, for a device that makes the video: which picture is on the screen at each frame. A frame that shows the same one as the
 * frame before is never drawn (lib/render/device/draw.tsx).
 */
export function picturesOf(t0: SceneTimeline, maxDurationSec: number | null, q: Quality): number[] {
  const film = t0.template === "toon" ? readToon(t0.toon) : null; if (film) return toonHeld(timedShots(t0, film), computeTimelineMeta(t0, null).durationInFrames, q.picture).slice(0, computeTimelineMeta(t0, maxDurationSec).durationInFrames);
  const t = ensureStaging(t0), m = computeTimelineMeta(t, maxDurationSec), fps = t.fps || 30, all: number[] = [];
  const joins = withoutStitched(t.scenes.map((_, i) => transitionInto(t.staging as Staging | undefined, i, fps, m.sceneFrames, t.template)), planEdits(t, m.sceneFrames, fps));
  m.sceneFrames.forEach((dur, i) => { const from = all.length; if (q.picture < 2) for (let f = 0; f < dur; f++) all.push(from + f); else for (const f of heldPicture(t, i, dur, q, joins[i], joins[i + 1] ?? null)) all.push(from + f); });
  return all.slice(0, m.durationInFrames);
}
