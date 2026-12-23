// STUB: air everywhere, nothing falls; `physics` writes it
import type { P3 } from "../recipe/math";
import type { Medium, MediumKind, Mediums } from "./types";

export const MEDIUMS: Record<MediumKind, Medium> = {
  air: { kind: "air", g: 9.81, vt: 55, tempo: 1, see: 20000 }, water: { kind: "water", g: 1, vt: 0.6, tempo: 0.45, see: 15 }, vacuum: { kind: "vacuum", g: 0, vt: 1e9, tempo: 0.7, see: 1e9 },
  thin: { kind: "thin", g: 1.62, vt: 1e9, tempo: 0.7, see: 1e9 }, smoke: { kind: "smoke", g: 9.81, vt: 55, tempo: 0.8, see: 3 },
};
/** what surrounds the point p (metres) at t (share of the shot) */
export function mediumAt(_m: Mediums, _p: P3, _t: number): Medium { return MEDIUMS.air; }
/** metres fallen after t SECONDS */
export function fallen(_m: Medium, _t: number): number { return 0; }
