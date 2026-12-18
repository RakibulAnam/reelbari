/**
 * Caption layout rules for 9:16 reels (research 09 §4.3, MASTER §2.9).
 *
 * Bangla has tall marks above and below the base line (ি ী ু ূ, reph), so it needs about 10% more size and more
 * line height than Latin to read the same on a phone. Platform buttons cover the right ~12% and the description the
 * bottom ~20% of a Reels or Shorts frame, so captions live in a band between 62% and 80% of the height and stay left
 * of the button rail. Everything here is pure maths: no DOM, safe in node and in the renderer.
 */
import { clusterCount, graphemes, hasBangla, wordsOf } from "./graphemes";

export type CaptionLang = "bn" | "en";

/**
 * Average advance of one grapheme cluster (spaces included) in em, at weight 600, measured by the shaping fixture
 * (scripts/check-text.ts) on running text in all three fonts; the widest font sets the value so a line never
 * overflows. Bangla clusters are wide (a conjunct is one cluster): ≈ 0.68–0.83 em depending on the text.
 */
export const EM_PER_CLUSTER: Record<CaptionLang, number> = { bn: 0.84, en: 0.52 };

export type CaptionSpec = {
  lang: CaptionLang;
  /** Font size in px at the frame's real size. */
  fontSize: number;
  minFontSize: number;
  fontWeight: number;
  lineHeight: number;
  /**
   * Most clusters on one line: the research cap (28 Bangla, 34 Latin) or what fits the safe width at this size,
   * whichever is smaller. The research counted characters, which run ahead of clusters in Bangla (ক্ষ is three
   * characters, one cluster), so at 60 px the width is what binds: about 18 Bangla clusters.
   */
  maxChars: number;
  /** The research cap before the width limit, for reference. */
  ruleChars: number;
  maxLines: number;
  /** Dark outline width for contrast over any set (WCAG 1.4.3 needs > 4.5:1). */
  stroke: number;
  /** The safe box in px: captions are laid out inside it and never leave it. */
  safe: { left: number; right: number; top: number; bottom: number; width: number; height: number; centerX: number };
};

/** The values from the research, at 1080 × 1920. They scale with the frame width. */
export const CAPTION_RULES = {
  bn: { size: 60, minSize: 54, maxSize: 64, lineHeight: 1.5, maxChars: 28, hardMaxChars: 30 },
  en: { size: 54, minSize: 50, maxSize: 58, lineHeight: 1.25, maxChars: 34, hardMaxChars: 36 },
  maxLines: 2,
  weight: 600,
  /** Band of the frame height captions may use (vertical frames). */
  band: { top: 0.62, bottom: 0.8 },
  /** Right-side button rail and a left margin, as parts of the width. */
  rail: { right: 0.12, left: 0.055 },
  /** A pause this long between words starts a new caption page. */
  pageGapSec: 0.6,
} as const;

function num(v: unknown, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : fallback;
}

/** Which rule set applies: any Bangla letter makes the line Bangla (mixed lines use the taller Bangla metrics). */
export function captionLang(text: unknown, hint?: unknown): CaptionLang {
  if (hint === "bn" || hint === "en") return hasBangla(text) ? "bn" : hint;
  return hasBangla(text) ? "bn" : "en";
}

/**
 * The caption spec for a frame. Vertical frames use the 62–80% band; landscape and square frames keep a centred
 * lower-third with the same type rules, since there is no platform rail to dodge.
 */
export function captionSpec(lang: CaptionLang, width: unknown, height: unknown): CaptionSpec {
  const W = num(width, 1080);
  const H = num(height, 1920);
  const r = lang === "bn" ? CAPTION_RULES.bn : CAPTION_RULES.en;
  const scale = Math.min(W, H * (9 / 16)) / 1080;
  const vertical = H > W;
  const left = vertical ? Math.round(W * CAPTION_RULES.rail.left) : Math.round(W * 0.1);
  const right = vertical ? Math.round(W * (1 - CAPTION_RULES.rail.right)) : Math.round(W * 0.9);
  const top = vertical ? Math.round(H * CAPTION_RULES.band.top) : Math.round(H * 0.7);
  const bottom = vertical ? Math.round(H * CAPTION_RULES.band.bottom) : Math.round(H * 0.92);
  const fontSize = Math.round(r.size * scale);
  const fitChars = Math.floor((right - left) / (fontSize * EM_PER_CLUSTER[lang]));
  return {
    lang,
    fontSize,
    minFontSize: Math.round(r.minSize * scale),
    fontWeight: CAPTION_RULES.weight,
    lineHeight: r.lineHeight,
    maxChars: Math.max(8, Math.min(r.maxChars, fitChars)),
    ruleChars: r.maxChars,
    maxLines: CAPTION_RULES.maxLines,
    stroke: Math.max(4, Math.round(7 * scale)),
    safe: { left, right, top, bottom, width: right - left, height: bottom - top, centerX: Math.round((left + right) / 2) },
  };
}

/**
 * Wraps text into lines of at most `maxChars` clusters, breaking only between words. A single word longer than a
 * line (rare; long compounds or URLs) is cut at a cluster boundary, never inside a conjunct.
 */
export function wrapLines(text: unknown, maxChars: unknown): string[] {
  const limit = Math.max(4, Math.floor(num(maxChars, CAPTION_RULES.bn.maxChars)));
  const lines: string[] = [];
  let cur = "";
  for (const w of wordsOf(text)) {
    const pieces: string[] = [];
    const g = graphemes(w);
    for (let i = 0; i < g.length; i += limit) pieces.push(g.slice(i, i + limit).join(""));
    for (const p of pieces) {
      const next = cur ? `${cur} ${p}` : p;
      if (clusterCount(next) <= limit) cur = next;
      else {
        if (cur) lines.push(cur);
        cur = p;
      }
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export type TimedWord = { text: string; start: number; end: number };

export type CaptionPage = {
  /** Index of the first word and one past the last word, in the input list. */
  from: number;
  to: number;
  start: number;
  end: number;
  /** Lines of word indexes, at most `maxLines`. */
  lines: number[][];
};

/** Ends a sentence: Bangla dari (।), double dari, and Latin end marks. A page never runs past one. */
function endsSentence(w: string): boolean {
  return /[।॥.!?]["'”’)]*$/u.test(w);
}

/**
 * Groups timed words into caption pages of at most two lines. A page closes at a sentence end, at a long pause, or
 * when the next word would need a third line. Timing is lenient: bad numbers are repaired to a running clock.
 */
export function pageWords(words: unknown, spec: Pick<CaptionSpec, "maxChars" | "maxLines">): { words: TimedWord[]; pages: CaptionPage[] } {
  const list: TimedWord[] = [];
  let clock = 0;
  if (Array.isArray(words)) {
    for (const raw of words) {
      const o = raw as Partial<TimedWord> | null;
      const text = typeof o?.text === "string" ? o.text.trim() : "";
      if (!text) continue;
      const start = typeof o?.start === "number" && Number.isFinite(o.start) ? Math.max(clock, o.start) : clock;
      const end = typeof o?.end === "number" && Number.isFinite(o.end) && o.end > start ? o.end : start + 0.3;
      list.push({ text, start, end });
      clock = start;
    }
  }
  const limit = Math.max(4, Math.floor(spec.maxChars));
  const maxLines = Math.max(1, Math.floor(spec.maxLines));
  const pages: CaptionPage[] = [];
  let page = null as CaptionPage | null;
  let lineLen = 0;
  const close = () => {
    if (page) pages.push(page);
    page = null;
    lineLen = 0;
  };
  for (let i = 0; i < list.length; i++) {
    const w = list[i];
    const len = Math.min(limit, clusterCount(w.text));
    const prev = i > 0 ? list[i - 1] : null;
    if (page && prev && (endsSentence(prev.text) || w.start - prev.end > CAPTION_RULES.pageGapSec)) close();
    if (!page) {
      page = { from: i, to: i + 1, start: w.start, end: w.end, lines: [[i]] };
      lineLen = len;
      continue;
    }
    const p: CaptionPage = page;
    if (lineLen + 1 + len <= limit) {
      p.lines[p.lines.length - 1].push(i);
      lineLen += 1 + len;
    } else if (p.lines.length < maxLines) {
      p.lines.push([i]);
      lineLen = len;
    } else {
      close();
      page = { from: i, to: i + 1, start: w.start, end: w.end, lines: [[i]] };
      lineLen = len;
      continue;
    }
    p.to = i + 1;
    p.end = w.end;
  }
  close();
  return { words: list, pages };
}

/** The page on screen at time t: the last one that has started (it holds through short gaps). */
export function pageAt(pages: CaptionPage[], t: number): CaptionPage | null {
  let found: CaptionPage | null = null;
  for (const p of pages) if (t >= p.start - 0.05) found = p;
  return found;
}

/**
 * Font size that fits the longest line into the safe width, using the measured advance per cluster (EM_PER_CLUSTER).
 * Never below the minimum size: past that the line is wrapped instead.
 */
export function fitFontSize(lines: string[], spec: CaptionSpec): number {
  const per = EM_PER_CLUSTER[spec.lang];
  const longest = lines.reduce((m, l) => Math.max(m, clusterCount(l)), 0);
  if (longest === 0) return spec.fontSize;
  const fit = Math.floor(spec.safe.width / (longest * per));
  return Math.max(spec.minFontSize, Math.min(spec.fontSize, fit));
}

/** Seconds a viewer needs to read a page: 0.4 s a word (T8), never under 1 s. Used by the legibility checks. */
export function readTimeSec(text: unknown): number {
  return Math.max(1, wordsOf(text).length * 0.4);
}
