import type { Pose } from "../../stage/rig";
import type { Figure } from "./types";

/**
 * Age, build and height as PROPORTIONS (03 §1.1–1.2): the same skeleton, other lengths. Age is the strongest
 * "different person" signal after clothes, and it is carried by the head against the body: a child is about three
 * heads tall, a grown-up in this cartoon about four, and an old person stoops. Build widens the torso and thickens
 * the limbs; height stretches the legs most. A small seeded jitter keeps two "average adults" from being twins.
 *
 * Poses stay in the rig's units (POSES, walkPose): `solveFig` scales a pose's hip height by the leg length, so a
 * child's "sit" still sits on the seat and a tall man's "stand" still stands on the floor.
 */
export const BASE = { headR: 74, neck: 12, torso: 162, upper: 80, fore: 76, thigh: 104, shin: 104, foot: 16, arm: 30, leg: 38, tw: 50 };
export const BASE_HIP = BASE.thigh + BASE.shin + BASE.foot;

export type Dims = typeof BASE & {
  /** the head drawn this many times the rig's head (the style's own head art is scaled by it) */
  headK: number;
  /** shoulder and hip spacing against the base */
  sw: number;
  /** a round belly in front, 0..1 */
  belly: number;
  /** a forward bend of the back added to every pose (old age), degrees */
  stoop: number;
  /** pose hip heights are multiplied by this (the legs' length against the base) */
  legK: number;
  /** the whole figure's height against an average grown-up's, for the stage's framing */
  tall: number;
};

const AGE = {
  child: { body: 0.6, head: 0.9, limb: 0.78, leg: 0.94, stoop: 0 },
  teen: { body: 0.86, head: 0.95, limb: 0.86, leg: 1.04, stoop: 0 },
  adult: { body: 1, head: 1, limb: 1, leg: 1, stoop: 0 },
  old: { body: 0.97, head: 1, limb: 0.94, leg: 0.97, stoop: 9 },
} as const;
const BUILD = { thin: { w: 0.8, limb: 0.82, belly: 0 }, average: { w: 1, limb: 1, belly: 0 }, heavy: { w: 1.32, limb: 1.26, belly: 1 } } as const;
const HEIGHT = { short: { torso: 0.95, leg: 0.9 }, medium: { torso: 1, leg: 1 }, tall: { torso: 1.05, leg: 1.1 } } as const;

/** the lengths and widths of one figure's body, in rig pixels */
export function dimsOf(f: Pick<Figure, "age" | "build" | "height" | "jitter">): Dims {
  const a = AGE[f.age] ?? AGE.adult, b = BUILD[f.build] ?? BUILD.average, h = HEIGHT[f.height] ?? HEIGHT.medium;
  const j = Number.isFinite(f.jitter) ? Math.max(-1, Math.min(1, f.jitter)) : 0;
  // the jitter moves three things a little, in different directions, so it reads as a different person, not a bigger one
  const legJ = 1 + j * 0.04, wJ = 1 - j * 0.05, headJ = 1 + Math.sin(j * 7) * 0.03;
  const torsoK = a.body * h.torso, legK = a.body * a.leg * h.leg * legJ;
  const headK = a.head * headJ;
  const d = {
    headR: BASE.headR * headK, neck: BASE.neck * a.body, torso: BASE.torso * torsoK,
    upper: BASE.upper * torsoK * (f.height === "tall" ? 1.04 : 1), fore: BASE.fore * torsoK * (f.height === "tall" ? 1.04 : 1),
    thigh: BASE.thigh * legK, shin: BASE.shin * legK, foot: BASE.foot * Math.max(0.75, a.body),
    arm: BASE.arm * a.limb * b.limb, leg: BASE.leg * a.limb * b.limb, tw: BASE.tw * a.body * b.w * wJ * (f.age === "teen" ? 0.9 : 1),
  };
  const hip = d.thigh + d.shin + d.foot;
  const full = hip + d.torso + d.neck + d.headR * 1.86;
  return { ...d, headK, sw: (d.tw / BASE.tw), belly: b.belly * (f.age === "child" ? 0.4 : 1), stoop: a.stoop, legK: hip / BASE_HIP, tall: full / (BASE_HIP + BASE.torso + BASE.neck + BASE.headR * 1.86) };
}

export type P = { x: number; y: number };
export type FigSolved = {
  hip: P; chest: P; neck: P; head: P; headRot: number;
  shN: P; elN: P; haN: P; shF: P; elF: P; haF: P;
  hpN: P; knN: P; ftN: P; hpF: P; knF: P; ftF: P;
  /** the pose actually solved (the stoop folded in) */
  pose: Pose;
};
const rad = (d: number) => (d * Math.PI) / 180;
const dir = (a: number, l: number): P => ({ x: Math.sin(rad(a)) * l, y: Math.cos(rad(a)) * l });
const add = (a: P, b: P): P => ({ x: a.x + b.x, y: a.y + b.y });
export const rot = (p: P, d: number): P => ({ x: p.x * Math.cos(rad(d)) - p.y * Math.sin(rad(d)), y: p.x * Math.sin(rad(d)) + p.y * Math.cos(rad(d)) });

/** an old body stoops: the back bends, the head comes up to look ahead, the knees give (never when lying or seated) */
export function stooped(p: Pose, deg: number): Pose {
  if (!(deg > 0) || Math.abs(p.lean) > 45 || p.hip < 180) return p;
  return { ...p, lean: p.lean + deg, head: p.head - deg * 0.7, legN: [p.legN[0] + deg * 0.3, p.legN[1] - deg * 0.4], legF: [p.legF[0] + deg * 0.2, p.legF[1] - deg * 0.3], hip: p.hip - deg * 0.4 };
}

/**
 * The rig's solve (rig.tsx) on this figure's lengths: joint positions relative to the spot, facing right, y down.
 * With BASE lengths it gives exactly the rig's answer (check-body.ts holds it to that).
 */
export function solveFig(p0: Pose, D: Dims): FigSolved {
  const p = stooped(p0, D.stoop);
  const hip: P = { x: 0, y: -p.hip * D.legK };
  const up = (h: number, fwd = 0) => add(hip, rot({ x: fwd, y: -h }, p.lean));
  const chest = up(D.torso);
  const neck = up(D.torso + D.neck);
  const headRot = p.lean + p.head;
  const head = add(neck, rot({ x: 6 * D.headK, y: -D.headR * 0.86 }, headRot));
  const shN = up(D.torso - 22 * (D.torso / BASE.torso), -10 * D.sw), shF = up(D.torso - 22 * (D.torso / BASE.torso), 16 * D.sw);
  const elN = add(shN, dir(p.armN[0], D.upper)), haN = add(elN, dir(p.armN[1], D.fore));
  const elF = add(shF, dir(p.armF[0], D.upper)), haF = add(elF, dir(p.armF[1], D.fore));
  const hpN = up(4, -8 * D.sw), hpF = up(4, 10 * D.sw);
  const knN = add(hpN, dir(p.legN[0], D.thigh)), ftN = add(knN, dir(p.legN[1], D.shin));
  const knF = add(hpF, dir(p.legF[0], D.thigh)), ftF = add(knF, dir(p.legF[1], D.shin));
  return { hip, chest, neck, head, headRot, shN, elN, haN, shF, elF, haF, hpN, knN, ftN, hpF, knF, ftF, pose: p };
}
/** a point `t` (0..2: 1 the knee or elbow, 2 the foot or hand) along a two-bone limb */
export const along = (a: P, b: P, c: P, t: number): P => (t <= 1 ? { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t } : { x: b.x + (c.x - b.x) * Math.min(1, t - 1), y: b.y + (c.y - b.y) * Math.min(1, t - 1) });
/** a point on the torso: `h` up from the hip along the spine, `fwd` forward of it, in the pose's lean */
export const onTorso = (s: FigSolved, h: number, fwd = 0): P => add(s.hip, rot({ x: fwd, y: -h }, s.pose.lean));
