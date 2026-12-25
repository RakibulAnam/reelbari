import { bareRecipe, describedRecipe, thingSlots, type Bare } from "./bare";
import type { BasePalette, Condition, Culture, LayerName, PlaceGroup, PlaceMods, Season, Wealth } from "./types";

/**
 * The 38 P0 place recipes (MASTER §2.1; 02 §1–5, §7.4) and the memory_flashback filter.
 *
 * A recipe is a GRAMMAR, not a picture: for each layer it lists slots; each slot names the parts it may draw
 * from, how many (a range), where across the stage, at what scale, and when it applies (season, night, wealth,
 * condition). The planner (plan.ts) runs it with a seed, so the same recipe in two reels gives two different
 * yards (one has a cowshed and a haystack on the left, the other a beda house, two banana plants and a tube well)
 * while one reel keeps its yard stable from shot to shot.
 *
 * Coordinates are the stage's: 1080 x 1920, the floor line (horizon or foot of the back wall) at y 1240.
 */
const F = 1240;

export type When = {
  season?: Season[]; night?: boolean; wealth?: Wealth[]; condition?: Condition[]; notCondition?: Condition[];
  weather?: PlaceMods["weather"][]; yearFrom?: number; yearTo?: number; culture?: Culture[];
};
export type Slot = {
  /** the parts this slot chooses among, one per placement */
  from: string[];
  /** how many: [min, max] (default 1) */
  n?: [number, number];
  /** chance the slot is used at all (default 1) */
  p?: number;
  /** across the stage as shares of its width; placements spread over the range with seeded jitter */
  x?: [number, number];
  /** stand only at the sides, keeping the middle (0.3–0.7) clear for the actors */
  edges?: boolean;
  /** stage y of the part's base, fixed or a range */
  y?: number | [number, number];
  /** scale range */
  s?: [number, number];
  /** strip width in px (full-width parts) */
  w?: number;
  /** keep apart from other placements of the same layer (buildings, wall dressing) */
  gap?: boolean;
  /** mirror some placements at random */
  flip?: boolean;
  o?: Record<string, string | number | boolean>;
  when?: When;
};
export type Recipe = {
  id: string;
  name: { en: string; bn: string };
  group: PlaceGroup;
  outdoor: boolean;
  /** words that pick this recipe from free text (English and Bangla) */
  words: string[];
  tags: string[];
  layers: Partial<Record<LayerName, Slot[]>>;
  /** modifier defaults when nothing else says (a lockup is lit by a tube light at night ...) */
  defaults?: Partial<PlaceMods>;
  /** palette choices: each key picks one of its list by seed */
  pal?: Partial<Record<keyof BasePalette, string[]>>;
  /** ground travel in px per frame (vehicles in motion) */
  travel?: number;
  /** interiors move almost as one with the set: their own parallax depths */
  depth?: Partial<Record<LayerName, number>>;
  filter?: "memory" | "dream";
  says: string;
};

// ───────────── shared slot sets ─────────────
const S = (from: string | string[], more: Omit<Slot, "from"> = {}): Slot => ({ from: Array.isArray(from) ? from : [from], ...more });
/** the sky of every outdoor place: gradient, sun, moon, stars, clouds by weather, birds */
const SKY = (more: Slot[] = []): Slot[] => [
  S("sky_dome", { x: [0.5, 0.5], y: F + 80, w: 1800, o: { h: 1500 } }),
  S("stars", { x: [0.5, 0.5], y: F - 380, w: 1500, o: { h: 860 } }),
  S("sun", { x: [0.6, 0.85], y: [240, 330] }),
  S("moon", { x: [0.62, 0.86], y: [210, 300] }),
  S("cloud_cumulus", { n: [1, 3], x: [0, 1], y: [130, 560], s: [0.6, 1.1], when: { weather: ["clear", "cloudy", "heat"] } }),
  S("cloud_cumulus", { n: [2, 3], x: [0, 1], y: [120, 520], s: [0.8, 1.2], when: { weather: ["cloudy"] } }),
  S("cloud_wisp", { n: [1, 2], x: [0, 1], y: [140, 400], when: { season: ["sharat", "hemonto"], weather: ["clear"] } }),
  S("cloud_monsoon", { n: [2, 3], x: [0, 1], y: [160, 520], s: [0.9, 1.3], when: { weather: ["overcast", "drizzle", "rain", "storm"] } }),
  S("cloud_anvil", { x: [0.3, 0.7], y: [520, 640], s: [1, 1.2], when: { weather: ["nor_wester", "storm"] } }),
  S("birds", { p: 0.5, x: [0.2, 0.8], y: [260, 520], when: { weather: ["clear", "cloudy"] } }),
  ...more,
];
const FOG: Slot = S("fog_bank", { x: [0.5, 0.5], y: F + 20, w: 1800, when: { weather: ["fog"] } });
const WINTER_FOG: Slot = S("fog_bank", { p: 0.6, x: [0.5, 0.5], y: F + 20, w: 1800, when: { season: ["sheet"] } });
const far = (from: string[], more: Omit<Slot, "from"> = {}): Slot => S(from, { x: [0.5, 0.5], y: F, w: 1800, ...more });
const ground = (from: string[], o?: Slot["o"]): Slot => S(from, { x: [0.5, 0.5], y: F, w: 1800, o: { h: 760, ...(o ?? {}) } });
const VILLAGE_TREES = ["palm_coconut", "palm_betel", "banana", "mango", "jackfruit", "tree_generic", "bamboo"];
const near = (from: string[], more: Omit<Slot, "from"> = {}): Slot => S(from, { edges: true, x: [0.02, 0.98], y: [F + 170, F + 300], s: [0.75, 1], gap: true, ...more });
/** an interior's back wall, ceiling and floor */
const SHELL = (walls: string[], floors: string[], ceilings: string[] = ["ceiling_concrete"], more: Slot[] = []): Partial<Record<LayerName, Slot[]>> => ({
  far: [S(walls, { x: [0.5, 0.5], y: F, w: 1800 }), S(ceilings, { x: [0.5, 0.5], y: F, w: 1800 }), S("overlay_peel", { x: [0.5, 0.5], y: F, w: 1080, when: { condition: ["worn", "abandoned", "ruined", "burnt"] } }), ...more],
  ground: [ground(floors)],
});
const IN_DEPTH = { sky: 0.9, far: 0.92, mid: 0.95, ground: 1, near: 1, framers: 1.2 };
/** wall dressing: things on the back wall, high up, spaced apart */
const wallBits = (from: string[], n: [number, number] = [1, 3]): Slot => S(from, { n, x: [0.06, 0.94], y: [F - 900, F - 640], s: [0.9, 1.1], gap: true });

// ───────────── the recipes ─────────────
const COMPOSED: Omit<Recipe, "says">[] = [
  // ══ natural (4) ══
  {
    id: "river", name: { en: "river bank", bn: "নদীর পাড়" }, group: "natural", outdoor: true, tags: ["water", "river", "lake", "pond"],
    words: ["river", "riverbank", "lake", "pond", "padma", "meghna", "jamuna", "haor", "beel", "water", "নদী", "নদীর", "পুকুর", "বিল", "হাওর", "লেক", "পদ্মা", "মেঘনা", "যমুনা"],
    /* a wide river (or lake, or pond by seed and words) with the far bank, boats, hyacinth, and a near bank of grass or sand */
    layers: {
      sky: SKY([FOG, WINTER_FOG]),
      far: [far(["river_far_bank", "treeline_village", "field_horizon"])],
      ground: [ground(["ground_water"], { shore: 0.62, kind: "river" })],
      mid: [S("boat_nouka", { n: [1, 2], x: [0.15, 0.85], y: [F + 70, F + 150], s: [0.45, 0.7], flip: true }), S(["palm_coconut", "banana", "tree_generic"], { n: [0, 2], edges: true, x: [0, 1], y: [F + 360, F + 400], s: [0.8, 1], flip: true })],
      near: [S(["hyacinth", "lotus"], { n: [1, 3], x: [0.05, 0.95], y: [F + 120, F + 300], s: [0.8, 1.2] }), near(["kash", "reeds", "grass_tufts"], { n: [1, 3], y: [F + 430, F + 520], when: {} }), near(["jetty_bamboo"], { p: 0.35, y: F + 400, s: [0.9, 1] })],
      framers: [S(["frame_leaves", "frame_branch"], { p: 0.35, x: [0, 0], y: 0, flip: true })],
    },
  },
  {
    id: "beach", name: { en: "beach", bn: "সমুদ্র সৈকত" }, group: "natural", outdoor: true, tags: ["sea", "beach", "coast", "travel"],
    words: ["beach", "sea", "ocean", "coast", "cox", "kuakata", "shore", "সমুদ্র", "সৈকত", "কক্সবাজার", "কুয়াকাটা", "সাগর"],
    /* the open sea to a straight horizon, surf on the sand, jhau trees and beach umbrellas */
    defaults: { season: "sheet" },
    layers: {
      sky: SKY(),
      far: [far(["sea_horizon"])],
      ground: [ground(["ground_water"], { shore: 0.3, kind: "sea", bank: "#e8d29a" })],
      mid: [S("jhau", { n: [1, 3], edges: true, x: [0, 1], y: [F + 330, F + 380], s: [0.7, 1], flip: true }), S("boat_nouka", { p: 0.5, x: [0.2, 0.8], y: [F + 60, F + 100], s: [0.35, 0.5], o: { sail: 1 } })],
      near: [near(["grass_tufts"], { n: [0, 2], y: [F + 500, F + 600] })],
    },
    pal: { ground: ["#e8d29a", "#f0dcaa"] },
  },
  {
    id: "forest", name: { en: "forest or bamboo grove", bn: "বন / বাঁশঝাড়" }, group: "natural", outdoor: true, tags: ["forest", "jungle", "grove", "horror"],
    words: ["forest", "jungle", "woods", "grove", "bamboo", "sundarbans", "বন", "জঙ্গল", "বাঁশঝাড়", "সুন্দরবন", "অরণ্য"],
    /* a deep forest: layered canopy, bamboo clumps and big trees, leaf litter, light through gaps */
    layers: {
      sky: SKY([FOG]),
      far: [far(["jungle_canopy"])],
      mid: [S(["bamboo", "tree_generic", "banyan", "mango", "jackfruit"], { n: [3, 5], x: [0, 1], y: [F + 20, F + 80], s: [0.6, 0.95], flip: true })],
      ground: [ground(["ground_grass", "ground_mud_path"])],
      near: [near(["bush", "grass_tufts", "reeds"], { n: [2, 4] }), near(["fireflies"], { when: { night: true }, x: [0.3, 0.7], edges: false, y: F + 200 })],
      framers: [S(["frame_leaves", "frame_bamboo", "frame_branch"], { n: [1, 2], x: [0, 0], y: 0, flip: true })],
    },
    pal: { ground2: ["#4a7a3a", "#5a8a40"] },
  },
  {
    id: "field", name: { en: "paddy field", bn: "ধানক্ষেত" }, group: "natural", outdoor: true, tags: ["field", "village", "farm", "rice", "mustard"],
    words: ["field", "paddy", "rice field", "farm", "mustard", "crop", "harvest", "ক্ষেত", "ধানক্ষেত", "মাঠ", "সরিষা", "ফসল", "জমি"],
    /* paddy (or mustard in winter) to the horizon, a far treeline with palms, a scarecrow, egrets */
    layers: {
      sky: SKY([FOG, WINTER_FOG]),
      far: [far(["treeline_village", "field_horizon"])],
      ground: [ground(["ground_paddy"]), S("ground_mustard", { x: [0.5, 0.5], y: F, w: 1800, o: { h: 760 }, p: 0.6, when: { season: ["sheet"] } })],
      mid: [S(["palm_date", "palm_coconut", "tree_generic"], { n: [0, 2], x: [0, 1], y: [F + 10, F + 40], s: [0.35, 0.5], flip: true }), S("scarecrow", { p: 0.5, edges: true, x: [0.05, 0.95], y: [F + 160, F + 220], s: [0.7, 0.9] }), S("haystack", { p: 0.4, x: [0.1, 0.9], edges: true, y: [F + 80, F + 120], s: [0.5, 0.6], when: { season: ["hemonto", "sheet"] } })],
      near: [near(["grass_tufts", "kash"], { n: [1, 3], y: [F + 500, F + 620] })],
    },
  },
  // ══ built outdoor (11) ══
  {
    id: "village_yard", name: { en: "village homestead yard (uthan)", bn: "গ্রামের উঠান" }, group: "built", outdoor: true, tags: ["village", "home", "family"],
    words: ["village", "yard", "courtyard", "homestead", "uthan", "bari", "গ্রাম", "উঠান", "উঠোন", "বাড়ি", "গ্রামের বাড়ি", "আঙিনা"],
    /* a swept courtyard with houses on two sides (tin, thatch or bamboo mat), a pond corner, trees, a clay stove, a clothesline, hens */
    layers: {
      sky: SKY([WINTER_FOG, FOG]),
      far: [far(["treeline_village"])],
      mid: [
        S(["house_tin", "house_thatch", "house_beda"], { n: [1, 2], x: [0.05, 0.95], edges: true, y: [F + 40, F + 70], s: [0.62, 0.78], gap: true, flip: true }),
        S(["cowshed", "haystack"], { p: 0.55, x: [0.3, 0.7], y: [F + 20, F + 40], s: [0.45, 0.55], gap: true }),
        S(VILLAGE_TREES, { n: [2, 4], x: [0, 1], y: [F + 0, F + 30], s: [0.5, 0.75], flip: true }),
        S("clothesline", { p: 0.55, x: [0.3, 0.7], y: [F + 90, F + 110], s: [0.7, 0.8] }),
      ],
      ground: [ground(["ground_uthan"])],
      near: [near(["clay_chula", "kolshi", "tube_well", "chickens", "goat", "bicycle"], { n: [2, 3] }), near(["kupi", "hurricane_lamp"], { p: 0.7, when: { night: true }, n: [1, 1] })],
      framers: [S(["frame_banana", "frame_leaves"], { p: 0.4, x: [0, 0], y: 0, flip: true }), S("bunting", { x: [0.5, 0.5], y: 230, w: 1300, when: { condition: ["festive", "wedding", "wedding_holud", "eid", "puja"] } })],
    },
  },
  {
    id: "village_path", name: { en: "village path", bn: "গ্রামের পথ" }, group: "built", outdoor: true, tags: ["village", "road", "travel"],
    words: ["village road", "path", "lane", "mud road", "kacha", "পথ", "মেঠোপথ", "কাঁচা রাস্তা", "গ্রামের রাস্তা", "আল"],
    /* an earth road between trees and fields, a bicycle or a van, cows walking home at dusk */
    layers: {
      sky: SKY([WINTER_FOG, FOG]),
      far: [far(["treeline_village", "field_horizon"])],
      mid: [S(VILLAGE_TREES.concat(["krishnachura", "kadam"]), { n: [3, 5], x: [0, 1], edges: true, y: [F + 10, F + 60], s: [0.55, 0.85], flip: true }), S(["house_tin", "house_thatch"], { p: 0.4, x: [0.1, 0.9], edges: true, y: [F + 20, F + 40], s: [0.45, 0.55] }), S("electric_pole", { p: 0.5, edges: true, x: [0.05, 0.95], y: F + 60, s: [0.8, 0.9] })],
      ground: [ground(["ground_mud_path"])],
      near: [near(["cow", "bicycle", "grass_tufts", "bush"], { n: [1, 3] })],
      framers: [S(["frame_branch", "frame_leaves"], { p: 0.4, x: [0, 0], y: 0, flip: true })],
    },
  },
  {
    id: "dhaka_street", name: { en: "Dhaka street", bn: "ঢাকার রাস্তা" }, group: "built", outdoor: true, tags: ["city", "street", "traffic", "dhaka"],
    words: ["street", "road", "city", "dhaka", "traffic", "footpath", "intersection", "bus stand", "রাস্তা", "শহর", "ঢাকা", "সড়ক", "মোড়", "ফুটপাত", "জ্যাম"],
    /* a city road with a footpath, apartment blocks with shops below, wires, lamp posts, parked rickshaws and CNGs, a skyline */
    layers: {
      sky: SKY([FOG]),
      far: [far(["skyline_modern", "skyline_old"])],
      mid: [S(["apartment", "apartment", "shop_row", "glass_tower", "old_facade"], { n: [2, 3], x: [0, 1], y: [F + 30, F + 60], s: [0.6, 0.78], gap: true }), S("electric_pole", { x: [0.08, 0.92], edges: true, y: F + 70, s: [0.95, 1.05] }), S("lamp_post", { n: [1, 1], x: [0.6, 0.95], edges: true, y: F + 80, s: [0.9, 1] }), S("krishnachura", { p: 0.3, x: [0, 1], edges: true, y: F + 60, s: [0.5, 0.6] }), S("crowd_strip", { x: [0.5, 0.5], y: F + 100, w: 1300, s: [0.8, 0.8], when: { condition: ["festive", "election", "eid"] } })],
      ground: [ground(["ground_road"], { zebra: 0 }), S("puddles", { x: [0.2, 0.8], y: [F + 520, F + 600], when: { weather: ["rain", "drizzle", "storm"] } })],
      near: [near(["rickshaw_parked", "cng_parked", "bicycle"], { n: [1, 2], y: [F + 140, F + 200], s: [0.7, 0.85] })],
    },
  },
  {
    id: "old_dhaka_lane", name: { en: "old Dhaka lane", bn: "পুরান ঢাকার গলি" }, group: "built", outdoor: true, tags: ["city", "old_dhaka", "lane", "history"],
    words: ["old dhaka", "puran dhaka", "lane", "alley", "goli", "পুরান ঢাকা", "গলি", "পুরনো ঢাকা", "চকবাজার", "শাঁখারী"],
    /* a narrow lane between tall old facades with arched windows and iron balconies, a wire tangle overhead, rickshaws, brick paving */
    layers: {
      sky: SKY(),
      far: [far(["skyline_domes", "skyline_old"])],
      mid: [S(["old_facade"], { n: [3, 4], x: [0, 1], y: [F + 40, F + 60], s: [0.7, 0.85], gap: true }), S("electric_pole", { x: [0.1, 0.9], edges: true, y: F + 80, s: [1, 1.1], o: { tangle: 1 } })],
      ground: [ground(["ground_brick"]), S("puddles", { x: [0.2, 0.8], y: [F + 500, F + 600], when: { weather: ["rain", "drizzle", "storm"] } })],
      near: [near(["rickshaw_parked", "sacks", "bicycle"], { n: [1, 2], y: [F + 140, F + 200], s: [0.7, 0.85] })],
      framers: [S("kite", { p: 0.5, x: [0.15, 0.85], y: [180, 420], when: { season: ["sheet"] } })],
    },
  },
  {
    id: "tea_stall", name: { en: "tea stall corner", bn: "চায়ের দোকান" }, group: "built", outdoor: true, tags: ["tea", "adda", "street", "village", "bazaar"],
    words: ["tea stall", "tea shop", "cha", "tong", "adda", "চায়ের দোকান", "চা", "টং", "আড্ডা", "চায়ের টং"],
    /* a tiny tea stall with its awning, kettle and biscuit jars, benches, a tree, the road or the village behind */
    layers: {
      sky: SKY([WINTER_FOG]),
      far: [far(["treeline_village", "skyline_old", "skyline_modern"])],
      mid: [S("tea_stall_front", { x: [0.1, 0.25], y: F + 60, s: [0.85, 0.95], gap: true, flip: true }), S(["tree_generic", "mango", "banyan", "krishnachura"], { n: [1, 1], x: [0.7, 0.95], y: F + 20, s: [0.6, 0.75] }), S("electric_pole", { p: 0.6, x: [0.55, 0.65], y: F + 60, s: [0.9, 1] }), S(["shop_row", "house_tin"], { p: 0.6, x: [0.45, 0.65], y: F + 30, s: [0.55, 0.62], gap: true })],
      ground: [ground(["ground_mud_path", "ground_brick", "ground_road"])],
      near: [near(["plastic_chair", "kolshi", "bicycle"], { n: [1, 2] }), near(["bulb_bare"], { when: { night: true }, x: [0.15, 0.3], edges: false, y: F - 60 })],
    },
  },
  {
    id: "bazaar", name: { en: "bazaar / haat", bn: "বাজার / হাট" }, group: "built", outdoor: true, tags: ["market", "bazaar", "haat", "crowd"],
    words: ["bazaar", "bazar", "market", "haat", "fish market", "vegetable", "বাজার", "হাট", "মাছের বাজার", "কাঁচাবাজার", "আড়ত"],
    /* rows of tarp-roofed stalls with heaps of vegetables and fish, sacks, hanging bulbs in the evening, a crowd behind */
    defaults: { crowd: "busy" },
    layers: {
      sky: SKY(),
      far: [far(["skyline_old", "treeline_village"])],
      mid: [S("stall_tarp", { n: [3, 4], x: [0, 1], y: [F + 40, F + 80], s: [0.6, 0.8], gap: true }), S("crowd_strip", { p: 0.85, x: [0.5, 0.5], y: F + 50, w: 1300, s: [0.75, 0.75] }), S(["shop_row"], { p: 0.4, x: [0.3, 0.7], y: F + 10, s: [0.5, 0.55] })],
      ground: [ground(["ground_mud_path", "ground_brick"])],
      near: [near(["sacks", "kolshi", "bicycle"], { n: [1, 3] })],
      framers: [S("frame_crowd_heads", { x: [0.5, 0.5], y: 1950, w: 1300, when: { condition: ["festive"] } }), S("bunting", { p: 0.4, x: [0.5, 0.5], y: 220, w: 1300 })],
    },
  },
  {
    id: "school_yard", name: { en: "school yard", bn: "স্কুলের মাঠ" }, group: "built", outdoor: true, tags: ["school", "students", "sports"],
    words: ["school yard", "school ground", "school field", "playground", "assembly", "sports day", "স্কুলের মাঠ", "স্কুল", "বিদ্যালয়", "খেলার মাঠ", "সমাবেশ"],
    /* a single-storey school with a veranda and flag pole behind a grass field, a tube well, trees */
    layers: {
      sky: SKY([WINTER_FOG]),
      far: [far(["treeline_village", "skyline_old"])],
      mid: [S("school_block", { x: [0.42, 0.58], y: F + 40, s: [0.78, 0.86] }), S(["krishnachura", "mango", "tree_generic", "palm_coconut"], { n: [1, 2], edges: true, x: [0, 1], y: F + 60, s: [0.6, 0.75], flip: true })],
      ground: [ground(["ground_grass", "ground_uthan"])],
      near: [near(["tube_well", "bicycle", "bush"], { n: [1, 2] })],
      framers: [S("bunting", { x: [0.5, 0.5], y: 220, w: 1300, when: { condition: ["festive"] } })],
    },
  },
  {
    id: "ghat", name: { en: "river or pond ghat", bn: "ঘাট" }, group: "built", outdoor: true, tags: ["water", "ghat", "pond", "river", "village"],
    words: ["ghat", "river ghat", "jetty", "pier", "steps", "pond ghat", "landing", "ঘাট", "পুকুরঘাট", "নদীর ঘাট", "শান বাঁধানো ঘাট", "লঞ্চঘাট"],
    /* steps or a bamboo jetty down to the water, moored boats, women washing, trees leaning over */
    layers: {
      sky: SKY([WINTER_FOG, FOG]),
      far: [far(["river_far_bank", "treeline_village"])],
      ground: [ground(["ground_water"], { shore: 0.55, kind: "pond" })],
      mid: [S("boat_nouka", { n: [1, 2], x: [0.1, 0.9], y: [F + 90, F + 160], s: [0.45, 0.6], flip: true }), S(["palm_coconut", "banana", "banyan", "tree_generic"], { n: [1, 2], edges: true, x: [0, 1], y: [F + 380, F + 420], s: [0.75, 0.9], flip: true })],
      near: [S(["ghat_steps", "jetty_bamboo"], { x: [0.4, 0.6], y: [F + 520, F + 540], s: [1.1, 1.2] }), S(["lotus", "hyacinth"], { n: [1, 2], x: [0.05, 0.95], y: [F + 140, F + 260] }), near(["kolshi"], { p: 0.6 })],
      framers: [S(["frame_leaves", "frame_banana"], { p: 0.45, x: [0, 0], y: 0, flip: true })],
    },
  },
  {
    id: "rooftop", name: { en: "city rooftop", bn: "ছাদ" }, group: "built", outdoor: true, tags: ["rooftop", "city", "romance", "kites"],
    words: ["rooftop", "roof", "terrace", "chhad", "ছাদ", "ছাদে", "ছাদের"],
    /* a flat roof behind a parapet: the city beyond, a water tank, a clothesline, flower pots, a dish, kites in winter */
    layers: {
      sky: SKY([S("kite", { n: [1, 3], x: [0.1, 0.9], y: [160, 560], when: { season: ["sheet"] } }), S("kite", { p: 0.3, x: [0.1, 0.9], y: [180, 500] })]),
      far: [far(["skyline_modern", "skyline_old", "skyline_domes"], { y: F - 120 })],
      mid: [S("parapet", { x: [0.5, 0.5], y: F + 40, w: 1500, s: [1, 1] }), S(["water_tank", "satellite_dish", "tv_antenna"], { n: [1, 2], edges: true, x: [0.05, 0.95], y: F + 20, s: [0.7, 0.85], gap: true }), S("clothesline", { p: 0.6, x: [0.3, 0.7], y: F + 80, s: [0.75, 0.85] })],
      ground: [ground(["ground_roof"])],
      near: [near(["flower_pots", "plastic_chair"], { n: [1, 2] })],
      framers: [S("fairy_lights", { x: [0.5, 0.5], y: 200, w: 1300, when: { condition: ["festive", "wedding", "eid"] } })],
    },
  },
  {
    id: "mosque_yard", name: { en: "mosque courtyard", bn: "মসজিদের প্রাঙ্গণ" }, group: "built", outdoor: true, tags: ["mosque", "religious", "eid", "village"],
    words: ["mosque", "masjid", "eid prayer", "eidgah", "jummah", "মসজিদ", "ঈদগাহ", "জুম্মা", "ঈদের নামাজ"],
    /* a mosque front with a dome and minarets across a paved courtyard, trees, a quiet street (a place only: no comic or horror action) */
    layers: {
      sky: SKY([S("moon", { x: [0.7, 0.8], y: 240, o: { phase: "crescent" }, when: { condition: ["eid"] } })]),
      far: [far(["treeline_village", "skyline_old"])],
      mid: [S("mosque", { x: [0.48, 0.52], y: F + 40, s: [0.8, 0.9] }), S(["palm_coconut", "tree_generic", "mango"], { n: [1, 2], edges: true, x: [0, 1], y: F + 60, s: [0.6, 0.7], flip: true })],
      ground: [ground(["ground_footpath", "ground_uthan"])],
      near: [near(["bicycle", "bush", "flower_pots"], { n: [0, 2] })],
      framers: [S("fairy_lights", { x: [0.5, 0.5], y: 200, w: 1300, when: { condition: ["eid"] } })],
    },
  },
  {
    id: "banyan_spot", name: { en: "under the banyan (bot-tola)", bn: "বটতলা" }, group: "built", outdoor: true, tags: ["village", "meeting", "salish", "horror"],
    words: ["banyan", "bot tola", "bottola", "village meeting", "salish", "বটতলা", "বটগাছ", "সালিশ", "বট গাছের নিচে"],
    /* a huge banyan with hanging roots and a mud platform round it, the village around: elders' meetings by day, ghosts by night */
    layers: {
      sky: SKY([FOG, WINTER_FOG]),
      far: [far(["treeline_village", "field_horizon"])],
      mid: [S("banyan", { x: [0.45, 0.55], y: F + 70, s: [0.85, 0.95] }), S(["house_tin", "house_thatch", "tea_stall_front"], { p: 0.6, edges: true, x: [0.02, 0.98], y: F + 30, s: [0.5, 0.6], gap: true })],
      ground: [ground(["ground_uthan", "ground_mud_path"])],
      near: [near(["bicycle", "cow", "grass_tufts", "hurricane_lamp"], { n: [1, 2] })],
      framers: [S("frame_branch", { p: 0.4, x: [0, 0], y: 0 })],
    },
  },
  // ══ interiors (15) ══
  {
    id: "bedroom_village", name: { en: "village bedroom", bn: "গ্রামের শোবার ঘর" }, group: "interior", outdoor: false, tags: ["home", "bedroom", "village"],
    words: ["village bedroom", "village room", "mud house room", "গ্রামের ঘর", "মাটির ঘর", "শোবার ঘর গ্রাম"],
    /* a room of mud or tin with a wooden khaat, a tin trunk, a clothes rail, a kupi lamp and a calendar */
    depth: IN_DEPTH, defaults: { wealth: "poor" },
    layers: {
      ...SHELL(["wall_mud", "wall_bamboo", "wall_tin"], ["floor_clay", "floor_red_cement"], ["ceiling_tin", "ceiling_thatch"]),
      mid: [S("window_grille", { x: [0.62, 0.82], y: F - 330, s: [0.85, 1], o: { view: "trees" } }), S("door_wood", { p: 0.6, x: [0.08, 0.2], y: F, s: [1, 1.05] }), wallBits(["calendar", "photo_frame", "wall_clock"], [1, 2]), S("khaat", { p: 0.5, x: [0.2, 0.35], y: F + 70, s: [0.72, 0.8] })],
      near: [near(["kupi", "hurricane_lamp", "kolshi"], { n: [1, 2] })],
    },
  },
  {
    id: "bedroom_city", name: { en: "city bedroom", bn: "শহরের শোবার ঘর" }, group: "interior", outdoor: false, tags: ["home", "bedroom", "city", "student"],
    words: ["bedroom", "my room", "room", "flat", "apartment room", "শোবার ঘর", "রুম", "আমার ঘর", "বেডরুম"],
    /* a plastered city bedroom: grilled window on the city, a steel almirah, a study table, a ceiling fan, a tube light */
    depth: IN_DEPTH,
    layers: {
      ...SHELL(["wall_plaster"], ["floor_tile", "floor_mosaic", "floor_red_cement"]),
      mid: [S(["window_grille", "window_glass"], { x: [0.55, 0.78], y: F - 340, s: [0.85, 0.95], o: { view: "city" } }), S("almirah_steel", { p: 0.7, x: [0.05, 0.16], y: F + 50, s: [0.85, 0.9] }), S("study_table", { p: 0.5, x: [0.82, 0.92], y: F + 60, s: [0.75, 0.8] }), S("tube_light", { x: [0.3, 0.45], y: F - 980, s: [0.9, 1] }), wallBits(["calendar", "photo_frame", "wall_clock"], [1, 2])],
      framers: [S("ceiling_fan", { x: [0.48, 0.52], y: 110, s: [1, 1] })],
    },
  },
  {
    id: "living_room", name: { en: "drawing room", bn: "বসার ঘর" }, group: "interior", outdoor: false, tags: ["home", "living", "guests", "family"],
    words: ["living room", "drawing room", "sitting room", "lounge", "বসার ঘর", "ড্রয়িং রুম", "বৈঠকখানা"],
    /* a middle-class drawing room: a sofa set with lace covers, a crockery showcase, a TV, photo frames and a wall clock */
    depth: IN_DEPTH, defaults: { wealth: "middle" },
    layers: {
      ...SHELL(["wall_plaster"], ["floor_mosaic", "floor_tile", "floor_red_cement"]),
      mid: [S("showcase", { x: [0.05, 0.14], y: F + 40, s: [0.8, 0.88] }), S("tv_cabinet", { x: [0.82, 0.92], y: F + 50, s: [0.8, 0.85] }), S("window_grille", { x: [0.4, 0.6], y: F - 360, s: [0.8, 0.9], o: { view: "city" } }), wallBits(["photo_frame", "wall_clock", "calendar"], [2, 3]), S("tube_light", { x: [0.25, 0.35], y: F - 980, s: [0.9, 1] })],
      framers: [S("ceiling_fan", { x: [0.48, 0.52], y: 110 })],
    },
  },
  {
    id: "kitchen_village", name: { en: "village kitchen", bn: "গ্রামের রান্নাঘর" }, group: "interior", outdoor: false, tags: ["kitchen", "village", "cooking"],
    words: ["village kitchen", "clay stove", "chula", "rannaghor", "রান্নাঘর", "চুলা", "মাটির চুলা", "হেঁশেল"],
    /* a smoke-darkened mud kitchen: a clay chula with a pot on the fire, firewood, kolshi, a low stool */
    depth: IN_DEPTH, defaults: { wealth: "poor" },
    layers: {
      ...SHELL(["wall_mud", "wall_bamboo"], ["floor_clay"], ["ceiling_thatch", "ceiling_tin"], [S("overlay_soot", { x: [0.25, 0.35], y: F, s: [1, 1] })]),
      mid: [S("window_grille", { p: 0.6, x: [0.65, 0.85], y: F - 380, s: [0.7, 0.8], o: { view: "trees" } }), wallBits(["calendar"], [0, 1]), S("shelf_pots", { x: [0.26, 0.36], y: F - 560, s: [1, 1.1] })],
      near: [S("clay_chula", { x: [0.22, 0.32], y: F + 220, s: [1, 1.1] }), near(["kolshi", "kupi", "sacks"], { n: [1, 2], x: [0.6, 0.98], edges: false })],
    },
  },
  {
    id: "kitchen_modern", name: { en: "city kitchen", bn: "শহরের রান্নাঘর" }, group: "interior", outdoor: false, tags: ["kitchen", "city", "cooking"],
    words: ["kitchen", "modern kitchen", "gas stove", "cooking", "রান্নাঘর শহর", "কিচেন", "গ্যাসের চুলা"],
    /* a tiled city kitchen: a counter with a gas stove, a pressure cooker, spice jars, a window grille */
    depth: IN_DEPTH,
    layers: {
      ...SHELL(["wall_tile"], ["floor_tile"]),
      mid: [S("gas_stove", { x: [0.28, 0.4], y: F + 40, s: [0.9, 1] }), S("window_grille", { x: [0.7, 0.85], y: F - 380, s: [0.7, 0.8], o: { view: "city" } }), S("tube_light", { x: [0.6, 0.7], y: F - 980 }), wallBits(["wall_clock", "calendar"], [1, 1])],
    },
  },
  {
    id: "classroom", name: { en: "classroom", bn: "শ্রেণিকক্ষ" }, group: "interior", outdoor: false, tags: ["school", "classroom", "students", "teacher"],
    words: ["classroom", "class", "school room", "coaching", "lecture", "ক্লাস", "ক্লাসরুম", "শ্রেণিকক্ষ", "কোচিং", "পাঠশালা"],
    /* a Bangla school classroom: a blackboard with chalk sums, long wooden benches, a ceiling fan, a window on the playground */
    depth: IN_DEPTH,
    layers: {
      ...SHELL(["wall_plaster"], ["floor_red_cement", "floor_mosaic"]),
      mid: [S("blackboard", { x: [0.36, 0.5], y: F - 330, s: [1, 1.05] }), S("window_grille", { x: [0.78, 0.9], y: F - 360, s: [0.75, 0.8], o: { view: "field" } }), S("notice_board", { p: 0.6, x: [0.06, 0.14], y: F - 560 }), wallBits(["wall_clock"], [1, 1]), S("school_bench", { x: [0.5, 0.5], y: F + 140, w: 900, s: [0.8, 0.8] })],
      framers: [S("ceiling_fan", { x: [0.3, 0.7], y: 110 })],
    },
  },
  {
    id: "office", name: { en: "open office", bn: "অফিস" }, group: "interior", outdoor: false, tags: ["office", "work", "corporate"],
    words: ["office", "workplace", "cubicle", "desk job", "bank", "company", "অফিস", "কর্মস্থল", "ব্যাংক", "কোম্পানি"],
    /* an office floor: cubicle partitions with monitor glows, a glass window on the city, a water dispenser and notice board */
    depth: IN_DEPTH,
    layers: {
      ...SHELL(["wall_plaster", "wall_concrete"], ["floor_tile", "floor_mosaic"]),
      mid: [S("window_glass", { x: [0.62, 0.8], y: F - 360, s: [1, 1.05], o: { view: "city" } }), S("cubicle", { x: [0.5, 0.5], y: F + 60, w: 1000, s: [0.82, 0.82] }), S("tube_light", { n: [1, 2], x: [0.15, 0.5], y: F - 990 }), wallBits(["wall_clock", "notice_board", "calendar"], [1, 2])],
    },
  },
  {
    id: "boss_cabin", name: { en: "boss's cabin", bn: "বসের কেবিন" }, group: "interior", outdoor: false, tags: ["office", "boss", "rich"],
    words: ["boss", "manager", "cabin", "director", "chairman", "বস", "ম্যানেজার", "কেবিন", "পরিচালক", "চেয়ারম্যান"],
    /* a boss's cabin: wood panelling, a big desk and high leather chair, a window on the skyline, an award shelf */
    depth: IN_DEPTH, defaults: { wealth: "rich" },
    layers: {
      ...SHELL(["wall_wood", "wall_plaster"], ["floor_wood", "floor_carpet", "floor_tile"]),
      mid: [S("window_glass", { x: [0.28, 0.42], y: F - 380, s: [1.05, 1.1], o: { view: "city" } }), S("boss_desk", { x: [0.6, 0.72], y: F + 60, s: [0.8, 0.85] }), wallBits(["photo_frame", "wall_clock"], [1, 2])],
      near: [near(["flower_pots"], { p: 0.6 })],
    },
  },
  {
    id: "hospital_ward", name: { en: "hospital ward", bn: "হাসপাতালের ওয়ার্ড" }, group: "interior", outdoor: false, tags: ["hospital", "ward", "illness"],
    words: ["hospital", "ward", "clinic", "patient", "icu", "হাসপাতাল", "ওয়ার্ড", "ক্লিনিক", "রোগী"],
    /* a ward: tiled walls, a row of metal beds with white sheets, drip stands, a tube light, a notice board */
    depth: IN_DEPTH,
    layers: {
      ...SHELL(["wall_tile"], ["floor_tile"]),
      mid: [S("hospital_bed", { n: [1, 2], x: [0.12, 0.88], edges: true, y: F + 60, s: [0.62, 0.7], gap: true }), S("drip_stand", { n: [1, 1], x: [0.3, 0.7], y: F + 40, s: [0.8, 0.9] }), S("window_grille", { x: [0.4, 0.6], y: F - 420, s: [0.7, 0.75], o: { view: "city" } }), S("tube_light", { n: [1, 2], x: [0.15, 0.85], y: F - 990 }), S("notice_board", { p: 0.6, x: [0.06, 0.14], y: F - 520 })],
    },
    pal: { wall: ["#cfe8e0", "#dfe8f0", "#e8f0e0"], floor: ["#e8ecec", "#dfe4e2"] },
  },
  {
    id: "grocery_shop", name: { en: "grocery shop (mudi dokan)", bn: "মুদি দোকান" }, group: "interior", outdoor: false, tags: ["shop", "grocery", "pharmacy"],
    words: ["grocery", "shop", "store", "mudi", "pharmacy", "dokan", "দোকান", "মুদি দোকান", "মুদির দোকান", "ফার্মেসি"],
    /* a small shop: a wall of shelves packed with jars, packets and tins, a counter with a scale, rice sacks, a bare bulb */
    depth: IN_DEPTH,
    layers: {
      ...SHELL(["wall_plaster", "wall_tin"], ["floor_red_cement", "floor_clay"]),
      mid: [S("shelf_wall", { x: [0.5, 0.5], y: F + 20, s: [1.25, 1.35] }), S("counter_shop", { x: [0.22, 0.35], y: F + 110, s: [0.8, 0.85] }), S("calendar", { x: [0.04, 0.1], y: F - 700 })],
      near: [near(["sacks"], { n: [1, 2], x: [0.6, 0.98], edges: false })],
      framers: [S("bulb_bare", { x: [0.6, 0.8], y: 260, s: [1, 1.1] })],
    },
  },
  {
    id: "tea_stall_inside", name: { en: "inside a tea stall / bhaat hotel", bn: "চায়ের দোকানের ভেতর" }, group: "interior", outdoor: false, tags: ["tea", "adda", "restaurant", "food"],
    words: ["inside tea stall", "hotel", "bhaat hotel", "restaurant", "cafe", "eatery", "হোটেল", "ভাতের হোটেল", "রেস্টুরেন্ট", "খাবার হোটেল"],
    /* inside a roadside tea stall or rice hotel: tin walls, a shelf of jars, benches, a TV showing cricket, a calendar */
    depth: IN_DEPTH,
    layers: {
      ...SHELL(["wall_tin", "wall_plaster"], ["floor_red_cement", "floor_clay"], ["ceiling_tin"]),
      mid: [S("shelf_wall", { x: [0.18, 0.3], y: F - 40, s: [0.65, 0.7] }), S("tv_cabinet", { x: [0.75, 0.85], y: F - 320, s: [0.7, 0.75], o: { on: 1 } }), S("wood_table", { x: [0.5, 0.6], y: F + 90, s: [0.9, 1] }), S("calendar", { x: [0.45, 0.55], y: F - 760 })],
      near: [near(["plastic_chair", "kolshi"], { n: [1, 2] })],
      framers: [S("bulb_bare", { x: [0.3, 0.7], y: 240 })],
    },
  },
  {
    id: "wedding_hall", name: { en: "wedding hall", bn: "বিয়ের হল" }, group: "interior", outdoor: false, tags: ["wedding", "holud", "festive", "hall"],
    words: ["wedding", "biye", "holud", "gaye holud", "reception", "community centre", "বিয়ে", "বিয়েবাড়ি", "গায়ে হলুদ", "হলুদ", "বৌভাত", "কমিউনিটি সেন্টার"],
    /* a decorated hall: a flower-arched stage with a wedding sofa, fairy lights, rows of plastic chairs, a carpet (yellow holud or red wedding) */
    depth: IN_DEPTH, defaults: { condition: "wedding", hour: 20 },
    layers: {
      ...SHELL(["wall_plaster"], ["floor_carpet", "floor_tile"]),
      mid: [S("wedding_stage", { x: [0.48, 0.52], y: F + 40, s: [0.95, 1] })],
      near: [near(["plastic_chair"], { n: [2, 2] })],
      framers: [S("fairy_lights", { x: [0.5, 0.5], y: 200, w: 1300 }), S("frame_curtain", { p: 0.5, x: [0, 0], y: 0 })],
    },
    pal: { wall: ["#f4e4c8", "#f8e8f0", "#f0e0d0"] },
  },
  {
    id: "lockup", name: { en: "police lockup", bn: "থানার লকআপ" }, group: "interior", outdoor: false, tags: ["police", "lockup", "prison", "crime"],
    words: ["lockup", "jail", "prison", "cell", "police station", "thana", "হাজত", "লকআপ", "জেল", "থানা", "কারাগার"],
    /* a bare concrete cell: scratched tally marks, a high barred window, a tube light, iron bars across the front */
    depth: IN_DEPTH, defaults: { condition: "worn" },
    layers: {
      ...SHELL(["wall_concrete"], ["floor_tile"], ["ceiling_concrete"]),
      mid: [S("window_grille", { x: [0.6, 0.75], y: F - 700, s: [0.5, 0.55], o: { view: "city" } }), S("tube_light", { x: [0.25, 0.4], y: F - 1000 }), S("wood_chair", { p: 0.4, x: [0.1, 0.2], y: F + 60, s: [0.8, 0.85] })],
      framers: [S("bars_cell", { p: 0.5, x: [0.5, 0.5], y: 1920, w: 1300 })],
    },
    pal: { floor: ["#9a9e9e", "#a8aaa8"] },
  },
  {
    id: "launch_cabin", name: { en: "launch cabin", bn: "লঞ্চের কেবিন" }, group: "interior", outdoor: false, tags: ["launch", "boat", "river", "travel"],
    words: ["launch", "launch cabin", "ferry", "steamer", "ship cabin", "লঞ্চ", "লঞ্চের কেবিন", "স্টিমার", "ফেরি"],
    /* a river launch cabin: wood panelling, round portholes with the river sliding by, a bunk, a fan, a tube light */
    depth: IN_DEPTH, travel: 1.5,
    layers: {
      ...SHELL(["wall_wood"], ["floor_deck"], ["ceiling_concrete"]),
      mid: [S("porthole", { n: [2, 2], x: [0.35, 0.85], y: F - 520, s: [1, 1.05], o: { view: "water", travel: 1.5 } }), S("bunk", { x: [0.06, 0.16], y: F + 40, s: [0.85, 0.9] }), S("tube_light", { x: [0.5, 0.6], y: F - 990 })],
      framers: [S("ceiling_fan", { x: [0.45, 0.6], y: 110, o: { speed: 5 } })],
    },
  },
  {
    id: "corridor", name: { en: "stairwell / corridor", bn: "সিঁড়িঘর / বারান্দা" }, group: "interior", outdoor: false, tags: ["corridor", "stairs", "apartment", "horror"],
    words: ["corridor", "hallway", "stairwell", "stairs", "landing", "verandah", "বারান্দা", "সিঁড়ি", "করিডোর", "সিঁড়িঘর"],
    /* an apartment stair landing or corridor: doors along the wall, a bare bulb, a window at the end, shoes outside a door */
    depth: IN_DEPTH,
    layers: {
      ...SHELL(["wall_plaster", "wall_concrete"], ["floor_mosaic", "floor_tile"]),
      mid: [S(["door_steel", "door_wood"], { n: [2, 2], x: [0.12, 0.88], edges: true, y: F, s: [0.95, 1], gap: true }), S("window_grille", { x: [0.45, 0.55], y: F - 520, s: [0.55, 0.6], o: { view: "city" } }), S("notice_board", { p: 0.4, x: [0.4, 0.6], y: F - 120, s: [0.6, 0.7] })],
      framers: [S("bulb_bare", { x: [0.4, 0.6], y: 250 }), S("cobwebs", { x: [0, 0], y: 0, when: { condition: ["abandoned", "ruined"] } })],
    },
  },
  // ══ vehicles (4) ══
  {
    id: "bus_inside", name: { en: "inside a bus", bn: "বাসের ভেতর" }, group: "vehicle", outdoor: false, tags: ["bus", "travel", "journey", "vehicle"],
    words: ["bus", "inside bus", "bus ride", "coach", "journey", "বাস", "বাসের ভেতর", "বাসে", "লোকাল বাস"],
    /* inside a moving bus: a row of windows with the countryside or city sliding past, seat backs, a handrail */
    travel: 9, depth: { sky: 0.95, far: 0.95, mid: 0.97, ground: 1, near: 1, framers: 1.1 },
    layers: {
      far: [S("wall_plaster", { x: [0.5, 0.5], y: F, w: 1800, o: { col: "#d8dde0" } }), S("ceiling_concrete", { x: [0.5, 0.5], y: F, w: 1800 })],
      mid: [S("bus_windows", { x: [0.5, 0.5], y: F - 300, w: 1080, o: { travel: 9, view: "trees" } })],
      ground: [ground(["floor_tile"])],
      // the near row of seat backs stands in front of the standing passengers' feet (their spots are at F + 370..400),
      // never under them: from its top down it is the edge of the picture
      near: [S("bus_seats", { x: [0.5, 0.5], y: F + 790, w: 1080, s: [1, 1] })],
    },
    pal: { floor: ["#7a7e86", "#8a8478"] },
  },
  {
    id: "train_inside", name: { en: "inside a train", bn: "ট্রেনের কামরা" }, group: "vehicle", outdoor: false, tags: ["train", "travel", "journey", "vehicle"],
    words: ["train", "train carriage", "railway carriage", "train compartment", "inside train", "ট্রেন", "ট্রেনের", "ট্রেনের কামরা", "রেলগাড়ি", "কামরা"],
    /* inside a railway carriage: wooden walls, a row of windows with the dark country sliding past, a yellow lamp, wooden benches */
    travel: 8, depth: { sky: 0.95, far: 0.95, mid: 0.97, ground: 1, near: 1, framers: 1.1 },
    layers: {
      far: [S("wall_wood", { x: [0.5, 0.5], y: F, w: 1800 }), S("ceiling_concrete", { x: [0.5, 0.5], y: F, w: 1800 })],
      mid: [S("bus_windows", { x: [0.5, 0.5], y: F - 300, w: 1080, o: { travel: 8, view: "trees" } }), S("tube_light", { x: [0.5, 0.5], y: F - 990 })],
      ground: [ground(["floor_deck"])],
    },
    pal: { floor: ["#7a5a3e", "#6d4f36"] },
  },
  {
    id: "rickshaw_ride", name: { en: "riding a rickshaw", bn: "রিকশায় চড়া" }, group: "vehicle", outdoor: true, tags: ["rickshaw", "travel", "romance", "city"],
    words: ["rickshaw", "riksha", "rickshaw ride", "রিকশা", "রিক্সা", "রিকশায়"],
    /* the street sliding past behind a rickshaw's passengers, framed by the painted hood and its fringe */
    travel: 4,
    layers: {
      sky: SKY(),
      far: [far(["skyline_old", "skyline_modern", "treeline_village"])],
      mid: [S(["apartment", "old_facade", "shop_row", "tree_generic", "krishnachura"], { n: [4, 5], x: [0, 1], y: [F + 30, F + 50], s: [0.5, 0.65] }), S("electric_pole", { n: [1, 2], x: [0, 1], y: F + 60, s: [0.8, 0.9] })],
      ground: [ground(["ground_road", "ground_brick"])],
      framers: [S("frame_rickshaw_hood", { x: [0, 0], y: 0 })],
    },
  },
  {
    id: "cng_ride", name: { en: "riding a CNG", bn: "সিএনজিতে চড়া" }, group: "vehicle", outdoor: true, tags: ["cng", "travel", "city", "traffic"],
    words: ["cng", "auto rickshaw", "autorickshaw", "baby taxi", "tempo", "সিএনজি", "অটোরিকশা", "বেবি ট্যাক্সি"],
    /* the city through a CNG's green cage, traffic and buildings streaming by */
    travel: 7, defaults: { year: 2024 },
    layers: {
      sky: SKY(),
      far: [far(["skyline_modern"])],
      mid: [S(["apartment", "glass_tower", "shop_row"], { n: [4, 5], x: [0, 1], y: [F + 30, F + 50], s: [0.5, 0.65] }), S("lamp_post", { n: [1, 2], x: [0, 1], y: F + 70, s: [0.8, 0.9] })],
      ground: [ground(["ground_road"])],
      framers: [S("frame_cng_cage", { x: [0, 0], y: 0 })],
    },
  },
  {
    id: "nouka", name: { en: "on a country boat", bn: "নৌকায়" }, group: "vehicle", outdoor: true, tags: ["boat", "river", "travel", "romance"],
    words: ["boat", "nouka", "country boat", "sail", "boatman", "rowing", "নৌকা", "নৌকায়", "মাঝি", "ডিঙি"],
    /* out on the river in a country boat: water all round, the far bank and other boats sliding past */
    travel: 1.2,
    layers: {
      sky: SKY([FOG, WINTER_FOG]),
      far: [far(["river_far_bank", "treeline_village"])],
      ground: [ground(["ground_water"], { shore: 1, kind: "river" })],
      mid: [S("boat_nouka", { p: 0.7, x: [0.1, 0.9], y: [F + 40, F + 70], s: [0.3, 0.4], o: { sail: 1 } }), S(["hyacinth", "lotus"], { n: [1, 3], x: [0, 1], y: [F + 120, F + 240] })],
      near: [S("boat_nouka", { x: [0.5, 0.5], y: F + 420, s: [1.9, 1.9], o: { sail: 0 } })],
    },
  },
  // ══ fantasy (4) ══
  {
    id: "haunted_house", name: { en: "haunted zamindar house", bn: "ভূতের বাড়ি" }, group: "fantasy", outdoor: true, tags: ["horror", "ghost", "ruin", "night"],
    words: ["haunted", "haunted house", "ghost house", "bhuter bari", "rajbari", "zamindar", "mansion", "ভূতের বাড়ি", "রাজবাড়ি", "জমিদার বাড়ি", "পোড়োবাড়ি"],
    /* a crumbling zamindar mansion at night: creepers, broken windows, bare branches, fog and a full moon */
    defaults: { hour: 23.5, condition: "abandoned", weather: "fog" },
    layers: {
      sky: SKY([S("fog_bank", { x: [0.5, 0.5], y: F + 20, w: 1800 })]),
      far: [far(["jungle_canopy", "treeline_village"])],
      mid: [S("rajbari_ruin", { x: [0.48, 0.52], y: F + 60, s: [0.9, 0.95] }), S(["bamboo", "banyan", "tree_generic"], { n: [1, 2], edges: true, x: [0, 1], y: F + 70, s: [0.6, 0.75], flip: true })],
      ground: [ground(["ground_grass", "ground_mud_path"])],
      near: [near(["bush", "grass_tufts"], { n: [1, 3] })],
      framers: [S("frame_branch", { x: [0, 0], y: 0, o: { leafy: 0 }, flip: true })],
    },
  },
  {
    id: "horror_night", name: { en: "village at night (horror)", bn: "রাতের গ্রাম" }, group: "fantasy", outdoor: true, tags: ["horror", "ghost", "village", "night"],
    words: ["horror", "ghost", "night village", "spooky", "petni", "shakchunni", "aleya", "bhoot", "ভূত", "পেত্নী", "শাকচুন্নি", "আলেয়া", "রাতের গ্রাম", "ভৌতিক"],
    /* a homestead by a pond at night: a bamboo grove creaking, mist on the water, ghost-lights (aleya) drifting */
    defaults: { hour: 1, weather: "fog" },
    layers: {
      sky: SKY([S("fog_bank", { x: [0.5, 0.5], y: F + 30, w: 1800 })]),
      far: [far(["treeline_village", "jungle_canopy"])],
      ground: [ground(["ground_water"], { shore: 0.42, kind: "pond" })],
      mid: [S("bamboo", { n: [1, 2], edges: true, x: [0, 1], y: [F + 330, F + 360], s: [0.8, 0.9], flip: true }), S(["house_thatch", "house_beda"], { x: [0.4, 0.7], y: F + 30, s: [0.4, 0.45] })],
      near: [S("fireflies", { x: [0.5, 0.5], y: F + 120 }), near(["reeds", "kash"], { n: [1, 2], y: [F + 480, F + 560] })],
      framers: [S(["frame_bamboo", "frame_branch"], { x: [0, 0], y: 0, flip: true, o: { leafy: 0 } })],
    },
  },
  {
    id: "fairy_land", name: { en: "fairy land (pori-r desh)", bn: "পরীর দেশ" }, group: "fantasy", outdoor: true, tags: ["fantasy", "fairy", "folk", "magic"],
    words: ["fairy", "fairyland", "pori", "magic land", "kingdom", "rupkotha", "thakurmar jhuli", "পরী", "পরীর দেশ", "রূপকথা", "রাজ্য", "ঠাকুরমার ঝুলি"],
    /* a folk-tale land: a pastel palace on clouds, flowering trees, a lotus lake, sparkles in the air */
    filter: "dream", defaults: { season: "boshonto", era: "folk_timeless" },
    layers: {
      sky: SKY([S("rainbow", { p: 0.5, x: [0.3, 0.7], y: F - 60, s: [0.9, 1.1] })]),
      far: [far(["hills_low"])],
      mid: [S("palace_fairy", { x: [0.45, 0.55], y: F - 40, s: [0.75, 0.85] }), S(["shimul", "krishnachura", "kadam"], { n: [1, 2], edges: true, x: [0, 1], y: F + 60, s: [0.6, 0.75], flip: true })],
      ground: [ground(["ground_water"], { shore: 0.35, kind: "lake", bank: "#8ad070" })],
      near: [S("lotus", { n: [2, 3], x: [0.05, 0.95], y: [F + 90, F + 200] }), near(["bush", "kash"], { n: [1, 3], y: [F + 400, F + 560] })],
    },
    pal: { leaf: ["#5cc07a", "#7ad08a"], flower: ["#ff8ac8", "#ffb0e0"], ground: ["#8ad070"] },
  },
  {
    id: "abstract_void", name: { en: "abstract space (explainers)", bn: "বিমূর্ত পটভূমি" }, group: "fantasy", outdoor: false, tags: ["abstract", "explainer", "void"],
    words: ["abstract", "void", "explainer", "infographic", "blank", "studio", "বিমূর্ত", "ফাঁকা"],
    /* a clean colour field over a grid floor to an infinite horizon, for explainers and abstract moments */
    depth: IN_DEPTH,
    layers: {
      far: [S("wall_plaster", { x: [0.5, 0.5], y: F, w: 1800 })],
      ground: [ground(["void_grid"])],
    },
    pal: { wall: ["#2a3a6a", "#3a2a5a", "#1f4a4a", "#f2e8d8"], floor: ["#1a2448", "#2a1a40", "#143838", "#d8ccb8"] },
  },
  // ══ the filter ══
  {
    id: "memory_flashback", name: { en: "memory / flashback", bn: "স্মৃতি" }, group: "filter", outdoor: true, tags: ["memory", "flashback", "filter", "nostalgia"],
    words: ["memory", "flashback", "remember", "past", "childhood", "স্মৃতি", "ফ্ল্যাশব্যাক", "মনে পড়ে", "ছোটবেলা", "অতীত"],
    /* a filter over any place: sepia, soft and vignetted (give `base`, the place being remembered; a village yard by default) */
    filter: "memory", layers: {},
  },
];

/** every recipe; the packs add theirs when a reel needs them */
export const RECIPES: Recipe[] = COMPOSED.map((r) => ({ ...r, says: r.name.en }));

// ───────────── places of any country ─────────────
/**
 * The ordinary places of a story that is not set in Bangladesh (sets.ts picks them by the story's country). One line:
 *   id | name | নাম | tags | shell ground horizon | the things in it (bare.ts: "a/b" one of them, "?" or not, ".2" some) | wall part, floor part | wall colours | floor colours
 * No country is drawn: no flag, no written sign, no house of one land only.
 */
const ANY = `
home_living|living room|বসার ঘর|home living family|room planks wall|book_case couch fireplace/radiator armchair floor_lamp/house_plant sash_window picture round_clock?|wall_plaster floor_wood|#e9dfc9 #cfdcd2 #dfe3ea|#a87a50 #8f6844
home_bedroom|bedroom|শোবার ঘর|home bedroom|room planks wall|wardrobe double_bed side_table radiator?/house_plant sash_window picture|wall_plaster floor_wood|#dfe6ee #eadfe0 #e6e2cf|#b9a68c #9fa9b4
home_kitchen|kitchen|রান্নাঘর|home kitchen cooking|room tiles wall|fridge worktop cooker dining_table sash_window round_clock?|wall_plaster floor_tile|#e6ecdc #f0e6cf #dbe7ea|#d8d2c4 #c3b8a4
home_bathroom|bathroom|গোসলখানা|home bathroom|room tiles wall|bath_tub wash_unit sash_window|wall_tile floor_tile|#d5e8ea #e6ece8|#c9d3d6
home_hall|hallway|প্যাসেজ|home corridor stairs|corridor planks wall|panel_door side_table panel_door picture pendant|wall_plaster floor_wood|#e4dcc8 #d3ddd8|#9b7048
suburb_street|street with houses|আবাসিক রাস্তা|street suburb home|open road sky|house.2 round_tree hedge mail_box picket_fence street_lamp?||#8fbf6a #7fb060
back_garden|back garden|বাড়ির পেছনের বাগান|garden yard home washing|open grass sky|house round_tree hedge picket_fence.2 round_tree?||#dfe6ee #eadfe0
city_street|city street|শহরের রাস্তা|street city traffic|open road city|flats shopfront/office_block street_lamp traffic_light bin parked_car?
town_lane|old lane|পুরনো গলি|street town lane|open tiles sky|terrace.2 shopfront street_lamp bin?
market_square|market square|বাজার চত্বর|market street town|open tiles city|shopfront.2 parasol.2 crates.2 fountain?
cafe_diner|café|ক্যাফে|restaurant cafe food|room tiles wall|coffee_machine cafe_counter bistro_set/booth house_plant? menu_board wide_window pendant.2|wall_brick floor_wood|#e9d9bd #d8e2da|#8f6a48
shop_aisle|shop|দোকান|shop store grocery|room tiles wall|shop_aisle till shop_aisle strip_light|wall_plaster floor_tile|#e9ecee|#d6dade
school_room|classroom|শ্রেণিকক্ষ|school classroom students|room tiles wall|book_case? school_desks white_board wide_window round_clock strip_light|wall_plaster floor_tile|#e8e6d4 #d6e3e8|#c9bfa8 #b8c0c4
school_hall|school corridor|স্কুলের করিডোর|school corridor|corridor tiles wall|locker_row panel_door locker_row round_clock strip_light|wall_plaster floor_tile|#e6e2cf|#c2c8cb
school_front|school yard|স্কুলের মাঠ|school yard|open tiles sky|office_block bench round_tree picket_fence swing_set?
gym_hall|gym|জিম|gym sports|room planks wall|wall_bars bleachers punch_bag strip_light.2|wall_brick floor_wood|#d8cbb4|#c08f58
office_open|office|অফিস|office work|room tiles wall|desk_pair filing house_plant wide_window white_board? strip_light|wall_plaster floor_tile|#e3e8ea #ece7dc|#9aa6b0 #b4aa9c
office_own|manager's office|ম্যানেজারের ঘর|office boss|room planks wall|book_case desk_pair house_plant wide_window picture|wall_wood floor_wood|#c9a57c|#7f5a3c
clinic_ward|hospital ward|হাসপাতাল|hospital clinic ward|room tiles wall|monitor_stand exam_couch seat_row wide_window round_clock strip_light|wall_plaster floor_tile|#dcebe8 #e4ecf2|#cfd8da
station_platform|station platform|স্টেশন|station train travel|open tiles sky|train_side bench bin street_lamp
airport_gate|airport|বিমানবন্দর|airport travel|room tiles wall|seat_row house_plant seat_row wide_window departure_board strip_light|wall_plaster floor_tile|#dfe6ea|#aab4bb
park_green|park|পার্ক|park garden|open grass forest|round_tree.2 bench fountain/swing_set/slide bin?
meadow|open field|খোলা মাঠ|field farm|open grass hills|barn/windmill round_tree hedge?
river_side|river bank|নদীর ধার|river water|open grass hills|foot_bridge round_tree rocks.2
sea_beach|beach|সৈকত|beach sea coast|open sand sea|parasol guard_chair/surfboards deck_chair palm?
pine_woods|woods|বন|forest woods|open grass forest|pine.3 round_tree rocks.2 log_cabin?
country_road|country road|গ্রামীণ রাস্তা|road country|open road hills|signpost round_tree.2 hedge?||#9cc070 #8ab264
flat_roof|roof|ছাদ|rooftop city|open tiles city|roof_shed crates bench?
village_green|village|গ্রাম|village home|open grass hills|house round_tree.2 picket_fence
village_kitchen_old|old village kitchen|গ্রামের পুরনো রান্নাঘর|village kitchen|room planks wall|worktop fireplace dining_table sash_window|wall_wood floor_wood|#d9c4a0|#8a6240
party_hall|party hall|অনুষ্ঠানের হল|party wedding hall|room planks wall|dining_table bistro_set dining_table pendant.2|wall_plaster floor_wood|#efe2dc|#a87a50
court_hall|court|আদালত|court law|room planks wall|bleachers judge_desk seat_row picture pendant|wall_wood floor_wood|#b98d62|#7a5638
cell_room|cell|হাজত|police prison|room tiles wall|cell_bars|wall_brick floor_tile|#a9adb0|#8f959a
bank_hall|bank|ব্যাংক|bank work|room tiles wall|till bank_vault seat_row round_clock strip_light|wall_plaster floor_tile|#e2e0d2|#c4c0b2
garage_shop|garage|গ্যারেজ|garage workshop|room tiles wall|work_bench store_rack barrel strip_light|wall_brick floor_tile|#cfcabd|#9b9c9c
store_house|warehouse|গুদাম|warehouse factory|room tiles wall|store_rack crates store_rack machine? strip_light.2|wall_brick floor_tile|#c4beb0|#a5a29a
ship_cabin|ship's cabin|জাহাজের কেবিন|ship boat|cabin planks wall|hatch double_bed side_table round_port pipes|wall_wood floor_wood|#c79a68|#80583a`;
const anyPlace = (line: string): Recipe => {
  const [id, en, bn, tags, bare, things, parts = "", walls = "", floors = ""] = line.split("|"), [shell, land, horizon] = bare.split(" ") as [Bare["shell"], Bare["ground"], Bare["horizon"]], b = bareRecipe({ shell, ground: land, horizon }), more = thingSlots(things.split(" "), b.outdoor), [wall, floor] = parts.split(" "), l = b.layers, L = (v: string) => (v ? v.split(" ") : []);
  if (id === "river_side") l.ground = [ground(["ground_water"], { shore: 0.62, kind: "river" })];
  if (wall) l.far = [S(wall, { x: [0.5, 0.5], y: F, w: 1800 })]; if (floor) l.ground = [ground([floor])]; else if (land === "tiles" && b.outdoor) l.ground = [ground(["ground_footpath"])];
  return { ...b, id, name: { en, bn }, group: b.outdoor ? "built" : "interior", tags: tags.split(" "), says: `${en}, in no particular country`, layers: { ...l, ...(b.outdoor ? { sky: SKY([FOG]) } : {}), far: [...(l.far ?? []), ...(more.far ?? [])], ...(more.mid ? { mid: more.mid } : {}), ...(more.near ? { near: more.near } : {}) }, defaults: { season: "sharat", culture: "global" }, pal: { ...b.pal, ...(walls ? { wall: L(walls) } : {}), ...(floors && b.outdoor ? { ground: L(floors), ground2: L(floors) } : floors ? { floor: L(floors), wood: L(floors) } : {}) } };
};
/** the ground, shell and horizon each of them was made on: a 3D stage asks (stage3d/set3.ts) */
export const ANY_BARE: Record<string, Bare> = {};
/** the ids of the places above */
export const ANY_IDS: string[] = [];
for (const line of ANY.trim().split("\n")) { const r = anyPlace(line), [shell, land, horizon] = line.split("|")[4].split(" "); ANY_BARE[r.id] = { shell, ground: land, horizon } as Bare; ANY_IDS.push(r.id); RECIPES.splice(RECIPES.length - 1, 0, r); }

export const RECIPE_IDS = RECIPES.map((r) => r.id);
const byId = (id: string): Recipe | undefined => RECIPES.find((r) => r.id === id);
/** a composed place, or one written out in its id (bare.ts) */
export const recipeOf = (id: unknown): Recipe | undefined => { if (typeof id !== "string") return undefined; const k = id.trim().toLowerCase(); return byId(k) ?? describedRecipe(k, byId); };
