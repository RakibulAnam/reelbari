/**
 * Kinetic type timing (MASTER §1.9.5, A-5): which word (or letter) is on screen when, keyed to the speech.
 *
 * Words come with their spoken times (the voice's word timings, V3) or, with none, are spread over the line by their
 * length. They are grouped into PAGES: the words that share the screen at one time (a phrase, a lyric line). A page
 * never crosses a line break or a sentence end, so a poem's lines and a song's lines stay lines.
 *
 * Rule 25: every word stays on screen for its read time. A page leaves only after its last word has been readable for
 * long enough; if the speech runs faster than that, the next page waits (at most LAG_MAX seconds), so the type may
 * trail the voice a little but never flashes a word too fast to read.
 *
 * Bangla (T5, T7): a word is split only into grapheme clusters (text/graphemes.ts), never inside a conjunct, a reph
 * or a vowel sign. A `grapheme_cluster` unit animates letter by letter, each letter a whole cluster.
 *
 * Pure and lenient: any input gives a timing, possibly empty; nothing throws.
 */
import { graphemes } from "../text/graphemes";

export type WordTime = { text: string; start: number; end: number };

export type KUnit = {
  /** index in the timing's unit list */
  i: number;
  /** the word this unit belongs to (a word unit is its own word) */
  word: number;
  /** the visible text: a whole word, or one grapheme cluster of it */
  text: string;
  /** the word's clusters (for type-on and letter particles) */
  clusters: string[];
  /** spoken start and end, seconds */
  t0: number;
  t1: number;
  /** a stressed word: drawn bigger and in the accent colour when the track's emphasis is "stress" */
  stress: boolean;
  page: number;
  /** the source line (a lyric or a poem's line) */
  line: number;
};

export type KPage = {
  i: number;
  /** unit index range [from, to) */
  from: number;
  to: number;
  /** word index range [wFrom, wTo) */
  wFrom: number;
  wTo: number;
  line: number;
  /** first word appears; exit starts; fully gone */
  t0: number;
  t1: number;
  tEnd: number;
};

export type KWord = { i: number; text: string; clusters: string[]; t0: number; t1: number; stress: boolean; page: number; line: number };
export type KTiming = { unit: "word" | "grapheme_cluster"; words: KWord[]; units: KUnit[]; pages: KPage[] };

/** a word needs this long on screen to be read: a base plus a little per letter (Bangla clusters read slower) */
export const READ = { base: 0.3, perCluster: 0.035 } as const;
/** entrance and exit lengths, seconds */
export const ENTER_SEC = 0.28;
export const EXIT_SEC = 0.35;
/** the most the type may trail the voice to keep a word readable */
export const LAG_MAX = 0.5;

export const readTime = (word: string): number => READ.base + READ.perCluster * graphemes(word).length;

const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
/** sentence ends: Bangla dari, full stop, question and exclamation marks */
const SENTENCE_END = /[।.!?…]$/u;

/** strips stress markers (*word*, **word**) and reports whether the word was marked */
function unmark(w: string): { text: string; marked: boolean } {
  const m = /^\*{1,2}(.+?)\*{1,2}([,.!?।…;:]*)$/u.exec(w);
  return m ? { text: m[1] + m[2], marked: true } : { text: w, marked: false };
}

/** splits text into lines (a newline, or " / " as a lyric writes it), then words */
export function linesOf(text: unknown): string[][] {
  if (typeof text !== "string") return [];
  return text
    .slice(0, 2000)
    .split(/\n|\s\/\s/u)
    .map((l) => l.split(/\s+/u).filter(Boolean))
    .filter((l) => l.length > 0);
}

/**
 * Words with times. With `words` (the voice's timings) they are used as given, matched to the text in order; any
 * word without a time, or no timings at all, is spread over [start, end] by its letter count (and a short breath at
 * a comma or sentence end).
 */
export function wordTimes(text: unknown, words?: unknown, opts: { start?: number; end?: number } = {}): { text: string; start: number; end: number; line: number; marked: boolean }[] {
  const lines = linesOf(text);
  const flat = lines.flatMap((l, li) => l.map((w) => ({ ...unmark(w), line: li })));
  const given = (Array.isArray(words) ? words : [])
    .filter((x): x is WordTime => !!x && typeof x === "object" && typeof (x as WordTime).start === "number" && Number.isFinite((x as WordTime).start))
    .map((x) => ({ start: Math.max(0, x.start), end: Math.max(x.start, fin(x.end, x.start + 0.3)) }));
  if (given.length >= flat.length && flat.length) {
    return flat.map((w, k) => ({ ...w, start: given[k].start, end: given[k].end }));
  }
  const start = Math.max(0, fin(opts.start, 0));
  const end = Math.max(start + 0.3 * Math.max(1, flat.length), fin(opts.end, start + 0.42 * Math.max(1, flat.length)));
  const weight = (w: string, last: boolean) => graphemes(w).length + 1 + (SENTENCE_END.test(w) || last ? 2 : /[,;:]$/u.test(w) ? 1 : 0);
  const ws = flat.map((w, k) => weight(w.text, k + 1 < flat.length && flat[k + 1].line !== w.line));
  const sum = ws.reduce((a, b) => a + b, 0) || 1;
  let t = start;
  return flat.map((w, k) => {
    const d = ((end - start) * ws[k]) / sum;
    const out = { ...w, start: t, end: t + d * 0.85 };
    t += d;
    return out;
  });
}

/**
 * The timing of a kinetic type track.
 *  - unit: word (a word animates as one) or grapheme_cluster (letter by letter inside each word's spoken time)
 *  - perPage: most words a page holds (a layout decides: a lyric line, a big single word, a stack of six)
 *  - shotEnd: when the shot ends (the last page leaves before it)
 *  - stress: word indices to stress (besides *marked*, exclaimed and ALL-CAPS words)
 */
export function kineticTiming(text: unknown, opts: { words?: unknown; start?: number; end?: number; shotEnd?: number; unit?: unknown; perPage?: number; stress?: number[]; autoStress?: boolean } = {}): KTiming {
  const unit = opts.unit === "grapheme_cluster" ? "grapheme_cluster" : "word";
  const timed = wordTimes(text, opts.words, opts);
  const perPage = Math.max(1, Math.min(12, Math.round(fin(opts.perPage, 6))));
  const explicit = new Set((opts.stress ?? []).filter((n) => Number.isInteger(n)));

  // 1. words into pages: break at perPage, at a line (always), at a sentence end
  const words: KWord[] = [];
  const pages: KPage[] = [];
  // a long line is cut into even pages (7 words at 6 a page: 4 + 3, not 6 + an orphan)
  const lineLen = new Map<number, number>();
  for (const w of timed) lineLen.set(w.line, (lineLen.get(w.line) ?? 0) + 1);
  const evenPer = (line: number) => { const n = lineLen.get(line) ?? 1; return Math.ceil(n / Math.ceil(n / perPage)); };
  let page = -1, inPage = 0, prevLine = -1, breakNext = true;
  timed.forEach((w, k) => {
    if (breakNext || inPage >= evenPer(w.line) || w.line !== prevLine) {
      page++;
      inPage = 0;
      pages.push({ i: page, from: 0, to: 0, wFrom: k, wTo: k, line: w.line, t0: w.start, t1: 0, tEnd: 0 });
    }
    const caps = /^[A-Z]{2,}[!?.,]*$/.test(w.text);
    words.push({ i: k, text: w.text, clusters: graphemes(w.text), t0: w.start, t1: w.end, stress: w.marked || explicit.has(k) || /!$/u.test(w.text) || caps, page, line: w.line });
    pages[page].wTo = k + 1;
    inPage++;
    prevLine = w.line;
    breakNext = SENTENCE_END.test(w.text);
  });

  // 2. a page with no stressed word stresses its longest word of 4+ letters (a poem's weight word), when asked
  if (opts.autoStress !== false) {
    for (const p of pages) {
      const ws = words.slice(p.wFrom, p.wTo);
      if (ws.some((w) => w.stress) || ws.length < 3) continue;
      const best = ws.reduce((a, b) => (b.clusters.length > a.clusters.length ? b : a), ws[0]);
      if (best.clusters.length >= 4) best.stress = true;
    }
  }

  // 3. page times: leave after the last word is readable and before the next page; the next page may wait a little
  const shotEnd = fin(opts.shotEnd, Infinity);
  for (let p = 0; p < pages.length; p++) {
    const pg = pages[p];
    const ws = words.slice(pg.wFrom, pg.wTo);
    pg.t0 = ws[0].t0;
    const readable = Math.max(...ws.map((w) => w.t0 + readTime(w.text)), ws[ws.length - 1].t1);
    const next = pages[p + 1];
    if (next) {
      const nextT0 = words[next.wFrom].t0;
      let exit = Math.max(readable, nextT0 - EXIT_SEC);
      // speech too fast to read: hold this page, delay the next by up to LAG_MAX (its words keep their order)
      const lag = Math.min(LAG_MAX, Math.max(0, exit + EXIT_SEC * 0.6 - nextT0));
      if (lag > 0) for (let k = next.wFrom; k < next.wTo; k++) { words[k].t0 += lag; words[k].t1 += lag; }
      exit = Math.min(exit, words[next.wFrom].t0 - EXIT_SEC * 0.4);
      pg.t1 = Math.max(readable, exit);
    } else {
      pg.t1 = Number.isFinite(shotEnd) ? Math.max(readable, shotEnd - EXIT_SEC) : readable + 0.6;
    }
    pg.tEnd = pg.t1 + EXIT_SEC;
  }

  // 4. units: a word, or its clusters spread over the word's spoken time
  const units: KUnit[] = [];
  for (const pg of pages) {
    pg.from = units.length;
    for (let k = pg.wFrom; k < pg.wTo; k++) {
      const w = words[k];
      if (unit === "word") units.push({ i: units.length, word: k, text: w.text, clusters: w.clusters, t0: w.t0, t1: w.t1, stress: w.stress, page: pg.i, line: w.line });
      else {
        const n = Math.max(1, w.clusters.length);
        const d = Math.max(0.02, (w.t1 - w.t0) / n);
        w.clusters.forEach((g, ci) => units.push({ i: units.length, word: k, text: g, clusters: [g], t0: w.t0 + ci * d, t1: w.t0 + (ci + 1) * d, stress: w.stress, page: pg.i, line: w.line }));
      }
    }
    pg.to = units.length;
  }
  return { unit, words, units, pages };
}

/** the page on screen at `sec` (entering, resting or leaving), or -1 */
export function pageAt(timing: KTiming, sec: number): number {
  for (let p = timing.pages.length - 1; p >= 0; p--) {
    const pg = timing.pages[p];
    if (sec >= pg.t0 - 1e-6 && sec < pg.tEnd) return p;
  }
  return -1;
}
