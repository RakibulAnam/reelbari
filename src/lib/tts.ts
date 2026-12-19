import "server-only";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import OpenAI from "openai";
import { env } from "./env";
import { sleep, voiceSignal } from "./voice/abort";

export type WordTiming = { text: string; start: number; end: number };
export type TtsResult = { audio: Buffer; durationSec: number; words: WordTiming[] | null; mime: "audio/mpeg" | "audio/wav" };

const TICKS_PER_SEC = 10_000_000;

function escapeXml(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

async function collect(stream: NodeJS.ReadableStream): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string));
  return Buffer.concat(chunks);
}

type EdgeBoundary = { Type: string; Data: { Offset: number; Duration: number; text?: { Text?: string } } };

/** Parses Edge "WordBoundary" metadata messages (one JSON document per chunk; offsets in 100ns ticks). */
function parseWordBoundaries(chunks: string[]): WordTiming[] {
  const words: WordTiming[] = [];
  const push = (m: EdgeBoundary) => {
    if (m.Type === "WordBoundary" && m.Data?.text?.Text) {
      const start = m.Data.Offset / TICKS_PER_SEC;
      words.push({ text: m.Data.text.Text, start, end: start + m.Data.Duration / TICKS_PER_SEC });
    }
  };
  for (const chunk of chunks) {
    try {
      const parsed = JSON.parse(chunk) as { Metadata?: EdgeBoundary[] };
      parsed.Metadata?.forEach(push);
    } catch {
      // Chunk boundaries may not align with JSON documents: fall back to scanning each message.
      for (const doc of chunk.split(/(?=\{\s*"Metadata")/)) {
        try {
          (JSON.parse(doc) as { Metadata?: EdgeBoundary[] }).Metadata?.forEach(push);
        } catch {
          /* ignore malformed fragment */
        }
      }
    }
  }
  return words.filter((w) => /[\p{L}\p{N}]/u.test(w.text)).sort((a, b) => a.start - b.start);
}

async function mp3Duration(buf: Buffer): Promise<number> {
  const { parseBuffer } = await import("music-metadata");
  const meta = await parseBuffer(buf, { mimeType: "audio/mpeg", size: buf.length }, { duration: true });
  if (meta.format.duration && Number.isFinite(meta.format.duration)) return meta.format.duration;
  // Fallback: 48kbps mono MP3 → 6000 bytes per second.
  return buf.length / 6000;
}

async function edgeTtsOnce(text: string, voice: string, rate: string, signal?: AbortSignal): Promise<TtsResult> {
  const tts = new MsEdgeTTS({ synthesisTimeoutMs: 30_000 });
  let onAbort: (() => void) | undefined;
  try {
    const work = (async () => {
      await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3, { wordBoundaryEnabled: true });
      const { audioStream, metadataStream } = tts.toStream(escapeXml(text), { rate });
      // msedge-tts destroys (rather than ends) the metadata stream when audio finishes,
      // so collect it with listeners instead of async iteration.
      const metaChunks: string[] = [];
      metadataStream?.on("data", (c: Buffer | string) => metaChunks.push(c.toString()));
      metadataStream?.on("error", () => undefined);
      // The library can destroy the stream with an error after we stop reading (socket closed late).
      // Without a listener that would crash the process; a failure while reading still rejects below.
      audioStream.on("error", () => undefined);
      const audio = await collect(audioStream);

      if (audio.length === 0) throw new Error("Edge TTS returned empty audio");
      const words = parseWordBoundaries(metaChunks);
      return { audio, durationSec: await mp3Duration(audio), words: words.length > 0 ? words : null, mime: "audio/mpeg" as const };
    })();
    if (!signal) return await work;
    work.catch(() => undefined);
    // cancelled from above: stop waiting at once (the socket is closed below)
    return await Promise.race([work, new Promise<never>((_, rej) => {
      onAbort = () => rej(new Error("Edge TTS try cancelled"));
      if (signal.aborted) onAbort();
      else signal.addEventListener("abort", onAbort, { once: true });
    })]);
  } finally {
    if (onAbort) signal?.removeEventListener("abort", onAbort);
    tts.close();
  }
}

/**
 * Edge's free endpoint sometimes drops the socket mid-sentence: three tries with a short backoff (none after the last).
 * Inside a voice try (voice/abort.ts) it stops as soon as that try is cancelled, so no retry loop outlives its caller.
 */
export async function edgeTts(text: string, voice: string, rate = "+0%", signal: AbortSignal | undefined = voiceSignal()): Promise<TtsResult> {
  const ATTEMPTS = 3;
  let lastError: unknown;
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    if (signal?.aborted) break;
    try {
      return await edgeTtsOnce(text, voice, rate, signal);
    } catch (err) {
      lastError = err;
      if (attempt < ATTEMPTS - 1) await sleep(1500 * (attempt + 1), signal);
    }
  }
  if (signal?.aborted) throw new Error("Edge TTS cancelled: the voice try ran out of time");
  throw lastError instanceof Error ? lastError : new Error("Edge TTS failed");
}

export async function openaiTts(text: string, voice: string): Promise<TtsResult> {
  const apiKey = env.openaiKey();
  if (!apiKey) throw new Error("OPENAI_API_KEY is not configured — Pro voices are unavailable.");
  const ai = new OpenAI({ apiKey, timeout: 25_000, maxRetries: 1 });
  const res = await ai.audio.speech.create({ model: env.openaiTtsModel(), voice, input: text, response_format: "mp3" });
  const audio = Buffer.from(await res.arrayBuffer());
  return { audio, durationSec: await mp3Duration(audio), words: null, mime: "audio/mpeg" };
}

/**
 * Azure Neural TTS (licensed; the same four Bangla voices as Edge, 12 F1). Dormant unless AZURE_SPEECH_KEY is set.
 * REST returns no word timings; the caller estimates them when it needs captions.
 */
export async function azureTts(text: string, voice: string, opts: { key: string; region: string; timeoutMs?: number }): Promise<TtsResult> {
  const lang = /^[a-z]{2}-[A-Z]{2}/.exec(voice)?.[0] ?? "bn-BD";
  const ssml = `<speak version="1.0" xml:lang="${lang}"><voice name="${escapeXml(voice)}">${escapeXml(text)}</voice></speak>`;
  const r = await fetch(`https://${encodeURIComponent(opts.region)}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: "POST",
    headers: { "Ocp-Apim-Subscription-Key": opts.key, "Content-Type": "application/ssml+xml", "X-Microsoft-OutputFormat": "riff-24khz-16bit-mono-pcm", "User-Agent": "reelbari-voice" },
    body: ssml,
    signal: AbortSignal.timeout(opts.timeoutMs ?? 25_000),
  });
  if (!r.ok) throw new Error(`Azure TTS ${r.status}: ${(await r.text().catch(() => "")).slice(0, 200)}`);
  const audio = Buffer.from(await r.arrayBuffer());
  if (audio.length <= 44) throw new Error("Azure TTS returned empty audio");
  return { audio, durationSec: Math.max(0, (audio.length - 44) / 48000), words: null, mime: "audio/wav" };
}

/** Google Cloud TTS, Chirp 3 HD (licensed; 16 men and 14 women in bn-IN, 12 F2). Dormant unless GOOGLE_TTS_API_KEY. */
export async function chirpTts(text: string, voice: string, opts: { key: string; timeoutMs?: number }): Promise<TtsResult> {
  const languageCode = /^[a-z]{2}-[A-Z]{2}/.exec(voice)?.[0] ?? "bn-IN";
  // the key goes in a header, never in the URL
  const r = await fetch("https://texttospeech.googleapis.com/v1/text:synthesize", {
    method: "POST",
    headers: { "x-goog-api-key": opts.key, "content-type": "application/json" },
    body: JSON.stringify({ input: { text }, voice: { languageCode, name: voice }, audioConfig: { audioEncoding: "LINEAR16", sampleRateHertz: 24000 } }),
    signal: AbortSignal.timeout(opts.timeoutMs ?? 25_000),
  });
  const j = (await r.json().catch(() => ({}))) as { audioContent?: string; error?: { message?: string } };
  if (!r.ok || !j.audioContent) throw new Error(`Chirp TTS ${r.status}: ${j.error?.message ?? "no audio"}`.slice(0, 240));
  const audio = Buffer.from(j.audioContent, "base64");
  return { audio, durationSec: Math.max(0, (audio.length - 44) / 48000), words: null, mime: "audio/wav" };
}

/**
 * One line of speech. A `voice` of the form "preset:<id>[+effect,...]" (e.g. "preset:grandfather+phone") goes
 * through the voice-preset system (src/lib/voice/line.ts): supplier mix with fallback, then the timbre chain.
 * Raw supplier voice names behave exactly as before.
 */
export async function synthesize(text: string, provider: "edge" | "openai", voice: string): Promise<TtsResult> {
  if (provider !== "openai" && voice.startsWith("preset:")) {
    const [presetId, fx = ""] = voice.slice("preset:".length).split("+");
    const { voiceLine } = await import("./voice/line");
    const r = await voiceLine(text, presetId, { effects: fx.split(",").filter(Boolean), lang: /[\u0980-\u09FF]/.test(text) ? "bn" : "en" });
    return { audio: r.audio, durationSec: r.durationSec, words: r.words, mime: r.mime };
  }
  return provider === "openai" ? openaiTts(text, voice) : edgeTts(text, voice);
}
