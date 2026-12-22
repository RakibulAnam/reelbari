/** The little vector maths the character system needs. Plain numbers: no three.js, no React, the same on a server and in both kinds of stage. */
export type P3 = [number, number, number];
export type P2 = [number, number];
/** a bone: where it is, and its own three axes in body space (they carry any stretch, so they need not be of length 1) */
export type Xf = { p: P3; x: P3; y: P3; z: P3 };

export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rad = (d: number) => (d * Math.PI) / 180;
export const add = (a: P3, b: P3): P3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: P3, k: number): P3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: P3) => Math.hypot(a[0], a[1], a[2]);
export const dist = (a: P3, b: P3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const unit = (a: P3, d: P3 = [0, 1, 0]): P3 => { const l = len(a); return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : d; };
export const mix3 = (a: P3, b: P3, t: number): P3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

export const ID: Xf = { p: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
/** a point of a bone's own space, in body space */
export const at = (f: Xf, v: P3): P3 => [f.p[0] + f.x[0] * v[0] + f.y[0] * v[1] + f.z[0] * v[2], f.p[1] + f.x[1] * v[0] + f.y[1] * v[1] + f.z[1] * v[2], f.p[2] + f.x[2] * v[0] + f.y[2] * v[1] + f.z[2] * v[2]];
/** a direction of a bone's own space, in body space */
export const way = (f: Xf, v: P3): P3 => sub(at(f, v), f.p);
/** a body-space point in an unstretched bone's own space */
export const into = (f: Xf, q: P3): P3 => { const d = sub(q, f.p); return [dot(d, f.x) / dot(f.x, f.x), dot(d, f.y) / dot(f.y, f.y), dot(d, f.z) / dot(f.z, f.z)]; };
export const join = (a: Xf, b: Xf): Xf => ({ p: at(a, b.p), x: way(a, b.x), y: way(a, b.y), z: way(a, b.z) });
export const moved = (f: Xf, p: P3): Xf => ({ ...f, p });
export const scaled = (f: Xf, sx: number, sy = sx, sz = sx): Xf => ({ p: f.p, x: mul(f.x, sx), y: mul(f.y, sy), z: mul(f.z, sz) });
/** upright axes tipped forward by `pitch`, turned left by `yaw` and tilted by `roll` (degrees), at `p` */
export function turned(p: P3, pitch = 0, yaw = 0, roll = 0): Xf {
  const a = rad(pitch), b = rad(yaw), c = rad(roll), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  // roll about z, then pitch about x, then yaw about y
  const go = ([x, y, z]: P3): P3 => { const x1 = x * cc - y * sc, y1 = x * sc + y * cc; const y2 = y1 * ca - z * sa, z2 = y1 * sa + z * ca; return [x1 * cb + z2 * sb, y2, -x1 * sb + z2 * cb]; };
  return { p, x: go([1, 0, 0]), y: go([0, 1, 0]), z: go([0, 0, 1]) };
}
/** a bone running along `y` from `p`, its front turned as near to `front` as it can be */
export function along(p: P3, dir: P3, front: P3 = [0, 0, 1]): Xf {
  const y = unit(dir);
  let z = sub(front, mul(y, dot(front, y)));
  if (len(z) < 1e-4) { const f2: P3 = Math.abs(y[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]; z = sub(f2, mul(y, dot(f2, y))); }
  z = unit(z);
  return { p, x: cross(y, z), y, z };
}
/**
 * A two-bone limb: the middle joint for an end at `to`, bending towards `pole`. The end is brought back onto the
 * limb's reach, so bones keep their length whatever is asked.
 */
export function bend(root: P3, to: P3, a: number, b: number, pole: P3): { mid: P3; end: P3 } {
  const full = (a + b) * 0.999, least = Math.abs(a - b) * 1.001 + 1e-5;
  let d = sub(to, root), l = len(d);
  if (l < 1e-6) { d = [0, -1, 0]; l = 1; }
  const u = mul(d, 1 / l), L = clamp(l, least, full);
  const x = (a * a - b * b + L * L) / (2 * L), h = Math.sqrt(Math.max(0, a * a - x * x));
  let q = sub(pole, mul(u, dot(pole, u)));
  if (len(q) < 1e-4) q = Math.abs(u[1]) < 0.9 ? cross(u, [0, 1, 0]) : [0, 0, 1];
  return { mid: add(root, add(mul(u, x), mul(unit(q), h))), end: add(root, mul(u, L)) };
}
/** a soft limb of equal links from `root` towards `to`, starting out along `out` and bulging that way (FABRIK) */
export function links(root: P3, to: P3, n: number, seg: number, out: P3, end?: P3): P3[] {
  const L = n * seg, d = sub(to, root), l = len(d), goal = l > L * 0.995 ? add(root, mul(unit(d), L * 0.995)) : to;
  const slack = Math.sqrt(Math.max(0, L * L - Math.min(l, L) ** 2)) * 0.42;
  const o = unit(out), e = end ? unit(end) : o;
  let p: P3[] = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, k = Math.sin(Math.PI * t) * slack; return add(mix3(root, goal, t), add(mul(o, k * (1 - t) * 1.6), mul(e, k * t * 1.6))); });
  for (let k = 0; k < 8; k++) {
    p[n] = goal;
    for (let i = n - 1; i >= 0; i--) p[i] = add(p[i + 1], mul(unit(sub(p[i], p[i + 1])), seg));
    p = [root, ...p.slice(1)];
    for (let i = 1; i <= n; i++) p[i] = add(p[i - 1], mul(unit(sub(p[i], p[i - 1])), seg));
  }
  return p;
}
/** seeded draws, the same for the same words */
export const hashOf = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); return (h ^ (h >>> 16)) >>> 0; };
export const drawOf = (seed: number | string) => (salt: string | number) => hashOf(`${seed}|${salt}`) / 4294967296;
/** what a thing is called, without what it is like: "red tea cup" and "cup" are one thing */
export const wordsOf = (what: string): string[] => what.toLowerCase().split(/[^a-z\u0980-\u09ff]+/).filter((w) => w.length > 2 && !/^(the|and|with|old|new|big|small|little|long|short|tiny|huge|shining|shiny|two|three|red|blue|green|yellow|white|black|brown|orange|purple|pink|gold|golden|silver|grey|gray|broken|heavy|round|his|her|its|for|from|full)$/.test(w));
