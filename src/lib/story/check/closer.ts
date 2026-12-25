import type { SceneTimeline } from "../../../remotion/schema";
import type { Shot, Staging } from "../../../remotion/stage/types";
import { clockOf } from "../recut";
import type { Fault, Rec, Seen, Told } from "../types";
import { eye, type EyeKind, type EyeSays } from "./eye";

/**
 * The cheapest cure for a deed nobody sees: another picture of it. The set-up that is up at the word of the deed stays until it is
 * done, with everybody and everything it is about in it, and as near as hand and thing need. Nothing is staged anew.
 */
type Cam = Shot["cam"][number];
type Way = { share: number; yaw?: number; pitch?: number; /** the doer and what is in the hands, nothing else */ alone?: true };
/** wide with air first, near only for a small thing or a face that is not read otherwise, everybody for somebody who was left out, from the side for what is covered */
const NEAR: readonly Way[] = [{ share: 0.62 }, { share: 0.74, alone: true }, { share: 0.74, alone: true, yaw: 35 }, { share: 0.74, alone: true, yaw: -35 }, { share: 0.95, alone: true }];
const ALL: readonly Way[] = [{ share: 0.42 }, { share: 0.55 }, { share: 0.36, yaw: 30 }, { share: 0.36, yaw: -30 }];
const SIDE: readonly Way[] = [{ share: 0.5, yaw: 45 }, { share: 0.5, yaw: -45 }, { share: 0.6 }, { share: 0.45, pitch: 16 }];
const FACE: readonly Way[] = [{ share: 0.74, alone: true }, { share: 1.05, alone: true }, { share: 1.05, alone: true, yaw: 30 }, { share: 1.4, alone: true }];
const CURE: Partial<Record<EyeKind, readonly Way[]>> = { small: NEAR, limb: ALL, doer: ALL, thing: ALL, covered: SIDE, face: FACE };
/** what a camera can cure: nothing is wrong with it but the picture (what stays wrong from every side is not worth a try) */
export const curable = (x: EyeSays) => !x.right && x.why.every((w) => CURE[w.kind]);

/** the shot with one steady set-up on this deed, from just before its word until it is done */
function onDeed(sh: Shot, sec: number, at: number, x: EyeSays, way: Way, too: readonly string[]): Shot | null {
  const cam = sh.cam, u0 = Math.max(0, (at - 0.35) / sec), u1 = Math.min(1, (at + 1.75) / sec), n = cam.findLastIndex((k) => k.t <= u0 + 1e-6), was = cam[Math.max(0, n)]; if (!was?.lens || !cam.length) return null;
  const { move: _m, stage: _s, near: _n, at: _a, cue, spot: _p, ...lens } = was.lens as Record<string, unknown> & { yaw?: number; pitch?: number; frame: string[] }; void _m; void _s; void _n; void _a; void _p;
  const ids = way.alone ? [x.who[0]] : [...new Set([...x.who, ...too, ...x.why.flatMap((w) => (w.who ? [w.who] : []))])], start = u0 * sec - was.t * sec < 0.9 ? was.t : u0, { on: _o, ...rest } = was as Cam & { on?: string }; void _o;
  const mine = { ...rest, t: start, size: way.share > 0.66 ? "close" : way.share > 0.5 ? "medium" : "wide", ...(way.alone ? { on: x.who[0] } : {}), ...(start > 0 ? { cut: true } : {}), lens: { ...lens, ...(cue ? { cue } : {}), frame: ids, share: way.share, yaw: ((((lens.yaw ?? 0) * (way.share > 0.66 ? 0.4 : 1) + (way.yaw ?? 0) + 540) % 360) - 180), pitch: way.pitch ?? Math.max(-6, Math.min(10, lens.pitch ?? 0)), must: true } } as Cam;
  const before = cam.filter((k) => k.t < start - 1e-6), after = cam.filter((k) => k.t >= u1), cut = cam.filter((k) => k.t > start + 1e-6 && k.t < u1).at(-1), tail = cut && (after[0]?.t ?? 1) - u1 > 0.8 / sec ? [{ ...cut, t: u1, cut: true } as Cam] : []; return { ...sh, cam: [...before, mine, ...tail, ...after] };
}
export type Look1 = { timeline: SceneTimeline; seen: Seen; faults: Fault[]; says: EyeSays[] };
/** Deed by deed: the first other picture in which more of the story is seen, and no fault is new. `again` measures the scenes that changed. */
export function* closer(told: Told, first: Look1, rec: Rec, again: (t: SceneTimeline, was: Seen, only: Set<number>, from: SceneTimeline) => { seen: Seen | null; faults: Fault[] }, weigh: (l: readonly Fault[]) => number, open: () => boolean): Generator<void, Look1 & { did: string[] }, void> {
  let best = first; const did: string[] = [], C = clockOf(first.timeline, rec), start: number[] = []; first.timeline.scenes.reduce((a, _, i) => { start[i] = a; return a + C.sec(i); }, 0);
  for (const x0 of first.says.filter(curable)) {
    const ways = [...new Set(x0.why.flatMap((w) => CURE[w.kind] ?? []))].slice(0, 5), bad = (l: readonly EyeSays[]) => l.filter((q) => q.scene === x0.scene).reduce((a, q) => a + (q.right ? 0 : 10 + q.why.length), 0);
    /* (somebody else does something at that very moment: they stay in the picture) */ const t0 = (d: { at: { s: number; k: number } }) => { const q = C.at(d.at); return start[q.scene] + q.u * C.sec(q.scene); }, too = [...new Set(told.deeds.filter((d) => !d.made && !x0.who.includes(d.who) && Math.abs(t0(d) - x0.t) < 1.5).map((d) => d.who))];
    for (const way of ways) {
      if (way.alone && too.length) continue;
      if (!open()) return { ...best, did }; const now = best.says.find((q) => q.s === x0.s && q.deed === x0.deed && q.what === x0.what); if (!now || now.right) break;
      const st = best.timeline.staging as Staging, sh = onDeed(st.shots[x0.scene], C.sec(x0.scene), x0.t - start[x0.scene], now, way, too); if (!sh) break; const timeline = { ...best.timeline, staging: { ...st, shots: st.shots.map((q, i) => (i === x0.scene ? sh : q)) } } as SceneTimeline;
      const j = again(timeline, best.seen, new Set([x0.scene]), best.timeline); yield; if (!j.seen) continue; const says = eye(told, j.seen, timeline, rec); if (bad(says) < bad(best.says) && weigh(j.faults) <= weigh(best.faults)) { best = { timeline, seen: j.seen, faults: j.faults, says }; did.push(`${x0.what}: another picture`); }
    }
  }
  return { ...best, did };
}
