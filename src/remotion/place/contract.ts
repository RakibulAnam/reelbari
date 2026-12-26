import { hash32 } from "../stage/seed";
import { placeFor, readMods } from "./plan";
import { RECIPE_IDS, recipeOf } from "./recipes";
import type { PlaceMods, PlacePlan } from "./types";

/**
 * The place's field in the staging contract. A set (catalog.ts SetPlan) may carry `recipe`: which place recipe
 * it is built from and the modifiers on it. It is OPTIONAL and additive: a set without it is drawn exactly as
 * before (the art style's own shell and backdrop).
 *
 *   sets: [{ place: "outdoor", light: "evening", ..., recipe: { id: "tea_stall", season: "sheet", weather: "fog" } }]
 *   sets: [{ ..., recipe: "a rainy night at the river ghat" }]          (free words: matched to a recipe)
 *
 * The time of day comes from the set's light, or live from the shot (shot.timeOfDay, a curve): the stage passes
 * the hour to PlaceLayer each frame. The seed comes from the reel's seed and the set's index, so a place is
 * stable through the reel and different in the next reel.
 */
export type PlaceSpec = {
  /** a recipe id (RECIPE_IDS) */
  id: string;
  /** the words it was chosen from, kept for modifiers they imply */
  text?: string;
  time?: string | number;
  weather?: string;
  season?: string;
  era?: string;
  year?: number;
  wealth?: string;
  condition?: string;
  culture?: string;
  crowd?: string;
  /** "rust": the sky of a red world; "moonless": a night without its moon */
  air?: string;
  /** memory_flashback: the place remembered */
  base?: string;
  filter?: "memory" | "dream" | "none";
  travel?: number;
  /** a fixed seed for this place (normally left out: the reel's seed is used) */
  seed?: number;
};

const str = (v: unknown, max = 120) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
/**
 * Reads a place spec the way a director or an old file may write it: a recipe id, free words, or an object
 * ({ id | recipe | place, ...modifiers }). Unknown modifiers are dropped with a note; nothing throws. Undefined
 * when there is nothing usable (the set is then drawn the old way).
 */
export function readPlaceSpec(raw: unknown, notes: string[] = []): PlaceSpec | undefined {
  if (raw === undefined || raw === null || raw === false) return undefined;
  if (typeof raw === "string") {
    const s = raw.trim();
    if (!s) return undefined;
    const id = s.toLowerCase().replace(/[\s-]+/g, "_");
    return recipeOf(id) ? { id } : { id: placeFor(s).recipe, text: s.slice(0, 200) };
  }
  if (typeof raw !== "object" || Array.isArray(raw)) { notes.push("place: a recipe that is not words or an object was ignored"); return undefined; }
  const o = raw as Record<string, unknown>;
  const idRaw = str(o.id) ?? str(o.recipe) ?? str(o.place), text = str(o.text, 200);
  if (!idRaw && !text) { notes.push("place: a recipe with no id and no words was ignored"); return undefined; }
  const idKey = idRaw?.toLowerCase().replace(/[\s-]+/g, "_");
  const id = idKey && recipeOf(idKey) ? idKey : placeFor(`${idRaw ?? ""} ${text ?? ""}`).recipe;
  if (idKey && !recipeOf(idKey)) notes.push(`place: recipe "${idRaw}" is not one of ours; "${id}" was used`);
  const mods = readMods({ ...o, time: o.time ?? o.hour ?? o.timeOfDay }, notes);
  const spec: PlaceSpec = { id };
  if (text) spec.text = text;
  if (mods.hour !== undefined) spec.time = mods.hour;
  for (const k of ["weather", "season", "era", "wealth", "condition", "culture", "crowd", "air"] as const) if (mods[k] !== undefined) (spec as Record<string, unknown>)[k] = mods[k];
  if (mods.year !== undefined) spec.year = mods.year;
  const base = str(o.base, 120); if (base) spec.base = base;
  if (o.filter === "memory" || o.filter === "dream" || o.filter === "none") spec.filter = o.filter;
  const tr = typeof o.travel === "number" && Number.isFinite(o.travel) ? Math.max(-40, Math.min(40, o.travel)) : undefined; if (tr !== undefined) spec.travel = tr;
  const sd = typeof o.seed === "number" && Number.isFinite(o.seed) ? o.seed >>> 0 : undefined; if (sd !== undefined) spec.seed = sd;
  return spec;
}

/** the place spec a set carries (`recipe`, or `placeRecipe` as some writers spell it), read leniently */
export function placeSpecOf(set: unknown, notes: string[] = []): PlaceSpec | undefined {
  if (!set || typeof set !== "object") return undefined;
  const s = set as Record<string, unknown>;
  return readPlaceSpec(s.recipe ?? s.placeRecipe, notes);
}

/** the hour a set's light stands for, when nothing else says (as play.ts reads it) */
const HOUR_OF_LIGHT: Record<string, number> = { day: 12, evening: 18, night: 23, lit: 21 };

const cache = new Map<string, PlacePlan>();
/**
 * The plan for set `index` of a staging: undefined when the set carries no recipe (draw it the old way).
 * Memoised, so calling it every frame costs a map lookup. The time of day here is only the default; the stage
 * passes the shot's live hour to PlaceLayer.
 */
export function placePlanForSet(set: unknown, opts: { seed?: number; index?: number; style?: string } = {}): PlacePlan | undefined {
  const spec = placeSpecOf(set);
  if (!spec) return undefined;
  const light = set && typeof set === "object" ? (set as { light?: unknown }).light : undefined;
  const reelSeed = typeof opts.seed === "number" && Number.isFinite(opts.seed) ? opts.seed : 0;
  const seed = spec.seed ?? hash32(`${reelSeed}|set${opts.index ?? 0}`);
  const key = JSON.stringify([spec, light, seed]);
  const hit = cache.get(key);
  if (hit) return hit;
  const mods: Partial<PlaceMods> = {};
  const plan = placeFor({ recipe: spec.id, ...spec, time: spec.time ?? (typeof light === "string" ? HOUR_OF_LIGHT[light] : undefined) }, { seed, style: opts.style, mods });
  if (cache.size > 200) cache.clear();
  cache.set(key, plan);
  return plan;
}

export { RECIPE_IDS };
