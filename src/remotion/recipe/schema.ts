import { readMeasures } from "./build/sculpt";
import * as z from "zod"; // the namespace form: the player then leaves zod's 50 languages out
import { toHex } from "../vocab";
import type { BuildSpec } from "./build/types";

/**
 * A character as a RECIPE (docs/CHARACTER_SYSTEM.md, section 3): the body itself, designed for one story. It is data,
 * never code and never a pick from a list of finished people. Every art style reads the same recipe and builds it in
 * its own material; acting asks for a role (solve.ts), so one staging works for every body.
 *
 * Read leniently, field by field: a missing or unreadable value takes its default and never sinks the character. Words
 * that only a designer can choose (what a garment is, what somebody carries) are free text beside a shape a builder can
 * always make, so nothing here limits the story to a list.
 *
 * Units. `height` is the whole character next to a grown-up (1). Every other length is a share: of the character's own
 * height for body and limbs, of the head's half width or half height for what sits on the head.
 */
export const RECIPE_VERSION = 1;

export const BODY_PLANS = ["biped", "quadruped", "bird", "many-legged", "serpent", "winged", "blob", "object", "machine", "mix"] as const;
export const TORSO_SHAPES = ["pear", "barrel", "triangle", "stick", "ball", "cone", "box", "bean"] as const;
export const HEAD_SHAPES = ["round", "egg", "long", "wide", "square", "heart", "pear", "cone", "flat"] as const;
export const ARM_KINDS = ["arm", "wing", "tentacle", "claw", "flipper", "rod", "none"] as const;
export const LEG_KINDS = ["leg", "hoof", "paw", "bird", "tentacle", "wheel", "peg", "none"] as const;
export const EAR_KINDS = ["human", "pointed", "round", "floppy", "big", "none"] as const;
export const EYE_KINDS = ["round", "dot", "oval", "almond", "sleepy", "one", "stalk", "visor", "button", "none"] as const;
export const NOSE_KINDS = ["button", "long", "hook", "wide", "small", "snout", "trunk", "beak", "none"] as const;
export const MOUTH_KINDS = ["smile", "line", "open", "pout", "frown", "beak", "grille", "none"] as const;
export const BROW_KINDS = ["thin", "thick", "bushy", "one", "none"] as const;
export const BEARD_KINDS = ["stubble", "goatee", "short", "full", "long", "none"] as const;
export const MOUSTACHE_KINDS = ["thin", "thick", "handlebar", "walrus", "none"] as const;
export const HAIR_STYLES = ["short", "crop", "mop", "curly", "afro", "spiky", "side-part", "long", "bob", "bun", "braid", "ponytail", "locs", "fringe-bald", "bald", "none"] as const;
export const GARMENT_SLOTS = ["top", "bottom", "full", "outer", "head", "face", "neck", "waist", "hands", "feet", "drape"] as const;
export const GARMENT_SHAPES = ["fitted", "loose", "tube", "flared", "wrap", "cape", "brimmed", "cap", "cone", "band", "shell"] as const;
export const EXTRA_KINDS = ["horns", "tail", "trunk", "crest", "antenna", "wings", "fins", "shell", "spikes", "mane", "tusks", "spout", "handle", "lid", "wheel", "halo", "other"] as const;
export const SOLID_SHAPES = ["ball", "capsule", "box", "cone", "cylinder", "ring", "sheet"] as const;
/** where something sits or is held: a role (solve.ts) or a side of the body */
export const ATTACH = ["head", "face", "top", "neck", "chest", "belly", "waist", "back", "seat", "grasper", "grasper2", "mouth", "feet"] as const;
export const PATTERNS = ["none", "stripes", "checks", "dots", "patches", "flowers", "border", "scales"] as const;
export const WALKS = ["steady", "bouncy", "shuffle", "strut", "waddle", "limp", "tiptoe", "stomp", "hop", "glide", "slither", "roll", "scuttle"] as const;
export const IDLES = ["still", "sway", "fidget", "breathe", "twitch", "bob", "look-around", "tap"] as const;
export const BODY_TALK = ["small", "big", "stiff", "nervous", "proud", "shy", "sly", "warm"] as const;

// ───────────── lenient readers ─────────────
const word = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase().replace(/[\s_]+/g, "-") : "");
/** one of a list, or `def` */
const one = <const T extends readonly [string, ...string[]]>(list: T, def: T[number]) =>
  z.preprocess((v) => ((list as readonly string[]).includes(word(v)) ? word(v) : def), z.enum(list as unknown as [T[number], ...T[number][]]));
const toNum = (v: unknown) => { const n = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN; return Number.isFinite(n) ? n : undefined; };
const num = (min: number, max: number, def: number) => z.preprocess((v) => { const n = toNum(v); return n === undefined ? def : Math.min(max, Math.max(min, n)); }, z.number());
const int = (min: number, max: number, def: number) => z.preprocess((v) => { const n = toNum(v); return n === undefined ? def : Math.round(Math.min(max, Math.max(min, n))); }, z.number());
const text = (max: number) => z.preprocess((v) => (typeof v === "string" ? v.trim().slice(0, max) : typeof v === "number" ? String(v) : ""), z.string());
const hex = (def: string) => z.preprocess((v) => toHex(v) ?? def, z.string());
/** a colour that may be left out: the builder then takes the one it belongs with (skin, the garment's own) */
const hexOpt = z.preprocess((v) => toHex(v) ?? undefined, z.string().optional());
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
/** a group of fields: absent or unreadable is the group with every default */
const group = <T extends z.ZodRawShape>(shape: T) => z.preprocess((v) => (isObj(v) ? v : {}), z.object(shape));
/** a list of groups: entries that are not objects are dropped, a lone object is a list of one */
const many = <T extends z.ZodTypeAny>(item: T, max: number) => z.preprocess((v) => (Array.isArray(v) ? v : isObj(v) ? [v] : []).filter(isObj).slice(0, max), z.array(item));
const triple = (min: number, max: number, def: [number, number, number]) => z.preprocess(
  (v) => (Array.isArray(v) ? def.map((d, i) => { const n = toNum(v[i]); return n === undefined ? d : Math.min(max, Math.max(min, n)); }) : def),
  z.tuple([z.number(), z.number(), z.number()]),
);

/**
 * A simple solid, for anything the lists have no word for (a toaster's slices, a crown's points). `at` and `size` are in
 * the host's own box: 0 is its centre, 1 its half width (x), half height (y, up) and half depth (z, to the front).
 */
export const RecipeSolidSchema = z.object({
  shape: one(SOLID_SHAPES, "ball"),
  at: triple(-6, 6, [0, 0, 0]),
  size: triple(0.02, 6, [0.4, 0.4, 0.4]),
  rot: triple(-180, 180, [0, 0, 0]),
  color: hexOpt,
});
const solids = many(RecipeSolidSchema, 16);

export const GarmentSchema = z.object({
  /** what it is, in the story's words ("a faded lungi", "space suit") */
  what: text(60),
  slot: one(GARMENT_SLOTS, "top"),
  shape: one(GARMENT_SHAPES, "loose"),
  color: hex("#3f6fb5"),
  color2: hexOpt,
  pattern: one(PATTERNS, "none"),
  /** how far down it reaches: 0 just covers its slot, 1 the ground (or the wrist, for a sleeve) */
  length: num(0, 1, 0.5),
  /** how much wider than the body it is */
  flare: num(0, 1.5, 0.15),
  /** how far a sleeve reaches down the arm, 0 none .. 1 the wrist; left out, it is read from `what` */
  sleeve: z.preprocess((v) => { const n = toNum(v); return n === undefined ? undefined : Math.min(1, Math.max(0, n)); }, z.number().optional()),
  parts: solids,
});
export const CarriedSchema = z.object({
  what: text(60),
  at: one(ATTACH, "grasper"),
  color: hex("#8a6a4a"),
  /** its longest side, as a share of the character's height */
  size: num(0.02, 1.5, 0.2),
  parts: solids,
});
export const ExtraSchema = z.object({
  kind: one(EXTRA_KINDS, "other"),
  what: text(60),
  at: one(ATTACH, "head"),
  count: int(1, 12, 1),
  /** its length, as a share of the character's height */
  size: num(0.02, 1.5, 0.15),
  color: hexOpt,
  parts: solids,
});

/** what a plan has when the recipe does not say: an elephant is not given arms, nor a snake legs */
const PLAN_LIMBS: Partial<Record<(typeof BODY_PLANS)[number], { arms?: object; legs?: object }>> = {
  quadruped: { arms: { kind: "none", count: 0 }, legs: { kind: "paw", count: 4 } },
  bird: { arms: { kind: "wing" }, legs: { kind: "bird" } },
  "many-legged": { arms: { kind: "none", count: 0 }, legs: { kind: "peg", count: 6 } },
  serpent: { arms: { kind: "none", count: 0 }, legs: { kind: "none", count: 0 } },
  winged: { arms: { kind: "none", count: 0 }, legs: { kind: "paw", count: 4 } },
  blob: { arms: { kind: "tentacle" }, legs: { kind: "none", count: 0 } },
  object: { arms: { kind: "none", count: 0 }, legs: { kind: "none", count: 0 } },
};
const withPlan = (raw: unknown) => {
  const d = isObj(raw) ? PLAN_LIMBS[word(raw.plan) as (typeof BODY_PLANS)[number]] : undefined;
  if (!d || !isObj(raw)) return raw;
  const over = (k: "arms" | "legs") => ({ ...d[k], ...(isObj(raw[k]) ? raw[k] : {}) });
  return { ...raw, arms: over("arms"), legs: over("legs") };
};

export const RecipeSchema = z.preprocess(withPlan, z.object({
  version: int(1, 99, RECIPE_VERSION),
  /** every small choice a builder makes is drawn from it, so a saved character is always the same one */
  seed: z.preprocess((v) => { const n = toNum(v); return n === undefined ? 0 : Math.abs(Math.round(n)) % 4294967296; }, z.number()),
  /** who this is to look at, in one sentence */
  says: text(300),
  plan: one(BODY_PLANS, "biped"),
  /** which animal's build it has (kin.ts); empty: read from its feet and girth */
  kin: text(12),
  /** plan "mix": what the upper and the lower half are (a mermaid: biped over serpent) */
  mix: group({ upper: one(BODY_PLANS, "biped"), lower: one(BODY_PLANS, "serpent") }),
  /** next to a grown-up: 0.5 a child, 1 a grown-up, 2 an elephant */
  height: num(0.05, 4, 1),
  /** how many of its own heads tall it is: 2 a toddler, 4 a cartoon grown-up, 7 a real one */
  heads: num(1, 9, 4),
  torso: group({
    shape: one(TORSO_SHAPES, "bean"),
    /** width and depth as shares of the height */
    width: num(0.05, 1.6, 0.28),
    depth: num(0.05, 1.6, 0.2),
    /** a body that lies along the ground (four-legged, bird, snake, fish): rump to chest, as a share of the height; 0 = the plan's own */
    length: num(0, 5, 0),
    /** 0 upright .. 1 bent double; below 0 leans back */
    hunch: num(-0.4, 1, 0),
    belly: num(0, 1, 0),
    neck: num(0, 0.6, 0.05),
  }),
  arms: group({ kind: one(ARM_KINDS, "arm"), count: int(0, 8, 2), length: num(0, 1.5, 0.38), thick: num(0.01, 0.4, 0.05), hand: num(0.3, 3, 1) }),
  legs: group({ kind: one(LEG_KINDS, "leg"), count: int(0, 12, 2), length: num(0, 1, 0.38), thick: num(0.01, 0.5, 0.06), foot: num(0.3, 3, 1), /** knees out (above 0) or in */ bow: num(-0.6, 0.6, 0) }),
  head: group({
    shape: one(HEAD_SHAPES, "round"),
    /** wider or deeper than its height */
    width: num(0.4, 2.5, 0.95),
    depth: num(0.4, 2.5, 0.95),
    jaw: num(0, 1.5, 0.5),
    chin: num(0, 1.5, 0.3),
    ears: group({ kind: one(EAR_KINDS, "human"), size: num(0.2, 3, 1), /** the colour of ONE ear, when it is not like the other */ odd: hexOpt }),
  }),
  face: group({
    eyes: group({ kind: one(EYE_KINDS, "round"), /** three: one more in the forehead */ count: z.preprocess((v) => (toNum(v) === 3 ? 3 : undefined), z.literal(3).optional()), size: num(0.03, 1, 0.16), /** between the centres, as a share of the head's width */ gap: num(0, 1.2, 0.4), y: num(-0.8, 0.9, 0.1), /** 0 wide open .. 1 shut */ lid: num(0, 1, 0.15), color: hex("#241a16"), glasses: text(40) }),
    nose: group({ kind: one(NOSE_KINDS, "button"), size: num(0, 1.5, 0.2), y: num(-0.8, 0.8, -0.1), color: hexOpt }),
    mouth: group({ kind: one(MOUTH_KINDS, "smile"), width: num(0.05, 1.2, 0.35), y: num(-0.95, 0.5, -0.45) }),
    brows: group({ kind: one(BROW_KINDS, "thin"), /** below 0 worried .. above 0 cross */ tilt: num(-1, 1, 0) }),
    beard: group({ kind: one(BEARD_KINDS, "none"), length: num(0, 2, 0.3) }),
    moustache: group({ kind: one(MOUSTACHE_KINDS, "none"), width: num(0.1, 2, 0.5) }),
    /** wrinkles, a scar, freckles, a bindi: in words */
    marks: z.preprocess((v) => (Array.isArray(v) ? v : []).flatMap((x) => (typeof x === "string" && x.trim() ? [x.trim().slice(0, 40)] : [])).slice(0, 4), z.array(z.string())),
  }),
  hair: group({ style: one(HAIR_STYLES, "short"), color: hex("#1f1612"), volume: num(0, 2, 0.5), length: num(0, 1, 0.2), parts: solids }),
  colors: group({ skin: hex("#c98b5e"), /** a second body colour: a belly, paws, a machine's trim */ second: hexOpt, /** marks on the coat itself: a tiger's stripes, a cow's patches, a snake's scales, in `mark` */ pattern: one(PATTERNS, "none"), mark: hexOpt }),
  garments: many(GarmentSchema, 8),
  carried: many(CarriedSchema, 3),
  extras: many(ExtraSchema, 6),
  /** plan "object" or "machine": what the body is made of when no torso shape fits; the host box is the whole body */
  form: solids,
  /** the ONE trait pushed too far ("tiny head on huge shoulders"), and how far; every style may push it further, none may drop it */
  exaggeration: group({ trait: text(80), amount: num(0, 1, 0.5) }),
  /** the ONE thing seen in the outline that says who this is, and where it is */
  signature: group({ what: text(80), at: one(ATTACH, "head") }),
  movement: group({ walk: one(WALKS, "steady"), idle: one(IDLES, "breathe"), speed: num(0.3, 2.5, 1), /** 0 a feather .. 1 a boulder */ weight: num(0, 1, 0.5), talk: one(BODY_TALK, "small"), note: text(120) }),
  /** the person as a sculptor measures them (build/sculpt.ts MEASURES), each -1..1; only what somebody said */
  sculpt: z.preprocess((v) => readMeasures(v), z.record(z.string(), z.number()).optional()),
  /** where and when the clothes come from: always the story's, never the style's */
  culture: group({ place: text(60), era: text(40) }),
}));
/** `state`: what the story has done to the body by this moment ("wet", "muddy:1", "bandaged:head", "possessed:#9ff7c8"); never written by a designer, put on by the stage (styles/figure/where.ts) */
/** `build`: the body in one style's own proportions (build/index.ts); made when a reel is read, never stored and never asked of a designer */
export type Recipe = z.infer<typeof RecipeSchema> & { state?: string[]; build?: BuildSpec };
export type RecipeSolid = z.infer<typeof RecipeSolidSchema>;
export type Garment = z.infer<typeof GarmentSchema>;
export type Carried = z.infer<typeof CarriedSchema>;
export type Extra = z.infer<typeof ExtraSchema>;
export type BodyPlan = (typeof BODY_PLANS)[number];
export type Attach = (typeof ATTACH)[number];

/** A recipe from anything a model or a stored project holds; undefined when it is not one at all. Never throws. */
export function readRecipe(raw: unknown): Recipe | undefined {
  if (!isObj(raw) || !Object.keys(raw).length) return undefined;
  const r = RecipeSchema.safeParse(raw);
  return r.success ? r.data : undefined;
}
