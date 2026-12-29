import "server-only";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { SceneTimelineSchema, type SceneTimeline } from "../../remotion/schema";
import { isDemo } from "../demo";
import { env } from "../env";
import { mapLimit } from "../limit";
import { withReelSound } from "../sound/reel";
import { withSoundFiles } from "../sound/store";
import { createAdminClient } from "../supabase/admin";
import { runGraph } from "./ffmpeg";
import { fitVoicedLength, HURRIED, hurryFor } from "./fit";
import { VoiceDayLimit } from "./gemini";
import { sameSpeakers, voicesReady, voiceTogether } from "./index";
import { wavDurationSec } from "./wav";
import { tighten } from "./tighten";
import { silentLine, VOICE_BUDGET_MS, voiceWithRetry, type VoicedScene } from "./reel";

/** a line that has its recording: kept with the job as soon as it is stored, so it is never paid for twice */
export type SavedLine = { audioUrl: string; audioDurationSec: number; words: SceneTimeline["scenes"][number]["words"] };
export type SavedLines = Record<string, SavedLine>;
const sha = (s: string, n: number) => createHash("sha1").update(s).digest("hex").slice(0, n);
export const lineKey = (sceneId: string, text: string) => `${sceneId}:${sha(text, 12)}`;

const isSilentFile = (url: string | null | undefined) => !!url?.endsWith("voice-silence.mp4");
/** The lines still without a recording. */
export const unvoiced = (t: SceneTimeline) => t.scenes.filter((s) => s.voiceover.trim() && (!s.audioUrl || isSilentFile(s.audioUrl)));

/** The recording without its dead air (tighten.ts). An mp3 is opened first; where that cannot be done it keeps its sound and only its length ends with the last word. */
async function trimmed(r: VoicedScene): Promise<VoicedScene> {
  try {
    const wav = r.mime === "audio/wav" ? r.audio : await runGraph([r.audio], "[0:a]anull[out]"), t = tighten(wav, r.words);
    if (t.durationSec > 0) return { ...r, audio: t.audio, mime: "audio/wav", durationSec: t.durationSec, words: t.words };
  } catch (e) { console.warn("[voice] a line keeps its pauses:", e instanceof Error ? e.message : e); }
  const end = r.words?.at(-1)?.end;
  return end ? { ...r, durationSec: Math.min(r.durationSec, end + 0.2) } : r;
}

/** The voices said a little faster, same pitch and every word, for a reel that is still over the longest length allowed. A line this fails for stays as it is. */
async function hurried(t: SceneTimeline, who: { userId: string; projectId: string }): Promise<SceneTimeline> {
  const rate = hurryFor(t);
  if (rate <= 1) return t;
  const scenes = await mapLimit(t.scenes, 3, async (s) => {
    if (!s.audioUrl || !s.audioDurationSec || isSilentFile(s.audioUrl) || HURRIED.test(s.audioUrl)) return s;
    try {
      const res = await fetch(s.audioUrl, { signal: AbortSignal.timeout(20_000) });
      if (!res.ok) throw new Error(`the recording answered ${res.status}`);
      const audio = await runGraph([Buffer.from(await res.arrayBuffer())], `[0:a]atempo=${rate}[out]`), durationSec = wavDurationSec(audio), k = durationSec / s.audioDurationSec;
      if (!durationSec) throw new Error("no sound came back");
      const words = s.words?.map((w) => ({ ...w, start: Number((w.start * k).toFixed(3)), end: Number((w.end * k).toFixed(3)) })) ?? null;
      return { ...s, ...(await put(who.userId, who.projectId, `${s.id}-${sha(s.audioUrl, 12)}-q${Math.round(rate * 100)}.wav`, audio, "audio/wav")), audioDurationSec: Number(durationSec.toFixed(3)), words };
    } catch (e) { console.warn("[voice] a line keeps its speed:", e instanceof Error ? e.message : e); return s; }
  });
  return { ...t, scenes };
}

async function store(userId: string, projectId: string, sceneId: string, text: string, raw: VoicedScene): Promise<SavedLine> {
  const r = await trimmed(raw), ext = r.mime === "audio/wav" ? "wav" : "mp3", name = `${sceneId}-${sha(`${r.ref}:${text}`, 12)}.${ext}`;
  return { ...(await put(userId, projectId, name, r.audio, r.mime)), audioDurationSec: Number(r.durationSec.toFixed(3)), words: r.words };
}

async function put(userId: string, projectId: string, name: string, audio: Buffer, mime: string): Promise<{ audioUrl: string }> {
  let audioUrl: string;
  if (isDemo()) {
    const dir = path.join(process.cwd(), "public", "demo", "audio", projectId);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, name), audio);
    audioUrl = `${env.appUrl()}/demo/audio/${projectId}/${name}`;
  } else {
    const bucket = createAdminClient().storage.from("audio"), file = `${userId}/${projectId}/${name}`;
    const { error } = await bucket.upload(file, audio, { contentType: mime, upsert: true });
    if (error) throw new Error(`audio upload failed: ${error.message}`);
    audioUrl = bucket.getPublicUrl(file).data.publicUrl;
  }
  return { audioUrl };
}

/**
 * Records a reel's lines and plans its sound: Gemini voice acting when configured, Edge as the fallback; a line that
 * still fails plays silent with estimated timings and is voiced again the next time. Lines in `saved` are used as they
 * are; `onLine` is told after each line, with everything recorded so far. Throws only VoiceDayLimit (the rest waits for
 * tomorrow, `saved` has what is done).
 */
export async function recordReel(given: SceneTimeline, who: { userId: string; projectId: string; /** the music of their last reels */ heard?: readonly string[] }, saved: SavedLines = {}, onLine?: (done: number, total: number, saved: SavedLines) => void | Promise<void>): Promise<{ timeline: SceneTimeline; silentLines: number }> {
  const lines: SavedLines = { ...saved }, start = Date.now(), deadline = start + VOICE_BUDGET_MS;
  const missing = unvoiced(given).filter((s) => !lines[lineKey(s.id, s.voiceover.trim())]);
  const again = await sameSpeakers(given, missing);
  for (const s of given.scenes) if (again.has(s.id)) delete lines[lineKey(s.id, s.voiceover.trim())];
  const timeline: SceneTimeline = again.size ? { ...given, scenes: given.scenes.map((s) => (again.has(s.id) ? { ...s, audioUrl: null, audioDurationSec: null, words: null } : s)) } : given;
  const todo = unvoiced(timeline).filter((s) => !lines[lineKey(s.id, s.voiceover.trim())]);
  const total = unvoiced(timeline).length;
  let silentLines = 0, done = total - todo.length;
  let limit: VoiceDayLimit | null = null;
  if (todo.length) await voicesReady(timeline, todo, start + VOICE_BUDGET_MS * 0.38);
  const together = todo.length > 1 ? await voiceTogether(timeline, todo, start + VOICE_BUDGET_MS * 0.65) : new Map<string, VoicedScene>();
  // lines are voiced three at a time; all reels share one gate on the voice service
  const got = new Map((await mapLimit(timeline.scenes, 3, async (scene) => {
    const text = scene.voiceover.trim(), key = lineKey(scene.id, text);
    if (!text) return [scene.id, { ...scene, audioUrl: null, audioDurationSec: null, words: null }] as const;
    if (scene.audioUrl && !isSilentFile(scene.audioUrl)) return [scene.id, scene] as const;
    try {
      if (!lines[key]) {
        // the day is over for one line: it is over for all of them, and nothing more is asked for
        if (limit) return [scene.id, scene] as const;
        const { result, error } = together.has(scene.id) ? { result: together.get(scene.id)!, error: null } : await voiceWithRetry(timeline, scene, deadline);
        if (!result) throw error;
        lines[key] = await store(who.userId, who.projectId, scene.id, text, result);
        await onLine?.(++done, total, lines);
      }
      return [scene.id, { ...scene, ...lines[key] }] as const;
    } catch (e) {
      if (e instanceof VoiceDayLimit) { limit = e; return [scene.id, scene] as const; }
      console.warn("[voice] a line falls back to silence:", e instanceof Error ? e.message : e);
      silentLines++;
      await onLine?.(++done, total, lines);
      return [scene.id, { ...scene, audioUrl: isDemo() ? `${env.appUrl()}/demo/voice-silence.mp4` : null, ...silentLine(text) }] as const;
    }
  })).map(([id, s]) => [id, s]));
  if (limit) throw limit;
  const scenes = timeline.scenes.map((s) => got.get(s.id) ?? s);
  const user = isDemo() ? "demo" : who.userId;
  // the reel is held to its planned length where silent time allows (voice/fit.ts); one still over the longest length has
  // its voices said a little faster, which leaves silent time to fit again; then the story's own sound effects
  // are made, then the sound layer (beds, music, contact sounds) is planned, now that every line has its length
  const cued = await withSoundFiles(fitVoicedLength(await hurried(fitVoicedLength(SceneTimelineSchema.parse({ ...timeline, scenes })), who)), user, who.projectId);
  // every line has its length now: the cuts go back onto the words and acts they belong to, before its sound is laid under them
  const timed = cued.toon ? (await import("../../remotion/toon/plan")).quickCuts(cued) /* (its shots know their words, not times) */ : (await import("../studio/shots")).retimeShots(cued);
  // (clay is filmed phrase by phrase: now that the phrases have their real lengths, each picture is chosen and aimed again)
  let cut = timed; if (timed.template === "clay" && (timed.staging?.shots as { cam?: { lens?: { setup: string } }[] }[] | undefined)?.some((s) => s.cam?.some((k) => k.lens?.setup.startsWith("ph-")))) try { cut = (await import("../studio/shots/phrases")).phrased(timed); } catch (e) { console.warn(`[shots] the pictures stay as they were planned: ${e instanceof Error ? e.message : String(e)}`); }
  return { timeline: await withReelSound(cut, user, who.heard), silentLines };
}
