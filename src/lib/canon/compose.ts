import type { Look, Mark } from "../../remotion/stage/design";
import type { Garment } from "../../remotion/stage/look";
import { cleanLook } from "../../remotion/stage/lookclean";
import { hash32, rand } from "../../remotion/stage/seed";

/**
 * A look composed from parameterised parts with a seed (the owner's direction: characters must not all look the
 * same, and no fixed puppets). A BOUNDS record says what a kind of person may look like (height and weight ranges,
 * skin tones, hair, face hair, what is on the head, which costumes, which colours); `composeLook(bounds, seed)`
 * draws one person inside it. The same bounds and seed always give the same look, so a canon character composed
 * once is stored with its seed and stays itself; another seed gives a sibling who is visibly someone else.
 *
 * Costumes are Bangla first (lungi, panjabi, saree, salwar kameez, burqa and hijab, dhoti, gamchha, frock, school
 * uniform, a police-style and an army-style uniform with NO real insignia, badges or flags), then world basics.
 * Every mark is in the design system's head units (stage/design.ts MarkSchema), so every art style draws it.
 */

export const COSTUMES = ["lungi_shirt", "lungi_fatua", "panjabi_pajama", "shirt_pant", "tshirt_jeans", "saree", "salwar_kameez", "burqa", "dhoti_fatua", "frock", "school_boy", "school_girl", "police_style", "army_style", "court_robe", "kurta_dhoti", "ghost_saree", "ghost_rags"] as const;
export type Costume = (typeof COSTUMES)[number];
export const HAIRS = ["short", "side_part", "curly", "bald_sides", "bald", "long_open", "bun", "braid", "ponytail", "wild"] as const;
export type HairKind = (typeof HAIRS)[number];
export const FACE_HAIR = ["none", "moustache", "beard", "stubble", "big_moustache"] as const;
export const HEADWEAR = ["none", "hijab", "tupi", "pagri", "crown", "ghomta", "cap", "gamchha_head", "flower"] as const;
/**
 * Extras worn all the time. Only what the design system keeps is offered (stage/lookclean.ts keeps extras on the
 * head and the back: loose bars on the torso read as crosses, and things held in a hand are story objects the
 * engine draws, so a signature prop like a paan box is a canon `signature` held with `hold`, not an extra).
 */
export const EXTRAS = ["gamchha_neck", "glasses", "bag", "flower_hair"] as const;

export type Bounds = {
  gender: "male" | "female";
  height: [number, number];
  weight: [number, number];
  skins: string[];
  hair: HairKind[];
  hairColors?: string[];
  faceHair?: (typeof FACE_HAIR)[number][];
  head?: (typeof HEADWEAR)[number][];
  costumes: Costume[];
  /** main colours a costume may take (the second colour is derived) */
  palette: string[];
  extras?: (typeof EXTRAS)[number][];
  /** how many extras at most */
  extraMax?: number;
  shoes?: string[];
  says: string;
};

/** South Asian skin tones, light to deep; a type may use a subset. Skin never encodes good or bad (rule 9). */
export const SKINS = ["#f1c9a5", "#e8b48c", "#dca27a", "#d0946b", "#c08259", "#a86e48", "#8f5a3a", "#73472d"];
export const HAIR_COLORS = ["#1b1411", "#231a15", "#2e2119", "#3b2a1f"];

const pick = <T,>(xs: readonly T[], seed: number, salt: string): T => xs[Math.min(xs.length - 1, Math.floor(rand(seed, salt) * xs.length))];
const span = (r: [number, number], seed: number, salt: string) => r[0] + (r[1] - r[0]) * rand(seed, salt);
const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))).toString(16).padStart(2, "0");
  return `#${f((n >> 16) & 255)}${f((n >> 8) & 255)}${f(n & 255)}`;
};
const m = (shape: Mark["shape"], at: [number, number], size: [number, number], color: string, extra: Partial<Mark> = {}): Mark => ({ shape, at, size, color, ...extra });

function hairMarks(kind: HairKind, color: string): Mark[] {
  switch (kind) {
    case "short": return [m("blob", [0.25, -0.72], [1.95, 0.85], color)];
    case "side_part": return [m("blob", [0.2, -0.74], [2.0, 0.8], color), m("blob", [0.75, -0.62], [0.6, 0.35], color, { turn: -20 })];
    case "curly": return [m("blob", [0.2, -0.78], [2.1, 1.0], color), m("blob", [-0.55, -0.4], [0.7, 0.7], color), m("blob", [0.85, -0.6], [0.6, 0.6], color)];
    case "bald_sides": return [m("blob", [-0.72, -0.05], [0.45, 0.75], color)];
    case "bald": return [];
    case "long_open": return [m("blob", [0.2, -0.74], [2.0, 0.85], color), m("blob", [-0.45, 0.75], [1.3, 2.4], color, { behind: true })];
    case "bun": return [m("blob", [0.2, -0.74], [2.0, 0.8], color), m("blob", [-0.85, -0.72], [0.75, 0.75], color, { behind: true })];
    case "braid": return [m("blob", [0.2, -0.74], [2.0, 0.8], color), m("rect", [-0.75, 0.9], [0.38, 2.0], color, { behind: true, turn: 8 })];
    case "ponytail": return [m("blob", [0.2, -0.74], [2.0, 0.8], color), m("blob", [-1.0, -0.2], [0.55, 1.4], color, { behind: true, turn: -25 })];
    case "wild": return [m("blob", [0.1, -0.7], [2.4, 1.2], color), m("blob", [-0.6, 0.6], [1.6, 2.6], color, { behind: true }), m("tri", [0.95, -0.9], [0.5, 0.6], color, { turn: 30 })];
  }
}
function faceHairMarks(kind: (typeof FACE_HAIR)[number], color: string): Mark[] {
  switch (kind) {
    case "moustache": return [m("blob", [0.5, 0.36], [0.62, 0.16], color)];
    case "big_moustache": return [m("blob", [0.5, 0.36], [0.95, 0.24], color), m("blob", [0.1, 0.42], [0.3, 0.16], color, { turn: 30 })];
    case "beard": return [m("blob", [0.42, 0.74], [1.05, 0.66], color), m("blob", [0.5, 0.36], [0.6, 0.15], color)];
    case "stubble": return [m("blob", [0.42, 0.62], [1.0, 0.5], shade(color, 0.45))];
    default: return [];
  }
}
function headMarks(kind: (typeof HEADWEAR)[number], color: string, seed: number): Mark[] {
  switch (kind) {
    // a hijab frames the face; headLayers (stage/look.ts) keeps a skin window over the eyes and mouth
    case "hijab": return [m("blob", [0.25, 0.0], [2.45, 2.75], color), m("blob", [-0.3, 1.25], [1.6, 0.9], color)];
    case "ghomta": return [m("blob", [-0.25, -0.45], [2.0, 1.4], color, { behind: true }), m("blob", [-0.15, -0.62], [1.7, 0.7], color)];
    case "tupi": return [m("rect", [0.25, -0.9], [1.25, 0.42], color)];
    case "pagri": return [m("blob", [0.22, -0.88], [1.9, 0.85], color), m("line", [0.2, -0.8], [1.6, 0.07], shade(color, -0.3), { turn: -12 })];
    case "crown": return [m("rect", [0.25, -1.0], [1.3, 0.38], "#e5b53a"), m("tri", [-0.15, -1.3], [0.32, 0.4], "#e5b53a"), m("tri", [0.25, -1.36], [0.34, 0.46], "#e5b53a"), m("tri", [0.65, -1.3], [0.32, 0.4], "#e5b53a"), m("blob", [0.25, -1.0], [0.18, 0.18], "#c8312f")];
    case "cap": return [m("rect", [0.3, -0.92], [1.4, 0.4], color), m("rect", [1.05, -0.78], [0.6, 0.12], shade(color, -0.25))];
    case "gamchha_head": return [m("rect", [0.25, -0.78], [1.95, 0.32], "#c8312f", { turn: -4 }), m("line", [0.25, -0.78], [1.8, 0.06], "#f3efe4", { turn: -4 })];
    case "flower": return [m("blob", [-0.55, -0.55], [0.32, 0.32], rand(seed, "flower") > 0.5 ? "#f2f2f2" : "#e0457b")];
    default: return [];
  }
}

type Outfit = { top: Garment; bottom?: Garment; head?: (typeof HEADWEAR)[number]; extra?: (typeof EXTRAS)[number] };
/** a costume in a main colour: what it is made of, as the design system's garments */
export function costumeOf(c: Costume, color: string, seed: number): Outfit {
  const alt = shade(color, rand(seed, "c2") > 0.5 ? 0.45 : -0.35);
  switch (c) {
    case "lungi_shirt": return { top: { color: alt, pattern: "plain", length: "hip", sleeves: "short", cut: "straight" }, bottom: { color, color2: shade(color, 0.5), pattern: "checks", length: "ankle", cut: "draped" } };
    case "lungi_fatua": return { top: { color: "#efe8d8", pattern: "plain", length: "hip", sleeves: "short", cut: "straight" }, bottom: { color, color2: shade(color, 0.5), pattern: "checks", length: "ankle", cut: "draped" }, extra: "gamchha_neck" };
    case "panjabi_pajama": return { top: { color, pattern: "plain", length: "knee", sleeves: "long", cut: "straight" }, bottom: { color: "#f1ede2", pattern: "plain", length: "ankle", cut: "straight" } };
    case "shirt_pant": return { top: { color, pattern: rand(seed, "sp") > 0.6 ? "checks" : "plain", length: "hip", sleeves: rand(seed, "sl") > 0.5 ? "long" : "short", cut: "fitted" }, bottom: { color: pickDark(seed), pattern: "plain", length: "ankle", cut: "straight" } };
    case "tshirt_jeans": return { top: { color, pattern: "plain", length: "hip", sleeves: "short", cut: "straight" }, bottom: { color: "#3b5b8a", pattern: "plain", length: "ankle", cut: "fitted" } };
    case "saree": return { top: { color, color2: rand(seed, "sb") > 0.5 ? "#e5b53a" : alt, pattern: "border", length: "ankle", sleeves: "short", cut: "draped" }, bottom: { color, pattern: "plain", length: "ankle", cut: "draped" } };
    case "salwar_kameez": return { top: { color, color2: alt, pattern: rand(seed, "sk") > 0.5 ? "floral" : "plain", length: "knee", sleeves: "long", cut: "straight" }, bottom: { color: alt, pattern: "plain", length: "ankle", cut: "fitted" } };
    case "burqa": return { top: { color, pattern: "plain", length: "ankle", sleeves: "long", cut: "straight" }, bottom: { color, pattern: "plain", length: "ankle", cut: "straight" }, head: "hijab" };
    case "dhoti_fatua": return { top: { color: alt, pattern: "plain", length: "hip", sleeves: "short", cut: "straight" }, bottom: { color: "#f4f0e4", pattern: "border", color2: color, length: "knee", cut: "draped" } };
    case "kurta_dhoti": return { top: { color, pattern: "plain", length: "knee", sleeves: "long", cut: "straight" }, bottom: { color: "#f4f0e4", pattern: "plain", length: "ankle", cut: "draped" } };
    case "frock": return { top: { color, color2: "#ffffff", pattern: rand(seed, "fr") > 0.5 ? "dots" : "plain", length: "knee", sleeves: "short", cut: "flared" } };
    // school colours are generic (white and navy), no school name or crest
    case "school_boy": return { top: { color: "#f7f7f2", pattern: "plain", length: "hip", sleeves: "short", cut: "fitted" }, bottom: { color: "#27345c", pattern: "plain", length: rand(seed, "sh") > 0.5 ? "knee" : "ankle", cut: "straight" }, extra: "bag" };
    case "school_girl": return { top: { color: "#f7f7f2", pattern: "plain", length: "knee", sleeves: "short", cut: "straight" }, bottom: { color: "#27345c", pattern: "plain", length: "ankle", cut: "fitted" } };
    // a uniform STYLE: no badge, rank, flag, unit patch or real force's colours (rules 12, 44)
    case "police_style": return { top: { color: "#33415f", pattern: "plain", length: "hip", sleeves: "long", cut: "fitted" }, bottom: { color: "#2a3550", pattern: "plain", length: "ankle", cut: "straight" }, head: "cap" };
    case "army_style": return { top: { color: "#5d6b3c", pattern: "plain", length: "hip", sleeves: "long", cut: "fitted" }, bottom: { color: "#4f5c33", pattern: "plain", length: "ankle", cut: "straight" }, head: "cap" };
    case "court_robe": return { top: { color, color2: "#e5b53a", pattern: "floral", length: "knee", sleeves: "long", cut: "flared" }, bottom: { color: "#f1ede2", pattern: "plain", length: "ankle", cut: "straight" } };
    case "ghost_saree": return { top: { color: "#f2f1ea", color2: "#b9c4c9", pattern: "border", length: "ankle", sleeves: "none", cut: "draped" }, bottom: { color: "#f2f1ea", pattern: "plain", length: "ankle", cut: "draped" } };
    case "ghost_rags": return { top: { color: "#9aa69a", pattern: "plain", length: "knee", sleeves: "short", cut: "flared" }, bottom: { color: "#7d887c", pattern: "plain", length: "knee", cut: "straight" } };
  }
}
const pickDark = (seed: number) => pick(["#2b2d3a", "#3b3f52", "#4a3b2e", "#2f3a2f"], seed, "dark");

function extraMarks(e: (typeof EXTRAS)[number]): Look["extras"][number] | null {
  switch (e) {
    // a gamchha round the neck, pinned to the head so it stays where the design system draws it
    case "gamchha_neck": return { on: "head", what: "gamchha", marks: [m("rect", [0.15, 1.3], [1.35, 0.3], "#c8312f", { turn: -6 }), m("line", [0.15, 1.3], [1.2, 0.06], "#f3efe4", { turn: -6 })] };
    case "glasses": return { on: "head", what: "glasses", marks: [m("ring", [0.12, -0.1], [0.42, 0.38], "#1d1b2e"), m("ring", [0.62, -0.1], [0.4, 0.36], "#1d1b2e")] };
    case "bag": return { on: "back", what: "bag", marks: [m("rect", [0, 0], [0.8, 1.0], "#c0592b")] };
    case "flower_hair": return { on: "head", what: "flower", marks: [m("blob", [-0.6, -0.5], [0.3, 0.3], "#f2f2f2")] };
  }
}

/**
 * One person inside `b`, drawn with `seed` (any number or string). Never throws: an empty list in the bounds
 * falls back to a plain choice.
 */
export function composeLook(b: Bounds, seed0: number | string): Look {
  const seed = typeof seed0 === "number" && Number.isFinite(seed0) ? seed0 >>> 0 : hash32(String(seed0));
  const skin = pick(b.skins.length ? b.skins : SKINS, seed, "skin");
  const hairColor = pick(b.hairColors?.length ? b.hairColors : HAIR_COLORS, seed, "haircol");
  const costume = pick(b.costumes.length ? b.costumes : (["shirt_pant"] as Costume[]), seed, "costume");
  const color = pick(b.palette.length ? b.palette : ["#3f6fb5"], seed, "colour");
  const outfit = costumeOf(costume, color, seed);
  const head = outfit.head ?? pick(b.head?.length ? b.head : ["none"], seed, "head");
  const hair = head === "hijab" ? [] : hairMarks(pick(b.hair.length ? b.hair : (["short"] as HairKind[]), seed, "hair"), hairColor);
  const faceHair = b.gender === "male" ? faceHairMarks(pick(b.faceHair?.length ? b.faceHair : ["none"], seed, "fhair"), hairColor) : [];
  const headColor = head === "hijab" ? pick(["#2b2d3a", "#5b3a5a", "#3a4f6b", "#7a3a3a", "#e9e2cf"], seed, "hijab") : head === "tupi" ? "#f4f2ea" : head === "pagri" ? pick(["#f4f0e4", "#c8312f", "#e5b53a"], seed, "pagri") : head === "ghomta" ? outfit.top.color : "#2b2d3a";
  const extras: Look["extras"] = [];
  const wanted = [outfit.extra, ...(b.extras ?? []).filter((_, i) => rand(seed, `ex${i}`) > 0.45)].filter((e): e is (typeof EXTRAS)[number] => !!e);
  for (const e of [...new Set(wanted)].slice(0, Math.min(4, (b.extraMax ?? 2) + (outfit.extra ? 1 : 0)))) { const x = extraMarks(e); if (x) extras.push(x); }
  const built: Look = {
    says: b.says.slice(0, 160),
    height: Math.round(span(b.height, seed, "h") * 100) / 100,
    weight: Math.round(span(b.weight, seed, "w") * 100) / 100,
    skin,
    hair,
    face: [...faceHair, ...headMarks(head, headColor, seed)].slice(0, 8),
    top: outfit.top,
    ...(outfit.bottom ? { bottom: outfit.bottom } : {}),
    shoes: pick(b.shoes?.length ? b.shoes : ["#2b2d3a", "#5a3b2a", "#6b6b6b"], seed, "shoes"),
    extras,
  };
  // through the design system's own reader, so what is stored is exactly what every engine will draw
  return cleanLook(built) ?? built;
}

/** A small distance between two looks (0 same .. 1 very different), for checking a cast does not repeat itself. */
export function lookDistance(a: Look, b: Look): number {
  const d = (x: string, y: string) => (x === y ? 0 : 1);
  return (Math.min(1, Math.abs(a.height - b.height) * 3) + Math.min(1, Math.abs(a.weight - b.weight)) + d(a.skin, b.skin) * 0.5 + d(a.top.color, b.top.color) + d(a.top.length, b.top.length) * 0.5 + d(a.bottom?.color ?? "", b.bottom?.color ?? "") * 0.5 + Math.min(1, Math.abs(a.hair.length - b.hair.length) / 2) + Math.min(1, Math.abs(a.face.length - b.face.length) / 2)) / 6;
}

/**
 * Everyday Bangladeshi bounds for a person of a gender and an age, for a series character nobody designed: the
 * seed then gives one person from the whole range of everyday dress, build and skin.
 */
export function everydayBounds(gender: "male" | "female", years: number): Bounds {
  const y = Number.isFinite(years) ? years : 30;
  const child = y < 13, teen = y >= 13 && y < 18, old = y >= 60;
  const height: [number, number] = child ? [0.6, 0.78] : teen ? [0.85, 0.97] : old ? [0.88, 0.98] : [0.92, 1.08];
  if (gender === "female") return {
    gender, height, weight: child ? [-0.3, 0.2] : [-0.5, 0.7], skins: SKINS, hair: child ? ["ponytail", "braid", "short"] : ["bun", "braid", "long_open", "ponytail"],
    hairColors: old ? ["#d9d6cf", "#a8a29a"] : HAIR_COLORS, head: child ? ["none", "flower"] : ["none", "none", "hijab", "ghomta"],
    costumes: child ? ["frock", "school_girl"] : teen ? ["salwar_kameez", "school_girl"] : old ? ["saree", "burqa"] : ["saree", "salwar_kameez", "burqa", "tshirt_jeans"],
    palette: ["#c0392b", "#2f7d4f", "#5b3a8c", "#d17a22", "#2d6b6b", "#b83a7a", "#3f6fb5", "#e5b53a"], extras: old ? ["glasses"] : [], extraMax: 1,
    says: child ? "a girl" : old ? "an older woman" : "a woman",
  };
  return {
    gender, height, weight: child ? [-0.3, 0.2] : [-0.6, 0.8], skins: SKINS, hair: child ? ["short", "curly"] : old ? ["bald_sides", "short", "bald"] : ["short", "side_part", "curly"],
    hairColors: old ? ["#d9d6cf", "#a8a29a"] : HAIR_COLORS, faceHair: child || teen ? ["none"] : ["none", "moustache", "beard", "stubble"], head: child ? ["none"] : ["none", "none", "tupi", "cap", "gamchha_head"],
    costumes: child ? ["school_boy", "shirt_pant"] : teen ? ["school_boy", "tshirt_jeans"] : old ? ["panjabi_pajama", "lungi_fatua", "lungi_shirt"] : ["lungi_shirt", "panjabi_pajama", "shirt_pant", "tshirt_jeans", "lungi_fatua"],
    palette: ["#3f6fb5", "#2f7d4f", "#8a2d2d", "#b8892f", "#5b6a3c", "#2d6b6b", "#7a5a1f", "#c0592b"], extras: old ? ["glasses"] : ["gamchha_neck"], extraMax: 1,
    says: child ? "a boy" : old ? "an older man" : "a man",
  };
}
