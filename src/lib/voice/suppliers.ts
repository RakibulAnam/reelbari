/**
 * The supplier mix (MASTER §2.8, 10 V3): `rawSpeech(text, voice)` asks the cast voice's supplier first, then every
 * other active supplier that offers the SAME base, then the base's stand-ins, each with a timeout and retries. Only
 * script text goes out. Azure and Chirp stay dormant until their keys are set (config.ts); Edge is the free draft
 * voice and the last resort. Server and scripts only.
 */
import { VoiceDayLimit } from "./gemini";
import { azureTts, chirpTts, edgeTts, type TtsResult } from "../tts";
import { BASE_VOICES, VOICE_PRESETS, type SupplierId } from "./presets";
import { supplierKeys, supplierOrder } from "./config";
import type { CastVoice } from "./cast";

export type RawSpeech = TtsResult & { supplier: SupplierId; supplierVoice: string; base: string; fellBack: boolean };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Rejects after `ms`: a supplier that stalls must not hold the reel. */
function withTimeout<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([p, new Promise<never>((_, rej) => { t = setTimeout(() => rej(new Error(`${what} did not answer in ${Math.round(ms / 1000)} s`)), ms); })]).finally(() => clearTimeout(t));
}

async function callSupplier(s: SupplierId, text: string, voice: string, base: string, timeoutMs: number): Promise<TtsResult> {
  switch (s) {
    case "azure": {
      const { key, region } = supplierKeys.azure();
      if (!key) throw new Error("AZURE_SPEECH_KEY is not set");
      return azureTts(text, voice, { key, region, timeoutMs });
    }
    case "chirp": {
      const { key } = supplierKeys.chirp();
      if (!key) throw new Error("GOOGLE_TTS_API_KEY is not set");
      return chirpTts(text, voice, { key, timeoutMs });
    }
    case "gemini": {
      // a designed voice from the base's description (opt-in; see config.ts). Imported lazily: it needs the store.
      const { designVoice, geminiSpeak } = await import("./gemini");
      const { getVoiceRef, setVoiceRef, voiceKey } = await import("./store");
      const b = BASE_VOICES[base];
      const design = `${b?.note ?? "A natural voice"}. Speaks ${b?.lang === "en" ? "clear English" : "natural standard Bangladeshi Bangla"}.`;
      const key = voiceKey(`preset-base|${base}|${design}`);
      let id = await getVoiceRef(key);
      if (!id) { id = await designVoice(design, b?.gender ?? "female", b?.lang ?? "bn"); await setVoiceRef(key, id); }
      const audio = await geminiSpeak(text, id, "natural and conversational");
      return { audio, durationSec: Math.max(0, (audio.length - 44) / 48000), words: null, mime: "audio/wav" };
    }
    default:
      // edgeTts retries internally (its free endpoint drops sockets); the outer timeout still bounds it
      return edgeTts(text, voice);
  }
}

/** Every (supplier, voice, base) to try for this cast voice, best first, without repeats. */
export function attemptsFor(v: Pick<CastVoice, "base" | "supplier" | "supplierVoice">, active: readonly SupplierId[] = supplierOrder()): { supplier: SupplierId; voice: string; base: string }[] {
  const out: { supplier: SupplierId; voice: string; base: string }[] = [{ supplier: v.supplier, voice: v.supplierVoice, base: v.base }];
  const seen = new Set<string>();
  let id: string | undefined = v.base;
  while (id && !seen.has(id)) {
    seen.add(id);
    const b: (typeof BASE_VOICES)[string] | undefined = BASE_VOICES[id];
    if (!b) break;
    for (const s of active) {
      const name = b.supply[s] ?? (s === "gemini" ? `design:${id}` : undefined);
      if (name) out.push({ supplier: s, voice: name, base: id });
    }
    id = b.standIn;
  }
  // a last resort of the same gender and language on Edge (always free)
  const g = BASE_VOICES[v.base];
  if (g) out.push({ supplier: "edge", voice: g.lang === "en" ? (g.gender === "female" ? "en-US-AriaNeural" : "en-US-GuyNeural") : g.gender === "female" ? "bn-BD-NabanitaNeural" : "bn-BD-PradeepNeural", base: g.lang === "en" ? (g.gender === "female" ? "en_us_f" : "en_us_m") : g.gender === "female" ? "bn_bd_f" : "bn_bd_m" });
  return out.filter((a) => { const k = `${a.supplier}|${a.voice}`; if (seen.has(k)) return false; seen.add(k); return true; });
}

/**
 * The unprocessed speech for one line. Each attempt gets `timeoutMs` and (for the paid suppliers) one retry on a
 * transient failure; then the next attempt. Throws only when every supplier failed.
 */
export async function rawSpeech(text: string, v: Pick<CastVoice, "base" | "supplier" | "supplierVoice">, opts: { timeoutMs?: number; active?: readonly SupplierId[] } = {}): Promise<RawSpeech> {
  const timeoutMs = opts.timeoutMs ?? 30_000;
  const attempts = attemptsFor(v, opts.active);
  const errors: string[] = [];
  for (const [i, a] of attempts.entries()) {
    const tries = a.supplier === "edge" ? 1 : 2;
    for (let t = 0; t < tries; t++) {
      try {
        const r = await withTimeout(callSupplier(a.supplier, text, a.voice, a.base, timeoutMs), timeoutMs + 5_000, `${a.supplier} TTS`);
        return { ...r, supplier: a.supplier, supplierVoice: a.voice, base: a.base, fellBack: i > 0 };
      } catch (e) {
        // the day's Gemini requests are gone: the reel waits, it does not change voices half-way
        if (e instanceof VoiceDayLimit) throw e;
        const msg = e instanceof Error ? e.message : String(e);
        errors.push(`${a.supplier}:${a.voice}: ${msg.slice(0, 120)}`);
        // auth and bad-request errors will not get better on a retry
        if (/\b(400|401|403|404)\b|not set/.test(msg)) break;
        if (t + 1 < tries) await sleep(800 * (t + 1));
      }
    }
  }
  throw new Error(`every voice supplier failed: ${errors.slice(-4).join(" · ")}`);
}

/** A short description of who renders a preset right now (for previews and logs). */
export const presetSummary = (id: string) => VOICE_PRESETS[id]?.label ?? id;
