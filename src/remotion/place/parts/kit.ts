import type React from "react";
import { rand } from "../../stage/seed";
import type { PlaceLight } from "../light";
import type { BasePalette, Culture, LayerName, PartUse, PlaceMods } from "../types";

/**
 * What an art part is (02 §7.2, classes A–L) and what it is handed when it draws.
 *
 * A part is a function from a few numbers to SVG: it draws itself with its base centre at (0, 0), y up being
 * negative, at the size it has on the stage at scale 1. It never picks a raw colour for anything the light
 * should touch: it asks `c.c(colour)`, which applies the hour, the weather and the depth haze of its layer.
 * Things that shine ask `c.glow`. It draws in plain flat shapes with an even outline; the 2D art styles redraw
 * those shapes in their own pen (restyle.tsx), so one part serves every 2D style.
 */
export type Ctx = {
  layer: LayerName;
  /** a colour as seen in this layer under this light */
  c: (hex: string) => string;
  /** a light that shines (a lit window, a lamp): bright whatever the hour */
  glow: (hex: string) => string;
  L: PlaceLight;
  pal: BasePalette;
  mods: PlaceMods;
  frame: number;
  /** the outline: colour and width for this layer (0 = none, as for far silhouettes) */
  ink: string;
  lw: number;
  uid: string;
};
export const PART_CLASSES = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"] as const;
export type PartClass = (typeof PART_CLASSES)[number];
/** 02 §7.2: what each class is */
export const CLASS_NAMES: Record<PartClass, string> = {
  A: "sky and atmosphere", B: "far strips", C: "mid buildings", D: "grounds and floors", E: "room shells", F: "openings",
  G: "vegetation", H: "furniture", I: "set dressing", J: "light sources", K: "foreground framers", L: "crowd strips",
};
export type PartDef = {
  id: string;
  cls: PartClass;
  /** the layer it normally stands in */
  layer: LayerName;
  name: { en: string; bn?: string };
  tags: string[];
  /** the years it belongs to; out of them the part is swapped for `swap` or left out */
  years?: { from?: number; to?: number };
  swap?: string;
  /** only drawn for these cultures (Bangla-only dressing) */
  culture?: Culture[];
  /** drawn across `u.w` from x = -w/2 .. w/2 instead of scaled */
  strip?: boolean;
  /** rough size at scale 1 (w, h), for spacing */
  size: [number, number];
  draw: (u: PartUse, c: Ctx) => React.ReactNode;
  /** one line for the catalogue: its name, as the lists leave it out (the prose beside each part is a comment: a phone need not download it) */
  says: string;
};
/** a part as it is written down */
export type PartArt = Omit<PartDef, "says">;

/** a seeded number 0..1 for draw `i` of this use: the same every frame, different per use */
export const rv = (u: PartUse, i: number | string) => rand(Math.floor(u.v * 4294967295), i);
/** a seeded whole number in a..b */
export const ri = (u: PartUse, i: number | string, a: number, b: number) => a + Math.floor(rv(u, i) * (b - a + 1));
/** one of a list, by seed */
export const pickOf = <T,>(u: PartUse, i: number | string, list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(rv(u, i) * list.length))];
/** the outline props for this layer */
export const ol = (c: Ctx, k = 1) => (c.lw > 0 ? { stroke: c.ink, strokeWidth: c.lw * k, strokeLinejoin: "round" as const, strokeLinecap: "round" as const } : {});
/** a number printed short, for SVG paths */
export const f1 = (n: number) => (Math.round(n * 10) / 10).toString();
/** a path through points */
export const poly = (pts: [number, number][], close = true) => pts.map((p, i) => `${i ? "L" : "M"}${f1(p[0])} ${f1(p[1])}`).join(" ") + (close ? " Z" : "");
/** the option `k` of a use, as a string or number */
export const opt = (u: PartUse, k: string): string | number | boolean | undefined => u.o?.[k];
export const optS = (u: PartUse, k: string, d: string) => { const v = u.o?.[k]; return typeof v === "string" && v ? v : d; };
export const optN = (u: PartUse, k: string, d: number) => { const v = u.o?.[k]; return typeof v === "number" && Number.isFinite(v) ? v : d; };
/** gentle sway for leaves and cloth: stronger in wind */
export const sway = (c: Ctx, u: PartUse, amp = 1, speed = 1) => Math.sin(c.frame / (30 / speed) + u.v * 40) * amp * (1 + c.L.wx.wind * 3);
/** a written word on a part: Bangla for a Bangla place, a plain English word otherwise (never a brand) */
export const words = (c: Ctx, bn: string, en: string) => (c.mods.culture === "global" ? en : bn);
