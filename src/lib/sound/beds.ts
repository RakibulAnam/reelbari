import { RATE, bufOf, clamp, dbToGain, fadeEdges, fin, highpass, hashStr, loopify, toLoudness, type Buf } from "./dsp";
import { texture, type TextureId } from "./textures";

/**
 * Ambience beds (MASTER §2.7 "Beds and music", 07 §6.2): one loopable bed per place kind and time of day, mixed
 * from the textures in textures.ts. A bed is rendered once per (id, seconds, seed) and loops without a seam, so a
 * 90-second reel needs one 30-second file per place.
 *
 * Beds are normalised to BED_LUFS; the mixer (src/remotion/sound) sets them well under the voice (07 §6.6:
 * ambience about -24 dB). Respect (07 §6.2): no azan or other call to prayer is ever synthesised here; those come
 * only from licensed recordings through the recorded tier, low in the mix and never cut for a joke.
 */

export const BED_LUFS = -23;
export const BED_SECONDS = 30;

export type BedDef = { id: string; name: { en: string; bn?: string }; says: string; layers: readonly [TextureId, number][] };

export const BEDS = {
  village_day: { id: "village_day", name: { en: "village by day", bn: "গ্রামের দুপুর" }, says: "birds, a crow now and then, a breeze in the palms", layers: [["birds", 0], ["crow", -8], ["wind", -14]] },
  village_evening: { id: "village_evening", name: { en: "village evening", bn: "গ্রামের সন্ধ্যা" }, says: "crickets and frogs come up, a dog far off, the last birds", layers: [["crickets", 0], ["frogs", -5], ["dogs", -12], ["birds", -16]] },
  village_night: { id: "village_night", name: { en: "village night", bn: "গ্রামের রাত" }, says: "crickets, an owl, a little wind; near silence for horror", layers: [["crickets", 0], ["owl", -8], ["wind", -16], ["dogs", -18]] },
  dhaka_street: { id: "dhaka_street", name: { en: "Dhaka street", bn: "ঢাকার রাস্তা" }, says: "traffic roar, horns, rickshaw bells, people", layers: [["traffic", 0], ["horns", -3], ["rickshaw_bells", -6], ["murmur", -9]] },
  city_roof: { id: "city_roof", name: { en: "city rooftop", bn: "ছাদ" }, says: "the city below, wind up high, pigeons", layers: [["wind", -4], ["traffic", -6], ["horns", -12], ["birds", -14]] },
  market: { id: "market", name: { en: "market / bazar", bn: "বাজার" }, says: "a crowd haggling, bells, distant horns", layers: [["murmur", 0], ["rickshaw_bells", -12], ["horns", -16]] },
  rain_tin: { id: "rain_tin", name: { en: "rain on a tin roof", bn: "টিনের চালে বৃষ্টি" }, says: "heavy monsoon rain ringing on tin", layers: [["rain_tin", 0], ["thunder", -14]] },
  rain_light: { id: "rain_light", name: { en: "light rain", bn: "ঝিরঝিরে বৃষ্টি" }, says: "soft rain on leaves", layers: [["rain_light", 0], ["rain_leaves", -8]] },
  storm: { id: "storm", name: { en: "storm", bn: "ঝড়" }, says: "rain, gusts and thunder", layers: [["storm", 0]] },
  office: { id: "office", name: { en: "office hum", bn: "অফিস" }, says: "AC hum, typing, a quiet room", layers: [["ac_hum", 0], ["typing", -6], ["room", -10]] },
  classroom: { id: "classroom", name: { en: "classroom", bn: "ক্লাসরুম" }, says: "children chattering, chalk, a fan", layers: [["kids", 0], ["chalk", -9], ["fan", -10]] },
  home: { id: "home", name: { en: "home interior", bn: "ঘরের ভেতর" }, says: "the ceiling fan, a quiet room, the street far away", layers: [["fan", 0], ["room", -6], ["traffic", -20]] },
  night_jungle: { id: "night_jungle", name: { en: "night jungle", bn: "রাতের জঙ্গল" }, says: "insects, frogs, an owl (Sundarbans at night)", layers: [["insects", 0], ["crickets", -3], ["frogs", -6], ["owl", -10]] },
  ghat: { id: "ghat", name: { en: "river ghat", bn: "নদীর ঘাট" }, says: "water lapping, birds, a breeze, voices across the water", layers: [["river", 0], ["birds", -10], ["wind", -14], ["murmur", -18]] },
  field: { id: "field", name: { en: "open field", bn: "মাঠ" }, says: "wind over paddy, birds, insects", layers: [["wind", 0], ["birds", -6], ["insects", -16]] },
  sea: { id: "sea", name: { en: "sea shore", bn: "সমুদ্র" }, says: "waves and wind", layers: [["sea", 0], ["wind", -12]] },
  room_tone: { id: "room_tone", name: { en: "room tone" }, says: "a quiet room (the floor under every interior)", layers: [["room", 0]] },
} as const satisfies Record<string, BedDef>;
export type BedId = keyof typeof BEDS;
export const BED_IDS = Object.keys(BEDS) as BedId[];
export const isBed = (v: unknown): v is BedId => typeof v === "string" && Object.prototype.hasOwnProperty.call(BEDS, v);

/** time of day as the bed reads it */
export type BedTime = "day" | "evening" | "night";
/** An hour (0..24), or the words the timeline and the stage use ("golden", "evening", "lit", "rain"...), to a bed time. */
export function bedTime(v: unknown): BedTime {
  if (typeof v === "number" && Number.isFinite(v)) { const h = ((v % 24) + 24) % 24; return h >= 20 || h < 5 ? "night" : h >= 17 ? "evening" : h < 7 ? "evening" : "day"; }
  const s = typeof v === "string" ? v.toLowerCase() : "";
  if (/night|lit|midnight|dark/.test(s)) return "night";
  if (/golden|evening|dusk|sunset|dawn|sunrise/.test(s)) return "evening";
  return "day";
}

/**
 * The bed for a place (the timeline's place kind, a set's backdrop, or a word like "jungle"), a time of day and the
 * weather. Rain and storms win over the place; an unknown place gets room tone (indoors) or the village by day.
 */
export function bedFor(place: unknown, time?: unknown, weather?: unknown): BedId {
  const p = typeof place === "string" ? place.toLowerCase() : "";
  const w = typeof weather === "string" ? weather.toLowerCase() : "";
  const t = bedTime(time);
  const roomy = /home|room|office|class|shop|school|stage/.test(p);
  if (w === "storm") return "storm";
  if (w === "rain" || (typeof time === "string" && /rain|monsoon/.test(time.toLowerCase()))) return roomy && !/home|shop/.test(p) ? "rain_light" : "rain_tin";
  if (/jungle|forest|sundarban|wood/.test(p)) return t === "day" ? "field" : "night_jungle";
  if (/sea|beach|coast/.test(p)) return "sea";
  if (/ghat|river|pond|lake|boat/.test(p)) return t === "night" ? "village_night" : "ghat";
  if (/office/.test(p)) return "office";
  if (/class|school|college/.test(p)) return "classroom";
  if (/market|bazar|haat|mela|shop|stall/.test(p)) return t === "night" ? "dhaka_street" : "market";
  if (/roof/.test(p)) return "city_roof";
  if (/street|city|road|station|town/.test(p)) return "dhaka_street";
  if (/home|room|house|kitchen/.test(p)) return "home";
  if (/stage|board|paper/.test(p)) return "room_tone";
  if (/field|farm|paddy|park/.test(p)) return t === "night" ? "village_night" : t === "evening" ? "village_evening" : "field";
  // village, and anything unknown outdoors
  return t === "night" ? "village_night" : t === "evening" ? "village_evening" : "village_day";
}

/**
 * Renders a bed `seconds` long (default 30), loopable end to start, at BED_LUFS. An unknown id renders room tone.
 * The seed varies the details (which bird sings when) but never the character of the place.
 */
export function renderBed(id: string, seconds = BED_SECONDS, seed = 1): { samples: Buf; rate: number; id: BedId } {
  const bid: BedId = isBed(id) ? id : "room_tone";
  const def: BedDef = BEDS[bid];
  const sec = clamp(fin(seconds, BED_SECONDS), 4, 120);
  const xfade = Math.min(3, sec / 6);
  const total = sec + xfade;
  const out = bufOf(total);
  def.layers.forEach(([tex, db], k) => {
    const layer = texture(tex, total, (hashStr(`${bid}:${tex}`) ^ Math.imul((fin(seed, 1) >>> 0) + k, 0x9e3779b1)) >>> 0, 1);
    const g = dbToGain(db);
    for (let i = 0; i < out.length && i < layer.length; i++) out[i] += layer[i] * g;
  });
  // beds keep out of the voice's way at the bottom: no rumble under 70 Hz
  highpass(out, 70);
  const looped = loopify(out, xfade, RATE);
  toLoudness(looped, BED_LUFS, -6);
  return { samples: fadeEdges(looped, 0.002, 0.002), rate: RATE, id: bid };
}
