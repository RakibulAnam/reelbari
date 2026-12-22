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
import { fitVoicedLength } from "./fit";
import { VoiceDayLimit } from "./gemini";
import { voiceTogether } from "./index";
import { silentLine, VOICE_BUDGET_MS, voiceWithRetry, type VoicedScene } from "./reel";

/** a line that has its recording: kept with the job as soon as it is stored, so it is never paid for twice */
export type SavedLine = { audioUrl: string; audioDurationSec: number; words: SceneTimeline["scenes"][number]["words"] };
export type SavedLines = Record<string, SavedLine>;
const sha = (s: string, n: number) => createHash("sha1").update(s).digest("hex").slice(0, n);
export const lineKey = (sceneId: string, text: string) => `${sceneId}:${sha(text, 12)}`;

const isSilentFile = (url: string | null | undefined) => !!url?.endsWith("voice-silence.mp4");
/** The lines still without a recording. */
export const unvoiced = (t: SceneTimeline) => t.scenes.filter((s) => s.voiceover.trim() && (!s.audioUrl || isSilentFile(s.audioUrl)));

async function store(userId: string, projectId: string, sceneId: string, text: string, r: VoicedScene): Promise<SavedLine> {
  const ext = r.mime === "audio/wav" ? "wav" : "mp3", name = `${sceneId}-${sha(`${r.ref}:${text}`, 12)}.${ext}`;
  let audioUrl: string;
  if (isDemo()) {
    const dir = path.join(process.cwd(), "public", "demo", "audio", projectId);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, name), r.audio);
    audioUrl = `${env.appUrl()}/demo/audio/${projectId}/${name}`;
  } else {
    const bucket = createAdminClient().storage.from("audio"), file = `${userId}/${projectId}/${name}`;
    const { error } = await bucket.upload(file, r.audio, { contentType: r.mime, upsert: true });
    if (error) throw new Error(`audio upload failed: ${error.message}`);
    audioUrl = bucket.getPublicUrl(file).data.publicUrl;
  }
  return { audioUrl, audioDurationSec: Number(r.durationSec.toFixed(3)), words: r.words };
}

/**
 * Records a reel's lines and plans its sound: Gemini voice acting when configured, Edge as the fallback; a line that
 * still fails plays silent with estimated timings and is voiced again the next time. Lines in `saved` are used as they
 * are; `onLine` is told after each line, with everything recorded so far. Throws only VoiceDayLimit (the rest waits for
 * tomorrow, `saved` has what is done).
 */
export async function recordReel(timeline: SceneTimeline, who: { userId: string; projectId: string }, saved: SavedLines = {}, onLine?: (done: number, total: number, saved: SavedLines) => void | Promise<void>): Promise<{ timeline: SceneTimeline; silentLines: number }> {
  const lines: SavedLines = { ...saved }, deadline = Date.now() + VOICE_BUDGET_MS;
  const todo = unvoiced(timeline).filter((s) => !lines[lineKey(s.id, s.voiceover.trim())]);
  const total = unvoiced(timeline).length;
  let silentLines = 0, done = total - todo.length;
  let limit: VoiceDayLimit | null = null;
  const together = todo.length > 1 ? await voiceTogether(timeline, todo) : new Map<string, VoicedScene>();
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
  // the reel is held to its planned length where silent time allows (voice/fit.ts), then the story's own sound effects
  // are made, then the sound layer (beds, music, contact sounds) is planned, now that every line has its length
  const cued = await withSoundFiles(fitVoicedLength(SceneTimelineSchema.parse({ ...timeline, scenes })), user, who.projectId);
  return { timeline: await withReelSound(cued, user), silentLines };
}
