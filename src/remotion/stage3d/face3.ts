import * as THREE from "three";
import { at, faceMarks, type Frame, type P3 } from "../recipe";
import { HAND } from "./body3";
import type { Look3 } from "./look3";

/**
 * A face for this moment, laid on the head: white balls pressed in with glossy bead pupils, skin lids that come down
 * over them, rolled brows, a mouth that is a dark hollow with a rolled lip, a tongue and teeth, or one rolled line.
 * recipe/face.ts says where everything is; here it only gets a body. Made anew for every held pose (a few hundred
 * points), two meshes: what is matte and what shines.
 */
type Vec = [number, number, number];
class Pile {
  p: number[] = []; n: number[] = []; c: number[] = []; i: number[] = [];
  private k = new THREE.Color();
  color(hex: string) { this.k.set(hex); return this; }
  v(x: number, y: number, z: number, a: number, b: number, c: number) { this.p.push(x, y, z); this.n.push(a, b, c); this.c.push(this.k.r, this.k.g, this.k.b); return this.p.length / 3 - 1; }
  /** a ball with its own three half axes; `from` cuts it: only what is above that height (-1 whole .. 1 nothing) */
  ball(o: Vec, u: Vec, v: Vec, w: Vec, from = -1, seg = 14) {
    const rows = Math.max(3, Math.round((seg * 0.6 * (1 - from)) / 2) + 1), a0 = Math.asin(Math.max(-1, Math.min(1, from))), base = this.p.length / 3, L = (q: Vec) => q[0] * q[0] + q[1] * q[1] + q[2] * q[2], lu = L(u), lv = L(v), lw = L(w);
    for (let r = 0; r <= rows; r++) { const a = a0 + (Math.PI / 2 - a0) * (r / rows), y = Math.sin(a), k = Math.cos(a); for (let s = 0; s <= seg; s++) { const t = (s / seg) * Math.PI * 2, x = Math.sin(t) * k, z = Math.cos(t) * k, n = [0, 1, 2].map((i) => (u[i] * x) / lu + (v[i] * y) / lv + (w[i] * z) / lw), l = Math.hypot(...n) || 1; this.v(o[0] + u[0] * x + v[0] * y + w[0] * z, o[1] + u[1] * x + v[1] * y + w[1] * z, o[2] + u[2] * x + v[2] * y + w[2] * z, n[0] / l, n[1] / l, n[2] / l); } }
    for (let r = 0; r < rows; r++) for (let s = 0; s < seg; s++) { const a = base + r * (seg + 1) + s, b = a + seg + 1; this.i.push(a, a + 1, b + 1, a, b + 1, b); }
  }
  /** a roll of clay along points, thinner at its ends; n is which way the face looks there */
  roll(pts: P3[], r: number, n: P3, closed = false, thin = 0.55) {
    const seg = 7, base = this.p.length / 3, N = pts.length, up = new THREE.Vector3(...n), t = new THREE.Vector3(), s = new THREE.Vector3(), q = new THREE.Vector3();
    for (let k = 0; k < N; k++) {
      const a = pts[closed ? (k + N - 1) % N : Math.max(0, k - 1)], b = pts[closed ? (k + 1) % N : Math.min(N - 1, k + 1)]; t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); s.crossVectors(t, up).normalize();
      const e = closed ? 1 : thin + (1 - thin) * Math.sin(Math.PI * Math.min(1, Math.max(0, (k + 0.35) / (N - 0.3)))), R = r * e;
      for (let j = 0; j < seg; j++) { const A = (j / seg) * Math.PI * 2; q.copy(s).multiplyScalar(Math.cos(A)).addScaledVector(up, Math.sin(A)); this.v(pts[k][0] + q.x * R, pts[k][1] + q.y * R, pts[k][2] + q.z * R, q.x, q.y, q.z); }
    }
    for (let k = 0; k < (closed ? N : N - 1); k++) for (let j = 0; j < seg; j++) { const a = base + k * seg + j, b = base + k * seg + ((j + 1) % seg), c = base + ((k + 1) % N) * seg + j, d = base + ((k + 1) % N) * seg + ((j + 1) % seg); this.i.push(a, d, b, a, c, d); }
    if (!closed) for (const [k, s1] of [[0, -1], [N - 1, 1]] as const) { const a = pts[k], b = pts[k ? N - 2 : 1], l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) || 1, h = r * thin * 0.7, c = this.v(a[0] + ((a[0] - b[0]) / l) * h, a[1] + ((a[1] - b[1]) / l) * h, a[2] + ((a[2] - b[2]) / l) * h, (a[0] - b[0]) / l, (a[1] - b[1]) / l, (a[2] - b[2]) / l); for (let j = 0; j < seg; j++) { const u = base + k * seg + j, v = base + k * seg + ((j + 1) % seg); this.i.push(...(s1 < 0 ? [c, u, v] : [c, v, u])); } }
  }
  /** a flat patch that fills a closed line */
  fill(pts: P3[], n: P3) { const c = this.v(...(mid(pts)), ...n), b = this.p.length / 3; for (const q of pts) this.v(q[0], q[1], q[2], ...n); pts.forEach((_, i) => this.i.push(c, b + i, b + ((i + 1) % pts.length), c, b + ((i + 1) % pts.length), b + i)); }
}
const mid = (p: P3[]): Vec => { const s: Vec = [0, 0, 0]; for (const q of p) { s[0] += q[0] / p.length; s[1] += q[1] / p.length; s[2] += q[2] / p.length; } return s; };
const sub = (a: P3, b: P3): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a: P3, b: P3, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mul = (a: P3, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k], len = (a: P3) => Math.hypot(...a), dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export type Face3 = { root: THREE.Group; set: (f: Frame) => void };
export function face3(look: Look3): Face3 {
  const root = new THREE.Group(), blank = () => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0], 3)); return g; };
  const mk = (kind: "matte" | "gloss") => { const m = new THREE.Mesh(blank(), look.material(kind)); m.frustumCulled = false; m.receiveShadow = kind === "matte"; root.add(m); return m; }, matte = mk("matte"), shine = mk("gloss");
  const load = (m: THREE.Mesh, q: Pile, prints: boolean) => {
    m.visible = q.i.length > 0; if (!m.visible) return;
    m.geometry.dispose(); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(q.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(q.n, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(q.c, 3));
    if (prints) g.setAttribute("aPrint", new THREE.Float32BufferAttribute(q.p.map((v) => v / HAND), 3)); g.setIndex(q.i); m.geometry = g;
  };
  const set = (f: Frame) => {
    const M = new Pile(), G = new Pile(), h = f.body.head.h, skin = look.tint(f.body.recipe.colors.skin, "skin"), up = f.bones.head.y, ref = f.bones.head;
    const whites = new Map<string, { c: Vec; u: Vec; v: Vec; n: P3; deep: number }>();
    // the marks lie on the smooth head; a dented one is a hair higher here and there
    const off = 0.004;
    const axes = (pts: P3[]): { c: Vec; u: Vec; v: Vec } => { const c = mid(pts), k = pts.length, q = (i: number) => pts[Math.round(i) % k]; return { c, u: sub(q(0), c), v: sub(q(k / 4), c) }; };
    for (const m of faceMarks(f)) {
      const eye = /^eye-?\d/.exec(m.id)?.[0] ?? "", C = look.tint(m.color, "set");
      if (m.what === "white") {
        const a = axes(m.pts), deep = len(a.u) * 0.62; whites.set(eye, { ...a, c: add(a.c, m.n, -deep * 0.12), n: m.n, deep });
        const w = whites.get(eye)!; G.color("#f7f1e6").ball(w.c, w.u, w.v, mul(m.n, deep), -1, 18);
      } else if (m.what === "pupil") {
        const a = axes(m.pts), w = whites.get(eye), R = len(a.u);
        if (w) {
          const d = sub(a.c, w.c), x = dot(d, w.u) / dot(w.u, w.u), y = dot(d, w.v) / dot(w.v, w.v), z = Math.sqrt(Math.max(0.12, 1 - x * x - y * y)), o = add(add(add(w.c, w.u, x), w.v, y), w.n, z * w.deep);
          const N: Vec = [0, 1, 2].map((i) => (w.u[i] * x) / dot(w.u, w.u) + (w.v[i] * y) / dot(w.v, w.v) + (w.n[i] * z) / w.deep) as Vec, l = len(N), nn = mul(N, 1 / l);
          G.color(C).ball(add(o, nn, -R * 0.12), a.u, a.v, mul(nn, R * 0.42), -1, 14); whites.set(`${eye}p`, { c: o, u: a.u, v: a.v, n: nn, deep: R * 0.3 });
        } else { G.color(C).ball(add(a.c, m.n, off), a.u, len(a.v) < R * 0.3 ? mul(a.v, 1.4) : a.v, mul(m.n, R * 0.6), -1, 14); whites.set(`${eye}p`, { c: add(a.c, m.n, off), u: a.u, v: a.v, n: m.n, deep: R * 0.6 }); }
      } else if (m.what === "glint") {
        const a = axes(m.pts), p = whites.get(`${eye}p`), R = len(a.u); const o = p ? add(add(add(p.c, p.u, 0.36), p.v, 0.42), p.n, p.deep * 0.72) : a.c; M.color("#ffffff").ball(o, a.u, a.v, mul(m.n, R * 0.5), -1, 8);
      } else if (m.what === "visor") { const a = axes(m.pts); G.color(C).ball(a.c, a.u, a.v, mul(m.n, Math.min(len(a.u), len(a.v)) * 0.7)); }
      else if (m.what === "lid") {
        const w = whites.get(eye);
        // open: a shell of skin over the ball, down to where the mark's edge is; shut: the whole ball under skin with a dark line
        if (m.closed && w) { const y0 = Math.min(...m.pts.map((p) => dot(sub(p, w.c), w.v) / dot(w.v, w.v))); M.color(skin).ball(w.c, mul(w.u, 1.1), mul(w.v, 1.1), mul(w.n, w.deep * 1.14), Math.max(-0.95, y0 / 1.1), 18); }
        else { const n = m.n, e = f.body.face.eyes.find((q) => q.side === Number(/-?\d/.exec(m.id)?.[0] ?? 0)); if (e && f.body.recipe.face.eyes.kind !== "dot" && f.body.recipe.face.eyes.kind !== "button") { const R = e.r, x = sub(m.pts[m.pts.length - 1], m.pts[0]), u = mul(x, R / (len(x) || 1)); M.color(skin).ball(add(m.c, n, -R * 0.05), u, mul(up, R / len(up)), mul(n, R * 0.5), -1, 16); M.color(C).roll(m.pts.map((p) => add(p, n, R * 0.42)), (m.w ?? 0.01) * 0.5, n); } else M.color(C).roll(m.pts.map((p) => add(p, n, off)), (m.w ?? 0.01) * 0.55, n); }
      } else if (m.what === "brow") { const n = m.n, [a, b, c] = m.pts, fine = Array.from({ length: 7 }, (_, i) => { const t = i / 6, u = 1 - t; return add([0, 1, 2].map((k) => u * u * a[k] + 2 * u * t * b[k] + t * t * c[k]) as P3, n, off * 0.8); }); M.color(look.tint(m.color, "cloth")).roll(fine, Math.max(0.0075, (m.w ?? 0.01) * 0.62), n, false, 0.6); }
      else if (m.what === "mouth") {
        if (!m.closed) M.color(C).roll(m.pts.map((p) => add(p, m.n, off * 0.4)), (m.w ?? 0.01) * 0.52, m.n);
        else if (m.id === "beak") M.color(C).fill(m.pts.map((p) => add(p, m.n, off)), m.n);
        else {
          const lift = m.pts.map((p) => add(p, m.n, off * 0.7)); M.color("#3a1013").fill(lift, m.n);
          M.color(look.tint(mixHex(f.body.recipe.colors.skin, "#8a2c2c", 0.4), "skin")).roll(lift, 0.036 * h, m.n, true);
          // the upper teeth show in a wide mouth, not in an O
          const top = lift.slice(0, 9), low = lift.slice(9), wide = len(sub(top[8], top[0])), tall = Math.max(...low.map((p) => len(sub(p, mid(top))))); if (f.face.open > 0.3 && f.face.mood !== "shock" && f.body.recipe.face.nose.kind !== "beak" && wide > tall * 0.9) { const row = top.slice(1, 8), under = row.map((p) => add(p, up, -tall * 0.24)); M.color("#f6efdf").fill([...row, ...under.reverse()].map((p) => add(p, m.n, 0.0025)), m.n); }
        }
      } else if (m.what === "tongue") { const a = axes(m.pts); M.color("#d2525c").ball(add(a.c, m.n, off * 0.6), a.u, a.v, mul(m.n, 0.05 * h), -1, 10); }
      else if (m.what === "teeth") M.color("#f6efdf").fill(m.pts.map((p) => add(p, m.n, off)), m.n);
    }
    // a scar is a groove pressed in with a nail: a light upright crescent with a darker lip (lying down it reads as a second mouth), clear of a beard, which does not grow there
    const mark = f.body.recipe.face.marks.find((m) => /scar/i.test(m)); if (mark && f.body.recipe.face.nose.kind !== "beak") {
      const my = f.body.face.mouth.at[1], chin = /chin/.test(mark), brow = /forehead/.test(mark), hairy = chin && ["short", "full", "long"].includes(f.body.recipe.face.beard.kind), X = chin ? -0.26 * h : brow ? 0.3 * h : -0.5 * h, Y = chin ? (my - h) / 2 - 0.02 * h : brow ? 0.55 * h : my + 0.25 * h, curve = (d: number, k: number): P3[] => Array.from({ length: 9 }, (_, i) => { const a = -1.15 + (i / 8) * 2.3, u = Math.sin(a) * 0.17 * h * k, w = Math.cos(a) * 0.13 * h * k - 0.07 * h, x = X + u * 0.3 + w, y = Y + u - w * 0.3; return at(ref, [x, y, f.body.front(x, y) + (hairy ? 0.17 * h : 0) + d]); }), n = ref.z;
      M.color(look.tint(mixHex(f.body.recipe.colors.skin, "#5a2418", 0.55), "skin")).roll(curve(0.002, 1.02), 0.062 * h, n, false, 0.4); M.color(look.tint(mixHex(f.body.recipe.colors.skin, "#ffe6da", 0.4), "skin")).roll(curve(0.03 * h, 1), 0.04 * h, n, false, 0.35);
    }
    void ref; load(matte, M, true); load(shine, G, false);
  };
  return { root, set };
}
const mixHex = (a: string, b: string, t: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;
