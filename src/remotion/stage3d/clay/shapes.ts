import * as THREE from "three";
import { evenly, roundly, type Shapes } from "../parts3";

/**
 * The forms clay is pressed into: nothing has a sharp edge, boards are thick, leaves are fat lenses, sticks are rolls
 * with round ends. Every form has shared vertices at its seams (so the thumb dents of finish() never tear it) and enough
 * of them to hold a dent, never more: a phone draws this.
 */
type V = [number, number, number];
const geo = (p: number[], i: number[]): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i); g.computeVertexNormals(); return g;
};
const kept = new Map<string, THREE.BufferGeometry>();
const keep = (k0: string, make: () => THREE.BufferGeometry) => { const k = fine ? k0 : `~${k0}`; let g = kept.get(k); if (!g) { g = make(); if (kept.size > 900) kept.clear(); kept.set(k, g); } return g; };
const q = roundly;

/** slices along one side: close together where the edge is rounded, about `step` apart in between */
const slices = (h: number, r: number, step: number, fine: boolean): number[] => {
  const inner = h - r, n = Math.max(1, Math.min(9, Math.round((inner * 2) / step))), mid = Array.from({ length: n + 1 }, (_, i) => -inner + (2 * inner * i) / n);
  const e = fine ? [0, 0.42] : [0];
  return [...e.map((k) => -h + r * k), ...mid, ...e.map((k) => h - r * k).reverse()];
};
/** a slab with round edges, centred */
export function slab(w0: number, h0: number, d0: number, round0?: number): THREE.BufferGeometry {
  const w = q(w0), h = q(h0), d = q(d0), round = round0 === undefined ? undefined : q(round0);
  const least = Math.min(w, h, d), r = Math.max(1e-3, Math.min(least * 0.48, round ?? Math.min(0.16, least * 0.42)));
  return keep(`b${q(w)}|${q(h)}|${q(d)}|${q(r)}`, () => {
    const big = Math.max(w, h, d), step = big > 6 ? 0.9 : 0.55, fine = big > 0.6, S = [slices(w / 2, r, step, fine), slices(h / 2, r, step, fine), slices(d / 2, r, step, fine)], half = [w / 2, h / 2, d / 2];
    const at = new Map<string, number>(), p: number[] = [], idx: number[] = [];
    const vert = (v: V): number => {
      const k = v.map((c) => c.toFixed(4)).join(); let i = at.get(k); if (i !== undefined) return i;
      const inn = v.map((c, a) => Math.max(-(half[a] - r), Math.min(half[a] - r, c))) as V, o = v.map((c, a) => c - inn[a]) as V, l = Math.hypot(...o) || 1;
      i = p.length / 3; at.set(k, i); p.push(inn[0] + (o[0] / l) * r, inn[1] + (o[1] / l) * r, inn[2] + (o[2] / l) * r); return i;
    };
    for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, c = (a + 2) % 3; for (const s of [-1, 1]) for (let i = 0; i < S[b].length - 1; i++) for (let j = 0; j < S[c].length - 1; j++) {
      const m = (x: number, y: number): number => { const v = [0, 0, 0] as V; v[a] = s * half[a]; v[b] = S[b][x]; v[c] = S[c][y]; return vert(v); };
      const A = m(i, j), B = m(i + 1, j), C = m(i + 1, j + 1), D = m(i, j + 1); if (s > 0) idx.push(A, B, C, A, C, D); else idx.push(A, C, B, A, D, C);
    } }
    return geo(p, idx);
  });
}
/** a profile (radius, height; from the bottom up) turned round y; `pow` 2 is round, 6 nearly square */
export function lathe(prof: [number, number][], seg: number, kx = 1, kz = 1, pow = 2): THREE.BufferGeometry {
  const p: number[] = [], idx: number[] = [], n = prof.length; p.push(0, prof[0][1], 0);
  for (const [r, y] of prof) for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2 + (pow > 2 ? Math.PI / seg : 0), s = Math.sin(a), c = Math.cos(a), k = pow > 2 ? Math.pow(Math.abs(s) ** pow + Math.abs(c) ** pow, -1 / pow) : 1; p.push(s * k * r * kx, y, c * k * r * kz); }
  const top = p.length / 3; p.push(0, prof[n - 1][1], 0); const v = (r: number, i: number) => 1 + r * seg + (i % seg);
  for (let i = 0; i < seg; i++) { idx.push(0, v(0, i + 1), v(0, i)); idx.push(top, v(n - 1, i), v(n - 1, i + 1)); for (let r = 0; r < n - 1; r++) idx.push(v(r, i), v(r, i + 1), v(r + 1, i + 1), v(r, i), v(r + 1, i + 1), v(r + 1, i)); }
  return geo(p, idx);
}
/** the weak-phone copy of the same forms has fewer sides (world3.tsx coarse) */
let fine = true;
const around = (r: number) => (!fine ? (r < 0.08 ? 6 : r < 0.25 ? 8 : r < 0.7 ? 11 : 16) : r < 0.08 ? 10 : r < 0.25 ? 16 : r < 0.7 ? 24 : 34);
const rolled = (r0: number, r1: number, h: number, e: number): [number, number][] => {
  const n = Math.max(1, Math.min(8, Math.round(h / 0.7))), out: [number, number][] = [[r1 * 0.6, 0], [r1 - e * 0.35, e * 0.12], [r1, e * 0.7]];
  for (let i = 1; i < n; i++) { const t = i / n; out.push([r1 + (r0 - r1) * t, e + (h - 2 * e) * t]); }
  return [...out, [r0, h - e * 0.7], [Math.max(0.001, r0 - e * 0.35), h - e * 0.12], [r0 * 0.6, h]];
};
/** the shape of a section, in x (up) and z, drawn out along x with round corners and ends */
function gable(w: number, h: number, d: number): THREE.BufferGeometry {
  const r = Math.min(h, d, w) * 0.16, pts: [number, number][] = [], tri: [number, number][] = [[-d / 2, 0], [d / 2, 0], [0, h]];
  // each corner is cut and rounded, and each side has two points of its own to be dented at
  const along = (a: [number, number], b: [number, number], k: number): [number, number] => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + ((b[0] - a[0]) / l) * k, a[1] + ((b[1] - a[1]) / l) * k]; };
  tri.forEach((c, i) => {
    const b = tri[(i + 1) % 3], s = along(c, tri[(i + 2) % 3], r * 1.6), e = along(c, b, r * 1.6), l = Math.hypot(b[0] - c[0], b[1] - c[1]) - r * 3.2;
    pts.push(s, [(s[0] + e[0] + c[0] * 2) / 4, (s[1] + e[1] + c[1] * 2) / 4], e, along(c, b, r * 1.6 + l / 3), along(c, b, r * 1.6 + (l * 2) / 3));
  });
  const cx = 0, cy = h * 0.36, n = Math.max(2, Math.min(9, Math.round(w / 0.7))), rows: { x: number; k: number }[] = [{ x: -w / 2, k: 0.82 }, { x: -w / 2 + r * 0.4, k: 0.97 }, ...Array.from({ length: n + 1 }, (_, i) => ({ x: -w / 2 + r + ((w - 2 * r) * i) / n, k: 1 })), { x: w / 2 - r * 0.4, k: 0.97 }, { x: w / 2, k: 0.82 }];
  const p: number[] = [-w / 2, cy, cx], idx: number[] = [], m = pts.length;
  for (const o of rows) for (const [z, y] of pts) p.push(o.x, cy + (y - cy) * o.k, cx + (z - cx) * o.k);
  const end = p.length / 3; p.push(w / 2, cy, cx); const v = (a: number, i: number) => 1 + a * m + (i % m);
  for (let i = 0; i < m; i++) { idx.push(0, v(0, i), v(0, i + 1), end, v(rows.length - 1, i + 1), v(rows.length - 1, i)); for (let a = 0; a < rows.length - 1; a++) idx.push(v(a, i), v(a + 1, i + 1), v(a, i + 1), v(a, i), v(a + 1, i), v(a + 1, i + 1)); }
  return geo(p, idx);
}
const egg = (rx: number, ry: number, rz: number, seg = around(Math.max(rx, ry, rz)) + 2) => { const n = Math.max(5, Math.round(seg * 0.6)); return lathe(Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n - 0.5) * Math.PI; return [Math.cos(a), Math.sin(a) * ry * (1 + 0.5 / (n * n))] as [number, number]; }), seg, rx, rz); };

export const clayShapes: Shapes = evenly({
  // thin boards are given a body: clay cannot be a hair thick
  box: (w, h, d) => { const f = (v: number) => Math.max(v, 0.035); return keep(`B${q(w)}|${q(h)}|${q(d)}`, () => slab(f(w), f(h), f(d)).clone().translate(0, h / 2, 0)); },
  cyl: (r0, r1, h, kx, kz) => keep(`c${q(r0)}|${q(r1)}|${q(h)}|${q(kx)}|${q(kz)}`, () => lathe(rolled(Math.max(r0, 0.02), Math.max(r1, 0.02), h, Math.min(h * 0.4, Math.max(r0, r1) * 0.4, 0.14)), around(Math.max(r0 * kx, r1 * kx, r1 * kz)), kx, kz)),
  ball: (x, y, z) => keep(`e${q(x)}|${q(y)}|${q(z)}`, () => egg(x, y, z)),
  cone: (x, h, z, four) => keep(`k${q(x)}|${q(h)}|${q(z)}|${four}`, () => lathe([[0.7, 0], [0.96, h * 0.02], [1, h * 0.08], [0.78, h * 0.3], [0.55, h * 0.54], [0.31, h * 0.78], [0.14, h * 0.95], [0.05, h]], four ? 16 : around(x) + 2, x, z, four ? 7 : 2)),
  dome: (x, y, z) => keep(`d${q(x)}|${q(y)}|${q(z)}`, () => lathe([[0.8, 0], [0.98, y * 0.03], [1, y * 0.12], [0.94, y * 0.36], [0.8, y * 0.61], [0.58, y * 0.82], [0.3, y * 0.96], [0.1, y]], around(x) + 4, x, z)),
  gable: (w, h, d) => keep(`g${q(w)}|${q(h)}|${q(d)}`, () => gable(w, h, d)),
  blade: (w, len) => keep(`l${q(w)}|${q(len)}`, () => egg(w / 2, Math.max(0.03, Math.min(w, len) * 0.16), len / 2, 8).clone().translate(0, 0, len / 2)),
  card: (w, h) => keep(`s${q(w)}|${q(h)}`, () => slab(w, h, Math.max(0.05, Math.min(0.12, Math.min(w, h) * 0.08))).clone().translate(0, h / 2, 0)),
  ring: (r, t) => keep(`r${q(r)}|${q(t)}`, () => { const g = new THREE.TorusGeometry(r, Math.max(t, 0.03), 7, Math.max(12, around(r) + 6)); return g; }),
  stick: (r, len) => keep(`t${q(r)}|${q(len)}`, () => { const k = Math.max(r, 0.022); return lathe(rolled(k, k, len, Math.min(k, len * 0.4)), around(k)); }),
});
export { egg };
(clayShapes as Shapes & { rough?: Shapes }).rough = Object.fromEntries(Object.entries(clayShapes).map(([k, f]) => [k, (...a: never[]) => { fine = false; try { return (f as (...a: never[]) => THREE.BufferGeometry)(...a); } finally { fine = true; } }])) as unknown as Shapes;
