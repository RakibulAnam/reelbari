import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { SceneTimelineSchema, type SceneTimeline } from "../../remotion/schema";
import { isDemo } from "../demo";
import { env } from "../env";
import { createAdminClient } from "../supabase/admin";
import { cueKey, synthCue, toWav } from "./synth";

/**
 * Synthesises every sound cue that has no file yet and stores it next to the voices (the demo keeps them in
 * public/demo/sfx). Runs in the voice step, so a reel's sounds are ready when its voices are.
 */
export async function withSoundFiles(timeline: SceneTimeline, userId: string, projectId: string): Promise<SceneTimeline> {
  const made = new Map<string, string>();
  const scenes = [];
  for (const scene of timeline.scenes) {
    const sounds = [];
    for (const cue of scene.sounds ?? []) {
      if (cue.url || !cue.layers.length) { sounds.push(cue); continue; }
      const key = cueKey(cue);
      let url = made.get(key);
      if (!url) {
        const wav = toWav(synthCue(cue));
        if (isDemo()) {
          const dir = path.join(process.cwd(), "public", "demo", "sfx");
          await fs.mkdir(dir, { recursive: true });
          await fs.writeFile(path.join(dir, `${key}.wav`), wav);
          url = `${env.appUrl()}/demo/sfx/${key}.wav`;
        } else {
          const admin = createAdminClient();
          const file = `${userId}/${projectId}/sfx-${key}.wav`;
          const { error } = await admin.storage.from("audio").upload(file, wav, { contentType: "audio/wav", upsert: true });
          if (error) { console.error("[sound] upload failed:", error.message); sounds.push(cue); continue; }
          url = admin.storage.from("audio").getPublicUrl(file).data.publicUrl;
        }
        made.set(key, url);
      }
      sounds.push({ ...cue, url });
    }
    scenes.push({ ...scene, sounds });
  }
  return SceneTimelineSchema.parse({ ...timeline, scenes });
}
