import "server-only";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import OpenAI from "openai";
import { env } from "./env";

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

async function edgeTtsOnce(text: string, voice: string, rate: string): Promise<TtsResult> {
  const tts = new MsEdgeTTS({ synthesisTimeoutMs: 45_000 });
  try {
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
    return { audio, durationSec: await mp3Duration(audio), words: words.length > 0 ? words : null, mime: "audio/mpeg" };
  } finally {
    tts.close();
  }
}

/** Edge's free endpoint sometimes drops the socket mid-sentence: retry a couple of times before failing. */
export async function edgeTts(text: string, voice: string, rate = "+0%"): Promise<TtsResult> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      return await edgeTtsOnce(text, voice, rate);
    } catch (err) {
      lastError = err;
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Edge TTS failed");
}

export async function openaiTts(text: string, voice: string): Promise<TtsResult> {
  const apiKey = env.openaiKey();
  if (!apiKey) throw new Error("OPENAI_API_KEY is not configured — Pro voices are unavailable.");
  const ai = new OpenAI({ apiKey });
  const res = await ai.audio.speech.create({ model: env.openaiTtsModel(), voice, input: text, response_format: "mp3" });
  const audio = Buffer.from(await res.arrayBuffer());
  return { audio, durationSec: await mp3Duration(audio), words: null, mime: "audio/mpeg" };
}

export async function synthesize(text: string, provider: "edge" | "openai", voice: string): Promise<TtsResult> {
  return provider === "openai" ? openaiTts(text, voice) : edgeTts(text, voice);
}
