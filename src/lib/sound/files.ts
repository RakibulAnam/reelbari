import { ownSounds } from "./plan";
import fs from "node:fs/promises";
import path from "node:path";
import { soundKey, type SoundMix, type SoundRef } from "../../remotion/sound/mix";
import { toWav } from "./dsp";
import { readManifest, resolveSound, type RecordedSound } from "./recorded";
import { renderRef } from "./render";

/**
 * Writes a mix's sounds as WAV files into a folder and fills the mix's URLs (MASTER item 11). Used by scripts, the
 * demo and local renders; the hosted app goes through bank.ts, which stores the same bytes in Supabase. A file
 * that already exists is not rendered again (the key is a hash of the recipe, so it cannot be stale).
 *
 * Recorded tier: when the staging asks for recordings (`sound.tier.contact` / `.beds` = "recorded") and the
 * manifest has a usable one, its file is used instead; otherwise the procedural sound plays and the mix's `flags`
 * say why (`procedural_flagged`), or the sound is left out (`silent`).
 */
export type BankOpts = {
  /** how a stored key becomes a URL the renderer can fetch ("https://app/sound-cache/<key>.wav") */
  urlOf: (key: string) => string;
  /** how a recorded file's path (under public/) becomes a URL */
  publicUrl?: (file: string) => string;
  manifest?: readonly RecordedSound[];
  tier?: { contact?: "procedural" | "recorded" | "owned_music"; beds?: "procedural" | "recorded" | "owned_music"; fallback?: "procedural" | "procedural_flagged" | "silent" };
  /** store bytes under a key; returns false when storing failed (the sound is then left out) */
  put: (key: string, wav: Uint8Array) => Promise<boolean>;
  /** true when the key is already stored */
  has?: (key: string) => Promise<boolean>;
};

/** Renders (or finds) every ref and returns the mix with its URLs and bank filled. Never throws. */
export async function fillMix(mix: SoundMix, refs: readonly SoundRef[], o: BankOpts): Promise<SoundMix> {
  if (!mix.enabled) return mix;
  const bank: Record<string, string> = { ...mix.bank };
  const flags = [...mix.flags];
  for (const ref of refs) {
    const want = ref.kind === "bed" ? o.tier?.beds : ref.kind === "sfx" ? o.tier?.contact : undefined;
    const name = ref.kind === "bed" ? `bed:${ref.id}` : ref.kind === "music" ? `music:${ref.mood}` : ref.id;
    const r = resolveSound(name, want === "owned_music" ? undefined : want, o.manifest ?? [], o.tier?.fallback ?? "procedural_flagged");
    const key = soundKey(ref);
    try {
      if (r.tier === "silent") { flags.push(`${name}: left out (${r.why})`); continue; }
      if (r.tier === "recorded") {
        const f = r.entry.file;
        bank[key] = /^https:\/\//i.test(f) ? f : (o.publicUrl ?? ((p) => `/${p}`))(f.replace(/^\/+/, ""));
        continue;
      }
      if (r.flagged) flags.push(`${name}: procedural (${r.why})`);
      if (!(o.has && (await o.has(key)))) {
        const out = renderRef(ref);
        if (!(await o.put(key, toWav(out.samples, out.rate)))) { flags.push(`${name}: could not be stored`); continue; }
      }
      bank[key] = o.urlOf(key);
    } catch (e) {
      flags.push(`${name}: ${e instanceof Error ? e.message : "failed"}`);
    }
  }
  return {
    ...mix,
    bank: ownSounds(bank, mix), // a style's own steps, hits and falls stand in for the common ones
    flags: [...new Set(flags)].slice(0, 50),
    beds: mix.beds.map((b) => ({ ...b, ...(bank[b.key] ? { url: bank[b.key] } : {}) })),
    ...(mix.music ? { music: { ...mix.music, ...(bank[mix.music.key] ? { url: bank[mix.music.key] } : {}) } } : {}),
    hits: mix.hits.map((h) => ({ ...h, ...(bank[h.key] ? { url: bank[h.key] } : {}) })),
  };
}

/** Writes a mix's sounds into `dir` (created if missing) as `<key>.wav`, with URLs `${urlBase}/<key>.wav`. */
export async function writeMixFiles(mix: SoundMix, refs: readonly SoundRef[], dir: string, urlBase: string, extra: Partial<BankOpts> = {}): Promise<SoundMix> {
  await fs.mkdir(dir, { recursive: true }).catch(() => undefined);
  const file = (key: string) => path.join(dir, `${key}.wav`);
  return fillMix(mix, refs, {
    urlOf: (key) => `${urlBase.replace(/\/+$/, "")}/${key}.wav`,
    has: async (key) => fs.access(file(key)).then(() => true, () => false),
    put: async (key, wav) => fs.writeFile(file(key), wav).then(() => true, () => false),
    ...extra,
  });
}

/** Reads a recorded-tier manifest from disk (public/sound/recorded/manifest.json by default); missing is empty. */
export async function loadManifestFile(file = path.join(process.cwd(), "public", "sound", "recorded", "manifest.json"), notes: string[] = []): Promise<RecordedSound[]> {
  try { return readManifest(JSON.parse(await fs.readFile(file, "utf8")), notes); }
  catch (e) { if ((e as { code?: string }).code !== "ENOENT") notes.push(`sound: the manifest could not be read (${e instanceof Error ? e.message : "?"})`); return []; }
}
