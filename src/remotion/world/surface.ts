import type { P3 } from "../recipe/math";
import { valueAt } from "../stage/curves";
import { hash32 } from "../stage/seed";
import type { WorldSurface } from "./types";

/**
 * Ground that has a shape or moves. heightAt, normalAt and along are the ONLY way feet, wheels, hulls and shadows find it.
 * Metres; t in SECONDS (a surface from worldAt: its curl is a number and breaks.t is in seconds).
 *   A, L    waves: height above the mean and length; breaker: A trough to crest; rope: sag; deck: heave and length of the hull;
 *           dunes: height and spacing; bounce: how high the body flies; steps: L the tread
 *   from,to [x, height]: a slope's, a rope's, a wall's two ends; for water its reach and its mean height; a breaker's crest stands at from
 *   dir     the way waves run and a breaker breaks; a wall with dir 1 stands to the right of whoever climbs it
 */
const TAU = Math.PI * 2, G = 9.81, clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v), soft = (a: number, b: number, v: number) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
/** how far down it goes over a dropped edge or through a hole */
export const DEEP = 40;
const phase = (s: WorldSurface) => (hash32(s.id) % 1000) / 1000;

// ── water: one main wave and two smaller ones that cross it (trochoids: sharp tops, long hollows; the water goes round, only the shape travels)
type Part = { A: number; k: number; w: number; x: number; z: number; ph: number };
const MIX = [[0.76, 1, 0], [0.16, 0.43, 0.5], [0.08, 0.21, -0.62]] as const, seas = new WeakMap<WorldSurface, Part[]>();
/** the waves a surface is made of. Together never higher than A, never steeper than k·A = 0.78 (at 1 they would break) */
export function wavesOf(s: WorldSurface): Part[] {
  let q = seas.get(s); if (q) return q;
  const L = Math.max(0.05, s.L ?? 8), dir = s.dir ?? 1, c0 = Math.sqrt((G * L) / TAU), run = s.speed === undefined ? 1 : Math.abs(s.speed) / c0, ph = phase(s) * TAU;
  q = MIX.map(([a, l, turn], i) => { const k = TAU / (L * l); return { A: Math.max(0, s.A ?? 0.3) * a, k, w: Math.sqrt(G * k) * run, x: Math.cos(turn) * dir, z: Math.sin(turn), ph: i ? ph * (i + 1) : 0 }; });
  const steep = q.reduce((n, p) => n + p.A * p.k, 0); if (steep > 0.78) for (const p of q) p.A *= 0.78 / steep;
  seas.set(s, q); return q;
}
/** a sea's height above its mean, its slope both ways, and foam 0..1 (a steep top) over x, z */
export function sea(s: WorldSurface, x: number, z: number, t: number): { y: number; n: P3; foam: number } {
  const ws = wavesOf(s); let a = x, b = z, y = 0, xx = 1, xz = 0, zz = 1, yx = 0, yz = 0;
  // the water that now stands over x, z came from a, b: a few Newton steps find it
  for (let i = 0; i < 6; i++) {
    let px = a, pz = b; y = 0; xx = 1; xz = 0; zz = 1; yx = 0; yz = 0;
    for (const w of ws) { const th = w.k * (a * w.x + b * w.z) - w.w * t + w.ph, sn = Math.sin(th), cs = Math.cos(th), e = w.A * w.k; px -= w.A * w.x * sn; pz -= w.A * w.z * sn; y += w.A * cs; xx -= e * cs * w.x * w.x; xz -= e * cs * w.x * w.z; zz -= e * cs * w.z * w.z; yx -= e * sn * w.x; yz -= e * sn * w.z; }
    const ex = x - px, ez = z - pz; if (Math.abs(ex) + Math.abs(ez) < 1e-6) break;
    const det = xx * zz - xz * xz; a += (ex * zz - ez * xz) / det; b += (ez * xx - ex * xz) / det;
  }
  const det = xx * zz - xz * xz, gx = (yx * zz - yz * xz) / det, gz = (yz * xx - yx * xz) / det, l = Math.hypot(gx, 1, gz), top = Math.max(1e-6, ws.reduce((n, w) => n + w.A, 0));
  return { y, n: [-gx / l, 1 / l, -gz / l], foam: soft(0.15, 0.6, 1 - det) * soft(0.1, 0.7, y / top) };
}

// ── a breaking wave: one outline that goes from a hump (curl 0) to a tube (curl 1), in heights of the wave, the way it breaks = +
/** back, shoulder, lip, tip, tube roof, wall, face, trough */
const HUMP: readonly (readonly [number, number])[] = [[-4.2, 0], [-1.7, 0.42], [-0.5, 0.95], [-0.08, 1], [0.2, 0.94], [0.38, 0.8], [0.62, 0.52], [1.05, 0.18], [1.75, -0.03], [4.5, 0]];
const TUBE: readonly (readonly [number, number])[] = [[-4.2, 0], [-1.9, 0.46], [-0.62, 0.96], [0.1, 1.04], [1.02, 0.6], [0.52, 0.8], [0.02, 0.5], [0.3, 0.1], [1.15, -0.06], [4.5, 0]];
const N = 7, cut = new Map<number, [number, number][]>();
/** the outline for a curl, from the back (index 0) over the lip to the flat water in front */
function outline(curl: number): [number, number][] {
  const c = Math.round(clamp(curl, 0, 1) * 200) / 200; let o = cut.get(c); if (o) return o;
  const p = HUMP.map((h, i) => [h[0] + (TUBE[i][0] - h[0]) * c, h[1] + (TUBE[i][1] - h[1]) * c] as [number, number]); o = [];
  for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], d = p[i + 1], e = p[Math.min(p.length - 1, i + 2)]; for (let j = 0; j < N; j++) { const u = j / N, f = (q: 0 | 1) => 0.5 * (2 * b[q] + (d[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * u * u + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * u * u * u); o.push([f(0), f(1)]); } }
  o.push(p[p.length - 1]); cut.set(c, o); return o;
}
/** index in the outline: the tip of the lip, and the flat water in front of the trough */
export const TIP = 4 * N, FRONT = 8 * N;
/** where its crest stands, how high it is and how far it has curled at a distance z: away from us it has not broken yet, so it opens like a pipe */
export function breakerAt(s: WorldSurface, z: number, t: number): { x: number; y: number; A: number; curl: number; dir: 1 | -1 } {
  const A = Math.max(0.05, s.A ?? 2), dir = s.dir ?? 1, far = Math.max(0, -z) / A, near = Math.max(0, z) / A;
  return { x: (s.from?.[0] ?? 0) + dir * (s.speed ?? 0) * t, y: s.from?.[1] ?? 0, A: A * (1 - 0.3 * soft(0, 6, far)), curl: clamp(valueAt(s.curl, 0, 0.5) * (1 - soft(0.3, 5, far)) + near * 0.05, 0, 1), dir };
}
/** its outline in metres at a distance z, from the back over the lip to the front: what a picture draws */
export function breakerLine(s: WorldSurface, z: number, t: number): [number, number][] { const b = breakerAt(s, z, t); return outline(b.curl).map(([x, y]) => [b.x + b.dir * x * b.A, b.y + y * b.A]); }
/** the face where a rider stands: u 0 the trough, 1 the tip of the lip. at, and the way out of the water */
export function onFace(s: WorldSurface, u: number, t: number, z = 0): { at: P3; n: P3 } {
  const l = breakerLine(s, z, t), d = s.dir ?? 1, i = clamp(FRONT + (TIP - FRONT) * clamp(u, 0, 1), TIP, FRONT), a = Math.min(FRONT - 1, Math.floor(i)), f = i - a, p = l[a], q = l[a + 1], tx = q[0] - p[0], ty = q[1] - p[1], m = Math.hypot(tx, ty) || 1;
  return { at: [p[0] + tx * f, p[1] + ty * f, z], n: [(-ty / m) * d, (tx / m) * d, 0] };
}
/** height and which part of the outline stands over x: the face first, then the back */
function breaker(s: WorldSurface, x: number, z: number, t: number): { y: number; n: P3 } {
  const l = breakerLine(s, z, t), d = s.dir ?? 1;
  for (let i = l.length - 1; i > 0; i--) { const p = l[i - 1], q = l[i], lo = Math.min(p[0], q[0]), hi = Math.max(p[0], q[0]); if (x < lo || x > hi || hi - lo < 1e-9) continue; const u = (x - p[0]) / (q[0] - p[0]), m = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return { y: p[1] + (q[1] - p[1]) * u, n: [(-(q[1] - p[1]) / m) * d, ((q[0] - p[0]) / m) * d, 0] }; }
  return { y: s.from?.[1] ?? 0, n: [0, 1, 0] };
}

/** a body on a trampoline: y above the resting cloth (below 0 while the cloth holds it), and whether it touches. A = how high it flies */
export function bounceAt(s: WorldSurface, t: number): { y: number; on: boolean } {
  const h = Math.max(0.05, s.A ?? 1.2), air = 2 * Math.sqrt((2 * h) / G), down = 0.34, T = air + down, u = (((t + phase(s) * T) % T) + T) % T;
  if (u < down) return { y: -0.16 * (1 + h) * Math.sin((Math.PI * u) / down), on: true };
  const v = u - down; return { y: G * v * (air - v) * 0.5, on: false };
}
/** a deck's tilt in degrees (+ = its right end goes down) and heave in metres. A = heave, L = length of the hull */
export function deckAt(s: WorldSurface, t: number): { tilt: number; up: number } {
  const L = Math.max(2, s.L ?? 12), w = Math.sqrt((G * TAU) / (L * 1.8)) * (s.speed ?? 1), A = s.A ?? 0.3, ph = phase(s) * TAU;
  return { tilt: (Math.atan2(2 * A, L) * 180 * (Math.sin(w * t + ph) + 0.35 * Math.sin(w * 0.53 * t + ph * 2))) / Math.PI, up: A * 0.5 * (Math.sin(w * t + ph + 1.4) + 0.3 * Math.sin(w * 0.47 * t)) };
}
const dune = (s: WorldSurface, x: number, z: number) => { const L = s.L ?? 30, f = (l: number, a: number, p: number) => { const u = (((x + z * a) / l + p) % 1 + 1) % 1; return u < 0.68 ? soft(0, 0.68, u) : 1 - soft(0.68, 1, u); }; return (s.A ?? 3) * (0.8 * f(L, 0.35, phase(s)) + 0.2 * f(L * 0.37, -0.5, 0.3)); };

/** the line from `from` to `to` at x */
function ends(s: WorldSurface): { x0: number; y0: number; x1: number; y1: number } { const a = s.from ?? [-1e4, 0], b = s.to ?? [1e4, a[1]]; return a[0] <= b[0] ? { x0: a[0], y0: a[1], x1: b[0], y1: b[1] } : { x0: b[0], y0: b[1], x1: a[0], y1: a[1] }; }
/** is there anything at x? A surface with a dropped edge ends there, and a hole that has opened is open */
export function onSurface(s: WorldSurface, x: number, t: number): boolean {
  const e = ends(s), out = s.kind !== "breaker" && s.kind !== "wall" && s.edges === "drop" && (x < e.x0 || x > e.x1);
  return !out && !(s.breaks && t >= s.breaks.t && Math.abs(x - s.breaks.x) < s.breaks.r);
}
/** height of the ground at x, z in metres; t in SECONDS */
export function heightAt(s: WorldSurface, x0: number, z: number, t: number): number {
  const e = ends(s), x = s.kind === "wall" || s.kind === "breaker" ? x0 : clamp(x0, e.x0, e.x1), base = e.x1 > e.x0 ? e.y0 + ((e.y1 - e.y0) * (x - e.x0)) / (e.x1 - e.x0) : e.y0;
  if (!onSurface(s, x0, t)) return base - (s.breaks && t >= s.breaks.t && Math.abs(x0 - s.breaks.x) < s.breaks.r ? DEEP * soft(0, 0.3, t - s.breaks.t) : DEEP);
  switch (s.kind) {
    case "waves": return base + sea(s, x, z, t).y;
    case "breaker": return breaker(s, x, z, t).y;
    case "steps": { const n = Math.max(1, Math.round(Math.abs(e.y1 - e.y0) / 0.17)), run = (e.x1 - e.x0) / n, i = clamp(Math.floor((x - e.x0) / run + 1e-9), 0, n - 1); return e.y1 >= e.y0 ? e.y0 + ((e.y1 - e.y0) * (i + 1)) / n : e.y0 + ((e.y1 - e.y0) * i) / n; }
    case "wall": { const a = s.from ?? [0, 0], b = s.to ?? [a[0], a[1] + 6]; return (x - a[0]) * (s.dir ?? 1) >= 0 ? Math.max(a[1], b[1]) : Math.min(a[1], b[1]); }
    case "rope": { const u = e.x1 > e.x0 ? (x - e.x0) / (e.x1 - e.x0) : 0; return base - 4 * (s.A ?? (e.x1 - e.x0) * 0.03) * u * (1 - u) * (1 + 0.06 * Math.sin(t * 5.2)); }
    case "deck": { const d = deckAt(s, t), mid = s.from && s.to ? (e.x0 + e.x1) / 2 : 0; return base + d.up - (x - mid) * Math.tan((d.tilt * Math.PI) / 180); }
    case "dunes": return base + dune(s, x, z);
    case "bounce": { const b = bounceAt(s, t), mid = s.from && s.to ? (e.x0 + e.x1) / 2 : 0; return base + Math.min(0, b.y) * Math.exp(-(((x - mid) / (s.L ?? 0.9)) ** 2)); }
    default: return base;
  }
}
/** the way straight out of the ground, of length 1 */
export function normalAt(s: WorldSurface, x: number, z: number, t: number): P3 {
  if (s.kind === "waves" && !s.from) return sea(s, x, z, t).n;
  if (s.kind === "breaker") return breaker(s, x, z, t).n;
  if (s.kind === "steps" || s.kind === "bounce") return [0, 1, 0];
  if (s.kind === "wall") { const a = s.from ?? [0, 0], b = s.to ?? [a[0], a[1] + 6], d = s.dir ?? 1, dx = b[0] - a[0], dy = b[1] - a[1], m = (Math.hypot(dx, dy) || 1) * (dy < 0 ? -1 : 1); return [(-dy / m) * d, (dx / m) * d, 0]; }
  const e = s.kind === "rope" ? 0.1 : 0.05, h = (a: number, b: number) => heightAt(s, a, b, t), end = ends(s), a = clamp(x - e, end.x0, end.x1), b = clamp(x + e, end.x0, end.x1);
  if (!onSurface(s, x, t) || b - a < 1e-9) return [0, 1, 0];
  const gx = (h(b, z) - h(a, z)) / (b - a), gz = s.kind === "rope" ? 0 : (h(x, z + e) - h(x, z - e)) / (2 * e), l = Math.hypot(gx, 1, gz); return [-gx / l, 1 / l, -gz / l];
}
/** the point at u 0..1 along it: from `from` to `to`; a breaker: up its face, trough to lip */
export function along(s: WorldSurface, u0: number, t: number): P3 {
  const u = clamp(u0, 0, 1), a = s.from ?? [0, 0], b = s.to ?? (s.kind === "wall" ? [a[0], a[1] + 6] : a);
  if (s.kind === "breaker") return onFace(s, u, t).at;
  const x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u;
  if (s.kind === "wall") return [x, y, 0];
  // a rope that hangs down swings, its lower end most
  if (s.kind === "rope" && Math.abs(b[0] - a[0]) < Math.abs(b[1] - a[1]) * 0.35) { const len = Math.abs(b[1] - a[1]) || 1, low = clamp((Math.max(a[1], b[1]) - y) / len, 0, 1); return [x + (s.A ?? 0.12) * low * Math.sin(Math.sqrt(G / len) * t + phase(s) * TAU), y, 0]; }
  return [x, heightAt(s, x, 0, t), 0];
}
/** a long thing on the water follows the mean of its bow, its middle and its stern: height, and how far its right end goes down (degrees) */
export function hullAt(s: WorldSurface, x: number, z: number, length: number, t: number): { y: number; tilt: number } {
  const h = [-0.42, 0, 0.42].map((k) => heightAt(s, x + k * length, z, t)); return { y: (h[0] + h[1] + h[2]) / 3, tilt: (Math.atan2(h[0] - h[2], 0.84 * length) * 180) / Math.PI };
}
