import type { P3 } from "../recipe/math";
import { valueAt } from "../stage/curves";
import type { Medium, MediumKind, Mediums } from "./types";

/**
 * What surrounds a body. g m/s2; vt = the speed a fall ends at, m/s; tempo of every movement; see = metres of sight.
 * Moon and Mars are both "thin": the block carries its own g (1.62, 3.71).
 */
export const MEDIUMS: Record<MediumKind, Medium> = {
  air: { kind: "air", g: 9.81, vt: 53, tempo: 1, see: 20000 }, water: { kind: "water", g: 1, vt: 0.6, tempo: 0.45, see: 15 }, vacuum: { kind: "vacuum", g: 0, vt: 1e9, tempo: 0.6, see: 1e9 },
  thin: { kind: "thin", g: 1.62, vt: 1e9, tempo: 0.7, see: 1e9 }, smoke: { kind: "smoke", g: 9.81, vt: 53, tempo: 0.9, see: 4 },
};
/** what surrounds the point p (metres) at t (share of the shot, for a border that moves). The last part that holds the point wins; the current of the base runs only in its own medium */
export function mediumAt(m: Mediums, p: P3, t: number): Medium {
  for (let i = (m.parts?.length ?? 0) - 1; i >= 0; i--) {
    const q = m.parts![i], b = q.box, y = valueAt(q.y, t, 0);
    const inside = q.region === "box" ? !!b && p[0] >= Math.min(b[0], b[2]) && p[0] <= Math.max(b[0], b[2]) && p[1] >= Math.min(b[1], b[3]) && p[1] <= Math.max(b[1], b[3]) : q.region === "below" ? p[1] < y : p[1] > y;
    if (inside) return q.kind === m.base.kind ? m.base : MEDIUMS[q.kind];
  }
  return m.base;
}
/** ln cosh, exact for small and huge x alike */
const lnCosh = (x: number) => (x < 1e-3 ? (x * x) / 2 : x > 20 ? x - Math.LN2 : Math.log(Math.cosh(x)));
/** metres fallen after t SECONDS, with drag: vt2/g · ln cosh(g t / vt). Negative g (a cork in water) rises */
export function fallen(m: Medium, t: number): number {
  if (!(t > 0) || !m.g || !(m.vt > 0)) return 0;
  const g = Math.abs(m.g), x = (g * t) / m.vt;
  return Math.sign(m.g) * (x < 1e-3 ? (g * t * t) / 2 : ((m.vt * m.vt) / g) * lnCosh(x));
}
/** how fast it falls after t SECONDS, m/s */
export const fallSpeed = (m: Medium, t: number): number => (t > 0 && m.g && m.vt > 0 ? Math.sign(m.g) * m.vt * Math.tanh((Math.abs(m.g) * t) / m.vt) : 0);
/** a thing let go or thrown, with the speed it had: in a vacuum it keeps its line for ever, elsewhere it falls (and, where the air is thick, its way sideways runs out) */
export function thrown(m: Medium, from: P3, v: P3, t: number): P3 {
  const s = Math.max(0, t), drag = m.kind === "water" ? 1.6 : 0, k = drag ? (1 - Math.exp(-drag * s)) / drag : s;
  return [from[0] + v[0] * k + (m.flow?.[0] ?? 0) * (s - (drag ? k : s)), from[1] + v[1] * k - fallen(m, s), from[2] + v[2] * k];
}
