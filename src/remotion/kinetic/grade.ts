/**
 * Era grades (MASTER §1.9.4, A-4): how a picture looks when it is "from" a time. A panel of 1996 looks like a
 * faded photo with grain, a panel of 1965 like a black-and-white print, a panel of 2026 clean, side by side in one
 * shot. The grade is numbers (a CSS filter, a tint, grain, vignette, scan lines, a corner stamp); PanelFrame draws
 * them. A director may name a grade; otherwise the era (and year) picks one.
 *
 * Flash rule (23): the only time-varying part is the grain's texture and a slow, tiny brightness breathing on old
 * film (well under 2 changes a second, a few percent), never a flash.
 */
import type { Words } from "../../lib/formats/types";

export const ERA_GRADES = ["clean", "faded_grain", "sepia", "mono", "vhs", "digicam", "cold_future", "folk_paint", "silent_film"] as const;
export type EraGradeId = (typeof ERA_GRADES)[number];

export type EraGradeLook = {
  id: EraGradeId;
  /** a CSS filter for the panel's picture ("" none) */
  filter: string;
  /** a colour laid over the picture, how strongly, and how it mixes */
  tint: string;
  tintOp: number;
  blend: "multiply" | "soft-light" | "screen" | "color";
  /** film grain 0..1, darkened edges 0..1, video scan lines 0..1 */
  grain: number;
  vignette: number;
  scanlines: number;
  /** slow brightness breathing of old film, 0..0.05 */
  breathe: number;
  /** a corner stamp: a camcorder's PLAY and date, a printed date, or none */
  stamp: "vhs" | "date" | "none";
  /** a border: the white edge of a printed photo, film sprockets, or none */
  border: "photo" | "film" | "none";
  label: Words;
};

const G: Record<EraGradeId, EraGradeLook> = {
  clean: { id: "clean", filter: "", tint: "#ffffff", tintOp: 0, blend: "multiply", grain: 0, vignette: 0.05, scanlines: 0, breathe: 0, stamp: "none", border: "none", label: { bn: "এখন", en: "now" } },
  faded_grain: { id: "faded_grain", filter: "saturate(0.72) contrast(0.9) brightness(1.05) sepia(0.18)", tint: "#f3d9a4", tintOp: 0.22, blend: "multiply", grain: 0.55, vignette: 0.35, scanlines: 0, breathe: 0, stamp: "date", border: "photo", label: { bn: "পুরনো ছবি", en: "faded photo" } },
  sepia: { id: "sepia", filter: "sepia(0.85) saturate(0.8) contrast(1.05)", tint: "#c89a5c", tintOp: 0.18, blend: "multiply", grain: 0.6, vignette: 0.5, scanlines: 0, breathe: 0.02, stamp: "none", border: "photo", label: { bn: "সেপিয়া", en: "sepia" } },
  mono: { id: "mono", filter: "grayscale(1) contrast(1.12) brightness(1.02)", tint: "#d8d4c8", tintOp: 0.12, blend: "multiply", grain: 0.65, vignette: 0.45, scanlines: 0, breathe: 0.015, stamp: "none", border: "photo", label: { bn: "সাদাকালো", en: "black and white" } },
  vhs: { id: "vhs", filter: "saturate(1.35) contrast(0.85) brightness(1.06) sepia(0.12) hue-rotate(-8deg)", tint: "#8a6cff", tintOp: 0.14, blend: "screen", grain: 0.4, vignette: 0.35, scanlines: 0.8, breathe: 0, stamp: "vhs", border: "none", label: { bn: "ভিডিও ক্যাসেট", en: "video tape" } },
  digicam: { id: "digicam", filter: "saturate(1.3) contrast(1.12) brightness(1.06)", tint: "#9fd0ff", tintOp: 0.08, blend: "soft-light", grain: 0.15, vignette: 0.12, scanlines: 0, breathe: 0, stamp: "date", border: "none", label: { bn: "ডিজিটাল ক্যামেরা", en: "early digicam" } },
  cold_future: { id: "cold_future", filter: "saturate(0.7) contrast(1.15) brightness(1.02) hue-rotate(-10deg)", tint: "#5ab4ff", tintOp: 0.16, blend: "multiply", grain: 0, vignette: 0.25, scanlines: 0.15, breathe: 0, stamp: "none", border: "none", label: { bn: "ভবিষ্যৎ", en: "future" } },
  folk_paint: { id: "folk_paint", filter: "saturate(1.1) contrast(0.95) sepia(0.3)", tint: "#e8b86b", tintOp: 0.2, blend: "multiply", grain: 0.3, vignette: 0.4, scanlines: 0, breathe: 0, stamp: "none", border: "none", label: { bn: "পটচিত্র", en: "painted scroll" } },
  silent_film: { id: "silent_film", filter: "grayscale(1) sepia(0.25) contrast(1.35) brightness(0.92)", tint: "#e9e2cf", tintOp: 0.1, blend: "multiply", grain: 0.8, vignette: 0.6, scanlines: 0, breathe: 0.04, stamp: "none", border: "film", label: { bn: "নির্বাক ছবি", en: "silent film" } },
};

/** grade names a director may write for the same looks */
const ALIAS: Record<string, EraGradeId> = {
  faded: "faded_grain", grain: "faded_grain", film: "faded_grain", retro: "faded_grain", old_photo: "faded_grain",
  bw: "mono", black_white: "mono", black_and_white: "mono", grayscale: "mono", greyscale: "mono",
  tape: "vhs", camcorder: "vhs", video: "vhs", digital: "digicam", y2k: "digicam", modern: "clean", now: "clean",
  future: "cold_future", sci_fi: "cold_future", painted: "folk_paint", pot: "folk_paint", patachitra: "folk_paint", silent: "silent_film",
};

/** the default grade of an era (and year): the ladder of MASTER §3.1 and the world packs by their years */
export function eraGradeId(era?: unknown, year?: unknown): EraGradeId {
  const e = typeof era === "string" ? era.trim().toLowerCase() : "";
  const y = typeof year === "number" && Number.isFinite(year) ? year : undefined;
  switch (e) {
    case "now": return "clean";
    case "future": return "cold_future";
    case "y2k": return "digicam";
    case "nostalgia": return y !== undefined && y < 1984 ? "faded_grain" : "vhs";
    case "war71": case "pak": return "mono";
    case "colonial": return y !== undefined && y < 1930 ? "silent_film" : "sepia";
    case "folk_timeless": case "ancient": case "sultanate_mughal": return "folk_paint";
  }
  if (y !== undefined) {
    if (y >= 2010) return "clean";
    if (y >= 2000) return "digicam";
    if (y >= 1984) return "vhs";
    if (y >= 1972) return "faded_grain";
    if (y >= 1940) return "mono";
    if (y >= 1890) return "sepia";
    return "folk_paint";
  }
  return e ? "folk_paint" : "clean";
}

/** The grade look for a panel: a named grade wins, else the era's. Never throws. */
export function gradeFor(era?: unknown, year?: unknown, grade?: unknown): EraGradeLook {
  const g = typeof grade === "string" ? grade.trim().toLowerCase().replace(/[\s-]+/g, "_") : "";
  const id: EraGradeId = (ERA_GRADES as readonly string[]).includes(g) ? (g as EraGradeId) : ALIAS[g] ?? eraGradeId(era, year);
  return G[id];
}

/** the slow brightness breathing of old film at a frame (a filter fragment, "" when none) */
export function breatheAt(look: EraGradeLook, frame: number, fps = 30): string {
  if (!look.breathe) return "";
  const b = 1 + look.breathe * Math.sin((frame / fps) * Math.PI * 2 * 0.7) * 0.5 + look.breathe * Math.sin((frame / fps) * 1.9) * 0.3;
  return `brightness(${b.toFixed(3)})`;
}
