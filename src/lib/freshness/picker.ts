import type { Shot, Staging } from "../../remotion/stage/types";
import { rng } from "../../remotion/stage/seed";
import { LIGHT_PRESETS, NEAR, REROLL_ORDER, WEIGHTS, WINDOW, lightById, type Lever, type LightFamily } from "./data";
import type { ReelLook } from "./signature";

/**
 * The picker (MASTER §4): compares a draft reel with the page's recent reels, finds what repeats too soon, and
 * re-rolls it in the fixed order light → palette → framer → dressing → crowd → module → place. It is pure (no I/O)
 * and deterministic for a given reel key and memory, so a re-run of the same reel picks the same way.
 */

const jaccard = (a: string[], b: string[]): number => {
  if (!a.length && !b.length) return 1;
  const A = new Set(a), B = new Set(b);
  let both = 0;
  for (const x of A) if (B.has(x)) both++;
  return both / (A.size + B.size - both);
};

/** 0 (the same look) .. 1 (nothing in common), weighted by what a viewer notices first */
export function lookDistance(a: ReelLook, b: ReelLook): number {
  const paletteLight = 0.5 * (a.palette === b.palette ? 0 : 1) + 0.5 * (1 - jaccard(a.lights, b.lights));
  return WEIGHTS.paletteLight * paletteLight + WEIGHTS.props * (1 - jaccard(a.props, b.props)) + WEIGHTS.camera * (1 - jaccard(a.camera, b.camera))
    + WEIGHTS.layout * (1 - jaccard(a.layout, b.layout)) + WEIGHTS.cast * (1 - jaccard(a.cast, b.cast));
}

/** what the picker chose: a light preset per set, and palettes best first (for the Art Director) */
export type Picks = {
  lights: (string | null)[];
  palettes: string[];
};
export type Repeat = { rule: string; lever: Lever | null; fixed: boolean; note: string };
export type Verdict = { picks: Picks; repeats: Repeat[]; nearest: { key: string; distance: number } | null; levers: Lever[] };

/** a fixed shuffle of `list` for this reel, so ties break the same way every time and differently per reel */
function rotate<T>(list: T[], seed: number): T[] {
  const r = rng(seed), out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

export type PickContext = {
  /** the engine light of each set (SetPlan.light) */
  families: string[];
  /** sets whose hour the script or director already chose: their light is never re-rolled */
  lockedSets?: Set<number>;
  /** the palettes this art style can paint, house look first */
  palettes?: string[];
  /** a new version of a reel keeps its look: nothing is re-rolled, only reported */
  keep?: boolean;
  seed: number;
};

/**
 * Judges a draft against the page memory (newest first; entries of the same reel are ignored) and chooses the
 * variation. Never throws: junk in the memory was already dropped by readLook.
 */
export function pickVariation(draft: ReelLook, memory: ReelLook[], ctx: PickContext): Verdict {
  const recent = memory.filter((m) => m && m.key !== draft.key).slice(0, WINDOW.memory);
  const last = (n: number) => recent.slice(0, n);
  const repeats: Repeat[] = [];
  const levers = new Set<Lever>();

  // ── light (lever 1): per set, a preset of the same family that is neither in the last 5 reels nor in a recent
  //    (place, palette, light) triple; the current one is kept when it is fine (the smallest change)
  const usedLights = new Set(last(WINDOW.lightPreset).flatMap((m) => m.lights));
  const usedTriples = new Set(last(WINDOW.placePaletteLight).flatMap((m) => m.triples));
  const lights: (string | null)[] = draft.lights.map((cur, k) => {
    const place = draft.places[k] ?? "unknown";
    const fam = (lightById(cur)?.family ?? ctx.families[k] ?? "day") as LightFamily;
    const tripleOf = (l: string) => `${place}|${draft.palette}|${l}`;
    const fine = (l: string) => !usedLights.has(l) && !usedTriples.has(tripleOf(l));
    const tripleHit = usedTriples.has(tripleOf(cur));
    if (fine(cur)) return null;
    if (ctx.keep || ctx.lockedSets?.has(k)) {
      if (tripleHit) repeats.push({ rule: "place+palette+light in 10", lever: null, fixed: false, note: `set ${k + 1}: ${place} in ${draft.palette} at ${cur} was used in the last ${WINDOW.placePaletteLight} reels (kept: ${ctx.keep ? "a new version keeps its look" : "the script set the hour"})` });
      return null;
    }
    const options = rotate(LIGHT_PRESETS.filter((l) => l.auto && l.family === fam && l.id !== cur).map((l) => l.id), ctx.seed + k);
    const best = options.find(fine) ?? options.find((l) => !usedTriples.has(tripleOf(l)))
      // all used: the one used longest ago
      ?? [...options].sort((a, b) => lastUse(recent, a) - lastUse(recent, b)).reverse()[0];
    if (!best) return null;
    levers.add("light");
    repeats.push({ rule: tripleHit ? "place+palette+light in 10" : "light preset in 5", lever: "light", fixed: !usedTriples.has(tripleOf(best)), note: `set ${k + 1}: light ${cur} -> ${best}` });
    return best;
  });

  // ── palette (lever 2): ranked for whoever picks the palette, least recently used with these places first
  const palettes = [...(ctx.palettes ?? [])].sort((a, b) => paletteScore(recent, draft, b) - paletteScore(recent, draft, a));
  const stillHit = draft.places.some((pl, k) => usedTriples.has(`${pl}|${draft.palette}|${lights[k] ?? draft.lights[k]}`));
  if (stillHit && palettes.length && palettes[0] !== draft.palette) {
    levers.add("palette");
    repeats.push({ rule: "place+palette+light in 10", lever: "palette", fixed: false, note: `palette ${draft.palette} repeats a recent place and light; ${palettes[0]} would not (the Art Director picks before this point)` });
  }

  // ── reported only: the levers that belong to other roles, and the tone and cast budgets
  const horrorPlaces = new Set(last(WINDOW.horrorPlace).filter((m) => m.horror).flatMap((m) => m.places));
  if (draft.horror && draft.places.some((p) => horrorPlaces.has(p))) {
    levers.add("place");
    repeats.push({ rule: "horror place in 10", lever: "place", fixed: false, note: `a horror reel again in ${draft.places.filter((p) => horrorPlaces.has(p)).join(", ")}: the set designer should pick another place family` });
  }
  if (draft.intensity >= 3 && last(WINDOW.intensity3).filter((m) => m.intensity >= 3).length >= WINDOW.intensity3Max)
    repeats.push({ rule: "intensity 3 in <=3 of 10", lever: null, fixed: false, note: `intensity 3 already in ${WINDOW.intensity3Max} of the last ${WINDOW.intensity3} reels` });
  const spooky = (m: ReelLook) => m.preset === "spooky_comic" || m.horror;
  if (spooky(draft) && last(WINDOW.spookyHorror).filter(spooky).length >= WINDOW.spookyHorrorMax)
    repeats.push({ rule: "spooky or horror in <=4 of 10", lever: null, fixed: false, note: `spooky or horror already in ${WINDOW.spookyHorrorMax} of the last ${WINDOW.spookyHorror} reels` });
  const castSeen = new Set(last(WINDOW.castLooks).flatMap((m) => m.cast));
  const castAgain = draft.cast.filter((c) => castSeen.has(c)).length;
  if (castAgain) { levers.add("module"); repeats.push({ rule: "non-canon looks in 30", lever: null, fixed: false, note: `${castAgain} cast look(s) already used in the last ${WINDOW.castLooks} reels (casting should vary them, or mark them canon)` }); }
  const fmt = last(WINDOW.format);
  if (draft.format && fmt.length === WINDOW.format && fmt.every((m) => m.format === draft.format))
    repeats.push({ rule: "format differs from previous 2", lever: null, fixed: false, note: `a third ${draft.format} in a row` });

  let nearest: Verdict["nearest"] = null;
  for (const m of recent) { const d = lookDistance(draft, m); if (!nearest || d < nearest.distance) nearest = { key: m.key, distance: Math.round(d * 1000) / 1000 }; }
  if (nearest && nearest.distance < NEAR) repeats.push({ rule: "near repeat", lever: null, fixed: false, note: `looks close to a recent reel (distance ${nearest.distance})` });

  return { picks: { lights, palettes }, repeats, nearest, levers: REROLL_ORDER.filter((l) => levers.has(l)) };
}

/** how many reels ago a light was last used (memory length when never) */
function lastUse(recent: ReelLook[], light: string): number {
  const i = recent.findIndex((m) => m.lights.includes(light));
  return i < 0 ? recent.length : i;
}

/** higher is fresher: not with these places recently, then not used recently at all */
function paletteScore(recent: ReelLook[], draft: ReelLook, palette: string): number {
  const triples = new Set(recent.slice(0, WINDOW.placePaletteLight).flatMap((m) => m.triples));
  const clash = draft.places.some((pl, k) => triples.has(`${pl}|${palette}|${draft.lights[k]}`)) ? 0 : 100;
  const i = recent.findIndex((m) => m.palette === palette);
  return clash + (i < 0 ? 50 : i);
}

/**
 * Applies the live picks to a finished staging and returns a NEW staging (the input is not changed):
 *  - a set's light preset becomes `timeOfDay` on each of its shots that has none (linked shots too, so a replay
 *    matches its source); the default preset of a family writes nothing, so play.ts sees what it saw before.
 * No camera key is touched: the reel is filmed after this.
 */
export function applyPicks(staging: Staging, picks: Picks): { staging: Staging; changed: boolean } {
  const shots = Array.isArray(staging?.shots) ? staging.shots : [];
  let changed = false;
  const next: Shot[] = shots.map((sh) => {
    let out = sh;
    const k = typeof sh?.set === "number" ? sh.set : 0;
    const preset = picks.lights[k] ? lightById(picks.lights[k]!) : undefined;
    if (preset && !preset.isDefault && sh && sh.timeOfDay === undefined) { out = { ...out, timeOfDay: preset.hour }; changed = true; }
    return out;
  });
  return changed ? { staging: { ...staging, shots: next }, changed } : { staging, changed };
}
