import { clamp, mix, smooth } from "../math";
import type { Ring } from "../body";
import type { Garment } from "../schema";

/**
 * HOW THE LOWER CLOTHES HANG on a body made for a style. A lungi is a tube with one deep fold and a knot, a sari has its
 * pleats in front, a panjabi falls straight and is slit at both sides, only a frock and a flared skirt open like a bell.
 * All in one piece from the waist, never narrower than the legs in it. Numbers only; body.ts lays them on its bones.
 */
export type Hang = "lungi" | "sari" | "straight" | "bell";
export const hangOf = (g: Garment, sari: boolean): Hang => (sari ? "sari" : /lungi|dhoti|sarong|লুঙ্গি|ধুতি/i.test(g.what) ? "lungi" : /panjabi|kurta|kameez|tunic|thobe|shirt|abaya|burqa|borka|coat|jacket|achkan|sherwani|পাঞ্জাবি|কামিজ/i.test(g.what) ? "straight" : g.shape === "flared" || /frock|gown|ghagra|lehenga/i.test(g.what) ? "bell" : g.shape === "wrap" || g.shape === "tube" ? "lungi" : "straight");
/** how much wider than the seat the cloth is at share `t` of the legs */
export function spread(way: Hang, flare: number, t: number): number {
  const f = clamp(flare, 0, 1.2); if (way === "bell") return 1 + (0.06 + 0.52 * f) * smooth(0, 1, t * 0.9 + 0.1) * t;
  if (way === "straight") return 1 + 0.16 * Math.min(1, f) * t; if (way === "sari") return 1 - 0.05 * Math.sin(Math.PI * Math.min(1, t * 1.2)) + 0.05 * t;
  return 1 - 0.04 * t;
}
/** cloth that wraps a body lets its feet stand no further apart than this, a share of the height between them */
export const feetIn = (gs: readonly Garment[], feet: number, hipX: number, skirted: (g: Garment) => boolean): number => (gs.some((g) => (g.slot === "bottom" || g.slot === "full") && g.length > 0.5 && skirted(g)) ? Math.min(feet, Math.max(hipX * 2, 0.105)) : feet);

export type Fold = { id: string; rings: Ring[]; dark: number };
/** (flat styles draw a strip a little inside the cloth, so that it never looks out past its edge; a solid one lies on it) */
export const lies = (solid: boolean, H: number) => (r: Ring): number => (solid ? 0.002 * H : -0.02 * Math.min(r.rx, r.rz));
/** what is seen of the folding, as strips on the cloth's own rings: `rings` runs from the waist to the hem (bones that point down have their x the other way) */
/** the folds of a skirt, a sari and a lungi: off until view.ts leaves `mark`s of a skirt out while it is laid round folded legs (they hang in the air beside somebody who kneels). Then: true */
export const SKIRT_FOLDS: boolean = false;
export function folds(way: Hang, rings: readonly Ring[], off: (r: Ring) => number): Fold[] {
  const low = rings.filter((r) => /^k/.test(r.bone)); if (low.length < 2) return [];
  const strip = (id: string, a: number, w0: number, w1: number, dark: number, list: readonly Ring[] = low): Fold => ({ id, dark, rings: list.map((r, i) => { const w = mix(w0, w1, i / Math.max(1, list.length - 1)), s = /^k/.test(r.bone) ? -1 : 1; return { ...r, rx: r.rx + off(r), rz: r.rz + off(r), arc: (s < 0 ? [-a - w, -a + w] : [a - w, a + w]) as [number, number] }; }) });
  if (way === "lungi") return [strip("fold", 7, 5, 4, 0.2), strip("fold2", -9, 2, 3, 0.12)];
  if (way === "sari") return [-14, -5, 4, 13].map((a, i) => strip(`pleat${i}`, a, 1.6, 2.6, i % 2 ? 0.14 : 0.22));
  if (way === "straight") return [];
  return [-38, -14, 12, 34].map((a, i) => strip(`flute${i}`, a, 1.2, 3.6, i % 2 ? 0.1 : 0.16));
}
/** the two slits of a long shirt: a dark wedge that opens towards the hem, at each side */
export function slits(rings: readonly Ring[], off: (r: Ring) => number): Fold[] {
  const low = rings.filter((r) => /^k/.test(r.bone)); if (low.length < 2) return []; const n = low.length;
  return [-1, 1].map((s) => ({ id: `slit${s}`, dark: 0.34, rings: low.slice(Math.max(0, n - 3)).map((r, i, l) => { const w = mix(0.6, 5, i / Math.max(1, l.length - 1)); return { ...r, rx: r.rx + off(r), rz: r.rz + off(r), arc: [s * 90 - w, s * 90 + w] as [number, number] }; }) }));
}
