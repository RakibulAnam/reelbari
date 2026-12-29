import "server-only";
import { deleteVoice, listVoices, type StoredVoice } from "./gemini";
import { inReel, isReelVoice } from "./own";
import { takeVoiceRefs } from "./store";

const YEAR = 365 * 86_400_000;
/** a reel that waits for tomorrow's requests still needs its voices, so only what nobody used for two days goes */
const LEFT_BEHIND_MS = 48 * 3_600_000, SWEEP_EVERY_MS = 6 * 3_600_000;
const why = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Runs the voicing of one reel. When it is done its voices are deleted; when it throws they stay for the next try. */
export async function withReelVoices<T>(projectId: string, fn: () => Promise<T>): Promise<T> {
  return inReel(projectId, async (own) => {
    const out = await fn();
    own.closed = true;
    await releaseVoices(projectId);
    return out;
  });
}

/** Deletes a reel's voices from Google. Never throws: one that stays behind is found by the clean-up. */
export async function releaseVoices(projectId: string): Promise<void> {
  try {
    const ids = await takeVoiceRefs(projectId);
    await Promise.all(ids.map((id) => deleteVoice(id).catch((e) => console.warn("[voice] a voice was not deleted, the clean-up will take it:", why(e)))));
  } catch (e) { console.warn("[voice] a reel's voices were not let go:", why(e)); }
  void sweepVoices().catch((e) => console.warn("[voice] the clean-up did not run:", why(e)));
}

/** Voices this app made for a reel and nobody used for two days (Google moves the end date, a year ahead, at every use). */
export const leftBehind = (voices: readonly StoredVoice[], now = Date.now()) =>
  voices.filter((v) => { const end = Date.parse(v.expire_time ?? ""); return isReelVoice(v.display_name) && Number.isFinite(end) && end - YEAR < now - LEFT_BEHIND_MS; }).map((v) => v.id);

let swept = 0;
/** Deletes what stopped or failed reels left at Google; at most every six hours, or at once when Google is full. */
export async function sweepVoices(now = false): Promise<number> {
  if (!now && Date.now() - swept < SWEEP_EVERY_MS) return 0;
  swept = Date.now();
  let n = 0;
  for (const id of leftBehind(await listVoices())) await deleteVoice(id).then(() => { n++; }, (e) => console.warn("[voice] the clean-up could not delete a voice:", why(e)));
  if (n) console.info(`[voice] the clean-up deleted ${n} voices nobody used`);
  return n;
}
