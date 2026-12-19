import { placePlanForSet } from "../place/contract";
import type { PlacePlan } from "../place/types";
import { installPacks } from "./install";
import { ALL_PACKS } from "./registry";
import { withRegion } from "./regions";

/**
 * The packs at render time (MASTER items 35–36): the stages ask for a set's place through here instead of
 * place/contract.ts directly. A set whose recipe names a pack recipe (`{ id: "court_room" }`), a pack
 * (`{ pack: "tea_garden" }`) or a region (`{ region: "sylhet_hills" }`) installs the packs first, so the recipe id
 * is known, and gets its region overlay. Every other set goes straight to placePlanForSet exactly as before, and
 * nothing is installed: an old reel (or a process such as check:place that pins the recipe count) never sees a pack.
 * Never throws.
 */

const PACK_RECIPES = new Set(ALL_PACKS.flatMap((p) => p.places.map((r) => r.id)));
const regioned = new WeakMap<PlacePlan, Map<string, PlacePlan>>();

const norm = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase().replace(/[\s-]+/g, "_") : "");

/** what a set's recipe says about packs: a pack recipe id, a pack id, a region (each may be absent) */
export function packSpecOf(set: unknown): { recipe?: string; pack?: string; region?: string } | null {
  try {
    if (!set || typeof set !== "object") return null;
    const raw = (set as { recipe?: unknown; placeRecipe?: unknown }).recipe ?? (set as { placeRecipe?: unknown }).placeRecipe;
    if (typeof raw === "string") { const id = norm(raw); return PACK_RECIPES.has(id) ? { recipe: id } : null; }
    if (!raw || typeof raw !== "object") return null;
    const o = raw as Record<string, unknown>;
    const id = norm(o.id ?? o.recipe ?? o.place);
    const out: { recipe?: string; pack?: string; region?: string } = {};
    if (PACK_RECIPES.has(id)) out.recipe = id;
    if (typeof o.pack === "string" && o.pack.trim()) out.pack = norm(o.pack);
    if (typeof o.region === "string" && o.region.trim()) out.region = o.region.trim().slice(0, 60);
    return out.recipe || out.pack || out.region ? out : null;
  } catch { return null; }
}

/** placePlanForSet with packs in play: installs them only for a set that names one, then bends it to its region */
export function packPlacePlanForSet(set: unknown, opts: { seed?: number; index?: number; style?: string } = {}): PlacePlan | undefined {
  const spec = packSpecOf(set);
  if (spec) installPacks();
  let plan: PlacePlan | undefined;
  try { plan = placePlanForSet(set, opts); } catch { plan = undefined; }
  if (!plan || !spec?.region) return plan;
  try {
    let byRegion = regioned.get(plan);
    if (!byRegion) { byRegion = new Map(); regioned.set(plan, byRegion); }
    const hit = byRegion.get(spec.region);
    if (hit) return hit;
    const out = withRegion(plan, spec.region);
    byRegion.set(spec.region, out);
    return out;
  } catch { return plan; }
}
