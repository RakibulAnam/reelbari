import type * as Packs from "./packs/all";
import { RECIPE_IDS } from "./place/recipes";
import type * as Screens from "./screen/all";
import { need } from "./sports/late";

/**
 * Where the stage finds the screens (phones, points of view, camera bodies) and the era and region packs once MainVideo has loaded
 * them (parts.ts): few reels use either, so neither is in the first download. Null: not here, and nothing of the kind is drawn.
 */
let screens: typeof Screens | undefined, packs: typeof Packs | undefined;
export const setScreens = (m: typeof Screens) => { screens = m; };
export const setPacks = (m: typeof Packs) => { packs = m; };
export function screensOf(): typeof Screens | null { if (!screens && typeof window === "undefined") screens = need("./src/remotion/screen/all.ts"); return screens ?? null; }
export function packsOf(): typeof Packs | null { if (!packs && typeof window === "undefined") packs = need("./src/remotion/packs/all.ts"); return packs ?? null; }

/** does a set ask for a pack: by name, by a region, or by a place only a pack has (the plain book does not know its id) */
export function namesPack(set: unknown): boolean {
  const s = set as { recipe?: unknown; placeRecipe?: unknown } | null | undefined, raw = s && typeof s === "object" ? s.recipe ?? s.placeRecipe : undefined;
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : { id: raw }; if (o.pack || o.region) return true;
  const id = o.id ?? o.recipe ?? o.place; return typeof id === "string" && !!id.trim() && !RECIPE_IDS.includes(id.trim().toLowerCase().replace(/[\s-]+/g, "_"));
}
