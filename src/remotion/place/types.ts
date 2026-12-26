/**
 * The place system's shared types (MASTER item 15, §2.1; 02-places §6–7).
 *
 * A place is never a fixed picture. It is a RECIPE (a small grammar: which parts may appear in which layer, how
 * many, where) run with a seed, plus MODIFIERS (time of day, weather, season, era, wealth, condition, culture)
 * that change the colours and swap or add parts. The result is a PlacePlan: plain data, every part with its
 * position and scale, which the 2D stage draws with PlaceLayer. The same recipe and seed always give the same
 * plan; a different seed (a different reel) gives a different arrangement of the same kind of place.
 */

/** The layer stack (02 §7.1), back to front. Each layer has a parallax depth: how much it moves with the camera. */
export const LAYERS = ["sky", "far", "mid", "ground", "near", "framers"] as const;
export type LayerName = (typeof LAYERS)[number];
/** parallax depth per layer: 0 never moves with the camera (the sky), 1 moves with the stage, above 1 moves faster (the foreground) */
export const DEPTH: Record<LayerName, number> = { sky: 0.03, far: 0.16, mid: 0.5, ground: 1, near: 1, framers: 1.35 };

// ───────────── modifier values ─────────────
/** named times of day (02 §6.1), each an hour; a plan may also carry any hour 0..24 */
export const TIMES = { predawn: 5, dawn: 6.2, morning: 8.5, noon: 12.5, afternoon: 15.5, golden: 17.2, dusk: 18.5, evening: 19.6, night: 22, deep_night: 1.5 } as const;
export type TimeName = keyof typeof TIMES;
/** 02 §6.2: the place's own weather (the stage's falling rain and snow are drawn by its WeatherLayer on top) */
export const PLACE_WEATHERS = ["clear", "cloudy", "overcast", "drizzle", "rain", "storm", "fog", "heat", "dust", "nor_wester", "snow"] as const;
export type PlaceWeather = (typeof PLACE_WEATHERS)[number];
/** the six Bangla seasons (02 §6.3) */
export const SEASONS = ["grishmo", "borsha", "sharat", "hemonto", "sheet", "boshonto"] as const;
export type Season = (typeof SEASONS)[number];
/** how well-off the place is: decides materials (tin or brick, plastic chair or sofa) */
export const WEALTHS = ["poor", "modest", "middle", "rich"] as const;
export type Wealth = (typeof WEALTHS)[number];
/** 02 §6.5 */
export const CONDITIONS = ["new", "lived_in", "messy", "worn", "abandoned", "ruined", "flooded", "burnt", "festive", "wedding_holud", "wedding", "eid", "puja", "election"] as const;
export type Condition = (typeof CONDITIONS)[number];
/** Bangla first; "global" draws no Bangla signs and no Bangla-only dressing */
export const CULTURES = ["bd", "in_wb", "global"] as const;
export type Culture = (typeof CULTURES)[number];
export const CROWDS = ["empty", "few", "busy", "packed"] as const;
export type CrowdLevel = (typeof CROWDS)[number];

/** Everything that changes a place without changing what it is. */
export type PlaceMods = {
  /** what the sky is besides its hour and its weather: the red dust over iron sand, or a night without a moon */
  air?: "rust" | "moonless";
  /** hour 0..24 */
  hour: number;
  weather: PlaceWeather;
  season: Season;
  /** an era key from the ladder (stage/eras.ts, kit/era.ts); "timeless" admits everything */
  era: string;
  /** the year that stands for the era (drives part swaps: tin roofs, poles, CNGs) */
  year: number;
  wealth: Wealth;
  condition: Condition;
  culture: Culture;
  crowd: CrowdLevel;
};

// ───────────── the plan ─────────────
/** One part placed in a layer. Coordinates are the stage's (1080 x 1920); (x, y) is the part's base centre. */
export type PartUse = {
  part: string;
  x: number;
  y: number;
  /** scale; a strip part (a skyline) uses `w` for its width instead */
  s: number;
  flip?: boolean;
  /** of a strip: from where to where the lens looks at it (its own px, with room to spare). The rest need not be drawn */
  seen?: [number, number];
  /** a seeded number 0..1 the drawer uses for its own small variation (window count, leaf angle, colour pick) */
  v: number;
  /** width in stage px, for strips and full-width parts */
  w?: number;
  /** extra options a recipe or modifier passes to the drawer (a sign's words, a wall material, a water kind) */
  o?: Record<string, string | number | boolean>;
};
export type PlanLayer = {
  name: LayerName;
  depth: number;
  items: PartUse[];
  /** a travelling strip (A10): its items repeat every `period` px and scroll at `speed` x the travel speed */
  strip?: { period: number; speed: number };
};
export type PlaceGroup = "natural" | "built" | "interior" | "vehicle" | "fantasy" | "filter";
/** colours the recipe and the modifiers settle before time of day is applied */
export type BasePalette = {
  wall: string; wall2: string; floor: string; floor2: string;
  ground: string; ground2: string; path: string;
  leaf: string; leaf2: string; trunk: string; flower: string;
  water: string; water2: string;
  roofTin: string; roofTile: string; thatch: string; mud: string; brick: string; plaster: string[]; wood: string; wood2: string; steel: string;
  cloth: string[]; sign: string[];
  farA: string; farB: string;
};
export type PlacePlan = {
  v: 1;
  recipe: string;
  name: { en: string; bn: string };
  group: PlaceGroup;
  outdoor: boolean;
  seed: number;
  mods: PlaceMods;
  pal: BasePalette;
  layers: PlanLayer[];
  /** a filter over the whole place (memory_flashback) */
  filter?: "memory" | "dream";
  /** ground travel in px per frame (a bus, a rickshaw ride): strips and the ground scroll; 0 holds still */
  travel: number;
  /** the stage light this plan stands for, for the stage's own night layer */
  light: "day" | "evening" | "night" | "lit";
  /** what was repaired or guessed, in plain words */
  notes: string[];
};
