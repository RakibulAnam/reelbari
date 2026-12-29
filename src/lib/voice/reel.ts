import "server-only";
import { cleanSpoken, speakNumbers } from "../director";
import type { SceneTimeline } from "../../remotion/schema";
import { gate } from "../limit";
import { voiceScene } from "./index";
import { withVoiceSignal } from "./abort";
import { VoiceDayLimit } from "./gemini";

type Scene = SceneTimeline["scenes"][number];
export type VoicedScene = Awaited<ReturnType<typeof voiceScene>>;

const VOICE_LIMIT = Number(process.env.VOICE_CONCURRENCY) || 12;
/** One try at one line; the timer starts once the line has its place at the voice service (queueing is not counted). */
const TRY_MS = 40_000;
/** With less than this left, Gemini is not asked any more; and after the deadline the backup voice still has this long. */
const BACKUP_MS = 35_000;

/**
 * Voices one line with up to three tries, with the backup voice alone once `deadline` is near or past. Returns null when
 * every try failed: the caller then gives the line a silent track (silentLine), so one bad line never fails the reel.
 * Throws only VoiceDayLimit: today's requests are used up, and the reel's voices wait for tomorrow.
 */
export async function voiceWithRetry(timeline: SceneTimeline, asWritten: Scene, deadline: number): Promise<{ result: VoicedScene | null; error?: unknown }> {
  // the user's own script is stored as they typed it; what the voice reads has its digits as words and no emoji
  const scene = timeline.production?.keepWords || timeline.left ? { ...asWritten, voiceover: speakNumbers(cleanSpoken(asWritten.voiceover), timeline.language) || asWritten.voiceover } : asWritten;
  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (deadline + BACKUP_MS - Date.now() < 3000) break;
    try {
      const result = await gate("voice", VOICE_LIMIT, () => {
        let t: ReturnType<typeof setTimeout> | undefined;
        const backup = deadline - Date.now() < BACKUP_MS;
        const left = Math.max(3000, Math.min(TRY_MS, deadline + (backup ? BACKUP_MS : 0) - Date.now()));
        // the try is cancelled when its time is up, so its supplier stops retrying and closes its socket instead of
        // running on in the background after this place at the voice service has been given back
        const ctrl = new AbortController();
        const work = withVoiceSignal(ctrl.signal, () => voiceScene(timeline, scene, backup));
        work.catch(() => undefined);
        return Promise.race([work, new Promise<never>((_, rej) => { t = setTimeout(() => { ctrl.abort(); rej(new Error(`the voice service did not answer in ${Math.round(left / 1000)} s`)); }, left); })]).finally(() => clearTimeout(t));
      });
      return { result };
    } catch (e) {
      if (e instanceof VoiceDayLimit) throw e;
      lastErr = e;
      if (attempt < 2) await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
  return { result: null, error: lastErr ?? new Error("no time left to voice this line") };
}

/** A silent line: its length and word timings estimated from the text, so captions and scene lengths still behave. */
export function silentLine(text: string): { audioDurationSec: number; words: { text: string; start: number; end: number }[] } {
  const tokens = text.split(/\s+/).filter(Boolean);
  const dur = Math.max(1.6, tokens.length / 2.4 + 0.3);
  const weights = tokens.map((t) => t.length + 2), sum = weights.reduce((a, b) => a + b, 0) || 1;
  let c = 0.12;
  const words = tokens.map((t, i) => { const d = (weights[i] / sum) * (dur - 0.2); const w = { text: t, start: Number(c.toFixed(3)), end: Number((c + d).toFixed(3)) }; c += d; return w; });
  return { audioDurationSec: Number(dur.toFixed(2)), words };
}

/** How long voicing one reel may take in all, below the TTS route's maxDuration of 300 s. */
export const VOICE_BUDGET_MS = Number(process.env.VOICE_BUDGET_MS) || 240_000;

export const silentWarning = (n: number) => `${n} line${n === 1 ? "" : "s"} could not be voiced and will play silent with captions. Open the reel again later to try the voice once more.`;
