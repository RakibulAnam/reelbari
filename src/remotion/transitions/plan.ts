import type { Staging } from "../stage/types";
import { findJoin } from "./styles";

/**
 * Transitions between shots (MASTER §6 item 10, 06 §3.2): how the picture gets from one shot into the next. The way INTO a
 * shot is `shot.join`: { id, d (seconds) }, a join the reel's style draws itself (./styles/<style>.ts). "hard", an id
 * nobody has, or no join is a hard cut.
 *
 * TIMING NEVER CHANGES: every shot keeps its own frames and its own audio. A join is played inside the frames the two
 * shots already have: the end of the outgoing shot (its "out" half) and the start of the incoming one (its "in" half). One
 * that overlaps draws the outgoing shot's last frame, held, over the first frames of the incoming shot, so nothing is
 * added to the reel's length.
 */
export type TransitionPlan = {
  /** the style named here draws it (ArtStyle.join) */
  join: { id: string; style: string; sound?: string };
  /** frames played at the end of the outgoing shot, and at the start of the incoming one */
  outFrames: number; inFrames: number;
  /** the outgoing shot's last frame is held and drawn over the incoming shot for `inFrames` */
  overlap: boolean;
  /** the colour it goes through */
  color: string;
};
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Reads `shot.join` leniently; null when there is none (a hard cut). */
export function readJoin(raw: unknown): { id: string; sec?: number } | null {
  const o = raw && typeof raw === "object" ? (raw as { id?: unknown; d?: unknown }) : { id: raw };
  if (typeof o.id !== "string" || !o.id.trim()) return null;
  return { id: o.id.trim(), ...(typeof o.d === "number" && Number.isFinite(o.d) && o.d > 0 ? { sec: o.d } : {}) };
}

/** Frames of the two halves: the wish (at 30 fps, or `sec` in the same shares), each half at most 40% of its shot. */
function fit([out, inn]: readonly [number, number], sec: number | undefined, index: number, fps: number, sceneFrames: readonly number[], overlap: boolean): [number, number] {
  if (sec !== undefined && sec > 0) {
    const total = sec * (fps || 30), share = out + inn > 0 ? out / (out + inn) : 0;
    out = total * share; inn = total - out;
  } else { const k = (fps || 30) / 30; out *= k; inn *= k; }
  const prev = index > 0 ? sceneFrames[index - 1] ?? 0 : 0, cur = sceneFrames[index] ?? 0;
  return [
    index === 0 ? 0 : Math.round(clamp(out, 0, Math.floor(prev * 0.4))),
    Math.round(clamp(inn, 0, Math.floor(Math.min(cur, overlap ? prev || cur : cur) * 0.4))),
  ];
}

/** A style's own join into shot `index`, or null (a hard cut): nobody has it, it does not belong here, or there is no room. */
function ownJoin(want: { id: string; sec?: number }, staging: Staging, index: number, fps: number, sceneFrames: readonly number[], style?: string): TransitionPlan | null {
  const hit = findJoin(want.id, style);
  if (!hit) return null;
  const { def } = hit, here = staging.shots[index], before = staging.shots[index - 1];
  // the first shot has nothing before it to hold or to compare with: only an entrance makes sense
  if (index === 0 && (def.overlap || def.needs)) return null;
  if (def.needs && ((here?.set ?? 0) === (before?.set ?? 0)) !== (def.needs === "samePlace")) return null;
  const [outFrames, inFrames] = fit(def.frames, want.sec, index, fps, sceneFrames, def.overlap);
  if (!(outFrames + inFrames >= 1)) return null;
  return { join: { id: def.id, style: hit.style, ...(def.sound ? { sound: def.sound } : {}) }, outFrames, inFrames, overlap: def.overlap, color: def.color ?? "#000000" };
}

/**
 * The transition INTO shot `index`, fitted to the frames both shots have (each half at most 40% of its shot).
 * `sceneFrames` are the frames of every shot (computeTimelineMeta). Null: a hard cut, nothing to draw.
 * `style`: the reel's template, so only its own joins count; without it a join is found by its id alone.
 */
export function transitionInto(staging: Staging | null | undefined, index: number, fps: number, sceneFrames: readonly number[], style?: string): TransitionPlan | null {
  try { const own = readJoin(staging?.shots?.[index]?.join); return own ? ownJoin(own, staging!, index, fps, sceneFrames, style) : null; } catch { return null; }
}
