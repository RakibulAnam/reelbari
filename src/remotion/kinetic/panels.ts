/**
 * Panels with their own era (MASTER §1.9.4, A-4): a split screen where each panel is a sub-shot with its own era,
 * year, grade and tone (1996 on the left, 2026 on the right; a bidai remembered beside the bidai now). This file is
 * the geometry: where each panel sits in a 1080×1920 frame, how panels merge into one at `merge.t`, and how a full
 * frame picture is fitted into a panel. Pure; nothing throws.
 *
 * Layouts (contract PANEL_LAYOUTS): split_v (side by side, a vertical divider), split_h (stacked, the native 9:16
 * split), grid3 (three rows), pip (the first panel full frame, the others small and inset). The LAST panel is the
 * one the merge keeps ("now"): it grows to fill the frame while the others dissolve, slide away or are wiped over.
 */
import type { Panels } from "../stage/types";
import { gradeFor, type EraGradeLook } from "./grade";
import type { Box } from "./place";

export const FRAME_W = 1080;
export const FRAME_H = 1920;
/** the share of the shot a merge takes */
export const MERGE_SPAN = 0.14;
const GAP = 10;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (v: number) => { const x = clamp01(v); return x * x * (3 - 2 * x); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpBox = (a: Box, b: Box, t: number): Box => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t) });

/** the boxes of a layout for n panels (2 or 3) */
export function panelBoxes(layout: unknown, n: number, W = FRAME_W, H = FRAME_H): Box[] {
  const k = Math.max(2, Math.min(3, Math.round(n) || 2));
  switch (layout) {
    case "split_v": return Array.from({ length: k }, (_, i) => { const w = (W - GAP * (k - 1)) / k; return { x: i * (w + GAP), y: 0, w, h: H }; });
    case "pip": {
      // the first panel fills the frame; the others are insets down the right side, above the caption zone
      const iw = W * 0.36, ih = iw * 1.25;
      return [{ x: 0, y: 0, w: W, h: H }, ...Array.from({ length: k - 1 }, (_, i) => ({ x: W - iw - 40, y: 220 + i * (ih + 30), w: iw, h: ih }))];
    }
    case "grid3": case "split_h": default:
      return Array.from({ length: k }, (_, i) => { const h = (H - GAP * (k - 1)) / k; return { x: 0, y: i * (h + GAP), w: W, h }; });
  }
}

export type PanelNow = {
  i: number;
  /** where the panel is drawn now */
  box: Box;
  opacity: number;
  /** drawn above the others */
  z: number;
  /** the panel the merge keeps */
  keeper: boolean;
  look: EraGradeLook;
  era?: string;
  year?: number;
};

export type PanelsNow = { items: PanelNow[]; merge: number; dividers: { x1: number; y1: number; x2: number; y2: number; opacity: number }[] };

/** Panels at shot share t (0..1). A lenient reader: fewer than two items gives none. */
export function panelsAt(panels: Panels | undefined | null, t: number, W = FRAME_W, H = FRAME_H): PanelsNow {
  const items = Array.isArray(panels?.items) ? panels!.items.slice(0, 3) : [];
  if (items.length < 2) return { items: [], merge: 0, dividers: [] };
  const layout = panels!.layout;
  const boxes = panelBoxes(layout, items.length, W, H);
  const full: Box = { x: 0, y: 0, w: W, h: H };
  const m = panels!.merge;
  const mk = m ? ease((clamp01(t) - m.t) / MERGE_SPAN) : 0;
  const last = items.length - 1;
  const style = m?.style ?? "dissolve";
  const out: PanelNow[] = items.map((it, i) => {
    const keeper = i === last;
    let box = boxes[i], opacity = 1;
    if (mk > 0) {
      if (keeper) box = lerpBox(boxes[i], full, mk);
      else if (style === "dissolve") opacity = 1 - mk;
      else if (style === "slide") {
        // the others slide out the way they face: up/left for the first, down/right for the rest
        const dir = i === 0 ? -1 : 1;
        box = layout === "split_v" ? { ...box, x: box.x + dir * W * mk } : { ...box, y: box.y + dir * H * mk };
      }
      // wipe: the others stay put; the keeper grows over them
    }
    return { i, box, opacity, z: keeper && mk > 0 ? 10 : layout === "pip" && i > 0 ? 5 + i : i, keeper, look: gradeFor(it.era, it.year, it.grade), ...(it.era ? { era: it.era } : {}), ...(it.year !== undefined ? { year: it.year } : {}) };
  });
  const dOp = 1 - mk;
  const dividers = layout === "pip" ? [] : boxes.slice(1).map((b) => (layout === "split_v" ? { x1: b.x - GAP / 2, y1: 0, x2: b.x - GAP / 2, y2: H, opacity: dOp } : { x1: 0, y1: b.y - GAP / 2, x2: W, y2: b.y - GAP / 2, opacity: dOp }));
  return { items: out, merge: mk, dividers };
}

/**
 * How a full-frame picture (W×H) is drawn into a panel box: scaled to cover it, cropped about a focus point (0..1 of
 * the picture; the default keeps the lower middle, where people stand on the 2D stage).
 */
export function coverFit(box: Box, focus: { x?: number; y?: number } = {}, W = FRAME_W, H = FRAME_H): { scale: number; x: number; y: number } {
  const s = Math.max(box.w / W, box.h / H);
  const fx = clamp01(focus.x ?? 0.5), fy = clamp01(focus.y ?? 0.62);
  // the focus point lands on the box's centre, but the picture never leaves an edge uncovered
  const x = Math.min(0, Math.max(box.w - W * s, box.w / 2 - fx * W * s));
  const y = Math.min(0, Math.max(box.h - H * s, box.h / 2 - fy * H * s));
  return { scale: s, x, y };
}
