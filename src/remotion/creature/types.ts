/**
 * The CREATURE SYSTEM's data (MASTER §2.3, item 34; research 04 §4, abilities A8 and A1). A creature is a PLAN: plain
 * data saying which body plan draws it, every seeded choice (colours, proportions, markings, ears, horns, tail), the
 * gaits it has, how it speaks and where a rider, a lead rope or a perching bird attaches. Nothing here draws: the rigs
 * (rigs/*.ts) pose a plan at a frame into marks, and draw.tsx puts those marks on the page in an art style's own pen.
 *
 * Space: the same RIG UNITS as people and props (a grown-up stands about 600 tall). The origin is the point on the
 * ground under the creature (between its feet, under its belly, under a fish's belly), its "up" is −y, and it FACES
 * RIGHT (+x); a flip mirrors it. A flying creature keeps the same origin: the caller lifts it into the air.
 */
import type { Prim } from "../prop/types";

/** The six body-plan rigs (04 §4): four-legged, bird and winged, fish and serpent, insect, robot, ghost. */
export const BODY_PLANS = ["Q4", "BW", "FS", "IN", "RB", "GH"] as const;
export type BodyPlan = (typeof BODY_PLANS)[number];

/** Every gait any rig knows. A plan lists the ones its rig can play (`gaits`); asking for another falls back to its default. */
export const GAITS = [
  "idle", "walk", "trot", "run", "sit", "lie",           // four-legged
  "flap", "glide", "hop", "peck", "perch",                // birds and winged
  "swim", "slither", "leap", "crawl",                     // fish, snakes, crocodiles, worms, ants
  "buzz", "hover", "roll", "float", "drift", "stretch",   // insects, robots, ghosts
] as const;
export type Gait = (typeof GAITS)[number];

export const CREATURE_MOODS = ["neutral", "happy", "angry", "scared", "sad", "sleepy", "shock"] as const;
export type CreatureMood = (typeof CREATURE_MOODS)[number];

/** How a creature's mouth moves when it talks (09 §1): a jaw that drops, a beak that parts, a screen, a ghost's hole. */
export type SpeechMode = "jaw" | "beak" | "screen" | "hole" | "none";

/** A named attach point on a posed creature, in its frame (origin on the ground, facing right). */
export type CreatureSocket = { x: number; y: number; axis?: number };
/**
 * Socket names (A8): `ride`/`ride2` where a rider sits (horse, elephant, buffalo, cow), `back` the top of the back (a
 * crow on a buffalo), `neck` where a lead rope ties, `mouth` the tip of the mouth (eat, carry), `head` the top of the
 * head, `feet` where a bird's or a small creature's feet are (put this on a shoulder or a branch), `lap` the underside
 * a lap holds (a cat curled), `hold` the middle of the body two arms hold (a hen, a goat kid), `tail` its tip.
 */
export const CREATURE_SOCKETS = ["ride", "ride2", "back", "neck", "mouth", "head", "feet", "lap", "hold", "tail"] as const;
export type CreatureSocketName = (typeof CREATURE_SOCKETS)[number];

// ───────────── the looks each rig draws from ─────────────
export type EyeKind = "round" | "dot" | "almond" | "big" | "led" | "visor" | "lens" | "hollow" | "glow" | "compound";
export type Q4Look = {
  rig: "q4";
  bodyL: number; bodyH: number; legL: number; legW: number; neckL: number; neckW: number; neckA: number; headR: number;
  head: "muzzle" | "long" | "snout" | "flat" | "trunk" | "pointy";
  snoutL: number;
  ears: "floppy" | "pointed" | "round" | "side" | "long" | "big";
  earS: number;
  horns: "none" | "short" | "crescent" | "goat" | "antlers" | "nubs" | "dragon";
  hornS: number;
  tail: "tuft" | "bushy" | "thin" | "curl" | "short" | "horse" | "mouse" | "rope" | "spade";
  tailL: number;
  feet: "hoof" | "paw" | "pad";
  hump: number; dewlap: boolean; mane: boolean; tusks: boolean; whiskers: boolean; beard: boolean;
  wings: "none" | "membrane" | "feather";
  pattern: "plain" | "patches" | "stripes" | "spots" | "socks" | "panel";
  main: string; dark: string; belly: string; mark: string; nose: string; hoof: string; horn: string; eye: EyeKind; eyeCol: string;
  collar?: string; bell?: boolean;
  /** a cartoon shine on a metal body (robot dog) */
  metal?: boolean;
  /** a young one: a bigger head, shorter legs */
  young: boolean;
};
export type BWLook = {
  rig: "bw";
  bodyR: number; bodyRy: number; legL: number; neckL: number; headR: number; tilt: number;
  beak: "cone" | "hook" | "flat" | "dagger" | "short" | "thin" | "none";
  beakL: number;
  tail: "fan" | "long" | "short" | "cocked" | "hen" | "none" | "spade";
  tailL: number;
  wing: "feather" | "membrane";
  wingL: number;
  crest: "none" | "comb" | "tuft" | "ears";
  wattle: boolean;
  /** an owl's face turns to the viewer: a disc with two eyes */
  front: boolean;
  main: string; dark: string; belly: string; head: string; wingCol: string; beakCol: string; legCol: string; mark: string; neckBand?: string; eye: EyeKind; eyeCol: string;
  /** it floats on water (a duck): `swim` sits it on the waterline */
  swims: boolean;
  /** a bat: ears, a small muzzle, membrane wings; it hangs upside down to rest */
  bat: boolean;
  young: boolean;
};
export type FSLook = {
  rig: "fs";
  form: "fish" | "dolphin" | "snake" | "croc" | "worm" | "eel";
  len: number; depth: number; segs: number;
  tailFin: "fork" | "round" | "fluke" | "none" | "taper";
  dorsal: "none" | "soft" | "spiny" | "fin" | "ridge";
  hood: boolean;
  legs: boolean;
  main: string; back: string; belly: string; fin: string; mark: string; eye: EyeKind; eyeCol: string;
  pattern: "plain" | "scales" | "bands" | "diamonds" | "spots" | "rings" | "sheen";
  young: boolean;
};
export type INLook = {
  rig: "in";
  form: "bee" | "butterfly" | "mosquito" | "ant" | "firefly";
  len: number;
  main: string; dark: string; wingCol: string; wingCol2: string; glow: string; eye: EyeKind; eyeCol: string;
  stripes: number; spots: number; wingShape: number;
  young: boolean;
};
export type RBLook = {
  rig: "rb";
  chassis: "box" | "round" | "capsule" | "can";
  head: "dome" | "box" | "screen" | "none";
  eyes: "led2" | "visor" | "lens" | "screen";
  antenna: number;
  arms: "claw" | "noodle" | "none";
  move: "wheels" | "tread" | "legs" | "hover";
  w: number; h: number; headS: number;
  main: string; trim: string; dark: string; light: string; screen: string;
  rivets: boolean; chest: "light" | "dial" | "grill" | "none";
  eye: EyeKind; eyeCol: string;
  young: boolean;
};
export type GHLook = {
  rig: "gh";
  form: "sheet" | "tree" | "fish" | "wisp";
  h: number; w: number; neckL: number; arms: number;
  main: string; shade: string; hair: string; glow: string; eye: EyeKind; eyeCol: string;
  /** wisp lights: how many */
  count: number;
  ragged: number;
  young: boolean;
};
export type CreatureLook = Q4Look | BWLook | FSLook | INLook | RBLook | GHLook;

/** Options for `creatureFor`. Everything is optional; bad values are ignored. */
export type CreatureOpts = {
  /** the reel's seed (a number, or a string that is hashed): the same seed always draws the same creature */
  seed?: number | string;
  style?: string;
  /** a tone preset or register ("comic", "spooky_comic", "tense", "grave"...): it sets how scary a ghost may look */
  tone?: string;
  /** 0..3 (MASTER §1.7.8): with a tense register, 2+ lets ghosts look eerie (hollow eyes, ragged edges), never gory */
  intensity?: number;
  /** a minor on screen keeps every creature friendly (MASTER §3.3 rule 22) */
  minor?: boolean;
  /** the main colour (#rrggbb); colour words in the phrase also set it */
  tint?: string;
  /** 0.3..3 times the species' size, or a word ("baby", "small", "big", "giant") */
  size?: number | string;
  /** the year or era key (a robot in 1905 is noted) */
  era?: string | number | { era?: string; year?: number };
  /** a gait to start in (else the species' default) */
  gait?: string;
};

/** The plan for one creature: everything chosen, nothing drawn. */
export type CreaturePlan = {
  id: string;
  name: { en: string; bn: string };
  plan: BodyPlan;
  seed: number;
  style: "flatCartoon" | "stickman" | "notebookDoodle" | "toonWorld";
  look: CreatureLook;
  /** the seeded choices, written down (the freshness engine's signature input) */
  params: Record<string, number | string>;
  signature: string;
  gaits: Gait[];
  gait: Gait;
  speech: SpeechMode;
  /** a voice chain size class for System 11 (V11) */
  voice: "tiny" | "small" | "medium" | "large" | "ghost" | "robot";
  /** 0 friendly .. 1 eerie (never gory), from the tone and the minor rule */
  spooky: number;
  /** the size of the creature standing at rest, in rig units */
  w: number; h: number;
  sockets: CreatureSocketName[];
  matched: "id" | "name" | "word" | "fallback";
  notes: string[];
  says: string;
  tags: string[];
};

/** What a rig is asked to draw at one moment. */
export type PoseInput = {
  frame: number;
  fps?: number;
  gait?: Gait | string;
  /** 1 normal; 2 twice as fast */
  speed?: number;
  /** 0..1, a cycle offset (members of a herd are out of step) */
  phase?: number;
  /** 0..1 how open the mouth is now (from mouthAt, or the stage's talk) */
  talk?: number;
  /** the mouth shape: wide A, narrow E, round O, closed M */
  shape?: "A" | "E" | "O" | "M";
  mood?: CreatureMood | string;
};

/** One posed moment: marks to draw (back to front), marks under it (its shadow), and where its sockets are now. */
export type CreatureFrame = { prims: Prim[]; under: Prim[]; sockets: Partial<Record<CreatureSocketName, CreatureSocket>>; gait: Gait; /** a transform on the whole creature (a bat hangs upside down) */ tf?: string };

/** A species in the catalogue: names, its body plan and rig, gaits, and how its look varies. */
export type SpeciesDef = {
  id: string;
  name: { en: string; bn: string };
  /** other words for it, English and Bangla (whole words; Bangla by substring) */
  aka: string[];
  plan: BodyPlan;
  gaits: Gait[];
  gait: Gait;
  speech: SpeechMode;
  voice: CreaturePlan["voice"];
  sockets: CreatureSocketName[];
  says: string;
  tags: string[];
  /** words that need care: drawn only when named, and noted */
  care?: string;
  /** builds the look from a seeded Vary (colour, proportions, markings) */
  build: (v: import("../prop/vary").Vary, ctx: BuildCtx) => CreatureLook;
};
/** what a species build is told: the tint asked for, a young one, how eerie, the words, and a size factor (1 = as the species) */
export type BuildCtx = { tint?: string; young: boolean; spooky: number; words: string; size: number };
