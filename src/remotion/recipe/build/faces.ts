import { clamp, drawOf, mix, smooth } from "../math";
import type { Recipe } from "../schema";
import type { BodyStyle, BuildSpec, Who } from "./types";
import type { Sculpt } from "./sculpt";

/**
 * WHO A FACE BELONGS TO. Seven tables of a skull (toddler, child, teen, woman, man, old woman, old man) and a dozen small
 * numbers of one's own on top of them, drawn from the person's seed: no two people share a face, and nobody's is a joke.
 * Lengths are shares of HALF the head's height, y from -1 (the chin) to 1 (the crown). body.ts makes the head from
 * `skull`, the nose from `noseOf`; face.ts reads the same numbers for lids, lashes and the lines of age. Pure numbers.
 */
export type Look = {
  age: Who["age"]; sex: "m" | "f";
  /** how much of a real skull the style draws: 1 as in life, 0 a ball */
  real: number;
  jaw: number; chin: number; cheek: number; ridge: number;
  /** the nose: how far it stands out, how wide, the bridge's height (1 straight, more a bump, less a dip), the tip turned up */
  nose: number; wing: number; bridge: number; tip: number;
  lips: number;
  /** the eyes: degrees the outer corner stands higher, how open, how heavy the lid's fold; the brows' weight */
  tilt: number; open: number; fold: number; brow: number;
  ear: number;
  /** the hairline: up or down, how far back at the temples, and which of the ways this one's hair can be worn */
  line: number; temple: number; way: number;
};
/** BuildSpec as `bodyFor` makes it: the person's own face travels with the body's lengths */
export type Faced = BuildSpec & { look?: Look; sculpt?: Sculpt };
/** the measures of somebody made in clay (sculpt.ts); nobody else has them */
export const sculptIn = (b: BuildSpec | undefined): Sculpt | undefined => (b as Faced | undefined)?.sculpt;
export const lookIn = (b: BuildSpec | undefined): Look | undefined => (b as Faced | undefined)?.look;

const REALNESS: Record<BodyStyle, number> = { lightShadow: 1, retro3d: 0.9, halftoneComic: 1, clay: 0.55, nakshiKantha: 0.45, rubberHose: 0.3, notebookDoodle: 0.3 };
const near = (v: number) => Math.round(v * 1000) / 1000;
/** a person's own numbers. What the designer said about the head, the nose and the eyes is kept; the rest is their seed's */
export function lookOf(style: BodyStyle, r: Recipe, w: Who): Look {
  const dr = drawOf(`${r.seed}|${r.says}|face`), f = w.sex === "f", small = w.age === "toddler" || w.age === "child", old = w.age === "old", nk = r.face.nose.kind;
  // most people lie near the middle of each band, a few at its ends
  const own = (id: string, lo: number, hi: number) => { const a = dr(id), b = dr(`${id}2`); return mix(lo, hi, (a + b) / 2 + (a - 0.5) * 0.35); };
  const k = small ? 0.5 : 1, about = (v: number) => 1 + (v - 1) * k;
  const said = nk === "long" ? [1.1, 0.9, 1.1] : nk === "hook" ? [1.08, 0.95, 1.4] : nk === "wide" ? [0.92, 1.3, 0.8] : nk === "button" ? [0.78, 0.95, 0.75] : [1, 1, 1];
  return {
    age: w.age, sex: w.sex, real: REALNESS[style],
    jaw: near(about(own("jaw", 0.75, 1.25)) + (r.head.jaw - 0.5) * 0.5 + (f || small ? 0 : w.strength * 0.15)), chin: near(about(own("chin", 0.75, 1.25)) + (r.head.chin - 0.3) * 0.4), cheek: near(own("cheek", 0.93, 1.09) + clamp(w.mass, -0.6, 1) * 0.06), ridge: near(own("ridge", 0.4, 1.5) * (f ? 0.45 : small ? 0.1 : 1)),
    nose: near(about(own("nose", 0.78, 1.25)) * said[0] * (old ? 1.12 : 1)), wing: near(about(own("wing", 0.8, 1.28)) * said[1] * (old ? 1.08 : 1)), bridge: near(own("bridge", 0.7, 1.25) * said[2]), tip: near(own("tip", -0.5, 0.8) + (small ? 0.6 : f ? 0.2 : old ? -0.4 : 0)),
    lips: near(own("lips", 0.75, 1.3) * (old ? 0.6 : f ? 1.08 : 1)),
    tilt: near(own("tilt", -5, 7) + (old ? -4 : 0)), open: near(own("open", 0.85, 1.15) * (small ? 1.15 : old ? 0.82 : 1)), fold: near(own("fold", 0, 1) * (old ? 0.5 : 1) + (old ? 0.5 : 0)), brow: near(own("brow", 0.7, 1.4) * (small ? 0.55 : f ? 0.72 : 1)),
    ear: near(own("ear", 0.88, 1.12) * (old ? 1.2 : small ? 1.05 : 1)),
    line: near(own("line", -0.05, 0.05)), temple: near(own("temple", 0, 1) * (f || small ? 0.35 : old ? 1.2 : 0.8)), way: near(dr("way")),
  };
}

type Row = readonly [y: number, wide: number, front: number, back: number];
/** a grown-up's skull: half width, then how far it reaches forward and back of its middle, against the widest */
const SKULL: readonly Row[] = [
  [1, 0.04, 0.03, 0.05], [0.955, 0.42, 0.36, 0.44], [0.87, 0.65, 0.6, 0.68], [0.73, 0.835, 0.775, 0.85], [0.55, 0.945, 0.885, 0.97], [0.36, 0.99, 0.935, 1.03], [0.17, 1, 0.965, 1.05], [0.03, 0.985, 0.905, 1.03],
  [-0.14, 0.965, 0.915, 0.97], [-0.29, 0.93, 0.93, 0.88], [-0.43, 0.885, 0.965, 0.77], [-0.525, 0.85, 0.94, 0.71], [-0.61, 0.81, 0.955, 0.665], [-0.72, 0.725, 0.885, 0.6], [-0.85, 0.6, 0.91, 0.44], [-0.945, 0.43, 0.8, 0.2], [-1, 0.14, 0.52, -0.14],
];
export const SKULL_AT: readonly number[] = SKULL.map((q) => q[0]);
const bell = (y: number, at: number, wide: number) => Math.exp(-(((y - at) / wide) ** 2));
const through = (y: number, k: 1 | 2 | 3) => { let i = 0; while (i < SKULL.length - 2 && y < SKULL[i + 1][0]) i++; const a = SKULL[i], b = SKULL[i + 1]; return mix(a[k], b[k], clamp((a[0] - y) / (a[0] - b[0]))); };
/** the head at height `y`: half width, front and back, each against the head's own half width and half depth */
export function skull(L: Look, y: number): { w: number; f: number; b: number } {
  const small = L.age === "toddler" ? 1 : L.age === "child" ? 0.8 : L.age === "teen" ? 0.25 : 0, old = L.age === "old" ? 1 : 0, f = L.sex === "f" ? 1 - small : 0, m = L.sex === "m" ? 1 - small : 0;
  let w = through(y, 1), z = through(y, 2), b = through(y, 3); const low = smooth(0.1, -0.5, y), top = smooth(1, 0.8, y);
  // the jaw: wide and square on some, narrow on others; a child's is short and small under round cheeks
  w += (L.jaw - 1) * 0.17 * bell(y, -0.62, 0.26) + m * 0.035 * bell(y, -0.66, 0.2) - f * 0.075 * bell(y, -0.64, 0.24) + (L.chin - 1) * 0.12 * bell(y, -0.92, 0.12);
  w += (L.cheek - 1) * 0.8 * bell(y, -0.2, 0.22) + small * (0.075 * bell(y, -0.38, 0.2) - 0.08 * bell(y, -0.7, 0.17) + 0.05 * bell(y, -0.93, 0.08)) - old * (0.045 * bell(y, -0.42, 0.13) - 0.03 * bell(y, -0.72, 0.13) + 0.02 * bell(y, 0.3, 0.2));
  // the profile: brow, the dent at the eyes, two lips, the dent under them, the chin
  z += L.ridge * 0.022 * bell(y, 0.17, 0.09) - 0.015 * bell(y, 0.02, 0.08) + small * (0.05 * bell(y, 0.42, 0.25) + 0.03 * bell(y, 0.02, 0.1) - 0.03 * bell(y, -0.86, 0.12)) + f * 0.02 * bell(y, 0.45, 0.2);
  z += (L.lips - 1) * 0.05 * (bell(y, -0.43, 0.055) + bell(y, -0.61, 0.055)) + (L.chin - 1) * 0.09 * bell(y, -0.87, 0.12) - old * 0.035 * bell(y, -0.52, 0.12) + small * 0.02 * bell(y, -0.5, 0.12);
  b += small * 0.05 * bell(y, 0.25, 0.3) * top + m * 0.02 * low;
  return { w: Math.max(0.03, w), f: z, b };
}

/** the nose in half heads: where its root, tip and foot are, how far it stands out, how wide its wings are */
export function noseOf(L: Look, tipY: number) {
  const small = L.age === "toddler" ? 0.42 : L.age === "child" ? 0.55 : L.age === "teen" ? 0.88 : 1, out = Math.min(0.215, 0.2 * L.nose) * small * (L.sex === "f" ? 0.92 : 1);
  return { root: mix(0.06, -0.02, 1 - small), tip: tipY + 0.035 * L.tip * (small < 0.6 ? 1.6 : 1), foot: tipY - 0.075, out, wing: 0.145 * L.wing * (small < 0.6 ? 0.82 : 1) * (L.sex === "f" ? 0.92 : 1), hump: (L.bridge - 1) * 0.07 * small, thick: 0.05 * mix(0.9, 1, small) };
}
