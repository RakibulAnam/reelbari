/**
 * One spoken line through the voice system (MASTER §2.8, 10 V1-V7): preset → cast voice → supplier mix → timbre and
 * effect chain → WAV. Also the line mixer for two voices at once (overlap, a `with` double voice) and N lines on a
 * timeline (V4). Server and scripts only.
 *
 * Failure policy: bad input never throws (unknown presets fall back, empty text is a short silence). If every
 * supplier fails, voiceLine throws (the caller retries or falls back, as the route does). If ffmpeg fails, the line
 * keeps its unprocessed voice and says so in `notes`: a reel with a plain voice beats no reel.
 */
import { createHash } from "node:crypto";
import type { TtsResult, WordTiming } from "../tts";
import { buildGraph, readEffects, SAMPLE_RATE } from "./chains";
import { soloVoice, type CastVoice } from "./cast";
import { ffmpegCaps, runGraph } from "./ffmpeg";
import type { SupplierId, VoiceLang } from "./presets";
import { rawSpeech } from "./suppliers";
import { silenceWav, wavDurationSec } from "./wav";

export type VoicedLine = TtsResult & {
  /** "<supplier>:<voice>|<preset>|v<variant>|<effects>": stable, so it can key a storage path */
  ref: string;
  supplier: SupplierId | "none";
  voice: CastVoice;
  rawDurationSec: number;
  chained: boolean;
  notes: string[];
};

export type LineOpts = {
  lang?: VoiceLang;
  /** per-line effects on top of the voice's own ("phone", "whisper", "mimic") */
  effects?: unknown;
  timeoutMs?: number;
  suppliers?: readonly SupplierId[];
  /** skip the cache (tests) */
  fresh?: boolean;
};

const CACHE_MAX = 200;
const cache = new Map<string, Promise<VoicedLine>>();

const scaleWords = (words: WordTiming[] | null, k: number): WordTiming[] | null =>
  words ? words.map((w) => ({ text: w.text, start: Number((w.start * k).toFixed(3)), end: Number((w.end * k).toFixed(3)) })) : null;

/**
 * Speaks one line. `voice` is a CastVoice from castVoices() (so a whole reel stays distinct) or a preset id / alias.
 */
export async function voiceLine(text: unknown, voice: CastVoice | string | null | undefined, opts: LineOpts = {}): Promise<VoicedLine> {
  const lang: VoiceLang = opts.lang === "en" ? "en" : "bn";
  const v: CastVoice = voice && typeof voice === "object" && typeof voice.base === "string" ? voice : soloVoice(typeof voice === "string" ? voice : undefined, { lang, suppliers: opts.suppliers });
  const effects = readEffects([...v.effects, ...readEffects(opts.effects)]);
  const say = typeof text === "string" ? text.replace(/\s+/g, " ").trim().slice(0, 1200) : "";
  if (!say) {
    const audio = silenceWav(0.25);
    return { audio, durationSec: 0.25, words: null, mime: "audio/wav", ref: `silence|${v.preset}`, supplier: "none", voice: v, rawDurationSec: 0, chained: false, notes: ["empty line: silence"] };
  }
  const key = createHash("sha1").update(JSON.stringify([say, v.base, v.supplierVoice, v.timbre, effects, lang])).digest("hex");
  if (!opts.fresh && cache.has(key)) return cache.get(key)!;
  const job = (async (): Promise<VoicedLine> => {
    const notes: string[] = [];
    const raw = await rawSpeech(say, v, { timeoutMs: opts.timeoutMs, active: opts.suppliers });
    if (raw.fellBack) notes.push(`supplier fell back to ${raw.supplier}:${raw.supplierVoice}`);
    const heard: CastVoice = raw.base === v.base ? v : { ...v, base: raw.base, supplier: raw.supplier, supplierVoice: raw.supplierVoice };
    if (effects.includes("child") && heard.base.includes("_m")) notes.push("child effect on a male base sounds like a chipmunk: cast a female base (12 §1.3)");
    const caps = await ffmpegCaps();
    const rawDur = raw.mime === "audio/wav" ? wavDurationSec(raw.audio) || raw.durationSec : raw.durationSec;
    const built = buildGraph(v.timbre, effects, { durSec: rawDur, rubberband: caps.rubberband });
    if (!caps.rubberband) notes.push("ffmpeg has no rubberband: pitch and formant move together (fallback chain)");
    const ref = `${raw.supplier}:${raw.supplierVoice}|${v.preset}|v${v.variant}|${effects.join("+") || "dry"}`;
    try {
      if (!caps.ok) throw new Error("ffmpeg is not available");
      const audio = await runGraph([raw.audio], built.graph, { timeoutMs: 30_000, sampleRate: SAMPLE_RATE });
      const durationSec = wavDurationSec(audio);
      if (!(durationSec > 0)) throw new Error("the chain produced no audio");
      return { audio, durationSec, words: scaleWords(raw.words, durationSec / Math.max(0.01, rawDur)), mime: "audio/wav", ref, supplier: raw.supplier, voice: heard, rawDurationSec: rawDur, chained: true, notes };
    } catch (e) {
      notes.push(`chain skipped: ${e instanceof Error ? e.message.slice(0, 160) : String(e)}`);
      // keep the plain voice as the supplier sent it (MP3 from Edge, WAV from the others)
      return { audio: raw.audio, durationSec: raw.durationSec, words: raw.words, mime: raw.mime, ref: `${ref}|unchained`, supplier: raw.supplier, voice: heard, rawDurationSec: rawDur, chained: false, notes };
    }
  })();
  cache.set(key, job);
  job.catch(() => cache.delete(key));
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value as string);
  return job;
}

export type MixPart = { audio: Buffer; /** start, seconds */ at?: number; /** linear gain, default 1 */ gain?: number };

/**
 * The line mixer (V4): every part placed at its start time and summed (no normalisation, so levels stay as voiced),
 * then a limiter. Length = the latest end. Returns a mono 16-bit WAV. At most 2 intelligible voices should overlap
 * (10 "Rules"): a third belongs in walla, so parts beyond 8 are dropped.
 */
export async function mixLines(parts: readonly MixPart[], opts: { timeoutMs?: number } = {}): Promise<{ audio: Buffer; durationSec: number }> {
  const ok = (Array.isArray(parts) ? parts : []).filter((p) => p && Buffer.isBuffer(p.audio) && p.audio.length > 44).slice(0, 8);
  if (!ok.length) return { audio: silenceWav(0.25), durationSec: 0.25 };
  const segs = ok.map((p, i) => {
    const ms = Math.max(0, Math.round((Number.isFinite(p.at) ? p.at! : 0) * 1000));
    const g = Number.isFinite(p.gain) ? Math.max(0, Math.min(2, p.gain!)) : 1;
    return `[${i}:a]aresample=${SAMPLE_RATE},aformat=sample_fmts=fltp:channel_layouts=mono,volume=${g}${ms ? `,adelay=${ms}:all=1` : ""}[m${i}]`;
  });
  const graph = `${segs.join(";")};${ok.map((_, i) => `[m${i}]`).join("")}amix=inputs=${ok.length}:duration=longest:normalize=0:dropout_transition=0,alimiter=limit=0.95:level=false,aformat=sample_fmts=s16[out]`;
  const audio = ok.length === 1 && !ok[0].at && (ok[0].gain ?? 1) === 1 && wavDurationSec(ok[0].audio) > 0 ? ok[0].audio : await runGraph(ok.map((p) => p.audio), graph, { timeoutMs: opts.timeoutMs ?? 30_000 });
  return { audio, durationSec: wavDurationSec(audio) };
}

/**
 * Two voices at once (V4, V7). `overlap`: B starts `overlapSec` before A ends (an interruption, a commentator over a
 * crowd). `with`: both from the start, B mixed under A at `mix` (the possession double voice, 10 "Line.with").
 */
export async function speakTogether(a: Buffer, b: Buffer, opts: { mode?: "overlap" | "with"; overlapSec?: number; mix?: number } = {}): Promise<{ audio: Buffer; durationSec: number; bStartsAt: number }> {
  const mode = opts.mode === "with" ? "with" : "overlap";
  const da = wavDurationSec(a);
  if (mode === "with") {
    const mix = Number.isFinite(opts.mix) ? Math.max(0, Math.min(1, opts.mix!)) : 0.5;
    const r = await mixLines([{ audio: a, at: 0, gain: 1 - mix * 0.4 }, { audio: b, at: 0, gain: mix }]);
    return { ...r, bStartsAt: 0 };
  }
  const ov = Number.isFinite(opts.overlapSec) ? Math.max(0, Math.min(da, opts.overlapSec!)) : Math.min(0.5, da / 3);
  const at = Math.max(0, da - ov);
  const r = await mixLines([{ audio: a, at: 0 }, { audio: b, at, gain: 0.95 }]);
  return { ...r, bStartsAt: at };
}
