/**
 * Where every grapheme cluster of a line sits (MASTER §2.9, A5): the layout behind the SVG write-on, the text
 * effects and letters-as-particles.
 *
 * Positions come from Canvas 2D measureText on growing prefixes. Chromium shapes canvas text with HarfBuzz (the text
 * surface rule, surface.ts), so the x of cluster i is the shaped width of clusters 0..i-1, kerning and conjunct forms
 * included. Measuring a prefix never cuts a cluster, so a conjunct, reph or pre-base vowel sign always lands inside
 * one box. With no canvas (node, a check script) the widths are estimated, which is enough for layout tests.
 *
 * The SVG components draw either the whole line as one <text> (resting text: glyph-for-glyph what plain text looks
 * like) or each cluster as its own <text> centred in its box (moving letters). A Bangla cluster is a shaping unit, so
 * drawing it alone gives the same glyphs as drawing it inside the line.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useDelayRender } from "remotion";
import { FONTS, fontStack, waitForFonts, type FontKey } from "../fonts";
import { graphemes, hasBangla, wordsOf } from "./graphemes";

export type TextStyleSpec = {
  /** font key from fonts.ts; unknown keys fall back to the caption font */
  font?: FontKey | string;
  size?: number;
  weight?: number;
  /** extra space between lines, as a multiple of size (default 1.45: Bangla needs room for reph and vowel signs) */
  lineHeight?: number;
  /** "start" (left), "middle" or "end" inside the box */
  align?: "start" | "middle" | "end";
};

export type ClusterBox = {
  /** the cluster itself, never part of one */
  g: string;
  /** index in the whole text's cluster list */
  i: number;
  /** left edge and advance in the layout's coordinates (the box origin is 0,0) */
  x: number;
  w: number;
  /** baseline */
  y: number;
  line: number;
  /** a space: drawn as nothing, never animated */
  space: boolean;
  /** the word (run of non-space clusters) this cluster belongs to, -1 for spaces */
  word: number;
};

export type TextLine = { text: string; x: number; y: number; w: number; from: number; to: number };

export type TextLayout = {
  clusters: ClusterBox[];
  lines: TextLine[];
  size: number;
  weight: number;
  family: string;
  /** the CSS font shorthand the layout was measured with */
  css: string;
  /** true when real shaped widths were measured (false: estimated) */
  measured: boolean;
  width: number;
  height: number;
};

/** Estimated advance of one cluster in em when nothing can measure (a Bangla cluster is wider than a Latin letter). */
const EST_EM = { bn: 0.66, en: 0.52, space: 0.28 } as const;

type Measure = (s: string) => number;

let canvasCtx: CanvasRenderingContext2D | null | undefined;
function ctx2d(): CanvasRenderingContext2D | null {
  if (canvasCtx !== undefined) return canvasCtx;
  try {
    canvasCtx = typeof document !== "undefined" ? document.createElement("canvas").getContext("2d") : null;
  } catch {
    canvasCtx = null;
  }
  return canvasCtx;
}

function estimator(size: number): Measure {
  return (s) => graphemes(s).reduce((w, g) => w + size * (g.trim() === "" ? EST_EM.space : hasBangla(g) ? EST_EM.bn : EST_EM.en), 0);
}

/** A width function for a CSS font: shaped canvas widths when a canvas exists, else the estimate. Cached per font. */
const widthCache = new Map<string, number>();
function measurer(css: string, size: number): { measure: Measure; measured: boolean } {
  const c = ctx2d();
  if (!c) return { measure: estimator(size), measured: false };
  const est = estimator(size);
  return {
    measured: true,
    measure: (s) => {
      const key = `${css}|${s}`;
      const known = widthCache.get(key);
      if (known !== undefined) return known;
      let w: number;
      try {
        c.font = css;
        w = c.measureText(s).width;
      } catch {
        w = est(s);
      }
      if (!Number.isFinite(w)) w = est(s);
      if (widthCache.size > 4000) widthCache.clear();
      widthCache.set(key, w);
      return w;
    },
  };
}

const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);

export function fontKeyOf(font: unknown): FontKey {
  return typeof font === "string" && font in FONTS ? (font as FontKey) : "hind";
}

/** The CSS font shorthand for a style (canvas and SVG agree on it). */
export function cssFont(style: TextStyleSpec | undefined): { css: string; family: string; size: number; weight: number } {
  const size = num(style?.size, 6, 400, 56);
  const weight = num(style?.weight, 100, 900, 600);
  const family = fontStack(fontKeyOf(style?.font));
  return { css: `${weight} ${size}px ${family}`, family, size, weight };
}

/**
 * Lays text out in a box `maxWidth` wide: lines break between words (Bangla has no hyphenation); a single word wider
 * than the box breaks between clusters, never inside one. Never throws; empty text gives an empty layout.
 */
export function layoutText(text: unknown, style?: TextStyleSpec, maxWidth?: number, measureOverride?: Measure): TextLayout {
  const { css, family, size, weight } = cssFont(style);
  const m = measureOverride ? { measure: measureOverride, measured: false } : measurer(css, size);
  const lh = size * num(style?.lineHeight, 0.8, 3, 1.45);
  const box = typeof maxWidth === "number" && Number.isFinite(maxWidth) && maxWidth > size ? maxWidth : Infinity;
  const src = typeof text === "string" ? text.replace(/\s+/gu, " ").trim() : "";

  // 1. words into lines (each line a string), the long-word case split by clusters
  const lineTexts: string[] = [];
  let cur = "";
  for (const word of wordsOf(src)) {
    const next = cur ? `${cur} ${word}` : word;
    if (m.measure(next) <= box) {
      cur = next;
      continue;
    }
    if (cur) lineTexts.push(cur);
    cur = "";
    if (m.measure(word) <= box) {
      cur = word;
      continue;
    }
    let piece = "";
    for (const g of graphemes(word)) {
      if (piece && m.measure(piece + g) > box) {
        lineTexts.push(piece);
        piece = "";
      }
      piece += g;
    }
    cur = piece;
  }
  if (cur) lineTexts.push(cur);

  // 2. clusters with shaped x positions from prefix widths
  const clusters: ClusterBox[] = [];
  const lines: TextLine[] = [];
  let word = -1;
  let widest = 0;
  lineTexts.forEach((lt, li) => {
    const gs = graphemes(lt);
    const w = m.measure(lt);
    widest = Math.max(widest, w);
    const y = size * 1.0 + li * lh;
    const from = clusters.length;
    let prefix = "";
    let prevX = 0;
    let inWord = false;
    gs.forEach((g) => {
      prefix += g;
      const right = m.measure(prefix);
      const space = g.trim() === "";
      if (!space && !inWord) word++;
      inWord = !space;
      clusters.push({ g, i: clusters.length, x: prevX, w: Math.max(0, right - prevX), y, line: li, space, word: space ? -1 : word });
      prevX = right;
    });
    inWord = false;
    lines.push({ text: lt, x: 0, y, w, from, to: clusters.length });
  });

  // 3. alignment inside the box (an unbounded box aligns to the widest line)
  const width = box === Infinity ? widest : box;
  const align = style?.align ?? "start";
  for (const ln of lines) {
    const shift = align === "middle" ? (width - ln.w) / 2 : align === "end" ? width - ln.w : 0;
    ln.x = shift;
    for (let k = ln.from; k < ln.to; k++) clusters[k].x += shift;
  }
  const height = lines.length ? lines[lines.length - 1].y + size * 0.45 : 0;
  return { clusters, lines, size, weight, family, css, measured: m.measured, width, height };
}

/**
 * layoutText inside a Remotion component: waits (delayRender) until the font is loaded, so the first frame is laid
 * out with the real font's widths, then measures once. Re-measures when text, style or width change.
 */
export function useTextLayout(text: unknown, style?: TextStyleSpec, maxWidth?: number): TextLayout {
  const key = fontKeyOf(style?.font);
  const { css } = cssFont(style);
  const sample = typeof text === "string" && text ? text : "অ";
  const initiallyReady = () => {
    if (typeof document === "undefined") return true;
    try {
      return document.fonts.check(css, sample);
    } catch {
      return true;
    }
  };
  const [ready, setReady] = useState(initiallyReady);
  const { delayRender, continueRender } = useDelayRender();
  const handle = useRef<number | null>(null);
  if (!ready && handle.current === null && typeof document !== "undefined") handle.current = delayRender(`text layout: ${key}`);

  useEffect(() => {
    let live = true;
    if (!ready) {
      waitForFonts([key])
        .catch(() => undefined)
        .then(() => {
          if (live) setReady(true);
        });
    }
    return () => {
      live = false;
    };
  }, [ready, key]);

  useEffect(() => {
    if (ready && handle.current !== null) {
      continueRender(handle.current);
      handle.current = null;
    }
  }, [ready, continueRender]);
  // a component unmounted while its font was loading must not hold the render forever
  useEffect(
    () => () => {
      if (handle.current !== null) {
        continueRender(handle.current);
        handle.current = null;
      }
    },
    [continueRender],
  );

  return useMemo(
    () => layoutText(text, style, maxWidth),
    // style is compared by its parts so an inline object does not re-measure every frame
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [text, style?.font, style?.size, style?.weight, style?.lineHeight, style?.align, maxWidth, ready],
  );
}

/** Index of the cluster nearest a share of the text (0..1), skipping spaces; -1 when there is none. */
export function clusterAtShare(layout: TextLayout, share: number): number {
  const ink = layout.clusters.filter((c) => !c.space);
  if (!ink.length) return -1;
  const k = Math.min(ink.length - 1, Math.max(0, Math.floor(num(share, 0, 1, 0) * ink.length)));
  return ink[k].i;
}
