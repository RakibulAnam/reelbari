import type { Palette } from "../studio/palettes";

/**
 * The freshness engine's data (MASTER §4, 08 §4.1 and §4.4): light presets, extra palettes, hook framings, the
 * distance weights, the rule windows and the fixed re-roll order. Data only, so tuning freshness never means
 * touching the picker.
 */

/** The engine's four lights (catalog.ts LIGHTS). A preset never leaves its family, so a script's night stays night. */
export type LightFamily = "day" | "evening" | "night" | "lit";

/**
 * A light preset is an hour inside one engine light. The hour is written to the shot's `timeOfDay` (contract v2),
 * which the renderers use to tint the sky and shadows; the family's default hour is what play.ts already assumes,
 * so picking the default changes nothing. `auto: false` presets need the script to ask for them (a storm, fog, a
 * power cut): the picker never chooses those on its own.
 */
export type LightPreset = { id: string; family: LightFamily; hour: number; note: string; auto: boolean; isDefault?: boolean };

export const LIGHT_PRESETS: LightPreset[] = [
  { id: "morning", family: "day", hour: 8.5, note: "fresh low morning sun, long soft shadows", auto: true },
  { id: "noon", family: "day", hour: 12, note: "flat bright noon, short shadows", auto: true, isDefault: true },
  { id: "afternoon", family: "day", hour: 15, note: "warm, slightly slanted afternoon light", auto: true },
  { id: "late_afternoon", family: "day", hour: 16.5, note: "amber light just before golden hour", auto: true },
  { id: "golden_hour", family: "evening", hour: 17.3, note: "deep gold, everything glows", auto: true },
  { id: "sunset", family: "evening", hour: 18, note: "orange sky, the sun on the horizon", auto: true, isDefault: true },
  { id: "dusk", family: "evening", hour: 18.7, note: "pink and violet after the sun has gone", auto: true },
  { id: "blue_hour", family: "evening", hour: 19.3, note: "cool blue twilight, first lamps", auto: true },
  { id: "night_moon", family: "night", hour: 23, note: "moonlit night, blue shadows", auto: true, isDefault: true },
  { id: "late_night", family: "night", hour: 2, note: "the darkest hour, nearly no sky light", auto: true },
  { id: "lamp_evening", family: "lit", hour: 20, note: "lamps on, a little dusk left outside", auto: true },
  { id: "lamp", family: "lit", hour: 21, note: "lamps on, black night outside", auto: true, isDefault: true },
  { id: "lamp_late", family: "lit", hour: 22.5, note: "a late lamp, the house asleep", auto: true },
  // only when the script asks for them
  { id: "dawn", family: "day", hour: 6, note: "first light, mist, the call to prayer", auto: false },
  { id: "foggy_morning", family: "day", hour: 7, note: "a winter fog morning (Sheet)", auto: false },
  { id: "storm_grey", family: "day", hour: 13, note: "a dark grey storm sky at midday", auto: false },
  { id: "load_shedding", family: "lit", hour: 21, note: "a power cut: candle or charger light only", auto: false },
];

export const LIGHT_FAMILIES: LightFamily[] = ["day", "evening", "night", "lit"];
export const lightById = (id: string): LightPreset | undefined => LIGHT_PRESETS.find((l) => l.id === id);
export const defaultLight = (family: LightFamily): LightPreset => LIGHT_PRESETS.find((l) => l.family === family && l.isDefault)!;
/** the preset a set's light and hour come to: the nearest preset of its family (the default when no hour is set) */
export function lightPresetOf(family: string, hour?: number): string {
  const fam = (LIGHT_FAMILIES as string[]).includes(family) ? (family as LightFamily) : "day";
  if (typeof hour !== "number" || !Number.isFinite(hour)) return defaultLight(fam).id;
  const near = LIGHT_PRESETS.filter((l) => l.family === fam).sort((a, b) => Math.abs(a.hour - hour) - Math.abs(b.hour - hour))[0];
  return near?.id ?? defaultLight(fam).id;
}

/**
 * Extra palettes from 08 §4.1 (cultural sets). They are data in the studio's own Palette shape, but `ready: false`
 * until the Art Director's list (studio/palettes.ts, owned elsewhere) offers them: the picker only proposes
 * palettes the paint box can really paint.
 */
const BOTTOMS = ["#3b3f52", "#5a4a3f", "#e9e2d0"];
export const EXTRA_PALETTES: (Palette & { ready: boolean })[] = [
  { id: "boishakh", note: "Pohela Boishakh: red and white, alpona, masks", walls: "soft", clothes: ["#d62f2f", "#f4efe6", "#f2b705", "#2e7d4f", "#7a2e8e", "#ef7d22"], bottoms: BOTTOMS, accent: "#d62f2f", ready: false },
  { id: "monsoon", note: "Borsha: wet greens, grey sky, deep blue", walls: "soft", clothes: ["#2e8b57", "#2f6db5", "#e0b12a", "#8c4a2f", "#6b5bd1", "#d9534f"], bottoms: BOTTOMS, accent: "#2e8b57", ready: false },
  { id: "eid-pastel", note: "Eid: soft pastels, moon gold, lanterns", walls: "soft", clothes: ["#f4a6c1", "#9ad0ec", "#c9e4a6", "#f7d488", "#c7b3f0", "#f6b38a"], bottoms: BOTTOMS, accent: "#e2b33c", ready: false },
  { id: "victory", note: "Victory and Language Day: bottle green and red", walls: "soft", clothes: ["#006a4e", "#d0202e", "#f2c81e", "#2f5fa8", "#f4efe6", "#7a4a2a"], bottoms: BOTTOMS, accent: "#d0202e", ready: false },
  { id: "rickshaw-neon", note: "rickshaw art: neon pink, cyan, lime, chrome", walls: "vivid", clothes: ["#ff2e88", "#00c2d1", "#9be22d", "#ffd21f", "#8a3ffc", "#ff6b1a"], bottoms: BOTTOMS, accent: "#ff2e88", ready: false },
];

/** Hook framings the re-roll may try, in order. The engine's own sizes; a move is how the camera drifts. */
export const HOOK_SIZES = ["wide", "medium", "close", "two", "insert"] as const;
/**
 * Camera moves as the viewer feels them, from CamKey.push: none written is the engine's slow drift (0.05);
 * 0 holds still; a strong push is a felt push-in. A set that moves (`setMotion`) counts as a move (MASTER §4).
 */
export const HOOK_MOVES = { static: 0, drift: 0.05, push: 0.15 } as const;
export type HookMove = keyof typeof HOOK_MOVES | "set_motion" | string;

/** Distance weights over the last 30 reels (MASTER §4): what a viewer notices first weighs most. */
export const WEIGHTS = { paletteLight: 0.3, props: 0.25, camera: 0.2, layout: 0.15, cast: 0.1 } as const;

/** How many reels each rule looks back over (MASTER §4). */
export const WINDOW = {
  memory: 30, hook: 10, placePaletteLight: 10, horrorPlace: 10, lightPreset: 5, castLooks: 30,
  intensity3: 10, intensity3Max: 3, spookyHorror: 10, spookyHorrorMax: 4, format: 2,
} as const;
/** below this distance from a recent reel, the reel is reported as a near repeat */
export const NEAR = 0.25;

/**
 * The fixed re-roll order (MASTER §4): when a pick repeats too recently, the cheapest lever that changes the look
 * is tried first. `live` levers act at the end of the studio; the others are reported for the roles that own them
 * (the Art Director's palette, the set designer's dressing ...) until those roles call the picker themselves.
 */
export const REROLL_ORDER = ["light", "palette", "framer", "dressing", "crowd", "module", "place"] as const;
export type Lever = (typeof REROLL_ORDER)[number];
export const LIVE_LEVERS: Lever[] = ["light", "framer"];
