import "server-only";
import path from "node:path";
import type { SceneTimeline } from "../../remotion/schema";
import { soundKey, type SoundMix } from "../../remotion/sound/mix";
import type { SoundPlan } from "../../remotion/stage/types";
import { isDemo } from "../demo";
import { env } from "../env";
import { createAdminClient } from "../supabase/admin";
import { fillMix, loadManifestFile } from "./files";
import { wavToMp3 } from "../ffmpeg";
import fs from "node:fs/promises";
import { planReelSound, type PlanOpts } from "./plan";
import { trackFor } from "./tracks";

/**
 * The server step that makes a reel's sound (MASTER item 11): plan it, render every sound it needs (once: files are
 * keyed by recipe), store them, and return the mix the SoundLayer plays. The demo keeps files in .sound-cache (outside
 * public/, served by /sounds/[file], held to SOUND_CACHE_MAX_MB with least-recently-used files removed first); the
 * hosted app stores them in the Supabase "audio" bucket under the user, so the same rain bed or punch is shared by all
 * of that user's reels. Sounds are stored as MP3 (a tenth of a WAV) when ffmpeg can encode them. Never throws: on any
 * failure the mix comes back with the sounds it could make, and `flags` say what is missing.
 */
export async function withSoundBank(timeline: SceneTimeline, userId: string, opts: PlanOpts & { /** the music of this customer's last reels, newest first */ heard?: readonly string[] } = {}): Promise<SoundMix> {
  const plan = planReelSound(timeline, opts);
  let { mix, refs } = plan;
  if (!mix.enabled) return mix;
  const notes: string[] = [];
  const manifest = await loadManifestFile(undefined, notes);
  const st = timeline.staging as { sound?: SoundPlan } | undefined;
  const tier = st?.sound?.tier;
  const base = env.appUrl();
  const publicUrl = (file: string) => `${base}/${file}`;
  // a toon reel plays a real recording from the app's own library; the computed music is only made when there is none
  const track = timeline.toon && mix.music ? trackFor(mix.music.ref.mood, timeline, opts.heard) : null;
  if (track && mix.music) { const { key } = mix.music; mix = { ...mix, music: { ...mix.music, url: publicUrl(track.file) } }; refs = refs.filter((r) => soundKey(r) !== key); }
  // the extension each stored key has (mp3 when it could be encoded, else wav)
  const ext = new Map<string, "mp3" | "wav">();
  const encode = async (key: string, raw: Uint8Array): Promise<{ body: Buffer; ext: "mp3" | "wav" }> => {
    const wav = Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength);
    const mp3 = await wavToMp3(wav, key.startsWith("sfx-") ? 112 : 128);
    const e = mp3 ? "mp3" : "wav";
    ext.set(key, e);
    return { body: mp3 ?? wav, ext: e };
  };
  try {
    if (isDemo()) {
      const dir = soundCacheDir();
      await fs.mkdir(dir, { recursive: true });
      const out = await fillMix(mix, refs, {
        manifest, tier, publicUrl,
        has: async (key) => {
          for (const e of ["mp3", "wav"] as const) {
            const f = path.join(dir, `${key}.${e}`);
            // a hit is "used": its time is renewed, so the least recently used files are the ones removed
            if (await fs.access(f).then(() => true, () => false)) { ext.set(key, e); const now = new Date(); await fs.utimes(f, now, now).catch(() => undefined); return true; }
          }
          return false;
        },
        urlOf: (key) => `${base}/sounds/${key}.${ext.get(key) ?? "mp3"}`,
        put: async (key, wav) => { const { body, ext: e } = await encode(key, wav); return fs.writeFile(path.join(dir, `${key}.${e}`), body).then(() => true, () => false); },
      });
      void pruneSoundCache(dir).then(() => pruneLegacySounds());
      return { ...out, flags: [...out.flags, ...notes].slice(0, 50) };
    }
    const admin = createAdminClient();
    const bucket = admin.storage.from("audio");
    const dir = `${userId}/sound`;
    const out = await fillMix(mix, refs, {
      manifest, tier, publicUrl,
      // one key at a time (a listing stops at 1000 files, and every miss then re-rendered and re-uploaded)
      has: async (key) => {
        for (const e of ["mp3", "wav"] as const) {
          const { data } = await bucket.exists(`${dir}/${key}.${e}`).catch(() => ({ data: false }));
          if (data) { ext.set(key, e); return true; }
        }
        return false;
      },
      urlOf: (key) => bucket.getPublicUrl(`${dir}/${key}.${ext.get(key) ?? "mp3"}`).data.publicUrl,
      put: async (key, wav) => {
        const { body, ext: e } = await encode(key, wav);
        const { error } = await bucket.upload(`${dir}/${key}.${e}`, body, { contentType: e === "mp3" ? "audio/mpeg" : "audio/wav", upsert: true });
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

/** Where the demo's sound files live: outside public/, so Next's file tracing never copies them into a build. */
export const soundCacheDir = () => path.join(process.cwd(), ".sound-cache");

const pruning = new Set<string>();
/** Holds the demo sound cache to SOUND_CACHE_MAX_MB (default 300): the least recently used files go first. */
export async function pruneSoundCache(dir = soundCacheDir(), maxBytes = (Number(process.env.SOUND_CACHE_MAX_MB) || 300) * 1024 * 1024): Promise<{ removed: number; bytes: number }> {
  if (pruning.has(dir)) return { removed: 0, bytes: 0 };
  pruning.add(dir);
  try {
    const names = await fs.readdir(dir).catch(() => [] as string[]);
    const files = (await Promise.all(names.filter((n) => /\.(mp3|wav)$/.test(n)).map(async (n) => {
      const st = await fs.stat(path.join(dir, n)).catch(() => null);
      return st ? { n, size: st.size, used: st.mtimeMs } : null;
    }))).filter((x): x is { n: string; size: number; used: number } => !!x);
    let total = files.reduce((a, f) => a + f.size, 0);
    let removed = 0;
    // keep anything used in the last hour (a reel being made right now)
    const recent = Date.now() - 3600_000;
    for (const f of files.sort((a, b) => a.used - b.used)) {
      if (total <= maxBytes) break;
      if (f.used > recent) continue;
      await fs.rm(path.join(dir, f.n), { force: true }).catch(() => undefined);
      total -= f.size; removed++;
    }
    return { removed, bytes: total };
  } finally { pruning.delete(dir); }
}

/**
 * public/sound-cache is where these files lived before (reels made then still play from it, and nothing is written to
 * it any more). It gets a cap of its own, oldest first, but only once SOUND_CACHE_LEGACY_MAX_MB is set: a file removed
 * here goes silent in the reels that use it, so that is the owner's decision.
 */
export async function pruneLegacySounds(dir = path.join(process.cwd(), "public", "sound-cache"), mb = process.env.SOUND_CACHE_LEGACY_MAX_MB): Promise<{ removed: number; bytes: number } | null> {
  const max = Number(mb);
  return mb?.trim() && Number.isFinite(max) && max >= 0 ? pruneSoundCache(dir, max * 1024 * 1024) : null;
}
