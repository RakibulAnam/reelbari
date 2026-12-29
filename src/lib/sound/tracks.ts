import { readManifest, type RecordedSound } from "./recorded";
import raw from "./tracks.json";

/**
 * The app's own music: recordings the owner listened to and chose, three for each mood, each with its CC0 receipt
 * (tracks.json) and its file in public/sound/music (74 s, longer than any reel, all equally loud). To add one: put the
 * file there and its receipt in the list.
 */
export const TRACKS: readonly RecordedSound[] = readManifest(raw).filter((t) => t.ok);
/** a mood we have no recordings for plays the nearest one */
const NEAR: Record<string, string> = { lofi: "warm", chill: "warm", romantic: "warm", upbeat_pop: "comic", hype: "heroic", cinematic: "heroic" };

type Reel = { scenes: readonly { voiceover?: string }[]; soundMix?: unknown };
/**
 * The recording a reel plays. A reel made again keeps the one it has while its mood stays; a new one gets what this
 * customer has not heard, or heard longest ago (`heard`: the files of their last reels, newest first).
 */
export function trackFor(mood: string, reel: Reel, heard: readonly string[] = [], tracks = TRACKS): RecordedSound | null {
  const fit = tracks.filter((t) => t.replaces === `music:${NEAR[mood] ?? mood}`);
  if (!fit.length) return null;
  const now = (reel.soundMix as { music?: { url?: unknown } } | undefined)?.music?.url;
  const kept = typeof now === "string" ? fit.find((t) => now.endsWith(`/${t.file}`)) : undefined;
  if (kept) return kept;
  let h = 7; for (const c of reel.scenes.map((s) => s.voiceover ?? "").join("|")) h = (h * 31 + c.codePointAt(0)!) >>> 0;
  const ago = (t: RecordedSound) => { const i = heard.findIndex((u) => u.endsWith(`/${t.file}`)); return i < 0 ? Infinity : i; };
  const most = Math.max(...fit.map(ago)), best = fit.filter((t) => ago(t) === most);
  return best[h % best.length];
}
