import * as THREE from "three";
import { at, faceMarks, type Frame, type P3 } from "../../recipe";
import { HAND } from "../body3";
import type { Face3 } from "../face3";
import type { Look3 } from "../look3";
import { sculptIn } from "../../recipe/build/faces";
import { by } from "../../recipe/build/sculpt";

/**
 * FACES AS A PUPPET MAKER HAS THEM: a box of pieces he swaps. For every feeling its own lids, brows and mouth, pressed on afresh for each
 * held pose, and drawn a good deal stronger than a drawn face would be, because on a phone a head is as large as a finger nail:
 *   laughter  the eyes are two arches, the cheeks push up, the mouth is a wide bowl with teeth and tongue
 *   joy       lower lids come up, a wide smile        grief   lids hang at their outer ends, a bent mouth, a bead of clay water
 *   fear      the whole white of the eye, brows like a roof, teeth set on each other       anger   lids cut straight down to the nose
 * Where everything lies on this head comes from recipe/face.ts, as for every style.
 */
type Vec = [number, number, number];
class Pile {
  p: number[] = []; n: number[] = []; c: number[] = []; g: number[] = []; i: number[] = [];
  /** what shines (an eye, a tear) is in the same piece as what does not: one thing to draw for a whole face */ shine = 0;
  private k = new THREE.Color();
  color(hex: string) { this.k.set(hex); return this; }
  v(x: number, y: number, z: number, a: number, b: number, c: number) { this.p.push(x, y, z); this.n.push(a, b, c); this.c.push(this.k.r, this.k.g, this.k.b); this.g.push(this.shine); return this.p.length / 3 - 1; }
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
  /** a sheet laid between two lines, row by row; `lay` puts every point down on the round face */
  sheet(a: P3[], b: P3[], n: P3, lay: (p: P3) => P3, rows = 6) { const w = a.length, base = this.p.length / 3; for (let r = 0; r <= rows; r++) for (let i = 0; i < w; i++) { const t = r / rows, q = lay([0, 1, 2].map((k) => a[i][k] + (b[i][k] - a[i][k]) * t) as Vec); this.v(q[0], q[1], q[2], ...n); } for (let r = 0; r < rows; r++) for (let i = 0; i < w - 1; i++) { const k = base + r * w + i, d = k + w; this.i.push(k, k + 1, d + 1, k, d + 1, d, k, d + 1, k + 1, k, d, d + 1); } }
  /** a flat patch that fills a closed line */
  fill(pts: P3[], n: P3) { const c = this.v(...(mid(pts)), ...n), b = this.p.length / 3; for (const q of pts) this.v(q[0], q[1], q[2], ...n); pts.forEach((_, i) => this.i.push(c, b + i, b + ((i + 1) % pts.length), c, b + ((i + 1) % pts.length), b + i)); }
}
const mid = (p: P3[]): Vec => { const s: Vec = [0, 0, 0]; for (const q of p) { s[0] += q[0] / p.length; s[1] += q[1] / p.length; s[2] += q[2] / p.length; } return s; };
const sub = (a: P3, b: P3): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a: P3, b: P3, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mul = (a: P3, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k], len = (a: P3) => Math.hypot(...a), dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];


const mix = (a: string, b: string, t: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
type Mood = "own" | "laugh" | "joy" | "fear" | "shock" | "grief" | "anger" | "calm";
/** which box of pieces: laughter is a glad open mouth under a head thrown back */
function moodOf(f: Frame): Mood {
  const { mood, open, feel } = f.face; if (feel === "laugh") return "laugh"; if (Object.hasOwn(OWN, feel)) return "own"; if (mood === "happy") return open >= 0.5 && f.bones.head.z[1] > 0.2 && f.settle < 2 ? "laugh" : "joy";
  return mood === "nervous" ? "fear" : mood === "shock" ? "shock" : mood === "sad" ? "grief" : mood === "angry" || mood === "stern" ? "anger" : "calm";
}
/** feelings that are pressed as recipe/feel.ts has them: only how their lids lie is said here (as in LID) */
const OWN: Record<string, [number, number]> = { love: [10, 0.28], proud: [4, 0.24], relief: [12, 0], mischief: [0, 0.26], shame: [18, 0], shy: [14, 0.12], disgust: [-4, 0.38], tired: [16, 0.08], worried: [18, 0] };
type Face = Frame["face"];
/** the numbers of the face, pushed: what is a hint in a drawn face has to be a piece of clay here */
const PUSH: Record<Mood, (s: Face) => Partial<Face>> = {
  laugh: (s) => ({ arch: 0, lid: 0, wide: 1, smile: 1, stretch: 1.5, open: clamp(0.5 + s.open * 0.34, 0.6, 0.84), brow: -0.35, raise: 0.55 }),
  joy: (s) => ({ smile: 1, stretch: 1.38, open: s.open > 0.06 ? Math.max(0.34, s.open) : 0, brow: -0.25, raise: 0.5 }),
  fear: (s) => ({ grit: 0, open: s.open > 0.5 ? s.open : 0, wide: 1.22, lid: s.lid > 0.9 ? 1 : 0, smile: -0.7, stretch: 1.2, brow: -1.25, raise: 0.85 }),
  shock: (s) => ({ wide: 1.34, lid: s.lid > 0.9 ? 1 : 0, raise: 1.25, brow: -0.5 }),
  grief: (s) => ({ grit: 0, arch: 0, lid: s.lid > 0.9 ? 1 : 0.34, smile: -1, stretch: 1.05, brow: -1.3, raise: 0.35 }),
  anger: (s) => ({ grit: 0, lid: Math.max(0.3, s.lid), brow: Math.max(1.05, s.brow), raise: -0.55, smile: Math.min(-0.6, s.smile), stretch: 1.12 }),
  calm: (s) => ({ lid: s.lid > 0.9 ? 1 : Math.min(0.1, s.lid), smile: s.smile * 1.5, brow: s.brow - 0.45, raise: s.raise + 0.1 }), own: (s) => ({ smile: Math.max(-1, Math.min(1, s.smile * 1.1)), stretch: s.stretch * 1.05, brow: s.brow * 1.1 - 0.5 }),
};
/** how the upper lid lies, degrees: + its outer end hangs (grief, fear), - it is cut down towards the nose; and how far the lower one is pushed up, 0..1 */
const LID: Record<Mood, [number, number]> = { laugh: [0, 0], joy: [4, 0.26], fear: [16, 0], shock: [0, 0], grief: [22, 0.1], anger: [-20, 0.14], calm: [0, 0], own: [0, 0] };

export function clayFace(look: Look3): Face3 {
  const root = new THREE.Group(), g0 = new THREE.BufferGeometry(); g0.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0], 3));
  const mesh = new THREE.Mesh(g0, look.material("matte")); mesh.frustumCulled = false; mesh.receiveShadow = true; root.add(mesh);
  const lite = look.round.small <= 5, N = (n: number) => (lite ? Math.max(look.round.small < 5 ? 5 : 7, Math.round(n * (look.round.small < 5 ? 0.42 : 0.62))) : n);
  const set = (f0: Frame) => {
    const beak = f0.body.recipe.face.nose.kind === "beak", mood = moodOf(f0), s0 = f0.face, f = { ...f0, face: { ...s0, ...PUSH[mood](s0) } } as Frame, S = f.face, M = new Pile(), h = f.body.head.h, skin = look.tint(f.body.recipe.colors.skin, "skin"), dark = look.tint(mix(f.body.recipe.colors.skin, "#3a1410", 0.62), "set"), up = f.bones.head.y, off = 0.004, blinks = s0.lid > 0.9, Z = sculptIn(f0.body.recipe.build), lidClay = look.tint(mix(f.body.recipe.colors.skin, "#5a2414", 0.13), "skin"), fold = look.tint(mix(f.body.recipe.colors.skin, "#4a1c12", 0.34), "skin");
    const eyes = new Map<string, { c: Vec; u: Vec; v: Vec; n: P3; deep: number; side: number }>(), mids = (pts: P3[]) => mid(pts), axes = (pts: P3[]) => { const c = mids(pts), k = pts.length, q = (i: number) => pts[Math.round(i) % k]; return { c, u: sub(q(0), c), v: sub(q(k / 4), c) }; };
    const gloss = (y: 0 | 1) => { M.shine = y; return M; };
    /** a point on the ball of the eye, a little over it; x, y in its half axes */
    const on = (w: { c: Vec; u: Vec; v: Vec; n: P3; deep: number }, x: number, y: number, k = 1): Vec => add(add(add(w.c, w.u, x * k), w.v, y * k), w.n, Math.sqrt(Math.max(0.02, 1 - x * x - y * y)) * w.deep * k);
    const ROW = N(9), rows = Array.from({ length: ROW }, (_, i) => (i / (ROW - 1)) * 2 - 1);
    /** the lids of one eye, as pieces laid over its ball */
    const lids = (w: { c: Vec; u: Vec; v: Vec; n: P3; deep: number; side: number }) => {
      const [tilt0, low] = mood === "own" ? OWN[S.feel] : LID[mood], tilt = tilt0 - (Z ? Z.slant * 13 : 0), a = ((tilt * Math.PI) / 180) * (w.side >= 0 ? -1 : 1), lu = len(w.u), lv = len(w.v), turn = { ...w, u: add(mul(w.u, Math.cos(a)), w.v, (Math.sin(a) * lu) / lv), v: add(mul(w.v, Math.cos(a)), w.u, (-Math.sin(a) * lv) / lu) };
      if (Z) {
        // every eye lies between two thick pieces of skin, as a puppet's does: a feeling only moves them
        const open = mood === "fear" || mood === "shock" ? 0.05 : mood === "joy" ? 0.14 : 0.25 + 0.13 * Z.lids, up1 = clamp(Math.max(open, S.lid * 0.62 + open * 0.5), 0.04, 0.78), dn = clamp(Math.max(low * 0.9, 0.13 + 0.07 * Z.bags), 0.03, 0.4), rim = h * (0.066 + 0.014 * Z.lids);
        const y0 = 1 - 2 * up1, y1 = -1 + 2 * dn, e0 = Math.sqrt(Math.max(0, 1 - y0 * y0)), e1 = Math.sqrt(Math.max(0, 1 - y1 * y1)), back: Vec = add(turn.c, w.n, -w.deep * 0.1);
        M.color(lidClay).ball(back, mul(turn.u, 1.2), mul(turn.v, 1.2), mul(w.n, w.deep * 1.24), clamp(y0 / 1.12, -0.95, 0.97), N(22)); M.roll(rows.map((t) => on(turn, t * e0 * 1.06, y0 + 0.1 - 0.12 * t * t * (1 - up1), 1.1)), rim, w.n, false, 0.5);
        M.ball(back, mul(w.u, -1.17), mul(w.v, -1.17), mul(w.n, w.deep * 1.18), clamp(-y1 / 1.1, -0.9, 0.97), N(20)); M.roll(rows.map((t) => on(w, t * Math.max(e1, 0.86) * 1.04, y1 - 0.09 + 0.16 * t * t, 1.08)), rim * 1.12, w.n, false, 0.42);
        // the bag under it: a second fold, only on those who have one
        if (Z.bags > 0.8) M.color(lidClay).roll(rows.map((t) => on(w, t * 0.92, -1.12 - 0.22 * Z.bags * (1 - t * t), 1.02)).map((q) => add(q, w.n, -w.deep * 0.05)), h * 0.016, w.n, false, 0.4);
        return;
      }
      if (S.lid > 0.02) { const y0 = 1 - 2 * S.lid, e = Math.sqrt(Math.max(0, 1 - y0 * y0)) * 0.96; M.color(skin).ball(turn.c, mul(turn.u, 1.1), mul(turn.v, 1.1), mul(w.n, w.deep * 1.16), clamp(y0, -0.95, 0.96), N(18)); M.color(dark).roll(rows.map((t) => on(turn, t * e, y0, 1.13)), h * 0.02, w.n, false, 0.5); }
      if (low > 0) M.color(skin).ball(w.c, mul(w.u, -1.1), mul(w.v, -1.1), mul(w.n, w.deep * 1.14), 1 - 2 * low, N(16));
    };
    /** an eye that is shut: the ball under skin and one bold roll, an arch when it laughs, a bowl when it blinks */
    const shut = (w: { c: Vec; u: Vec; v: Vec; n: P3; deep: number }, laughs: boolean) => { M.color(skin).ball(w.c, mul(w.u, 1.04), mul(w.v, laughs ? 0.9 : 1.02), mul(w.n, w.deep * 1.02), -1, N(16)); M.color(dark).roll(rows.map((t) => on(w, t * 0.95, laughs ? Math.cos(t * 1.5) * 0.72 - 0.3 : -Math.cos(t * 1.4) * 0.34 + 0.02, 1.07)), h * (laughs ? 0.05 : 0.034), w.n, false, 0.55); };
    const L = faceMarks(f), plain = f.body.recipe.face.eyes.kind === "dot" || f.body.recipe.face.eyes.kind === "button";
    for (const m of L) {
      const id = /^eye(-?\d)/.exec(m.id), eye = id?.[0] ?? "", C = look.tint(m.color, "set"); gloss(0);
      if (m.what === "white") {
        const a = axes(m.pts), deep = len(a.u) * (Z ? 0.9 * by(Z.bulge, 0.74, 1.25) : 0.62), w = { ...a, c: add(a.c, m.n, -deep * 0.12), n: m.n, deep, side: Number(id?.[1] ?? 0) }; eyes.set(eye, w);
        if (mood === "laugh") { shut(w, true); continue; } M.shine = Z ? 0.22 : 1; M.color(Z ? "#f3ead8" : "#fbf6ec").ball(w.c, w.u, w.v, mul(m.n, deep), -1, N(Z ? 24 : 18)); gloss(0); lids(w);
        if (mood === "grief" && (!blinks || S.tears > 0.3)) { const o = add(add(w.c, w.v, -1.28), w.u, w.side * 0.35); gloss(1).color("#8fc4ea").ball(add(o, w.n, w.deep * 0.35), mul(w.u, S.tears > 0.3 ? 0.32 : 0.2), mul(up, len(w.v) * (S.tears > 0.3 ? 0.6 : 0.34)), mul(w.n, w.deep * 0.3), -1, N(9)); gloss(0); }
      } else if (m.what === "pupil") {
        const a = axes(m.pts), w = eyes.get(eye), R = len(a.u); if (mood === "laugh" && w) continue;
        if (w) {
          const d = sub(a.c, w.c), x = dot(d, w.u) / dot(w.u, w.u), y = dot(d, w.v) / dot(w.v, w.v), z = Math.sqrt(Math.max(0.12, 1 - x * x - y * y)), o = add(add(add(w.c, w.u, x), w.v, y), w.n, z * w.deep);
          const V: Vec = [0, 1, 2].map((i) => (w.u[i] * x) / dot(w.u, w.u) + (w.v[i] * y) / dot(w.v, w.v) + (w.n[i] * z) / w.deep) as Vec, nn = mul(V, 1 / len(V)), k = Z ? ((mood === "fear" || mood === "shock" ? 0.23 : 0.3) * len(w.u)) / R : mood === "fear" || mood === "shock" ? 0.8 : 1.06;
          M.shine = Z ? 0.3 : 1; M.color(Z ? "#1c1512" : C).ball(add(o, nn, -R * 0.12), mul(a.u, k), mul(a.v, k), mul(nn, R * 0.42), -1, N(14)); eyes.set(`${eye}p`, { c: o, u: mul(a.u, k), v: mul(a.v, k), n: nn, deep: R * 0.3, side: 0 });
        } else if (mood === "laugh") { const q = { c: add(a.c, m.n, off), u: mul(a.u, 1.25), v: mul(a.u, 0), n: m.n, deep: R * 0.3, side: 0 }; q.v = mul(up, (len(a.u) * 1.25) / len(up)); M.color(C).roll(rows.map((t) => add(add(add(q.c, q.u, t), q.v, Math.cos(t * 1.5) * 0.8 - 0.3), m.n, R * 0.2)), h * 0.045, m.n, false, 0.55); }
        else { gloss(1).color(C).ball(add(a.c, m.n, off), a.u, len(a.v) < R * 0.3 ? mul(a.v, 1.4) : a.v, mul(m.n, R * 0.6), -1, N(14)); eyes.set(`${eye}p`, { c: add(a.c, m.n, off), u: a.u, v: a.v, n: m.n, deep: R * 0.6, side: 0 }); }
      } else if (m.what === "glint") { const p = eyes.get(`${eye}p`); if (mood === "laugh" || Z) continue; const a = axes(m.pts), o = p ? add(add(add(p.c, p.u, 0.36), p.v, 0.42), p.n, p.deep * 0.72) : a.c; M.color("#ffffff").ball(o, a.u, a.v, mul(m.n, len(a.u) * 0.5), -1, N(8)); }
      else if (m.what === "visor") { const a = axes(m.pts); gloss(1).color(C).ball(a.c, a.u, a.v, mul(m.n, Math.min(len(a.u), len(a.v)) * 0.7), -1, N(14)); }
      else if (m.what === "lid") {
        if (m.closed) continue; /* (the open lids are laid by `lids`) */ const e = f.body.face.eyes.find((q) => q.side === Number(id?.[1] ?? NaN));
        if (e && !plain && /l$/.test(m.id)) { const R = e.r, x = sub(m.pts[m.pts.length - 1], m.pts[0]), u = mul(x, R / (len(x) || 1)); shut({ c: add(m.c, m.n, -R * 0.12), u, v: mul(up, R / len(up)), n: m.n, deep: R * 0.6 }, mood === "laugh"); }
        else M.color(C).roll(m.pts.map((p) => add(p, m.n, off)), (m.w ?? 0.01) * 0.55, m.n);
      } else if (m.what === "brow") {
        /* (a fat little roll, bent over the eye, its outer end lower: what makes these faces dear) */ const n = m.n, H = f.bones.head, /* (raised, they slide up over the brow and stay on it: never higher than the head) */ pressed = (p: P3): P3 => { if (!Z) return p; const d = sub(p, H.p), x = dot(d, H.x) / dot(H.x, H.x), y = Math.min(dot(d, H.y) / dot(H.y, H.y), 0.74 * h); return at(H, [x, y, f.body.front(x, y) + 0.02 * h]); }, [a, b0, c0] = m.pts.map(pressed), /* (a brow drawn down hard lies on the eye and its lid, it does not go through them) */ over = (p: P3): P3 => { if (!Z) return p; let q = p; for (const [k, e] of eyes) { if (k.endsWith("p")) continue; const d = sub(q, e.c), x = dot(d, e.u) / dot(e.u, e.u), y = dot(d, e.v) / dot(e.v, e.v), out = 1.24 * 1.24 - x * x - y * y; if (out <= 0) continue; const need = Math.sqrt(out) * e.deep, have = dot(d, e.n); if (have < need) q = add(q, e.n, need - have); } return q; }, b = Z ? add(b0, up, 0.075 * h) : b0, c = Z ? add(c0, up, -0.05 * h) : c0, w = Math.max(0.012, (m.w ?? 0.01) * (Z ? 0.5 : 0.86)), fine = Array.from({ length: N(7) }, (_, i) => { const t = i / (N(7) - 1), u = 1 - t; return add(over([0, 1, 2].map((k) => u * u * a[k] + 2 * u * t * b[k] + t * t * c[k]) as P3), n, off + w * 0.35); });
        M.color(look.tint(m.color, "cloth")).roll(fine, w, n, false, Z ? 0.45 : 0.62);
      } else if (m.what === "mouth") {
        if (!m.closed && /^mouth$/.test(m.id) && mood === "fear" && !beak) {
          // teeth set on each other: a slab of them in a stretched mouth, one dark groove along and three down
          const n = m.n, k = m.pts.length, c = mids(m.pts), u = mul(sub(m.pts[k - 1], m.pts[0]), 0.5), W = len(u), v = mul(up, (W * 0.34) / len(up)), P = (x: number, y: number, z = 0): Vec => add(add(add(c, u, x), v, y), n, off + z), rim = Array.from({ length: N(16) }, (_, i) => { const a = (i / N(16)) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), q = Math.pow(x ** 4 + y ** 4, -0.25); return P(x * q, y * q - Math.abs(x * q) * 0.35); });
          M.color("#f8f1e2").fill(rim, n); M.color(look.tint(mix(f.body.recipe.colors.skin, "#7a2626", 0.45), "skin")).roll(rim, 0.034 * h, n, true); M.color("#7a5a4c").roll([-0.9, -0.3, 0.3, 0.9].map((x) => P(x, -Math.abs(x) * 0.35, 0.002)), 0.011 * h, n, false, 0.8); if (!lite) for (const x of [-0.45, 0, 0.45]) M.roll([P(x, 0.8 - Math.abs(x) * 0.35, 0.002), P(x, -0.8 - Math.abs(x) * 0.35, 0.002)], 0.009 * h, n, false, 0.8);
        } else if (!m.closed) { const w = (m.w ?? 0.01) * (Z && m.id === "mouth" ? 0.4 : m.id === "mouth" && mood !== "calm" ? 0.7 : 0.55); M.color(m.id === "mouth" ? (Z ? fold : dark) : C).roll(m.pts.map((p) => add(p, m.n, off * 0.4)), w, m.n); if (m.id === "mouth" && mood === "joy") for (const i of [0, m.pts.length - 1]) M.color(skin).ball(add(m.pts[i], up, 0.02 * h), mul(f.bones.head.x, 0.055 * h), mul(up, 0.055 * h), mul(m.n, 0.05 * h), -1, N(8)); }
        else if (m.id === "beak") M.color(C).fill(m.pts.map((p) => add(p, m.n, off)), m.n);
        else {
          /* (the mouth lies on a round face: laid flat, the face would come through the middle of it and leave the corners standing like fangs) */
          const H = f.bones.head, on = (o: number) => (p: P3): P3 => { const d = sub(p, H.p), x = dot(d, H.x) / dot(H.x, H.x), y = dot(d, H.y) / dot(H.y, H.y), z = dot(d, H.z) / dot(H.z, H.z); return at(H, [x, y, Math.max(z, f.body.front(x, y)) + o * h]); };
          const top = m.pts.slice(0, 9), low = m.pts.slice(9), under = top.map((_, i) => low[Math.max(0, Math.min(low.length - 1, Math.round(((8 - i) / 8) * (low.length - 1))))] ?? top[i]), lip = [...top, ...low].map(on(0.02)), wide = len(sub(top[8], top[0])), tall = Math.max(...top.map((p, i) => len(sub(p, under[i]))));
          M.color("#3a1013").sheet(top, under, m.n, on(0.012)); M.color(look.tint(mix(f.body.recipe.colors.skin, "#8a2c2c", 0.4), "skin")).roll(lip, (Z ? 0.028 : 0.036) * h, m.n, true);
          // the upper teeth: a band in a laugh, a set row in anger; none in an O
          if (S.open > 0.26 && mood !== "shock" && !beak && wide > tall * 0.8) { const cross = mood === "anger" || mood === "grief", ids = cross ? [2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6, 7], k = mood === "laugh" ? 0.34 : cross ? 0.3 : 0.24; M.color("#fbf5e6").sheet(ids.map((i) => top[i]), ids.map((i) => add(top[i], sub(under[i], top[i]), k)), m.n, on(0.026), 3); }
        }
      } else if (m.what === "tongue") { const a = axes(m.pts), k = mood === "laugh" ? 1.15 : 1; const H = f.bones.head, d = sub(a.c, H.p), x = dot(d, H.x) / dot(H.x, H.x), y = dot(d, H.y) / dot(H.y, H.y), c = at(H, [x, y, f.body.front(x, y) - 0.012 * h]); M.color("#d2525c").ball(Z ? c : add(a.c, m.n, off * 0.6), mul(a.u, k), mul(a.v, k), mul(m.n, 0.05 * h), -1, N(10)); }
      else if (m.what === "teeth") M.color("#f6efdf").fill(m.pts.map((p) => add(p, m.n, off)), m.n);
    }
    gloss(0); if (Z && !beak && L.some((m) => m.what === "white" || m.what === "lid")) lines(M, f, fold, N, Z.lined, mood); scar(M, f, look);
    mesh.visible = M.i.length > 0; if (!mesh.visible) return; mesh.geometry.dispose(); const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(M.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(M.n, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(M.c, 3)); g.setAttribute("aPrint", new THREE.Float32BufferAttribute(M.p.map((v) => v / HAND), 3)); g.setAttribute("aGloss", new THREE.Float32BufferAttribute(M.g, 1)); g.setIndex(M.i); mesh.geometry = g;
  };
  return { root, set };
}
/** what years press into a face: folds beside the nose, lines on the forehead and at the corners of the eyes. How many and how deep is the person's own */
function lines(M: Pile, f: Frame, color: string, N: (n: number) => number, lined: number, mood: Mood): void {
  const b = f.body, h = b.head.h, ref = f.bones.head, k = clamp((lined + 0.25) / 1.25, 0, 1), eye = b.face.eyes[1] ?? b.face.eyes[0]; if (!eye) return;
  const line = (p: [number, number][], w: number) => { const pts = Array.from({ length: N(9) }, (_, i): P3 => { const t = i / (N(9) - 1), u = 1 - t, x = u * u * p[0][0] + 2 * u * t * p[1][0] + t * t * p[2][0], y = u * u * p[0][1] + 2 * u * t * p[1][1] + t * t * p[2][1]; return at(ref, [x, y, b.front(x, y) + 0.004 * h]); }); M.color(color).roll(pts, w * h, ref.z, false, 0.3); };
  const ny = b.face.nose[1], my = b.face.mouth.at[1], mw = b.face.mouth.w, glad = mood === "joy" || mood === "laugh", ex = Math.abs(eye.at[0]), ey = eye.at[1], r = eye.r;
  /* (clay skin is smooth: only laughter folds it beside the nose, and only somebody called wrinkled has lines) */ if (glad && k > 0.5) for (const s of [-1, 1]) line([[s * 0.2 * h, ny + 0.02 * h], [s * (mw * 0.62 + 0.2 * h), mix2(ny, my, 0.45)], [s * (mw * 0.55 + 0.13 * h), my - 0.06 * h]], 0.014 + 0.012 * Math.max(k, glad ? 0.5 : 0));
  if (k > 0.86) for (let i = 0; i < 2; i++) { const y = ey + r * 2.25 + i * 0.13 * h; if (y < 0.8 * h) line([[-ex * (1.15 - i * 0.12), y - 0.02 * h], [0, y + 0.05 * h], [ex * (1.15 - i * 0.12), y - 0.02 * h]], 0.012 + 0.01 * k); }
  if (k > 0.95) for (const s of [-1, 1]) for (const d of [-0.5, 0.25]) line([[s * (ex + r * 1.3), ey + d * r * 0.5], [s * (ex + r * 1.55), ey + d * r * 0.8], [s * (ex + r * 1.85), ey + d * r * 1.3]], 0.011);
}
const mix2 = (a: number, b: number, t: number) => a + (b - a) * t;
/** a scar is a groove pressed in with a nail: a light upright crescent with a darker lip (lying down it reads as a second mouth), clear of a beard, which does not grow there */
function scar(M: Pile, f: Frame, look: Look3): void {
  const r = f.body.recipe, h = f.body.head.h, mark = r.face.marks.find((m) => /scar/i.test(m)); if (!mark || r.face.nose.kind === "beak") return;
  const ref = f.bones.head, my = f.body.face.mouth.at[1], chin = /chin/.test(mark), brow = /forehead/.test(mark), hairy = chin && ["short", "full", "long"].includes(r.face.beard.kind), X = chin ? -0.26 * h : brow ? 0.3 * h : -0.5 * h, Y = chin ? (my - h) / 2 - 0.02 * h : brow ? 0.55 * h : my + 0.25 * h;
  const curve = (d: number, k: number): P3[] => Array.from({ length: 9 }, (_, i) => { const a = -1.15 + (i / 8) * 2.3, u = Math.sin(a) * 0.17 * h * k, w = Math.cos(a) * 0.13 * h * k - 0.07 * h, x = X + u * 0.3 + w, y = Y + u - w * 0.3; return at(ref, [x, y, f.body.front(x, y) + (hairy ? 0.17 * h : 0) + d]); }), n = ref.z;
  M.color(look.tint(mix(r.colors.skin, "#5a2418", 0.55), "skin")).roll(curve(0.002, 1.02), 0.062 * h, n, false, 0.4); M.color(look.tint(mix(r.colors.skin, "#ffe6da", 0.4), "skin")).roll(curve(0.03 * h, 1), 0.04 * h, n, false, 0.35);
}
