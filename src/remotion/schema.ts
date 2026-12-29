import * as z from "zod"; // the namespace form: the player then leaves zod's 50 languages out
import { BuildSchema, LookSchema } from "./stage/design";
import { cleanLook } from "./stage/lookclean";
import { readFigure } from "./character/body/types";
import { WEATHERS } from "./stage/types";
import { LOOKS, mapLooks, READY, TEMPLATE_ALIASES, type FormatId } from "./looks";
import { readRecipe, type Recipe } from "./recipe/schema";
import { readMove, type PartMove } from "./prop/moving";
import { readPicture } from "./prop/readpicture";
import {
  ACTION_VOCAB, BOTTOM_VOCAB, EXTRA_VOCAB, HAIR_VOCAB, ICON_VOCAB, MOOD_VOCAB, PLACE_VOCAB, POSE_VOCAB, PROP_VOCAB, TIME_VOCAB, TOP_VOCAB,
  ACTIONS, BOTTOMS, CARD_KINDS, EXTRAS, HAIRS, ICONS, MOODS, PLACES, POSES, PROP_KINDS, TIMES, TOPS, resolve, knows, toHex, type Vocab,
} from "./vocab";
export { ACTIONS, BOTTOMS, CARD_KINDS, EXTRAS, HAIRS, ICONS, MOODS, PLACES, POSES, PROP_KINDS, TIMES, TOPS };

/**
 * SceneTimeline: the single structured contract between the LLM, the editor,
 * the live preview and the MP4 renderer. The LLM never writes Three.js code —
 * it only fills this JSON, which the 3D templates turn into deterministic video.
 *
 * NOTE: files in src/remotion use relative imports only (no "@/") so the
 * Remotion bundler can build them without Next.js path aliases.
 */

/** Every art style that can be rendered. Each one is described in its own file: src/remotion/looks/<id>.ts. */
export const TEMPLATE_IDS = ["clay", "lightShadow", "nakshiKantha", "rubberHose", "halftoneComic", "retro3d", "notebookDoodle", "toon"] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

/** The styles that play on the stage engine; toon has an engine of its own (src/remotion/toon). */
export type StageStyle = Exclude<TemplateId, "toon">;
export const STAGE_STYLES = TEMPLATE_IDS.filter((id): id is StageStyle => id !== "toon");

/** The art styles on offer (looks/ready.ts decides which, and in what order). A style is a look, not a story format: characters, places, colours and props
 *  always come from the script. */
export const LAUNCH_TEMPLATES = READY;
export type ArtStyle = (typeof LAUNCH_TEMPLATES)[number];

/** ids of retired styles, as stored projects still carry them, and the style each opens in now (looks/retired.ts) */
export { TEMPLATE_ALIASES };
export const canonicalTemplate = (id: string): TemplateId => (Object.hasOwn(TEMPLATE_ALIASES, id) ? TEMPLATE_ALIASES[id] : id) as TemplateId;
/** an art style as a request names it: a page left open, or an old draft, may still send a retired id */
export const TemplateField = z.preprocess((v) => (typeof v === "string" ? canonicalTemplate(v) : v), z.enum(TEMPLATE_IDS));

export const ASPECT_RATIOS = ["9:16", "16:9"] as const;
export type AspectRatio = (typeof ASPECT_RATIOS)[number];

export const LANGUAGES = ["bn", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

export const TTS_PROVIDERS = ["edge", "openai"] as const;

/** LLMs love emitting `null` for "not applicable"; treat it like a missing key so defaults apply. */
const nullish = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((v) => (v === null ? undefined : v), schema);

const HEX = /^#[0-9a-f]{6}$/;
/** A colour with a default: hex with or without '#', 3-digit hex or a colour name; anything else → the default. */
const hexDef = (def: string) => z.preprocess((v) => toHex(v) ?? def, z.string().regex(HEX));
/** An optional colour (unreadable → left out). */
const hexOpt = z.preprocess((v) => toHex(v), z.string().regex(HEX).optional());
/** A colour or null (unreadable → null). */
const hexOrNull = z.preprocess((v) => (v == null ? null : toHex(v) ?? null), z.string().regex(HEX).nullable());

/** Text trimmed to `max` characters (a model that writes too much loses the tail, not the whole script). */
const shortText = (max: number) =>
  z.preprocess(
    (v) => (typeof v === "number" ? String(v) : typeof v === "string" ? v.trim().slice(0, max) : v),
    z.string().trim().max(max),
  );
/** A list cut to `max` items instead of rejected. */
const list = <T extends z.ZodTypeAny>(item: T, max: number) =>
  z.preprocess((v) => (Array.isArray(v) ? v.filter((x) => x != null).slice(0, max) : v), z.array(item).max(max));
/** A number clamped into range (strings like "4s" are read too). */
const clampNum = (min: number, max: number) =>
  z.preprocess((v) => {
    const n = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN;
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : undefined;
  }, z.number().min(min).max(max));
/** A value from a shared vocabulary (synonyms resolved, unknown → the vocabulary's fallback). */
const voc = <T extends string>(v: Vocab<T>) => z.preprocess((x) => resolve(v, x), z.enum(v.list as unknown as [T, ...T[]]));

export const DataPointSchema = z.object({
  label: shortText(40),
  value: z.coerce.number().finite(),
});

export const LocationSchema = z.object({
  name: shortText(40),
  lat: clampNum(-90, 90),
  lng: clampNum(-180, 180),
});

export const CompareStatSchema = z.object({
  label: shortText(32),
  left: z.coerce.number().finite(),
  right: z.coerce.number().finite(),
});

export const CompareSchema = z.object({
  leftName: shortText(28),
  rightName: shortText(28),
  stats: list(CompareStatSchema, 4).default([]),
});

export const KpiSchema = z.object({
  label: shortText(40),
  value: z.coerce.number().finite(),
  prefix: nullish(shortText(6).default("")),
  suffix: nullish(shortText(8).default("")),
});

/** Story templates: shared cast of original Bangladeshi characters (ported from the cartoon rig). */
export const CAST_IDS = ["ro", "mitu", "joy", "tuni", "bablu", "ma", "dadi", "pintu", "shapla", "boss", "tuntun", "goat"] as const;
export const SETTINGS = ["village", "night", "cafe", "rooftop", "office", "board", "paper"] as const;
/** Hand-drawn icons the Sketchbook template can draw. */
export const DOODLES = ["bulb", "rocket", "heart", "money", "clock", "globe", "book", "phone", "house", "chart", "star", "question", "check", "people", "tree", "warning"] as const;

const oneOf = <T extends readonly string[]>(list: T, fallback: T[number]) =>
  z.preprocess((v) => (typeof v === "string" && (list as readonly string[]).includes(v.trim().toLowerCase()) ? v.trim().toLowerCase() : fallback), z.enum(list as unknown as [string, ...string[]]));

export const ActorSchema = z.object({
  // a built-in cast id (ro, mitu, …) or the id of a character designed in `timeline.characters`
  who: z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim().toLowerCase().slice(0, 24) : "ro"), z.string()),
  mood: voc(MOOD_VOCAB),
  pose: voc(POSE_VOCAB),
});
export type Actor = z.infer<typeof ActorSchema>;

export const WordTimingSchema = z.object({
  text: z.string(),
  start: z.number().min(0),
  end: z.number().min(0),
});

// ───────────── direction: what the camera, the actors and the set do ─────────────
export const SHOT_SIZES = ["wide", "medium", "close", "insert", "ots"] as const;
export const CAMERA_MOVES = ["push", "pull", "glide-left", "glide-right", "orbit-left", "orbit-right", "crane-up", "crane-down", "whip", "hold"] as const;
export const SHAPES = ["box", "cylinder", "sphere", "cone"] as const;

const frac = nullish(clampNum(0, 1).nullable().default(null));
const vec3 = z.preprocess((v) => { const a = Array.isArray(v) ? v.map(Number).filter(Number.isFinite) : []; while (a.length < 3) a.push(a[a.length - 1] ?? 1); return a.slice(0, 3).map((n) => Math.max(-20, Math.min(20, n))); }, z.array(z.number()).length(3));

// ───────────── the open drawing grammar: anything a story needs, described in parts ─────────────
/**
 * A thing the AI designs for this story (a ghost, a goat, a rickshaw, a banyan tree, a haunted house), described
 * as parts on a 100 x 100 canvas whose bottom edge stands on the floor. Each art style draws the same parts in its
 * own medium (ink lines, ballpoint, flat paint, thick outlines, blocks), so nothing is a stock asset and nothing
 * is limited to a list of objects: only the drawing language is fixed.
 */
export const THING_SHAPES = ["ellipse", "rect", "round", "triangle", "sheet", "blob", "line", "arc", "star", "heart", "moon", "drop",
  // the richer vocabulary (props): a regular polygon (sides), a pill, a can seen a little from above, a tapered box (taper),
  // a half disc (lid, bowl, bell, canopy), a ring (thick), a pointed oval (fish, leaf, boat hull), a short word (text)
  "poly", "capsule", "cylinder", "trapezoid", "dome", "ring", "lens", "text"] as const;
/** a pattern painted inside a part in its second colour (color2), clipped to the part's outline */
export const THING_PATTERNS = ["none", "stripes", "bands", "band", "dots", "patches", "checks", "scales", "ribbon", "screen"] as const;
/** how the copies of a repeated thing are arranged ("three cans stacked" is one can, repeated) */
export const REPEAT_LAYOUTS = ["row", "stack", "pyramid", "pile"] as const;
/** what a part is: drives how it animates (eyes blink, wings flap, legs walk, tails wag, wheels spin, flames flicker) */
export const PART_ROLES = ["body", "head", "eye", "pupil", "mouth", "nose", "ear", "arm", "leg", "wing", "tail", "hair", "horn", "wheel", "window", "door", "roof", "leaf", "flame", "glow", "detail"] as const;
/** how the whole thing moves */
export const THING_MOTIONS = ["still", "float", "fly", "walk", "hop", "crawl", "swim", "roll", "sway", "shake", "drift", "pulse"] as const;
/** An optional number clamped into range (anything unreadable is left out). */
const optNum = (min: number, max: number) => z.preprocess((v) => { const n = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN; return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : undefined; }, z.number().optional());
const coord = clampNum(-20, 120);
export const ThingPartSchema = z.object({
  shape: oneOf(THING_SHAPES, "ellipse"),
  role: oneOf(PART_ROLES, "detail"),
  /** centre of the part on the 100 x 100 canvas (y grows downwards; y 100 is the floor) */
  x: nullish(coord.default(50)),
  y: nullish(coord.default(50)),
  w: nullish(clampNum(0.5, 120).default(20)),
  h: nullish(clampNum(0.5, 120).default(20)),
  rot: nullish(clampNum(-180, 180).default(0)),
  color: nullish(hexDef("#9a9a9a")),
  /** 0.1..1 */
  opacity: nullish(clampNum(0.1, 1).default(1)),
  /** poly: how many sides (3..12) */
  sides: optNum(3, 12),
  /** rect, round, trapezoid, poly: corner radius as a share of the short side (0 sharp .. 1 fully round) */
  round: optNum(0, 1),
  /** trapezoid: top width over bottom width (0.2 narrow top .. 1 straight .. 2 wide top) */
  taper: optNum(0.1, 3),
  /** line, arc, ring: the thickness of the stroke, in canvas units */
  thick: optNum(0.4, 30),
  /** its own outline (a line's own way) in place of the shape's: x, y, x, y ... as shares of w and h round its middle, y downwards; `round: 1` = turned on a wheel */
  pts: z.preprocess((v) => (Array.isArray(v) && v.length >= 4 && v.length % 2 === 0 && v.length <= 120 && v.every((q) => typeof q === "number" && Number.isFinite(q)) ? v.map((q: number) => Math.round(Math.max(-0.5, Math.min(0.5, q)) * 1000) / 1000) : undefined), z.array(z.number()).optional()),
  /** the second colour: of the pattern, of a cylinder's top */
  color2: nullish(hexOpt),
  pattern: z.preprocess((v) => (typeof v === "string" && v.trim().toLowerCase() !== "none" && (THING_PATTERNS as readonly string[]).includes(v.trim().toLowerCase()) ? v.trim().toLowerCase() : undefined), z.enum(THING_PATTERNS).optional()),
  /** how many stripes, bands, dots across */
  count: optNum(1, 12),
  /** drawn only inside the outline of the part before it (a label on a can, the screen of a phone) */
  clip: z.preprocess((v) => v === true || v === "true" || v === 1, z.boolean()).optional(),
  /** text: the word (Bangla or Latin, a few letters) */
  text: z.preprocess((v) => (typeof v === "number" ? String(v) : typeof v === "string" && v.trim() ? v.trim().slice(0, 14) : undefined), z.string().optional()),
  /** which sub-object the part belongs to (0 = the thing itself): a sub-object flies off as one piece when the thing is hit */
  unit: optNum(0, 12),
  /** it moves on its own (prop/moving.ts): a blade goes round, a lid swings up, a drawer slides out, a wrapping comes off */
  move: z.preprocess(readMove, z.custom<PartMove>().optional()),
});
export const ThingRepeatSchema = z.preprocess((v) => (typeof v === "number" || typeof v === "string" ? { count: v } : v), z.object({
  count: nullish(clampNum(1, 10).default(1)),
  layout: oneOf(REPEAT_LAYOUTS, "row"),
}));
export const ThingSchema = z.object({
  id: z.preprocess((v) => (typeof v === "string" ? v.trim().toLowerCase().replace(/\s+/g, "-").slice(0, 24) : v), z.string().min(1)),
  /** what it is, in a few words ("sad bride ghost in a pale sari") */
  what: nullish(shortText(120).default("")),
  /** the art director's description of it: shape, colours, face, the detail that makes it this one, how it moves */
  look: nullish(shortText(900).optional()),
  /** how tall the 100 x 100 canvas is next to a grown-up (1 = a person's height) */
  height: nullish(clampNum(0.08, 5).default(1)),
  motion: oneOf(THING_MOTIONS, "still"),
  /** 0 = solid, 0.9 = nearly invisible */
  seeThrough: nullish(clampNum(0, 0.9).default(0)),
  /** a soft glow around it (null = none) */
  glow: nullish(hexOrNull.default(null)),
  parts: list(ThingPartSchema, 72).default([]),
  /** the parts draw ONE of it; the engine shows `count` of them, arranged (three cans in a pyramid, a row of bottles) */
  repeat: nullish(ThingRepeatSchema.nullable().optional()),
  /** if it speaks: how its voice sounds */
  voice: nullish(shortText(200).default("")),
  /** a thing that thinks or feels in the story, so it has a face though it never speaks */
  feels: nullish(z.boolean().optional()),
  /**
   * Phase 4 (item 27): the prop library entry this thing was drawn from (src/remotion/prop): the words it was asked
   * for, the seed that chose its look, and optional state words, colour and painted text. A 2D stage redraws such a
   * thing through the prop system (states, sockets, its art style's pen); everything else keeps using `parts`, which
   * are the same prop flattened, so a stage that knows nothing of props still draws it. Absent on every older thing.
   */
  prop: z.preprocess((v) => (v && typeof v === "object" && !Array.isArray(v) && typeof (v as { words?: unknown }).words === "string" && (v as { words: string }).words.trim() ? v : undefined), z.object({
    words: shortText(120),
    seed: z.preprocess((v) => (typeof v === "number" && Number.isFinite(v) ? Math.abs(Math.round(v)) % 4294967296 : 0), z.number()),
    state: z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 80) : undefined), z.string().optional()),
    tint: z.preprocess((v) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim().toLowerCase() : undefined), z.string().optional()),
    text: z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 24) : undefined), z.string().optional()),
  }).optional()),
  /**
   * Phase 6 (item 34): the creature kit entry this living thing is drawn from (src/remotion/creature): the words it
   * was named by ("কালো ছাগল", "a huge elephant"), the seed that chose its colours and proportions, and optionally a
   * tint, a size word and a starting gait. A 2D stage draws such a thing with the creature rigs (gaits, lip-sync,
   * each art style's pen) and the 3D styles build it in 3D where they can; `parts` stay as the flat stand-in for anything
   * that knows only parts. Absent on every older thing, which is drawn exactly as before.
   */
  creature: z.preprocess((v) => (v && typeof v === "object" && !Array.isArray(v) && typeof (v as { words?: unknown }).words === "string" && (v as { words: string }).words.trim() ? v : undefined), z.object({
    words: shortText(120),
    seed: z.preprocess((v) => (typeof v === "number" && Number.isFinite(v) ? Math.abs(Math.round(v)) % 4294967296 : 0), z.number()),
    tint: z.preprocess((v) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim().toLowerCase() : undefined), z.string().optional()),
    size: z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 16) : typeof v === "number" && Number.isFinite(v) ? Math.max(0.3, Math.min(3, v)) : undefined), z.union([z.string(), z.number()]).optional()),
    gait: z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 16) : undefined), z.string().optional()),
  }).optional()),
  /** the body itself, designed with the rest of the cast (src/remotion/recipe): used by the styles that build characters from a recipe */
  recipe: z.preprocess(readRecipe, z.custom<Recipe>().optional()),
  /** a photo, a painting, a drawing, a map, marks on a wall, what a TV shows: what is in it (prop/picture.ts makes its parts) */
  picture: z.preprocess(readPicture, z.custom<import("./prop/picture").PictureSpec>().optional()),
});
export type ThingPart = z.infer<typeof ThingPartSchema>;
export type Thing = z.infer<typeof ThingSchema>;
/** A place the style has no set for, built from layers and things. */
export const PlaceBuildSchema = z.object({
  /** sky (or back wall) colours, top to bottom */
  sky: nullish(z.preprocess((v) => (Array.isArray(v) ? v : [v]), z.array(hexDef("#9cc8e8")).min(1).max(3)).default(["#9cc8e8", "#e8f1f6"])),
  ground: nullish(hexDef("#8fae6a")),
  /** where the ground meets the sky, 0..1 from the top */
  horizon: nullish(clampNum(0.35, 0.9).default(0.62)),
  /** 0 = bright day, 1 = very dark */
  dark: nullish(clampNum(0, 1).default(0)),
  /** things standing in the place: x 0..100 across, depth far / mid / near */
  items: nullish(list(z.object({ thing: shortText(24), x: nullish(clampNum(-10, 110).default(50)), depth: oneOf(["far", "mid", "near"] as const, "mid"), size: nullish(clampNum(0.2, 4).default(1)) }), 12).default([])),
});

export const ShotSchema = z.object({
  size: oneOf(SHOT_SIZES, "medium"),
  move: oneOf(CAMERA_MOVES, "push"),
  /** who or what the shot is on: a character id or a prop id ("" = whoever is speaking) */
  on: nullish(shortText(24).default("")),
  /** where in the scene the shot starts, 0..1 (null = spread evenly) */
  at: frac,
});
export const ActionSchema = z.object({
  who: shortText(24),
  do: voc(ACTION_VOCAB),
  /** target for walk-to / run-to / turn / point: a character or prop id, or left / right / center */
  to: nullish(shortText(24).default("")),
  at: frac,
});
export const PlaceSchema = z.object({
  kind: voc(PLACE_VOCAB),
  time: voc(TIME_VOCAB),
  /** the set's colours: walls, second colour (doors, awnings), accent (signs, details) */
  palette: nullish(z.object({ main: hexOpt, second: hexOpt, accent: hexOpt }).nullable().default(null)),
  /** a few words about what makes this place specific, for the set builder (e.g. "tea stall with a red awning") */
  detail: nullish(shortText(120).default("")),
  /** a place this style has no set for: built from layers and things (wins over \`kind\` when present) */
  build: nullish(PlaceBuildSchema.optional()),
});
export const PartSchema = z.object({ shape: oneOf(SHAPES, "box"), size: vec3, pos: vec3, color: hexDef("#cccccc") });
/** Colour hints for objects a synonym folds into a broader kind ("mango" → fruit, coloured mango-yellow). */
const KIND_COLOR: Record<string, string> = { mango: "#f2b430", "আম": "#f2b430", apple: "#d83a3a", banana: "#f2d040", "কলা": "#f2d040", orange: "#f08a2c", tea: "#c8894a", coffee: "#6a4a2c", bus: "#d8503a", taxi: "#f2c230", cng: "#3fa04a", medicine: "#f4f2ec" };
/** a short, stable number from a prop's JSON (FNV-1a), for a prop that came without an id */
function propHash(raw: unknown): number {
  let h = 0x811c9dc5;
  let text = "";
  try { text = JSON.stringify(raw) ?? ""; } catch { /* a cycle: the kind alone */ }
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h % 1000;
}
export const PropSchema = z.preprocess((raw) => {
  if (!raw || typeof raw !== "object") return raw;
  const o = { ...(raw as Record<string, unknown>) };
  const said = typeof o.kind === "string" ? o.kind.trim().toLowerCase() : "";
  // unknown kind built from parts → custom; known synonym → its kind (keeping the colour it implies)
  if (typeof o.thing === "string" && o.thing.trim()) o.kind = "custom";
  else if (Array.isArray(o.parts) && o.parts.length && !knows(PROP_VOCAB, said)) o.kind = "custom";
  else o.kind = resolve(PROP_VOCAB, said);
  if (o.color == null && KIND_COLOR[said]) o.color = KIND_COLOR[said];
  // no id: one made from the prop itself, so the same answer parses to the same id every time (a scene's list
  // numbers its id-less props first, so two alike in one scene still differ: see propList)
  if (typeof o.id !== "string" || !o.id.trim()) o.id = `${o.kind}${propHash(raw)}`;
  return o;
}, z.object({
  id: shortText(24),
  /** a library prop from PROP_KINDS, or "custom" built from `parts` */
  kind: z.enum(PROP_KINDS),
  color: nullish(hexOrNull.default(null)),
  /** left, right, center, back, front, or "hand:<character id>" */
  at: nullish(shortText(40).default("center")),
  size: nullish(clampNum(0.2, 6).default(1)),
  parts: nullish(list(PartSchema, 16).default([])),
  /** one of the timeline's \`things\`, designed for this story (kind becomes "custom") */
  thing: nullish(shortText(24).optional()),
}));
export const CardSchema = z.object({
  kind: oneOf(CARD_KINDS, "label"),
  text: nullish(shortText(40).default("")),
  icon: nullish(voc(ICON_VOCAB).default("sparkle")),
  who: nullish(shortText(24).default("")),
  at: frac,
});
export type Shot = z.infer<typeof ShotSchema>;
export type Action = z.infer<typeof ActionSchema>;
export type Place = z.infer<typeof PlaceSchema>;
export type Prop = z.infer<typeof PropSchema>;
/** a scene's props: one without an id is given its kind and place in the list ("cup2"), never an id already used */
function propList(v: unknown): unknown {
  if (!Array.isArray(v)) return v;
  const used = new Set(v.flatMap((x) => (x && typeof x === "object" && typeof (x as { id?: unknown }).id === "string" && (x as { id: string }).id.trim() ? [(x as { id: string }).id.trim()] : [])));
  return v.map((x, i) => {
    if (!x || typeof x !== "object" || (typeof (x as { id?: unknown }).id === "string" && (x as { id: string }).id.trim())) return x;
    const kind = String((x as { kind?: unknown }).kind ?? "prop").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 16) || "prop";
    let id = `${kind}${i + 1}`;
    for (let n = 2; used.has(id); n++) id = `${kind}${i + 1}x${n}`;
    used.add(id);
    return { ...(x as object), id };
  });
}
export type Card = z.infer<typeof CardSchema>;

/** A character designed for this script: the engine draws them, the voice is designed from `voice`. */
export const CharacterSchema = z.object({
  id: z.preprocess((v) => (typeof v === "string" ? v.trim().toLowerCase().slice(0, 24) : v), z.string().min(1)),
  name: nullish(shortText(24).default("")),
  gender: oneOf(["male", "female"] as const, "male"),
  age: oneOf(["child", "young", "adult", "old"] as const, "adult"),
  skin: nullish(hexDef("#d9a77e")),
  hair: voc(HAIR_VOCAB),
  hairColor: nullish(hexDef("#1f1612")),
  top: voc(TOP_VOCAB),
  topColor: nullish(hexDef("#3f6fb5")),
  bottom: voc(BOTTOM_VOCAB),
  bottomColor: nullish(hexDef("#3b3f52")),
  /** an open jacket or vest worn over the top (null = none) */
  outer: nullish(hexOrNull.default(null)),
  extras: nullish(list(voc(EXTRA_VOCAB), 4).default([])),
  build: oneOf(["slim", "average", "stout"] as const, "average"),
  /** the character designer's description: who this is to look at, and what sets them apart */
  look: nullish(shortText(700).optional()),
  /** the character as designed for this story (stage/design.ts → Look): when present, every art style draws this instead of the menu above */
  look2: z.preprocess(cleanLook, LookSchema.optional()),
  /**
   * The composed body (src/remotion/character/body): age, build, height, skin and every clothing slot, plus face-kit
   * marks. When present, the 2D styles draw the person from it (skirt legs, gaits, swinging hair); absent, as before.
   * Read leniently: anything that is not an object is dropped, every slot falls back to its default.
   */
  figure: z.preprocess((v) => { const f = readFigure(v); if (!f) return undefined; const marks = (v as { marks?: unknown }).marks; return Array.isArray(marks) ? { ...f, marks: marks.slice(0, 8) } : f; }, z.record(z.string(), z.unknown()).optional()),
  /** the body itself, designed for this story (src/remotion/recipe): when present, the styles that build characters from a recipe use it */
  recipe: z.preprocess(readRecipe, z.custom<Recipe>().optional()),
  /** how they sound, for designing their voice ("warm young woman, quick and playful") */
  voice: nullish(shortText(200).default("")),
});
export type Character = z.infer<typeof CharacterSchema>;

// ───────────── explainer visuals: the data and facts grammar every style draws ─────────────
/**
 * What an explainer scene shows instead of (or beside) people: a number counting up, bars, a line drawing on, a
 * donut with one focus slice, a pictogram, a timeline, a versus split, a process, a ranked card, kinetic text, a
 * scale comparison or a labelled map. Each art style draws the same visual in its own medium. Numbers come from
 * the analysis' facts, with a source line; an unsure number is marked approximate.
 */
export const VISUAL_KINDS = ["number", "bars", "line", "donut", "progress", "pictogram", "timeline", "versus", "process", "rank", "text", "scale", "map"] as const;
const label = (n: number) => nullish(shortText(n).default(""));
const VItem = z.object({ label: shortText(40), value: nullish(clampNum(-1e12, 1e12).default(0)), icon: nullish(shortText(24).default("")), note: label(60) });
export const VisualSchema = z.object({
  kind: oneOf(VISUAL_KINDS, "number"),
  /** one-line takeaway shown with the visual (max 8 words) */
  title: label(80),
  /** number / progress / rank / scale: the main value */
  value: nullish(clampNum(-1e12, 1e12).optional()),
  /** progress: out of; scale: the second value */
  max: nullish(clampNum(-1e12, 1e12).optional()),
  prefix: label(8),
  unit: label(16),
  decimals: nullish(clampNum(0, 3).default(0)),
  /** bars, donut (first item is the focus), pictogram (value of N in label total), timeline (label = year or date, note = event), process (steps in order), rank (rank in value), map (label = place, note = what happens there) */
  items: nullish(list(VItem, 8).default([])),
  /** line: the series, oldest first */
  points: nullish(list(z.object({ x: shortText(12), y: clampNum(-1e12, 1e12) }), 24).default([])),
  /** versus: the two sides, and rounds in items with value (left) and note as the right value */
  left: label(30),
  right: label(30),
  rounds: nullish(list(z.object({ label: shortText(40), left: clampNum(-1e12, 1e12), right: clampNum(-1e12, 1e12), unit: label(12) }), 5).default([])),
  /** an icon word for pictogram / number / scale (person, house, taka, car, tree, phone, book, heart, star, flag...) */
  icon: label(24),
  /** where the number comes from ("BBS 2023", "World Bank") and whether it is approximate */
  source: label(60),
  approx: nullish(z.boolean().default(false)),
});
export type Visual = z.infer<typeof VisualSchema>;

// ───────────── a close-up of a screen: a phone, a laptop, a TV, a watch, a sign ─────────────
/**
 * What a screen shows when the story cuts to it ("the Wi-Fi drops to one bar", "the bar hits 99%", "Upload
 * complete", a message arriving). Drawn full frame over the stage, in the art style's own lines, between `from`
 * and `to` of the scene. Every time inside is 0..1 of that window.
 */
export const SCREEN_DEVICES = ["phone", "laptop", "monitor", "tv", "watch", "sign"] as const;
export const SCREEN_ITEMS = ["wifi", "signal", "battery", "progress", "text", "title", "icon", "notification", "clock", "button", "message"] as const;
export const ScreenItemSchema = z.object({
  kind: oneOf(SCREEN_ITEMS, "text"),
  /** the words shown (a title, a button, a notification, a message) */
  label: label(80),
  /** wifi / signal: bars as a share of full (0 none, 34 one bar of three, 100 full); battery and progress: percent */
  value: nullish(clampNum(0, 100).default(100)),
  /** the value it moves to, reached at `change` (null = it stays) */
  to: nullish(clampNum(0, 100).nullable().default(null)),
  /** when it appears, and when it has reached `to` */
  at: nullish(clampNum(0, 1).default(0)),
  change: nullish(clampNum(0, 1).default(0.8)),
  color: hexOrNull.default(null),
  /** it flickers on and off (a dying signal, a warning) */
  flicker: nullish(z.boolean().default(false)),
  /** it shakes (a warning, a wobbling bar) */
  shake: nullish(z.boolean().default(false)),
  /** an icon word for icon / notification (check, cross, warning, heart, bell, upload, download, lock, play, camera, mail, star, fire) */
  icon: label(24),
});
export type ScreenItem = z.infer<typeof ScreenItemSchema>;
export const ScreenSchema = z.object({
  device: oneOf(SCREEN_DEVICES, "phone"),
  /** the part of the scene the close-up fills, 0..1 */
  from: nullish(clampNum(0, 1).default(0)),
  to: nullish(clampNum(0, 1).default(1)),
  /** a hand holds it (a phone, a watch) */
  held: nullish(z.boolean().default(true)),
  /** the screen's own colour, and the light around it (a dark room lit only by the screen) */
  bg: hexDef("#101828"),
  dark: nullish(z.boolean().default(false)),
  /** the whole screen flashes to a colour at a time (green = done, red = error) */
  flash: nullish(z.object({ at: clampNum(0, 1).default(0.5), color: hexDef("#22c55e") }).nullable().default(null)),
  /** when the glass cracks (null = it does not) */
  crack: nullish(clampNum(0, 1).nullable().default(null)),
  /** how much the device trembles (a nervous hand) */
  shake: nullish(clampNum(0, 1).default(0)),
  items: nullish(list(ScreenItemSchema, 6).default([])),
});
export type Screen = z.infer<typeof ScreenSchema>;

// ───────────── the script: a timed shot list, the way a reel is written ─────────────
/**
 * The script the user reads and the reel is made from: sections with a time range and a name ("0:00 – 0:08 | The
 * Hook"), and in each, in order, what is SEEN (visual), what somebody DOES (action), who SAYS what and how (line),
 * what is HEARD (sfx) and words SHOWN on screen (text). Production notes close it. The engine's scenes are worked
 * out from it in code (src/lib/director/scriptdoc.ts).
 */
export const DOC_ITEM_KINDS = ["visual", "action", "line", "sfx", "text", "react"] as const;
/** what an `action` item has somebody do ("other": the words say it, no staged action fits) */
export const DOC_DOS = ["enter", "exit", "walk", "run", "sit", "stand", "jump", "fall", "give", "throw", "drop", "hit", "kick", "pick-up", "hold", "point", "wave", "look", "hide", "knock", "eat", "drink", "type", "call", "dance", "hug", "other"] as const;
export type DocDo = (typeof DOC_DOS)[number];
/** how a `react` item has somebody take it */
export const DOC_REACTS = ["laugh", "shock", "cheer", "facepalm", "jeer", "clap", "worry", "cry", "angry"] as const;
export type DocReact = (typeof DOC_REACTS)[number];
/** a listed word as anybody may write it ("Pick up", "pick_up"); undefined when it is not on the list */
const listed = <T extends string>(all: readonly T[], v: unknown): T | undefined => {
  const s = typeof v === "string" ? v.trim().toLowerCase().replace(/[\s_]+/g, "-") : "";
  return (all as readonly string[]).includes(s) ? (s as T) : undefined;
};
/** the `do` of an action: a word not on the list is "other", so the action itself is never lost */
const readDo = (v: unknown): DocDo | undefined => listed(DOC_DOS, v) ?? (typeof v === "string" && v.trim() ? "other" : undefined);
/** optional short words: absent, empty or unreadable is simply left out, so a script written before the field stays as it was */
const optText = (max: number) => z.preprocess((v) => { const s = typeof v === "number" ? String(v) : typeof v === "string" ? v.trim().slice(0, max) : ""; return s || undefined; }, z.string().optional());
/** an optional list of short words ("a, b" is read too); empty is left out */
const optTexts = (max: number, len: number) => z.preprocess((v) => {
  const a = (Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : []).flatMap((x) => (typeof x === "string" && x.trim() ? [x.trim().slice(0, len)] : [])).slice(0, max);
  return a.length ? a : undefined;
}, z.array(z.string()).optional());
const docItem = z.object({
  kind: oneOf(DOC_ITEM_KINDS, "visual"),
  /** line: the cast id who speaks, or "narrator"; action, react: the cast id who does it */
  who: nullish(shortText(30).default("")),
  /** line: how it is said ("whispering", "shouting over the rain") */
  how: nullish(shortText(60).default("")),
  text: shortText(500),
  /** sfx: the name of a designed sound */
  sound: nullish(shortText(60).default("")),
  /** action: one of DOC_DOS; react: one of DOC_REACTS. The script's own word for what happens: staged as given, never guessed from `text` */
  do: z.preprocess((v) => listed([...DOC_DOS, ...DOC_REACTS], v) ?? readDo(v), z.enum([...DOC_DOS, ...DOC_REACTS]).optional()),
  /** action: what is given, thrown, held, eaten… (a designed thing's id or its plain name) */
  thing: optText(40),
  /** action: towards whom or what (a cast id, a thing, a place in the set) */
  to: optText(40),
  /** visual: the cast ids who are in the picture */
  present: optTexts(8, 30),
  /** line: how the speaker feels (a mood word) */
  mood: optText(24),
  /** a shadow, a reflection or the light as part of the story: "shadow rina wave", "mirror nobody", "lights out" (lib/studio/lightwords.ts) */
  effect: optText(60),
});
/** a react's `do` is a reaction and an action's is an action; a word of the other kind sets the item right */
export const DocItemSchema = z.preprocess((raw) => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;
  const o = raw as Record<string, unknown>, kind = typeof o.kind === "string" ? o.kind.trim().toLowerCase() : "";
  if (o.do == null || (kind !== "action" && kind !== "react")) return o;
  const re = listed(DOC_REACTS, o.do), act = listed(DOC_DOS, o.do);
  if (kind === "action" && re) return { ...o, kind: "react" };
  if (kind === "react" && !re) return act && act !== "other" ? { ...o, kind: "action" } : { ...o, do: undefined };
  return o;
}, docItem);
export type DocItem = z.infer<typeof DocItemSchema>;
/** a named thing or place of the script: { id, name, look }; a bare word is read as its name */
export const DocRefSchema = z.object({ id: z.string(), name: shortText(60), look: optText(240) });
const docRefs = (max: number) => z.preprocess((v) => {
  const used = new Set<string>();
  const a = (Array.isArray(v) ? v : []).flatMap((x) => {
    const o = (typeof x === "string" ? { name: x } : x && typeof x === "object" ? x : {}) as Record<string, unknown>;
    const word = (k: string) => (typeof o[k] === "string" ? (o[k] as string).trim() : "");
    const name = word("name") || word("what") || word("id");
    const id = (word("id") || name).toLowerCase().replace(/\s+/g, "-").slice(0, 24);
    if (!name || used.has(id)) return [];
    used.add(id);
    return [{ id, name, look: word("look") || word("detail") }];
  }).slice(0, max);
  return a.length ? a : undefined;
}, z.array(DocRefSchema).optional());
export const DocSectionSchema = z.object({
  start: clampNum(0, 600).default(0),
  end: clampNum(0, 600).default(5),
  name: shortText(60).default(""),
  /** where it happens: the id of one of the script's `places`, or a few plain words */
  place: optText(60),
  items: list(DocItemSchema, 16).default([]),
});
export type DocSection = z.infer<typeof DocSectionSchema>;
/** where and when the story plays (src/lib/world/types.ts); no country that can be read = no world */
const oneOr = <const T extends readonly string[]>(words: T, def: T[number]) => z.enum(words).catch(def as never);
export const StoryWorldSchema = z.object({
  country: z.string().regex(/^[a-z]{2}$/),
  region: optText(60),
  setting: oneOr(["city", "suburb", "town", "village", "coast", "wild", "none"], "none"),
  year: z.number().min(-9999).max(9999).catch(2026),
  means: oneOr(["poor", "modest", "middle", "rich"], "modest"),
  season: z.enum(["spring", "summer", "autumn", "winter", "dry", "wet"]).optional().catch(undefined),
  signLang: oneOr(["bn", "en", "none"], "none"),
  kind: oneOr(["real", "imaginary"], "real"),
  from: oneOr(["script", "user", "words", "default"], "default"),
});
export const ScriptDocSchema = z.object({
  title: shortText(100).default(""),
  /** "60-second vertical reel (9:16)" */
  format: nullish(shortText(80).default("")),
  sections: list(DocSectionSchema, 10).default([]),
  notes: nullish(list(z.object({ label: shortText(30), text: shortText(300) }), 5).default([])),
  /** the music it is played to, in a few words ("slow flute, then a dhol at the chase") */
  music: optText(160),
  /** story kinds, most important first ("comedy", "folk tale") */
  genres: optTexts(4, 30),
  /** how it is told: a story mode id (src/lib/director/craft.ts) */
  mode: optText(40),
  /** the things that matter in it, and its places: an id the items use, and what it is */
  props: docRefs(12),
  places: docRefs(6),
  /** the country, place and year it plays in; missing = the language's default (lib/world worldOf) */
  world: StoryWorldSchema.optional().catch(undefined),
});
export type ScriptDoc = z.infer<typeof ScriptDocSchema>;

// ───────────── sound: effects the AI designs as a recipe, synthesised on the server ─────────────
export const SOUND_SOURCES = ["noise", "sine", "square", "saw", "triangle"] as const;
export const SOUND_FILTERS = ["none", "lowpass", "highpass", "bandpass"] as const;
/** One layer of a sound: a source shaped by a pitch sweep, a filter and a volume envelope. */
export const SoundLayerSchema = z.object({
  source: oneOf(SOUND_SOURCES, "noise"),
  /** pitch at the start and the end in Hz (ignored for noise) */
  from: nullish(clampNum(20, 8000).default(220)),
  to: nullish(clampNum(20, 8000).default(220)),
  filter: oneOf(SOUND_FILTERS, "none"),
  /** filter cutoff in Hz */
  cutoff: nullish(clampNum(40, 12000).default(1200)),
  /** seconds to reach full volume, and seconds to fade out */
  attack: nullish(clampNum(0, 3).default(0.01)),
  decay: nullish(clampNum(0.02, 6).default(0.4)),
  /** wobble: volume (tremolo) or pitch (vibrato) per second, and how deep */
  wobble: nullish(clampNum(0, 30).default(0)),
  depth: nullish(clampNum(0, 1).default(0)),
  /** repeat this layer N times (footsteps, knocks) every `gap` seconds */
  repeat: nullish(clampNum(1, 12).default(1)),
  gap: nullish(clampNum(0.05, 2).default(0.3)),
  volume: nullish(clampNum(0, 1).default(0.7)),
  /** start, seconds after the cue */
  delay: nullish(clampNum(0, 4).default(0)),
});
export const SoundCueSchema = z.object({
  /** what it is ("thunder far away", "door creak") */
  name: shortText(60),
  /** when, 0..1 through the scene */
  at: nullish(clampNum(0, 1).default(0.2)),
  volume: nullish(clampNum(0, 1).default(0.6)),
  layers: list(SoundLayerSchema, 4).default([]),
  /** filled by the server once synthesised */
  url: nullish(z.string().url().nullable().default(null)),
});
export type SoundLayer = z.infer<typeof SoundLayerSchema>;
export type SoundCue = z.infer<typeof SoundCueSchema>;

// ───────────── the production brief: what the analysis understood, hidden from the user ─────────────
export const ProductionSchema = z.object({
  /** what the user asked for, in one sentence */
  understood: nullish(shortText(300).default("")),
  /** what the user wrote: an idea, an outline, or a finished script */
  input: oneOf(["idea", "outline", "script"] as const, "idea"),
  /** a finished script that works as it is: keep its words */
  keepWords: nullish(z.boolean().default(false)),
  genre: nullish(list(shortText(30), 4).default([])),
  tone: nullish(shortText(120).default("")),
  audience: nullish(shortText(120).default("")),
  logline: nullish(shortText(300).default("")),
  /** what kind of video this is: a story with people, or an explainer format */
  format: oneOf(["story", "explainer", "data", "ranking", "comparison", "timeline", "map", "process", "fact", "myth"] as const, "story"),
  /** who appears: a cast, one guide character, or nobody (a single narrator throughout) */
  people: oneOf(["cast", "guide", "none"] as const, "cast"),
  /** every number the video may show, with where it comes from; nothing else is shown as a figure */
  facts: nullish(list(z.object({ claim: shortText(160), value: nullish(clampNum(-1e12, 1e12).optional()), unit: nullish(shortText(16).default("")), year: nullish(shortText(12).default("")), source: nullish(shortText(80).default("")), sure: nullish(z.boolean().default(true)) }), 16).default([])),
  /** three different opening hooks the analysis considered, and the one it chose (scene 1 is built on it) */
  hooks: nullish(list(shortText(200), 4).default([])),
  hook: nullish(shortText(200).default("")),
  /** the story beats in order: hook, build, turn, ending */
  beats: nullish(list(shortText(240), 10).default([])),
  ending: nullish(shortText(240).default("")),
  /** who is who, beyond their look: role, personality, how they talk */
  cast: nullish(list(z.object({ id: shortText(24), role: nullish(shortText(80).default("")), personality: nullish(shortText(160).default("")), delivery: nullish(shortText(160).default("")) }), 8).default([])),
  places: nullish(list(z.object({ name: shortText(60), look: nullish(shortText(200).default("")) }), 6).default([])),
  look: nullish(shortText(240).default("")),
  /** the narrator's voice (empty when characters speak every line) */
  narrator: nullish(z.object({ gender: oneOf(["male", "female"] as const, "female"), voice: nullish(shortText(200).default("")) }).nullable().default(null)),
  music: nullish(shortText(160).default("")),
  pacing: nullish(shortText(160).default("")),
});
export type Production = z.infer<typeof ProductionSchema>;

// ───────────── what the script says people do, as data ─────────────
/**
 * One action or reaction of a scene, taken straight from the script. The Supervisor and the director stage these as
 * given and only fill the gaps: what somebody does is never guessed from words when it was written down.
 */
export const SceneActSchema = z.object({
  who: z.string(),
  do: z.enum(DOC_DOS),
  /** what it is done with (a thing's id or plain name) */
  thing: optText(40),
  /** towards whom or what */
  to: optText(40),
  /** the script's own sentence for it */
  text: nullish(shortText(500).default("")),
});
export type SceneAct = z.infer<typeof SceneActSchema>;
export const SceneReactSchema = z.object({ who: z.string(), do: z.enum(DOC_REACTS), text: nullish(shortText(500).default("")) });
export type SceneReact = z.infer<typeof SceneReactSchema>;
/** a list whose unreadable entries are dropped; an empty one is left out */
const actList = <T extends z.ZodTypeAny>(item: T, max: number, fix: (o: Record<string, unknown>) => unknown) => z.preprocess((v) => {
  const a = (Array.isArray(v) ? v : []).flatMap((x) => {
    if (!x || typeof x !== "object") return [];
    const o = x as Record<string, unknown>, who = typeof o.who === "string" ? o.who.trim().toLowerCase().slice(0, 24) : "", did = fix(o);
    return who && did ? [{ ...o, who, do: did }] : [];
  }).slice(0, max);
  return a.length ? a : undefined;
}, z.array(item).optional());

let idCounter = 0;
const makeId = () =>
  `s_${Date.now().toString(36)}_${(idCounter++).toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

const firstWords = (t: unknown, n: number) => (typeof t === "string" ? t.replace(/[।.!?].*$/s, "").split(/\s+/).filter(Boolean).slice(0, n).join(" ") : "");
/** A scene without a headline takes the first words of its line (a missing field never sinks the script). */
const sceneFill = (raw: unknown) => {
  if (!raw || typeof raw !== "object") return raw;
  const o = raw as Record<string, unknown>;
  const head = typeof o.headline === "string" && o.headline.trim() ? o.headline : firstWords(o.voiceover, 6) || "…";
  return { ...o, headline: head };
};
export const SceneSchema = z.preprocess(sceneFill, z.object({
  id: nullish(z.string().min(1).default(makeId)),
  headline: shortText(120).pipe(z.string().min(1)),
  subtext: nullish(shortText(200).default("")),
  voiceover: nullish(shortText(600).default("")),
  durationSec: nullish(clampNum(2, 15).default(5)),
  kpi: nullish(KpiSchema.nullable().default(null)),
  data: nullish(list(DataPointSchema, 8).default([])),
  locations: nullish(list(LocationSchema, 6).default([])),
  year: nullish(shortText(16).default("")),
  compare: nullish(CompareSchema.nullable().default(null)),
  emphasis: nullish(list(shortText(30), 6).default([])),
  // Stories with a cast
  setting: nullish(oneOf(SETTINGS, "village").default("village")),
  cast: nullish(list(ActorSchema, 3).default([])),
  speaker: nullish(z.preprocess((v) => (typeof v === "string" ? v.trim().toLowerCase().slice(0, 24) : v), z.string().max(24)).default("")),
  // Sketchbook: which doodle draws itself in this scene
  doodle: nullish(oneOf(DOODLES, "bulb").default("bulb")),
  // Chat Story: the messages revealed in this scene
  chat: nullish(
    z
      .object({
        contact: nullish(shortText(24).default("")),
        messages: list(z.object({ from: z.preprocess((v) => (v === "me" ? "me" : "them"), z.enum(["me", "them"])), text: shortText(140) }), 8).default([]),
      })
      .nullable()
      .default(null),
  ),
  // Top 5: the rank shown for this scene (defaults to a countdown from the number of scenes)
  rank: nullish(z.preprocess((v) => (v == null ? null : Math.round(Math.min(99, Math.max(1, Number(v)))) || null), z.number().int().nullable()).default(null)),
  // Direction (all optional: the director fills in what is missing)
  place: nullish(PlaceSchema.nullable().default(null)),
  shots: nullish(list(ShotSchema, 8).default([])),
  actions: nullish(list(ActionSchema, 10).default([])),
  props: nullish(z.preprocess(propList, list(PropSchema, 8)).default([])),
  cards: nullish(list(CardSchema, 4).default([])),
  /** how the line is spoken: emotion, speed, where to pause ("whispering, scared, a long pause before the last word") */
  delivery: nullish(shortText(200).optional()),
  /** an explainer visual for this scene (data, a timeline, a comparison, a process…), drawn in the style's medium */
  visual: nullish(VisualSchema.nullable().optional()),
  /** true when the narrator says this line, false when the speaker says it themself (null = the style decides) */
  narrated: nullish(z.boolean().optional()),
  /** sound effects in this scene */
  sounds: nullish(list(SoundCueSchema, 3).optional()),
  /** a close-up of a screen the story cuts to in this scene */
  screen: nullish(ScreenSchema.nullable().optional()),
  /** what the script has people do here, in order, and how they take it (see SceneActSchema) */
  acts: actList(SceneActSchema, 12, (o) => readDo(o.do)),
  reacts: actList(SceneReactSchema, 8, (o) => listed(DOC_REACTS, o.do)),
  /** what shadows, glasses and lamps do here, as the script wrote it (see DocItem.effect) */
  effects: optTexts(4, 60),
  /** everybody who can be seen here, when the script says (absent: it does not). A speaker who is not in it is only heard */
  present: optTexts(8, 30),
  /** the user's own description of what is seen in this scene (a storyboard's "Visual:"), word for word: the
   * studio stages it as written */
  shot: nullish(shortText(600).optional()),
  /** words shown on screen in this shot as a title card (the script's "Text on Screen") */
  onscreen: nullish(shortText(80).optional()),
  /** the weather the script names here (null = none named: the place's weather carries on; "clear" = it has cleared) */
  weather: nullish(z.preprocess((v) => ((WEATHERS as readonly unknown[]).includes(v) || v === "clear" ? v : null), z.enum([...WEATHERS, "clear"]).nullable()).optional()),
  // Two Paths: lane labels and the day counter (read from the first scene)
  duel: nullish(
    z
      .object({
        top: nullish(shortText(24).default("")),
        bottom: nullish(shortText(24).default("")),
        counter: nullish(shortText(24).default("")),
        unit: nullish(shortText(12).default("")),
        days: nullish(z.preprocess((v) => Math.round(Math.min(1000, Math.max(7, Number(v)))) || undefined, z.number().int()).default(100)),
      })
      .nullable()
      .default(null),
  ),
  /** the scene's animation, written by the scene coder (TSX source) and its checked, compiled form; server-owned */
  codeSrc: nullish(z.string().max(30000).optional()),
  code: nullish(z.string().max(80000).optional()),
  // Filled by /api/tts — never by the LLM.
  audioUrl: nullish(z.string().url().nullable().default(null)),
  audioDurationSec: nullish(z.number().positive().nullable().default(null)),
  /** with its voice, the scene lasts this long and no longer (toon: a cut comes a breath after the last word) */
  exactSec: z.number().min(0.3).max(120).optional(),
  words: nullish(z.array(WordTimingSchema).nullable().default(null)),
}));
export type Scene = z.infer<typeof SceneSchema>;

export const ThemeSchema = z.object({
  primary: hexDef("#22d3ee"),
  secondary: hexDef("#a855f7"),
  accent: hexDef("#facc15"),
  background: hexDef("#05060f"),
});
export type Theme = z.infer<typeof ThemeSchema>;

export const VoiceSchema = z.object({
  provider: z.enum(TTS_PROVIDERS).default("edge"),
  voiceId: z.string().min(1).default("bn-BD-NabanitaNeural"),
});

export const SceneTimelineSchema = z.preprocess((raw) => {
  if (!raw || typeof raw !== "object") return raw;
  const o = raw as Record<string, unknown>;
  if (typeof o.title === "string" && o.title.trim()) return o;
  const first = Array.isArray(o.scenes) ? (o.scenes[0] as Record<string, unknown> | undefined) : undefined;
  return { ...o, title: (first && (firstWords(first.headline, 8) || firstWords(first.voiceover, 8))) || "Untitled" };
}, z.object({
  version: z.literal(1).default(1),
  title: shortText(100).pipe(z.string().min(1)),
  language: z.enum(LANGUAGES).default("bn"),
  template: TemplateField,
  aspectRatio: z.enum(ASPECT_RATIOS).default("9:16"),
  fps: z.literal(30).default(30),
  theme: nullish(ThemeSchema.prefault({ primary: undefined, secondary: undefined, accent: undefined, background: undefined })),
  voice: nullish(VoiceSchema.prefault({})),
  /** Subtle sound design (scene whooshes, impacts). */
  sfx: nullish(z.boolean().default(true)),
  /** Who wrote this draft: an AI model, the offline writer (no key), or the offline writer after the AI failed. */
  writer: z.enum(["ai", "offline", "fallback"]).optional().catch(undefined),
  /** the characters this script needs, designed for it */
  characters: nullish(list(CharacterSchema, 6).default([])),
  /** the stage engine's direction: set, blocking, camera (src/remotion/stage/types.ts) */
  staging: z.any().optional(),
  /** the engine that staged it, written with `staging` and cleared with it. Only lib/made.ts reads it, to know a project whose
   *  staging this engine cannot play */
  gen: z.literal(2).optional().catch(undefined),
  /** actions of the script the stage could not play as written: a close-up stood in for each (src/lib/studio/acts.ts) */
  gaps: z.array(z.object({ scene: z.number(), who: z.string(), do: z.string(), why: z.string() })).optional(),
  /** the story record (src/lib/story/types.ts Rec): what happens, sentence by sentence; the staging is made from it */
  story: z.any().optional(),
  /** creatures, objects and set pieces designed for this story (the open drawing grammar) */
  things: nullish(list(ThingSchema, 16).optional()),
  /** set pieces designed for this script as small models of simple solids (src/remotion/stage/design.ts) */
  builds: z.array(BuildSchema).optional(),
  /** the analysis behind the script: never shown to the user, read by the writer, the stage and the voices */
  production: nullish(ProductionSchema.optional()),
  /** the script as it is written and read: a timed shot list (the scenes are worked out from it) */
  script: nullish(ScriptDocSchema.nullable().optional()),
  /** the user's own direction for the whole video, word for word (a storyboard's "Animation tips", "Notes") */
  direction: nullish(shortText(600).optional()),
  /** made from a pasted text by the reader (src/lib/script): what of the text is not in the film, and why */
  left: nullish(list(z.object({ text: shortText(400), why: shortText(20), /** the scene it stood before */ at: z.number().optional().catch(undefined),
    /** what it was as a scene (src/lib/script/edit.ts), so that it can be put back as it was */
    beat: z.object({ who: z.string(), say: z.string(), see: z.string(), screen: z.string(), aside: z.string() }).optional().catch(undefined) }), 60).optional()),
  /** the studio's production brief the reel was staged from (src/lib/studio/brief.ts): places, pieces, who is seen, the look */
  brief: z.any().optional(),
  /** the reel's planned and rendered sound (src/lib/sound: beds, music, contact sounds), made with the voices; read by SoundLayer */
  soundMix: z.any().optional(),
  /** the plan of a reel in the toon style, written by its own director (src/lib/toon) and drawn by its own pen (toon/engine.ts), instead of a staging */
  toon: z.any().optional(),
  /* (a film of 70 seconds with short lines and silent doings between them) */ scenes: list(SceneSchema, 40).refine((a) => a.length >= 1, "At least one scene"),
}));
export type SceneTimeline = z.infer<typeof SceneTimelineSchema>;

export type VideoProps = {
  timeline: SceneTimeline;
  watermark: boolean;
  appName: string;
  /** Hard cap (free trial = 15s). null = full length. */
  maxDurationSec: number | null;
};

export const TEMPLATE_INFO: Record<TemplateId, { name: string; nameBn: string; description: string; bestFor: string }> = mapLooks((l) => l.info);


/**
 * Which art styles show each kind of video best (the analysis decides the format; the script page suggests a
 * better-suited style when the chosen one is not among these). Every style can still make any format.
 * Only styles on offer are suggested; each says what it suits in its own file (looks/<id>.ts `suits`).
 */
const FORMAT_IDS: FormatId[] = ["story", "explainer", "process", "data", "fact", "ranking", "comparison", "timeline", "map", "myth"];
export const FORMAT_STYLES: Record<string, readonly TemplateId[]> = Object.fromEntries(FORMAT_IDS.map((f) =>
  [f, LAUNCH_TEMPLATES.filter((id) => LOOKS[id].suits[f]).sort((a, b) => LOOKS[a].suits[f]! - LOOKS[b].suits[f]!)]));
