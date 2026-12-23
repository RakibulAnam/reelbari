// STUB: only the defaults; `reader` finds the country in the words
import type { StoryWorld } from "./types";
export type { Country, StoryWorld } from "./types";

/**
 * The story's world. Order: script words, user, analysis, default (bn = "bd", en = "xx", nowhere named). An English reel
 * that was staged before there were worlds stays "bd", so it does not change.
 */
export function worldOf(t: { language: string; staging?: unknown; script?: { world?: StoryWorld } | null }, _words?: string, user?: Partial<StoryWorld>): StoryWorld {
  const had = t.script?.world;
  if (had) return had;
  const bn = t.language === "bn";
  return { country: bn || t.staging ? "bd" : "xx", setting: "none", year: 2026, means: "modest", signLang: bn ? "bn" : "en", kind: "real", from: user?.country ? "user" : "default", ...user };
}
