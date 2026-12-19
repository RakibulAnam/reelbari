/**
 * The composed body (MASTER §6 item 22, 03 §1 and §4.1): a person is a set of SLOTS, each filled from a short list
 * of parameterised parts, so two people in one reel are built, not picked from a few fixed puppets.
 *
 *   head  hair · facial hair · headwear          torso  upper garment (shirt, panjabi, kameez, burqa …)
 *   legs  lower garment (pants, lungi, saree …)   feet   barefoot, sandal, shoes, boots
 *   drape orna, saree anchal, gamchha, scarf      acc    glasses, bangles, school bag, cane …
 *   held  whatever the stage puts in the hand (the rig's own `held`)
 *
 * plus the frame those parts hang on: AGE, BUILD, HEIGHT and SKIN, and how the person WALKS.
 *
 * Every art style draws the same figure through its own pen (lookdraw.ts MarkPen), so a lungi is a chequered tube
 * in Flat, a highlighter swipe in Doodle and an outline in Stick, and still reads as a lungi.
 *
 * `readFigure` is the one door in: it takes anything (a script's JSON, a half-filled object, garbage) and returns a
 * complete figure or null. It never throws; an unknown value falls back to the slot's plain default.
 */

export const AGES = ["child", "teen", "adult", "old"] as const;
export const BUILDS = ["thin", "average", "heavy"] as const;
export const HEIGHTS = ["short", "medium", "tall"] as const;
/** how a person walks (gait.ts). `auto` lets age, build, mood and a cane decide */
export const GAITS = ["auto", "walk", "stride", "shuffle", "limp", "run", "tiptoe", "cane", "bounce", "sway", "march"] as const;
export const HAIRS = ["short", "crew", "spiky", "sidepart", "curly", "wavy", "bald", "receding", "thin", "bowl", "bob", "long", "bun", "braid", "ponytail", "plaits"] as const;
export const FACIAL = ["none", "stubble", "moustache", "beard", "longBeard"] as const;
/** no headwear carries a real insignia: a beret is a plain beret */
export const HEADWEAR = ["none", "hijab", "anchal", "topi", "gamchha", "cap", "beret"] as const;
export const UPPERS = ["shirt", "tshirt", "panjabi", "kameez", "blouse", "vest", "uniform", "hoodie", "burqa"] as const;
export const LOWERS = ["pants", "jeans", "pajama", "salwar", "shorts", "lungi", "saree", "skirt", "none"] as const;
export const DRAPES = ["none", "orna", "anchal", "gamchha", "scarf"] as const;
export const FEET = ["barefoot", "sandal", "shoes", "boots"] as const;
export const ACCS = ["glasses", "watch", "bangles", "schoolbag", "lanyard", "belt", "crossbelt", "tabs", "cane"] as const;
export const PATTERNS = ["plain", "stripes", "checks", "dots", "border", "floral"] as const;

export type Age = (typeof AGES)[number];
export type Build = (typeof BUILDS)[number];
export type Height = (typeof HEIGHTS)[number];
export type Gait = (typeof GAITS)[number];
export type HairKind = (typeof HAIRS)[number];
export type Facial = (typeof FACIAL)[number];
export type HeadWear = (typeof HEADWEAR)[number];
export type UpperKind = (typeof UPPERS)[number];
export type LowerKind = (typeof LOWERS)[number];
export type DrapeKind = (typeof DRAPES)[number];
export type FootKind = (typeof FEET)[number];
export type Acc = (typeof ACCS)[number];
export type Pattern = (typeof PATTERNS)[number];

/** cloth: a colour, a second colour for its pattern or border, and the pattern */
export type Cloth = { color: string; color2?: string; pattern: Pattern };
export type Upper = Cloth & {
  kind: UpperKind;
  /** how far down it reaches: a tucked shirt stops at the waist, a panjabi at the knee, a burqa at the ankle */
  length: "waist" | "hip" | "knee" | "ankle";
  sleeves: "none" | "short" | "elbow" | "long";
};
export type Lower = Cloth & {
  kind: LowerKind;
  /** a lungi tied up for work (kaachha) stops at the knee */
  tucked?: boolean;
};

export type Figure = {
  v: 1;
  age: Age;
  build: Build;
  height: Height;
  /** a skin tone (skin.ts ramp, or any natural hex a designer gave) */
  skin: string;
  hair: HairKind;
  hairColor: string;
  facial: Facial;
  head: HeadWear;
  headColor: string;
  upper: Upper;
  lower: Lower;
  drape: DrapeKind;
  drapeColor: string;
  feet: FootKind;
  footColor: string;
  acc: Acc[];
  gait: Gait;
  /** a costume tail (a cat in the school play): its colour, or null for none */
  tail: string | null;
  /** small per-person differences in proportion (a little longer in the leg, a little rounder in the face) */
  jitter: number;
};

// ───────────── reading anything into a figure ─────────────
const HEX = /^#[0-9a-f]{6}$/i;
const hex = (v: unknown, d: string) => (typeof v === "string" && HEX.test(v.trim()) ? v.trim().toLowerCase() : typeof v === "string" && /^#[0-9a-f]{3}$/i.test(v.trim()) ? `#${[...v.trim().slice(1)].map((c) => c + c).join("")}`.toLowerCase() : d);
const pick = <T extends string>(list: readonly T[], v: unknown, d: T): T => (typeof v === "string" && (list as readonly string[]).includes(v.trim()) ? (v.trim() as T) : d);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** the length and sleeves a kind of top has when nobody said */
export const UPPER_DEFAULTS: Record<UpperKind, Pick<Upper, "length" | "sleeves">> = {
  shirt: { length: "hip", sleeves: "long" }, tshirt: { length: "hip", sleeves: "short" }, panjabi: { length: "knee", sleeves: "long" },
  kameez: { length: "knee", sleeves: "elbow" }, blouse: { length: "waist", sleeves: "short" }, vest: { length: "hip", sleeves: "none" },
  uniform: { length: "waist", sleeves: "short" }, hoodie: { length: "hip", sleeves: "long" }, burqa: { length: "ankle", sleeves: "long" },
};

export const BASE_FIGURE: Figure = {
  v: 1, age: "adult", build: "average", height: "medium", skin: "#c68a5e", hair: "short", hairColor: "#1f1612", facial: "none",
  head: "none", headColor: "#ffffff", upper: { kind: "shirt", color: "#3f6fb5", pattern: "plain", ...UPPER_DEFAULTS.shirt },
  lower: { kind: "pants", color: "#3b3f52", pattern: "plain" }, drape: "none", drapeColor: "#c8402f", feet: "sandal", footColor: "#5a3a26",
  acc: [], gait: "auto", tail: null, jitter: 0,
};

/**
 * A figure from anything. Missing slots take the base figure's; a value outside a slot's list takes the slot's
 * default; colours must be hex. A full-body garment keeps its partner slot sensible (a burqa has no separate bottom
 * showing; a saree is worn with a blouse), so a careless script still produces a person who could exist.
 */
export function readFigure(raw: unknown): Figure | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = obj(raw), b = BASE_FIGURE;
  const u = obj(r.upper), l = obj(r.lower);
  const ukind = pick(UPPERS, u.kind, b.upper.kind), ud = UPPER_DEFAULTS[ukind];
  let lkind = pick(LOWERS, l.kind, b.lower.kind);
  // a burqa covers what is under it; a saree is a lower garment that needs a blouse, not a shirt
  if (ukind === "burqa") lkind = "none";
  const upper: Upper = {
    kind: ukind, color: hex(u.color, b.upper.color), pattern: pick(PATTERNS, u.pattern, "plain"),
    length: pick(["waist", "hip", "knee", "ankle"] as const, u.length, ud.length), sleeves: pick(["none", "short", "elbow", "long"] as const, u.sleeves, ud.sleeves),
    ...(typeof u.color2 === "string" && HEX.test(u.color2) ? { color2: u.color2 } : {}),
  };
  const lower: Lower = {
    kind: lkind, color: hex(l.color, b.lower.color), pattern: pick(PATTERNS, l.pattern, "plain"),
    ...(typeof l.color2 === "string" && HEX.test(l.color2) ? { color2: l.color2 } : {}), ...(l.tucked === true ? { tucked: true } : {}),
  };
  const acc = Array.isArray(r.acc) ? [...new Set(r.acc.filter((a): a is Acc => typeof a === "string" && (ACCS as readonly string[]).includes(a)))].slice(0, 6) : [];
  const jitter = typeof r.jitter === "number" && Number.isFinite(r.jitter) ? Math.max(-1, Math.min(1, r.jitter)) : 0;
  return {
    v: 1, age: pick(AGES, r.age, b.age), build: pick(BUILDS, r.build, b.build), height: pick(HEIGHTS, r.height, b.height),
    skin: hex(r.skin, b.skin), hair: pick(HAIRS, r.hair, b.hair), hairColor: hex(r.hairColor, b.hairColor), facial: pick(FACIAL, r.facial, "none"),
    head: pick(HEADWEAR, r.head, "none"), headColor: hex(r.headColor, ukind === "burqa" ? upper.color : b.headColor),
    upper, lower, drape: pick(DRAPES, r.drape, "none"), drapeColor: hex(r.drapeColor, lkind === "saree" ? lower.color : b.drapeColor),
    feet: pick(FEET, r.feet, b.feet), footColor: hex(r.footColor, b.footColor), acc, gait: pick(GAITS, r.gait, "auto"),
    tail: r.tail === null || r.tail === undefined || r.tail === false ? null : hex(r.tail, "#8a5a3c"), jitter,
  };
}

/** a lower garment that hangs as one piece over both legs (03 §6.1 "skirt mode"), and how far down it reaches (1 knee, 2 ankle) */
export function skirtOf(f: Figure): { reach: number; flare: number; kind: "tube" | "bell" | "drape" } | null {
  const k = f.lower.kind;
  if (k === "lungi") return f.lower.tucked ? { reach: 1.0, flare: 4, kind: "tube" } : { reach: 1.84, flare: 8, kind: "tube" };
  if (k === "saree") return { reach: 1.95, flare: 20, kind: "drape" };
  if (k === "skirt") return { reach: f.age === "child" ? 0.92 : 1.12, flare: 30, kind: "bell" };
  return null;
}
/** a top that hangs below the hips over the legs (a panjabi, a kameez, a burqa), and how far */
export function longTopOf(f: Figure): { reach: number; flare: number } | null {
  const L = f.upper.length;
  if (L === "ankle") return { reach: 1.96, flare: f.upper.kind === "burqa" ? 26 : 18 };
  if (L === "knee") return { reach: 1.0, flare: f.upper.kind === "kameez" ? 14 : 10 };
  if (L === "hip") return { reach: 0.3, flare: 4 };
  return null;
}

/**
 * How the body is moving, for what swings (hair, orna, anchal, tail). The stage passes it with the pose; absent,
 * the body is taken as standing where it is and only the air moves the cloth.
 */
export type BodyMotion = {
  /** pixels per frame the actor travels, in the way it faces (rig pixels, before the stage's scale) */
  vx?: number;
  /** the gait being walked and its phase now: the pose at an earlier frame is that gait, earlier in its cycle */
  gait?: Gait;
  phase?: number;
  /** the shot's first frame: nothing swings from before it */
  from?: number;
  /** a breeze along the way the actor faces (1 a good breeze; negative blows from in front) */
  wind?: number;
};
