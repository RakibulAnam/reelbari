import "server-only";
import path from "node:path";
import type { SceneTimeline } from "../../remotion/schema";
import type { SoundMix } from "../../remotion/sound/mix";
import type { SoundPlan } from "../../remotion/stage/types";
import { isDemo } from "../demo";
import { env } from "../env";
import { createAdminClient } from "../supabase/admin";
import { fillMix, loadManifestFile, writeMixFiles } from "./files";
import { planReelSound, type PlanOpts } from "./plan";

/**
 * The server step that makes a reel's sound (MASTER item 11): plan it, render every sound it needs (once: files are
 * keyed by recipe), store them, and return the mix the SoundLayer plays. The demo keeps files in
 * public/sound-cache; the hosted app stores them in the Supabase "audio" bucket under the user, so the same rain
 * bed or punch is shared by all of that user's reels. Never throws: on any failure the mix comes back with the
 * sounds it could make, and `flags` say what is missing.
 */
export async function withSoundBank(timeline: SceneTimeline, userId: string, opts: PlanOpts = {}): Promise<SoundMix> {
  const { mix, refs } = planReelSound(timeline, opts);
  if (!mix.enabled) return mix;
  const notes: string[] = [];
  const manifest = await loadManifestFile(undefined, notes);
  const st = timeline.staging as { sound?: SoundPlan } | undefined;
  const tier = st?.sound?.tier;
  const base = env.appUrl();
  const publicUrl = (file: string) => `${base}/${file}`;
  try {
    if (isDemo()) {
      const out = await writeMixFiles(mix, refs, path.join(process.cwd(), "public", "sound-cache"), `${base}/sound-cache`, { manifest, tier, publicUrl });
      return { ...out, flags: [...out.flags, ...notes].slice(0, 50) };
    }
    const admin = createAdminClient();
    const dir = `${userId}/sound`;
    const { data: listed } = await admin.storage.from("audio").list(dir, { limit: 1000 });
    const have = new Set((listed ?? []).map((f) => f.name));
    const out = await fillMix(mix, refs, {
      manifest, tier, publicUrl,
      has: async (key) => have.has(`${key}.wav`),
      urlOf: (key) => admin.storage.from("audio").getPublicUrl(`${dir}/${key}.wav`).data.publicUrl,
      put: async (key, wav) => {
        const { error } = await admin.storage.from("audio").upload(`${dir}/${key}.wav`, wav, { contentType: "audio/wav", upsert: true });
        if (error) console.error("[sound] upload failed:", error.message);
        return !error;
      },
    });
    return { ...out, flags: [...out.flags, ...notes].slice(0, 50) };
  } catch (e) {
    console.error("[sound] bank failed:", e instanceof Error ? e.message : e);
    return { ...mix, flags: [...mix.flags, "the sound bank failed; the reel plays without its new sound layer"] };
  }
}
