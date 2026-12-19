import type { Mark } from "../../stage/design";
import { shade } from "./colour";
import type { Gender, HairStyle, Headwear } from "./types";

/**
 * Hair (03 §2.2) and headwear (03 §2.3) as marks on the head, in the same head units as face.ts. Hair and
 * headwear are the strongest silhouette lever after height (03 §7.2), so each style here has its own outline:
 * two styles that would read the same in black fill were merged.
 */
const M = (shape: Mark["shape"], at: [number, number], size: [number, number], color: string, extra: Partial<Mark> = {}): Mark => ({ shape, at, size, color, ...extra });
const CAP = (c: string, h = 1.3): Mark => M("blob", [-0.1, -0.5], [2.02, h], c);

/** what a hair style is for: who may draw it, and the outline class the distinctness rule compares */
export const HAIR_INFO: Record<HairStyle, { who: Gender | "any"; kid?: boolean; elder?: boolean; outline: string; old: "short" | "long" | "bun" | "bob" | "bald" | "grey" }> = {
  crew: { who: "male", outline: "short", old: "short" },
  side_part: { who: "male", outline: "parted", old: "short" },
  spiky: { who: "male", outline: "spiky", old: "short" },
  slick_back: { who: "male", outline: "slick", old: "short" },
  curly: { who: "any", outline: "curly", old: "short" },
  bald: { who: "male", outline: "bald", old: "bald" },
  receding: { who: "male", outline: "receding", old: "short" },
  wavy_long: { who: "male", outline: "longish", old: "long" },
  fade: { who: "male", outline: "short", old: "short" },
  puffed_70s: { who: "male", outline: "puffed", old: "short" },
  mullet_80s: { who: "male", outline: "mullet", old: "long" },
  gel_spiky: { who: "male", outline: "spiky", old: "short" },
  long_braid: { who: "female", outline: "braid", old: "long" },
  bun: { who: "female", outline: "bun", old: "bun" },
  loose_long: { who: "female", outline: "long", old: "long" },
  ponytail: { who: "female", outline: "ponytail", old: "long" },
  two_plaits: { who: "female", kid: true, outline: "plaits", old: "long" },
  bob: { who: "female", outline: "bob", old: "bob" },
  curly_loose: { who: "female", outline: "curly_long", old: "long" },
  bowl: { who: "any", kid: true, outline: "bowl", old: "short" },
  pigtails: { who: "female", kid: true, outline: "pigtails", old: "long" },
  messy: { who: "any", kid: true, outline: "messy", old: "short" },
  white_thin: { who: "any", elder: true, outline: "thin", old: "grey" },
  bald_sides: { who: "male", elder: true, outline: "bald", old: "bald" },
  grey_bun: { who: "female", elder: true, outline: "bun", old: "bun" },
  wild: { who: "any", outline: "wild", old: "short" },
  topknot: { who: "any", outline: "topknot", old: "bun" },
};

/** The marks for a hair style in a colour (`ribbon` colours a schoolgirl's ribbons). */
export function hairMarks(style: HairStyle, c: string, ribbon = "#c9302c"): Mark[] {
  const lighter = shade(c, 0.25);
  switch (style) {
    case "crew": return [M("blob", [-0.08, -0.56], [1.96, 1.04], c)];
    case "side_part": return [M("blob", [-0.2, -0.58], [1.9, 1.1], c), M("tri", [0.6, -0.52], [0.8, 0.55], c, { turn: 24 })];
    case "spiky": return [M("blob", [-0.05, -0.64], [1.9, 0.8], c), M("tri", [-0.55, -0.98], [0.6, 0.7], c), M("tri", [0, -1.1], [0.6, 0.75], c), M("tri", [0.52, -0.96], [0.6, 0.7], c)];
    case "gel_spiky": return [M("blob", [-0.05, -0.62], [1.92, 0.82], c), M("tri", [-0.4, -1.08], [0.42, 0.85], c, { turn: -14 }), M("tri", [0.1, -1.2], [0.42, 0.9], c), M("tri", [0.55, -1.08], [0.42, 0.8], c, { turn: 16 })];
    case "slick_back": return [M("blob", [-0.22, -0.6], [1.86, 1.0], c), M("blob", [-0.78, -0.16], [0.62, 0.86], c, { behind: true }), M("line", [0.05, -0.82], [0.8, 0.06], lighter, { turn: -8 })];
    case "curly": return [M("blob", [-0.55, -0.6], [1.15, 1.15], c), M("blob", [0.05, -0.85], [1.25, 1.1], c), M("blob", [0.62, -0.56], [1.0, 1.0], c)];
    case "bald": return [];
    case "receding": return [M("blob", [-0.66, -0.02], [0.8, 1.3], c, { behind: true }), M("line", [-0.2, -0.86], [0.9, 0.1], c)];
    case "wavy_long": return [M("blob", [-0.62, 0.35], [1.1, 1.5], c, { behind: true }), CAP(c, 1.25)];
    case "fade": return [M("blob", [-0.06, -0.74], [1.8, 0.76], c), M("blob", [-0.62, -0.3], [0.42, 0.5], c, { behind: true })];
    case "puffed_70s": return [M("blob", [-0.1, -0.72], [2.14, 1.22], c), M("rect", [-0.26, 0.22], [0.22, 0.56], c)];
    case "mullet_80s": return [CAP(c), M("blob", [-0.82, 0.52], [0.8, 1.4], c, { behind: true })];
    case "long_braid": return [CAP(c), M("blob", [-0.86, 0.95], [0.42, 1.9], c, { behind: true }), M("line", [-0.86, 1.86], [0.3, 0.1], ribbon)];
    case "bun": return [M("blob", [-0.95, -0.6], [0.72, 0.72], c, { behind: true }), M("blob", [-0.1, -0.5], [2, 1.25], c)];
    case "loose_long": return [M("blob", [-0.78, 0.45], [0.95, 2.0], c, { behind: true }), CAP(c)];
    case "ponytail": return [M("blob", [-1.05, 0.05], [0.5, 1.3], c, { behind: true, turn: 14 }), CAP(c)];
    case "two_plaits": return [M("blob", [0.85, 0.95], [0.34, 1.4], c, { behind: true }), M("blob", [-0.1, -0.5], [2.1, 1.4], c), M("blob", [-0.72, 1.0], [0.36, 1.5], c), M("blob", [-0.72, 0.36], [0.5, 0.3], ribbon), M("blob", [0.88, 0.36], [0.4, 0.26], ribbon, { behind: true })];
    case "bob": return [M("blob", [-0.3, 0.1], [2.0, 1.9], c, { behind: true }), CAP(c)];
    case "curly_loose": return [M("blob", [-0.6, 0.35], [1.7, 1.6], c, { behind: true }), M("blob", [-0.5, -0.6], [1.2, 1.15], c), M("blob", [0.1, -0.84], [1.25, 1.05], c)];
    case "bowl": return [M("blob", [-0.06, -0.48], [2.14, 1.3], c), M("rect", [0.38, -0.5], [1.2, 0.36], c)];
    case "pigtails": return [CAP(c), M("blob", [-1.0, 0.25], [0.46, 0.95], c, { behind: true, turn: 18 }), M("blob", [0.95, 0.25], [0.42, 0.9], c, { behind: true, turn: -18 }), M("blob", [-0.9, -0.15], [0.3, 0.22], ribbon)];
    case "messy": return [M("blob", [-0.08, -0.56], [1.98, 1.08], c), M("blob", [-0.62, -0.98], [0.46, 0.34], c, { turn: -30 }), M("blob", [0.05, -1.1], [0.42, 0.3], c, { turn: 12 }), M("blob", [0.6, -0.92], [0.4, 0.28], c, { turn: 40 })];
    case "white_thin": return [M("blob", [-0.62, -0.05], [0.86, 1.25], c, { behind: true }), M("line", [-0.1, -0.88], [0.9, 0.06], c, { turn: -6 }), M("line", [0.05, -0.8], [0.7, 0.05], c, { turn: 10 })];
    case "bald_sides": return [M("blob", [-0.72, 0.02], [0.72, 1.16], c, { behind: true })];
    case "grey_bun": return [M("blob", [-0.98, -0.45], [0.7, 0.66], c, { behind: true }), M("blob", [-0.12, -0.52], [1.98, 1.2], c), M("line", [0.2, -0.95], [0.5, 0.05], shade(c, -0.2), { turn: 30 })];
    case "wild": return [M("blob", [-0.3, -0.7], [2.4, 1.5], c), M("tri", [-1.1, -0.6], [0.6, 0.7], c, { turn: -70 }), M("tri", [0.9, -0.9], [0.6, 0.7], c, { turn: 60 }), M("tri", [-0.2, -1.4], [0.6, 0.6], c)];
    case "topknot": return [M("blob", [-0.08, -0.58], [1.96, 1.0], c), M("blob", [-0.15, -1.22], [0.55, 0.5], c)];
    default: return [CAP(c)];
  }
}

/** what a headwear is: religious (only when the script says), what it hides, its outline class */
export const HEADWEAR_INFO: Record<Headwear, { religious?: boolean; hides: "none" | "top" | "all"; outline: string }> = {
  none: { hides: "none", outline: "" },
  tupi: { religious: true, hides: "top", outline: "tupi" },
  jinnah_cap: { hides: "top", outline: "tall_cap" },
  cap: { hides: "top", outline: "cap" },
  school_cap: { hides: "top", outline: "cap" },
  police_cap: { hides: "top", outline: "peaked_cap" },
  beret: { hides: "top", outline: "beret" },
  helmet: { hides: "top", outline: "helmet" },
  hard_hat: { hides: "top", outline: "hard_hat" },
  bike_helmet: { hides: "top", outline: "helmet" },
  hijab: { religious: true, hides: "all", outline: "hijab" },
  burqa_hood: { religious: true, hides: "all", outline: "hijab" },
  orna_head: { hides: "top", outline: "veil" },
  anchal_head: { hides: "top", outline: "veil" },
  gamcha_head: { hides: "none", outline: "band" },
  mathal: { hides: "top", outline: "wide_hat" },
  cone_hat: { hides: "top", outline: "wide_hat" },
  turban: { hides: "top", outline: "turban" },
  crown: { hides: "none", outline: "crown" },
  tiara: { hides: "none", outline: "tiara" },
  beanie: { hides: "top", outline: "beanie" },
  wizard_hat: { hides: "top", outline: "tall_hat" },
  cowboy_hat: { hides: "top", outline: "brim_hat" },
  top_hat: { hides: "top", outline: "tall_hat" },
  fedora: { hides: "top", outline: "brim_hat" },
  pith_helmet: { hides: "top", outline: "brim_hat" },
  bandana: { hides: "top", outline: "bandana" },
  nurse_cap: { hides: "none", outline: "small_cap" },
  mob_cap: { hides: "top", outline: "beanie" },
  headwrap: { hides: "top", outline: "wrap" },
  ghutra: { hides: "all", outline: "hijab" },
  space_helmet: { hides: "none", outline: "bubble" },
  knight_helm: { hides: "all", outline: "helm" },
  flower_crown: { hides: "none", outline: "flowers" },
  head_basket: { hides: "none", outline: "basket" },
};

/** The marks for a headwear in its colours (biggest first, so a cap of marks never loses its main shape). */
export function headwearMarks(id: Headwear, c: string, c2 = "#f7f5ef"): Mark[] {
  const dark = shade(c, -0.3);
  switch (id) {
    case "tupi": return [M("rect", [-0.05, -0.93], [1.55, 0.5], c), M("line", [-0.05, -0.8], [1.3, 0.04], shade(c, -0.12))];
    case "jinnah_cap": return [M("rect", [-0.05, -0.98], [1.5, 0.58], c), M("line", [-0.05, -1.12], [1.3, 0.05], dark)];
    case "cap": return [M("blob", [0, -0.72], [2.0, 0.95], c), M("rect", [0.98, -0.42], [0.95, 0.17], c)];
    case "school_cap": return [M("blob", [0, -0.74], [1.9, 0.86], c), M("rect", [0.92, -0.44], [0.75, 0.15], c), M("blob", [0, -1.12], [0.18, 0.14], c2)];
    case "police_cap": return [M("rect", [-0.02, -0.98], [2.0, 0.58], c), M("rect", [0.0, -0.7], [1.92, 0.16], dark), M("rect", [0.78, -0.6], [0.86, 0.13], "#1d1b22", { turn: 8 })];
    case "beret": return [M("blob", [-0.15, -0.86], [2.02, 0.68], c, { turn: -8 }), M("blob", [0.62, -0.92], [0.18, 0.16], dark)];
    case "helmet": return [M("blob", [0, -0.62], [2.26, 1.28], c), M("line", [0.06, -0.06], [2.24, 0.12], dark)];
    case "hard_hat": return [M("blob", [0, -0.76], [2.06, 1.0], c), M("rect", [0.1, -0.3], [2.42, 0.16], c), M("line", [0, -1.1], [0.9, 0.08], shade(c, 0.3))];
    case "bike_helmet": return [M("blob", [-0.05, -0.62], [2.3, 1.36], c), M("line", [0.6, -0.42], [0.9, 0.1], c2)];
    case "hijab": return [M("blob", [0, 0], [2.3, 2.36], c, { behind: true }), M("blob", [-0.1, -0.62], [2.1, 0.95], c), M("blob", [0, 1.05], [1.5, 0.95], c, { behind: true })];
    case "burqa_hood": return [M("blob", [0, 0.05], [2.36, 2.46], c, { behind: true }), M("blob", [-0.1, -0.64], [2.14, 0.98], c), M("blob", [0, 1.2], [1.9, 1.2], c, { behind: true })];
    case "orna_head": return [M("blob", [-0.38, 0.25], [2.0, 2.36], c, { behind: true }), M("blob", [-0.32, -0.76], [1.78, 0.78], c)];
    case "anchal_head": return [M("blob", [-0.38, 0.3], [2.02, 2.4], c, { behind: true }), M("blob", [-0.32, -0.78], [1.8, 0.78], c), M("line", [0.42, -0.84], [0.66, 0.09], c2, { turn: 38 })];
    case "gamcha_head": return [M("rect", [0, -0.6], [2.08, 0.34], c, { turn: -6 }), M("tri", [-1.02, -0.52], [0.46, 0.42], c, { turn: -90 }), M("line", [0, -0.6], [1.9, 0.06], c2, { turn: -6 })];
    case "mathal": return [M("tri", [0, -1.15], [2.7, 0.92], c), M("line", [0, -0.72], [2.6, 0.06], dark)];
    case "cone_hat": return [M("tri", [0, -1.1], [2.3, 0.82], c), M("line", [0, -0.72], [2.2, 0.05], dark)];
    case "turban": return [M("blob", [-0.05, -0.85], [2.2, 1.06], c), M("line", [-0.1, -0.86], [1.9, 0.06], dark, { turn: -14 }), M("blob", [0.52, -1.06], [0.28, 0.28], c2)];
    case "crown": return [M("rect", [0, -1.06], [1.5, 0.4], c), M("tri", [-0.5, -1.38], [0.36, 0.46], c), M("tri", [0, -1.44], [0.38, 0.5], c), M("tri", [0.5, -1.38], [0.36, 0.46], c), M("blob", [0, -1.06], [0.18, 0.18], c2)];
    case "tiara": return [M("tri", [0.1, -1.02], [0.9, 0.42], c), M("blob", [0.1, -1.0], [0.16, 0.16], c2)];
    case "beanie": return [M("blob", [-0.05, -0.7], [2.1, 1.02], c), M("rect", [0, -0.36], [2.04, 0.2], shade(c, -0.15)), M("blob", [-0.1, -1.24], [0.3, 0.3], c2)];
    case "wizard_hat": return [M("tri", [0, -1.62], [1.6, 1.6], c, { turn: -8 }), M("rect", [0, -0.86], [2.4, 0.2], c), M("blob", [0.1, -1.4], [0.2, 0.2], c2)];
    case "cowboy_hat": return [M("rect", [0, -1.04], [1.36, 0.56], c), M("blob", [0, -0.8], [2.8, 0.36], c), M("line", [0, -0.88], [1.34, 0.08], dark)];
    case "top_hat": return [M("rect", [0, -1.28], [1.3, 1.02], c), M("rect", [0, -0.78], [2.1, 0.14], c), M("line", [0, -0.92], [1.28, 0.1], c2)];
    case "fedora": return [M("blob", [0, -0.98], [1.62, 0.62], c), M("blob", [0.06, -0.76], [2.5, 0.3], c), M("line", [0, -0.84], [1.56, 0.08], dark)];
    case "pith_helmet": return [M("blob", [0, -0.86], [2.0, 1.0], c), M("blob", [0, -0.56], [2.6, 0.34], c)];
    case "bandana": return [M("blob", [-0.05, -0.66], [2.1, 0.96], c), M("tri", [-1.02, -0.45], [0.5, 0.42], c, { turn: -90 }), M("blob", [0.3, -0.85], [0.14, 0.14], c2)];
    case "nurse_cap": return [M("rect", [0.05, -1.0], [1.0, 0.34], c), M("line", [0.05, -1.0], [0.3, 0.07], c2)];
    case "mob_cap": return [M("blob", [-0.1, -0.62], [2.06, 1.04], c)];
    case "headwrap": return [M("blob", [-0.1, -0.86], [2.22, 1.2], c), M("line", [-0.1, -0.86], [2.0, 0.07], c2, { turn: -10 })];
    case "ghutra": return [M("blob", [-0.1, 0.1], [2.34, 2.5], c, { behind: true }), M("blob", [-0.1, -0.64], [2.14, 0.96], c), M("rect", [-0.05, -0.92], [2.0, 0.17], "#1d1b22")];
    case "space_helmet": return [M("ring", [0.12, 0.0], [2.7, 2.7], "#c9d6e3")];
    case "knight_helm": return [M("blob", [0, -0.48], [2.24, 1.66], c), M("line", [0.05, -0.92], [0.1, 0.5], dark, { turn: 90 })];
    case "flower_crown": return [M("blob", [-0.5, -0.9], [0.3, 0.3], c), M("blob", [-0.05, -1.08], [0.32, 0.32], c2), M("blob", [0.45, -0.96], [0.3, 0.3], c)];
    case "head_basket": return [M("blob", [0, -1.22], [1.9, 0.58], c), M("line", [0, -1.12], [1.8, 0.06], dark)];
    default: return [];
  }
}
