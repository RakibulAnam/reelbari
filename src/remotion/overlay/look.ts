import { FONT_STACK, fontStack } from "../fonts";
import { toBanglaDigits } from "../text/graphemes";

/**
 * How overlays look in each art style (MASTER §1.6 style rule: one source, every style). Overlays are graphics laid
 * over (or into) the picture, so they do not go through a style's pen; instead each style gets a palette and a line:
 * Flat Cartoon paints solid cards, Notebook Doodle draws in ballpoint on paper with no fills, Stickman keeps to greys
 * with one accent, Toon World uses the flat look with a deeper card.
 *
 * The overlay palette never encodes good and bad by red versus green alone (rule 25): up candles are hollow, down
 * candles are filled; a health bar changes length as well as colour.
 */
export type OverlayLook = {
  style: string;
  ink: string;
  paper: string;
  /** a card behind labels, charts and HUDs */
  card: string;
  cardInk: string;
  accent: string;
  accent2: string;
  /** price up and down (paired with hollow and filled shapes) */
  up: string;
  down: string;
  muted: string;
  /** land and water on maps */
  land: string;
  water: string;
  line: number;
  /** ballpoint: outlines and hatching only, a slight wobble */
  doodle: boolean;
  font: string;
  title: string;
  lang: "bn" | "en";
};

const BASE: Omit<OverlayLook, "style" | "lang"> = {
  ink: "#1d1b26", paper: "#fbf7ef", card: "#fffdf8", cardInk: "#1d1b26", accent: "#ff7a1a", accent2: "#2f7de1",
  up: "#16a37a", down: "#e0483e", muted: "#9b97a6", land: "#f3e3bf", water: "#bfe3f2", line: 5, doodle: false,
  font: FONT_STACK, title: fontStack("anek"),
};

/** the overlay look of an art style; unknown styles get the flat look */
export function overlayLook(style: unknown, lang: unknown = "bn"): OverlayLook {
  const s = typeof style === "string" ? style : "flatCartoon";
  const l: "bn" | "en" = lang === "en" ? "en" : "bn";
  if (s === "notebookDoodle") return { ...BASE, style: s, lang: l, ink: "#23408e", card: "#fdfcf6", cardInk: "#23408e", accent: "#d2433a", accent2: "#23408e", up: "#23408e", down: "#d2433a", land: "#fdfcf6", water: "#e6eefb", line: 4, doodle: true, title: fontStack("baloo") };
  if (s === "stickman") return { ...BASE, style: s, lang: l, ink: "#141414", card: "#ffffff", cardInk: "#141414", accent: "#e8432e", accent2: "#5a5a5a", up: "#3a3a3a", down: "#e8432e", muted: "#a8a8a8", land: "#ececec", water: "#d6d6d6", line: 5 };
  if (s === "toonWorld" || s === "toon3d") return { ...BASE, style: s, lang: l, card: "#fff6e6", land: "#f1d9a6", water: "#9fd3ea" };
  return { ...BASE, style: s, lang: l };
}

/** a number as the reel's language writes it (Bangla digits in Bangla reels), with grouping */
export function fmtNum(v: number, lang: "bn" | "en", decimals = 0): string {
  const x = Number.isFinite(v) ? v : 0;
  const d = Math.max(0, Math.min(3, Math.round(decimals)));
  let s: string;
  // the subcontinent's grouping (1,00,000) for Bangla, the western one for English
  try { s = new Intl.NumberFormat(lang === "bn" ? "en-IN" : "en-US", { maximumFractionDigits: d, minimumFractionDigits: d }).format(x); }
  catch { s = x.toFixed(d); }
  return lang === "bn" ? toBanglaDigits(s) : s;
}
/** digits in a free string (a clock "06:30") in the reel's language */
export const digits = (s: string, lang: "bn" | "en") => (lang === "bn" ? toBanglaDigits(s) : s);

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, Number.isFinite(v) ? v : a));
/** 0..1 progress of something that starts at `a` and ends at `b` (shot time or seconds) */
export const span = (t: number, a: number, b: number) => (b <= a ? (t >= a ? 1 : 0) : clamp((t - a) / (b - a)));
export const easeOut = (u: number) => 1 - Math.pow(1 - clamp(u), 3);
export const easeInOut = (u: number) => { const x = clamp(u); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
/** an entrance with a small overshoot (explainer practice: nothing arrives linearly) */
export const backOut = (u: number) => { const c = 1.6, x = clamp(u) - 1; return 1 + (c + 1) * x * x * x + c * x * x; };
export const r1 = (v: number) => (Number.isFinite(v) ? Math.round(v * 10) / 10 : 0);
