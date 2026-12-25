import type { Recipe } from "../recipe";

/**
 * WHAT A PLAYER WEARS WHILE THE GAME IS ON: gloves on the fists, a helmet and pads before the wicket, shoes in a hall, the shirt of the own side.
 * They are clothes of the drawn body, like a coat laid round somebody (figure/where.ts), so every style draws them; before and after the game the
 * same person is dressed as designed. A kit is one word, "boxing:#c8382c": the row, and a colour where the row has one.
 */
type Garment = Recipe["garments"][number];
const G = (what: string, slot: Garment["slot"], color: string, more: Partial<Garment> = {}): Garment => ({ what, slot, shape: "fitted", color, pattern: "none", length: 0.5, flare: 0.15, parts: [], ...more } as Garment);
const SHOES = (c = "#f4f1ea") => G("sports shoes", "feet", c, { length: 0 });
const ROWS: Record<string, (c: string) => Garment[]> = {
  /* (a vest and wide shorts: nobody boxes in the shirt they came in) */ boxing: (c) => [G("boxing vest tank top", "top", c), G("boxing shorts", "bottom", "#f1ede4", { length: 0.34, flare: 0.3 }), G("boxing gloves", "hands", c), G("boxing boots", "feet", "#26262c", { length: 0.35 })],
  batter: (c) => [G("batting gloves", "hands", "#f3efe4"), G("white batting pad boots", "feet", "#f3efe4", { length: 0.86 }), G("cricket helmet", "head", c, { shape: "shell" })],
  gloves: (c) => [G("goalkeeper gloves", "hands", c), SHOES()],
  shoes: () => [SHOES()],
  swimmer: (c) => [G("swimming cap", "head", c, { shape: "shell" }), G("swimsuit tank top", "top", c), G("swim shorts", "bottom", "#23314f", { length: 0.25 })],
};
/** the kit's word: a row, its colour, and the shirt of the side when it has to change */
export const kitWord = (row: string, color = "", shirt = ""): string => ["kit", row, color, shirt].join(":");
const made = new WeakMap<Recipe, Map<string, Recipe>>();
export function kitted(r: Recipe, word: string | undefined): Recipe {
  if (!word?.startsWith("kit:")) return r; let m = made.get(r); if (!m) made.set(r, (m = new Map())); const had = m.get(word); if (had) return had;
  const [, row, color, shirt] = word.split(":"), add = (ROWS[row] ?? (() => []))(color || "#c8382c"), /* (shoes only for bare feet, whoever has their own keeps them) */ mine = add.filter((g) => g.what !== "sports shoes" || !r.garments.some((q) => q.slot === "feet"));
  const slots = new Set(mine.map((g) => g.slot)), out = { ...r, garments: [...r.garments.filter((g) => !slots.has(g.slot) && !(row === "swimmer" && g.slot === "feet")).map((g) => (shirt && g.slot === "top" ? { ...g, color: shirt } : g)), ...mine] }; m.set(word, out); return out;
}
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const apart = (a: string, b: string): number => { const p = rgb(a), q = rgb(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
/** a shirt nobody takes for the other side's */
export const against = (a: string): string => ["#d8402f", "#2f6fd0", "#f0b429"].sort((x, y) => apart(y, a) - apart(x, a))[0];
