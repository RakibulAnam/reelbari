import { dist, type P3 } from "../recipe/math";
import { hash32 } from "../stage/seed";
import { fallen, MEDIUMS } from "./medium";
import { PERSON } from "./scale";
import type { Force, Scale } from "./types";

/**
 * An event that has a source, travels and changes what it meets. Everything here takes a force in SECONDS (worldAt hands those
 * out; `inSeconds` makes one): t when it starts, d how long it lasts, warns the seconds of sign before it.
 * A front fills the picture from its source on; its size is its height. A point's size is the radius of its full strength.
 */
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v), soft = (a: number, b: number, v: number) => { const u = clamp((v - a) / (b - a)); return u * u * (3 - 2 * u); };
/** m/s when the block names none. Light and heat are there at once; what spreads needs its whole time to fill its size */
const SPEED: Record<Force["kind"], number> = { push: Infinity, pull: Infinity, shake: 3000, burst: 340, flow: 8, wind: 14, heat: Infinity, cold: 2, spread: 0, light: Infinity, sound: 340 };
export const speedOf = (f: Force): number => (f.speed !== undefined && f.speed > 0 ? f.speed : f.kind === "spread" ? f.size / Math.max(0.1, f.d) : SPEED[f.kind]);
/** shares of a shot to seconds: starts, ends and warnings keep their share when the shot gets longer, speeds stay m/s */
/** what burns, blows or shakes from the first frame was there before the cut, and what goes on to the last frame goes on after it: neither swells nor dies at a cut */
const GOES_ON = /^(?:heat|wind|shake)$/;
export const inSeconds = (f: Force, dur: number): Force => ({ ...f, t: (f.t - (GOES_ON.test(f.kind) && f.t <= 0 ? 0.7 : 0)) * dur, d: (f.d + (GOES_ON.test(f.kind) ? (f.t <= 0 ? 0.7 : 0) + (f.t + f.d >= 0.999 ? 0.4 * f.d + 0.5 : 0) : 0)) * dur, ...(f.warns !== undefined ? { warns: f.warns * dur } : {}) });
/** where a force comes from. A side is just outside the picture, so that it comes IN; null: an id nobody has placed */
export function sourceOf(from: Force["from"], s: Scale = PERSON): P3 | null {
  if (typeof from !== "string") return from;
  const half = (s.m * 9) / 32 + 0.4;
  return from === "left" ? [-half, 0, 0] : from === "right" ? [half, 0, 0] : from === "sky" ? [0, s.m, 0] : from === "below" ? [0, -0.5, 0] : null;
}
/** the way a front runs: from its source over the middle of the picture; from the middle itself it runs outwards */
export function wayOf(f: Force, s?: Scale): P3 | null {
  const a = sourceOf(f.from, s); if (!a) return null;
  // straight across the picture or straight at us, whichever is nearer: a slanting edge reads as a mistake
  return Math.max(Math.abs(a[0]), Math.abs(a[2])) > 0.05 ? (Math.abs(a[0]) > Math.abs(a[2]) ? [-Math.sign(a[0]), 0, 0] : [0, 0, -Math.sign(a[2])]) : Math.abs(a[1]) > 0.05 ? [0, -Math.sign(a[1]), 0] : null;
}
/** metres from the source to p, the way this force goes */
export function pathTo(f: Force, p: P3, s?: Scale): number {
  const a = sourceOf(f.from, s); if (f.shape === "everywhere" && !a) return 0; if (!a) return Infinity;
  const w = f.shape === "front" ? wayOf(f, s) : null;
  return w ? Math.max(0, (p[0] - a[0]) * w[0] + (p[1] - a[1]) * w[1] + (p[2] - a[2]) * w[2]) : dist(a, p);
}
/** the SECOND at which it reaches p; Infinity = never: a front stops when its time is over, a point fades with distance, a cone looks one way */
export function arrive(f: Force, p: P3, s?: Scale): number {
  const d = pathTo(f, p, s), v = speedOf(f); if (!Number.isFinite(d)) return Infinity;
  const need = d === 0 || v === Infinity ? 0 : d / v;
  if ((f.shape === "front" || f.kind === "spread") && need > f.d + 1e-9) return Infinity;
  if (f.shape !== "front" && f.shape !== "everywhere" && level(f, d) === 0) return Infinity;
  if (f.shape === "cone") { const a = sourceOf(f.from, s)!, w = wayOf(f, s) ?? [0, 1, 0], c = d < 0.01 ? 1 : ((p[0] - a[0]) * w[0] + (p[1] - a[1]) * w[1] + (p[2] - a[2]) * w[2]) / d; if (c < 0.88) return Infinity; }
  return f.t + need;
}
/** full inside its size, one step less for every doubling of the distance */
const level = (f: Force, d: number): 0 | 1 | 2 | 3 => (f.kind === "spread" ? (d <= f.size ? f.power : 0) : Math.max(0, d <= f.size ? f.power : f.power - Math.ceil(Math.log2(d / Math.max(0.01, f.size)))) as 0 | 1 | 2 | 3);
/** how hard p is hit at t SECONDS: 1 brace, 2 stagger, 3 carried off. A blow is short; water that has come stays */
export function hitAt(f: Force, p: P3, t: number, s?: Scale): 0 | 1 | 2 | 3 {
  const a = arrive(f, p, s); if (!(t >= a)) return 0;
  const stays = f.kind === "burst" ? 0.6 : f.kind === "flow" || f.kind === "spread" ? Infinity : f.shape === "front" ? f.t + f.d - a : f.d; if (t > a + stays) return 0;
  return f.shape === "front" || f.shape === "everywhere" ? f.power : level(f, pathTo(f, p, s));
}
/** how much of it there is now, 0..1: it swells, lasts and dies down. 0 while it only warns */
export function strengthAt(f: Force, t: number): number {
  const u = t - f.t; if (u < 0) return 0;
  if (f.kind === "burst") return Math.exp(-u / 0.5);
  if (f.kind === "spread") return clamp(u / Math.max(0.1, f.d));
  const up = soft(0, Math.min(0.5, f.d * 0.3) || 0.01, u); return f.kind === "flow" || f.kind === "pull" ? (f.kind === "pull" ? soft(0, f.d || 0.01, u) : up) : up * (1 - soft(f.d * 0.85, f.d + 0.01, u));
}
/** the sign before it, 0..1 */
export const signAt = (f: Force, t: number): number => (f.warns ? soft(f.t - f.warns, f.t, t) * (t < f.t ? 1 : 0) : 0);

/** how far a front has come from its source, metres */
export const runOf = (f: Force, t: number): number => (t <= f.t ? 0 : Math.min(speedOf(f), 1e6) * Math.min(t - f.t, f.d));
/** metres of water over the ground at p: a steep dirty nose, then it keeps rising behind. This is what a real wave on land does; it never curls */
export function floodAt(f: Force, p: P3, t: number, s?: Scale): number {
  const behind = runOf(f, t) - pathTo(f, p, s); if (!(behind > 0)) return 0;
  return f.size * (0.36 * (1 - Math.exp(-behind / Math.max(0.12, f.size * 0.14))) + 0.64 * (1 - Math.exp(-behind / Math.max(1, f.size * 2.4))));
}
export const isFlood = (f: Force): boolean => f.kind === "flow" && (!f.carries?.medium || f.carries.medium === "water");
/** what a shake does to everything that stands: metres aside and up, degrees of tilt */
export function shakeAt(f: Force, p: P3, t: number, s?: Scale): { x: number; y: number; tilt: number } {
  const u = t - arrive(f, p, s); if (f.kind !== "shake" || !(u >= 0) || u > f.d) return { x: 0, y: 0, tilt: 0 };
  const k = (f.power / 3) * soft(0, 0.3, u) * (1 - soft(f.d * 0.7, f.d, u)), n = (a: number, b: number) => Math.sin(u * a) * 0.6 + Math.sin(u * a * 1.73 + b) * 0.4;
  return { x: n(31, 1) * 0.07 * k, y: n(41, 2) * 0.035 * k, tilt: n(23, 3) * 1.6 * k };
}
export type Bit = { i: number; what: string; at: P3; turn: number; size: number };
/** the things it carries: floating in the nose of a flood, or thrown by a burst, each on a path of its own. n pieces, from their number and the time alone */
export function debrisOf(f: Force, n: number, t: number, s?: Scale): Bit[] {
  const names = f.carries?.debris?.length ? f.carries.debris : [], a = sourceOf(f.from, s), w = wayOf(f, s) ?? [1, 0, 0], u = t - f.t, out: Bit[] = []; if (!a || u < 0 || !names.length) return out;
  const r = (i: number, k: string) => (hash32(`${f.id}.${i}.${k}`) % 10007) / 10007;
  for (let i = 0; i < n; i++) {
    const what = names[i % names.length], size = 0.35 + r(i, "s") * 0.65;
    if (f.kind === "burst") {
      const v = (2 + 3 * f.power) * (0.5 + r(i, "v") * 0.7), up = 0.5 + r(i, "u") * 0.9, b = r(i, "b") * Math.PI * 2, y = a[1] + v * up * u - fallen(MEDIUMS.air, u), lies = y < 0.05, down = lies ? (v * up + Math.sqrt((v * up) ** 2 + 2 * 9.81 * Math.max(0, a[1]))) / 9.81 : u, q = Math.min(u, down) * v;
      out.push({ i, what, size: size * 0.5, at: [a[0] + Math.cos(b) * q, Math.max(0.05, y), a[2] + Math.sin(b) * q * 0.6], turn: (r(i, "t") - 0.5) * 900 * Math.min(u, down) + r(i, "a") * 360 });
    } else {
      const back = 0.3 + r(i, "b") * Math.max(1.5, f.size * 2.2), go = runOf(f, t) - back; if (go < 0) continue;
      const z = (r(i, "z") - 0.5) * 5, x: P3 = [a[0] + w[0] * go + (w[2] ? z : 0), 0, a[2] + w[2] * go + (w[2] ? 0 : z)], h = floodAt(f, x, t, s), sw = Math.sin(t * (1.6 + r(i, "w")) + i);
      out.push({ i, what, size, at: [x[0], h * 0.97 + sw * 0.05, x[2]], turn: r(i, "a") * 70 - 35 + sw * 14 });
    }
  }
  return out;
}
