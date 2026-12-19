import { placeFor, type PlaceOpts } from "../place";
import type { PlacePlan } from "../place/types";
import { installPacks } from "./install";
import { matchPack, packOf, packOfRecipe } from "./registry";
import { matchRegion, regionOf, withRegion } from "./regions";
import type { Pack } from "./types";

/**
 * ERA AND REGION PACKS (MASTER items 35–36, §2.10, §3.1, §3.2; research 11 §1, §9).
 *
 *   installPacks()                                   register pack recipes, art parts, costume rows and eras (idempotent)
 *   placeForPack(what, { pack?, region?, ...PlaceOpts }) → PlacePlan   a pack or plain place, bent to a region
 *   withRegion(plan, region)                         → PlacePlan       any place under a region overlay
 *   packLook(text, packId, CastOpts)                 → LookRecord      a person dressed from the pack's rows
 *   packPropFor(words, { packs, ...PropOpts })       → PropPlan        pack props drawn by catalogue builders
 *   packOf / matchPack / packMenu / packLookOf       the data: palette, grade, music, ambience, fonts, tone, respect
 *
 * Eleven Bangla packs (garment floor, tea garden with bungalow and labour lines, post office with era swaps, court,
 * jatra, cyclone shelter, brick kiln, char, Sundarbans edge, old Dhaka zamindar house and panchayet) and eleven world
 * packs (medieval Europe, ancient Egypt, Mughal court, Ottoman/Safavid bazaar, Edo, Joseon, frontier town, 1920s city,
 * 1970s city, near-future city, space station), five region overlays (Sylhet hills, Chattogram hills, coast, northern
 * char, Rajshahi mango). Non-European world packs and community-centred Bangla packs carry `review.status: "pending"`
 * ("reviewer sign-off pending", rules 49–50): they work, and the status travels with their plans and looks.
 */
export * from "./types";
export { ALL_PACKS, PACK_IDS, packOf, packOfRecipe, packsOfEra, matchPack, packMenu } from "./registry";
export { REGIONS, REGION_IDS, regionOf, matchRegion, withRegion } from "./regions";
export { installPacks, packsInstalled } from "./install";
export { packLook, packLooks, packYear, type PackLookOpts } from "./costume";
export { packPropFor, packPropOf, matchPackProp, packPropMenu, type PackPropOpts } from "./props";
export { PACK_PARTS } from "./parts";
export { BANGLA_PACKS } from "./bangla";
export { WORLD_PACKS } from "./world";

export type PackPlaceOpts = PlaceOpts & {
  /** a pack id: its first recipe is used when `what` names none of the pack's own */
  pack?: string;
  /** a region overlay id or words ("Srimangal") */
  region?: string;
};

/**
 * The plan for a place with packs in play. `what` may be a pack recipe id ("court_room"), any place recipe, free
 * words ("a jatra night in the village", "সুন্দরবনের খাল") or a spec object, exactly as placeFor takes. With `pack`
 * and words that name no recipe of that pack, the pack's first recipe is used. A region (option, or named in the
 * words) bends the result. The plan's notes say which pack it came from and when a reviewer's sign-off is pending.
 * Installs the packs on first use. Never throws.
 */
export function placeForPack(what: unknown, opts: PackPlaceOpts = {}): PlacePlan & { pack?: string; region?: string; review?: string } {
  installPacks();
  const o = opts && typeof opts === "object" ? opts : {};
  const { pack: packId, region, ...placeOpts } = o;
  let pack: Pack | undefined = packOf(packId);
  const text = typeof what === "string" ? what : "";
  let target: unknown = what;
  if (pack) {
    const named = pack.places.find((r) => r.id === text.trim().toLowerCase() || (text && r.words.some((w) => text.toLowerCase().includes(w.toLowerCase()))));
    if (!named && !(what && typeof what === "object")) target = pack.places[0]?.id ?? what;
    else if (named) target = named.id;
  } else if (text && !packId) {
    const m = matchPack(text);
    if (m.score >= 6) pack = m.pack;
  }
  let plan: PlacePlan;
  try { plan = placeFor(target, placeOpts); } catch (e) { plan = placeFor("village_yard", {}); plan.notes.push(`pack: the place could not be planned (${(e as Error).message})`); }
  const fromRecipe = packOfRecipe(plan.recipe);
  const used = fromRecipe ?? pack;
  const reg = region ? regionOf(region) ?? matchRegion(region) : matchRegion(text);
  let out: PlacePlan & { pack?: string; region?: string; review?: string } = plan;
  if (reg) out = withRegion(out, reg);
  else if (region) out = withRegion(out, region);
  if (used) {
    const notes = [...out.notes, `pack: ${used.name.en}${used.review.status === "pending" ? " — reviewer sign-off pending" : ""}`];
    out = { ...out, notes, pack: used.id, ...(used.review.status === "pending" ? { review: "reviewer sign-off pending" } : {}) };
  }
  return out;
}

/** What the render and sound systems need from a pack in one object: palette, grade, music, ambience, fonts, tone. */
export function packLookOf(id: unknown): Pick<Pack, "id" | "palette" | "grade" | "music" | "ambience" | "font" | "tone" | "motions" | "respect" | "rules" | "review" | "eraSwaps"> | undefined {
  const p = packOf(id);
  if (!p) return undefined;
  const { palette, grade, music, ambience, font, tone, motions, respect, rules, review, eraSwaps } = p;
  return { id: p.id, palette, grade, music, ambience, font, tone, motions, respect, rules, review, ...(eraSwaps ? { eraSwaps } : {}) };
}
