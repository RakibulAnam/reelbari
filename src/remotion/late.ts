import type * as Creatures from "./creature";
import type * as Overlays from "./overlay/all";
import type * as Packs from "./packs/all";
import { RECIPE_IDS } from "./place/recipes";
import type * as Screens from "./screen/all";
import { need } from "./sports/late";
import type * as Later from "./stage/later";
import type * as Plain from "./stage/plainstaging";

/**
 * Where the stage finds the screens (phones, points of view, camera bodies) and the era and region packs once MainVideo has loaded
 * them (parts.ts): few reels use either, so neither is in the first download. Null: not here, and nothing of the kind is drawn.
 */
let screens: typeof Screens | undefined, packs: typeof Packs | undefined;
export const setScreens = (m: typeof Screens) => { screens = m; };
export const setPacks = (m: typeof Packs) => { packs = m; };
export function screensOf(): typeof Screens | null { if (!screens && typeof window === "undefined") screens = need("./src/remotion/screen/all.ts"); return screens ?? null; }
export function packsOf(): typeof Packs | null { if (!packs && typeof window === "undefined") packs = need("./src/remotion/packs/all.ts"); return packs ?? null; }


// ── the same for the animals of the creature kit, the labels, maps and charts over a picture, and the way from a script nobody directed to a staging ──
let creatures: typeof Creatures | undefined, overlays: typeof Overlays | undefined, plain: typeof Plain | undefined, later: typeof Later | undefined;
export const setCreatures = (m: typeof Creatures) => { creatures = m; };
export const setOverlays = (m: typeof Overlays) => { overlays = m; };
export const setLater = (m: typeof Later) => { later = m; };
export const setPlain = (m: typeof Plain) => { plain = m; };
export function creaturesOf(): typeof Creatures | null { if (!creatures && typeof window === "undefined") creatures = need("./src/remotion/creature/index.ts"); return creatures ?? null; }
export function overlaysOf(): typeof Overlays | null { if (!overlays && typeof window === "undefined") overlays = need("./src/remotion/overlay/all.ts"); return overlays ?? null; }
/** ropes, and things as they are after what was done to them */
export function laterOf(): typeof Later | null { if (!later && typeof window === "undefined") later = need("./src/remotion/stage/later.ts"); return later ?? null; }
export function plainOf(): typeof Plain | null { if (!plain && typeof window === "undefined") plain = need("./src/remotion/stage/plainstaging.ts"); return plain ?? null; }

/** does a set ask for a pack: by name, by a region, or by a place only a pack has (the plain book does not know its id) */
export function namesPack(set: unknown): boolean {
  const s = set as { recipe?: unknown; placeRecipe?: unknown } | null | undefined, raw = s && typeof s === "object" ? s.recipe ?? s.placeRecipe : undefined;
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : { id: raw }; if (o.pack || o.region) return true;
  const id = o.id ?? o.recipe ?? o.place; return typeof id === "string" && !!id.trim() && !RECIPE_IDS.includes(id.trim().toLowerCase().replace(/[\s-]+/g, "_"));
}
