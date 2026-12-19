import { createHash } from "node:crypto";
import { readJson } from "@/lib/body";
import { isDemo } from "@/lib/demo";
import { demoTts } from "@/lib/demo/api";
import { withSoundFiles } from "@/lib/sound/store";
import { fitVoicedLength } from "@/lib/voice/fit";
import { withReelSound } from "@/lib/sound/reel";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getProfile, handleRouteError, HttpError, requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { mapLimit } from "@/lib/limit";
import { spendVoice } from "@/lib/usage";
import { VOICE_BUDGET_MS, silentLine, silentWarning, voiceWithRetry } from "@/lib/voice/reel";
import { synthesize } from "@/lib/tts";
import { SceneTimelineSchema, TTS_PROVIDERS } from "@/remotion/schema";

export const runtime = "nodejs";
export const maxDuration = 300;

const PreviewSchema = z.object({
  text: z.string().trim().min(1).max(300),
  voiceId: z.string().min(1).max(64),
  provider: z.enum(TTS_PROVIDERS).default("edge"),
});
const ProjectSchema = z.object({ projectId: z.string().uuid(), force: z.boolean().default(false) });

/**
 * POST { text, voiceId, provider }  → audio/mpeg (voice preview)
 * POST { projectId, force? }        → synthesizes every scene's voiceover, stores MP3s in
 *                                     Supabase Storage and returns the updated timeline.
 */
export async function POST(req: Request) {
  if (isDemo()) return demoTts(req);
  try {
    const user = await requireUser();
    const body = await readJson(req, 16 * 1024);
    const profile = await getProfile(user.id);

    const preview = PreviewSchema.safeParse(body);
    if (preview.success && !(body && typeof body === "object" && "projectId" in body)) {
      if (preview.data.provider === "openai" && profile.plan === "free") throw new HttpError(403, "Pro voices require a paid pack.");
      await spendVoice(user.id, "voice-preview");
      const result = await synthesize(preview.data.text, preview.data.provider, preview.data.voiceId);
      return new Response(new Uint8Array(result.audio), {
        headers: { "content-type": result.mime, "cache-control": "no-store", "x-audio-duration": String(result.durationSec) },
      });
    }

    const parsed = ProjectSchema.safeParse(body);
    if (!parsed.success) throw new HttpError(400, "Send { projectId } or { text, voiceId }.");

    const supabase = await createClient();
    const { data: project, error } = await supabase.from("projects").select("id,timeline").eq("id", parsed.data.projectId).single();
    if (error || !project) throw new HttpError(404, "Project not found");
    const timeline = SceneTimelineSchema.parse(project.timeline);
    if (timeline.voice.provider === "openai" && profile.plan === "free") {
      throw new HttpError(403, "Pro voices require a paid pack. Switch to a free Edge voice.");
    }

    const admin = createAdminClient();
    // Only lines without a voice are voiced. A line whose words changed lost its audio when the edit was saved
    // (checkEdit), so `force` is accepted for old clients but no longer re-voices finished lines (it was a free
    // way to spend paid voice time in a loop).
    const todo = timeline.scenes.filter((sc) => sc.voiceover.trim() && !sc.audioUrl);
    if (todo.length) await spendVoice(user.id, "voice");
    const deadline = Date.now() + VOICE_BUDGET_MS;
    let silentLines = 0;
    // lines are voiced three at a time; all reels share one gate on the voice service
    const updatedScenes = await mapLimit(timeline.scenes, 3, async (scene) => {
      const text = scene.voiceover.trim();
      if (!text) {
        return { ...scene, audioUrl: null, audioDurationSec: null, words: null };
      }
      if (scene.audioUrl) {
        return scene;
      }
      // Gemini voice acting when configured (designed voice per character / narrator), Edge as the fallback;
      // a line that still fails plays silent with estimated timings, and is voiced again the next time
      const { result, error: voiceErr } = await voiceWithRetry(timeline, scene, deadline);
      if (!result) {
        console.warn("[tts] line falls back to silence:", voiceErr instanceof Error ? voiceErr.message : voiceErr);
        silentLines++;
        return { ...scene, audioUrl: null, ...silentLine(text) };
      }
      const hash = createHash("sha1").update(`${result.ref}:${text}`).digest("hex").slice(0, 12);
      const path = `${user.id}/${project.id}/${scene.id}-${hash}.${result.mime === "audio/wav" ? "wav" : "mp3"}`;
      const { error: upErr } = await admin.storage.from("audio").upload(path, result.audio, { contentType: result.mime, upsert: true });
      if (upErr) {
        console.error("[tts] audio upload failed:", upErr.message);
        silentLines++;
        return { ...scene, audioUrl: null, ...silentLine(text) };
      }
      const { data: pub } = admin.storage.from("audio").getPublicUrl(path);
      return { ...scene, audioUrl: pub.publicUrl, audioDurationSec: Number(result.durationSec.toFixed(3)), words: result.words };
    });

    // the sound effects the analysis designed, synthesised once and stored with the voices
    // the reel is held to its planned length where silent time allows (voice/fit.ts)
    const cued = await withSoundFiles(fitVoicedLength(SceneTimelineSchema.parse({ ...timeline, scenes: updatedScenes })), user.id, project.id);
    // the sound layer (beds, music, contact sounds) is planned now that every line has its length
    const next = await withReelSound(cued, user.id);
    // the voiced timeline is also the current version's (the one whose timeline was on show). Only a stored
    // version is ever replaced: a timeline that matches none is not written into the versions.
    const { data: vrow } = await admin.from("projects").select("versions").eq("id", project.id).eq("user_id", user.id).maybeSingle();
    const list = ((vrow?.versions ?? []) as { n: number; timeline: unknown }[]);
    const was = JSON.stringify(project.timeline);
    const cur = list.find((v) => JSON.stringify(v.timeline) === was);
    const versions = cur ? list.map((v) => (v === cur ? { ...v, timeline: next } : v)) : undefined;
    const { error: saveErr } = await admin.from("projects").update({ timeline: next, ...(versions ? { versions } : {}) }).eq("id", project.id).eq("user_id", user.id);
    if (saveErr) throw new Error(saveErr.message);
    return NextResponse.json({ timeline: next, ...(silentLines ? { silentLines, warning: silentWarning(silentLines) } : {}) });
  } catch (err) {
    return handleRouteError(err);
  }
}
