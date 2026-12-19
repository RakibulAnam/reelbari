/**
 * Lyric timing on a song form (MASTER §1.9.5 A-5, §2.7 song form; D1 (a): instrumentals with karaoke captions).
 * Our own lyrics, one line per `barsPerLine` bars starting on the first A section, each word given beats in
 * proportion to its syllables; the last beat of each line is a breath. The words then drive kinetic type (lyric and
 * karaoke layouts) exactly like a voice's word timings.
 *
 * This is caption timing, not singing: nothing is sung or synthesised here, so it is not behind the line.flow gate.
 * Pure and lenient; nothing throws.
 */
import type { SongForm } from "../../lib/sound/music";
import { syllablesOf } from "./flow";
import type { WordTime } from "./timing";

export type LyricTiming = {
  /** the lyric as kinetic type reads it: one line per lyric line */
  text: string;
  words: WordTime[];
  /** each line's span, seconds */
  lines: { text: string; start: number; end: number; bar: number }[];
  /** every beat inside the lyric's span (for the "beat" emphasis) */
  beats: number[];
};

const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);

export function lyricTiming(lyrics: unknown, form: SongForm | undefined | null, opts: { startBar?: number; barsPerLine?: number } = {}): LyricTiming {
  const src = Array.isArray(lyrics) ? lyrics.filter((l): l is string => typeof l === "string") : typeof lyrics === "string" ? lyrics.split(/\n|\s\/\s/u) : [];
  const lines = src.map((l) => l.trim()).filter(Boolean).slice(0, 32);
  if (!form || !form.markers?.length || !lines.length) return { text: lines.join("\n"), words: [], lines: [], beats: [] };
  const bpb = Math.max(1, form.beatsPerBar || 4);
  const beatSec = form.barSec / bpb;
  const per = Math.max(1, Math.min(4, Math.round(fin(opts.barsPerLine, 2))));
  const firstA = form.sections.find((s) => s.kind === "A")?.startBar ?? 0;
  const start = Math.max(0, Math.round(fin(opts.startBar, firstA)));
  const barAt = (b: number) => form.markers[b] ?? b * form.barSec;
  const words: WordTime[] = [];
  const spans: LyricTiming["lines"] = [];
  lines.forEach((line, li) => {
    const bar = start + li * per;
    if (bar >= form.bars) return;
    const t0 = barAt(bar);
    // the line sings over its bars less the last beat (a breath before the next line)
    const usable = per * bpb - 1;
    const ws = line.split(/\s+/u).filter(Boolean);
    const syl = ws.map((w) => Math.max(1, syllablesOf(w).length));
    const total = syl.reduce((a, b) => a + b, 0);
    // beats per word, in proportion to syllables, each word at least half a beat, snapped to half beats
    let beat = 0;
    ws.forEach((w, k) => {
      const share = Math.max(0.5, Math.round(((usable * syl[k]) / total) * 2) / 2);
      const s = t0 + Math.min(beat, usable - 0.5) * beatSec;
      const lineEnd = t0 + usable * beatSec;
      words.push({ text: w, start: s, end: Math.min(lineEnd, s + share * beatSec * 0.9) });
      beat += share;
    });
    spans.push({ text: line, start: t0, end: form.markers[bar + per] ?? t0 + per * form.barSec, bar });
  });
  const lo = spans[0]?.start ?? 0, hi = spans[spans.length - 1]?.end ?? 0;
  const beats: number[] = [];
  for (let t = lo; t < hi - 1e-6; t += beatSec) beats.push(Math.round(t * 1000) / 1000);
  return { text: spans.map((s) => s.text).join("\n"), words, lines: spans, beats };
}

/** Every beat of a song form between two times (seconds): the clock the "beat" emphasis pulses on. */
export function beatsOf(form: SongForm | undefined | null, from = 0, to = Infinity): number[] {
  if (!form || !form.markers?.length) return [];
  const beatSec = form.barSec / Math.max(1, form.beatsPerBar || 4);
  const end = Math.min(to, form.bars * form.barSec);
  const out: number[] = [];
  for (let t = Math.max(0, Math.ceil(from / beatSec) * beatSec); t < end - 1e-6 && out.length < 2000; t += beatSec) out.push(Math.round(t * 1000) / 1000);
  return out;
}
