import type { P3 } from "../recipe/math";
import type { Carried } from "./support";
import type { Play1 } from "./types";

/**
 * HOW A PLAYER GETS ABOUT: runs with the ball or without it, goes round somebody, hangs in the air before a shot, ducks, is hit, falls and gets
 * up again. A post is where somebody begins; the moments "move", "jump", "duck", "fall", "rise" and "take" change that. Pure numbers of a
 * second, so foot, hand and ball meet in every frame, and nothing here knows a sport.
 */
/** seconds, not shares: when, and how long if it is told */
export type Ev = Play1 & { sec: number; dur?: number };
export type Runner = { id: string; role: string; at: P3; h: number };
/** where somebody is at a second */
export type Way = { at: P3; /** the way they are going, or went last */ dir?: P3; /** metres a second */ v: number; /** metres run so far */ gone: number; /** degrees of a turn on the way */ turn: number; /** off the ground */ up: number };
const TAU = Math.PI * 2, clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a: number, b: number, u: number) => a + (b - a) * u, soft = (a: number, b: number, v: number) => { const u = clamp((v - a) / (b - a || 1e-9)); return u * u * (3 - 2 * u); };
const add = (a: P3, b: P3, k = 1): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], flat = (a: P3, b: P3) => Math.hypot(b[0] - a[0], b[2] - a[2]), yawOf = (d: P3) => (Math.atan2(d[0], d[2]) * 180) / Math.PI;
const mix3 = (a: P3, b: P3, u: number): P3 => [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)];
const FEET = /^(?:move|jump)$/, OWN = /^(?:move|jump|take|duck|fall|rise)$/;
export const mine = (p: Runner, e: Ev) => e.who === p.id || e.who === p.role;
/** does anybody in this block get about at all? Blocks without it play as they always did */
export const getsAbout = (evs: readonly Play1[]) => evs.some((e) => OWN.test(e.phase));

/** how long a run takes when nobody has said it */
const lasts = (e: Ev, m: number) => Math.max(0.12, (e.dur ?? 0) || m / 3.6);
export function wayOf(p: Runner, evs: readonly Ev[], sec: number): Way {
  let at: P3 = p.at, dir: P3 | undefined, v = 0, gone = 0, turn = 0, up = 0; const l = evs.filter((e) => mine(p, e) && FEET.test(e.phase));
  const go = l.filter((e) => e.phase === "move" && Array.isArray(e.to)); go.forEach((e, i) => {
    if (e.sec > sec) return; const to = e.to as P3, m = flat(at, to), d = lasts(e, m), t = Math.min(sec, go[i + 1]?.sec ?? 1e9) - e.sec, u = clamp(t / d);
    if (m > 0.02) dir = [(to[0] - at[0]) / m, 0, (to[2] - at[2]) / m]; at = [mix(at[0], to[0], u), 0, mix(at[2], to[2], u)]; gone += m * u; v = u < 1 && sec < e.sec + d ? m / d : 0; if (e.result === "spin" && u < 1) turn = 360 * soft(0.05, 0.95, u);
  });
  for (const j of l) if (j.phase === "jump" && j.sec <= sec) {
    // up, and there as long as the story holds its breath: down once the ball has left the hand, or after the time that is given
    const hit = evs.find((e) => mine(p, e) && (e.phase === "contact" || e.phase === "serve") && e.sec >= j.sec), end = hit ? hit.sec + 0.05 : j.dur ? j.sec + j.dur : 1e9, held = j.result === "up" ? 1 : 0, rise = (t: number) => p.h * (0.27 * (held ? 1 : 1 - (1 - clamp(t / 0.34)) ** 2) + 0.05 * (1 - Math.exp(-(t + held) / 1.6))); const top = rise(Math.min(sec, end) - j.sec), t = sec - end; up = t <= 0 ? top : Math.max(0, top - 4.6 * t * t);
  }
  return { at: [at[0], up, at[2]], dir, v, gone, turn, up };
}

// ───────────── the ball in somebody's hands or at their feet ─────────────
export type Carrying = { ball: P3; free: Partial<Carried>; yaw: number; act: "run" | "ready" };
const running = (cyc: number, k: number): Partial<Carried> => { const s = Math.sin(cyc * TAU), leg = (q: number): [number, number] => [34 * k * q + 8, 34 * k * q + 8 - (q < 0.2 ? 24 + 44 * k * Math.max(0, 0.6 - q) : 8)], arm = (q: number): [number, number] => [36 * k * q, 36 * k * q + 76]; return { legN: leg(s), legF: leg(-s), armN: arm(-s), armF: arm(s), pitch: 10 * k, plant: false }; };
/** the ball leaves the hand, meets the floor and is back: 0 at the hand, 0.5 on the floor. A step a bounce when they run */
export const BOUNCE = 0.56;
export const bounceOf = (sec: number, r: number, top: number): { y: number; near: number } => { const c = Math.abs(Math.cos((Math.PI * sec) / BOUNCE)); return { y: r + (top - r) * c, near: soft(0.62, 0.92, c) }; };
/**
 * Whoever has the ball: at a run it goes from hand to floor beside them (or before the feet), standing it is between two hands, in the
 * air it is over the head. `fly`: a jump is on; `foot`: played with the foot.
 */
export function carry(p: Runner, w: Way, sec: number, faces: number, r: number, o: { foot?: boolean; still?: boolean; /** their face is to be seen under it */ shows?: boolean }): Carrying {
  const h = p.h, yaw = (w.v > 0.2 && w.dir ? yawOf(w.dir) : faces) + w.turn, a = (yaw * Math.PI) / 180, f: P3 = [Math.sin(a), 0, Math.cos(a)], side: P3 = [-f[2], 0, f[0]], cyc = w.gone / 1.7, runs = w.v > 0.2;
  // (a line is said with the ball on the shoulder: over the head it would be before the face of whoever has a big one. hand[0] is their right)
  if (w.up > 0.03 && o.shows) { const B = add(add([p.at[0], w.up + 0.74 * h, p.at[2]], f, 0.12 * h), side, 0.2 * h + r); return { ball: B, yaw, act: "ready", free: { pitch: -4, head: 4, armN: [70, 150], armF: [96, 104], legN: [16, -34], legF: [-4, -62], plant: false, reach: { hand: [add(add(B, [0, 1, 0], -r * 0.8), side, r * 0.4), null] } } }; }
  if (w.up > 0.03) { const B = add(add([p.at[0], w.up + 1.13 * h, p.at[2]], f, 0.13 * h), side, 0.03 * h); return { ball: B, yaw, act: "ready", free: { pitch: -5, head: 14, armN: [138, 184], armF: [138, 184], legN: [16, -34], legF: [-4, -62], plant: false, reach: { hand: [add(add(B, side, r * 0.8), f, -r * 0.6), add(add(B, side, -r * 0.92), f, -r * 0.35)] } } }; }
  if (o.foot) { const k = runs ? 0.5 + 0.5 * Math.sin(cyc * TAU * 2 - 0.6) : 0, B = add(add([p.at[0], r, p.at[2]], f, (runs ? 0.27 + 0.24 * k : 0.25) * h), side, 0.03 * h); return { ball: B, yaw, act: runs ? "run" : "ready", free: runs ? running(cyc, clamp(w.v / 4, 0.5, 0.9)) : { pitch: 4, armN: [16, 36], armF: [12, 32], legN: [12, 4], legF: [-10, -16], head: -8, plant: true } }; }
  if (r > 0.08 && !o.still) {
    // (their own right hand; the other arm keeps the others off)
    const top = 0.56 * h, q = bounceOf(sec, r, top), lead = runs ? 0.27 : 0.2, B = add(add([p.at[0], q.y, p.at[2]], f, lead * h), side, 0.21 * h), palm: P3 = [B[0], Math.max(0.47 * h, B[1] + r * 0.96), B[2]], low: Partial<Carried> = runs ? running(cyc, clamp(w.v / 4, 0.5, 0.85)) : { legN: [34, -20], legF: [14, -36], plant: true };
    return { ball: B, yaw, act: runs ? "run" : "ready", free: { ...low, pitch: runs ? 16 : 20, head: 14, armN: [42, 66], armF: [48, 112], reach: { hand: [palm, null] } } };
  }
  const B = add([p.at[0], (r > 0.08 ? 0.6 : 0.62) * h, p.at[2]], f, 0.2 * h + r * 0.5), g = Math.max(0.03, r * 0.94); return { ball: B, yaw, act: "ready", free: { ...(runs ? running(cyc, 0.7) : { legN: [16, -6] as [number, number], legF: [-8, -20] as [number, number], plant: true }), pitch: 6, head: 4, armN: [30, 96], armF: [30, 96], reach: { hand: [add(B, side, g), add(B, side, -g)] } } };
}

// ───────────── blows, and what they do ─────────────
/** the instant a blow lands stands still for a breath; both bodies keep the same time, and have made it up half a second later */
export const held = (t: number): number => (t < 0.06 || t > 0.62 ? t : t < 0.22 ? 0.06 + (t - 0.06) * 0.1 : 0.076 + (t - 0.22) * 1.36);
/** what a blow, a duck, a fall or getting up makes of a body at this second; null: nothing of that */
export function shaken(p: Runner, evs: readonly Ev[], sec: number, from: (who?: string) => P3 | undefined): { at: P3; yaw?: number; by: "feet" | "none"; act: "ready" | "down" | "sit"; free: Partial<Carried> } | null {
  const own = evs.filter((e) => mine(p, e)), last = own.filter((e) => /^(?:fall|rise)$/.test(e.phase) && e.sec <= sec).at(-1), t = last ? sec - last.sec : 0, foe = (e?: Ev): P3 => { const q = from(typeof e?.to === "string" ? e.to : undefined) ?? add(p.at, [0, 0, 1]), d = flat(q, p.at) || 1; return [(p.at[0] - q[0]) / d, 0, (p.at[2] - q[2]) / d]; };
  if (last) {
    const fall = last.phase === "fall" ? last : own.filter((e) => e.phase === "fall" && e.sec < last.sec).at(-1), d = last.dur || 0.62, u = last.phase === "fall" ? (last.dur === 0 ? 1 : soft(0, d, t)) : 1 - soft(0, Math.max(0.7, d), t);
    // down as the story has them: on the seat, on the knees or flat on the back; up the same way
    // (over the hip of whoever throws them: up, heels over head, and on the back on the other side)
    if (fall?.result === "over" && last.phase === "fall") { const way = foe(fall), h = p.h, v = Math.min(1, t / d), k = soft(0, 1, v), q = v < 1 ? 0 : Math.exp(-(t - d) * 7) * Math.sin((t - d) * 22); return { at: add([p.at[0], (mix(0.5, 0.09, k) + 0.62 * Math.sin(Math.PI * v) * (1 - 0.25 * v) + 0.03 * Math.abs(q)) * h, p.at[2]], way, -1.62 * k * (h / 1.7)), yaw: yawOf([-way[0], 0, -way[2]]), by: "none", act: "down", free: { pitch: 272 * soft(0.05, 0.95, v), head: 10 * (1 - k), legN: [mix(20, 26, k), mix(-30, -14, k)], legF: [mix(-6, 8, k), mix(-50, -20, k)], armN: [mix(70, 82, k), mix(90, 78, k)], armF: [mix(50, 96, k), mix(70, 92, k)], plant: false } }; }
    if (fall && u > 0.01) { const way = foe(fall), h = p.h, k = fall.result, end = k === "sit" ? { hip: 0.13, pitch: -16, slide: 0.24, legN: [86, 62], legF: [80, 70], armN: [-34, -20], armF: [-30, -12] } : k === "kneel" ? { hip: 0.29, pitch: 14, slide: 0.04, legN: [8, -84], legF: [2, -86], armN: [14, 30], armF: [10, 26] } : { hip: 0.09, pitch: -88, slide: 0.5, legN: [16, -8], legF: [4, -10], armN: [74, 70], armF: [88, 84] }, bend = Math.sin(Math.PI * u), two = (a: number[], b: number[]): [number, number] => [mix(a[0], b[0], u), mix(a[1], b[1], u) - 0 * bend];
      return { at: add([p.at[0], mix(0.5, end.hip, u * u) * h, p.at[2]], way, end.slide * h * u), yaw: yawOf([-way[0], 0, -way[2]]), by: "none", act: k === "sit" ? "sit" : "down", free: { pitch: end.pitch * u, head: k === "sit" ? 12 * u : 0, legN: two([12 + 40 * bend, -4 - 50 * bend], end.legN), legF: two([4 + 30 * bend, -8 - 50 * bend], end.legF), armN: two([40, 90], end.armN), armF: two([36, 80], end.armF), plant: false } }; }
  }
  const low = own.find((e) => e.phase === "duck" && sec > e.sec - 0.26 && sec < e.sec + (e.dur || 0.5)); if (low) { const s = sec - low.sec, k = Math.min(soft(-0.26, -0.02, s), 1 - soft((low.dur || 0.5) - 0.28, low.dur || 0.5, s)); const of = evs.find((e) => e.phase === "contact" && (e.to === p.id || e.to === p.role) && Math.abs(e.sec - low.sec) < 0.8), back = of ? foe({ ...of, to: of.who } as Ev) : [0, 0, 0] as P3; return { /* (under it and a little away, not into the legs of whoever swings) */ at: add(p.at, back, 0.22 * k), by: "feet", act: "ready", free: { pitch: 15 + 30 * k, head: 20 * k, legN: [30 + 48 * k, -16 - 22 * k], legF: [16 + 26 * k, -32 - 42 * k], armN: [44 + 20 * k, 132], armF: [40 + 16 * k, 126], plant: true } }; }
  // (hit so that they will go down: until then they stand there dazed, the guard gone)
  const goes = own.find((e) => e.phase === "fall" && e.sec > sec), felt = goes && evs.filter((e) => e.phase === "contact" && (e.to === p.id || e.to === p.role) && !/miss|block/.test(e.result ?? "") && e.sec < sec - 0.45).at(-1);
  if (goes && felt) { const q = sec - felt.sec, k = soft(0.45, 0.8, q), w = Math.sin(q * 3.1); return { at: add(p.at, [1, 0, 0], 0.09 * w * k), by: "feet", act: "ready", free: { /* (the knees give, the trunk goes round, the head hangs: a viewer sees that they are done for) */ pitch: 8 * k + 9 * Math.sin(q * 2.3), roll: 11 * w * k, head: 24 * k + 10 * w, armN: [mix(24, 14, k) + 12 * w, mix(86, 26, k)], armF: [mix(16, 4, k) - 12 * w, mix(80, 22, k)], legN: [mix(16, 34, k), mix(-10, -46, k)], legF: [mix(2, 8, k), mix(-18, -52, k)], plant: true } }; }
  const hit = evs.filter((e) => e.phase === "contact" && e.result !== "throw" && (e.to === p.id || e.to === p.role) && sec > e.sec - 0.12 && sec < e.sec + 0.62).at(-1); if (!hit || /miss/.test(hit.result ?? "")) return null;
  const s = sec - hit.sec, a = from(hit.who) ?? p.at, dd = flat(a, p.at) || 1, way: P3 = [(p.at[0] - a[0]) / dd, 0, (p.at[2] - a[2]) / dd];
  if (/block/.test(hit.result ?? "")) { const k = soft(-0.12, 0, s) * (1 - soft(0.2, 0.5, s)); return { at: add(p.at, way, 0.08 * k), by: "feet", act: "ready", free: { pitch: 8 - 10 * k, head: -6, legN: [30, -16], legF: [10, -34], armN: [52 + 26 * k, 138 + 14 * k], armF: [48 + 26 * k, 134 + 14 * k], plant: true } }; }
  if (s < 0) return null; const q = held(s), k = soft(0, 0.06, q) * (1 - soft(0.22, 0.6, q)), belly = hit.part === "belly", face = !belly && hit.part !== "leg" && hit.part !== "chest";
  return { at: add(p.at, way, 0.24 * k), by: "feet", act: "ready", free: { pitch: 10 + (belly ? 34 : -30) * k, /* (the head goes with the fist, the knees give under it) */ roll: face ? 9 * k : 0, head: (belly ? 10 : 40) * k, legN: [26 + 26 * k, -12 - 34 * k], legF: [8 - 10 * k, -30 - 40 * k], armN: [48 - 24 * k, 126 - 40 * k], armF: [42 - 50 * k, 120 - 60 * k], plant: true } };
}
export { mix3 as between };
