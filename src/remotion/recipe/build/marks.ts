import { add, clamp, cross, dot, len, mix, mix3, mul, rad, smooth, sub, turned, unit, type P3, type Xf } from "../math";
import type { BodyMark, FreePose, MarkName, Touch } from "./types";

/**
 * Hands that touch what they mean, on a body of any lengths. The stage's poses are angles made for one doll: on longer arms
 * the same angles put a thinker's hand over the mouth. So a pose is READ here for what it says (a chin in thought, a cup at
 * the lips, hands on the hips), and the solver sends that part of the hand to that place on this body's own skin. Angles go
 * on saying what free arms do. Only bodies made for a style (recipe.build) are solved like this. Pure numbers.
 */
type Two = readonly [number, number];
export type Part = NonNullable<Touch["part"]> | "grip";
/** where one hand goes and how it lies there, in body space */
export type Aim = {
  /** the point it touches, the way out of the skin there, and how far off it stays */
  at: P3; n: P3; gap: number;
  part: Part;
  /** the way the fingers point and the way the palm looks; without them the hand goes on along its forearm */
  dir?: P3; palm?: P3;
  /** the way the elbow goes */
  pole: P3;
  /** what it is, for whoever checks that it got there */
  name: string;
};
/** what a pose says a hand does. "prop": under the other elbow; "fold": arms folded; "small": the small of the back; "join": palms together before the heart */
export type Sign = MarkName | "drink" | "join" | "fold" | "prop" | "small" | "salute" | "hush" | "weep" | "shrug";
type Row = { n?: Two; f?: Two; N?: Sign; F?: Sign; /** how near the angles must be: all of it .. none of it */ near?: Two };
const REST: Two = [-6, 4];
/** the arms of the poses that touch something (stage/rig.tsx, character/hands/gestures.ts, the gestures of stage/perform.ts) */
const SIGNS: readonly Row[] = [
  { n: [40, 164], f: [50, 100], N: "chin", F: "prop" }, { n: [40, 158], f: REST, N: "drink" }, { n: [60, 168], f: REST, N: "brow" }, { n: [56, 166], f: [62, 170], N: "weep", F: "weep" },
  { n: [-20, 123], N: "heart" }, { n: [9, 118], f: REST, N: "heart" }, { n: [100, 219], N: "salute" }, { n: [95, 215], N: "salute" }, { n: [70, 194], N: "hush" }, { n: [22, 150], f: [30, 148], N: "join", F: "join" },
  { n: [-42, 46], N: "hipR" }, { n: [-38, 40], N: "hipR" }, { f: [44, -34], F: "hipL" }, { n: [-14, 74], f: [34, -62], N: "fold", F: "fold" }, { f: [-38, 22], F: "small", near: [4, 10] }, { n: [24, 104], f: [20, 98], N: "belly", F: "belly", near: [5, 12] }, { n: [34, 128], f: [40, 132], N: "shrug", F: "shrug", near: [6, 14] },
];
const off = (a: Two, b: Two) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** What the two hands of a pose touch, each with 0..1 how much it is that pose: a pose on its way to another is a little of both, so nothing jumps. */
export function signsOf(armN: Two, armF: Two, holds: readonly [boolean, boolean]): { hand: 0 | 1; sign: Sign; k: number }[] {
  const out: { hand: 0 | 1; sign: Sign; k: number }[] = [];
  for (const r of SIGNS) {
    // (a hand at rest may hang any way it likes)
    const d = Math.max(r.n ? off(r.n, armN) : 0, r.f ? off(r.f, armF) * (r.f === REST ? 0.4 : 1) : 0), k = 1 - smooth(r.near?.[0] ?? 7, r.near?.[1] ?? 23, d); if (k <= 0) continue;
    for (const [hand, sign] of [[0, r.N], [1, r.F]] as const) if (sign && (!holds[hand] || sign === "drink")) { const had = out.find((q) => q.hand === hand && q.sign === sign); if (had) had.k = Math.max(had.k, k); else out.push({ hand, sign, k }); }
  }
  for (const h of [0, 1]) { const all = out.filter((q) => q.hand === h), sum = all.reduce((s, q) => s + q.k, 0); if (sum > 1) for (const q of all) q.k /= sum; }
  return out;
}

/** a mark on a solved frame, in body space: also for another body's hand (contacts between two) */
export function markAt(f: { bones: Record<string, Xf>; body: { marks: Partial<Record<MarkName, BodyMark>> } }, name: MarkName): { at: P3; n: P3; r: number } | null {
  const m = f.body.marks[name], b = m && f.bones[m.bone]; if (!m || !b) return null;
  const p = (v: P3): P3 => add(add(mul(b.x, v[0]), mul(b.y, v[1])), mul(b.z, v[2])); return { at: add(b.p, p(m.at)), n: unit(p(m.n)), r: m.r };
}

// ───── a hand ─────
export type HandSize = { /** wrist to finger tips */ long: number; /** wrist to the middle of the palm */ mid: number; /** half as thick as the palm is */ thick: number };
/** the wrist's bone when the fingers point along `dir` and the palm looks along `palm`; s -1 the right hand (its palm is on the bone's own x at `s`) */
export function handXf(p: P3, dir: P3, palm: P3, s: number): Xf {
  const y = unit(dir); let x = sub(palm, mul(y, dot(palm, y))); if (len(x) < 1e-4) { x = sub([0, 0, 1], mul(y, y[2])); if (len(x) < 1e-4) x = [1, 0, 0]; }
  x = mul(unit(x), s < 0 ? -1 : 1); return { p, x, y, z: cross(x, y) };
}
/** the part of the hand that touches, in the wrist's bone */
export const partOf = (part: Part, h: HandSize, s: number): P3 => part === "tips" ? [s * h.thick * 0.5, h.long * 0.96, 0] : part === "back" ? [-s * h.thick, h.mid * 0.5, 0] : part === "fist" ? [0, h.mid * 1.25, 0] : part === "grip" ? [0, h.mid, 0] : [s * h.thick, h.mid, 0];
const angle = (a: P3, b: P3) => (Math.acos(clamp(dot(a, b), -1, 1)) * 180) / Math.PI;
/** a direction brought to within `most` degrees of another one */
export function within(d: P3, to: P3, most: number): P3 { const a = angle(d, to); if (a <= most || a < 1e-3) return d; let q = sub(d, mul(to, dot(d, to))); if (len(q) < 1e-5) q = Math.abs(to[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1]; q = unit(sub(q, mul(to, dot(q, to)))); return add(mul(to, Math.cos(rad(most))), mul(q, Math.sin(rad(most)))); }

// ───── joints ─────
/** how near the end of a limb may come to its root when the middle joint bends no further than `most` degrees */
export const leastOf = (a: number, b: number, most: number) => Math.sqrt(Math.max(0, a * a + b * b + 2 * a * b * Math.cos(rad(most))));
/** two bones to a point: the middle joint always goes to the pole's side, and never bends more than it can */
export function bendTo(root: P3, to: P3, a: number, b: number, pole: P3, most: number): { mid: P3; end: P3 } {
  let d = sub(to, root), l = len(d); if (l < 1e-6) { d = [0, -1, 0]; l = 1; }
  const u = mul(d, 1 / l), L = clamp(l, leastOf(a, b, most), (a + b) * 0.9993), x = (a * a - b * b + L * L) / (2 * L), h = Math.sqrt(Math.max(0, a * a - x * x)); let q = sub(pole, mul(u, dot(pole, u))); if (len(q) < 1e-4) q = Math.abs(u[1]) < 0.9 ? cross(u, [0, 1, 0]) : [0, 0, 1];
  return { mid: add(root, add(mul(u, x), mul(unit(q), h))), end: add(root, mul(u, L)) };
}
/** degrees between two bones of a limb: 0 straight */
export const bentBy = (p: readonly P3[]): number => angle(unit(sub(p[1], p[0])), unit(sub(p[2], p[1])));
/** how far an upper arm or a thigh is up (0 hanging .. 180 past the head) and how far behind the body, degrees, on the bone it grows from */
export function jointOf(dir: P3, on: Xf): { up: number; back: number } { const d: P3 = [dot(dir, unit(on.x)), dot(dir, unit(on.y)), dot(dir, unit(on.z))]; return { up: (Math.acos(clamp(-d[1], -1, 1)) * 180) / Math.PI, back: d[2] < 0 ? (Math.asin(clamp(-d[2], 0, 1)) * 180) / Math.PI : 0 }; }
/** an upper arm or a thigh no further up and no further behind than its joint lets it */
export function heldIn(dir: P3, on: Xf, up: number, back: number): P3 {
  const X = unit(on.x), Y = unit(on.y), Z = unit(on.z); let d: P3 = [dot(dir, X), dot(dir, Y), dot(dir, Z)];
  const low = -Math.sin(rad(back)); if (d[2] < low) { const k = Math.sqrt(Math.max(0, 1 - low * low)) / Math.max(1e-6, Math.hypot(d[0], d[1])); d = Math.hypot(d[0], d[1]) < 1e-4 ? [0, -Math.cos(rad(back)), low] : [d[0] * k, d[1] * k, low]; }
  const top = -Math.cos(rad(up)); if (d[1] > top) { const r = Math.hypot(d[0], d[2]), k = Math.sin(rad(up)) / Math.max(1e-6, r); d = r < 1e-4 ? [0, top, Math.sin(rad(up))] : [d[0] * k, top, d[2] * k]; }
  return unit(add(add(mul(X, d[0]), mul(Y, d[1])), mul(Z, d[2])));
}

// ───── a body that is carried ─────
export type Free = FreePose & {
  /** the neck, degrees: + looks up, towards the back */
  head?: number;
  /** what lies on the actor's spot: the middle of the hips, or the soles */
  from?: "hips" | "feet";
  /** crawling: how far under the hips the ground is, in body units */
  ground?: number;
  /** the turn (degrees, 0 to the audience, 90 to the right) whoever draws this body gives it already; without it the solver turns it itself */
  heading?: number;
};
/** the turn a style shows a free body at when nobody says (recipe/view.ts, `forward` 0) */
export const FREE_YAW = 30;
/** a limb's bone in its side plane, [x out, y up, z front], from the stage's degrees: 0 along the body to the feet, 90 to the front, 180 past the head. An arm beyond -60 is raised round its side, not through the back */
export function boneWay(deg: number, side: number, round: number, out = 0): P3 {
  const s = Math.sin(rad(deg)), c = Math.cos(rad(deg)), w = s < 0 ? round : 0;
  return unit([side * (out + Math.abs(s) * w), -c, s * (1 - w)]);
}
export const roundOf = (upper: number) => smooth(-60, -95, upper > 0 ? 0 : upper) * (1 - smooth(-200, -270, upper));
/** the turn of the whole body, and back again: points round its middle `m` */
export function turning(f: Pick<FreePose, "pitch" | "roll">, yaw: number, m: P3, to: P3) {
  const X = turned([0, 0, 0], f.pitch, yaw, f.roll), way = (v: P3): P3 => add(add(mul(X.x, v[0]), mul(X.y, v[1])), mul(X.z, v[2]));
  return { way, at: (p: P3): P3 => add(to, way(sub(p, m))), back: (p: P3): P3 => { const d = sub(p, to); return add(m, [dot(d, X.x), dot(d, X.y), dot(d, X.z)]); }, bone: (x: Xf): Xf => ({ p: add(to, way(sub(x.p, m))), x: way(x.x), y: way(x.y), z: way(x.z) }) };
}
/**
 * From the world (metres, x right, y up, z to us) to body units round the actor's own spot: what world/index.ts worldAt says about
 * one carried person, `h` his height in metres, `H` in body units, `face` the way the stage mirrors him. `reach` stays as the
 * audience sees it (x right, z to us); the solver brings it into the body.
 */
export function freeOf(now: { at: P3; free: FreePose & { head?: number }; s?: { by?: string } }, H: number, h = 1.7, face: 1 | -1 = 1): Free {
  const { free, at } = now, k = H / Math.max(0.2, h), by = now.s?.by;
  const local = (p: P3 | null): P3 | null => { if (!p) return null; const d = mul(sub(p, at), k); return [d[0] * face, d[1], d[2]]; };
  // (seen in the mirror his right hand is his left one)
  const pair = (l?: (P3 | null)[]) => (l ? (face < 0 ? [local(l[1] ?? null), local(l[0] ?? null)] : [local(l[0] ?? null), local(l[1] ?? null)]) : undefined), swap = face < 0 && !!free.reach;
  return {
    ...free, ...(swap ? { armN: free.armF, armF: free.armN, legN: free.legF, legF: free.legN } : {}), yaw: free.yaw * face, roll: free.roll * face,
    from: by === "feet" ? "feet" : "hips", ...(by === "knees" || by === "hands+feet" && free.plant ? { ground: (0.46 / 1.7) * H } : {}),
    ...(free.reach ? { reach: { hand: pair(free.reach.hand), foot: pair(free.reach.foot), clear: free.reach.clear, ...(free.reach.into ? { into: [free.reach.into[0] * face, free.reach.into[1], free.reach.into[2]] as P3 } : {}) } } : {}),
  };
}

// ───── standing, and how much a body gives for a hand that is too far away ─────
/** chest turned (degrees, + the left shoulder comes forward), back leaned (degrees), a step (body units, where to) */
export type Give = { turn: number; lean: number; step: P3 };
export const NONE: Give = { turn: 0, lean: 0, step: [0, 0, 0] };
export const MOST = { turn: 20, lean: 15, step: 0.25 };
/**
 * One round of giving way for a hand that is `short` of its goal: first the chest turns, then the back leans, then he steps.
 * `flat` is the way to the goal along the ground, `arm` which hand, `L` the trunk, `X` half the shoulders. Smooth in `short`.
 */
export function giveMore(g: Give, short: number, flat: P3, arm: 0 | 1, o: { L: number; X: number; H: number; turns: boolean; leans: number; steps: boolean }): Give {
  let left = short; const out: Give = { ...g, step: [...g.step] as P3 }, ahead = Math.max(0, unit(flat, [0, 0, 1])[2]), sign = arm ? -1 : 1;
  if (o.turns && ahead > 0.1) { const per = o.X * rad(1) * ahead, room = MOST.turn - Math.abs(out.turn), t = Math.min(room, left / Math.max(1e-6, per)); if (t > 0) { out.turn += t * sign; left -= t * per; } }
  if (o.leans && left > 0) { const per = o.L * 0.8 * rad(1) * Math.max(0.25, ahead), t = Math.min(o.leans - out.lean, left / per); if (t > 0) { out.lean += t; left -= t * per; } }
  if (o.steps && left > 0) { const had = len(out.step), t = Math.min(MOST.step * o.H - had, left); if (t > 0) out.step = add(out.step, mul(unit([flat[0], 0, flat[2]], [0, 0, 1]), t)); }
  return out;
}

/** a hand's height told again: what is a chin, a crown or a hip on the doll is the chin, the crown and the hip here. All in arm lengths over the shoulder */
export function heightFor(y: number, doll: { hip: number; chin: number; crown: number }, own: { hip: number; chin: number; crown: number }): number {
  const P: [number, number][] = [[-1, -1], [Math.max(-0.95, doll.hip), Math.max(-0.95, own.hip)], [0, 0], [doll.chin, own.chin], [doll.crown, own.crown], [Math.max(1, doll.crown + 0.05), Math.max(1, own.crown + 0.05)]];
  if (y <= -1) return y; for (let i = 1; i < P.length; i++) if (y <= P[i][0]) { const [a, b] = [P[i - 1], P[i]]; return mix(a[1], b[1], (y - a[0]) / Math.max(1e-6, b[0] - a[0])); } return y;
}
export { mix3 };
