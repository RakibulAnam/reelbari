import { createHash } from "node:crypto";
import { isDemo } from "@/lib/demo";
import { demoTts } from "@/lib/demo/api";
import { withSoundFiles } from "@/lib/sound/store";
import { withReelSound } from "@/lib/sound/reel";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getProfile, handleRouteError, HttpError, requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { voiceScene } from "@/lib/voice";
import { gate, mapLimit } from "@/lib/limit";
import { synthesize } from "@/lib/tts";
import { SceneTimelineSchema, TTS_PROVIDERS } from "@/remotion/schema";

export const runtime = "nodejs";
export const maxDuration = 120;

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
    const body = await req.json().catch(() => null);
    const profile = await getProfile(user.id);

    const preview = PreviewSchema.safeParse(body);
    if (preview.success && !(body && typeof body === "object" && "projectId" in body)) {
      if (preview.data.provider === "openai" && profile.plan === "free") throw new HttpError(403, "Pro voices require a paid pack.");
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
    // lines are voiced three at a time; all reels share one gate on the voice service
    const updatedScenes = await mapLimit(timeline.scenes, 3, async (scene) => {
      const text = scene.voiceover.trim();
      if (!text) {
        return { ...scene, audioUrl: null, audioDurationSec: null, words: null };
      }
      if (scene.audioUrl && !parsed.data.force) {
        return scene;
      }
      // Gemini voice acting when configured (designed voice per character / narrator), Edge as the fallback
      // a voice service that stalls must not hold the reel: each line gets 25 s, and three tries
      let result: Awaited<ReturnType<typeof voiceScene>> | null = null, lastErr: unknown;
      for (let attempt = 0; attempt < 3 && !result; attempt++) {
        try { result = await Promise.race([gate("voice", Number(process.env.VOICE_CONCURRENCY) || 12, () => voiceScene(timeline, scene)), new Promise<never>((_, rej) => setTimeout(() => rej(new Error("the voice service did not answer in 40 s")), 40_000))]); } catch (e) { lastErr = e; }
      }
      if (!result) throw lastErr;
      const hash = createHash("sha1").update(`${result.ref}:${text}`).digest("hex").slice(0, 12);
      const path = `${user.id}/${project.id}/${scene.id}-${hash}.${result.mime === "audio/wav" ? "wav" : "mp3"}`;
      const { error: upErr } = await admin.storage.from("audio").upload(path, result.audio, { contentType: result.mime, upsert: true });
      if (upErr) throw new Error(`Audio upload failed: ${upErr.message}`);
      const { data: pub } = admin.storage.from("audio").getPublicUrl(path);
      return { ...scene, audioUrl: pub.publicUrl, audioDurationSec: Number(result.durationSec.toFixed(3)), words: result.words };
    });

    // the sound effects the analysis designed, synthesised once and stored with the voices
    const cued = await withSoundFiles(SceneTimelineSchema.parse({ ...timeline, scenes: updatedScenes }), user.id, project.id);
    // the sound layer (beds, music, contact sounds) is planned now that every line has its length
    const next = await withReelSound(cued, user.id);
    // the voiced timeline is also the current version's (the one whose timeline was on show)
    const { data: vrow } = await supabase.from("projects").select("versions").eq("id", project.id).maybeSingle();
    const list = ((vrow?.versions ?? []) as { n: number; timeline: unknown }[]);
    const was = JSON.stringify(project.timeline);
    const cur = list.find((v) => JSON.stringify(v.timeline) === was) ?? list.at(-1);
    const versions = cur ? list.map((v) => (v === cur ? { ...v, timeline: next } : v)) : undefined;
    const { error: saveErr } = await supabase.from("projects").update({ timeline: next, ...(versions ? { versions } : {}) }).eq("id", project.id);
    if (saveErr) throw new Error(saveErr.message);
    return NextResponse.json({ timeline: next });
  } catch (err) {
    return handleRouteError(err);
  }
}
