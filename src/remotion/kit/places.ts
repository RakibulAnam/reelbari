import { PART_LIST, RECIPES } from "../place";
import { LOOKS } from "../looks";
import { ENGINE_LICENCE, STYLE_IDS, readRecord, type KitRecord } from "./record";
import { KitRegistry } from "./registry";

/**
 * Catalogue records for the place system (src/remotion/place): one `place` record per recipe and one `decal`
 * record per art part (family = its class A–L). They live in their own registry, `placeKit()`, so the engine
 * registry (`kit()`, whose count check:kit pins to the engine's own lists) is unchanged.
 *
 * Style claims are honest: every part draws in the three 2D styles (Flat Cartoon as painted, Stickman and
 * Notebook Doodle through their pens); Toon World has no 3D builder for them yet (MASTER §7.6 — later phase), so
 * a P0 part reports that gap through recordProblems, and check:place lists it as the known 3D gap.
 */
const STYLES_2D = STYLE_IDS.filter((s) => !LOOKS[s].threeD);
const yearsOf = (y?: { from?: number; to?: number }) => (y && (y.from !== undefined || y.to !== undefined) ? { from: y.from, to: y.to ?? null } : undefined);

export function placeRecords(notes: string[] = []): KitRecord[] {
  const out: KitRecord[] = [];
  for (const r of RECIPES) {
    const rec = readRecord({
      id: `place.${r.id}`, kind: "place", ref: r.id, name: { en: r.name.en, bn: r.name.bn }, aliases: r.words.slice(0, 20), family: r.group,
      tags: [...r.tags, r.outdoor ? "outdoor" : "indoor"], culture: { regions: ["bd", "in-wb", "global"] }, styles: STYLES_2D,
      licence: ENGINE_LICENCE("place/recipes.ts"), priority: "P0", says: r.says,
    }, notes);
    if (rec) out.push(rec);
  }
  for (const p of PART_LIST) {
    const rec = readRecord({
      id: `decal.place_${p.id}`, kind: "decal", ref: p.id, name: p.name, family: `place_${p.cls.toLowerCase()}`, tags: [...p.tags, `class_${p.cls.toLowerCase()}`, p.layer],
      ...(yearsOf(p.years) ? { years: yearsOf(p.years) } : {}), culture: { regions: p.culture ? p.culture.map((c) => (c === "in_wb" ? "in-wb" : c)) : ["global"] },
      footprint: p.layer === "sky" ? "sky" : p.layer === "ground" ? "ground" : p.cls === "E" || p.cls === "F" ? "wall" : "ground",
      styles: STYLES_2D, licence: ENGINE_LICENCE(`place/parts (${p.cls})`), priority: "P0", says: p.says, ...(p.swap ? { substitutes: [`decal.place_${p.swap}`] } : {}),
    }, notes);
    if (rec) out.push(rec);
  }
  return out;
}

let shared: KitRegistry | undefined;
/** the place catalogue: recipes and parts, queryable like the engine kit (by era, culture, tags, words) */
export function placeKit(): KitRegistry {
  return (shared ??= new KitRegistry(placeRecords()));
}
