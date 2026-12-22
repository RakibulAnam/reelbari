import type { SetPlan } from "./catalog";
import { handOf } from "../looks";
import { SET_HEIGHT, type SetNow } from "./setmotion";
import type { ToneNow } from "./tone";

/**
 * The look of a moment, as numbers the 2D stage draws (no drawing here):
 *  - the time of day as a CONTINUOUS grade (dawn → day → golden hour → dusk → night), so a curve on
 *    `shot.timeOfDay` can carry a shot from afternoon into night and the picture follows it smoothly;
 *  - the tone's look hooks (horror drains the colour, comedy pumps it up);
 *  - the set transform applied to a point, so marks, bubbles and effects stay on whatever rocks with the set.
 * Everything is a pure function of its inputs.
 */

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mixN = (a: number, b: number, t: number) => a + (b - a) * t;
const hexRgb = (c: string) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const mixColor = (a: string, b: string, t: number) => {
  const p = hexRgb(a), q = hexRgb(b);
  return `#${p.map((v, i) => Math.round(mixN(v, q[i], clamp(t))).toString(16).padStart(2, "0")).join("")}`;
};

type Light = SetPlan["light"];
/** one key of the day: which painted sky it is closest to, the colour laid over everything, and how dark it is */
type DayKey = { h: number; light: Light; tint: string; tintOp: number; dark: number };
const DAY: DayKey[] = [
  { h: 0, light: "night", tint: "#3b4a9a", tintOp: 0.32, dark: 1 },
  { h: 4.5, light: "night", tint: "#3b4a9a", tintOp: 0.3, dark: 0.92 },
  { h: 6, light: "evening", tint: "#ff9fae", tintOp: 0.34, dark: 0.32 },
  { h: 7.5, light: "day", tint: "#ffd6a8", tintOp: 0.16, dark: 0.04 },
  { h: 9, light: "day", tint: "#ffffff", tintOp: 0, dark: 0 },
  { h: 16, light: "day", tint: "#ffe6b8", tintOp: 0.06, dark: 0 },
  { h: 18, light: "evening", tint: "#ff9a5c", tintOp: 0.36, dark: 0.12 },
  { h: 19.5, light: "evening", tint: "#8a5ab4", tintOp: 0.36, dark: 0.5 },
  { h: 21, light: "night", tint: "#3b4a9a", tintOp: 0.34, dark: 0.9 },
  { h: 24, light: "night", tint: "#3b4a9a", tintOp: 0.32, dark: 1 },
];

export type DayGrade = {
  /** the hour, folded into 0..24 */
  hour: number;
  /** the two painted skies to draw, and how much of the second shows over the first (0: only the first) */
  shell: [Light, Light, number];
  /** a colour multiplied over the picture, and how strongly */
  tint: string; tintOp: number;
  /** 0 full day .. 1 deep night: drives the stage's night layer (lights cut holes in it) */
  dark: number;
};

/** The grade at an hour (0..24, wraps). Lenient: anything not a number is noon. */
export function dayGrade(hour: unknown): DayGrade {
  const h0 = typeof hour === "number" && Number.isFinite(hour) ? hour : 12;
  const h = ((h0 % 24) + 24) % 24;
  let i = 0;
  while (i < DAY.length - 2 && DAY[i + 1].h <= h) i++;
  const a = DAY[i], b = DAY[i + 1];
  const u = b.h > a.h ? clamp((h - a.h) / (b.h - a.h)) : 0;
  // the tint fades through its own colour: a key with no tint lends the colour of its neighbour
  const ta = a.tintOp ? a.tint : b.tint, tb = b.tintOp ? b.tint : a.tint;
  return { hour: h, shell: a.light === b.light ? [a.light, a.light, 0] : [a.light, b.light, u], tint: mixColor(ta, tb, u), tintOp: mixN(a.tintOp, b.tintOp, u), dark: mixN(a.dark, b.dark, u) };
}

/** does this shot ask for a time of day of its own? (old reels: no; their light comes from the set as before) */
export function timeOfDayOn(shot: { timeOfDay?: unknown; curves?: unknown } | null | undefined): boolean {
  if (!shot) return false;
  if (typeof shot.timeOfDay === "number" || (Array.isArray(shot.timeOfDay) && shot.timeOfDay.length > 0)) return true;
  return Array.isArray(shot.curves) && shot.curves.some((c) => c && typeof c === "object" && (c as { target?: unknown }).target === "shot" && (c as { param?: unknown }).param === "timeOfDay");
}
/** does this shot set its weather's strength? */
export function weatherIntensityOn(shot: { weatherIntensity?: unknown; curves?: unknown } | null | undefined): boolean {
  if (!shot) return false;
  if (typeof shot.weatherIntensity === "number" || (Array.isArray(shot.weatherIntensity) && shot.weatherIntensity.length > 0)) return true;
  return Array.isArray(shot.curves) && shot.curves.some((c) => c && typeof c === "object" && (c as { target?: unknown }).target === "shot" && (c as { param?: unknown }).param === "weatherIntensity");
}

/** which hand draws the picture: the 2D styles each take a grade or a tone in their own way */
export type StyleKey = "flat" | "stick" | "doodle";
export const styleKeyOf = (template: string | undefined): StyleKey => handOf(template);
/** how strongly each style takes a colour grade: paint takes it fully, a page of pen lines only a little */
export const GRADE_K: Record<StyleKey, { tint: number; dark: number }> = { flat: { tint: 1, dark: 1 }, doodle: { tint: 0.7, dark: 0.75 }, stick: { tint: 0.55, dark: 0.85 } };

export type ToneLook = {
  /** a CSS filter for the picture ("" none) */
  filter: string;
  /** a colour multiplied over the picture, and how strongly */
  tint: string; tintOp: number;
  /** darkening at the edges, 0..1 */
  vignette: number;
};
const NO_TONE: ToneLook = { filter: "", tint: "#ffffff", tintOp: 0, vignette: 0 };

/**
 * The tone's look hooks (MASTER §1.7.8): horror drains colour and closes in the edges; comedy turns the colour
 * up; grave is muted; warm is a touch golden. Only for a reel that names its tone: a reel with none was always
 * drawn plain, and stays that way. A stickman page has almost no colour to drain, so horror greys its paper instead.
 */
export function toneLook(tone: ToneNow | undefined, named: boolean, style: StyleKey): ToneLook {
  if (!named || !tone) return NO_TONE;
  const k = style === "flat" ? 1 : style === "doodle" ? 0.8 : 0.6;
  const f = (sat: number, con = 1, bri = 1, sep = 0) => [Math.abs(sat - 1) > 0.005 ? `saturate(${(1 + (sat - 1) * k).toFixed(3)})` : "", Math.abs(con - 1) > 0.005 ? `contrast(${(1 + (con - 1) * k).toFixed(3)})` : "", Math.abs(bri - 1) > 0.005 ? `brightness(${(1 + (bri - 1) * k).toFixed(3)})` : "", sep ? `sepia(${(sep * k).toFixed(3)})` : ""].filter(Boolean).join(" ");
  // a ghost comedy is still a comedy: its colours and faces stay readable
  if (tone.horror && tone.register === "comic") return { filter: f(0.78, 1.05, 1.04), tint: style === "stick" ? "#9aa3b5" : "#4a5a86", tintOp: style === "stick" ? 0.2 : 0.08, vignette: 0.32 };
  if (tone.horror) return { filter: f(0.42, 1.1, 0.9), tint: style === "stick" ? "#9aa3b5" : "#4a5a86", tintOp: style === "stick" ? 0.35 : 0.2, vignette: 0.6 };
  switch (tone.register) {
    case "comic": return { filter: f(1.3, 1.04), tint: "#ffffff", tintOp: 0, vignette: 0 };
    case "warm": return { filter: f(1.08, 1, 1.02, 0.14), tint: "#ffe2b8", tintOp: 0.08, vignette: 0.12 };
    case "tense": return { filter: f(0.8, 1.07, 0.96), tint: "#6a7a9a", tintOp: 0.08, vignette: 0.35 };
    case "heroic": return { filter: f(1.12, 1.08), tint: "#ffd08a", tintOp: 0.07, vignette: 0.2 };
    case "grave": return { filter: f(0.55, 1, 0.94), tint: "#8a8f9e", tintOp: 0.12, vignette: 0.3 };
    default: return NO_TONE;
  }
}

/**
 * A stage point through the set transform (setmotion.ts): the same move the set group's SVG transform makes,
 * so whatever is anchored to a person or a piece on a rocking deck is drawn where they are now.
 */
export function setPoint(set: SetNow | undefined, p: { x: number; y: number }): { x: number; y: number } {
  if (!set || !set.active) return p;
  if (set.frame === "set") return { x: p.x, y: p.y + sinkPx(set) };
  const pitch = clamp(set.pitch, -80, 80), sy = Math.cos((pitch * Math.PI) / 180);
  // the SVG list reads right to left: scale the height about the pivot, then roll about it, then shift
  let x = p.x, y = set.pivot.y + (p.y - set.pivot.y) * sy;
  const r = (set.roll * Math.PI) / 180, dx = x - set.pivot.x, dy = y - set.pivot.y;
  x = set.pivot.x + dx * Math.cos(r) - dy * Math.sin(r);
  y = set.pivot.y + dx * Math.sin(r) + dy * Math.cos(r);
  return { x: x + set.shakeX, y: y - set.heave + sinkPx(set) + set.shakeY };
}
/** how far the set has sunk, in stage px (setmotion.ts measures it against the stage's ground line) */
const sinkPx = (set: SetNow) => set.sink * SET_HEIGHT;
