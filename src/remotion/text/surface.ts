/**
 * The text surface rule (MASTER §3.5 T5, research 09 §4.1): Bangla needs a full OpenType shaper (conjuncts, reph,
 * pre-base vowel signs). Chromium shapes DOM text, SVG <text> and Canvas 2D fillText with HarfBuzz, so those are safe.
 * three.js TextGeometry and opentype.js lay glyphs out one by one with no Indic reordering, so they are never used for
 * Bangla: in 3D, text is a CanvasTexture or a DOM layer over the canvas, never geometry.
 */
import { FONT_STACK } from "../fonts";
import { graphemes, hasBangla, wordsOf } from "./graphemes";

export type TextSurface = "dom" | "svg" | "canvas";

/** Where a piece of text is drawn. Every answer shapes Bangla correctly; there is deliberately no "geometry" option. */
export function textSurfaceFor(where: "overlay" | "stage2d" | "stage3d" | "texture" | string): TextSurface {
  if (where === "stage2d") return "svg";
  if (where === "stage3d" || where === "texture") return "canvas";
  return "dom";
}

/** True when a string may only be drawn by a shaping surface (any Bangla). Latin is safe everywhere. */
export function needsShaping(text: unknown): boolean {
  return hasBangla(text);
}

type Ctx2D = {
  font: string;
  measureText(s: string): { width: number };
  fillText(s: string, x: number, y: number): void;
  strokeText?(s: string, x: number, y: number): void;
  textAlign: string;
  textBaseline: string;
};

/**
 * Wraps text for a canvas texture by measuring real widths, breaking between words and, for a word wider than the
 * box, between grapheme clusters (never inside a conjunct). Returns at most `maxLines` lines; the last one gets an
 * ellipsis when text is cut, so a sign never shows half a letter.
 */
export function wrapForCanvas(ctx: Ctx2D, text: unknown, maxWidth: number, maxLines = 3): string[] {
  const lines: string[] = [];
  let cur = "";
  const fits = (s: string) => ctx.measureText(s).width <= maxWidth;
  for (const word of wordsOf(text)) {
    const next = cur ? `${cur} ${word}` : word;
    if (fits(next)) {
      cur = next;
      continue;
    }
    if (cur) lines.push(cur);
    cur = "";
    if (fits(word)) {
      cur = word;
      continue;
    }
    for (const g of graphemes(word)) {
      if (cur && !fits(cur + g)) {
        lines.push(cur);
        cur = g;
      } else cur += g;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, Math.max(1, maxLines));
  let last = graphemes(kept[kept.length - 1]);
  while (last.length > 1 && !fits(last.join("") + "…")) last = last.slice(0, -1);
  kept[kept.length - 1] = last.join("") + "…";
  return kept;
}

/**
 * Draws centred, wrapped text into a 2D canvas context (for sign and chalkboard textures in 3D). The font must have
 * finished loading first (waitForFonts), or the first frames use a fallback font and then jump.
 */
export function drawCanvasText(
  ctx: Ctx2D,
  text: unknown,
  box: { x: number; y: number; w: number; h: number },
  opts: { size: number; weight?: number; family?: string; lineHeight?: number; maxLines?: number; stroke?: boolean },
): void {
  const size = Math.max(4, opts.size);
  ctx.font = `${opts.weight ?? 600} ${size}px ${opts.family ?? FONT_STACK}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const lines = wrapForCanvas(ctx, text, box.w, opts.maxLines ?? 3);
  const lh = size * (opts.lineHeight ?? (needsShaping(text) ? 1.5 : 1.25));
  const top = box.y + box.h / 2 - ((lines.length - 1) * lh) / 2;
  lines.forEach((l, i) => {
    const y = top + i * lh;
    if (opts.stroke && ctx.strokeText) ctx.strokeText(l, box.x + box.w / 2, y);
    ctx.fillText(l, box.x + box.w / 2, y);
  });
}
