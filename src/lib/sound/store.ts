import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { SceneTimelineSchema, type SceneTimeline } from "../../remotion/schema";
import { isDemo } from "../demo";
import { env } from "../env";
import { createAdminClient } from "../supabase/admin";
import { cueKey, synthCue, toWav } from "./synth";

/** The demo's sound-cue folder is capped (least recently used first): it sits under public/ and grew without end. */
const DEMO_SFX_MAX_FILES = Number(process.env.DEMO_SFX_MAX_FILES) || 600;

async function pruneDemoSfx(dir: string) {
  const names = (await fs.readdir(dir).catch(() => [] as string[])).filter((n) => n.endsWith(".wav"));
  if (names.length <= DEMO_SFX_MAX_FILES) return;
  const stats = await Promise.all(names.map(async (n) => ({ n, t: (await fs.stat(path.join(dir, n)).catch(() => null))?.mtimeMs ?? 0 })));
  stats.sort((a, b) => a.t - b.t);
  for (const { n } of stats.slice(0, names.length - DEMO_SFX_MAX_FILES)) await fs.rm(path.join(dir, n), { force: true }).catch(() => undefined);
}

/** cue files known to be in storage (this process): a hit skips the storage request too; capped, oldest out */
const STORED: Set<string> = ((globalThis as { __storedCues?: Set<string> }).__storedCues ??= new Set());
async function isStored(admin: ReturnType<typeof createAdminClient>, userId: string, key: string): Promise<boolean> {
  const file = `${userId}/sfx/${key}.wav`;
  if (STORED.has(file)) return true;
  const { data, error } = await admin.storage.from("audio").list(`${userId}/sfx`, { search: `${key}.wav`, limit: 1 });
  // a failed check is "not known": the upload below still treats an existing file as the one we want
  if (error || !data?.some((f) => f.name === `${key}.wav`)) return false;
  STORED.add(file);
  while (STORED.size > 5000) { const first = STORED.values().next().value; if (first === undefined) break; STORED.delete(first); }
  return true;
}

/**
 * Synthesises every sound cue that has no file yet and stores it next to the voices (the demo keeps them in
 * public/demo/sfx). Runs in the voice step, so a reel's sounds are ready when its voices are. A cue's file is named by
 * its recipe (cueKey), so one already made is reused, not synthesised and written again: in the demo it is only
 * touched (the folder is pruned least recently used first); in production it is stored once per user, not per project.
 */
export async function withSoundFiles(timeline: SceneTimeline, userId: string, projectId: string): Promise<SceneTimeline> {
  void projectId;
  const made = new Map<string, string>();
  const scenes = [];
  let wrote = false;
  const dir = path.join(process.cwd(), "public", "demo", "sfx");
  for (const scene of timeline.scenes) {
    const sounds = [];
    for (const cue of scene.sounds ?? []) {
      if (cue.url || !cue.layers.length) { sounds.push(cue); continue; }
      const key = cueKey(cue);
      let url = made.get(key);
      if (!url) {
        if (isDemo()) {
          const file = path.join(dir, `${key}.wav`);
          const now = new Date();
          if (await fs.utimes(file, now, now).then(() => true, () => false)) { /* made before: reused */ }
          else {
            await fs.mkdir(dir, { recursive: true });
            await fs.writeFile(file, toWav(synthCue(cue)));
            wrote = true;
          }
          url = `${env.appUrl()}/demo/sfx/${key}.wav`;
        } else {
          const admin = createAdminClient();
          const file = `${userId}/sfx/${key}.wav`;
          // a cue already stored is neither synthesised nor uploaded again (checked once, then remembered here)
          if (!(await isStored(admin, userId, key))) {
            // the same recipe makes the same file: an upload refused because it exists is the file we want
            const { error } = await admin.storage.from("audio").upload(file, toWav(synthCue(cue)), { contentType: "audio/wav", upsert: false });
            if (error && !/exists|duplicate|409/i.test(`${error.message} ${(error as { statusCode?: string }).statusCode ?? ""}`)) { console.error("[sound] upload failed:", error.message); sounds.push(cue); continue; }
            STORED.add(file);
          }
          url = admin.storage.from("audio").getPublicUrl(file).data.publicUrl;
        }
        made.set(key, url);
      }
      sounds.push({ ...cue, url });
    }
    scenes.push({ ...scene, sounds });
  }
  if (wrote) await pruneDemoSfx(dir);
  return SceneTimelineSchema.parse({ ...timeline, scenes });
}
