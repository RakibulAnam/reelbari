import * as THREE from "three";
import type { Shapes } from "../parts3";

/**
 * The forms of an early 3D game: as few corners as still read. Boxes and roofs have hard edges; round things have five to
 * eight sides, shaded smoothly from corner to corner; a big leafy ball shows its facets. Large faces are cut a few times,
 * because light is worked out at the corners only.
 */
const kept = new Map<string, THREE.BufferGeometry>();
const keep = (k: string, make: () => THREE.BufferGeometry) => { let g = kept.get(k); if (!g) { g = make(); if (kept.size > 900) kept.clear(); kept.set(k, g); } return g; };
const q = (v: number) => Math.round(v * 200) / 200;
const cuts = (l: number) => Math.max(1, Math.min(5, Math.round(l / 2.6)));
const geo = (p: number[], i: number[]): THREE.BufferGeometry => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i); g.computeVertexNormals(); return g; };
/** a profile (radius, height; from the bottom up) turned round y, closed with flat ends */
function turned(prof: [number, number][], seg: number, kx = 1, kz = 1): THREE.BufferGeometry {
  const p: number[] = [], idx: number[] = [], off = seg === 4 ? Math.PI / 4 : seg % 2 ? 0 : Math.PI / seg;
  const ring = (r: number, y: number) => { const o = p.length / 3; for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2 + off; p.push(Math.sin(a) * r * kx, y, Math.cos(a) * r * kz); } return o; };
  const rows = prof.map(([r, y]) => ring(Math.max(r, 1e-3), y));
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < seg; i++) { const a = rows[r] + i, b = rows[r] + ((i + 1) % seg), c = rows[r + 1] + i, d = rows[r + 1] + ((i + 1) % seg); idx.push(a, b, d, a, d, c); }
  for (const end of [0, prof.length - 1]) { const [r, y] = prof[end]; if (r < 0.01) continue; const o = ring(r, y), m = p.length / 3; p.push(0, y, 0); for (let i = 0; i < seg; i++) { const a = o + i, b = o + ((i + 1) % seg); idx.push(...(end ? [m, a, b] : [m, b, a])); } }
  return geo(p, idx);
}
const sides = (r: number) => (r < 0.07 ? 4 : r < 0.22 ? 5 : r < 0.6 ? 7 : 9);
const tube = (r0: number, r1: number, h: number, kx: number, kz: number) => { const n = cuts(h); return turned(Array.from({ length: n + 1 }, (_, i) => [r1 + ((r0 - r1) * i) / n, (h * i) / n] as [number, number]), sides(Math.max(r0 * kx, r1 * kx, r1 * kz)), kx, kz); };
const egg = (x: number, y: number, z: number) => { const big = Math.max(x, y, z), n = big < 0.12 ? 3 : 4; return turned(Array.from({ length: n + 1 }, (_, i) => { const a = (i / n - 0.5) * Math.PI; return [Math.cos(a), Math.sin(a) * y] as [number, number]; }), big < 0.12 ? 5 : big < 0.5 ? 7 : 8, x, z); };
const clump = (x: number, y: number, z: number) => new THREE.IcosahedronGeometry(1, 1).scale(x, y, z);

export const retroShapes: Shapes = {
  box: (w, h, d) => keep(`B${q(w)}|${q(h)}|${q(d)}`, () => new THREE.BoxGeometry(w, h, d, cuts(w), cuts(h), cuts(d)).translate(0, h / 2, 0)),
  cyl: (r0, r1, h, kx, kz) => keep(`c${q(r0)}|${q(r1)}|${q(h)}|${q(kx)}|${q(kz)}`, () => tube(r0, r1, h, kx, kz)),
  ball: (x, y, z) => keep(`e${q(x)}|${q(y)}|${q(z)}`, () => (Math.min(x, y) > 0.75 ? clump(x, y, z) : egg(x, y, z))),
  cone: (x, h, z, four) => keep(`k${q(x)}|${q(h)}|${q(z)}|${four}`, () => { const g = turned([[1, 0], [0.5, h / 2], [0, h]], four ? 4 : sides(x), four ? x * 1.41 : x, four ? z * 1.41 : z).toNonIndexed(); g.computeVertexNormals(); return g; }),
  dome: (x, y, z) => keep(`d${q(x)}|${q(y)}|${q(z)}`, () => turned([[1, 0], [0.88, y * 0.48], [0.52, y * 0.86], [0, y]], sides(x) + 1, x, z)),
  gable: (w, h, d) => keep(`g${q(w)}|${q(h)}|${q(d)}`, () => {
    const n = cuts(w), p: number[] = [], X = (i: number) => -w / 2 + (w * i) / n, quad = (a: number[], b: number[], c: number[], e: number[]) => p.push(...a, ...b, ...c, ...a, ...c, ...e);
    for (let i = 0; i < n; i++) { const a = X(i), b = X(i + 1); quad([a, 0, d / 2], [b, 0, d / 2], [b, h, 0], [a, h, 0]); quad([b, 0, -d / 2], [a, 0, -d / 2], [a, h, 0], [b, h, 0]); quad([a, 0, -d / 2], [b, 0, -d / 2], [b, 0, d / 2], [a, 0, d / 2]); }
    p.push(w / 2, 0, d / 2, w / 2, 0, -d / 2, w / 2, h, 0, -w / 2, 0, -d / 2, -w / 2, 0, d / 2, -w / 2, h, 0);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
  }),
  // a leaf: two long triangles each side of a rib that stands a little up
  blade: (w, len) => keep(`l${q(w)}|${q(len)}`, () => {
    const u = w / 2, r = w * 0.18, t = 0.02, top = [[0, 0, 0], [-u, 0, len * 0.4], [0, r, len * 0.4], [u, 0, len * 0.4], [0, 0, len]], P: number[] = [];
    for (const [a, b, c] of [[0, 1, 2], [0, 2, 3], [1, 4, 2], [2, 4, 3]]) { P.push(...top[a], ...top[b], ...top[c]); for (const k of [a, c, b]) P.push(top[k][0], top[k][1] - t, top[k][2]); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
  }),
  card: (w, h) => keep(`s${q(w)}|${q(h)}`, () => new THREE.BoxGeometry(w, h, 0.04, cuts(w), cuts(h), 1).translate(0, h / 2, 0)),
  ring: (r, t) => keep(`r${q(r)}|${q(t)}`, () => new THREE.TorusGeometry(r, Math.max(t, 0.02), 4, r < 0.3 ? 8 : 12)),
  stick: (r, len) => keep(`t${q(r)}|${q(len)}`, () => tube(Math.max(r, 0.02), Math.max(r, 0.02), len, 1, 1)),
};
