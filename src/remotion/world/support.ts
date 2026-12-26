import type { FreePose } from "../recipe/build/types";
import { add, dot, mix, mul, turned, type P3 } from "../recipe/math";
import { valueAt } from "../stage/curves";
import { bounceAt, deckAt, heightAt } from "./surface";
import type { Medium, MediumKind, WorldSupport, WorldSurface } from "./types";

/**
 * How a body is carried when it does not simply stand, walk or sit. Limbs are phases of a rate, never posters: every number
 * here is a function of time. Arms and legs: [upper, lower] in degrees as in stage/rig.ts, measured IN the body: 0 along it to
 * the feet, 90 to its front, 180 past the head; -90 its back. Elbows only bend forward (lower >= upper), knees only back.
 * N is the body's own right. `reach` holds world points in metres that stand still while the body moves past them.
 */
export type Carried = FreePose & { /** the neck, degrees: + looks up, towards the back; a swimmer sees where he goes */ head: number };
export type SupportNow = {
  t: number; seed: number; /** 0..1 or yes and no: how much he is speaking; in water that brings him upright and slows him */ talking: boolean | number; /** of the ground under him */ normal?: P3;
  /** his middle in metres (on feet: his soles), his height, what carries him, and how far he has climbed or swung along it */
  at?: P3; h?: number; on?: WorldSurface; gone?: number;
};
const TAU = Math.PI * 2, clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v), soft = (a: number, b: number, v: number) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
type Two = [number, number];
export const STANDS: Carried = { pitch: 0, roll: 0, yaw: 0, armN: [6, 12], armF: [-6, 2], legN: [3, -1], legF: [-3, -7], plant: true, head: 0 };
/** a slow, never repeating sway, about -1..1; period in seconds */
const drift = (t: number, period: number, seed: number) => 0.6 * Math.sin((TAU * t) / period + seed * 2.4) + 0.4 * Math.sin((TAU * t * 1.62) / period + seed * 5.1 + 1);
/** an elbow or a knee: how far it is bent, always the right way */
const arm = (up: number, bend: number): Two => [up, up + clamp(bend, 4, 142)], leg = (up: number, bend: number): Two => [up, up - clamp(bend, 4, 135)];
/** two bones to a point in the body's own side plane (y up, z front) seen from the joint */
function two(y: number, z: number, a: number, b: number, way: 1 | -1): Two {
  const d = clamp(Math.hypot(y, z), Math.abs(a - b) + 0.02, (a + b) * 0.995), base = (Math.atan2(z, -y) * 180) / Math.PI, up = (Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)) * 180) / Math.PI, low = (Math.acos(clamp((b * b + d * d - a * a) / (2 * b * d), -1, 1)) * 180) / Math.PI;
  return [base - way * up, base + way * low];
}

/** how a body lies in what carries it, when nobody says: for whoever writes the block */
export function turnFor(by: WorldSupport["by"], move: WorldSupport["move"], kind: MediumKind = "air"): number {
  if (by === "belly" || by === "knees" || (by === "hands+feet" && move !== "climb") || move === "crawl") return 82;
  if (by === "back") return -84;
  if (by === "head") return 180;
  if (by === "medium") return kind === "water" ? (move === "kick" || move === "stroke" || move === "glide" ? 80 : move === "paddle" ? 55 : 8) : kind === "vacuum" ? 14 : 80;
  return 0;
}
/** movements a second when the block names none */
const RATE: Partial<Record<WorldSupport["move"], number>> = { kick: 2, stroke: 0.55, paddle: 0.9, climb: 0.5, crawl: 0.75, spin: 0.5, walk: 0.8, run: 1.3 };
/** its rate; in water and in space everything is slower */
export const rateOf = (s: WorldSupport, m: Medium): number => s.rate ?? (RATE[s.move] ?? 0.5) * (s.move === "kick" || s.move === "stroke" ? 1 : m.kind === "vacuum" && s.move === "spin" ? 0.12 : m.tempo);

/** metres climbed in one round of four moves by a grown-up */
export const STRIDE = 0.36;
/** a foot goes where the hand of its side was, some rounds later: the same ledges serve both */
const FOOT = 0.92 - 3.75 * STRIDE;
/** how far his middle hangs off the wall he climbs, and off a rope */
export const OFF = { wall: 0.42, rope: 0.14 };
/**
 * Climbing, from the metres gone: right hand, left foot, left hand, right foot. One of the four moves, three hold, then the
 * body rises. `limbs` are heights over the start; each stands still but for its own turn.
 */
export function climbNow(gone: number, k = 1): { body: number; limbs: [number, number, number, number]; moving: number } {
  const S = STRIDE * k, q = (4 * gone) / S, n = Math.floor(q), f = q - n, now = ((n % 4) + 4) % 4;
  const limb = (j: number) => S * (Math.floor((n - 1 - j) / 4) + (now === j ? soft(0, 0.45, f) : 0) + j / 4) + (j % 2 ? FOOT : 0.92) * k;
  return { body: (S / 4) * (n + soft(0.35, 1, f)), limbs: [limb(0), limb(1), limb(2), limb(3)], moving: f < 0.45 ? now : -1 };
}

/** every place of that wall a hand or a foot of this climber will ever hold, from its bottom to its top: they stand still while he goes past them */
function knobsOf(start: P3, slope: P3, left: P3, k: number, on: WorldSurface | undefined, into: P3): P3[] {
  if (!on?.from || !on.to) return []; const S = STRIDE * k, lo = Math.min(on.from[1], on.to[1]) + 0.15, hi = Math.max(on.from[1], on.to[1]) - 0.1, out: P3[] = [];
  for (const j of [0, 2]) { const side = (j ? 1 : -1) * 0.22 * k, h0 = (j / 4) * S + 0.92 * k, a = Math.ceil((lo - start[1] - h0) / S), b = Math.min(a + 60, Math.floor((hi - start[1] - h0) / S)); for (let m = a; m <= b; m++) out.push(add(add(add(start, into), mul(slope, m * S + h0)), mul(left, side))); }
  return out;
}

/**
 * One moment of a carried body. `s` as worldAt hands it out (turns are numbers; keys are read at their start), t in SECONDS.
 * at: where its middle (on feet: its soles) really is, a swing or a bob included.
 */
export function carried(s: WorldSupport, m: Medium, w: SupportNow): { free: Carried; at: P3 } {
  const t = w.t, seed = (w.seed % 97) * 0.37, talk = Number(w.talking) || 0, k = (w.h ?? 1.7) / 1.7, e = s.effort ?? 1, hz = rateOf(s, m), ph = TAU * hz * t + seed, water = m.kind === "water", empty = m.kind === "vacuum";
  let pitch = valueAt(s.turn.pitch, 0, 0), roll = valueAt(s.turn.roll, 0, 0), yaw = valueAt(s.turn.yaw, 0, 90), at: P3 = w.at ? [...w.at] : [0, 0, 0];
  const d = (p: number, i: number) => drift(t, p, seed + i * 1.7), out = (a: Partial<Carried>): { free: Carried; at: P3 } => ({ free: { ...STANDS, plant: false, ...a, pitch, roll, yaw }, at });
  /** treading water, or a word with somebody down there: hands scull, the legs go round */
  const tread = (): Pick<Carried, "armN" | "armF" | "legN" | "legF" | "head"> => { const q = TAU * 0.62 * t + seed; return { armN: arm(48 + 15 * Math.sin(q), 34 + 16 * Math.cos(q)), armF: arm(42 + 15 * Math.sin(q + 2.7), 38 + 16 * Math.cos(q + 2.7)), legN: leg(34 + 20 * Math.sin(q), 52 + 26 * Math.cos(q)), legF: leg(30 + 20 * Math.sin(q + Math.PI), 52 + 26 * Math.cos(q + Math.PI)), head: 4 }; };

  // ── hand over hand along a line over his head: one hand holds while the other passes it
  if (s.by === "hands" && w.on?.kind === "rope" && w.gone !== undefined && Math.abs(w.normal?.[1] ?? 0) > 0.5 && (s.move === "climb" || s.move === "walk")) {
    const S = 0.62 * k, g = w.gone, way = yaw < 0 ? -1 : 1, q = [g / S, g / S - 0.5].map((v, i) => { const n = Math.floor(v), f = v - n; return { x: S * (n + soft(0, 0.4, f) + i / 2 - 0.27) - g, up: f < 0.4 ? Math.sin((Math.PI * f) / 0.4) : 0 }; });
    pitch += 9 * Math.sin((TAU * g) / S + 0.6); const b = turned(at, pitch, yaw, roll), line = w.on, hold = q.map((h): P3 => { const x = at[0] + way * h.x; return [x, heightAt(line, x, at[2], t) + 0.1 * k * h.up, at[2]]; });
    const [a0, a1] = hold.map((p) => { const o: P3 = [p[0] - b.p[0], p[1] - b.p[1], p[2] - b.p[2]]; return two(dot(o, b.y) - 0.5 * k, dot(o, b.z), 0.3 * k, 0.32 * k, 1); });
    return out({ armN: a0, armF: a1, legN: leg(14 + 16 * Math.sin((TAU * g) / S), 34), legF: leg(4 - 16 * Math.sin((TAU * g) / S), 28), head: 10, reach: { hand: hold } });
  }
  // ── climbing a wall, a ladder, a rope; hand over hand along a line. The hands and feet stay where they hold
  if (s.move === "climb" && (s.by === "hands+feet" || s.by === "hands" || s.by === "harness" || s.by === "feet")) {
    const rope = w.on?.kind === "rope", gone = w.gone ?? hz * STRIDE * k * t, c = climbNow(gone, k), n = w.normal ?? ([-1, 0, 0] as P3), len = Math.hypot(n[0], n[2]);
    if (len > 0.2) yaw = (Math.atan2(-n[0], -n[2]) * 180) / Math.PI;
    const upright = turned([0, 0, 0], 0, yaw), way0 = (((yaw % 360) + 540) % 360) - 180, slope: P3 = len > 0.2 ? [(-n[0] * n[1]) / len, len, (-n[2] * n[1]) / len] : [0, 1, 0];
    at = add(at, mul(slope, c.body - gone)); pitch += (Math.atan2(-n[1], Math.max(0.2, len)) * 180) / Math.PI * -0.7 + (rope ? 0 : 9); roll += (c.moving === 0 || c.moving === 1 ? 1 : -1) * 2.2 * (c.moving < 0 ? 0 : 1);
    // (whoever has something to say turns out from the wall to say it, over the shoulder: the hands and feet stay where they hold)
    if (talk > 0) yaw = way0 - Math.sign(way0 || 1) * Math.min(Math.abs(way0), 40) * soft(0, 1, talk);
    const gap = (rope ? OFF.rope : OFF.wall) * k, wide = rope ? 0.02 : 0.27, f = turned(at, pitch, yaw, roll), at0 = c.body, pts = c.limbs.map((h, j): P3 => { const side = j === 0 || j === 3 ? -1 : 1, lift = c.moving === j ? 0.09 * k : 0; return add(add(add(at, mul(n, lift - gap)), mul(slope, h - at0)), mul(upright.x, side * (j % 2 ? wide * 0.6 : wide) * k)); });
    // (and the hands come down to hold at the shoulder, so that no arm is before the face)
    if (talk > 0) for (const j of [0, 2]) { const high = dot([pts[j][0] - at[0], pts[j][1] - at[1], pts[j][2] - at[2]], slope) - 0.44 * k; if (high > 0) pts[j] = add(pts[j], mul(slope, -high * soft(0, 1, talk))); }
    const into = (p: P3, joint: P3) => { const o = [p[0] - f.p[0], p[1] - f.p[1], p[2] - f.p[2]] as P3; return [dot(o, f.y) - joint[1], dot(o, f.z) - joint[2]] as const; };
    const hand = (j: number) => { const [y, z] = into(pts[j], [0, 0.5 * k, 0]); return two(y, z, 0.3 * k, 0.32 * k, 1); }, foot = (j: number) => { const [y, z] = into(pts[j], [0, 0, 0]); return two(y, z, 0.43 * k, 0.43 * k, -1); };
    return out({ armN: hand(0), armF: hand(2), legN: foot(3), legF: foot(1), head: 16, reach: { clear: !rope, ...(rope ? {} : { into: mul(n, -1), knobs: knobsOf(add(at, mul(slope, -c.body)), slope, upright.x, k, w.on, mul(n, -gap)) }), hand: [pts[0], pts[2]], foot: s.by === "hands" && !rope ? undefined : [pts[3], pts[1]] } });
  }
  // ── hanging by the hands: the body is a pendulum under them, the legs come late
  if (s.by === "hands") {
    const L = 1.12 * k, T = TAU * Math.sqrt((L * 1.25) / Math.max(1.6, m.g || 1.6)), sway = 5 + 4 * e, shake = e >= 3 ? 1.3 * Math.sin(t * 43 + seed) : 0, pivot = add(at, [0, L, 0]), q = (TAU * t) / T + seed; let hold = pivot;
    pitch += sway * Math.sin(q) + shake; roll += 2 * d(3.4, 1);
    const b = turned([0, 0, 0], pitch, yaw, roll); at = add(pivot, mul(b.y, -L));
    // (beside the end of a roof, or before its front: the body hangs clear of the slab and the hands reach in over its edge)
    const flat = w.on?.kind === "flat" && w.on.from && w.on.to && w.at ? w.on : undefined, x0 = flat ? Math.min(flat.from![0], flat.to![0]) : 0, x1 = flat ? Math.max(flat.from![0], flat.to![0]) : 0, X = w.at?.[0] ?? 0, front = !!flat && X > x0 && X < x1 && (w.at?.[2] ?? 0) > 0.62;
    if (flat && X <= x0) hold = [x0 + 0.05 * k, hold[1], hold[2]]; else if (flat && X >= x1) hold = [x1 - 0.05 * k, hold[1], hold[2]]; else if (front) hold = [hold[0], hold[1], 0.57];
    const late = Math.sin(q - 0.9), side: P3 = front ? [(Math.cos((yaw * Math.PI) / 180) < 0 ? -1 : 1) * 0.24 * k, 0, 0] : mul(turned([0, 0, 0], 0, yaw).x, 0.2 * k);
    return out({ armN: arm(174, 6), armF: arm(172, 7), legN: leg(6 + sway * 1.3 * late, 20 + 10 * late), legF: leg(-4 + sway * 1.1 * Math.sin(q - 1.2), 14 + 8 * late), head: 14, reach: { clear: true, hand: [add(hold, mul(side, -1)), add(hold, side)] } });
  }
  // ── on the ground on all fours, or flat on the belly under smoke or a wire
  if (s.move === "crawl" || s.by === "knees" || s.by === "hands+feet") {
    const go = s.move === "crawl" ? 1 : 0, a = Math.sin(ph) * go, b = Math.sin(ph + Math.PI) * go, down = pitch;
    if (s.by === "belly") return out({ armN: arm(118 + 34 * a, 44 - 26 * a), armF: arm(118 + 34 * b, 44 - 26 * b), legN: leg(28 + 26 * b, 52 + 34 * b), legF: leg(28 + 26 * a, 52 + 34 * a), head: 30, plant: false });
    if (s.by === "hands+feet") return out({ armN: arm(down + 4 + 20 * a, 8), armF: arm(down + 4 + 20 * b, 8), legN: leg(down + 16 + 20 * b, 34 + 12 * b), legF: leg(down + 16 + 20 * a, 34 + 12 * a), head: 34, plant: true });
    return out({ armN: arm(down - 2 + 20 * a, 8), armF: arm(down - 2 + 20 * b, 8), legN: leg(down + 16 * b, 90), legF: leg(down + 16 * a, 90), head: 34, plant: true });
  }
  if (s.by === "person") return out({ armN: arm(70, 46), armF: arm(64, 50), legN: leg(74, 82), legF: leg(70, 84), head: 6 });
  if (s.by === "head") return out({ armN: arm(138, 62), armF: arm(134, 66), legN: leg(3 + 3 * d(1.7, 1), 5), legF: leg(-3 + 3 * d(1.9, 2), 5), head: 0 });

  // ── on moving ground: sideways, low, wide, arms out, always a little correction
  if (s.by === "feet") {
    if (s.move === "bounce" || w.on?.kind === "bounce") { const b = bounceAt(w.on ?? { id: s.who, kind: "bounce", mat: "", grip: 1 }, t), low = b.on ? soft(0, 0.44, -b.y) : 0, fly = b.on ? 0 : soft(-0.1, (w.on?.A ?? 1.2) * 1.02, b.y); return out({ armN: arm(mix(20, 128, fly) - 30 * low, 30), armF: arm(mix(-10, 118, fly) - 20 * low, 34), legN: leg(8 + 46 * low + 12 * fly, 12 + 78 * low + 24 * fly), legF: leg(-2 + 46 * low - 8 * fly, 12 + 78 * low + 20 * fly), plant: b.on, head: 4 }); }
    if (s.move === "spin") { yaw += 360 * hz * t; return out({ armN: arm(66, 40), armF: arm(60, 46), legN: leg(5, 8), legF: leg(28, 86), plant: true }); }
    if ((s.move === "walk" || s.move === "run") && m.kind === "thin") { const q = ph / 2, a = Math.sin(q), up = Math.abs(Math.cos(q)); pitch += 8; return out({ armN: arm(20 - 34 * a, 34), armF: arm(20 + 34 * a, 34), legN: leg(12 + 32 * a, 24 + 30 * up), legF: leg(12 - 32 * a, 24 + 30 * up), plant: up < 0.3, head: 4 }); }
    const n = w.normal ?? ([0, 1, 0] as P3), f = turned([0, 0, 0], 0, yaw), tip = (Math.atan2(dot(n, f.z), n[1]) * 180) / Math.PI, side = (Math.atan2(-dot(n, f.x), n[1]) * 180) / Math.PI, rope = w.on?.kind === "rope", surf = w.on?.kind === "breaker" || s.move === "slide" || s.move === "glide";
    // 35 % of the slope goes into the trunk, the knees take the rest
    const deck = w.on?.kind === "deck" ? deckAt(w.on, t - 0.25).tilt : 0, wob = d(0.72, 1) * (3 + 2 * e), low = surf ? 1 : rope ? 0.35 : 0.45, slope = clamp(Math.max(Math.abs(tip), Math.abs(side)) / 45, 0, 1);
    pitch += clamp(tip, -60, 60) * 0.35 + wob * 0.6 + (surf ? 14 : 0); roll += clamp(side, -60, 60) * 0.35 + (rope ? wob * 1.5 : 0) + (Math.abs(Math.cos((yaw * Math.PI) / 180)) * deck) / 6;
    if (s.move === "walk" && rope) { const a = Math.sin(ph); return out({ armN: arm(82 + 9 * d(0.9, 3), 10), armF: arm(-86 + 9 * d(0.8, 4), 10), legN: leg(6 + 20 * a, 14 + 14 * Math.max(0, Math.cos(ph))), legF: leg(6 - 20 * a, 14 + 14 * Math.max(0, -Math.cos(ph))), plant: true, head: -6 }); }
    const knee = 20 + 30 * low + 12 * slope + 6 * d(0.64, 2);
    return out({ armN: arm(74 + 15 * d(0.7, 3), 18 + 12 * d(0.9, 5)), armF: arm(-78 + 15 * d(0.82, 4), 16 + 10 * d(1, 6)), legN: leg(14 + knee * 0.72, knee + 4), legF: leg(-20 * low + knee * 0.22, knee * 0.92), plant: true, head: surf ? 16 : 0 });
  }

  // ── hanging in a harness: under a parachute both hands on the lines, else sitting in the straps
  if (s.by === "harness") {
    const chute = /chute|glider|প্যারাসুট/i.test(s.on ?? "") || s.move === "glide", q = (TAU * t) / 3.4 + seed; pitch += (chute ? 6 : 3) * Math.sin(q); roll += 3 * Math.sin(q * 0.7 + 1); if (!chute) yaw += 14 * d(6, 2);
    return out(chute ? { armN: arm(150, 22), armF: arm(146, 26), legN: leg(20 + 5 * Math.sin(q - 0.8), 34), legF: leg(8 + 5 * Math.sin(q - 1.1), 26), head: 0 } : { armN: arm(48 + 4 * d(2, 1), 62), armF: arm(40 + 4 * d(2.2, 2), 66), legN: leg(56 + 4 * Math.sin(q - 0.6), 62), legF: leg(48 + 4 * Math.sin(q - 0.9), 58), head: 4 });
  }
  // ── on the back: floating, or sliding feet first
  if (s.by === "back") return out(s.move === "slide" ? { armN: arm(150 + 8 * d(0.8, 1), 14), armF: arm(140 + 8 * d(0.9, 2), 18), legN: leg(16 + 4 * d(0.7, 3), 14), legF: leg(6, 10), head: -24 } : { armN: arm(34 + 12 * Math.sin(t * 2.2 + seed), 22), armF: arm(28 + 12 * Math.sin(t * 2.2 + seed + 2), 24), legN: leg(6 + 5 * Math.sin(t * 3 + seed), 12), legF: leg(4 - 5 * Math.sin(t * 3 + seed), 12), head: -8 });
  if (s.by === "belly") return out({ armN: arm(150 + 8 * d(1.2, 1), 20), armF: arm(142 + 8 * d(1.3, 2), 24), legN: leg(-2 + 4 * d(1, 3), 10), legF: leg(-8 + 4 * d(1.1, 4), 16), head: 34 });

  // ── turning over in the air, in water or in space
  if (s.move === "spin") { pitch += 360 * hz * t; roll += empty ? 20 * d(9, 1) : 0; return out(empty || e < 1 ? { armN: arm(62 + 8 * d(3, 1), 40), armF: arm(38 + 8 * d(3.4, 2), 44), legN: leg(40 + 6 * d(3.8, 3), 64), legF: leg(26 + 6 * d(4, 4), 58), head: 0 } : { armN: arm(58, 66), armF: arm(54, 70), legN: leg(108, 124), legF: leg(104, 122), head: -22 }); }
  // ── nothing holds and nothing pulls: soft joints, floating arms, one slow turn
  if (empty) { pitch += 7 * d(9, 1) + (s.move === "still" ? 0 : 10); roll += 6 * d(11, 2); return out({ armN: arm(56 + 7 * d(4.6, 3), 36 + 8 * d(5, 4)), armF: arm(36 + 7 * d(5.2, 5), 40 + 8 * d(4.2, 6)), legN: leg(40 + 5 * d(5.6, 7), 62 + 6 * d(6, 8)), legF: leg(24 + 5 * d(6.2, 9), 52 + 6 * d(5.4, 2)), head: 4 }); }
  if (water) {
    at = add(at, [0, 0.045 * k * Math.sin(TAU * 0.33 * t + seed), 0]);
    const lies = pitch > 40, dive = pitch > 140;
    if (!lies) { pitch += 4 * d(3.2, 1); roll += 4 * d(4, 2); return out(tread()); }
    const fins = hz < 1.3, A = (fins ? 21 : 13) + 2 * e, kick = (o: number): Two => leg((fins ? 0 : 3) + A * Math.sin(ph + o), (fins ? 18 : 15) - (fins ? 13 : 11) * Math.sin(ph + o - 0.5));
    const over = s.move === "stroke" ? { ...crawlArms(ph), legN: leg(3 + 12 * Math.sin(ph * 3), 15 - 11 * Math.sin(ph * 3 - 0.5)), legF: leg(3 - 12 * Math.sin(ph * 3), 15 + 11 * Math.sin(ph * 3 - 0.5)), head: 24 }
      : s.move === "paddle" ? { armN: arm(88 + 34 * Math.sin(ph), 40 - 24 * Math.cos(ph)), armF: arm(88 - 34 * Math.sin(ph), 40 + 24 * Math.cos(ph)), legN: kick(0), legF: kick(Math.PI), head: 32 }
      : s.move === "kick" ? { armN: arm(164 + 4 * d(2.6, 1), 8), armF: fins ? arm(10 + 5 * d(2.9, 2), 10) : arm(158 + 4 * d(2.4, 3), 10), legN: kick(0), legF: kick(Math.PI), head: dive ? 6 : 25 }
      : { armN: arm(168 + 3 * d(3, 1), 6), armF: arm(162 + 3 * d(3.2, 2), 8), legN: leg(2 + 4 * d(2, 3), 8), legF: leg(-4 + 4 * d(2.2, 4), 10), head: dive ? 0 : 18 };
    roll += s.move === "stroke" ? 24 * Math.sin(ph) : 5 * d(3, 6);
    // to speak he stops, comes upright and holds his place with his hands
    if (talk > 0) { const u = soft(0, 1, talk), q = tread(), z = (a: Two, b: Two): Two => { const turn = a[0] < -90 ? 360 : 0; return [mix(a[0] + turn, b[0], u), mix(a[1] + turn, b[1], u)]; }; pitch = mix(pitch, 24, u); roll *= 1 - u; return out({ armN: z(over.armN, q.armN), armF: z(over.armF, q.armF), legN: z(over.legN, q.legN), legF: z(over.legF, q.legF), head: mix(over.head, q.head, u) }); }
    return out(over);
  }
  // ── air: falling free, face down in an arch; head first straight as an arrow; upright with everything flailing
  const gust = (i: number) => (1.5 + 1.2 * e) * (0.6 * Math.sin(t * 17 + i * 2.1 + seed) + 0.4 * Math.sin(t * 29 + i * 1.3));
  if (pitch > 140) return out({ armN: arm(170 + gust(1) * 0.5, 6), armF: arm(166 + gust(2) * 0.5, 8), legN: leg(2 + gust(3) * 0.5, 6), legF: leg(-4 + gust(4) * 0.5, 9), head: 6 });
  if (pitch > 40) { if (s.move === "glide") return out({ armN: arm(166 + gust(1) * 0.4, 5), armF: arm(-16 + gust(2) * 0.4, 10), legN: leg(-2 + gust(3) * 0.4, 6), legF: leg(-6 + gust(4) * 0.4, 14), head: 34 }); pitch += 5 * d(2.1, 1); roll += 6 * d(2.7, 2); return out({ armN: arm(-128 + gust(1), 38), armF: arm(-104 + gust(2), 30), legN: leg(-14 + gust(3), 56 + gust(5)), legF: leg(-6 + gust(4), 44 + gust(6)), head: 28 }); }
  // (held upright at one height is standing up there, on a sill, on a cart: the legs are straight and one arm calls for help)
  if (s.by === "none" && s.move === "glide" && Math.abs(pitch) < 6) { const w = Math.sin(TAU * 0.9 * t + seed); return out({ armN: arm(138 + 16 * w, 26 + 10 * w), armF: arm(16 + 3 * w, 12), legN: leg(4, 3), legF: leg(-5, 3), head: 4 * w }); }
  const q = TAU * 1.35 * t + seed; pitch += 8 * d(1.4, 1); roll += 8 * d(1.7, 2);
  return out({ armN: arm(128 + 34 * Math.sin(q), 34 + 18 * Math.cos(q)), armF: arm(112 + 34 * Math.sin(q + 2.4), 38 + 18 * Math.cos(q + 2.4)), legN: leg(32 + 28 * Math.sin(q * 0.9 + 1), 54 + 20 * Math.cos(q * 0.9)), legF: leg(14 + 28 * Math.sin(q * 0.9 + 3.6), 50 + 20 * Math.cos(q * 0.9 + 3)), head: 8 });
}
/** front crawl: each arm pulls down past the hip for 60 % of its round, then comes back over the water with a high elbow */
function crawlArms(ph: number): { armN: Two; armF: Two } {
  const one = (p: number): Two => { const u = (((p / TAU) % 1) + 1) % 1; if (u < 0.6) { const v = u / 0.6; return arm(170 - 190 * (0.35 * v + 0.65 * soft(0, 1, v)), 8 + 52 * Math.sin(Math.PI * v)); } const v = (u - 0.6) / 0.4; return arm(-20 - 170 * (0.4 * v + 0.6 * soft(0, 1, v)), 8 + 66 * Math.sin(Math.PI * v)); };
  return { armN: one(ph), armF: one(ph + Math.PI) };
}

// ───────────── from one way of being carried to the next, as a body does it ─────────────
/**
 * One pose on the way. `hip`: how high the hips are over what he gets up from or down to, 1 is his own standing hip height;
 * `along`: how much of the way (over the ground) is done. Angles are in the body as everywhere here: what hangs straight down in
 * the world is at the pitch.
 */
type Stop = { sec: number; hip: number; along: number; free: Pick<Carried, "pitch" | "armN" | "armF" | "legN" | "legF" | "head">; /** the hands still hold what he hung from */ holds?: true };
const stop = (sec: number, hip: number, along: number, pitch: number, armN: Two, armF: Two, legN: Two, legF: Two, head: number, holds?: true): Stop => ({ sec, hip, along, free: { pitch, armN, armF, legN, legF, head }, ...(holds ? { holds } : {}) });
const FOURS = stop(0.42, 0.51, 1, 82, arm(80, 8), arm(80, 8), leg(82, 90), leg(82, 90), 30);
/** upright on both knees; one foot set down before him with a hand on that knee; pushing up over it */
const KNEES = (sec: number) => stop(sec, 0.52, 1, 14, arm(34, 30), arm(26, 30), leg(14, 90), leg(14, 90), 4), KNEE = (sec: number) => stop(sec, 0.55, 1, 26, arm(62, 22), arm(30, 34), leg(104, 82), leg(20, 88), 6), PUSH = (sec: number) => stop(sec, 0.8, 1, 32, arm(54, 20), arm(24, 30), leg(80, 62), leg(16, 40), 8);
/** sitting on the floor with a hand behind him; feet under him, knees at the chest; both legs push */
const SITS = (sec: number) => stop(sec, 0.2, 0.15, -16, arm(-26, 6), arm(48, 24), leg(98, 98), leg(92, 88), 2), SQUAT = (sec: number) => stop(sec, 0.36, 0.8, 42, arm(84, 20), arm(76, 24), leg(146, 126), leg(140, 122), 14), RISES = (sec: number) => stop(sec, 0.74, 1, 36, arm(52, 24), arm(40, 26), leg(92, 80), leg(86, 76), 10);
/** up over an edge: the chin over it, the arms pressing with the belly on it, a knee on top. `hip` counts from the edge itself */
const CHIN = stop(0.5, -0.78, 0.02, 6, arm(150, 60), arm(148, 62), leg(24, 44), leg(-4, 30), 8, true), PRESS = stop(0.46, 0.04, 0.3, 44, arm(56, 40), arm(52, 44), leg(34, 26), leg(20, 34), 20, true), OVER = stop(0.42, 0.44, 0.75, 66, arm(66, 14), arm(62, 16), leg(142, 128), leg(48, 40), 24);
export type Kind = "feet" | "fours" | "belly" | "back" | "hang" | "other";
export const kindOf = (s: Pick<WorldSupport, "by" | "move">): Kind => s.by === "feet" ? (/^(?:still|walk|run)$/.test(s.move) ? "feet" : "other") : s.by === "belly" ? "belly" : s.by === "back" ? (s.move === "slide" ? "other" : "back") : s.by === "knees" || (s.by === "hands+feet" && s.move !== "climb") ? "fours" : s.by === "hands" && s.move !== "climb" ? "hang" : "other";
/** what lies between two ways of being carried, and the seconds from the last of it to the new one */
function stopsOf(a: Kind, b: Kind): { stops: Stop[]; last: number } {
  const up = [{ ...KNEES(0.34), along: 0.12 }, { ...KNEE(0.32), along: 0.4 }, { ...PUSH(0.28), along: 0.85 }];
  if (b === "feet") { if (a === "fours") return { stops: up, last: 0.3 }; if (a === "belly") return { stops: [{ ...FOURS, along: 0.05 }, ...up], last: 0.3 }; if (a === "back") return { stops: [SITS(0.88), SQUAT(0.38), RISES(0.26)], last: 0.3 }; if (a === "hang") return { stops: [CHIN, PRESS, OVER, KNEE(0.36), PUSH(0.28)], last: 0.3 }; }
  if (a === "feet") { if (b === "fours") return { stops: [{ ...KNEE(0.38), along: 0.3 }, { ...KNEES(0.26), along: 0.6 }], last: 0.38 }; if (b === "belly") return { stops: [{ ...KNEE(0.38), along: 0.3 }, { ...KNEES(0.26), along: 0.6 }, FOURS], last: 0.42 }; if (b === "back") return { stops: [SQUAT(0.4), { ...SITS(0.32), along: 1 }], last: 0.86 }; if (b === "hang") return { stops: [], last: 0.45 }; }
  const low = (k: Kind) => k === "fours" || k === "belly" || k === "back"; if (low(a) && low(b)) return { stops: [], last: (a === "back") !== (b === "back") ? 0.8 : 0.5 };
  return { stops: [], last: 0.36 };
}
/** one end of the way: where the middle of his hips is, how high that is over the ground there, and his pose */
export type End = { kind: Kind; hips: P3; ground: number; free: Carried };
/** he gets up a little before the spot he will stand on: the foot goes there first, and the head was further ahead than the feet */
const SHORT = 0.5;
export type Passing = { sec: number; /** metres a second he crawls on his way out before he gets up */ first: number };
/** how long it takes, and how much of it he only goes there: whoever lies under a table comes out first and gets up then */
export function passing(a: Kind, b: Kind, far: number): Passing { const q = stopsOf(a, b), sec = q.stops.reduce((n, s) => n + s.sec, q.last), first = b === "feet" && (a === "fours" || a === "belly") && far > 0.8 ? clamp((far - SHORT) / 0.95, 0.2, 1.8) : 0; return { sec: sec + first, first }; }
const nums = (f: Carried, hip: number, along: number, y: number): number[] => [f.pitch, f.roll, f.yaw, f.armN[0], f.armN[1] - f.armN[0], f.armF[0], f.armF[1] - f.armF[0], f.legN[0], f.legN[1] - f.legN[0], f.legF[0], f.legF[1] - f.legF[0], f.head, hip, along, y];
/** through all of `q` at their times without a corner and without swinging past any of them */
function through(ts: readonly number[], q: readonly (readonly number[])[], t: number): number[] {
  const n = ts.length - 1; if (t <= ts[0]) return [...q[0]]; if (t >= ts[n]) return [...q[n]]; let i = 1; while (ts[i] < t) i++;
  const T = ts[i] - ts[i - 1], u = (t - ts[i - 1]) / T, u2 = u * u, u3 = u2 * u, rise = (j: number, k: number) => (q[j][k] - q[j - 1][k]) / Math.max(1e-6, ts[j] - ts[j - 1]);
  const way = (j: number, k: number) => { if (j <= 0 || j >= n) return 0; const l = rise(j, k), r = rise(j + 1, k); return l * r <= 0 ? 0 : (2 * l * r) / (l + r); };
  return q[0].map((_, k) => (2 * u3 - 3 * u2 + 1) * q[i - 1][k] + (u3 - 2 * u2 + u) * T * way(i - 1, k) + (3 * u2 - 2 * u3) * q[i][k] + (u3 - u2) * T * way(i, k));
}
/**
 * `t` seconds into the change from `a` to `b`, which has `sec` seconds for all of it. Both ends move on while it lasts. `leg` is his
 * standing hip height in metres. The hips are what is placed, never the soles, so nobody turns about his feet into the floor.
 */
export function change(a: End, b: End, t: number, sec: number, leg: number): { hips: P3; ground: number | undefined; free: Carried } {
  const { stops, last } = stopsOf(a.kind, b.kind), far = Math.hypot(b.hips[0] - a.hips[0], b.hips[2] - a.hips[2]), p = passing(a.kind, b.kind, far), all = p.sec, s = all > 0 ? sec / all : 1, first = p.first * s;
  const near1 = first > 0 ? 1 - SHORT / far : 0, from = a.hips[1] - a.ground, to = b.hips[1] - b.ground, edge = a.kind === "hang", base = (k: number) => (edge ? to : mix(from, to, k));
  const out = first > 0 ? soft(0, first, t) : 0, ts = [first], q = [nums(a.free, 0, near1, a.hips[1])]; let at = first;
  for (const g of stops) { at += g.sec * s; ts.push(at); const along = near1 + (1 - near1) * g.along; q.push(nums({ ...a.free, ...g.free, roll: 0, yaw: 0 }, g.hip, along, base(along) + g.hip * leg)); }
  ts.push(at + last * s); q.push(nums(b.free, 1, 1, b.hips[1]));
  // (angles go the short way round, each from the one before; the way he faces turns over the whole of it)
  const near = (x: number, y: number) => x + ((((y - x) % 360) + 540) % 360) - 180, yaw0 = a.free.yaw, yaw1 = near(yaw0, b.free.yaw); q.forEach((v, i) => { v[2] = i === q.length - 1 ? yaw1 : mix(yaw0, yaw1, (ts[i] - ts[0]) / Math.max(1e-6, ts[ts.length - 1] - ts[0])); if (i) for (const k of [0, 1, 3, 5, 7, 9]) v[k] = near(q[i - 1][k], v[k]); });
  if (!stops.length) for (const v of q) v[13] = v === q[0] ? 0 : 1;
  const v = through(ts, q, t), along = first && t < first ? near1 * out : v[13], k = clamp((t - first) / Math.max(1e-6, sec - first), 0, 1), held = edge && t < first + (CHIN.sec + PRESS.sec) * s, low = a.kind !== "other" && b.kind !== "other" && a.kind !== "hang" && b.kind !== "hang" || edge && !held;
  const hips: P3 = [mix(a.hips[0], b.hips[0], along), v[14], mix(a.hips[2], b.hips[2], along)];
  // the hands let go of the edge one arm's movement long, and the feet come up on it in the same time: neither jumps
  const past = edge && !held ? soft(0, 0.5, t - first - (CHIN.sec + PRESS.sec) * s) : 1, kept = a.free.reach?.hand;
  const loose = past < 1 && kept ? kept.map((p, i): P3 | null => { if (!p) return null; const f = turned(hips, v[0], v[2], v[1]), q: Two = i ? [v[5], v[5] + v[6]] : [v[3], v[3] + v[4]], k1 = leg / 0.9, y = k1 * (0.5 - 0.3 * Math.cos((q[0] * Math.PI) / 180) - 0.32 * Math.cos((q[1] * Math.PI) / 180)), z = k1 * (0.3 * Math.sin((q[0] * Math.PI) / 180) + 0.32 * Math.sin((q[1] * Math.PI) / 180)), o = add(add(add(f.p, mul(f.y, y)), mul(f.z, z)), mul(f.x, (i ? 1 : -1) * 0.2 * k1)); return [mix(p[0], o[0], past), mix(p[1], o[1], past), mix(p[2], o[2], past)]; }) : undefined;
  const free: Carried = { pitch: v[0], roll: v[1], yaw: v[2], armN: [v[3], v[3] + v[4]], armF: [v[5], v[5] + v[6]], legN: [v[7], v[7] + v[8]], legF: [v[9], v[9] + v[10]], head: v[11], plant: low, ...(held && a.free.reach?.hand ? { reach: { hand: a.free.reach.hand } } : loose ? { reach: { hand: loose } } : !edge && k > 0.7 && b.free.reach ? { reach: b.free.reach } : !edge && k < 0.3 && a.free.reach ? { reach: a.free.reach } : {}) };
  return { hips, ground: low ? Math.max(0, hips[1] - (edge ? to : base(along)) + (edge ? (1 - past) * 0.5 * leg : 0)) : undefined, free };
}
