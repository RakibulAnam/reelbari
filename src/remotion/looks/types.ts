import type React from "react";
import type { TemplateId } from "../schema";

/**
 * One art style as the shared tables read it. Every style has ONE file of its own here (looks/<id>.ts) and one for the
 * words its writers and directors are given (src/lib/looks/<id>.ts); the shared code (edit marks, overlays, screens,
 * title cards, the catalogue, the forms) looks a style up and never lists styles itself. How a style draws people, sets
 * and speech is code: 2D in stage/styles/<id>.tsx, 3D in stage3d/clay/ and stage3d/retro/.
 *
 * Pure data, no imports that run: schema.ts reads it.
 */
export type HandKey = "flat" | "doodle";
/** what kind of video this is (production.format) */
export type FormatId = "story" | "explainer" | "data" | "ranking" | "comparison" | "timeline" | "map" | "process" | "fact" | "myth";
/** the marks an edit draws on a picture: a replay badge, a rewind, what hides a seam (edit/pen.ts) */
export type EditMarks = { ink: string; paper: string; accent: string; stroke: number; radius: number; wobble: number; shade: string };
/** an explainer visual's card (visual/VisualLayer.tsx) */
export type VisualCard = { ink: string; paper: string; line: number; text?: string };
/** words on screen as a title card (stage/vfx.tsx) */
export type TitleLook = { fill: string; stroke?: string; box?: React.CSSProperties; shadow?: string; rotate: number; under?: string };
/** what an overlay (label, chart, map) changes from the flat look (overlay/look.ts) */
export type OverlayColours = Partial<{
  ink: string; paper: string; card: string; cardInk: string; accent: string; accent2: string; up: string; down: string; muted: string;
  land: string; water: string; line: number; doodle: boolean; titleFont: "anek" | "baloo";
}>;
/** a phone, laptop or TV close-up (screen/screenArt.tsx) */
export type ScreenInk = { style: "toon" | "flat" | "ink"; ink: string; line: number; paper: string; light: string; dark: string };
/** hands seen through somebody's eyes (fp/pen.tsx); `own`: the style's `paint.tree` redraws the whole first-person picture (fp/FPLayer.tsx) */
export type FpInk = Partial<{ ink: string; ow: number; paper: string; ground: string; wall: string; own: boolean }>;

export type StyleLook = {
  id: TemplateId;
  /** plays on a 3D stage (three.js, loaded only when a reel needs it) */
  threeD: boolean;
  /** which of the shared kit's two hands draws what the style does not draw itself: places, crowds, hands, vehicles, emotes */
  hand: HandKey;
  /** 2D: props and creatures go through this style's own `paint` (stage/styles/<id>.tsx) instead of the flat painted look */
  ownPaint: boolean;
  /** its sample reel: the style whose story it borrows (itself for one written in samples.ts), or `sample` below */
  sampleOf: TemplateId;
  /** a sample timeline of its own (raw SceneTimeline JSON; `template` is filled in) */
  sample?: Record<string, unknown>;
  /** its name and what people read about it when they choose */
  info: { name: string; nameBn: string; description: string; bestFor: string };
  shelf: { color: string; tags: string[] };
  /** the kinds of video it shows well, 1 = first choice (schema.ts makes FORMAT_STYLES from these) */
  suits: Partial<Record<FormatId, number>>;
  /** ready ideas for somebody who has none */
  starters: { bn: string; en: string }[];
  edit: EditMarks;
  visual: VisualCard;
  title: TitleLook;
  overlay: OverlayColours;
  screen: ScreenInk;
  comicPage: string;
  fp?: FpInk;
};

/** what a picture can be drawn in: an art style, or the neutral pen (plain.ts), which nobody chooses */
export type DrawStyle = TemplateId | "plain";
/** what the drawing code reads of either */
export type DrawLook = Omit<StyleLook, "id" | "info" | "shelf" | "suits" | "starters" | "sampleOf" | "sample"> & { id: DrawStyle };
