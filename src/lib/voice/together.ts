import { silenceWav, wavInfo } from "./wav";

/** A line is said at about this many letters a second; a cut that gives a line far more or less is a wrong cut. */
const TOLERANCE = 2.2, MIN_PAUSE = 0.28, STEP = 0.02;

function wav(pcm: Buffer, rate: number): Buffer {
  const head = silenceWav(0, rate).subarray(0, 44), out = Buffer.concat([head, pcm]);
  out.writeUInt32LE(36 + pcm.length, 4); out.writeUInt32LE(pcm.length, 40);
  return out;
}

/**
 * Cuts one recording of several lines into the lines, or null when that is not certain. One recording per line needs no
 * cutting. Otherwise the longest pauses are the cuts, and every piece must have the length its text would take
 * (a pause inside a line that is longer than the one after it shows up here). Pure; 16-bit mono WAV in and out.
 */
export function splitLines(audio: readonly Buffer[], texts: readonly string[]): Buffer[] | null {
  if (audio.length === texts.length) return [...audio];
  if (audio.length !== 1 || texts.length < 2) return null;
  const info = wavInfo(audio[0]);
  if (!info || info.bits !== 16 || info.channels !== 1) return null;
  const pcm = audio[0].subarray(info.dataOffset, info.dataOffset + info.dataBytes), rate = info.sampleRate;
  const per = Math.round(rate * STEP), level: number[] = [];
  for (let i = 0; i + per * 2 <= pcm.length; i += per * 2) { let s = 0; for (let k = 0; k < per; k++) s += (pcm.readInt16LE(i + k * 2) / 32768) ** 2; level.push(Math.sqrt(s / per)); }
  const quiet = Math.max(0.0015, [...level].sort((a, b) => a - b)[Math.floor(level.length * 0.9)] * 0.04);
  const first = level.findIndex((v) => v > quiet), last = level.findLastIndex((v) => v > quiet);
  if (first < 0) return null;
  const pauses: { from: number; to: number }[] = [];
  for (let i = first, from = -1; i <= last; i++) { if (level[i] <= quiet) { if (from < 0) from = i; } else { if (from >= 0) pauses.push({ from, to: i }); from = -1; } }
  const cuts = pauses.filter((p) => (p.to - p.from) * STEP >= MIN_PAUSE).sort((a, b) => b.to - b.from - (a.to - a.from)).slice(0, texts.length - 1).sort((a, b) => a.from - b.from);
  if (cuts.length !== texts.length - 1) return null;
  const edges = [{ from: 0, to: Math.max(0, first - 3) }, ...cuts, { from: Math.min(level.length, last + 6), to: level.length }];
  const letters = texts.map((t) => t.replace(/\s/g, "").length + 3), all = letters.reduce((a, b) => a + b, 0);
  const spans = texts.map((_, i) => ({ a: i ? Math.max(edges[i].from, edges[i].to - 4) : edges[0].to, b: i < texts.length - 1 ? Math.min(edges[i + 1].to, edges[i + 1].from + 8) : edges[texts.length].from }));
  const total = spans.reduce((n, s) => n + s.b - s.a, 0);
  if (spans.some((s, i) => { const k = (s.b - s.a) / total / (letters[i] / all); return k > TOLERANCE || k < 1 / TOLERANCE; })) return null;
  return spans.map((s) => wav(Buffer.from(pcm.subarray(s.a * per * 2, s.b * per * 2)), rate));
}
