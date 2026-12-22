/**
 * The character look kit (MASTER §6 item 22, part 2; 03 §2, §4, §5, §7): a person is COMPOSED for each script from
 * parameterised parts (a face kit, hair, headwear, a costume with its colours and patterns, a body) under an
 * archetype's ranges and a seed, never picked from a few fixed puppets.
 *
 * This file holds the shared vocabulary. The `LookRecord` is the kit's output: plain data, JSON-safe, the same for
 * the same inputs. The body slots draw it (compile.ts turns it into the engine's `look2` marks today; a rig that
 * draws face parts natively can read the same record later).
 */

/** Age bands the kit designs for. A teen is a minor; the reel schema only has child / young / adult / old. */
export const AGE_BANDS = ["child", "teen", "young", "adult", "middle", "old"] as const;
export type AgeBand = (typeof AGE_BANDS)[number];
export type Gender = "male" | "female";
export type Build = "slim" | "average" | "stout";
/** shape language (03 §5.1): circles friendly, squares stable, triangles danger or cunning */
export type ShapeWord = "round" | "square" | "triangle";
/** which side of the story they are on, for the contrast rule (hero and villain differ on every lever) */
export type Side = "good" | "bad" | "neutral";

// ───────────── the face kit (03 §2.1) ─────────────
export const FACE_SHAPES = ["round", "oval", "square", "long", "heart", "pear"] as const;
export const EYES = ["almond", "round", "sleepy", "big", "beady", "hooded", "monolid"] as const;
export const BROWS = ["thin", "thick", "straight", "arched", "angry", "bushy_white", "unibrow"] as const;
export const NOSES = ["button", "straight", "broad", "hooked", "long", "bulbous"] as const;
export const MOUTHS = ["small", "wide", "thin", "full"] as const;
export const FACIAL_HAIR = ["clean", "stubble", "moustache_thin", "moustache_thick", "handlebar", "beard_short", "beard_long", "goatee"] as const;
export const GLASSES = ["none", "round", "square", "thick", "sun", "half"] as const;
/** forehead marks: tip (teep) and bindi are cultural; sindoor, tilak and the prayer mark are religious (only when the script says) */
export const FOREHEAD = ["none", "tip_red", "tip_black", "bindi_design", "sindoor", "tilak", "prayer_mark"] as const;
export const MAKEUP = ["none", "kajal", "lipstick", "bridal"] as const;

export type FaceShape = (typeof FACE_SHAPES)[number];
export type Eyes = (typeof EYES)[number];
export type Brows = (typeof BROWS)[number];
export type Nose = (typeof NOSES)[number];
export type Mouth = (typeof MOUTHS)[number];
export type FacialHair = (typeof FACIAL_HAIR)[number];
export type Glasses = (typeof GLASSES)[number];
export type Forehead = (typeof FOREHEAD)[number];
export type Makeup = (typeof MAKEUP)[number];

export type FaceKit = {
  shape: FaceShape;
  eyes: Eyes;
  brows: Brows;
  nose: Nose;
  mouth: Mouth;
  facialHair: FacialHair;
  /** beard and moustache colour (usually the hair's; henna for a dyed elder beard) */
  facialHairColor: string;
  glasses: Glasses;
  glassesColor: string;
  forehead: Forehead;
  makeup: Makeup;
  /** 0 none … 1 deep lines (crow's feet, folds, forehead) */
  ageLines: number;
  mole: boolean;
};

// ───────────── hair and headwear (03 §2.2, §2.3) ─────────────
export const HAIR_STYLES = [
  // men, modern
  "crew", "side_part", "spiky", "slick_back", "curly", "bald", "receding", "wavy_long", "fade",
  // men, era
  "puffed_70s", "mullet_80s", "gel_spiky",
  // women
  "long_braid", "bun", "loose_long", "ponytail", "two_plaits", "bob", "curly_loose",
  // children
  "bowl", "pigtails", "messy",
  // elders
  "white_thin", "bald_sides", "grey_bun",
  // fantasy and genre
  "wild", "topknot",
] as const;
export type HairStyle = (typeof HAIR_STYLES)[number];

export const HEADWEAR = [
  "none", "tupi", "jinnah_cap", "cap", "school_cap", "police_cap", "beret", "helmet", "hard_hat", "bike_helmet", "hijab", "burqa_hood",
  "orna_head", "anchal_head", "gamcha_head", "mathal", "cone_hat", "turban", "crown", "tiara", "beanie", "wizard_hat",
  "cowboy_hat", "top_hat", "fedora", "pith_helmet", "bandana", "nurse_cap", "mob_cap", "headwrap", "ghutra", "space_helmet",
  "knight_helm", "flower_crown", "head_basket",
] as const;
export type Headwear = (typeof HEADWEAR)[number];

// ───────────── costumes (03 §4) ─────────────
export type Length = "chest" | "waist" | "hip" | "knee" | "ankle";
export type Cut = "fitted" | "straight" | "flared" | "draped";
export type Pattern = "plain" | "stripes" | "checks" | "dots" | "border" | "floral";
export type Sleeves = "none" | "short" | "long";
/** a resolved piece of clothing, the engine's GarmentSchema shape */
export type Garment = { color: string; color2?: string; pattern: Pattern; length: Length; sleeves?: Sleeves; cut: Cut };
/** what is carried on the back, or on the head (the only free shapes the engine keeps; 03 §4.1 slot 8) */
export const BACK_ITEMS = ["none", "school_bag", "backpack", "delivery_box", "cape", "wings", "ektara", "net", "quiver", "sack"] as const;
export type BackItem = (typeof BACK_ITEMS)[number];
export type Shoes = "barefoot" | "sandal" | "shoes" | "boots" | "heels";
/** the garment silhouette a viewer reads at a glance (03 §7.2: about eight) */
export const SILHOUETTES = ["shirt_pant", "lungi", "long_top", "saree", "salwar", "robe", "coat", "uniform", "dress", "shorts", "vest"] as const;
export type Silhouette = (typeof SILHOUETTES)[number];

/** colour families a viewer tells apart (03 §7.2: about ten) */
export const HUES = ["red", "orange", "yellow", "green", "teal", "blue", "purple", "pink", "brown", "light", "dark"] as const;
export type Hue = (typeof HUES)[number];

/** the four levers of the distinctness rule (03 §7.3) */
export type Signature = { silhouette: string; colour: Hue; head: string; age: string };

/** The kit's output: one person, composed. JSON-safe; the same inputs always give the same record. */
export type LookRecord = {
  v: 1;
  id: string;
  archetype: string;
  /** what the description asked for, in a few words, and what the kit made of it (for the writer and the sheet) */
  says: string;
  gender: Gender;
  age: AgeBand;
  /** under 18: the safety validators' `minor` (rule 22) */
  minor: boolean;
  side: Side;
  era: string;
  year: number;
  culture: string;
  body: { height: number; weight: number; build: Build; shape: ShapeWord; stoop: number };
  skin: string;
  hair: { style: HairStyle; color: string };
  headwear: { id: Headwear; color: string; color2?: string };
  face: FaceKit;
  /** what the script itself dressed this person in: kept whatever the seeded picker would have chosen */
  wear?: Wear;
  costume: { id: string; label: string; /** the older garment names when they are not the row's own (a bottom borrowed from another costume) */ old?: { top: string; bottom: string }; silhouette: Silhouette; top: Garment; bottom?: Garment; back: BackItem; shoes: Shoes; shoeColor: string };
  /** the colour a viewer remembers them by (their main garment) */
  colour: string;
  /** the one object that names the role (03 §5.1 lever 5), for the director; drawn by the props system, not the look */
  prop: string;
  voice: { preset: string; gender: Gender; age: "child" | "teen" | "young" | "adult" | "old" };
  signature: Signature;
  /** plain-English notes: respect gates applied, a draft culture pack used, a name not imitated */
  notes: string[];
};

/** Options for castLook. All optional; nothing here ever throws. */
/** clothes, hair and extras in the reel schema's own words (vocab.ts HAIRS, TOPS, BOTTOMS, EXTRAS), and a main colour the script names */
export type Wear = { hair?: string; top?: string; bottom?: string; extras?: readonly string[]; colour?: string };
export type CastOpts = {
  /** given clothes win over everything the picker would draw */
  wear?: Wear;
  /** the reel's seed; with the id (or the text) it fixes every draw */
  seed?: number | string;
  /** a stable id for the person (the cast id); the seed is keyed on it so re-ordering the cast changes nothing */
  id?: string;
  /** an era key (`now`, `nostalgia`, `war71`, `medieval_europe` …) or a year */
  era?: string;
  year?: number;
  /** `bd` (default), `south_asia`, `global`, `europe`, `east_asia`, `arab`, `americas`, `africa` */
  culture?: string;
  /** what the reel already holds: the new person is pushed apart from these (03 §7.3) */
  used?: readonly LookRecord[];
  /** given facts win over the description (the reel's cast list already fixed them) */
  gender?: string;
  age?: string;
  /** "hero" | "villain": the story's side, when the writer said it apart from the description */
  role?: string;
  /** how many seeded candidates the picker tries (default 16) */
  tries?: number;
};
