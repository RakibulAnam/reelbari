import { BANGLA_PACKS } from "./bangla";
import type { Pack } from "./types";
import { WORLD_PACKS } from "./world";

/**
 * The pack list and the questions asked of it (pure data; nothing here registers or draws). install.ts puts the
 * packs' records into the place, look and prop catalogues; this file only answers "which pack is this?".
 */
export const ALL_PACKS: Pack[] = [...BANGLA_PACKS, ...WORLD_PACKS];
export const PACK_IDS = ALL_PACKS.map((p) => p.id);
const BY_ID = new Map(ALL_PACKS.map((p) => [p.id, p]));
export const packOf = (id: unknown): Pack | undefined => (typeof id === "string" ? BY_ID.get(id.trim().toLowerCase().replace(/[\s-]+/g, "_")) : undefined);
/** the pack a place recipe belongs to */
export const packOfRecipe = (recipeId: unknown): Pack | undefined => (typeof recipeId === "string" ? ALL_PACKS.find((p) => p.places.some((r) => r.id === recipeId)) : undefined);
/** the packs that belong to an era key (several packs may share one: medieval Europe and a future castle do not) */
export const packsOfEra = (era: unknown): Pack[] => (typeof era === "string" ? ALL_PACKS.filter((p) => p.era === era.trim().toLowerCase()) : []);

const isAscii = (s: string) => /^[\x00-\x7f]+$/.test(s);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const has = (t: string, w: string) => (isAscii(w) ? new RegExp(`(^|[^a-z0-9])${esc(w)}([^a-z0-9]|$)`, "i").test(t) : t.includes(w));

/** The pack some words describe ("a 1920s detective in the rain", "চা বাগানের সকাল"), with a score (0: none). */
export function matchPack(text: unknown): { pack: Pack | undefined; score: number } {
  const t = typeof text === "string" ? text.toLowerCase() : "";
  if (!t.trim()) return { pack: undefined, score: 0 };
  let best: Pack | undefined, score = 0;
  for (const p of ALL_PACKS) {
    let s = 0;
    for (const w of [...p.words, ...p.places.flatMap((r) => r.words)]) if (has(t, w.toLowerCase())) s += w.length + (w.includes(" ") ? 4 : 0);
    if (s > score) { score = s; best = p; }
  }
  return { pack: best, score };
}

/** Every pack as a line for the director's prompt: id, names, era, its place recipes and review state. */
export function packMenu(): { id: string; en: string; bn: string; era: string; places: string[]; review: string; says: string }[] {
  return ALL_PACKS.map((p) => ({ id: p.id, en: p.name.en, bn: p.name.bn, era: p.era, places: p.places.map((r) => r.id), review: p.review.status === "pending" ? "reviewer sign-off pending" : p.review.status, says: p.says }));
}
