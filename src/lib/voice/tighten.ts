import type { WordTiming } from "../tts";
import { wavInfo, wavOf } from "./wav";

/** What is left of the quiet before a line, after it, and inside it (a comma is still heard as a comma) */
const HEAD = 0.06, TAIL = 0.14, PAUSE = 0.34, STEP = 0.01;

/**
 * A recording without its dead air: suppliers leave up to a second of quiet after every line and long gaps inside it, and
 * over eighteen lines that was twenty seconds of a reel. Only quiet is taken out, never a sound, and the word timings move
 * with it. 16-bit mono WAV; anything else, and a line with nothing to take out, comes back as it was. Pure.
 */
export function tighten(audio: Buffer, words: WordTiming[] | null): { audio: Buffer; words: WordTiming[] | null; durationSec: number; cutSec: number } {
  const info = wavInfo(audio), as = { audio, words, durationSec: info?.durationSec ?? 0, cutSec: 0 };
  if (!info || info.bits !== 16 || info.channels !== 1) return as;
  const pcm = audio.subarray(info.dataOffset, info.dataOffset + info.dataBytes), rate = info.sampleRate, per = Math.round(rate * STEP), n = Math.floor(pcm.length / 2 / per), level: number[] = [];
  for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < per; k++) s += (pcm.readInt16LE((i * per + k) * 2) / 32768) ** 2; level.push(Math.sqrt(s / per)); }
  // quiet is judged against the line's own loudness, low enough that a breathy last syllable or an echo is still a sound
  const loud = [...level].sort((a, b) => a - b)[Math.floor(n * 0.9)] ?? 0, quiet = Math.max(0.0008, loud * 0.018);
  const first = level.findIndex((v) => v > quiet), last = level.findLastIndex((v) => v > quiet);
  if (first < 0) return as;
  const keep: [number, number][] = [], f = (sec: number) => Math.round(sec / STEP);
  let from = Math.max(0, first - f(HEAD));
  for (let i = first, q = -1; i <= last; i++) {
    if (level[i] <= quiet) { if (q < 0) q = i; continue; }
    if (q >= 0 && i - q > f(PAUSE) + 2) { keep.push([from, q + Math.ceil(f(PAUSE) * 0.6)]); from = i - Math.floor(f(PAUSE) * 0.4); }
    q = -1;
  }
  keep.push([from, Math.min(n, last + 1 + f(TAIL))]);
  const cutSec = as.durationSec - keep.reduce((s, [a, b]) => s + (b - a) * STEP, 0);
  if (cutSec < 0.05) return as;
  const out = wavOf(Buffer.concat(keep.map(([a, b]) => pcm.subarray(a * per * 2, b * per * 2))), rate);
  // a moment of the old recording, in the new one
  const at = (sec: number) => { let done = 0; for (const [a, b] of keep) { const A = a * STEP, B = b * STEP; if (sec <= A) return done; if (sec <= B) return done + sec - A; done += B - A; } return done; };
  const r3 = (v: number) => Number(v.toFixed(3));
  return { audio: out, words: words?.map((w) => ({ ...w, start: r3(at(w.start)), end: r3(Math.max(at(w.start) + 0.04, at(w.end))) })) ?? null, durationSec: wavInfo(out)?.durationSec ?? 0, cutSec };
}
