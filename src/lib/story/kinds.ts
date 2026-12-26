/** WHAT AN ID NAMES, by its own words: land and rooms, what lives in water, what stays in the air. English ids of the record, never the script's words. */
import { beastRecipe } from "../../remotion/recipe/species";
import type { Rec, Told } from "./types";
/** a stretch of land, the sky, a room: one is in it or on it, and it is never built as a thing that stands there ("mountain-sky", "path-ahead-of-rafi", "laundry-room") */
export const isArea = (id: string): boolean => /(?:^|-)(?:headland|cape|cove|promontory|peninsula|coast|coastline|sky|air|horizon|distance|room|hall|corridor|path|way|road|street|lane|area|spot|edge|shore|shoreline|bank|side|field|garden|yard|courtyard|land|scenery|view|world|town|village|city|market|forest|woods?|jungle|desert|sand|dunes?|meadow|mountains?|hills?|valley|cliff|quay|harbou?r|station|airfield|runway|outside|inside|ahead|middle|centre|center|corner|surroundings|stores?|shops?|buildings?|corals?|reefs?|seaweeds?|kelp|(?:ship)?wrecks?|masts?|hull|pitch|crease|boundary|stands|grandstand|gallery|galleries|pavilion|dugout|touch-?line|goal-?line|team|teams|squad|players|spectators|fans|audience|dust|foot-?prints?|horizon|storms?|winds?|thunder|lightning|surface|depths?|deep|(?:sea|ocean|river|lake)-?(?:bed|floor|bottom))$/.test(id.replace(/-(?:of|ahead|by|near|in|at|to|behind|before|beside|under|over|above|around|past)(?:-.*)?$/, ""));
/** the animals that draw this cart: they pull it, or stand before it from the first sentence to the last */
export const pulledBy = (told: Told, rec: Rec, car: string): string[] => rec.cast.map((c) => c.id).filter((w) => !!beastRecipe(w.replace(/-/g, " ")) || !!beastRecipe(rec.cast.find((c) => c.id === w)!.what)).filter((w) => told.deeds.some((d) => d.who === w && d.do === "pull" && (d.to === car || d.with === car)) || (told.is[w] ?? []).some((s) => s.v.rel === "before" && s.v.of === car));
/** what lives in water */
export const OF_SEA = /\b(?:dolphins?|whales?|porpoises?|orcas?|sharks?|fish(?:es)?|salmon|marlin|swordfish|seals?)\b/;
/** what never stands: it is in the air as long as it is there */
export const OVERHEAD = /* (what is fixed there hangs over the heads) */ /(?:^|-)(?:ceiling|rafters?|roof-?beam)$/;
export const HOVERS = /\b(?:butterfl(?:y|ies)|bees?|moths?|dragonfl(?:y|ies)|firefl(?:y|ies)|wasps?|mosquito(?:e?s)?|drones?|quad ?copters?)$/;
/** what stays up by itself */
export const ALOFT = /\b(?:drone|kite|balloons?|ufo|satellite|airship|bubbles?)$/;
/** what has no weight, or keeps itself up: it is never on the floor unless it falls */
export const FLOATS = /\b(?:drone|kite|balloons?|ufo|satellite|airship|bubbles?|lights?|glow|orb|fireball|smoke|steam|mist|fog|clouds?|spirit|stars?|fireflies|firefly)$/;
