import { hash32, rand } from "../stage/seed";
import { mix, shade } from "../place/light";

/**
 * Seeded variation inside a family (05 §10e): every choice a builder makes (a palette, a proportion, a handle
 * style, a pattern) is a named draw from the reel's seed and the prop's id, so the same reel always draws the same
 * cup and the next reel draws a different one. Draws are stateless and named, never order-dependent: adding a new
 * choice to a builder does not reshuffle the old ones.
 *
 * Every choice is also written down (`params`), which is the prop's signature for the freshness engine.
 */
export class Vary {
  readonly params: Record<string, number | string> = {};
  constructor(readonly seed: number, readonly salt: string, readonly tint?: string, readonly p: Record<string, number | string | boolean> = {}) {}
  private r(key: string) { return rand(this.seed, `${this.salt}.${key}`); }
  /** a number in lo..hi (a fixed parameter `p[key]` wins) */
  n(key: string, lo: number, hi: number): number {
    const fixed = this.p[key];
    const v = typeof fixed === "number" ? fixed : lo + (hi - lo) * this.r(key);
    this.params[key] = Math.round(v * 100) / 100;
    return v;
  }
  /** a whole number in lo..hi inclusive */
  i(key: string, lo: number, hi: number): number {
    const fixed = this.p[key];
    const v = typeof fixed === "number" ? Math.round(fixed) : Math.min(hi, lo + Math.floor(this.r(key) * (hi - lo + 1)));
    this.params[key] = v;
    return v;
  }
  /** one of a list (a fixed string parameter wins when it is in the list) */
  pick<T extends string | number>(key: string, list: readonly T[]): T {
    const fixed = this.p[key];
    if (fixed !== undefined && (list as readonly unknown[]).includes(fixed)) { this.params[key] = fixed as T; return fixed as T; }
    const v = list[Math.min(list.length - 1, Math.floor(this.r(key) * list.length))];
    this.params[key] = v;
    return v;
  }
  /** true with probability p (a fixed boolean wins) */
  yes(key: string, p: number): boolean {
    const fixed = this.p[key];
    const v = typeof fixed === "boolean" ? fixed : this.r(key) < p;
    this.params[key] = v ? 1 : 0;
    return v;
  }
  /** the prop's main colour: the asked-for tint, else one of the palette, nudged a little lighter or darker */
  main(key: string, list: readonly string[]): string {
    if (this.tint) { this.params[key] = this.tint; return this.tint; }
    const c = this.pick(key, list);
    const k = (this.r(`${key}~`) - 0.5) * 0.16;
    const out = k >= 0 ? mix(c, "#ffffff", k) : mix(c, "#000000", -k);
    this.params[key] = out;
    return out;
  }
  /** a palette colour without the tint (a second colour, a trim) */
  col(key: string, list: readonly string[]): string { return this.pick(key, list); }
  /** a sub-variation (a part repeated: the third book on a stack) */
  sub(key: string): Vary { return new Vary(hash32(`${this.seed}:${key}`), this.salt, undefined, {}); }
}

/** Palettes by material, Bangla daily life first (05 §10e: 3–5 per prop). */
export const PAL = {
  plastic: ["#d8383a", "#2f6fb8", "#3aa060", "#f2c230", "#f08a2a", "#e05a9a", "#7a5ac8"],
  steel: ["#c9ccd4", "#b8bcc6", "#d4d7de", "#aab0ba"],
  alu: ["#c8c8c0", "#d8d4c8", "#b8b8b0"],
  brass: ["#d4a63a", "#c8962a", "#e0b450"],
  copper: ["#c0703a", "#b0602a"],
  clay: ["#b5552e", "#c0683a", "#a84a2a", "#c87a4a"],
  wood: ["#9a6a35", "#8a5a2b", "#a87a45", "#7a4a25", "#b08050"],
  darkwood: ["#5a3a22", "#4a2e1c", "#6a4428"],
  bamboo: ["#d8b878", "#c8a860", "#e0c488"],
  cane: ["#c89a52", "#b88a42", "#d4aa62"],
  cloth: ["#c8323a", "#2f6fb8", "#3aa060", "#e8a020", "#8a3aa0", "#e05a7a", "#1a8a8a", "#f0d040"],
  cotton: ["#f4efe2", "#e8e0cc", "#dfe8f0"],
  paint: ["#2f8a5a", "#3a6ab0", "#c83a3a", "#e8b040", "#5a5a8a", "#2a9ab0"],
  tin: ["#4f6a8a", "#8a3a3a", "#3a7a5a", "#6a5a8a", "#a8742a"],
  steelBox: ["#8a98a4", "#6a8a7a", "#a8a49a", "#7a8aa0", "#b06a5a"],
  paper: ["#fbf6e6", "#f4f0e2", "#fffdf4"],
  cover: ["#c84a3a", "#3a6ab0", "#e8b040", "#3a9a6a", "#8a4aa0", "#2a2e3a"],
  device: ["#20222e", "#2c2f3a", "#e8e8ec", "#3a4a6a", "#8a2a3a"],
  vehicle: ["#2f8a5a", "#c83a3a", "#3a6ab0", "#e8b040", "#e8e4dc", "#5a5a6a"],
  fruitRed: ["#d83a2a", "#e04a3a", "#c82a2a"],
  flower: ["#e8343a", "#f2c230", "#f08a2a", "#e05a9a", "#ffffff"],
  leaf: ["#3a9a4a", "#4aa85a", "#2f8a3a", "#5ab04a"],
  rice: ["#fbf8ee", "#f4efe0"],
  curry: ["#d8901a", "#c8701a", "#e0a020"],
  sweet: ["#fbf3e2", "#f0d8b0", "#c86a3a", "#8a4a2a"],
  metalDark: ["#3a3d48", "#2b2d3a", "#4a4e5a"],
  toy: ["#e8343a", "#2f6fb8", "#f2c230", "#3aa060", "#f08a2a", "#9a4ac8"],
} as const;

/** a colour's shadow side and highlight, for a two-tone flat look */
export const dark = (c: string, k = 0.2) => shade(c, -k);
export const light = (c: string, k = 0.25) => shade(c, k);
export { mix };
