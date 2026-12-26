import { ERA_YEARS } from "../kit/era";
import { hash32, rand } from "../stage/seed";
import { mix, shade } from "./light";
import { partOf, type PartDef } from "./parts";
import { RECIPES, recipeOf, type Recipe, type Slot, type When } from "./recipes";
import { matchRecipe, modsFromText } from "./match";

export { matchRecipe, modsFromText };
import {
  CONDITIONS, CROWDS, CULTURES, DEPTH, LAYERS, PLACE_WEATHERS, SEASONS, TIMES, WEALTHS,
  type BasePalette, type Condition, type LayerName, type PartUse, type PlaceMods, type PlacePlan, type PlanLayer, type Season, type TimeName,
} from "./types";

/**
 * The place planner: placeFor(recipe or free text, options) → a PlacePlan the 2D stage draws (PlaceLayer).
 * Pure and lenient: the same input always gives the same plan, and nothing it is handed makes it throw (an
 * unknown recipe falls back to the closest one by words, or a bare place with nothing in it, with a note).
 *
 * Every seeded draw is STATELESS (seed.ts `rand(seed, salt)` with a salt naming the layer, the slot and the
 * placement), so changing the weather or the season never reshuffles where the houses stand: a modifier changes
 * colours and adds or swaps parts, the layout of the same recipe and seed stays put.
 */

const W = 1080, F = 1240;
/**
 * Outdoor buildings and trees are authored at their size in a wide shot from far back; the stage mostly frames
 * people from closer, so the mid layer of an outdoor place is drawn this much larger (a sky that fills two thirds
 * of the picture reads as empty, 02 §7.1: "ground and foreground fill the lower third").
 */
const OUTDOOR_MID = 1.3;
export type PlaceOpts = {
  /** the reel's seed (with the place's own key mixed in by the caller); the same seed gives the same plan */
  seed?: number;
  /** the art style id (a template id): kept for the layer; the plan itself is style-free */
  style?: string;
  era?: string;
  year?: number;
  /** an hour 0..24 or a named time (dawn, golden, dusk, night ...) */
  timeOfDay?: number | string;
  weather?: string;
  season?: string;
  wealth?: string;
  condition?: string;
  culture?: string;
  crowd?: string;
  /** for memory_flashback: the place being remembered (a recipe id or words) */
  base?: string;
  filter?: "memory" | "dream" | "none";
  /** override the recipe's travel speed (px per frame; 0 holds still) */
  travel?: number;
  /** any modifier as a partial object (lowest priority of the explicit options) */
  mods?: Partial<PlaceMods>;
};

// ───────────── modifiers ─────────────
const pickIn = <T extends string>(all: readonly T[], v: unknown): T | undefined => { const s = typeof v === "string" ? v.trim().toLowerCase().replace(/[\s-]+/g, "_") : ""; return (all as readonly string[]).includes(s) ? (s as T) : undefined; };
/** the stage's own weathers map onto the place's */
const WEATHER_ALIAS: Record<string, PlaceMods["weather"]> = { wind: "cloudy", leaves: "clear", sunny: "clear", none: "clear", monsoon: "rain", rainy: "rain", foggy: "fog", cyclone: "storm" };
const SEASON_ALIAS: Record<string, Season> = { summer: "grishmo", monsoon: "borsha", rainy: "borsha", autumn: "sharat", late_autumn: "hemonto", harvest: "hemonto", winter: "sheet", spring: "boshonto" };
const CONDITION_ALIAS: Record<string, Condition> = { holud: "wedding_holud", biye: "wedding", haunted: "abandoned", tidy: "new", clean: "new", old: "worn", flood: "flooded", fire: "burnt" };
/** the year that stands for an era key: the drawing swaps (tin roofs, poles, CNGs) are by year */
export function yearOfEra(era: string | undefined): number {
  if (!era || era === "timeless" || era === "now") return 2026;
  if (era === "folk_timeless") return 1850;
  if (era === "nostalgia") return 1990;
  if (era === "y2k") return 2005;
  if (era === "pak") return 1962;
  if (era === "colonial") return 1905;
  if (era === "future") return 2080;
  const r = ERA_YEARS[era];
  if (!r) return 2026;
  return Math.round(Math.min(2026, r.to < 2100 ? (r.from + r.to) / 2 : r.from + 40));
}
export function hourOf(v: unknown): number | undefined {
  if (typeof v === "number" && Number.isFinite(v)) return ((v % 24) + 24) % 24;
  const s = typeof v === "string" ? v.trim().toLowerCase().replace(/[\s-]+/g, "_") : "";
  if (s in TIMES) return TIMES[s as TimeName];
  const aliases: Record<string, TimeName> = { day: "noon", sunrise: "dawn", sunset: "dusk", midnight: "deep_night", lit: "night", godhuli: "dusk", fajr: "predawn", maghrib: "dusk" };
  if (aliases[s]) return TIMES[aliases[s]];
  const n = Number(s);
  return s && Number.isFinite(n) ? ((n % 24) + 24) % 24 : undefined;
}

/** Cleans any partial set of modifiers; unknown values are dropped (with a note), never thrown on. */
export function readMods(raw: unknown, notes: string[] = []): Partial<PlaceMods> {
  const o = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const out: Partial<PlaceMods> = {};
  const h = hourOf(o.hour ?? o.time ?? o.timeOfDay); if (h !== undefined) out.hour = h; else if (o.hour !== undefined || o.time !== undefined || o.timeOfDay !== undefined) notes.push(`place: time "${String(o.hour ?? o.time ?? o.timeOfDay)}" not understood; left to the recipe`);
  const wRaw = typeof o.weather === "string" ? o.weather.trim().toLowerCase() : undefined;
  const w = pickIn(PLACE_WEATHERS, wRaw) ?? (wRaw ? WEATHER_ALIAS[wRaw] : undefined); if (w) out.weather = w; else if (wRaw) notes.push(`place: weather "${wRaw}" not known; clear was used`);
  const sRaw = typeof o.season === "string" ? o.season.trim().toLowerCase().replace(/[\s-]+/g, "_") : undefined;
  const s = pickIn(SEASONS, sRaw) ?? (sRaw ? SEASON_ALIAS[sRaw] : undefined); if (s) out.season = s; else if (sRaw) notes.push(`place: season "${sRaw}" not known`);
  const cRaw = typeof o.condition === "string" ? o.condition.trim().toLowerCase().replace(/[\s-]+/g, "_") : undefined;
  const c = pickIn(CONDITIONS, cRaw) ?? (cRaw ? CONDITION_ALIAS[cRaw] : undefined); if (c) out.condition = c; else if (cRaw) notes.push(`place: condition "${cRaw}" not known`);
  const wl = pickIn(WEALTHS, o.wealth); if (wl) out.wealth = wl;
  const cu = pickIn(CULTURES, o.culture === "in-wb" ? "in_wb" : o.culture); if (cu) out.culture = cu;
  const cr = pickIn(CROWDS, o.crowd); if (cr) out.crowd = cr;
  if (o.air === "rust" || o.air === "moonless") out.air = o.air;
  if (typeof o.era === "string" && /^[a-z0-9_]{2,40}$/.test(o.era.trim().toLowerCase())) out.era = o.era.trim().toLowerCase();
  const y = typeof o.year === "number" ? o.year : typeof o.year === "string" ? Number(o.year) : NaN;
  if (Number.isFinite(y) && y > -5000 && y < 10000) out.year = Math.round(y);
  return out;
}

// ───────────── palette ─────────────
const PLASTER = ["#bfe0d2", "#f2e2b8", "#cfd8ee", "#f0c9b6", "#d8e8b0", "#e8d8f0", "#f4efe2"];
const CLOTH = ["#d8383a", "#2f6fb8", "#f2b632", "#3aa060", "#8a4aa0", "#e86a9a", "#f07a2a", "#1e8a8a"];
const SIGNS = ["#c8283a", "#1e7a4a", "#2f6fb8", "#f2b632", "#6a3a8a", "#e0602a"];
function basePalette(seed: number, recipe: Recipe, mods: PlaceMods): BasePalette {
  const r = (salt: string) => rand(seed, `pal.${salt}`);
  const pick = <T,>(salt: string, list: readonly T[]) => list[Math.min(list.length - 1, Math.floor(r(salt) * list.length))];
  const leafBy: Record<Season, [string, string]> = {
    grishmo: ["#5a9a3a", "#8aa840"], borsha: ["#1f8a44", "#2fa050"], sharat: ["#3aa654", "#5ec05a"],
    hemonto: ["#7a9a34", "#a8a83a"], sheet: ["#5a7a5a", "#8a9a72"], boshonto: ["#4ec03a", "#9ad84a"],
  };
  const groundBy: Record<Season, [string, string]> = {
    grishmo: ["#dcb27a", "#b0a85a"], borsha: ["#9a7a52", "#3f9a45"], sharat: ["#c8a46e", "#6ab85a"],
    hemonto: ["#ccaa6a", "#b0b050"], sheet: ["#cbb48e", "#9aa47e"], boshonto: ["#caa872", "#7ac85a"],
  };
  const [leaf, leaf2] = leafBy[mods.season], [g1, g2] = groundBy[mods.season];
  const poor = mods.wealth === "poor", rich = mods.wealth === "rich";
  const wall = pick("wall", PLASTER);
  const p: BasePalette = {
    wall, wall2: shade(wall, -0.12), floor: pick("floor", ["#b9644c", "#d8d0c0", "#c8b898", "#e0ded6"]), floor2: "#8a6a5a",
    ground: g1, ground2: g2, path: mix(g1, "#a8805a", 0.4),
    leaf, leaf2, trunk: pick("trunk", ["#7a5a3a", "#6a4a30", "#8a6a4a"]), flower: pick("flower", ["#e8402a", "#f2b632", "#f070a0", "#ffffff"]),
    water: mods.season === "borsha" ? "#6a9ab0" : pick("water", ["#5aa6d8", "#4a96c8", "#6ab0d0"]), water2: "#2a6a9a",
    roofTin: pick("tin", ["#9aa4ae", "#b8484a", "#5a7aa0", "#8a9a8a"]), roofTile: "#b8543c", thatch: "#c8a050", mud: pick("mud", ["#c89a6a", "#b88a5a", "#d0a878"]),
    brick: "#b5553c", plaster: [...PLASTER].sort((a, b) => rand(seed, `pl${a}`) - rand(seed, `pl${b}`)).slice(0, 4), wood: "#a8744a", wood2: "#7a4e2d", steel: "#9aa4ae",
    cloth: [...CLOTH].sort((a, b) => rand(seed, `cl${a}`) - rand(seed, `cl${b}`)).slice(0, 5), sign: [...SIGNS].sort((a, b) => rand(seed, `sg${a}`) - rand(seed, `sg${b}`)),
    farA: mix(leaf2, "#6a8a6a", 0.35), farB: mix(leaf, "#2a5a3a", 0.35),
  };
  if (!recipe.outdoor) { p.farA = mix(p.farA, "#8a9aa8", 0.3); p.farB = mix(p.farB, "#6a7a88", 0.4); }
  if (["dhaka_street", "old_dhaka_lane", "rooftop", "cng_ride", "rickshaw_ride"].includes(recipe.id)) { p.farA = "#9aa6b8"; p.farB = "#7a869a"; }
  // recipe palette choices
  for (const [k, list] of Object.entries(recipe.pal ?? {})) if (Array.isArray(list) && list.length) (p as Record<string, unknown>)[k] = pick(`r.${k}`, list);
  // wealth: poor places are duller and earthier, rich places cleaner and brighter
  if (poor) { p.wall = mix(p.wall, p.mud, 0.35); p.plaster = p.plaster.map((c) => mix(c, "#b8a890", 0.35)); p.roofTin = mix(p.roofTin, "#8a6a4a", 0.3); }
  if (rich) { p.wall = mix(p.wall, "#ffffff", 0.2); p.wood = "#8a4a2a"; }
  if (mods.condition === "burnt") { for (const k of ["wall", "mud", "roofTin", "wood", "thatch", "plaster"] as const) { if (k === "plaster") p.plaster = p.plaster.map((c) => mix(c, "#2a2420", 0.55)); else p[k] = mix(p[k], "#2a2420", 0.55); } }
  if (mods.condition === "wedding_holud") p.cloth = ["#f2c42e", "#ff9a2a", "#3aa060", "#f2e04a", "#e86a2a"];
  return p;
}

// ───────────── the grammar ─────────────
function whenOk(w: When | undefined, m: PlaceMods, night: boolean): boolean {
  if (!w) return true;
  if (w.season && !w.season.includes(m.season)) return false;
  if (w.night !== undefined && w.night !== night) return false;
  if (w.wealth && !w.wealth.includes(m.wealth)) return false;
  if (w.condition && !w.condition.includes(m.condition)) return false;
  if (w.notCondition && w.notCondition.includes(m.condition)) return false;
  if (w.weather && !w.weather.includes(m.weather)) return false;
  if (w.yearFrom !== undefined && m.year < w.yearFrom) return false;
  if (w.yearTo !== undefined && m.year > w.yearTo) return false;
  if (w.culture && !w.culture.includes(m.culture)) return false;
  return true;
}
/** the part that stands for `id` in this era and culture: itself, its era swap, or none */
function resolvePart(id: string, m: PlaceMods, notes: string[]): PartDef | undefined {
  // a future city: every skyline becomes the future one (towers, neon, a sky-train)
  let p = m.year >= 2040 && /^skyline_(modern|old|colonial)$/.test(id) ? partOf("skyline_future") : partOf(id);
  for (let i = 0; p && i < 4; i++) {
    const outOfEra = (p.years?.from !== undefined && m.year < p.years.from) || (p.years?.to !== undefined && m.year > p.years.to);
    if (!outOfEra) break;
    p = p.swap ? partOf(p.swap) : undefined;
  }
  if (!p) { if (!partOf(id)) notes.push(`place: unknown part "${id}" left out`); return undefined; }
  if (p.culture && !p.culture.includes(m.culture)) return undefined;
  return p;
}
const span = (v: number | [number, number] | undefined, r: number, d: number) => (v === undefined ? d : typeof v === "number" ? v : v[0] + (v[1] - v[0]) * r);

function runSlots(layer: LayerName, slots: Slot[], seed: number, m: PlaceMods, night: boolean, notes: string[], salt = "", grow = 1): PartUse[] {
  const out: PartUse[] = [];
  const taken: [number, number][] = [];
  slots.forEach((sl, si) => {
    const k0 = `${salt}${layer}.${si}`;
    if (!whenOk(sl.when, m, night)) return;
    if (sl.p !== undefined && rand(seed, `${k0}.p`) >= sl.p) return;
    const [a, b] = sl.n ?? [1, 1];
    const n = a + Math.floor(rand(seed, `${k0}.n`) * (b - a + 1));
    const [x0, x1] = sl.x ?? [0.5, 0.5];
    const startSide = rand(seed, `${k0}.side`) < 0.5 ? 0 : 1;
    for (let k = 0; k < n; k++) {
      const kk = `${k0}.${k}`;
      const def = resolvePart(sl.from[Math.min(sl.from.length - 1, Math.floor(rand(seed, `${kk}.part`) * sl.from.length))], m, notes);
      if (!def) continue;
      const s = span(sl.s, rand(seed, `${kk}.s`), 1) * (def.strip || def.id === "crowd_strip" ? 1 : grow);
      let x = 0, ok = false;
      for (let tries = 0; tries < 6 && !ok; tries++) {
        const r = rand(seed, `${kk}.x${tries}`);
        if (sl.edges) {
          const side = (k + startSide + tries) % 2;
          const lo = side ? Math.max(x0, 0.72) : x0, hi = side ? x1 : Math.min(x1, 0.28);
          x = (lo + (hi - lo) * r) * W;
        } else if (x0 === x1) x = x0 * W;
        else x = (x0 + ((k + 0.5 + (r - 0.5) * (tries ? 2 : 0.8)) / n) * (x1 - x0)) * W;
        if (!sl.gap) { ok = true; break; }
        const half = (def.strip ? (sl.w ?? W) : def.size[0] * s) * 0.42;
        ok = !taken.some(([l, rr]) => x + half > l && x - half < rr);
        if (ok) taken.push([x - half, x + half]);
      }
      if (!ok) continue;
      const y = span(sl.y, rand(seed, `${kk}.y`), F);
      let flip = !!sl.flip && rand(seed, `${kk}.f`) < 0.5;
      // a corner framer that flips moves to the other corner
      if (layer === "framers" && flip && x0 === 0 && x1 === 0) x = W;
      if (layer === "framers" && !sl.flip) flip = false;
      out.push({ part: def.id, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, s: Math.round(s * 1000) / 1000, ...(flip ? { flip } : {}), v: rand(seed, `${kk}.v`), ...(def.strip ? { w: sl.w ?? W } : {}), ...(sl.o ? { o: { ...sl.o } } : {}) });
    }
  });
  return out;
}

/** extra parts the modifiers bring (rain puddles, festive bunting, flood water, a crowd, cobwebs) */
function modExtras(recipe: Recipe, m: PlaceMods, have: (id: string) => boolean, night: boolean): Partial<Record<LayerName, Slot[]>> {
  const out: Partial<Record<LayerName, Slot[]>> = {};
  const add = (l: LayerName, s: Slot) => { (out[l] ??= []).push(s); };
  // a bare place stays bare: rain makes puddles on its ground, fog hangs in its air, and nothing grows there that nobody told
  if (recipe.tags.includes("bare")) {
    if (recipe.outdoor && !/^bare_[a-z]+_(?:(?:water|cloud|none)_|[a-z]+_stars)/.test(recipe.id)) { if (/^(?:rain|drizzle|storm)$/.test(m.weather)) add("ground", { from: ["puddles"], x: [0.25, 0.75], y: [F + 480, F + 600] }); if (m.weather === "fog") add("sky", { from: ["fog_bank"], x: [0.5, 0.5], y: F + 20, w: 1800 }); }
    return out;
  }
  const wet = m.weather === "rain" || m.weather === "drizzle" || m.weather === "storm";
  const watery = have("ground_water") && recipe.layers.ground?.some((s) => s.o?.shore === 1);
  if (recipe.outdoor && wet && !have("puddles") && !watery && recipe.group !== "vehicle") add("ground", { from: ["puddles"], x: [0.25, 0.75], y: [F + 480, F + 600] });
  if (recipe.outdoor && m.condition === "flooded" && !watery) add("ground", { from: ["flood_water"], x: [0.5, 0.5], y: F + 70, w: 1800, o: { h: 700 } });
  const festive = ["festive", "eid", "puja", "wedding", "wedding_holud"].includes(m.condition);
  if (festive && recipe.outdoor && !have("bunting") && !have("fairy_lights")) add("framers", { from: [night ? "fairy_lights" : "bunting"], x: [0.5, 0.5], y: 220, w: 1300 });
  if (festive && recipe.outdoor && recipe.group === "built" && !have("banner")) add("mid", { from: ["banner"], p: 0.6, x: [0.25, 0.75], y: F + 120, s: [0.7, 0.8] });
  if (festive && !recipe.outdoor && recipe.id !== "wedding_hall" && !have("fairy_lights")) add("framers", { from: ["fairy_lights"], p: 0.7, x: [0.5, 0.5], y: 200, w: 1300 });
  if (!recipe.outdoor && (m.condition === "abandoned" || m.condition === "ruined") && !have("cobwebs")) { add("framers", { from: ["cobwebs"], x: [0, 0], y: 0 }); add("framers", { from: ["cobwebs"], x: [0, 0], y: 0, flip: true, p: 0.5 }); }
  const crowdy = recipe.tags.some((t) => ["market", "street", "city", "bazaar", "festive", "station", "school", "mosque", "rooftop"].includes(t)) && recipe.outdoor && recipe.group === "built";
  if (crowdy && (m.crowd === "busy" || m.crowd === "packed") && !have("crowd_strip")) add("mid", { from: ["crowd_strip"], x: [0.5, 0.5], y: F + 60, w: 1300, s: [0.8, 0.8] });
  if (crowdy && m.crowd === "packed" && !have("frame_crowd_heads")) add("framers", { from: ["frame_crowd_heads"], x: [0.5, 0.5], y: 1950, w: 1300 });
  if (m.era === "war71" && recipe.outdoor && recipe.group === "built") add("near", { from: ["sandbags"], edges: true, x: [0.02, 0.98], y: [F + 200, F + 280], s: [0.8, 0.9] });
  if (m.weather === "fog" && recipe.outdoor && !have("fog_bank")) add("sky", { from: ["fog_bank"], x: [0.5, 0.5], y: F + 20, w: 1800 });
  if (night && recipe.outdoor && (recipe.group === "natural" || recipe.id === "village_yard" || recipe.id === "village_path") && ["borsha", "sharat", "grishmo"].includes(m.season) && m.weather === "clear" && !have("fireflies")) add("near", { from: ["fireflies"], p: 0.6, x: [0.5, 0.5], y: F + 150 });
  // the season shows in what grows, not only in colour (02 §6.3): only in green places, a little each
  const green = recipe.outdoor && recipe.defaults?.culture !== "global" && (recipe.group === "natural" || recipe.tags.some((t) => ["village", "school", "ghat", "meeting"].includes(t)));
  if (green) {
    const SEASON_DRESS: Record<Season, Slot[]> = {
      grishmo: [{ from: ["krishnachura"], p: 0.8, edges: true, x: [0, 1], y: [F + 40, F + 60], s: [0.55, 0.65] }, { from: ["mango"], p: 0.5, edges: true, x: [0, 1], y: [F + 20, F + 40], s: [0.45, 0.55] }],
      borsha: [{ from: ["kadam"], p: 0.8, edges: true, x: [0, 1], y: [F + 40, F + 60], s: [0.55, 0.65] }],
      sharat: [{ from: ["kash"], n: [2, 3], edges: true, x: [0, 1], y: [F + 380, F + 520], s: [0.9, 1.1] }],
      hemonto: [{ from: ["haystack"], p: 0.8, edges: true, x: [0, 1], y: [F + 60, F + 90], s: [0.5, 0.6] }],
      sheet: [{ from: ["palm_date"], p: 0.8, edges: true, x: [0, 1], y: [F + 40, F + 60], s: [0.6, 0.7] }],
      boshonto: [{ from: ["shimul"], p: 0.8, edges: true, x: [0, 1], y: [F + 20, F + 50], s: [0.55, 0.65] }],
    };
    for (const sl of SEASON_DRESS[m.season]) add(sl.from[0] === "kash" ? "near" : "mid", sl);
  }
  return out;
}

const DEFAULT_MODS: PlaceMods = { hour: 12, weather: "clear", season: "sharat", era: "timeless", year: 2026, wealth: "modest", condition: "lived_in", culture: "bd", crowd: "few" };
/** the stage light an hour stands for */
export function lightOf(hour: number, outdoor: boolean): PlacePlan["light"] {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 7 && h < 16.8) return "day";
  if ((h >= 16.8 && h < 19.6) || (h >= 5.4 && h < 7)) return "evening";
  return outdoor ? "night" : "lit";
}

/**
 * The plan for a place. `what` is a recipe id ("tea_stall"), free text ("a rainy night at the river ghat"),
 * or a spec object ({ recipe, ...modifiers }) as the staging carries it (contract.ts). Options win over what
 * the words imply, which win over the recipe's defaults, which win over the seeded season.
 */
export function placeFor(what: unknown, opts: PlaceOpts = {}): PlacePlan {
  const notes: string[] = [];
  const spec = what && typeof what === "object" && !Array.isArray(what) ? (what as Record<string, unknown>) : undefined;
  const text = typeof what === "string" ? what : typeof spec?.text === "string" ? spec.text : "";
  const idRaw = typeof what === "string" ? what : typeof spec?.recipe === "string" ? spec.recipe : typeof spec?.id === "string" ? spec.id : "";
  const idOf = idRaw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  let recipe = recipeOf(idOf);
  let fromText = false;
  if (!recipe) {
    const m = matchRecipe(`${idRaw} ${text}`);
    recipe = m.recipe; fromText = true;
    if (!m.score) notes.push(`place: "${(idRaw || text).slice(0, 60)}" matched no recipe; a bare place was used`);
  }
  // memory_flashback is a filter over another place
  if (recipe.group === "filter") {
    const base = opts.base ?? (typeof spec?.base === "string" ? spec.base : undefined) ?? (text && fromText ? text.replace(/memory|flashback|remember|স্মৃতি|ফ্ল্যাশব্যাক/gi, " ") : "village_yard");
    const inner = placeFor(base && base.trim() ? base : "village_yard", { ...opts, filter: "none" });
    return { ...inner, filter: "memory", notes: [...notes, ...inner.notes] };
  }
  const seedIn = typeof opts.seed === "number" && Number.isFinite(opts.seed) ? opts.seed : typeof spec?.seed === "number" && Number.isFinite(spec.seed) ? (spec.seed as number) : hash32(recipe.id);
  const seed = hash32(`${seedIn >>> 0}|place|${recipe.id}`);

  // modifiers: defaults < seeded season < recipe defaults < words < spec < options
  const seasonBySeed = SEASONS[Math.floor(rand(seed, "season") * SEASONS.length)];
  const words = modsFromText(text || (fromText ? idRaw : ""));
  const fromSpec = spec ? readMods(spec, notes) : {};
  const fromOpts = readMods({ ...(opts.mods ?? {}), ...Object.fromEntries(Object.entries({ hour: opts.timeOfDay, weather: opts.weather, season: opts.season, wealth: opts.wealth, condition: opts.condition, culture: opts.culture, crowd: opts.crowd, era: opts.era, year: opts.year }).filter(([, v]) => v !== undefined)) }, notes);
  const { time: _t, ...wordMods } = words;
  void _t;
  const mods: PlaceMods = { ...DEFAULT_MODS, season: seasonBySeed, ...(recipe.defaults ?? {}), ...wordMods, ...fromSpec, ...fromOpts };
  // the year follows the era unless a year was given
  const yearGiven = fromOpts.year ?? fromSpec.year ?? wordMods.year;
  if (yearGiven === undefined) mods.year = recipe.defaults?.year ?? yearOfEra(mods.era);
  // a clear-sky default in the monsoon is often cloudy (by seed), never in a place that says otherwise
  if (mods.weather === "clear" && !fromOpts.weather && !fromSpec.weather && !wordMods.weather && mods.season === "borsha" && rand(seed, "wx") < 0.5) mods.weather = "cloudy";
  if (mods.weather === "clear" && !fromOpts.weather && !fromSpec.weather && !wordMods.weather && mods.season === "sheet" && recipe.outdoor && mods.hour < 9 && rand(seed, "wx") < 0.6) mods.weather = "fog";

  const night = lightOf(mods.hour, true) === "night";
  const growOf = (l: LayerName) => (l === "mid" && recipe.outdoor && recipe.group !== "vehicle" ? OUTDOOR_MID : 1);
  const pal = basePalette(seed, recipe, mods);
  const layersOut: PlanLayer[] = [];
  const all: PartUse[] = [];
  for (const name of LAYERS) all.push(...runSlots(name, recipe.layers[name] ?? [], seed, mods, night, notes, "", growOf(name)).map((u) => ({ ...u, _l: name } as PartUse & { _l: LayerName })));
  const have = (id: string) => all.some((u) => u.part === id);
  const extras = modExtras(recipe, mods, have, night);
  for (const name of LAYERS) {
    const items = (all as (PartUse & { _l?: LayerName })[]).filter((u) => u._l === name).filter((u) => mods.air !== "moonless" || u.part !== "moon").map(({ _l, ...u }) => { void _l; return u; });
    items.push(...runSlots(name, extras[name] ?? [], seed, mods, night, notes, "x.", growOf(name)));
    // back to front: in the mid and near layers what stands further back (higher up) is drawn first
    /* (a cloud passes under the moon, not before it: at night it is what one looks for) */ const disc = name === "sky" ? items.find((u) => u.part === "moon") : undefined; if (disc) for (const u of items) if (/^cloud_/.test(String(u.part)) && Math.abs(u.x - disc.x) < 260 && Math.abs(u.y - disc.y) < 190) u.y = disc.y + 230;
    const ordered = name === "mid" || name === "near" ? items.map((u, i) => ({ u, i })).sort((a, b) => (partOf(a.u.part)?.strip ? -1 : 0) - (partOf(b.u.part)?.strip ? -1 : 0) || a.u.y - b.u.y || a.i - b.i).map((q) => q.u) : items;
    if (ordered.length) layersOut.push({ name, depth: recipe.depth?.[name] ?? DEPTH[name], items: ordered });
  }
  const travel = typeof opts.travel === "number" && Number.isFinite(opts.travel) ? Math.max(-40, Math.min(40, opts.travel)) : typeof spec?.travel === "number" && Number.isFinite(spec.travel) ? Math.max(-40, Math.min(40, spec.travel as number)) : recipe.travel ?? 0;
  const filterOpt = opts.filter ?? (spec?.filter === "memory" || spec?.filter === "dream" || spec?.filter === "none" ? (spec.filter as "memory" | "dream" | "none") : undefined);
  const filter = filterOpt === "none" ? undefined : filterOpt ?? recipe.filter;
  return {
    v: 1, recipe: recipe.id, name: recipe.name, group: recipe.group, outdoor: recipe.outdoor, seed, mods, pal, layers: layersOut,
    ...(filter ? { filter } : {}), travel, light: lightOf(mods.hour, recipe.outdoor), notes,
  };
}

/** Every recipe id with its names and one line, for the director's prompt. */
export function recipeMenu(): { id: string; en: string; bn: string; group: string; says: string }[] {
  return RECIPES.map((r) => ({ id: r.id, en: r.name.en, bn: r.name.bn, group: r.group, says: r.says }));
}
