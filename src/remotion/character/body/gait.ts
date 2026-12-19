import type { Mood, Pose } from "../../stage/rig";
import { BASE_HIP, type Dims } from "./proportions";
import { skirtOf, longTopOf, type Figure, type Gait } from "./types";

/**
 * How a person walks (03 §1.1 "key cues", §1.5): a child bounces, a heavy man sways, an old woman shuffles or goes
 * with her cane in three beats, a nervous boy tiptoes, a policeman marches, a hurt man limps. Each gait is a
 * handful of numbers over one cycle; `gaitPose` turns a phase (0..1, one full cycle of two steps) into a rig pose,
 * so gaits blend with any other pose exactly like the rig's own walkPose.
 *
 * Everything here is a pure function of the phase: the same frame always gives the same step (Remotion renders
 * frames in any order, on many machines).
 */
type Spec = {
  /** thigh swing either side of straight down, degrees */
  stride: number;
  /** extra knee bend while a leg swings through, and a bend always held */
  knee: number; kneeBase: number;
  /** arm swing, elbow bend, and the arms' rest angles (out from the body) */
  arm: number; bend: number; armN?: [number, number]; armF?: [number, number];
  lean: number; head: number;
  /** how far the hips rise as the legs pass, and how far below standing they ride */
  bob: number; drop: number;
  /** pixels travelled per full cycle, and per frame, for an average grown-up */
  cycle: number; speed: number;
  /** a waddle: the torso rocks this many degrees with each step */
  rock?: number;
};
export const GAIT_SPECS: Record<Exclude<Gait, "auto">, Spec> = {
  walk: { stride: 26, knee: 34, kneeBase: 0, arm: 26, bend: 22, lean: 4, head: -2, bob: 6, drop: 4, cycle: 150, speed: 11 },
  stride: { stride: 34, knee: 34, kneeBase: 0, arm: 34, bend: 16, lean: 1, head: -5, bob: 7, drop: 5, cycle: 196, speed: 14 },
  shuffle: { stride: 11, knee: 10, kneeBase: 7, arm: 6, bend: 20, lean: 8, head: 6, bob: 1.5, drop: 9, cycle: 70, speed: 4.5 },
  limp: { stride: 22, knee: 30, kneeBase: 2, arm: 16, bend: 20, lean: 6, head: 2, bob: 5, drop: 6, cycle: 104, speed: 6.5 },
  run: { stride: 46, knee: 74, kneeBase: 12, arm: 48, bend: 86, lean: 14, head: -4, bob: 12, drop: 14, cycle: 300, speed: 24 },
  tiptoe: { stride: 16, knee: 46, kneeBase: 14, arm: 7, bend: 0, armN: [70, 96], armF: [-60, -20], lean: 10, head: -6, bob: 6, drop: 12, cycle: 84, speed: 4.5 },
  cane: { stride: 13, knee: 12, kneeBase: 8, arm: 8, bend: 12, armN: [26, 6], lean: 6, head: 2, bob: 2, drop: 8, cycle: 72, speed: 4 },
  bounce: { stride: 30, knee: 42, kneeBase: 0, arm: 34, bend: 28, lean: 2, head: -5, bob: 13, drop: 4, cycle: 124, speed: 12 },
  sway: { stride: 18, knee: 18, kneeBase: 2, arm: 16, bend: 14, armN: [16, 24], armF: [-14, 8], lean: -2, head: 0, bob: 3, drop: 5, cycle: 110, speed: 7.5, rock: 3.5 },
  march: { stride: 30, knee: 58, kneeBase: 0, arm: 42, bend: 4, lean: 0, head: -3, bob: 5, drop: 2, cycle: 164, speed: 11 },
};

/** the gait a figure walks with when the script did not say: a cane, age and build first, then mood */
export function gaitFor(f: Pick<Figure, "gait" | "age" | "build" | "acc">, mood?: Mood | string | null): Exclude<Gait, "auto"> {
  if (f.gait && f.gait !== "auto") return f.gait;
  if (f.acc.includes("cane")) return "cane";
  if (mood === "nervous") return "tiptoe";
  if (mood === "sad" || mood === "sleepy") return "shuffle";
  if (f.age === "old") return "shuffle";
  if (f.age === "child") return "bounce";
  if (mood === "angry" || mood === "stern") return "stride";
  if (f.build === "heavy") return "sway";
  return "walk";
}

/**
 * A garment that holds the legs together (a saree, a lungi, a burqa) shortens the step, so the cloth can follow
 * the legs without splitting: 1 for trousers, less for long skirts.
 */
export function stepRoom(f: Figure | null | undefined): number {
  if (!f) return 1;
  const sk = skirtOf(f), lt = longTopOf(f);
  const reach = Math.max(sk?.reach ?? 0, lt && lt.reach > 1.5 ? lt.reach : 0);
  return reach > 1.5 ? (sk?.kind === "bell" ? 0.85 : 0.68) : 1;
}

const clampPhase = (p: number) => (Number.isFinite(p) ? p - Math.floor(p) : 0);

/** One moment of a gait, `phase` 0..1 (one cycle = two steps). The result is in the rig's units, like walkPose. */
export function gaitPose(g: Gait, phase: number, f?: Figure | null): Pose {
  const gait = g === "auto" ? (f ? gaitFor(f) : "walk") : g;
  const k = GAIT_SPECS[gait] ?? GAIT_SPECS.walk;
  const room = stepRoom(f);
  let ph = clampPhase(phase);
  // a limp spends less time on the hurt (near) leg: the cycle is warped so that step is quick
  if (gait === "limp") ph = clampPhase(ph + 0.07 * Math.sin(ph * Math.PI * 2));
  const s = Math.sin(ph * Math.PI * 2), c = Math.cos(ph * Math.PI * 2);
  const st = k.stride * room, knee = k.knee * (room < 1 ? 0.8 : 1);
  // the near leg of a limp barely bends and swings short
  const stN = gait === "limp" ? st * 0.55 : st, kneeN = gait === "limp" ? knee * 0.2 : knee;
  // a march lifts the forward knee high and keeps the back leg straight
  const lift = (x: number) => (gait === "march" ? Math.max(0, x) * 26 : 0);
  const legN: [number, number] = [stN * s + lift(s), stN * s - k.kneeBase - Math.max(0, c) * kneeN - lift(s) * 1.6];
  const legF: [number, number] = [-st * s + lift(-s), -st * s - k.kneeBase - Math.max(0, -c) * knee - lift(-s) * 1.6];
  const aN = k.armN ?? [0, k.bend], aF = k.armF ?? [0, k.bend];
  // a cane hand stays forward on its stick, moving only with the far leg
  const armN: [number, number] = gait === "cane" ? [aN[0] - s * k.arm, aN[1] - s * k.arm * 0.6] : [aN[0] - s * k.arm, aN[1] - s * k.arm];
  const armF: [number, number] = [aF[0] + s * k.arm * (gait === "limp" ? 1.3 : 1), aF[1] + s * k.arm];
  // weight comes down on the hurt leg (near leg planted while the far one swings: s < 0) and the body dips to it
  const dip = gait === "limp" ? Math.max(0, -s) * 10 : 0;
  return {
    lean: k.lean + (k.rock ? c * k.rock : 0) + (gait === "limp" ? dip * 0.6 : 0),
    head: k.head + (gait === "limp" ? dip * 0.4 : 0),
    armN, armF, legN, legF,
    hip: BASE_HIP - k.drop + Math.abs(c) * k.bob - dip,
  };
}

/** how many pixels this figure covers per frame at a gait (a child's step is short, a tall man's long) */
export const gaitSpeed = (g: Gait, D?: Pick<Dims, "legK"> | null, f?: Figure | null) => { const k = GAIT_SPECS[g === "auto" ? (f ? gaitFor(f) : "walk") : g] ?? GAIT_SPECS.walk; return k.speed * (D?.legK ?? 1) * (stepRoom(f) < 1 ? 0.85 : 1); };
/** the phase after walking `dist` pixels */
export const gaitPhase = (g: Gait, dist: number, D?: Pick<Dims, "legK"> | null, f?: Figure | null) => { const k = GAIT_SPECS[g === "auto" ? (f ? gaitFor(f) : "walk") : g] ?? GAIT_SPECS.walk; return (Number.isFinite(dist) ? dist : 0) / (k.cycle * (D?.legK ?? 1) * stepRoom(f)); };
