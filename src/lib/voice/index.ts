import "server-only";
import type { Scene, SceneTimeline } from "../../remotion/schema";
import { voiceForScene } from "../director";
import { env } from "../env";
import { synthesize, type TtsResult } from "../tts";
import { voiceBrief } from "./casting";
import { designVoice, geminiSpeak } from "./gemini";
import { getVoiceRef, setVoiceRef, voiceKey } from "./store";

export { voiceBrief } from "./casting";

const designing = new Map<string, Promise<string>>();
/** the last voice that was designed without trouble, per gender and language */
const good = new Map<string, string>();

async function wavDuration(buf: Buffer): Promise<number> {
  const { parseBuffer } = await import("music-metadata");
  const meta = await parseBuffer(buf, { mimeType: "audio/wav", size: buf.length }, { duration: true });
  return meta.format.duration ?? buf.length / 48000; // 24 kHz mono 16-bit
}

/**
 * The voice for one scene. Production: Gemini designed voice acting (characters keep their own voice, the
 * narrator keeps one voice across reels), with Edge TTS as the fallback. Pro (OpenAI) voices stay as chosen.
 */
export async function voiceScene(timeline: SceneTimeline, scene: Scene): Promise<TtsResult & { engine: "gemini" | "edge" | "openai"; ref: string }> {
  const text = scene.voiceover.trim();
  if (timeline.voice.provider === "openai") {
    const r = await synthesize(text, "openai", timeline.voice.voiceId);
    return { ...r, engine: "openai", ref: `openai:${timeline.voice.voiceId}` };
  }
  if (env.gemini().apiKey) {
    try {
      const brief = voiceBrief(timeline, scene);
      const key = voiceKey(brief.key);
      let voice = await getVoiceRef(key);
      if (!voice) {
        // lines are voiced side by side: a character's voice is designed once, and the other lines wait for it
        let job = designing.get(key);
        if (!job) { job = designVoice(brief.design, brief.gender, brief.language)
          // The safety filter refuses some descriptions (it dislikes words for young characters, and now and
          // then flags its own generated sample). Two plainer descriptions are tried, then a voice already
          // designed for this gender is reused, so a character never drops to a different voice engine.
          .catch(async (e) => {
            if (!/safety|blocked|flagged/i.test(String(e instanceof Error ? e.message : e))) throw e;
            const lang = brief.language === "bn" ? "natural standard Bangladeshi Bangla" : "clear English";
            for (const plain of [`A bright, lively ${brief.gender === "female" ? "woman's" : "man's"} voice with a quick, friendly delivery, speaking ${lang}.`, `A clear, warm adult ${brief.gender} voice, speaking ${lang}.`]) {
              try { return await designVoice(plain, brief.gender, brief.language); } catch { /* try the next */ }
            }
            const spare = good.get(`${brief.gender}|${brief.language}`);
            if (spare) return spare;
            throw e;
          })
          .then(async (v) => { await setVoiceRef(key, v); good.set(`${brief.gender}|${brief.language}`, v); return v; }).finally(() => designing.delete(key)); designing.set(key, job); }
        voice = await job;
      }
      const audio = await geminiSpeak(text, voice, brief.style);
      return { audio, durationSec: await wavDuration(audio), words: null, mime: "audio/wav" as TtsResult["mime"], engine: "gemini", ref: `gemini:${voice}:${brief.style}` };
    } catch (err) {
      console.warn("[voice] Gemini failed, using Edge:", err instanceof Error ? err.message : err);
    }
  }
  const edgeVoice = voiceForScene(timeline, scene);
  const r = await synthesize(text, "edge", edgeVoice);
  return { ...r, engine: "edge", ref: `edge:${edgeVoice}` };
}
