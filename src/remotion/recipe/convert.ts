import { clothedAsSaid } from "./wears";
import type { Character, Thing } from "../schema";
import { BODY_ROWS, bodyFor, type BodyStyle } from "./build";
import { whoIs, type CastWords } from "./build/who";
import { clamp, hashOf, mix } from "./math";
import { castApart, type Apart } from "./differ";
import { repairRecipe } from "./repair";
import { readRecipe, type Recipe } from "./schema";
import { beingRecipe, creatureRecipe, objectRecipe, wornIn } from "./species";

/**
 * Everybody has a body: a character made before recipes (its old menu fields, its `look2` drawing, its composed
 * `figure`) and the cast fields of a stock script become recipes here, by code alone, the same every time. So an old
 * reel plays in a style that builds from recipes, and a stock script or a story told while the AI is down still gets a
 * cast whose shapes differ.
 */
export type CastFields = {
  id: string; name?: string | null; kind?: string | null; gender?: string | null; age?: string | null;
  /** what somebody is like, how they sound and what they look like: their words are read for shape and movement */
  trait?: string | null; voice?: string | null; look?: string | null;
  hair?: string | null; hairColor?: string | null; skin?: string | null; top?: string | null; topColor?: string | null; bottom?: string | null; bottomColor?: string | null; outer?: string | null; extras?: readonly string[] | null; build?: string | null;
  look2?: Character["look2"]; figure?: Character["figure"];
};
type Raw = Record<string, unknown>;
const SKINS = ["#c98f62", "#a86f45", "#d9a77e", "#b97a50", "#8f5a38", "#e2b48c"], CLOTHES = ["#2f7f8f", "#c8443c", "#e0a32e", "#5b8a3c", "#7b55a0", "#d9743a", "#3f5fa8", "#b5487c", "#8a5a34", "#4a7f6a"], LOWER = ["#3b4256", "#5a4a3c", "#2f3b36", "#6b5f7a", "#7a6a4a"];
/** six ways to be a grown man or woman, so a cast that says only "man, adult" is still six outlines. [height, heads, shape, width, depth, belly, hunch, arms, legs, limb thickness, head shape, walk] */
type Build = [number, number, string, number, number, number, number, number, number, number, string, string];
const MEN: Build[] = [[1.02, 4.4, "triangle", 0.4, 0.26, 0, 0, 0.42, 0.38, 0.052, "square", "steady"], [0.88, 3.5, "ball", 0.54, 0.46, 0.6, -0.08, 0.36, 0.26, 0.06, "round", "waddle"], [1.2, 5.6, "stick", 0.2, 0.16, 0, 0.12, 0.44, 0.46, 0.032, "long", "tiptoe"], [0.96, 3.9, "pear", 0.42, 0.36, 0.45, 0.05, 0.38, 0.33, 0.05, "egg", "shuffle"], [1.1, 4.9, "bean", 0.28, 0.21, 0, 0, 0.42, 0.43, 0.042, "long", "strut"], [0.94, 3.7, "barrel", 0.46, 0.36, 0.2, 0.08, 0.44, 0.27, 0.066, "wide", "stomp"]];
const WOMEN: Build[] = [[0.95, 4.1, "bean", 0.27, 0.2, 0, 0, 0.38, 0.38, 0.038, "round", "steady"], [0.88, 3.5, "pear", 0.46, 0.38, 0.35, 0, 0.36, 0.3, 0.052, "wide", "bouncy"], [1.09, 5.2, "stick", 0.21, 0.16, 0, 0, 0.42, 0.45, 0.03, "long", "strut"], [0.92, 3.8, "ball", 0.42, 0.36, 0.25, 0, 0.36, 0.32, 0.048, "round", "waddle"], [1, 4.6, "cone", 0.32, 0.25, 0, 0, 0.4, 0.4, 0.036, "heart", "steady"], [0.96, 4, "barrel", 0.38, 0.3, 0.1, 0.06, 0.4, 0.33, 0.056, "square", "stomp"]];
const OLD: Build[] = [[0.84, 3.5, "stick", 0.24, 0.19, 0, 0.42, 0.42, 0.34, 0.03, "long", "shuffle"], [0.8, 3.1, "ball", 0.52, 0.44, 0.5, 0.16, 0.36, 0.24, 0.05, "round", "waddle"], [1, 4.7, "stick", 0.21, 0.17, 0, 0.2, 0.44, 0.43, 0.03, "egg", "limp"], [0.72, 2.8, "pear", 0.46, 0.4, 0.2, 0.52, 0.42, 0.24, 0.045, "wide", "shuffle"]];
const CHILD: Build[] = [[0.6, 2.7, "bean", 0.32, 0.25, 0, 0, 0.32, 0.28, 0.048, "round", "bouncy"], [0.52, 2.3, "ball", 0.48, 0.4, 0.3, 0, 0.3, 0.2, 0.06, "wide", "waddle"], [0.7, 3.3, "stick", 0.2, 0.16, 0, 0, 0.38, 0.38, 0.032, "egg", "bouncy"], [0.56, 2.5, "pear", 0.38, 0.31, 0.1, 0, 0.31, 0.24, 0.05, "heart", "hop"]];
const YOUNG_BY = 1.02;
const some = <T,>(list: readonly T[], n: number): T => list[((n % list.length) + list.length) % list.length];

/** the clothes of the old menus, cut as they are worn in Bangladesh */
function dressed(c: CastFields, col: { top: string; bottom: string; accent: string }): Raw[] {
  const t = c.top ?? "shirt", b = c.bottom ?? "pants", g: Raw[] = [], add = (x: Raw) => g.push(x), women = c.gender === "female";
  const low = () => add(b === "lungi" ? { what: "lungi", slot: "bottom", shape: "wrap", color: col.bottom, length: 0.88, flare: 0.12, pattern: "checks" } : b === "skirt" ? { what: "skirt", slot: "bottom", shape: "flared", color: col.bottom, length: women && c.age !== "child" ? 0.85 : 0.5, flare: 0.45 } : b === "shorts" ? { what: "shorts", slot: "bottom", shape: "loose", color: col.bottom, length: 0.42 } : b === "salwar" ? { what: "salwar trousers", slot: "bottom", shape: "loose", color: col.bottom, length: 0.93, flare: 0.3 } : { what: b === "jeans" ? "jeans" : "trousers", slot: "bottom", shape: "fitted", color: b === "jeans" ? "#3b5a7d" : col.bottom, length: 0.95 });
  switch (t) {
    case "saree": add({ what: "blouse", slot: "top", shape: "fitted", color: col.accent, length: 0 }); add({ what: "sari", slot: "full", shape: "wrap", color: col.top, color2: col.accent, pattern: "border", length: 0.93, flare: 0.22, sleeve: 0 }); add({ what: "sari end", slot: "drape", shape: "wrap", color: col.top, color2: col.accent }); return g;
    case "panjabi": low(); add({ what: "long panjabi", slot: "top", shape: "loose", color: col.top, length: 0.55, flare: 0.12 }); break;
    case "kurta": low(); add({ what: "short kurta", slot: "top", shape: "loose", color: col.top, length: 0.3, flare: 0.15 }); break;
    case "kameez": add({ what: "salwar trousers", slot: "bottom", shape: "loose", color: col.bottom, length: 0.93, flare: 0.25 }); add({ what: "kameez", slot: "top", shape: "flared", color: col.top, length: 0.6, flare: 0.35 }); add({ what: "orna", slot: "drape", shape: "wrap", color: col.accent }); break;
    case "dress": add({ what: "frock", slot: "full", shape: "flared", color: col.top, length: c.age === "child" ? 0.52 : 0.72, flare: 0.6 }); break;
    case "suit": low(); add({ what: "white shirt", slot: "top", shape: "fitted", color: "#f1ece0", length: 0, sleeve: 0 }); add({ what: "suit jacket", slot: "outer", shape: "fitted", color: col.top, length: 0.18 }); break;
    case "uniform": low(); add({ what: c.age === "child" ? "school shirt" : "uniform shirt", slot: "top", shape: "fitted", color: col.top, length: 0.05 }); add({ what: "belt", slot: "waist", color: "#2c211b" }); break;
    case "hoodie": low(); add({ what: "hoodie", slot: "top", shape: "loose", color: col.top, length: 0.12 }); break;
    case "tshirt": low(); add({ what: "t-shirt", slot: "top", shape: "fitted", color: col.top, length: 0.06 }); break;
    default: low(); add({ what: "shirt", slot: "top", shape: "loose", color: col.top, length: 0.1 });
  }
  if (c.outer) add({ what: "open jacket", slot: "outer", shape: "loose", color: c.outer, length: 0.15 });
  return g;
}

/** One person from the old fields. `turn` is their place in the cast: it walks round the builds, so neighbours differ. */
export function personRecipe(c: CastFields, turn = 0, seed = hashOf(`${c.id}|${c.name ?? ""}`)): Recipe {
  const being = beingRecipe(c.look, seed || 1, { female: c.gender === "female" }); if (being) return being;
  const age = c.age ?? "adult", women = c.gender === "female", said = [c.trait, c.look, c.look2?.says, c.voice].filter(Boolean).join(" ").toLowerCase(), list = age === "child" ? CHILD : age === "old" ? OLD : women ? WOMEN : MEN;
  // the words choose the build where they say one; else their place in the cast does
  const wants = /\b(fat|stout|plump|round|heavy|chubby)\b|মোটা|গোলগাল|পেটুক|খেতে ভালো/.test(said) || c.build === "stout" ? "ball" : /\b(thin|skinny|lean|lanky|slim)\b|রোগা|চিকন|লম্বা/.test(said) || c.build === "slim" ? "stick" : /\b(strong|huge|broad|muscular|wrestler)\b|শক্তিশালী|পালোয়ান|জোয়ান/.test(said) ? "triangle" : "";
  const found = wants ? list.findIndex((b) => b[2] === wants) : -1, B = found >= 0 ? list[found] : some(list, turn + (seed % 2));
  const w = (k: string, by: number) => 1 + (((hashOf(`${seed}:${k}`) % 1000) / 500) - 1) * by, L = c.look2, figure = c.figure as { height?: unknown; build?: unknown } | undefined;
  const height = L && Math.abs(L.height - 1) > 0.04 && age !== "child" ? mix(B[0], L.height, 0.5) : B[0], fat = L ? 1 + L.weight * 0.28 : figure?.build === "stout" ? 1.2 : figure?.build === "slim" ? 0.84 : 1;
  const col = { top: c.topColor ?? L?.top.color ?? some(CLOTHES, turn * 3 + (seed % 3)), bottom: c.bottomColor ?? L?.bottom?.color ?? some(LOWER, turn + seed), accent: some(CLOTHES, turn * 3 + 4 + (seed % 3)) };
  const worn = wornIn([c.look, L?.says].filter(Boolean).join(" ")), has = (x: string) => (c.extras ?? []).includes(x), hs = c.hair ?? "short", grey = age === "old" || hs === "grey";
  const garments = dressed(c, col), carried: Raw[] = [];
  const over = (g: Raw) => { if (!garments.some((q) => q.slot === g.slot && (g.slot === "head" || g.slot === "full"))) garments.push(g); };
  if (hs === "cap") over({ what: /tupi|টুপি|imam|ইমাম|হুজুর|prayer/.test(said) || age === "old" ? "tupi" : "cap", slot: "head", shape: age === "old" ? "tube" : "cap", color: age === "old" ? "#f6f1e4" : col.accent });
  if (hs === "hijab") over({ what: "hijab", slot: "head", shape: "wrap", color: col.accent }); if (hs === "turban") over({ what: "turban", slot: "head", shape: "wrap", color: col.accent });
  if (has("tie")) over({ what: "tie", slot: "neck", color: "#a83232" }); if (has("scarf") && !["kameez", "saree"].includes(c.top ?? "")) over({ what: women ? "scarf" : "gamcha", slot: "neck", shape: "loose", color: col.accent, length: 0.42 });
  for (const g of worn.garments) if (!["top", "bottom", "full"].includes(g.slot as string)) over(g);
  if (has("bag")) carried.push(age === "child" || !women ? { what: "school bag", at: "back", color: col.accent, size: 0.3 } : { what: "handbag", at: "grasper2", color: "#7a4a34", size: 0.2 });
  for (const q of worn.carried) if (!carried.length) carried.push(q);
  // the look says it in words where the menus have none: whose hair it is, how big somebody is, a witch
  const look = [c.look, L?.says].filter(Boolean).join(" ").toLowerCase(), worded = hs === "hijab" || hs === "turban" || hs === "cap" ? undefined : /\bbun\b|খোঁপা/.test(look) ? "bun" : /\bbraid|\bplait|বেণী|বেণি/.test(look) ? "braid" : /ponytail/.test(look) ? "ponytail" : /\bbald\b|টাক মাথা/.test(look) ? (age === "old" ? "fringe-bald" : "bald") : /\bcurly|কোঁকড়া/.test(look) ? "curly" : /\bspiky|messy|tousled/.test(look) ? "spiky" : /side[- ]part/.test(look) ? "side-part" : /\bbob\b/.test(look) ? "bob" : /\bafro\b/.test(look) ? "afro" : /shaved|buzz|crew ?cut|cropped/.test(look) ? "crop" : /\blong\b[^,.]*hair/.test(look) ? "long" : /thinning|balding|receding/.test(look) ? "fringe-bald" : undefined, lush = /\b(?:huge|giant|enormous|big|wild)\s(?:\w+\s){0,2}(?:bun|hair|braid|afro|curls)\b/.test(look), size = /\b(?:tiny|very short|little)\s(?:\w+\s){0,2}(?:man|woman|lady|witch|granny|grandma|girl|boy|person)\b|খুদে|বেঁটে/.test(look) ? 0.84 : /\b(?:giant|very tall|towering)\b|দৈত্যের মতো/.test(look) ? 1.14 : 1, witch = /\bwitch\b|ডাইনি/.test(look);
  const style = worded ?? (hs === "bald" ? (age === "old" ? "fringe-bald" : "bald") : hs === "cap" || hs === "hijab" || hs === "turban" ? (hs === "hijab" ? "none" : "crop") : hs === "bun" ? "bun" : hs === "bob" ? "bob" : hs === "long" ? (women ? some(["long", "braid", "ponytail"], turn + seed) : "mop") : women ? some(["bun", "braid", "bob", "long"], turn + seed) : age === "old" ? some(["fringe-bald", "short", "side-part"], turn) : some(["short", "spiky", "side-part", "curly", "crop", "mop"], turn + (seed % 2)));
  const dyed = /\b(jet black|black|dark brown|brown|red|ginger|blond\w*|golden|white|silver|grey|gray)(?: \w+)? (?:hair|beard)\b/.exec(said)?.[1], hairColour = dyed && !c.hairColor ? (/black/.test(dyed) ? "#1f1a1a" : /brown/.test(dyed) ? "#4a2f20" : /red|ginger/.test(dyed) ? "#8a4022" : /blond|gold/.test(dyed) ? "#c9a052" : /white|silver/.test(dyed) ? "#ece8de" : "#9a9790") : c.hairColor && !(grey && c.hairColor === "#1f1612") ? c.hairColor : grey ? "#e6e1d6" : some(["#1f1612", "#2b1b14", "#3b2618"], seed), beard = has("beard") || /\bbeard|দাড়ি/.test(said), strong = /angry|strict|stern|রাগী|কড়া|boss/.test(said), shy = /shy|lonely|scared|afraid|nervous|লাজুক|ভয়|ভীতু/.test(said), sly = /greed|sly|cunning|লোভী|চালাক|ধূর্ত/.test(said), glad = /cheer|happy|funny|playful|হাসি|মজা|খুশি/.test(said);
  const nose = some(["button", "long", "wide", "small", "hook"], turn + (seed % 3)), sig = signatureOf(garments, carried, { style, beard, B, glasses: has("glasses") || worn.glasses });
  const raw: Raw = {
    seed: seed || 1, says: c.look || L?.says || [age, women ? "woman" : "man", c.trait].filter(Boolean).join(", "), plan: "biped", height: height * size * (age === "young" ? YOUNG_BY : 1) * w("h", 0.03), heads: B[1] * w("k", 0.04),
    torso: { shape: B[2], width: B[3] * fat * w("w", 0.06), depth: B[4] * fat, belly: B[5], hunch: clamp(Math.max(B[6], witch ? 0.34 : 0) + (shy ? 0.1 : 0), -0.2, 0.7), neck: B[2] === "ball" ? 0.02 : 0.05 },
    arms: { length: B[7], thick: B[9] * (B[2] === "triangle" ? 1.2 : 0.9), hand: B[2] === "triangle" ? 1.3 : 1.05 }, legs: { length: B[8], thick: B[9] },
    head: { shape: B[10], jaw: women ? 0.35 : B[10] === "square" ? 1.1 : 0.6, chin: women ? 0.25 : 0.45 },
    face: { eyes: { size: age === "child" ? 0.25 : /glow/.test(look) ? 0.25 : women ? 0.2 : some([0.16, 0.13, 0.19], turn), gap: 0.42, y: 0.05, lid: sly ? 0.4 : /glow/.test(look) ? 0.12 : age === "old" ? 0.3 : 0.1, kind: some(["round", "oval", "almond"], turn + seed), glasses: has("glasses") || worn.glasses ? "round" : "" }, nose: { kind: age === "child" ? "small" : witch ? "hook" : nose, size: age === "child" ? 0.13 : witch ? 0.34 : women ? 0.16 : 0.24 }, mouth: { kind: strong ? "frown" : glad ? "smile" : some(["smile", "line", "smile"], turn), width: 0.36 }, brows: { kind: women || age === "child" ? "thin" : some(["thick", "bushy", "thin"], turn), tilt: strong ? 0.6 : shy ? -0.5 : sly ? 0.3 : 0 }, beard: { kind: /stubble|unshaven/.test(said) ? "stubble" : /goatee/.test(said) ? "goatee" : /clean[- ]shaven/.test(said) ? "none" : beard ? (/\b(?:short|trimmed|neat)\b[^,.]*beard/.test(said) ? "short" : /\b(?:long|flowing)\b[^,.]*beard/.test(said) ? "long" : some(["full", "short", "long"], turn + seed)) : "none", length: /very long|to his (?:chest|belly|waist)/.test(said) ? 1.2 : 0.4 }, moustache: { kind: has("moustache") || /moustache|mustache|গোঁফ/.test(said) ? (/walrus|bushy|huge|big/.test(said) ? "walrus" : /curl|handlebar|twirl/.test(said) ? "handlebar" : /\b(?:thin|pencil|small)\b[^,.]*m[ou]+stache/.test(said) ? "thin" : "thick") : beard && !/goatee/.test(said) ? "thick" : "none", width: 0.62 } },
    hair: { style, color: hairColour, volume: lush ? 1.5 : age === "child" ? 0.9 : 0.6, length: 0.35 }, colors: { skin: c.skin ?? L?.skin ?? some(SKINS, seed + turn) }, garments: clothedAsSaid([...garments, ...(age === "child" && !c.look2?.shoes ? [] : [{ what: "sandals", slot: "feet", color: L?.shoes ?? "#4a3426", length: 0 }])], [c.look, L?.says].find((x) => typeof x === "string" && x) ?? ""), carried,
    signature: sig, exaggeration: { trait: B[2] === "ball" ? "a round body on short legs" : B[2] === "stick" ? "long and thin as a reed" : B[2] === "triangle" ? "shoulders wider than a door" : "a big soft lower half", amount: 0.5 },
    movement: { walk: B[11], idle: shy ? "fidget" : age === "child" ? "bob" : "breathe", speed: age === "old" ? 0.75 : age === "child" ? 1.25 : 1, weight: B[2] === "ball" || B[2] === "triangle" ? 0.8 : 0.4, talk: strong ? "stiff" : shy ? "shy" : sly ? "sly" : glad ? "big" : age === "old" ? "warm" : "small" },
    culture: { place: "Bangladesh", era: "today" },
  };
  return readRecipe(raw)!;
}
/** the one thing seen in the outline that says who this is */
function signatureOf(g: Raw[], c: Raw[], o: { style: string; beard: boolean; B: Build; glasses: boolean }): Raw {
  const hat = g.find((q) => q.slot === "head"); if (hat) return { what: String(hat.what), at: "top" }; if (c[0]) return { what: String(c[0].what), at: c[0].at === "back" ? "back" : "grasper" };
  if (o.beard) return { what: "a long beard", at: "face" }; if (["bun", "braid", "ponytail", "curly", "spiky", "mop"].includes(o.style)) return { what: `${o.style} hair`, at: "top" }; if (o.B[6] > 0.3) return { what: "a bent back", at: "back" };
  if (o.B[2] === "ball" || o.B[2] === "pear") return { what: "a round belly", at: "belly" }; return { what: o.B[2] === "triangle" ? "broad shoulders" : "a thin tall body", at: "chest" };
}

/** One member of a cast from its fields: a person, an animal or a creature. */
export function fieldsRecipe(c: CastFields, turn = 0): Recipe {
  const seed = hashOf(`${c.id}|${c.name ?? ""}`);
  if (c.kind !== "creature") return personRecipe(c, turn, seed);
  const said = [c.look, c.id.replace(/[-_\d]+/g, " "), c.name].filter(Boolean).join(" ");
  return creatureRecipe(said, seed, { female: c.gender === "female" }) ?? (/woman|lady|man\b|girl|boy|মেয়ে|মহিলা|লোক/i.test(said) ? personRecipe({ ...c, hair: c.hair ?? (c.gender === "female" ? "long" : "short"), top: c.top ?? (c.gender === "female" ? "dress" : "panjabi") }, turn, seed) : objectRecipe(said, seed));
}
/** A whole cast from its fields, without any AI: everybody's body, put right and told apart. */
export function castFromFields(cast: readonly CastFields[]): Map<string, Apart> {
  const turns = new Map<string, number>();
  return castApart(cast.map((c) => { const k = c.kind === "creature" ? "creature" : `${c.age}|${c.age === "adult" || c.age === "young" ? c.gender : ""}`, n = turns.get(k) ?? 0; turns.set(k, n + 1); return { id: c.id, recipe: fieldsRecipe(c, n) }; }));
}

/** what a designed thing is, as a recipe: an animal, a creature, or an object with a face. Its height stays the thing's own */
export function thingRecipe(t: Pick<Thing, "id" | "what"> & Partial<Pick<Thing, "look" | "height" | "creature" | "parts">>): Recipe {
  const words = (t.creature as { words?: string } | undefined)?.words ?? "", name = `${t.what ?? ""} ${t.id.replace(/[-_\d]+/g, " ")} ${words}`.trim(), seed = hashOf(t.id), own = t.parts?.find((p) => p.role === "body")?.color, h = t.height && t.height !== 1 ? t.height : undefined;
  const r = creatureRecipe(name, seed) ?? objectRecipe(name, seed, h ?? 0.6, own);
  return h ? { ...r, height: clamp(h, 0.12, 3) } : r;
}
const kept = new WeakMap<object, Recipe>();
/** The body of anybody or anything alive in a reel: the designed recipe, else one made from what is known. Always the same one, always put right. */
export function recipeOf(who: Character | Thing, turn = 0): Recipe {
  const had = kept.get(who); if (had) return had;
  const r = repairRecipe(who.recipe ?? ("age" in who ? personRecipe(who as Character, turn) : thingRecipe(who as Thing))).recipe;
  kept.set(who, r); return r;
}
/** the art style whose bodies a reel wears, in a style that has a row */
export type InStyle = { template?: string | null };
/** the style whose bodies a reel wears */
export const styleOf = (t: InStyle): BodyStyle | undefined => (t.template && Object.prototype.hasOwnProperty.call(BODY_ROWS, t.template) ? (t.template as BodyStyle) : undefined);
/** One recipe in the reel's own proportions. The one seam: nothing else in the app folds a recipe. The same recipe comes back for an animal or a thing. */
export function inStyle(t: InStyle, r: Recipe, cast?: CastWords): Recipe { const s = styleOf(t); if (!s) return r; try { return bodyFor(s, r, whoIs(r, cast)); } catch { return r; } }
const casts = new WeakMap<object, Map<string, Recipe>>(), folded = new WeakMap<Map<string, Recipe>, Map<string, Map<string, Recipe>>>();
/**
 * Everybody in a reel by id, for a style's stage: the designed bodies as they are; when some are missing (an older
 * reel), those are made from their fields and told apart from the rest. `alive` are the things that act.
 */
export function recipesOf(t: { characters?: readonly Character[] | null; things?: readonly Thing[] | null } & InStyle, alive: (x: Thing) => boolean = (x) => !!(x.recipe || x.creature || x.voice)): Map<string, Recipe> {
  const key = (t.characters ?? t.things ?? t) as object, had = casts.get(key), things = (t.things ?? []).filter(alive); if (had && things.every((x) => had.has(x.id))) return worn(t, had);
  const people = t.characters ?? [], turns = new Map<string, number>(), all = [...people.map((c) => { const k = `${c.age}|${c.gender}`, n = turns.get(k) ?? 0; turns.set(k, n + 1); return { id: c.id, recipe: c.recipe ?? personRecipe(c, n), own: !!c.recipe }; }), ...things.map((x) => ({ id: x.id, recipe: x.recipe ?? thingRecipe(x), own: !!x.recipe }))];
  const out = all.every((q) => q.own) ? new Map(all.map((q) => [q.id, repairRecipe(q.recipe).recipe])) : new Map([...castApart([...all].sort((a, b) => Number(b.own) - Number(a.own)))].map(([id, v]) => [id, all.find((q) => q.id === id)!.own ? repairRecipe(all.find((q) => q.id === id)!.recipe).recipe : v.recipe]));
  casts.set(key, out); return worn(t, out);
}
/** a cast put right and told apart, in the reel's own proportions: kept, so every frame gets the same objects */
function worn(t: { characters?: readonly Character[] | null } & InStyle, cast: Map<string, Recipe>): Map<string, Recipe> {
  const s = styleOf(t); if (!s) return cast;
  let m = folded.get(cast); if (!m) folded.set(cast, (m = new Map())); let q = m.get(s);
  if (!q) { const who = new Map((t.characters ?? []).map((c) => [c.id, c])); m.set(s, (q = new Map([...cast].map(([id, r]) => [id, inStyle(t, r, who.get(id))])))); }
  return q;
}
