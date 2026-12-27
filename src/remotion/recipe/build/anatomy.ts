import { clamp, mix, smooth, type P3 } from "../math";
import type { Ring } from "../body";
import type { BuildSpec, LimbRows } from "./types";

/**
 * What a real body is made of, in rings: a trunk with a waist, shoulders and a seat, limbs that swell and narrow, hands
 * with fingers, feet with a heel. body.ts asks here whenever a recipe has a `build`; one without keeps its old shapes.
 * All lengths come out in body units (the build's shares times the height). Pure numbers.
 */
type Girth = { rx: number; rz: number; cz: number; n: number };
type Table = readonly (readonly number[])[];
const slope = (rows: Table, a: number, k: number): number => (rows[a + 1][k] - rows[a][k]) / Math.max(1e-6, rows[a + 1][0] - rows[a][0]);
/** a smooth line through a table's rows, sorted by their first number; no overshoot, so a thin ankle stays an ankle */
export function along(rows: Table, x: number, k: number): number {
  const n = rows.length; if (x <= rows[0][0]) return rows[0][k]; if (x >= rows[n - 1][0]) return rows[n - 1][k];
  let i = 0; while (i < n - 2 && x > rows[i + 1][0]) i++;
  // (asked for a hundred thousand times while a reel is planned: no functions are made in here)
  const s = slope(rows, i, k), p = i > 0 ? slope(rows, i - 1, k) : s, q = i + 2 < n ? slope(rows, i + 1, k) : s, m0 = i > 0 ? (p * s <= 0 ? 0 : (2 * p * s) / (p + s)) : s, m1 = i + 2 < n ? (s * q <= 0 ? 0 : (2 * s * q) / (s + q)) : s;
  const w = rows[i + 1][0] - rows[i][0], t = (x - rows[i][0]) / Math.max(1e-6, w), t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * rows[i][k] + (t3 - 2 * t2 + t) * w * m0 + (3 * t2 - 2 * t3) * rows[i + 1][k] + (t3 - t2) * w * m1;
}
export type Anatomy = ReturnType<typeof anatomyOf>;
export type HandPart = { rings: Ring[] } | { ball: { at: P3; size: P3 } };
export function anatomyOf(b: BuildSpec, H: number, heads: number) {
  const rows = b.trunk, top = rows[rows.length - 1][0], crotch = rows[0][0], hip = b.hipY * H, L = (top - b.hipY) * H, h = H / heads / 2;
  const u = (y: number) => (y - b.hipY) / (top - b.hipY), yOf = (v: number) => b.hipY + v * (top - b.hipY);
  // a row further up or down the real body, at the same place of this one (1 = the hip joint .. 1.65 = the top of the trunk)
  const place = (real: number) => (real <= 0.515 ? (b.hipY * real) / 0.515 : mix(b.hipY, top, (real - 0.515) / (0.848 - 0.515)));
  const girth = (v: number): Girth => {
    const y = yOf(v), under = y < crotch ? Math.sqrt(Math.max(0, 1 - ((crotch - y) / 0.03) ** 2)) : 1, over = y > top ? Math.sqrt(Math.max(0, 1 - ((y - top) / 0.03) ** 2)) : 1, e = under * over;
    return { rx: along(rows, y, 1) * H * e, rz: along(rows, y, 2) * H * e, cz: along(rows, y, 3) * H, n: 2.4 };
  };
  /** a limb's half widths and forward shift at t (0 the root, .5 the elbow or knee, 1 the wrist or ankle) */
  const limb = (use: "arm" | "leg", t: number) => { const R: LimbRows = use === "arm" ? b.arm : b.leg, x = clamp(t), side = along(R, x, 1) * H, front = along(R, x, 2) * H; return { rx: side, rz: front, cz: along(R, x, 3) * H }; };
  const len = (use: "arm" | "leg", i: number) => (use === "arm" ? (i ? b.fore : b.upper) : i ? b.shin : b.thigh) * H;
  /** the rings of a limb or of the cloth on it from t0 to t1; at the joint one ring on each bone, so a bend is round and never pinched */
  const tube = (id: string, use: "arm" | "leg", t0: number, t1: number, pad: (t: number) => number = () => 0, cap = true): Ring[] => {
    const N = 18, ts = new Set<number>(); for (let i = 0; i <= N; i++) { const t = i / N; if (t > t0 + 0.012 && t < t1 - 0.012 && Math.abs(t - 0.5) > 0.03) ts.add(t); } ts.add(t0); ts.add(t1); if (t0 < 0.48 && t1 > 0.52) { ts.add(0.486); ts.add(0.514); }
    const out: Ring[] = [...ts].sort((p, q) => p - q).map((t) => { const i = t <= 0.5 ? 0 : 1, g = limb(use, t), p = pad(t); return { bone: `${id}.${i}`, y: (t * 2 - i) * len(use, i), rx: g.rx + p, rz: g.rz + p, ...(g.cz ? { cz: g.cz } : {}) }; });
    // a round top inside the shoulder or the hip
    if (t0 <= 0 && cap) { const g = limb(use, 0), p = pad(0); out.unshift({ bone: `${id}.0`, y: -(g.rz + p) * (use === "arm" ? 0.66 : 0.92), rx: (g.rx + p) * 0.36, rz: (g.rz + p) * 0.36 }, { bone: `${id}.0`, y: -(g.rz + p) * (use === "arm" ? 0.42 : 0.6), rx: (g.rx + p) * 0.8, rz: (g.rz + p) * 0.8 }); }
    return out;
  };
  /**
   * One side of the hips, from the waist to the top of its own thigh: full width above, then only its half, so that waist,
   * hip and thigh are one line and nobody wears a bowl. It rides on the lowest bone of the back and is drawn with its leg.
   */
  const hipSide = (side: number, from: number, pad: number, bone: (v: number) => { bone: string; y: number }): Ring[] => {
    const v0 = u(place(from)), v1 = u(place(0.462)), n = 11, X = b.hipX * H, th = limb("leg", 0.06);
    return Array.from({ length: n + 1 }, (_, i) => {
      const v = mix(v0, v1, i / n), g = girth(v), half = smooth(u(place(0.545)), u(place(0.478)), v);
      // the outer edge is the hip's own; the inner edge comes in from the far side to between the legs
      const real = mix(0.462, from, clamp((v - v1) / (v0 - v1))), out = Math.max(g.rx, real < 0.52 ? (X + th.rx) * mix(1, 0.985, half) : 0) + pad, inner = mix(-out, Math.max(0, X - th.rx - pad), half), rx = (out - inner) / 2;
      return { ...bone(v), rx, rz: Math.max(g.rz, half * th.rz) + pad, cx: side * (out + inner) / 2, cz: mix(g.cz, limb("leg", 0.06).cz, half * 0.6), n: mix(2.4, 2, half) };
    });
  };
  const F = b.foot.len / 0.152, FW = b.foot.wide / 0.056, FH = (b.ankle * H) / 0.039;
  /** a foot from heel to toe on the ankle's bone, its sole flat on the ground; `pad` is the leather of a shoe */
  const foot = (bone: string, pad = 0): Ring[] => ([[-0.036, 0.011, 0.010, -0.028], [-0.03, 0.0175, 0.018, -0.021], [-0.012, 0.0215, 0.026, -0.013], [0.022, 0.0225, 0.0235, -0.0155], [0.056, 0.0265, 0.0165, -0.0225], [0.088, 0.027, 0.012, -0.027], [0.106, 0.019, 0.0088, -0.0302], [0.114, 0.008, 0.005, -0.034]] as const).map(([z, rx, ry, y], i) => {
    const p = i === 0 || i === 7 ? pad * 0.6 : pad, up = p * 0.5; // (a shoe grows upward and outward; the sole stays where the ground is)
    return { bone, y: y * FH + up, cz: z * F * H + (i > 5 ? pad : i < 2 ? -pad * 0.6 : 0), rx: rx * FW * H + p, rz: ry * FH + up, n: 2.3, dir: [0, 0, 1] as P3 };
  });
  /** a relaxed hand on the wrist's bone: `side` is the way its back looks along the bone's own x, so the palm is at -side, the fingers a little closed, the thumb in front */
  const hand = (bone: string, side: number): HandPart[] => {
    const S = (b.hand.len * H) / 0.108, k = b.hand.kind, w = limb("arm", 1);
    if (k === "dot") return [{ ball: { at: [0, 0.045 * S, 0], size: [0.036 * S, 0.045 * S, 0.036 * S] } }];
    const bar = (a: P3, c: P3, r0: number, r1: number): Ring[] => { const d: P3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], l = Math.hypot(...d) || 1, dir: P3 = [d[0] / l, d[1] / l, d[2] / l]; return [0, 0.5, 1].map((t) => ({ bone, y: mix(a[1], c[1], t), cx: mix(a[0], c[0], t), cz: mix(a[2], c[2], t), rx: mix(r0, r1, t), rz: mix(r0, r1, t), dir })); };
    const at = (x: number, y: number, z: number): P3 => [x * S, y * S, z * S];
    // the broad side of the hand is front to back (z), its thickness side to side (x)
    const palm = (long: number, thick: number, broad: number): HandPart => ({ rings: [[-0.004, 0, 0], [0.018, 0.86, 0.86], [0.04, 1, 1], [0.056, 0.84, 0.94], [0.064, 0.46, 0.7]].map(([y, a, c], i) => ({ bone, y: y * long * S, rx: i ? thick * a * S : w.rx * 0.98, rz: i ? broad * c * S : w.rz * 0.98, n: i ? 2.6 : 2 })) });
    if (k === "mitt") return [{ rings: [[-0.004, 0, 0], [0.02, 0.0125, 0.019], [0.048, 0.0145, 0.0235], [0.076, 0.0125, 0.0205], [0.096, 0.008, 0.0125], [0.104, 0.002, 0.004]].map(([y, a, c], i) => ({ bone, y: y * S, rx: i ? a * S : w.rx * 0.98, rz: i ? c * S : w.rz * 0.98, cx: -side * 0.05 * y * S, n: 2.3 })) }, { rings: bar(at(-side * 0.002, 0.016, 0.014), at(-side * 0.01, 0.058, 0.034), 0.0095 * S, 0.0072 * S) }];
    if (k === "three") /* (a chubby hand: a fat round palm, short thick fingers a little curled, a stub of a thumb) */ return [palm(0.86, 0.0215, 0.027), ...[[-0.0178, 0.021], [0, 0.026], [0.0178, 0.021]].map(([z, l]): HandPart => ({ rings: bar(at(-side * 0.002, 0.044, z), at(-side * 0.0135, 0.044 + l, z * 1.06), 0.0126 * S, 0.0114 * S) })), { rings: bar(at(-side * 0.002, 0.02, 0.018), at(-side * 0.011, 0.043, 0.0385), 0.0122 * S, 0.0106 * S) }];
    return [palm(1, 0.0118, 0.0222), ...[[0.0162, 0.041], [0.0054, 0.0455], [-0.0054, 0.0425], [-0.0156, 0.034]].map(([z, l]): HandPart => {
      // three joints in two bars' worth of rings: a finger that hangs, not a peg
      const p0 = at(0, 0.052, z), p1 = at(-side * 0.0035, 0.052 + l * 0.52, z * 1.06), p2 = at(-side * 0.0125, 0.052 + l * 0.95, z * 1.04), a = bar(p0, p1, 0.0061 * S, 0.0055 * S), c = bar(p1, p2, 0.0055 * S, 0.0044 * S); return { rings: [...a, c[1], c[2]] };
    }), { rings: [...bar(at(-side * 0.001, 0.01, 0.012), at(-side * 0.009, 0.038, 0.03), 0.0092 * S, 0.0068 * S), ...bar(at(-side * 0.009, 0.038, 0.03), at(-side * 0.0135, 0.062, 0.033), 0.0066 * S, 0.0052 * S).slice(1)] }];
  };
  const chin = (1 - 1 / heads) * H;
  return { hip, L, h, u, place, girth, limb, len, tube, hipSide, foot, hand, neck: Math.max(0.008 * H, chin + 0.1 * h - (hip + L)), shoulder: u(place(0.79)), waist: u(place(0.6)), low: u(place(0.478)), sole: b.ankle * H };
}
