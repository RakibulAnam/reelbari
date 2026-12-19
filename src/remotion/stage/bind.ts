import { DIM, blendPose, solve, type Pose, type Solved } from "./rig";
import type { Figure } from "../character/body/types";
import { dimsOf, solveFig } from "../character/body/proportions";
import { grappleRefused } from "./contract";
import { rand } from "./seed";
import type { Bind, GrappleKind, Intensity, Register } from "./types";
import { CARRIED_POSES } from "./types";

/**
 * BINDS (MASTER item 24, A8, §1.7.3): bodies that hold each other or one thing together. Holding hands, a handshake,
 * a pat on the shoulder, pulling somebody along, hands on a prop, a piggyback, a groom on his cousins' shoulders, a
 * child on a lap. Pure numbers for one frame: the 2D stage and Toon World apply the same answer (applyBinds), so a
 * hand meets a hand in every art style.
 *
 * The core is an analytic TWO-BONE IK: a limb of two fixed lengths reaches a point and the middle joint bends the
 * one way it can (an elbow folds forward and up, a knee points forward). It works in the rig's own angles (rig.tsx:
 * degrees from straight down, 90 forward, 180 up, both segments absolute), so the answer is simply new arm or leg
 * angles of a Pose; `ik2v3` is the same solver in 3D for a bone rig, with a pole vector for the bend.
 *
 * Lifting a body never moves its foot spot up: the stages sort people by their foot y to decide who is in front, so a
 * rider keeps a foot y half a pixel in front of (or behind) its carrier and is raised through `pose.hip` instead. A
 * body thrown over is turned the same way (rotatePose turns a pose rigidly about its hip). No stage changes needed.
 *
 * Respect rules (§3.3, §1.7.3) are checked again here, not only in the contract: a stored staging may be old or edited
 * by hand. A carry the rules refuse becomes holding hands; nothing here throws, a bind it cannot read is left out.
 */

// ───────────── vectors and the rig's angles ─────────────
export type V2 = { x: number; y: number };
export type V3 = [number, number, number];
const R2D = 180 / Math.PI, D2R = Math.PI / 180;
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => { const u = clamp(t); return u * u * (3 - 2 * u); };
const add = (a: V2, b: V2): V2 => ({ x: a.x + b.x, y: a.y + b.y });
const lerp2 = (a: V2, b: V2, t: number): V2 => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) });
/** a direction in the rig's angle (0 down, 90 forward, 180 up) times a length */
export const dirOf = (a: number, l: number): V2 => ({ x: Math.sin(a * D2R) * l, y: Math.cos(a * D2R) * l });
/** the rig angle of a vector */
export const angleOf = (v: V2) => Math.atan2(v.x, v.y) * R2D;
/** `a` turned by whole turns to lie within half a turn of `ref`, so blending from ref never spins the long way */
export const near = (a: number, ref: number) => { let x = a; while (x - ref > 180) x -= 360; while (x - ref < -180) x += 360; return x; };

/** the upper and lower bone of an arm and a leg, in rig units (rig.tsx DIM) */
export const ARM = { l1: DIM.upper, l2: DIM.fore } as const;
export const LEG = { l1: DIM.thigh, l2: DIM.shin } as const;
/** which way the middle joint folds: an elbow folds so the forearm swings forward and up (forearm angle ≥ upper arm
 *  angle, as in every rig pose), a knee points forward (shin angle ≤ thigh angle) */
export const ELBOW = -1 as const, KNEE = 1 as const;

export type Ik2 = { mid: V2; end: V2; a1: number; a2: number; reached: boolean; dist: number };
/**
 * Analytic two-bone IK in the rig's plane: from `root`, bones `l1` then `l2` reach toward `target`. `bend` picks the
 * side the middle joint goes (ELBOW for arms, KNEE for legs). Out of reach, the limb points straight at the target
 * (reached: false); too close, it folds as far as it can. Never throws, never returns NaN.
 */
export function ik2(root: V2, target: V2, l1: number, l2: number, bend: 1 | -1): Ik2 {
  const L1 = Math.max(1e-3, Math.abs(fin(l1, 1))), L2 = Math.max(1e-3, Math.abs(fin(l2, 1)));
  const r = { x: fin(root?.x, 0), y: fin(root?.y, 0) }, t = { x: fin(target?.x, r.x), y: fin(target?.y, r.y + L1 + L2) };
  const dx = t.x - r.x, dy = t.y - r.y, d0 = Math.hypot(dx, dy);
  const lo = Math.abs(L1 - L2) + 1e-3, hi = L1 + L2 - 1e-3;
  const d = clamp(d0, lo, hi);
  const th = d0 > 1e-6 ? angleOf({ x: dx, y: dy }) : 0;
  const A = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)) * R2D;
  const a1 = th + (bend < 0 ? -1 : 1) * A;
  const mid = add(r, dirOf(a1, L1));
  const goal = add(r, dirOf(th, d));
  const a2 = angleOf({ x: goal.x - mid.x, y: goal.y - mid.y });
  return { mid, end: add(mid, dirOf(a2, L2)), a1, a2, reached: d0 <= L1 + L2 + 0.5 && d0 >= lo - 0.5, dist: d0 };
}

const v3 = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub3 = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot3 = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len3 = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const norm3 = (a: V3, d: V3): V3 => { const l = len3(a); return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : d; };
/**
 * The same two-bone IK in 3D (Toon World's bone rigs): `pole` is a point the middle joint bends toward (in front of
 * the knee, behind the elbow). Returns the middle and end joint positions.
 */
export function ik2v3(root: V3, target: V3, l1: number, l2: number, pole: V3): { mid: V3; end: V3; reached: boolean } {
  const okv = (p: V3 | undefined, d: V3): V3 => (Array.isArray(p) && p.length === 3 && p.every(Number.isFinite) ? p : d);
  const r = okv(root, [0, 0, 0]), L1 = Math.max(1e-3, Math.abs(fin(l1, 1))), L2 = Math.max(1e-3, Math.abs(fin(l2, 1)));
  const t = okv(target, [r[0], r[1] - L1 - L2, r[2]]), p = okv(pole, [r[0], r[1], r[2] + 1]);
  const toT = sub3(t, r), d0 = len3(toT), n = norm3(toT, [0, -1, 0]);
  const d = clamp(d0, Math.abs(L1 - L2) + 1e-3, L1 + L2 - 1e-3);
  // the bend direction: the pole with its part along the limb taken out
  const toP = sub3(p, r), along = dot3(toP, n);
  let b = norm3(v3(toP, n, -along), [0, 0, 0]);
  if (len3(b) < 0.5) b = norm3(Math.abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [1, 0, 0], [1, 0, 0]);
  const cosA = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
  const mid = v3(v3(r, n, L1 * cosA), b, L1 * sinA);
  const end = v3(mid, norm3(sub3(v3(r, n, d), mid), n), L2);
  return { mid, end, reached: d0 <= L1 + L2 + 1e-6 };
}

// ───────────── bodies ─────────────
/** a body as the stages place it: foot spot (stage px), size, facing and its pose (facing right, rig units) */
export type BindBody = { who: string; x: number; y: number; scale: number; face: 1 | -1; pose: Pose; layer?: string;
  /** a composed body (character/body): its own lengths, so a child's short arm and a short man's low neck are where they are drawn */
  fig?: Figure };

/**
 * The lengths a body is solved with. A body drawn from the old rig uses the rig's own (DIM); a composed body uses its
 * figure's (proportions.ts), so a hand sent to a point lands there on the body as drawn. `literal` reads the pose's
 * hip as the height it is drawn at (a carried composed body: stagewire.liftComposed undoes the leg scaling).
 */
export type Lens = { solve: (p: Pose) => Solved; l1: number; l2: number; torso: number; legK: number };
const BASE_LENS: Lens = { solve, l1: DIM.upper, l2: DIM.fore, torso: DIM.torso, legK: 1 };
export function lensOf(b: { fig?: Figure } | null | undefined, literal = false): Lens {
  const f = b?.fig;
  if (!f || typeof f !== "object") return BASE_LENS;
  try {
    const D = dimsOf(f);
    const k = D.legK > 0 ? D.legK : 1;
    return { solve: (p: Pose) => solveFig(literal ? { ...p, hip: p.hip / k } : p, D) as unknown as Solved, l1: D.upper, l2: D.fore, torso: D.torso, legK: k };
  } catch { return BASE_LENS; }
}
export const toWorld = (b: BindBody, l: V2): V2 => ({ x: b.x + b.face * b.scale * l.x, y: b.y + b.scale * l.y });
export const toLocal = (b: BindBody, w: V2): V2 => ({ x: (w.x - b.x) / (b.face * (b.scale || 1)), y: (w.y - b.y) / (b.scale || 1) });

/** a point on the torso: `h` up the spine from the hip, `fwd` toward the chest, turned with the lean (rig.tsx solve) */
export function torsoPt(p: Pose, h: number, fwd = 0, lens?: Lens): V2 {
  if (lens && lens !== BASE_LENS) { const hip = lens.solve(p).hip, a0 = p.lean * D2R, hh = h * (lens.torso / DIM.torso); return { x: hip.x + fwd * Math.cos(a0) + hh * Math.sin(a0), y: hip.y + fwd * Math.sin(a0) - hh * Math.cos(a0) }; }
  const a = p.lean * D2R, x = fwd, y = -h;
  return { x: x * Math.cos(a) - y * Math.sin(a), y: -p.hip + x * Math.sin(a) + y * Math.cos(a) };
}
export const SOCKETS = ["hand", "handF", "shoulder", "neck", "head", "chest", "waist", "back", "under_arms", "thigh", "knee", "ankle", "lap", "hip"] as const;
export type Socket = (typeof SOCKETS)[number];
/** where a socket of a body is, in its own (local) units */
export function socketLocal(p: Pose, s: Socket, lens: Lens = BASE_LENS): V2 {
  const j = lens.solve(p);
  switch (s) {
    case "hand": return j.haN;
    case "handF": return j.haF;
    case "shoulder": return { x: j.shN.x, y: j.shN.y - 12 };
    case "neck": return j.neck;
    case "head": return j.head;
    case "chest": return torsoPt(p, DIM.torso * 0.7, 46, lens);
    case "waist": return torsoPt(p, 46, 38, lens);
    case "back": return torsoPt(p, DIM.torso * 0.6, -48, lens);
    case "under_arms": return torsoPt(p, DIM.torso * 0.74, 4, lens);
    case "thigh": return lerp2(j.hpN, j.knN, 0.55);
    case "knee": return j.knN;
    case "ankle": return j.ftN;
    case "lap": return add(lerp2(j.hpN, j.knN, 0.78), { x: 0, y: -26 });
    default: return j.hip;
  }
}
export const socketOf = (b: BindBody, s: Socket): V2 => toWorld(b, socketLocal(b.pose, s, lensOf(b)));

/** turns a whole pose rigidly about its hip by `deg` (+ tips it forward): a body thrown head over heels */
export function rotatePose(p: Pose, deg: number): Pose {
  const r = fin(deg, 0);
  if (!r) return p;
  return { ...p, lean: p.lean + r, armN: [p.armN[0] - r, p.armN[1] - r], armF: [p.armF[0] - r, p.armF[1] - r], legN: [p.legN[0] - r, p.legN[1] - r], legF: [p.legF[0] - r, p.legF[1] - r] };
}
/** a pose with one arm reaching a LOCAL point (elbow folding the way an elbow can) */
export function reachArm(p: Pose, side: "N" | "F", target: V2, lens: Lens = BASE_LENS): { pose: Pose; reached: boolean } {
  const j = lens.solve(p), root = side === "N" ? j.shN : j.shF, was = side === "N" ? p.armN : p.armF;
  const k = ik2(root, target, lens.l1, lens.l2, ELBOW);
  const arm: [number, number] = [near(k.a1, was[0]), 0];
  arm[1] = near(k.a2, arm[0]);
  return { pose: side === "N" ? { ...p, armN: arm } : { ...p, armF: arm }, reached: k.reached };
}
/** a pose with one leg reaching a LOCAL point (knee forward) */
export function reachLeg(p: Pose, side: "N" | "F", target: V2): { pose: Pose; reached: boolean } {
  const j = solve(p), root = side === "N" ? j.hpN : j.hpF, was = side === "N" ? p.legN : p.legF;
  const k = ik2(root, target, LEG.l1, LEG.l2, KNEE);
  const leg: [number, number] = [near(k.a1, was[0]), 0];
  leg[1] = near(k.a2, leg[0]);
  return { pose: side === "N" ? { ...p, legN: leg } : { ...p, legF: leg }, reached: k.reached };
}
/** a body's arm reaching a WORLD point */
export function reachWorld(b: BindBody, pose: Pose, side: "N" | "F", w: V2, lens: Lens = lensOf(b)) { return reachArm(pose, side, toLocal(b, w), lens); }
/** how far a body's arm reaches, in stage px */
export const armReach = (b: BindBody) => { const l = lensOf(b); return (l.l1 + l.l2) * (b.scale || 1); };

// ───────────── context: who may do what ─────────────
export type Build = "slim" | "average" | "stout";
export type BindCtx = {
  /** ids of the children in the reel (contract minorsOf) */
  minors: Set<string>;
  /** the most intensity the shot's tone shows on people (tone.cap.people: 0 with a child on screen) */
  peopleIntensity: Intensity;
  register?: Register;
  builds?: Record<string, Build>;
  /** the reel's seeded draws (play.seed) */
  seed?: number;
};
const BUILD_RANK: Record<Build, number> = { slim: 0, average: 1, stout: 2 };
/**
 * May `by` (and `helpers`) carry, lift or grapple `on` here? The contract's rule (grappleRefused: intensity, adults
 * never throw, slam or tackle a child) plus two of §1.7.3: a child never carries an adult, and outside the comic
 * register one carrier's build must match or exceed the target's (a team of two or more may lift anybody).
 */
export function linkRefused(kind: GrappleKind, by: string | undefined, on: string | undefined, ctx: BindCtx, carriers = 1): string | undefined {
  const base = grappleRefused(kind, by, on, { minors: ctx.minors ?? new Set(), peopleIntensity: ctx.peopleIntensity ?? 0 });
  if (base) return base;
  const minorBy = !!by && ctx.minors?.has(by), minorOn = !!on && ctx.minors?.has(on);
  if (minorBy && !minorOn && kind !== "tackle") return `a child does not ${kind.replace(/_/g, " ")} an adult`;
  if (ctx.register !== "comic" && carriers < 2 && by && on && kind !== "drag" && !minorOn) {
    const a = ctx.builds?.[by] ?? "average", b = ctx.builds?.[on] ?? "average";
    if (BUILD_RANK[a] < BUILD_RANK[b]) return `${by} is slighter than ${on}: outside comedy, a ${kind.replace(/_/g, " ")} needs a match`;
  }
  return undefined;
}

// ───────────── what a bind does to one body ─────────────
/** the answer for one body: where it stands now (absolute x; y is the sort key), its pose, how strongly it applies */
export type BoundBody = {
  x: number; y: number; face: 1 | -1; pose: Pose;
  /** 0..1: how much of this replaces the body's own pose and place (envelope in and out) */
  w: number;
  /** carried by (or riding on) this body: drawn in its layer, half a pixel in front of or behind it */
  on?: string; layer?: string;
  /** which link made it (for notes and tests) */
  by: string;
};
/** a prop moved by the people holding it (stage px): stages add it to the prop's place */
export type PropMove = { dx: number; dy: number; rot: number };
export type LinkNow = { bodies: Record<string, BoundBody>; props: Record<string, PropMove>; notes: string[] };
export const emptyLinks = (): LinkNow => ({ bodies: {}, props: {}, notes: [] });

/**
 * Applies a frame's links to the stage's actors (2D Stage and Toon World both): blends each bound body's pose in by
 * its weight, moves it, turns it, and puts a carried body into its carrier's layer. Actors not bound come back as
 * they were (the same objects), so a shot with no binds draws exactly as before.
 */
export function applyBinds<T extends BindBody>(actors: readonly T[], now: LinkNow | null | undefined): T[] {
  if (!now || !Object.keys(now.bodies).length) return actors as T[];
  return actors.map((a) => {
    const b = now.bodies[a.who];
    if (!b || !(b.w > 0.001)) return a;
    const w = clamp(b.w);
    const pose = w >= 0.999 ? b.pose : blendPose(a.pose, b.pose, w);
    const out: T = { ...a, x: mix(a.x, b.x, w), y: w >= 0.5 ? b.y : a.y, face: w >= 0.5 ? b.face : a.face, pose };
    if (b.on && b.layer && w >= 0.5) { out.layer = b.layer; (out as { clip?: unknown }).clip = undefined; }
    return out;
  });
}

// ───────────── timing ─────────────
/** frames of a bind or beat: start, end, and an envelope that eases in over `rin` and out over `rout` frames */
export const spanOf = (t: number, d: number, len: number) => { const f0 = clamp(fin(t, 0)) * len; return { f0, f1: Math.min(len, f0 + clamp(fin(d, 0.5), 0.02, 1) * len) }; };
export function envelope(fr: number, f0: number, f1: number, rin: number, rout: number): number {
  if (fr < f0 || fr > f1 + rout) return 0;
  const a = rin > 0 ? smooth((fr - f0) / rin) : 1;
  const b = fr <= f1 ? 1 : 1 - smooth((fr - f1) / Math.max(1, rout));
  return Math.min(a, b);
}

// ───────────── carries: a body held by one or more others ─────────────
export const CARRY_KINDS = ["shoulder_ride", "piggyback", "hug_lift", "cradle_carry", "fireman_carry", "drag", "lift", "carry", "lap"] as const;
export type CarryKind = (typeof CARRY_KINDS)[number];
export type CarriedPose = (typeof CARRIED_POSES)[number];
const STAND_HIP = DIM.thigh + DIM.shin + DIM.foot;

/** the carried body's pose in each carry (before arms are tied to the carrier), and the pose its arms default to */
const RIDER: Record<CarryKind, { pose: Pose; mood: CarriedPose; z: 1 | -1; flip: boolean }> = {
  // on the shoulders: thighs over the collarbones, shins down the chest, drawn behind the carrier's head and arms
  shoulder_ride: { pose: { lean: -4, head: -6, armN: [158, 176], armF: [150, 170], legN: [80, 6], legF: [72, 0], hip: 0 }, mood: "cheer", z: -1, flip: false },
  // on the back: leaning onto it, knees round the waist, arms over the shoulders
  piggyback: { pose: { lean: 6, head: -6, armN: [96, 120], armF: [90, 116], legN: [96, 30], legF: [92, 24], hip: 0 }, mood: "cheer", z: -1, flip: false },
  // held against the chest, feet off the ground, arms round the neck
  hug_lift: { pose: { lean: -6, head: -4, armN: [120, 150], armF: [116, 146], legN: [10, -8], legF: [-6, -16], hip: 0 }, mood: "cheer", z: 1, flip: true },
  lift: { pose: { lean: -10, head: -8, armN: [120, 150], armF: [130, 160], legN: [18, -10], legF: [-10, -24], hip: 0 }, mood: "struggle", z: 1, flip: true },
  // across the arms: lying back, knees over one arm, head on the other side
  cradle_carry: { pose: { lean: -74, head: 22, armN: [60, 120], armF: [-30, -10], legN: [64, 8], legF: [58, 4], hip: 0 }, mood: "limp", z: 1, flip: false },
  carry: { pose: { lean: -74, head: 22, armN: [60, 120], armF: [-30, -10], legN: [64, 8], legF: [58, 4], hip: 0 }, mood: "limp", z: 1, flip: false },
  // over one shoulder: folded at the hip, head and arms down the carrier's back, legs down the front
  fireman_carry: { pose: { lean: 104, head: 16, armN: [2, 6], armF: [-6, 0], legN: [-70, -62], legF: [-62, -56], hip: 0 }, mood: "limp", z: 1, flip: true },
  // pulled along under the arms: half sitting, legs trailing on the ground
  drag: { pose: { lean: -34, head: 18, armN: [40, 70], armF: [30, 60], legN: [84, 88], legF: [80, 86], hip: 26 }, mood: "limp", z: 1, flip: false },
  // on a lap: sitting, a little in front
  lap: { pose: { lean: 8, head: -4, armN: [24, 70], armF: [18, 64], legN: [86, 4], legF: [80, 8], hip: 0 }, mood: "limp", z: 1, flip: false },
};
/** the carrier's upper body in each carry (its legs keep walking or standing) */
const CARRIER: Record<CarryKind, { lean: number; head: number; dip: number }> = {
  shoulder_ride: { lean: -2, head: -10, dip: 6 }, piggyback: { lean: 18, head: -12, dip: 12 }, hug_lift: { lean: -10, head: 4, dip: 6 },
  lift: { lean: -14, head: -4, dip: 10 }, cradle_carry: { lean: -6, head: 8, dip: 8 }, carry: { lean: -6, head: 8, dip: 8 },
  fireman_carry: { lean: 12, head: -6, dip: 14 }, drag: { lean: 50, head: -24, dip: 46 }, lap: { lean: -10, head: 8, dip: 0 },
};

/** the carried body's arms by mood (seeded wobble so two carried people never flail in step) */
function moodArms(p: Pose, mood: CarriedPose, fr: number, fps: number, ph: number): Pose {
  const s = (hz: number, k = 0) => Math.sin((fr / Math.max(1, fps)) * Math.PI * 2 * hz + ph + k);
  switch (mood) {
    case "cheer": return { ...p, armN: [158 + s(1.6) * 10, 176 + s(1.6, 1) * 12], armF: [150 + s(1.6, 2) * 10, 170 + s(1.6, 3) * 10] };
    case "flail_comic": return { ...p, armN: [120 + s(3.2) * 50, 160 + s(3.2, 1) * 40], armF: [110 + s(2.9, 2) * 50, 150 + s(2.9, 3) * 40], legN: [p.legN[0] + s(3, 1) * 20, p.legN[1] + s(3, 2) * 24], legF: [p.legF[0] + s(2.7) * 20, p.legF[1] + s(2.7, 1) * 24] };
    case "struggle": return { ...p, armN: [p.armN[0] + s(2.2) * 16, p.armN[1] + s(2.2, 1) * 20], legN: [p.legN[0] + s(2.6) * 16, p.legN[1] + s(2.6, 1) * 18], legF: [p.legF[0] + s(2.4, 2) * 16, p.legF[1] + s(2.4, 3) * 18] };
    case "stiff": return { ...p, armN: [6, 6], armF: [-4, -4], legN: [p.legN[0], p.legN[0]], legF: [p.legF[0], p.legF[0]] };
    default: return p; // limp: as the carry lays it
  }
}

export type CarryIn = {
  kind: CarryKind; carriers: BindBody[]; rider: BindBody;
  /** 0: the rider still on its own feet, carriers reaching; 1: fully carried */
  up: number;
  /** the carriers' grip strength 0..1 (envelope in and out of the hold) */
  grip: number;
  mood?: CarriedPose; fr: number; fps: number; seed?: number;
  /** comic strain: a slighter carrier wobbles */
  strain?: number;
  /** extra height (stage px) a grapple lift raises the rider */
  raise?: number;
  /** where (stage x) the rider stands when not carried, if not its own spot: set down beside a carrier who walked off */
  ground?: number;
};
/**
 * One frame of a carry: where the carried body goes and every body's pose. Carriers keep their legs (they may be
 * walking); their arms reach the rider by IK every frame, so the hands stay on the body while it rises and bobs.
 */
export function carryFrame(c: CarryIn): Record<string, BoundBody> {
  const out: Record<string, BoundBody> = {};
  const carriers = c.carriers.filter((b) => b && b.who !== c.rider.who);
  if (!carriers.length) return out;
  const R = RIDER[c.kind] ?? RIDER.carry, K = CARRIER[c.kind] ?? CARRIER.carry;
  const up = clamp(c.up), grip = clamp(c.grip), lead = carriers[0];
  const ph = rand(c.seed ?? 0, `carry:${c.rider.who}`) * Math.PI * 2;
  const strain = clamp(fin(c.strain, 0));
  const wob = strain ? Math.sin((c.fr / Math.max(1, c.fps)) * Math.PI * 2 * 2.4 + ph) * 8 * strain : 0;
  // the carriers' upper bodies: they dip to take the weight as it comes up, then stand into the carry
  const dipNow = (1 - Math.abs(up * 2 - 1)) * 0.6 + up * 0.4;
  const cpose = carriers.map((b) => {
    const p = b.pose, d = K.dip * dipNow + strain * 14;
    return { b, p: { ...p, lean: mix(p.lean, K.lean + wob * 0.5, grip), head: mix(p.head, K.head, grip), hip: p.hip - d * grip, legN: [p.legN[0] + d * 0.5 * grip, p.legN[1] - d * 0.6 * grip], legF: [p.legF[0] + d * 0.5 * grip, p.legF[1] - d * 0.6 * grip] } as Pose };
  });
  const cb = (i: number): BindBody => ({ ...cpose[i].b, pose: cpose[i].p });
  // where the rider's hip goes when fully up (world), from the carriers' solved bodies
  const L = cb(0), LL = lensOf(L), jl = LL.solve(L.pose);
  const loc = (b: BindBody, v: V2) => toWorld(b, v);
  let hipUp: V2;
  switch (c.kind) {
    case "shoulder_ride": {
      // a cartoon cheat: the seat is a little higher and further back than real collarbones, so the carrier's head
      // (drawn in front) does not hide the rider's body; the thighs still come over the shoulders
      // a composed rider (drawn with its legs over the carrier's chest, Stage.tsx) sits lower, on the shoulders proper
      const seat = c.rider.fig ? 28 : 46;
      const necks = carriers.map((_, i) => { const b = cb(i), j = lensOf(b).solve(b.pose); return loc(b, { x: j.neck.x - 26, y: j.neck.y - seat }); });
      hipUp = { x: necks.reduce((s, p) => s + p.x, 0) / necks.length, y: Math.min(...necks.map((p) => p.y)) };
      break;
    }
    case "piggyback": {
      // high enough on the back that the rider's head looks over the carrier's shoulder, whatever their sizes
      const base = loc(L, torsoPt(L.pose, 70, -70, LL)), headC = loc(L, { x: jl.head.x, y: jl.head.y });
      const rs0 = c.rider.scale || 1;
      hipUp = { x: base.x, y: Math.min(base.y, headC.y - 24 * (L.scale || 1) + (DIM.torso + DIM.neck + DIM.headR * 0.86) * rs0) };
      break;
    }
    case "hug_lift": case "lift": hipUp = loc(L, torsoPt(L.pose, 10, 64)); break;
    case "cradle_carry": case "carry": hipUp = loc(L, { x: jl.shN.x + 40, y: jl.shN.y + 104 }); break;
    case "fireman_carry": hipUp = loc(L, { x: jl.shN.x + 2, y: jl.shN.y - 26 }); break;
    case "drag": hipUp = loc(L, { x: 118, y: -26 }); break;
    case "lap": hipUp = loc(L, socketLocal(L.pose, "lap")); break;
  }
  hipUp = { x: hipUp.x, y: hipUp.y - fin(c.raise, 0) * up };
  // the rider: from its own feet (up 0) to the carry (up 1); its foot y stays a sort key next to the lead carrier
  const r = c.rider, rs = r.scale || 1;
  const sortY = lead.y + R.z * 0.5;
  // a composed rider is drawn with its pose's hip scaled by its leg length: that is where its hip is on its own feet
  const RL = lensOf(r, true);
  const ownHip = { x: Number.isFinite(c.ground) ? (c.ground as number) : r.x, y: r.y - r.pose.hip * lensOf(r).legK * rs };
  const face: 1 | -1 = R.flip ? (-lead.face as 1 | -1) : lead.face;
  const at = lerp2(ownHip, hipUp, smooth(up));
  const facing = up >= 0.5 ? face : r.face;
  let rp: Pose = blendPose(r.pose, { ...R.pose, hip: r.pose.hip }, smooth(up));
  rp = blendPose(rp, moodArms(rp, c.mood ?? R.mood, c.fr, c.fps, ph), smooth(up));
  rp = { ...rp, hip: (sortY - at.y) / rs };
  const rider: BindBody = { ...r, x: at.x, y: sortY, face: facing, pose: rp };
  // tie arms the rider holds on with (round the neck, over the shoulders, on the carrier's head)
  // on the shoulders a composed rider holds the carrier's head: arms raised in a cheer cross a child's big face
  const headTop = { x: jl.head.x + 8, y: jl.head.y - DIM.headR * 0.55 * (L.fig ? dimsOf(L.fig).headK : 1) };
  const holdOn = c.kind === "piggyback" ? loc(L, torsoPt(L.pose, DIM.torso * 0.82, 50, LL)) : c.kind === "hug_lift" || c.kind === "cradle_carry" || c.kind === "carry" ? loc(L, jl.neck) : c.kind === "shoulder_ride" && r.fig ? loc(L, headTop) : null;
  if (holdOn && up > 0.3 && (c.mood ?? R.mood) !== "flail_comic") {
    const k = smooth((up - 0.3) / 0.5);
    for (const side of c.kind === "piggyback" || c.kind === "hug_lift" || c.kind === "shoulder_ride" ? (["N", "F"] as const) : (["N"] as const)) {
      const reached = reachWorld(rider, rider.pose, side, add(holdOn, { x: c.kind === "shoulder_ride" ? (side === "F" ? -14 : 14) * L.scale : 0, y: side === "F" ? -10 : 0 }), RL).pose;
      rider.pose = blendPose(rider.pose, reached, k);
    }
  }
  out[r.who] = { x: rider.x, y: rider.y, face: rider.face, pose: rider.pose, w: up > 0 || grip > 0 ? 1 : 0, on: lead.who, ...(lead.layer ? { layer: lead.layer } : {}), by: c.kind };
  // the carriers' hands on the rider: which sockets each hand holds in each carry
  const rj = RL.solve(rider.pose);
  const rw = (v: V2) => toWorld(rider, v);
  const grips = (i: number): [V2, V2] => {
    const kneeN = rw(lerp2(rj.knN, rj.ftN, 0.35)), kneeF = rw(lerp2(rj.knF, rj.ftF, 0.35));
    switch (c.kind) {
      case "shoulder_ride": return carriers.length > 1 ? (i === 0 ? [kneeN, kneeN] : [kneeF, kneeF]) : [kneeN, kneeF];
      case "piggyback": return [rw(lerp2(rj.hpN, rj.knN, 0.8)), rw(lerp2(rj.hpF, rj.knF, 0.8))];
      case "hug_lift": case "lift": return [rw(torsoPt(rider.pose, 40, -30, RL)), rw(torsoPt(rider.pose, 70, -36, RL))];
      case "cradle_carry": case "carry": return [rw(lerp2(rj.hpN, rj.knN, 0.85)), rw(torsoPt(rider.pose, 100, -20, RL))];
      case "fireman_carry": return [rw(lerp2(rj.hpN, rj.knN, 0.5)), rw(lerp2(rj.hpN, rj.knN, 0.3))];
      case "drag": return [rw(torsoPt(rider.pose, DIM.torso * 0.76, 0, RL)), rw(torsoPt(rider.pose, DIM.torso * 0.7, 8, RL))];
      case "lap": return [rw(torsoPt(rider.pose, 50, 30, RL)), rw(torsoPt(rider.pose, 60, -20, RL))];
    }
  };
  carriers.forEach((_, i) => {
    const b = cb(i);
    let p = b.pose;
    const [gN, gF] = grips(i);
    // a carrier with one hand free in a team lift (shoulder ride by two) keeps the other on the rider's back
    p = blendPose(p, reachWorld(b, p, "N", gN).pose, grip);
    p = blendPose(p, reachWorld(b, p, "F", gF).pose, grip);
    out[b.who] = { x: b.x, y: b.y, face: b.face, pose: p, w: 1, by: c.kind };
  });
  return out;
}

// ───────────── reading binds ─────────────
/** an `on` like "rafiq", "rafiq.shoulder", "rafiq.hand" or "pole": the id and the socket asked for */
export function parseOn(on: unknown): { id: string; socket?: string } | null {
  if (typeof on !== "string" || !on.trim() || on.includes("@")) return null;
  const [id, socket] = on.trim().toLowerCase().split(".");
  return id ? { id, ...(socket ? { socket } : {}) } : null;
}

export type BindsIn = {
  binds: readonly Bind[] | undefined;
  bodies: readonly BindBody[];
  /** the frame within the shot, the shot's length in frames, and the frame rate */
  frame: number; len: number; fps: number;
  ctx: BindCtx;
  /** where props and pieces are held (stage px): a piece's mark, a loose thing's place */
  props?: Record<string, V2>;
};
/** frames a reach in or a let go takes: about a third of a second, less in a short bind */
const rampOf = (f0: number, f1: number, fps: number) => Math.max(2, Math.min(0.35 * fps, (f1 - f0) * 0.3));

/**
 * Every bind of the shot at one frame: the bodies they move and the props they carry. A bind whose people are not on
 * screen, or whose target is unknown, is left out with a note. Later binds win over earlier ones for the same body.
 */
export function bindsAt(inp: BindsIn): LinkNow {
  const now = emptyLinks();
  try {
    const binds = Array.isArray(inp?.binds) ? inp.binds : [];
    if (!binds.length) return now;
    const fps = fin(inp.fps, 30) || 30, len = Math.max(1, fin(inp.len, fps * 3)), fr = fin(inp.frame, 0);
    const bodies = new Map((Array.isArray(inp.bodies) ? inp.bodies : []).filter((b) => b && typeof b.who === "string").map((b) => [b.who, b]));
    for (const bd of binds) {
      if (!bd || typeof bd !== "object" || !Array.isArray(bd.who)) continue;
      try { oneBind(bd, bodies, fr, len, fps, inp, now); } catch { now.notes.push(`a ${String(bd.kind)} bind could not be played and was left out`); }
    }
  } catch { /* a broken input plays no binds */ }
  return now;
}

const put = (now: LinkNow, who: string, b: BoundBody) => { if (b.w > 0.001 || !now.bodies[who]) now.bodies[who] = b; };
/** the shot-frame plan of a carry: reaching, rising, held, set down */
export function carryPhase(fr: number, f0: number, f1: number, fps: number) {
  const span = Math.max(1, f1 - f0), reach = Math.min(0.45 * fps, span * 0.22), rise = Math.min(0.5 * fps, span * 0.2), down = Math.min(0.5 * fps, span * 0.18);
  const grip = envelope(fr, f0, f1 - down * 0.2, reach, Math.max(2, down * 0.6));
  const up = fr < f0 + reach ? 0 : fr < f0 + reach + rise ? (fr - f0 - reach) / rise : fr < f1 - down ? 1 : fr < f1 ? 1 - (fr - (f1 - down)) / down : 0;
  return { grip, up: clamp(up), reachEnd: f0 + reach, upAt: f0 + reach + rise, downAt: f1 };
}

function oneBind(bd: Bind, bodies: Map<string, BindBody>, fr: number, len: number, fps: number, inp: BindsIn, now: LinkNow) {
  const target = parseOn(bd.on);
  if (!target) return;
  const { f0, f1 } = spanOf(bd.t, bd.d, len);
  if (fr < f0 - 1 || fr > f1 + fps) return;
  const who = [...new Set(bd.who.filter((w) => typeof w === "string" && w !== target.id))].map((w) => bodies.get(w)).filter((b): b is BindBody => !!b);
  const onBody = bodies.get(target.id);
  const ctx = inp.ctx ?? { minors: new Set(), peopleIntensity: 0 };
  const seed = fin(ctx.seed, 0);
  const ramp = rampOf(f0, f1, fps);
  const w = envelope(fr, f0, f1, ramp, ramp);
  const kind = bd.kind;

  // ── a body carried, ridden or sat on ──
  const carryOf = (): CarryKind | null => {
    if (!onBody) return null;
    if (kind === "carry_person") return (bd.grapple && (CARRY_KINDS as readonly string[]).includes(bd.grapple) ? bd.grapple : "shoulder_ride") as CarryKind;
    if (kind === "ride") return target.socket === "lap" ? "lap" : target.socket === "back" ? "piggyback" : "shoulder_ride";
    if (kind === "lift") return "lift";
    if (kind === "carry") return target.socket === "shoulder" ? "fireman_carry" : "cradle_carry";
    return null;
  };
  const ck = carryOf();
  if (ck && onBody && who.length) {
    // `ride`: the people named ride ON the target; otherwise they carry it
    const riding = kind === "ride";
    const carriers = riding ? [onBody] : who, rider = riding ? who[0] : onBody;
    const gk: GrappleKind = ck === "lap" ? "cradle_carry" : (ck as GrappleKind);
    let use = ck;
    if (ck === "lap" && carriers[0].pose.hip > STAND_HIP * 0.6) use = "hug_lift"; // a lap needs somebody sitting
    const why = linkRefused(gk === "drag" ? "drag" : gk, carriers[0].who, rider.who, ctx, carriers.length);
    if (why) {
      if (!now.notes.includes(why)) now.notes.push(why);
      // refused: they hold hands instead (walking beside the one they would have carried)
      handsChain([carriers[0], rider], fr, fps, w, seed, now, "refused");
      return;
    }
    const strain = ctx.register === "comic" && carriers.length < 2 ? clamp((BUILD_RANK[ctx.builds?.[rider.who] ?? "average"] - BUILD_RANK[ctx.builds?.[carriers[0].who] ?? "average"]) / 2) : 0;
    const ph0 = carryPhase(fr, f0, f1, fps);
    // a body is only picked up from within arm's reach. A carry that opens the shot with the carrier somewhere
    // else (he runs in from off screen with her on his shoulders) is already up; one that starts later rises only
    // as the carrier comes close. Without this the child flew across the frame to a father who was not there yet.
    const gap = Math.abs(carriers[0].x - rider.x), reach = 240 * Math.max(0.3, carriers[0].scale || 1);
    const far = clamp((gap - reach) / reach), opening = f0 <= Math.max(2, fps * 0.1);
    // once up, she comes down beside the carrier, wherever he has walked to, not back across the frame to her own spot
    const ground = far > 0 && (opening || fr >= ph0.upAt) ? carriers[0].x - carriers[0].face * 80 * (carriers[0].scale || 1) : undefined;
    const ph = ph0.up >= 1 || far <= 0 || ground !== undefined ? (opening && fr < ph0.upAt ? { ...ph0, up: 1, grip: 1 } : ph0) : { ...ph0, up: ph0.up * (1 - far), grip: ph0.grip * (1 - far) };
    const got = carryFrame({ kind: use, carriers, rider, up: ph.up, grip: ph.grip, fr, fps, seed, strain, mood: undefined, ...(ground !== undefined ? { ground } : {}) });
    for (const [id, b] of Object.entries(got)) put(now, id, id === rider.who ? b : { ...b, w: Math.max(ph.grip, ph.up > 0 ? 1 : 0) });
    return;
  }

  // ── a person held, patted, pushed, pulled or leaned on ──
  if (onBody && who.length) {
    const sock = target.socket;
    if ((kind === "hold" || kind === "lead") && (sock === "shoulder" || sock === "back")) { pat(who[0], onBody, fr, fps, w, now); return; }
    if ((kind === "hold" || kind === "lead") && sock === "waist") { armRound(who[0], onBody, w, now); return; }
    if (kind === "hold" || kind === "lead" || kind === "tug") { handsChain([onBody, ...who], fr, fps, w, seed, now, kind); return; }
    if (kind === "push") { pushPerson(who[0], onBody, fr, f0, f1, fps, w, now); return; }
    if (kind === "pull") { pullPerson(who[0], onBody, fr, f0, f1, fps, w, now); return; }
    if (kind === "lean") { headOnShoulder(who[0], onBody, w, now); return; }
    return;
  }

  // ── hands on a prop or a piece ──
  const P = inp.props?.[target.id];
  if (P && who.length && Number.isFinite(P.x) && Number.isFinite(P.y)) { propBind(bd, who, P, target.id, fr, f0, f1, fps, w, seed, now, ctx); return; }
  if (!onBody && !P) now.notes.push(`a ${kind} bind on "${target.id}": nothing of that name is on screen`);
}

/** moves two bodies toward each other (or apart) to `want` px between them, at most `cap` each; returns new xs */
function closeGap(a: BindBody, b: BindBody, want: number, cap: number): [number, number] {
  const gap = Math.abs(b.x - a.x), sgn = b.x >= a.x ? 1 : -1;
  if (gap <= want * 1.04 && gap >= want * 0.6) return [a.x, b.x];
  const move = clamp((gap - want) / 2, -cap, cap);
  return [a.x + sgn * move, b.x - sgn * move];
}
/**
 * Where two hands meet: as near the wanted height as both arms allow (a child's short arm and an adult's long one
 * meet lower and nearer the child). A small search over the line between the shoulders; out of reach, the middle.
 */
function bestMeet(a: V2, b: V2, ra: number, rb: number, wantY: number): V2 {
  let best: V2 | null = null, bestCost = Infinity;
  for (let i = 0; i <= 20; i++) {
    const x = mix(a.x, b.x, i / 20);
    for (let j = 0; j <= 40; j++) {
      const y = Math.min(a.y, b.y) - 40 + j * ((Math.max(ra, rb) + 80) / 40);
      if (Math.hypot(x - a.x, y - a.y) > ra || Math.hypot(x - b.x, y - b.y) > rb) continue;
      const cost = Math.abs(y - wantY) + Math.abs(i / 20 - 0.5) * 30;
      if (cost < bestCost) { bestCost = cost; best = { x, y }; }
    }
  }
  return best ?? { x: (a.x + b.x) / 2, y: wantY };
}
/** the arm of `b` on the side toward world x `tx`: the near arm reaches forward, the far arm back */
const sideToward = (b: BindBody, tx: number): "N" | "F" => ((tx - b.x) * b.face >= 0 ? "N" : "F");

/** people holding hands in a row (sorted left to right), or two facing each other shaking hands */
function handsChain(list: BindBody[], fr: number, fps: number, w: number, seed: number, now: LinkNow, kind: string) {
  const row = [...new Map(list.map((b) => [b.who, b])).values()].sort((p, q) => p.x - q.x).slice(0, 6);
  if (row.length < 2) return;
  const shake = row.length === 2 && kind !== "tug" && kind !== "refused" && row[0].face === 1 && row[1].face === -1;
  const sc = row.reduce((s, b) => s + (b.scale || 1), 0) / row.length;
  // standing them at a hand's distance (side by side) or a handshake's (face to face)
  const xs = row.map((b) => b.x);
  for (let i = 1; i < row.length; i++) {
    const [ax, bx] = closeGap({ ...row[i - 1], x: xs[i - 1] }, { ...row[i], x: xs[i] }, (shake ? 190 : 150) * sc, 180);
    xs[i - 1] = ax; xs[i] = bx;
  }
  const placed = row.map((b, i) => ({ ...b, x: mix(b.x, xs[i], w) }));
  const poses = placed.map((b) => b.pose);
  for (let i = 1; i < placed.length; i++) {
    const A = placed[i - 1], B = placed[i];
    // each reaches with the arm on the partner's side (a handshake: both near arms), from that arm's own shoulder
    const sideA: "N" | "F" = shake ? "N" : sideToward(A, B.x), sideB: "N" | "F" = shake ? "N" : sideToward(B, A.x);
    const jA = lensOf(A).solve(poses[i - 1]), jB = lensOf(B).solve(poses[i]);
    const sA = toWorld(A, sideA === "N" ? jA.shN : jA.shF), sB = toWorld(B, sideB === "N" ? jB.shN : jB.shF);
    const ph = rand(seed, `hands:${A.who}:${B.who}`) * Math.PI * 2;
    const pump = shake ? Math.sin((fr / fps) * Math.PI * 2 * 2.6 + ph) * 13 * sc * clamp(1.6 - fr / fps / 1.2) : 0;
    const meet0 = bestMeet(sA, sB, armReach(A) * 0.97, armReach(B) * 0.97, (sA.y + sB.y) / 2 + (shake ? 100 : 118) * sc);
    const meet = { x: meet0.x, y: meet0.y + pump };
    const reach = (k: number, b: BindBody, side: "N" | "F") => { poses[k] = blendPose(poses[k], reachArm(poses[k], side, toLocal(b, meet), lensOf(b)).pose, w); };
    reach(i - 1, A, sideA); reach(i, B, sideB);
  }
  placed.forEach((b, i) => put(now, b.who, { x: b.x, y: b.y, face: b.face, pose: poses[i], w: 1, by: shake ? "handshake" : kind === "refused" ? "hold_hands(refused carry)" : "hold_hands" }));
}

/** a hand patting a shoulder: it rests there and taps twice a second */
function pat(a: BindBody, b: BindBody, fr: number, fps: number, w: number, now: LinkNow) {
  const face: 1 | -1 = b.x >= a.x ? 1 : -1;
  const A0 = { ...a, face };
  const sh = socketOf(b, "shoulder");
  const want = armReach(a) * 0.62, dist = Math.abs(sh.x - a.x);
  const x = dist > want ? mix(a.x, a.x + face * (dist - want), w) : a.x;
  const A = { ...A0, x };
  const tap = Math.abs(Math.sin((fr / fps) * Math.PI * 2)) * 14 * (a.scale || 1);
  const p = reachArm(A.pose, "N", toLocal(A, { x: sh.x, y: sh.y - tap }), lensOf(A)).pose;
  put(now, a.who, { x, y: a.y, face, pose: blendPose(a.pose, p, w), w: 1, by: "pat" });
}
/** an arm round somebody's waist, standing just behind them */
function armRound(a: BindBody, b: BindBody, w: number, now: LinkNow) {
  const side: 1 | -1 = a.x <= b.x ? -1 : 1;
  const x = mix(a.x, b.x + side * 70 * (b.scale || 1), w);
  const A = { ...a, x, face: b.face };
  const p = reachArm({ ...A.pose, lean: A.pose.lean + 4 }, sideToward(A, b.x), toLocal(A, socketOf(b, "back")), lensOf(A)).pose;
  put(now, a.who, { x, y: b.y - 0.5, face: b.face, pose: blendPose(a.pose, p, w), w: 1, on: b.who, ...(b.layer ? { layer: b.layer } : {}), by: "arm_round" });
}
/** a head resting on a shoulder: stand close behind and lean in */
function headOnShoulder(a: BindBody, b: BindBody, w: number, now: LinkNow) {
  const toward: 1 | -1 = b.x >= a.x ? 1 : -1;
  const x = mix(a.x, b.x - toward * 64 * (b.scale || 1), w);
  const A = { ...a, x, face: toward };
  const sh = toLocal(A, socketOf(b, "shoulder"));
  // lean the torso so the head comes down onto the shoulder
  const j = lensOf(A).solve(A.pose), drop = clamp((sh.y - 40 - j.head.y) / 180, -0.4, 0.6);
  let p: Pose = { ...A.pose, lean: A.pose.lean + 10 + drop * 30, head: A.pose.head + 22 };
  p = reachArm(p, "N", toLocal(A, socketOf(b, "back")), lensOf(A)).pose;
  put(now, a.who, { x, y: b.y - 0.5, face: toward, pose: blendPose(a.pose, p, w), w: 1, on: b.who, ...(b.layer ? { layer: b.layer } : {}), by: "lean_on" });
}
/** frames after a push's start the hands land, and the contact strength of a bind's push */
export const PUSH_LAND = (f0: number, f1: number, fps: number) => f0 + Math.min(0.3 * fps, (f1 - f0) * 0.35);
function pushPerson(a: BindBody, b: BindBody, fr: number, f0: number, f1: number, fps: number, w: number, now: LinkNow) {
  const dir: 1 | -1 = b.x >= a.x ? 1 : -1, land = PUSH_LAND(f0, f1, fps);
  const want = armReach(a) * 0.8, gap = Math.abs(b.x - a.x);
  const ax = gap > want ? mix(a.x, b.x - dir * want, w) : a.x;
  const A = { ...a, x: ax, face: dir };
  const k = clamp((fr - land) / 8), back = smooth(k) * 70 * (b.scale || 1) * (fr > f1 ? clamp(1 - (fr - f1) / fps) : 1);
  const B = { ...b, x: b.x + dir * back };
  const chest = socketOf(B, "chest");
  let p: Pose = { ...A.pose, lean: A.pose.lean + 14 * w };
  p = reachArm(p, "N", toLocal(A, chest), lensOf(A)).pose;
  p = reachArm(p, "F", toLocal(A, { x: chest.x, y: chest.y + 24 * (a.scale || 1) }), lensOf(A)).pose;
  put(now, a.who, { x: ax, y: a.y, face: dir, pose: blendPose(a.pose, p, w), w: 1, by: "push" });
  const reel = fr >= land ? clamp(1 - (fr - land) / (0.8 * fps)) : 0;
  put(now, b.who, { x: B.x, y: b.y, face: b.face, pose: { ...b.pose, lean: b.pose.lean - 16 * reel * b.face * dir, armN: [b.pose.armN[0] + 60 * reel, b.pose.armN[1] + 70 * reel] }, w: 1, by: "pushed" });
}
function pullPerson(a: BindBody, b: BindBody, fr: number, f0: number, f1: number, fps: number, w: number, now: LinkNow) {
  const dir: 1 | -1 = b.x >= a.x ? 1 : -1;
  const want = armReach(a) * 0.9, gap = Math.abs(b.x - a.x);
  const ax = gap > want + 60 ? mix(a.x, b.x - dir * want, w) : a.x;
  // dragged along over the hold, up to 90 px (they end beside the puller)
  const k = smooth((fr - f0) / Math.max(1, f1 - f0)), drag = Math.min(90 * (b.scale || 1), Math.max(0, Math.abs(b.x - ax) - want * 0.7)) * k * w;
  const B = { ...b, x: b.x - dir * drag, face: (-dir) as 1 | -1 };
  const hand = socketOf(B, "hand");
  const A = { ...a, x: ax, face: dir };
  let p: Pose = { ...A.pose, lean: A.pose.lean - 16 * w };
  p = reachArm(p, "N", toLocal(A, hand), lensOf(A)).pose;
  put(now, a.who, { x: ax, y: a.y, face: dir, pose: blendPose(a.pose, p, w), w: 1, by: "pull" });
  const bp = reachArm({ ...B.pose, lean: B.pose.lean + 16 * w }, "N", toLocal(B, toWorld(A, lensOf(A).solve(p).haN)), lensOf(B)).pose;
  put(now, b.who, { x: B.x, y: b.y, face: w > 0.5 ? B.face : b.face, pose: blendPose(b.pose, bp, w), w: 1, by: "pulled" });
}

/** hands on a prop: holding, carrying, lifting, pushing, pulling, a tug of war, leaning on it */
function propBind(bd: Bind, who: BindBody[], P: V2, id: string, fr: number, f0: number, f1: number, fps: number, w: number, seed: number, now: LinkNow, ctx: BindCtx) {
  const kind = bd.kind, n = who.length;
  const sorted = [...who].sort((a, b) => a.x - b.x);
  const span = Math.max(1, f1 - f0), u = clamp((fr - f0) / span);
  const value = clamp(fin(bd.value, 1));
  let dx = 0, dy = 0, rot = 0;
  if (kind === "carry") dy = -60 * w;
  if (kind === "lift") dy = -170 * value * smooth((fr - f0) / Math.max(4, span * 0.4)) * w;
  if (kind === "push" || kind === "pull") { const away = sorted[0].x <= P.x ? 1 : -1; dx = (kind === "push" ? away : -away) * 130 * value * smooth(u) * w; }
  // a tug: the prop jerks between the two ends, then goes to the winner at three quarters of the bind
  let loser: string | undefined, winDir = 0;
  if (kind === "tug" && n >= 2) {
    const ph = rand(seed, `tug:${id}`) * 6.28;
    dx = Math.sin((fr / fps) * 6.28 * 1.3 + ph) * 16 * w;
    const win = who.find((b) => b.who === bd.win), winAt = f0 + span * 0.75;
    if (win && fr >= winAt) {
      winDir = win.x >= P.x ? 1 : -1;
      dx += winDir * 120 * smooth((fr - winAt) / 10) * w;
      loser = who.find((b) => b.who !== win.who)?.who;
    }
  }
  if (kind === "lean") rot = 0;
  now.props[id] = { dx, dy, rot };
  const G = { x: P.x + dx, y: P.y + dy };
  sorted.forEach((b, i) => {
    // each person takes a place along it, facing it; a tug puts them at the two ends
    const gx = kind === "tug" && n >= 2 ? G.x + (b.x <= P.x ? -90 : 90) : G.x + (i - (n - 1) / 2) * 80;
    const face: 1 | -1 = gx >= b.x ? 1 : -1;
    const want = armReach(b) * (kind === "lean" ? 0.75 : 0.62);
    const gap = Math.abs(gx - b.x);
    let x = gap > want ? mix(b.x, gx - face * want, w) : b.x;
    if (b.who === loser) x += winDir * 70 * smooth((fr - (f0 + span * 0.75)) / 10);
    const B = { ...b, x, face };
    const lean = kind === "tug" ? -18 : kind === "push" ? 22 : kind === "pull" ? -14 : kind === "lift" ? -6 : kind === "lean" ? 12 : 6;
    let p: Pose = { ...B.pose, lean: B.pose.lean + (b.who === loser ? 30 : lean) * w };
    p = reachArm(p, "N", toLocal(B, { x: gx, y: G.y })).pose;
    if (kind !== "lean") p = reachArm(p, "F", toLocal(B, { x: gx - face * 26, y: G.y + 6 })).pose;
    put(now, b.who, { x, y: b.y, face, pose: blendPose(b.pose, p, w), w: 1, by: `${kind}:${id}` });
  });
  void ctx;
}

// ───────────── a shot's binds, read leniently from a stage play ─────────────
/** builds of the cast (schema Character.build) */
export function buildsOf(chars: readonly { id?: unknown; build?: unknown }[] | undefined): Record<string, Build> {
  const out: Record<string, Build> = {};
  for (const c of Array.isArray(chars) ? chars : []) if (c && typeof c.id === "string" && (c.build === "slim" || c.build === "average" || c.build === "stout")) out[c.id] = c.build;
  return out;
}
export { STAND_HIP };
