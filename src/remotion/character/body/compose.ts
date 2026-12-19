import { hash32, rand } from "../../stage/seed";
import { pickSkin } from "./skin";
import { readFigure, UPPER_DEFAULTS, type Acc, type Age, type Build, type DrapeKind, type Facial, type Figure, type Gait, type HairKind, type HeadWear, type Height, type Lower, type Upper } from "./types";

/**
 * Composing a figure per script, from parts, with seeded variation (the owner's direction: people must not all look
 * the same). A figure is a COSTUME (which garments fill which slots, Bangla first) plus seeded choices for everything
 * the script left open: build, height, skin from the ramp, hair and its colour, facial hair, colours and patterns,
 * small accessories, and a proportion jitter. Every choice is its own seeded draw (seed.ts `rand` with a salt per
 * slot), so changing one slot never reshuffles the others, and the same seed always gives the same person.
 *
 * Nothing here copies any channel's, game's or show's characters: costumes are everyday dress; uniforms are plain
 * (no real insignia, no badges); religious dress is ordinary clothing, never a costume for a joke or a villain.
 */
export type Gender = "male" | "female";
export type Costume = {
  upper: Pick<Upper, "kind"> & Partial<Upper>;
  lower: Pick<Lower, "kind"> & Partial<Lower>;
  head?: HeadWear; drape?: DrapeKind; feet?: Figure["feet"]; acc?: Acc[]; gait?: Gait;
  /** colour pools this costume draws from (else the common ones) */
  pal?: { upper?: string[] | [string, string][]; lower?: string[] | [string, string][]; head?: string[]; drape?: string[] };
};
const SHIRTS = ["#3f6fb5", "#c8402f", "#2f8f6a", "#e0a030", "#7a4ab0", "#f4f1ea", "#5a8fd0", "#d26a8a", "#8a5a3c"];
const PANJABI = ["#f4f1ea", "#e0d4b0", "#9db4ea", "#d9c27a", "#b7d8c4", "#f2c9a0", "#3b4a7a"];
const KAMEEZ = ["#d26a8a", "#2f8f6a", "#e0a030", "#5a8fd0", "#c8402f", "#7a4ab0", "#f08a5d"];
const PANTS = ["#3b3f52", "#2d3a5a", "#5a4a3a", "#7a6a5a", "#4a5a4a"];
const LUNGI: [string, string][] = [["#2d4a8a", "#f4f1ea"], ["#1f6b4a", "#e9e2cc"], ["#7d2b33", "#f2c94c"], ["#3b3f52", "#9db4ea"], ["#5a3a7a", "#e9e2cc"]];
const SAREE: [string, string][] = [["#c8402f", "#f2c94c"], ["#2f6fd0", "#f2c94c"], ["#1f8a5a", "#c8402f"], ["#7a4ab0", "#f2c94c"], ["#e0a030", "#c8402f"], ["#d26a8a", "#2d4a8a"], ["#2a8a8a", "#f4f1ea"]];
/** an old woman's everyday saree: muted cotton taant, never the white widow's saree (a careful choice, never a default) */
const TAANT: [string, string][] = [["#9a8a6a", "#7d2b33"], ["#6a7a8a", "#c8402f"], ["#8a6a5a", "#2d4a8a"], ["#7a8a6a", "#7d2b33"]];
const BURQA = ["#1d1b2e", "#3b3f52", "#4a3a5a", "#2d4a6a", "#5a4a3a"];
const HIJAB = ["#2f6fd0", "#d26a8a", "#1f8a5a", "#f4f1ea", "#7a4ab0", "#1d1b2e", "#e0a030"];
const GAMCHHA = ["#c8402f", "#2f6fd0", "#1f8a5a", "#e0a030"];

/** The costume library's first rows (03 §4.2), Bangla first, then a little of the world. Uniforms carry no real insignia. */
export const COSTUMES = {
  lungiVest: { upper: { kind: "vest", color: "#f4f1ea" }, lower: { kind: "lungi", pattern: "checks" }, drape: "gamchha", feet: "sandal", pal: { lower: LUNGI, drape: GAMCHHA } },
  lungiShirt: { upper: { kind: "shirt" }, lower: { kind: "lungi", pattern: "checks" }, feet: "sandal", pal: { lower: LUNGI } },
  farmer: { upper: { kind: "vest", color: "#f4f1ea" }, lower: { kind: "lungi", pattern: "checks", tucked: true }, head: "gamchha", feet: "barefoot", pal: { lower: LUNGI, head: GAMCHHA } },
  rickshaw: { upper: { kind: "vest", color: "#e9e2cc" }, lower: { kind: "lungi", pattern: "checks", tucked: true }, head: "gamchha", feet: "sandal", pal: { lower: LUNGI, head: GAMCHHA } },
  panjabi: { upper: { kind: "panjabi" }, lower: { kind: "pajama", color: "#f4f1ea" }, feet: "sandal", pal: { upper: PANJABI } },
  panjabiTopi: { upper: { kind: "panjabi", color: "#f4f1ea" }, lower: { kind: "pajama", color: "#f4f1ea" }, head: "topi", feet: "sandal", pal: { head: ["#f4f1ea"] } },
  shirtPants: { upper: { kind: "shirt" }, lower: { kind: "pants" }, feet: "shoes", acc: ["belt"] },
  office: { upper: { kind: "shirt", length: "waist" }, lower: { kind: "pants" }, feet: "shoes", acc: ["belt", "lanyard"], pal: { upper: ["#f4f1ea", "#9db4ea", "#e9e2cc", "#b7d8c4"] } },
  tshirtJeans: { upper: { kind: "tshirt" }, lower: { kind: "jeans", color: "#3b5a7d" }, feet: "shoes" },
  hoodie: { upper: { kind: "hoodie" }, lower: { kind: "jeans", color: "#3b5a7d" }, feet: "shoes" },
  tshirtShorts: { upper: { kind: "tshirt" }, lower: { kind: "shorts" }, feet: "sandal" },
  schoolBoy: { upper: { kind: "shirt", color: "#f4f1ea", length: "waist", sleeves: "short" }, lower: { kind: "pants", color: "#2d3a5a" }, feet: "shoes", acc: ["belt", "schoolbag"] },
  schoolGirl: { upper: { kind: "kameez", color: "#f4f1ea" }, lower: { kind: "salwar", color: "#f4f1ea" }, feet: "shoes", acc: ["belt", "crossbelt", "schoolbag"], pal: { upper: ["#f4f1ea", "#9db4ea", "#e9c2d0"] } },
  frock: { upper: { kind: "tshirt", length: "waist" }, lower: { kind: "skirt" }, feet: "sandal", pal: { lower: KAMEEZ } },
  saree: { upper: { kind: "blouse" }, lower: { kind: "saree", pattern: "border" }, drape: "anchal", feet: "sandal", acc: ["bangles"], pal: { lower: SAREE } },
  sareeAnchal: { upper: { kind: "blouse" }, lower: { kind: "saree", pattern: "border" }, head: "anchal", drape: "anchal", feet: "sandal", acc: ["bangles"], pal: { lower: TAANT } },
  sareeWork: { upper: { kind: "blouse" }, lower: { kind: "saree", pattern: "border" }, feet: "barefoot", acc: ["bangles"], pal: { lower: SAREE } },
  salwarKameez: { upper: { kind: "kameez" }, lower: { kind: "salwar" }, drape: "orna", feet: "sandal", pal: { upper: KAMEEZ } },
  hijabKameez: { upper: { kind: "kameez" }, lower: { kind: "salwar" }, head: "hijab", feet: "sandal", pal: { upper: KAMEEZ, head: HIJAB } },
  burqa: { upper: { kind: "burqa" }, lower: { kind: "none" }, head: "hijab", feet: "sandal", pal: { upper: BURQA } },
  police: { upper: { kind: "uniform", sleeves: "short" }, lower: { kind: "pants" }, head: "beret", feet: "boots", acc: ["belt", "tabs"], gait: "march", pal: { upper: ["#2d3a5a", "#b7a57a"], lower: ["#2d3a5a"], head: ["#2d3a5a"] } },
  army: { upper: { kind: "uniform", sleeves: "long", pattern: "dots" }, lower: { kind: "pants" }, head: "beret", feet: "boots", acc: ["belt"], gait: "march", pal: { upper: ["#5a6a3a"], lower: ["#4a5a32"], head: ["#3a4a2a"] } },
  skirtTop: { upper: { kind: "tshirt", length: "waist" }, lower: { kind: "skirt" }, feet: "shoes", pal: { lower: ["#2d3a5a", "#7d2b33", "#3b3f52", "#c8402f"] } },
} satisfies Record<string, Costume>;
export type CostumeId = keyof typeof COSTUMES;

/** which costumes a person of this age and gender is dressed in when nobody said, per region */
const POOLS: Record<"bd" | "world", Record<Gender, Record<Age, CostumeId[]>>> = {
  bd: {
    male: { child: ["schoolBoy", "tshirtShorts", "panjabi"], teen: ["schoolBoy", "tshirtJeans", "hoodie", "panjabi"], adult: ["lungiVest", "lungiShirt", "panjabi", "shirtPants", "office", "tshirtJeans", "farmer", "rickshaw"], old: ["lungiShirt", "panjabiTopi", "panjabi", "lungiVest"] },
    female: { child: ["schoolGirl", "frock", "salwarKameez"], teen: ["schoolGirl", "salwarKameez", "hijabKameez"], adult: ["saree", "salwarKameez", "hijabKameez", "burqa", "sareeWork"], old: ["sareeAnchal", "sareeWork", "saree"] },
  },
  world: {
    male: { child: ["tshirtShorts", "schoolBoy"], teen: ["tshirtJeans", "hoodie"], adult: ["shirtPants", "office", "tshirtJeans", "hoodie"], old: ["shirtPants", "office"] },
    female: { child: ["frock", "tshirtShorts"], teen: ["tshirtJeans", "hoodie", "skirtTop"], adult: ["skirtTop", "tshirtJeans", "office", "salwarKameez"], old: ["office", "skirtTop"] },
  },
};
const HAIR_POOL: Record<Gender, Record<Age, HairKind[]>> = {
  male: { child: ["bowl", "short", "spiky", "curly"], teen: ["spiky", "short", "sidepart", "curly", "wavy"], adult: ["short", "crew", "sidepart", "curly", "wavy", "receding"], old: ["receding", "thin", "bald", "short"] },
  female: { child: ["plaits", "ponytail", "bob", "braid"], teen: ["ponytail", "braid", "long", "plaits"], adult: ["long", "braid", "bun", "ponytail", "bob"], old: ["bun", "bun", "braid"] },
};

const one = <T,>(u: number, list: readonly T[]): T => list[Math.max(0, Math.min(list.length - 1, Math.floor(u * list.length)))];
const weighted = <T,>(u: number, items: [T, number][]): T => { const tot = items.reduce((a, [, w]) => a + w, 0); let x = u * tot; for (const [v, w] of items) { x -= w; if (x < 0) return v; } return items[items.length - 1][0]; };

export type FigureHints = {
  gender?: Gender; age?: Age; build?: Build; height?: Height; costume?: CostumeId | string; skin?: string; hair?: HairKind;
  hairColor?: string; facial?: Facial; gait?: Gait; region?: "bd" | "world"; acc?: Acc[];
  /** colours the script asked for: they win over the costume's pool */
  upperColor?: string; lowerColor?: string; headColor?: string;
};

/** A complete figure from a few hints and a seed. Never throws; unknown hints are ignored. */
export function composeFigure(h: FigureHints = {}, seed = 1): Figure {
  const S = Number.isFinite(seed) ? Math.floor(seed) : 1;
  const r = (salt: string) => rand(S, `fig.${salt}`);
  const region = h.region === "world" ? "world" : "bd";
  const gender: Gender = h.gender === "female" || h.gender === "male" ? h.gender : r("gender") < 0.5 ? "male" : "female";
  const age: Age = h.age ?? weighted(r("age"), [["child", 0.12], ["teen", 0.14], ["adult", 0.56], ["old", 0.18]]);
  const cid: CostumeId = h.costume && h.costume in COSTUMES ? (h.costume as CostumeId) : one(r("costume"), POOLS[region][gender][age]);
  const c: Costume = COSTUMES[cid];
  const build: Build = h.build ?? (age === "child" ? weighted(r("build"), [["thin", 0.35], ["average", 0.5], ["heavy", 0.15]]) : weighted(r("build"), [["thin", 0.3], ["average", 0.44], ["heavy", 0.26]]));
  const height: Height = h.height ?? weighted(r("height"), [["short", 0.3], ["medium", 0.44], ["tall", 0.26]]);
  const skin = h.skin && /^#[0-9a-f]{6}$/i.test(h.skin) ? h.skin.toLowerCase() : pickSkin(r("skin"), region).base;
  const hair: HairKind = h.hair ?? one(r("hair"), HAIR_POOL[gender][age]);
  const hairColor = h.hairColor ?? (age === "old" ? one(r("hairc"), ["#9a9893", "#d8d6d0", "#e8e6e0", "#b9b7b0"]) : weighted(r("hairc"), [["#1f1612", 0.78], ["#3a2418", 0.16], ["#5a3a22", 0.06]]));
  const facial: Facial = h.facial ?? (gender === "female" || age === "child" || age === "teen" ? "none" : age === "old" ? weighted(r("facial"), [["none", 0.3], ["moustache", 0.2], ["beard", 0.3], ["longBeard", 0.2]]) : weighted(r("facial"), [["none", 0.46], ["moustache", 0.24], ["beard", 0.18], ["stubble", 0.12]]));
  const pal = (list: readonly (string | [string, string])[] | undefined, fallback: readonly (string | [string, string])[], salt: string): [string, string | undefined] => {
    const v = one(r(salt), list && list.length ? list : fallback);
    return Array.isArray(v) ? [v[0], v[1]] : [v, undefined];
  };
  const [uc, uc2] = pal(c.pal?.upper, c.upper.kind === "panjabi" ? PANJABI : c.upper.kind === "kameez" ? KAMEEZ : SHIRTS, "upc");
  const [lc, lc2] = pal(c.pal?.lower, c.lower.kind === "lungi" ? LUNGI : c.lower.kind === "saree" ? SAREE : PANTS, "loc");
  const ukind = c.upper.kind, ud = UPPER_DEFAULTS[ukind];
  // a shirt's or tee's pattern, sometimes; a kameez sometimes flowered; a lungi always chequered
  const upPattern = c.upper.pattern ?? (ukind === "shirt" ? weighted(r("upp"), [["plain", 0.6], ["checks", 0.25], ["stripes", 0.15]]) as Upper["pattern"] : ukind === "kameez" ? weighted(r("upp"), [["plain", 0.5], ["floral", 0.35], ["dots", 0.15]]) as Upper["pattern"] : "plain");
  const upper: Upper = { kind: ukind, length: c.upper.length ?? ud.length, sleeves: c.upper.sleeves ?? ud.sleeves, color: h.upperColor ?? c.upper.color ?? uc, pattern: upPattern, ...(c.upper.kind === "uniform" && c.upper.pattern === "dots" ? { color2: "#3a4a2a" } : uc2 ? { color2: uc2 } : {}) };
  const lower: Lower = { kind: c.lower.kind, color: h.lowerColor ?? c.lower.color ?? lc, pattern: c.lower.pattern ?? "plain", ...(lc2 ? { color2: lc2 } : {}), ...(c.lower.tucked ? { tucked: true } : {}) };
  const [hc] = pal(c.pal?.head, HIJAB, "hdc");
  const [dc] = pal(c.pal?.drape, c.drape === "orna" ? KAMEEZ : GAMCHHA, "drc");
  const acc = new Set<Acc>([...(c.acc ?? []), ...(h.acc ?? [])]);
  if (age !== "child" && r("glasses") < (age === "old" ? 0.4 : 0.12)) acc.add("glasses");
  if (age === "old" && r("cane") < 0.35) acc.add("cane");
  if ((cid === "shirtPants" || cid === "office") && r("watch") < 0.45) acc.add("watch");
  if (gender === "female" && (ukind === "kameez" || lower.kind === "saree") && r("bangles") < 0.55) acc.add("bangles");
  const drape: DrapeKind = c.drape ?? "none";
  // an orna is the kameez's partner colour, a saree's anchal the saree itself
  const drapeColor = drape === "anchal" ? lower.color : drape === "orna" ? (r("orna") < 0.5 ? (lower.color === upper.color ? "#f4f1ea" : lower.color) : dc) : dc;
  const head = c.head ?? (gender === "male" && age !== "child" && r("cap") < 0.08 ? "cap" : "none");
  const fig = readFigure({
    v: 1, age, build, height, skin, hair, hairColor, facial, head, headColor: h.headColor ?? (ukind === "burqa" ? upper.color : head === "anchal" ? lower.color : hc),
    upper, lower, drape, drapeColor, feet: c.feet ?? "sandal", footColor: c.feet === "boots" ? "#2b2a2a" : c.feet === "shoes" ? one(r("shoe"), ["#2b2d3a", "#5a3a26", "#3a2a22"]) : one(r("shoe"), ["#5a3a26", "#7a4a2a", "#3b3f52", "#c8402f"]),
    acc: [...acc], gait: h.gait ?? c.gait ?? "auto", tail: null, jitter: r("jitter") * 2 - 1,
  });
  return fig ?? composeFigureFallback();
}
const composeFigureFallback = (): Figure => readFigure({})!;

/** The stage's old character menu (schema Character) as a composed figure: what the script said wins, the seed fills the rest. */
export function figureFromCharacter(c: { id?: string; gender?: string; age?: string; build?: string; skin?: string | null; hair?: string; hairColor?: string | null; top?: string; topColor?: string | null; bottom?: string; bottomColor?: string | null; extras?: readonly string[] | null } | null | undefined, seed = 0): Figure {
  const ch = c ?? {};
  const S = (Number.isFinite(seed) ? seed : 0) ^ hash32(String(ch.id ?? "x"));
  const r = (salt: string) => rand(S, `fc.${salt}`);
  const gender: Gender = ch.gender === "female" ? "female" : "male";
  const age: Age = ch.age === "child" ? "child" : ch.age === "old" ? "old" : ch.age === "young" ? (r("teen") < 0.35 ? "teen" : "adult") : "adult";
  const build: Build | undefined = ch.build === "slim" ? "thin" : ch.build === "stout" ? "heavy" : ch.build === "average" ? "average" : undefined;
  const top = String(ch.top ?? ""), bottom = String(ch.bottom ?? ""), ex = new Set((ch.extras ?? []).map(String));
  const costume: CostumeId | undefined =
    top === "saree" ? (age === "old" ? "sareeAnchal" : "saree") : top === "kameez" ? (ch.hair === "hijab" ? "hijabKameez" : "salwarKameez") : top === "panjabi" || top === "kurta" ? (bottom === "lungi" ? "lungiShirt" : "panjabi")
    : top === "uniform" ? (age === "child" || age === "teen" ? (gender === "female" ? "schoolGirl" : "schoolBoy") : "police") : top === "hoodie" ? "hoodie" : top === "suit" ? "office"
    : top === "dress" ? (age === "child" ? "frock" : "skirtTop") : bottom === "lungi" ? (top === "tshirt" ? "lungiVest" : "lungiShirt") : bottom === "skirt" ? (age === "child" ? "frock" : "skirtTop") : bottom === "shorts" ? "tshirtShorts"
    : top === "tshirt" ? "tshirtJeans" : top === "shirt" ? "shirtPants" : undefined;
  const hairMenu = String(ch.hair ?? "");
  const hair: HairKind | undefined = hairMenu === "bald" ? "bald" : hairMenu === "bun" ? "bun" : hairMenu === "bob" ? "bob" : hairMenu === "grey" ? (gender === "female" ? "bun" : "receding")
    : hairMenu === "long" ? (gender === "female" ? one(r("long"), ["long", "braid", "ponytail"] as HairKind[]) : "wavy") : hairMenu === "short" ? (gender === "female" ? "bob" : undefined) : undefined;
  const facial: Facial | undefined = ex.has("beard") ? (age === "old" ? "longBeard" : "beard") : ex.has("moustache") ? "moustache" : gender === "male" && age === "adult" ? undefined : "none";
  const acc: Acc[] = [...(ex.has("glasses") ? ["glasses" as const] : []), ...(ex.has("watch") ? ["watch" as const] : []), ...(ex.has("bag") ? ["schoolbag" as const] : [])];
  const fig = composeFigure({
    gender, age, build, costume, hair, facial, acc,
    ...(ch.skin && /^#[0-9a-f]{6}$/i.test(ch.skin) ? { skin: ch.skin } : {}),
    ...(hairMenu === "grey" ? { hairColor: "#b9b7b0" } : ch.hairColor && /^#[0-9a-f]{6}$/i.test(ch.hairColor) ? { hairColor: ch.hairColor } : {}),
    ...(ch.topColor && /^#[0-9a-f]{6}$/i.test(ch.topColor) && top !== "saree" ? { upperColor: ch.topColor } : {}),
    ...(ch.bottomColor && /^#[0-9a-f]{6}$/i.test(ch.bottomColor) ? { lowerColor: ch.bottomColor } : top === "saree" && ch.topColor ? { lowerColor: ch.topColor } : {}),
  }, S);
  // a cap or hijab written as a hairstyle is headwear; a scarf is a drape
  const head: HeadWear | undefined = hairMenu === "hijab" ? "hijab" : hairMenu === "cap" ? "cap" : undefined;
  return { ...fig, ...(head ? { head } : {}), ...(ex.has("scarf") && fig.drape === "none" ? { drape: "scarf" as const } : {}) };
}

/** a short seed from any key (a character id, a reel id) */
export const figureSeed = (key: string | number) => (typeof key === "number" && Number.isFinite(key) ? Math.floor(key) : hash32(String(key)));
