import type { PlaceSpec } from "../world/types";
import { setThing, type SetThing } from "./things";
import type { Recipe, Slot } from "./recipes";

/**
 * PLACES BY DESCRIPTION. A place nobody composed by hand is its shell, its ground and what is far away, and then the things
 * that stand in it (things.ts), all written into its id: a staging keeps the id, and any player draws the place from it alone.
 *   bare_open_rock_stars                          the moon, and nothing on it that nobody told
 *   bare_open_rock_stars~crater.3~earth~lander    craters all over (.3 = many), the Earth in the sky, a lander
 *   dhaka_street~bus_shelter                      a composed place with one thing more
 *   bare_open_road_city~school_front@1~church_front@2   what a road goes past, from left to right
 */
/** the fewest facts a place has: what closes it in, what one stands on, what is far away */
export type Bare = { shell: PlaceSpec["shell"]; ground: PlaceSpec["ground"]; horizon: PlaceSpec["horizon"]["kind"]; /** the sky there is black at any hour */ night?: true };
const SHELLS = "open|room|corridor|cabin|cave|void", GROUNDS = "earth|grass|sand|rust|rock|snow|ice|road|tiles|planks|metal|water|cloud|none", HORIZONS = "sky|sea|hills|mountains|city|forest|stars|wall|none";
const BARE_ID = new RegExp(`^bare_(${SHELLS})_(${GROUNDS})_(${HORIZONS})(?:~.*)?$`);
export const bareId = (b: Bare, things: readonly string[] = []) => withThings(`bare_${b.shell}_${b.ground}_${b.horizon}`, things);
/** the facts in the id of a described place; nothing for a composed one */
export const bareOf = (id: unknown): Bare | undefined => { const m = typeof id === "string" ? BARE_ID.exec(id.trim().toLowerCase()) : null; return m ? { shell: m[1] as Bare["shell"], ground: m[2] as Bare["ground"], horizon: m[3] as Bare["horizon"], ...(m[3] === "stars" ? { night: true as const } : {}) } : undefined; };
export const OPEN_BARE: Bare = { shell: "open", ground: "earth", horizon: "sky" }, ROOM_BARE: Bare = { shell: "room", ground: "tiles", horizon: "wall" };
/** the most things one place names: more would hide the people */
const MOST = 9;
/** an id with things put into it: each once, unknown names left out */
export function withThings(id: string, things: readonly string[]): string {
  const [base, ...had] = id.split("~"), all = [...had, ...things], seen = new Set<string>();
  return [base, ...all.filter((t) => { const n = t.split(/[.@]/)[0]; return setThing(n) && !seen.has(n) && !!seen.add(n); }).slice(0, MOST)].join("~");
}
const FY = 1240;
const FAR_OF: Record<Bare["horizon"], string | null> = { sky: "field_horizon", sea: "sea_horizon", hills: "hills_low", mountains: "hills_low", city: "skyline_modern", forest: "jungle_canopy", stars: null, wall: "wall_plaster", none: null };
const FLOOR_OF: Record<Bare["ground"], [part: string, colours?: string[]]> = {
  earth: ["ground_sand", ["#b08a62", "#a98560", "#b8946c"]], grass: ["ground_grass"], sand: ["ground_sand", ["#e6c88e", "#dcbc82"]], rust: ["ground_sand", ["#c0683e", "#b45e38"]], rock: ["ground_sand", ["#8d8a88", "#7f7c7a"]], snow: ["ground_sand", ["#eef3fa", "#e6edf6"]], ice: ["ground_sand", ["#cfe6f2", "#c2deee"]],
  road: ["ground_road"], tiles: ["floor_tile"], planks: ["floor_wood"], metal: ["floor_tile"], water: ["ground_water"], cloud: ["ground_sand", ["#f4f6fb"]], none: ["ground_sand", ["#141a30"]],
};
/** pixels one metre of a thing has at scale 1: behind the people out of doors, and in a room or near us */
export const FAR_M = 128, NEAR_M = 270;
/** where things stand across the picture: the first ones at the sides, the middle belongs to the people */
const SPOTS = [0.74, 0.24, 0.5, 0.94, 0.06, 0.36, 0.64];
/** The slots of the things a place names. "a/b" is one or the other (by the reel), "?" is there or not, ".2" and ".3" are some and many. */
export function thingSlots(list: readonly string[], out: boolean): Recipe["layers"] {
  const layers: Recipe["layers"] = {}, add = (l: "sky" | "far" | "mid" | "near", s: Slot) => { (layers[l] ??= []).push(s); };
  const told = list.flatMap((q) => { const p = q.endsWith("?") ? 0.6 : 1, [head, turn] = q.replace("?", "").split("@"), [names, n] = head.split("."), from = names.split("/").filter((x) => setThing(x)), t = setThing(from[0]); return t ? [{ from, t, n: Math.max(1, Math.min(3, Number(n) || 1)), p, turn: Number(turn) || 0 }] : []; }), row = told.filter((q) => q.turn).length;
  const slot = (q: (typeof told)[number], s: Partial<Slot>): Slot => ({ from: q.from, ...(q.p < 1 ? { p: q.p } : {}), ...s }), size = (t: SetThing, most: number, w: number, h: number): [number, number] => { const k = Math.min(most, w / (t.w * FAR_M), h / (t.h * FAR_M)); return [k * 0.94, k]; };
  for (const q of told.filter((x) => x.t.band === "T")) if (q.t.tags.includes("bridge")) add("mid", slot(q, { x: [0.5, 0.5], y: FY + 40, w: 1800, s: [1, 1] })); else add("far", slot(q, { x: [0.5, 0.5], y: FY + 8, w: 1800, ...(out ? {} : { o: { in: 1 } }) }));
  if (out) {
    let spot = 0, up = 0; const next = (): [number, number] => { const x = SPOTS[spot++ % SPOTS.length]; return [x - 0.03, x + 0.03]; };
    // (the tallest stands nearest the middle: a rocket is what they came to see)
    for (const q of [...told].sort((a, b) => (/[FM]/.test(b.t.band) && b.n < 2 ? b.t.h : 0) - (/[FM]/.test(a.t.band) && a.n < 2 ? a.t.h : 0))) {
      const { t, n } = q, b = t.band;
      if (q.turn && b !== "T") { const x = row > 1 ? 0.15 + (0.7 * (q.turn - 1)) / (row - 1) : 0.5; add("mid", slot(q, { x: [x - 0.01, x + 0.01], y: row > 1 ? FY - 26 : FY + 24, s: size(t, 0.8, 2050 / Math.max(3, row), 960).map((v) => v / 1.3) as [number, number] })); }
      else if (b === "S") add("sky", slot(q, { x: up++ % 2 ? [0.72, 0.8] : [0.2, 0.3], y: [560, 620], s: [0.72, 0.8] }));
      else if (b === "C") add("mid", slot(q, { x: [0.5, 0.5], y: 210, s: [0.9, 0.9] }));
      else if (b === "F") add("mid", slot(q, { x: next(), y: FY + 24, s: size(t, 0.62, t.w > 14 ? 4000 : 560, 1000).map((v) => v / 1.3) as [number, number] }));
      else if (b === "N") { add("near", slot(q, { n: [n, n], edges: true, x: [0.02, 0.98], y: [FY + 190, FY + 320], s: [0.62, 0.8], gap: true, flip: true, o: { in: 1 } })); if (n > 1) add("mid", slot(q, { n: [n, n + 1], x: [0.04, 0.96], y: [FY + 50, FY + 120], s: [0.8, 1], flip: true })); }
      else if (n > 1) add("mid", slot(q, { n: [n, n * 2], x: [0, 1], y: [FY + 14, FY + 50], s: size(t, 0.78, 420, 760).map((v, i) => v * (0.8 + i * 0.2)) as [number, number], gap: true, flip: true }));
      else add("mid", slot(q, { x: next(), y: [FY + 44, FY + 70], s: size(t, 0.8, 620, 760) }));
    }
    return layers;
  }
  // a room: what stands along the wall shares its length; what hangs goes over the low things
  const stand = told.filter((q) => !/[THCS]/.test(q.t.band)), full = stand.reduce((s, q) => s + q.t.w + 0.35, 0), k = Math.max(0.6, Math.min(0.86, 1120 / (full * NEAR_M))), tall: [number, number, number][] = []; let x = 0.5 - (full * k * NEAR_M) / 2160;
  for (const q of stand) { const half = ((q.t.w + 0.35) * k * NEAR_M) / 2160, at = Math.max(0.03, Math.min(0.97, x + half)); x += half * 2; if (q.t.h > 1.5) tall.push([at - half, at + half, 0.35]); add("mid", slot(q, { x: [at - 0.008, at + 0.008], y: [FY + 36, FY + 60], s: [k * 0.97, k], o: { in: 1 } })); }
  // (each takes the place where it covers least: not another hung thing, not a tall wardrobe)
  const hung = told.filter((q) => q.t.band === "H"), kh = Math.min(0.9, 1000 / Math.max(1, hung.reduce((n, q) => n + (q.t.w + 0.2) * NEAR_M, 0))), taken: [number, number, number][] = tall;
  const wide = hung.filter((q) => q.t.w > 1.2); for (const q of [...wide, ...hung.filter((z) => !wide.includes(z))]) { const aim = wide.length > 1 && wide.includes(q) ? (wide.indexOf(q) + 0.5) / wide.length : 0.5, half = ((q.t.w + 0.15) * kh * NEAR_M) / 2160; let at = 0.5, best = Infinity; for (let c = 0.06; c < 0.95; c += 0.02) { const cost = taken.reduce((n, [l, r, w]) => n + w * Math.max(0, Math.min(r, c + half) - Math.max(l, c - half)), 0) + 5 * (Math.max(0, half - c) + Math.max(0, c + half - 1)) + Math.abs(c - aim) * (aim === 0.5 ? 0.05 : 0.3); if (cost < best) { best = cost; at = c; } } taken.push([at - half, at + half, 3]); add("mid", slot(q, { x: [at - 0.005, at + 0.005], y: /menu|departure|clock/.test(q.t.id) ? FY - 640 : FY - 380, s: [kh * 0.97, kh], o: { in: 1 } })); }
  for (const q of told.filter((z) => z.t.band === "C")) add("mid", slot(q, { x: q.n > 1 ? [0.1, 0.9] : [0.42, 0.58], n: [q.n, q.n], y: 235, s: [0.8, 0.9], o: { in: 1 } }));
  return layers;
}
/** The grammar of a described place: sky or wall, ground, one line far away, and the things it names. No hut, no tree, no palm, no bird, no person that nobody told. */
export function bareRecipe(b: Bare, things: readonly string[] = []): Recipe {
  const out = b.shell === "open" || b.shell === "void", dark = b.horizon === "stars" || b.shell === "void", deck = b.ground === "planks" && out, farPart = out ? FAR_OF[b.horizon] : "wall_plaster", [floor0, colours] = FLOOR_OF[b.ground], floor = deck ? "floor_deck" : floor0, full = { x: [0.5, 0.5] as [number, number], y: FY, w: 1800 };
  const red = b.ground === "rust" ? { farA: ["#b06a48"], farB: ["#8e4f38"] } : {}, wall = b.shell === "cabin" ? ["#aab4c0", "#9fabb8"] : b.shell === "cave" ? ["#5a524c", "#4e4842"] : ["#c9d3da", "#d8d2c4", "#c4d2c6"], stone = b.horizon === "mountains" ? { farA: ["#8a93a4"], farB: ["#6f7a8e"] } : {}, more = thingSlots(things, out), iron = b.ground === "metal";
  return {
    id: bareId(b, things), name: { en: "a described place", bn: "বর্ণনার জায়গা" }, group: out ? "natural" : "interior", outdoor: out, words: [], tags: ["bare"], says: "only what the script says: ground, sky or wall, and the things it names",
    layers: {
      ...(out ? { sky: [{ from: ["sky_dome"], ...full, y: FY + 80, o: { h: 1500 } }, { from: ["stars"], x: [0.5, 0.5], y: FY - 380, w: 1500, o: { h: 860 } }, ...(dark ? [] : [{ from: ["sun"], x: [0.6, 0.85], y: [240, 330] }, { from: ["moon"], x: [0.62, 0.86], y: [210, 300] }] as Slot[]), ...(more.sky ?? [])] as Slot[] } : {}),
      far: [...(farPart ? [{ from: [farPart], ...full }] : []), ...(more.far ?? [])] as Slot[],
      ...(more.mid ? { mid: more.mid } : {}),
      ground: [{ from: [floor], ...full, o: { h: 760, ...(b.ground === "water" ? { kind: b.horizon === "sea" ? "sea" : "lake", shore: 1 } : {}) } }],
      ...(more.near ? { near: more.near } : {}),
    },
    // (only the stage's own light words are left: a black sky at noon is a night hour)
    defaults: { weather: "clear", season: b.ground === "grass" ? "sharat" : "hemonto", culture: "global", ...(b.ground === "rust" ? { air: "rust" as const } : {}), ...(dark ? { hour: 23 } : {}) },
    pal: { ...(colours ? { ground: colours } : {}), ...stone, ...red, ...(out ? (iron ? { floor: ["#8c96a2"] } : {}) : { wall, floor: b.shell === "cabin" || iron ? ["#8c96a2"] : b.shell === "cave" ? ["#4a443e"] : ["#cfc8ba", "#d6d2c8"] }) },
    ...(out ? {} : { depth: { sky: 0.9, far: 0.92, mid: 0.95, ground: 1, near: 1, framers: 1.2 } }),
  };
}
const made = new Map<string, Recipe>();
/** The recipe of any id with things in it, a described place or a composed one with something more; nothing when it is neither. */
export function describedRecipe(id: string, known: (id: string) => Recipe | undefined): Recipe | undefined {
  const [base, ...raw] = id.split("~"), b = bareOf(base); if (!b && !raw.length) return undefined; const had = made.get(id); if (had) return had;
  const things = withThings("", raw).split("~").slice(1), first = b ? undefined : known(base); if (!b && !first) return undefined;
  const more = first ? thingSlots(things, first.outdoor) : {}, r: Recipe = b ? bareRecipe(b, things) : { ...first!, id: withThings(base, things), layers: { ...first!.layers, ...Object.fromEntries((Object.keys(more) as (keyof typeof more)[]).map((l) => [l, [...(first!.layers[l] ?? []), ...(more[l] ?? [])]])) } };
  if (made.size > 200) made.clear(); made.set(id, r); return r;
}
