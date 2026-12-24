import { presetFor, VOICE_PRESETS } from "../../../lib/voice/presets";
import { ERA_YEARS } from "../../kit/era";
import { hash32, rand } from "../../stage/seed";
import { ARCHETYPE_BY_ID, type Archetype } from "./archetype";
import { FAMILIES, HAIR, isHex, mix, NEUTRAL, SKIN_BD, SKIN_WORLD, UNIFORM, hueOf, type Family } from "./colour";
import { COSTUMES, COSTUME_BY_ID, costumeFits, type CostumeRow, type GarmentRow, type Role } from "./costume";
import { HAIR_INFO, HEADWEAR_INFO } from "./hair";
import { matchArchetype, readText, type Reading } from "./read";
import { AGE_BANDS, type AgeBand, type BackItem, type Wear, type Brows, type CastOpts, type Eyes, type FaceKit, type FaceShape, type FacialHair, type Garment, type Gender, type Glasses, type HairStyle, type Headwear, type LookRecord, type Makeup, type Nose, type Signature } from "./types";

/**
 * castLook: a character description (English or Bangla) → a composed LookRecord. Pure and deterministic: the same
 * text, seed, era, culture and `used` cast always give the same person.
 *
 * How a person is composed:
 *  1. the text is read (read.ts): gender, age, the archetype, what the writer named, the respect gates;
 *  2. the facts the reel already fixed (gender, age) win over the text;
 *  3. the seeded picker draws up to `tries` candidates inside the archetype's ranges (costume for the era and
 *     culture, hair, headwear, face kit, body, colours) and keeps the first that is DISTINCT from everybody in
 *     `used` (03 §7.3: two of four levers; hero against villain, silhouette, colour and head all differ), else the least alike.
 * Skin comes from the person's own seed only (rule 9). Religious dress and marks appear only when the text names
 * them (03 §2.1), never on a villain (rule 8). Children get no make-up, no facial hair, no villain dress (rule 22).
 */
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const r2 = (v: number) => Math.round(v * 100) / 100;
type Rnd = (salt: string) => number;
const pickOf = <T>(list: readonly T[], u: number): T => list[Math.min(list.length - 1, Math.floor(u * list.length))];

// ───────────── era and culture ─────────────
const WORLD_CULTURE_OF: Record<string, string> = {
  feudal_japan: "east_asia", ancient_china: "east_asia", abbasid_court: "arab", wild_west: "americas", us_1950s: "americas",
  medieval_europe: "europe", viking: "europe", rome: "europe", classical_greece: "europe", victorian: "europe", world_wars: "europe", jazz_noir: "europe",
  mughal_court: "south_asia", sultanate_mughal: "south_asia", ancient_india: "south_asia",
};
export function yearOf(era?: string, year?: number): { era: string; year: number } {
  const key = typeof era === "string" ? era.trim().toLowerCase().replace(/[\s-]+/g, "_") : "";
  if (typeof year === "number" && Number.isFinite(year)) return { era: key || "now", year: Math.round(clamp(year, -3000, 9999)) };
  const asNum = Number(key);
  if (key && Number.isFinite(asNum) && /^-?\d{1,4}$/.test(key)) return { era: "now", year: asNum };
  const r = key ? ERA_YEARS[key] : undefined;
  if (r) return { era: key, year: r.to > 2100 ? Math.min(r.to, r.from + 60) : r.from === r.to ? r.from : Math.round((r.from + Math.min(r.to, 2026)) / 2) };
  // eras without years (folk tales) dress timelessly, as the village was
  if (key === "folk_timeless") return { era: key, year: 1800 };
  if (key === "post_apocalypse") return { era: key, year: 2100 };
  return { era: key || "now", year: 2025 };
}
const cultureOf = (culture: unknown, era: string): string => {
  const c = typeof culture === "string" ? culture.trim().toLowerCase().replace(/[\s-]+/g, "_") : "";
  if (c === "bangla" || c === "bangladesh" || c === "bn") return "bd";
  return c || WORLD_CULTURE_OF[era] || "bd";
};
const cultureOk = (row: CostumeRow, culture: string) => row.culture === culture || row.culture === "global" || (culture === "bd" && row.culture === "south_asia") || (culture === "south_asia" && row.culture === "bd") || (row.culture === "europe" && ["europe", "americas", "global"].includes(culture)) || (culture === "global" && row.status !== "draft");

// ───────────── reading the given facts ─────────────
const givenGender = (v: unknown): Gender | undefined => (v === "male" || v === "female" ? v : undefined);
/** the reel's four ages, refined by what the text says (a "young" teen is still a minor) */
function bandOf(given: unknown, read: AgeBand | undefined, a: Archetype): AgeBand {
  if (typeof given === "string" && (AGE_BANDS as readonly string[]).includes(given)) {
    if (given === "child") return read === "teen" ? "teen" : "child";
    if (given === "young") return read === "teen" ? "teen" : "young";
    if (given === "adult") return read === "middle" ? "middle" : a.ages.includes("middle") && !a.ages.includes("adult") ? "middle" : "adult";
    return given as AgeBand;
  }
  return read ?? a.ages[0];
}
const toVoiceAge = (b: AgeBand): LookRecord["voice"]["age"] => (b === "middle" ? "adult" : b);

// ───────────── colours ─────────────
type Paint = { own: string; second: string; uniform: string; faded: string; accent: string };
function paintFor(family: Family, rnd: Rnd, avoid: Set<string>, want?: string, uniform?: readonly string[]): Paint {
  const list = FAMILIES[family] ?? FAMILIES.earth;
  const start = Math.floor(rnd("colour") * list.length);
  let own = want && isHex(want) ? want : list[start];
  if (!want) for (let i = 0; i < list.length; i++) { const c = list[(start + i) % list.length]; if (!avoid.has(hueOf(c))) { own = c; break; } }
  const second = list.find((c, i) => hueOf(c) !== hueOf(own) && i >= (start + 1) % list.length) ?? list.find((c) => hueOf(c) !== hueOf(own)) ?? NEUTRAL.cream;
  return { own, second, uniform: uniform?.length ? pickOf(uniform, rnd("uniform")) : own, faded: pickOf(FAMILIES.faded, rnd("faded")), accent: family === "dark" ? pickOf([NEUTRAL.red, NEUTRAL.gold, "#7b2d8b"], rnd("accent")) : NEUTRAL.gold };
}
function roleHex(role: Role, p: Paint): string {
  switch (role) {
    case "own": return p.own; case "second": return p.second; case "light": return NEUTRAL.white; case "cream": return NEUTRAL.cream;
    case "dark": return NEUTRAL.charcoal; case "trouser": return pickOf([NEUTRAL.charcoal, NEUTRAL.brownTrouser, "#4a5560"], (p.own.charCodeAt(2) % 7) / 7); case "denim": return NEUTRAL.denim;
    case "khaki": return NEUTRAL.khaki; case "gold": return NEUTRAL.gold; case "steel": return NEUTRAL.steel; case "uniform": return p.uniform; case "faded": return p.faded;
    default: return isHex(role) ? role : p.own;
  }
}
const garmentOf = (g: GarmentRow, p: Paint): Garment => {
  const color = roleHex(g.color, p);
  let color2 = g.color2 ? roleHex(g.color2, p) : undefined;
  // a pattern in its own colour disappears: give it a lighter or darker version
  if (color2 && color2 === color) color2 = mix(color, hueOf(color) === "light" ? "#000000" : "#ffffff", 0.45);
  return { color, ...(color2 ? { color2 } : {}), pattern: g.pattern, length: g.length, ...(g.sleeves ? { sleeves: g.sleeves } : {}), cut: g.cut };
};
/** which garment a viewer reads as theirs: the top, unless it is only a blouse over a sari or a short shirt over a skirt */
export const mainGarmentOf = (top: Garment, bottom?: Garment): "top" | "bottom" => (bottom && (top.length === "chest" || (top.length === "waist" && (bottom.cut === "draped" || bottom.cut === "flared")) || (top.color === NEUTRAL.white && bottom.color !== NEUTRAL.white && top.length !== "knee" && top.length !== "ankle")) ? "bottom" : "top");

function headwearColours(id: Headwear, p: Paint, costume: CostumeRow, rnd: Rnd): { color: string; color2?: string } {
  switch (id) {
    case "tupi": return { color: NEUTRAL.white };
    case "jinnah_cap": return { color: "#3a3330" };
    case "hijab": case "orna_head": return { color: costume.top.color === "own" ? p.second : p.own };
    case "burqa_hood": return { color: p.own };
    case "anchal_head": return { color: p.own, color2: NEUTRAL.gold };
    case "gamcha_head": { const g = pickOf(["#c9302c", "#2f6f9f", "#2e8b57", "#d97a1c"], rnd("gamcha")); return { color: g, color2: NEUTRAL.white }; }
    case "mathal": case "cone_hat": case "head_basket": return { color: "#c9a45c" };
    case "police_cap": return { color: p.uniform };
    case "beret": return { color: costume.uniform === "army" ? "#6b2d2d" : p.uniform };
    case "helmet": return { color: costume.uniform === "army" ? p.uniform : NEUTRAL.steel };
    case "hard_hat": return { color: pickOf(["#f2c81e", "#ef7d22", "#f7f5ef"], rnd("hardhat")) };
    case "turban": return { color: pickOf([NEUTRAL.cream, "#d4a12a", "#b5483a", NEUTRAL.white], rnd("turban")), color2: "#c9302c" };
    case "crown": case "tiara": return { color: NEUTRAL.gold, color2: "#c9302c" };
    case "nurse_cap": case "mob_cap": return { color: NEUTRAL.white, color2: p.own };
    case "space_helmet": return { color: "#c9d6e3" };
    case "knight_helm": return { color: NEUTRAL.steel };
    case "ghutra": return { color: NEUTRAL.white };
    case "flower_crown": return { color: "#f2a516", color2: "#f4f0e4" };
    case "cowboy_hat": case "fedora": case "pith_helmet": return { color: id === "pith_helmet" ? "#e9e2cf" : pickOf(["#7a5230", "#5a4a3f", "#3b3f52", "#b7a57a"], rnd("hat")) };
    case "top_hat": return { color: NEUTRAL.black, color2: p.own };
    case "wizard_hat": return { color: p.own, color2: NEUTRAL.gold };
    default: return { color: p.second, color2: NEUTRAL.white };
  }
}

// ───────────── signature and the distinctness rule (03 §7.3) ─────────────
const heightBand = (h: number, age: AgeBand) => (age === "child" ? "kid" : h < 0.93 ? "short" : h > 1.05 ? "tall" : "mid");
const buildOf = (w: number) => (w <= -0.3 ? "slim" : w >= 0.35 ? "stout" : "average") as LookRecord["body"]["build"];
const ageGroup = (a: AgeBand) => (a === "adult" || a === "middle" ? "adult" : a);
export function signatureOf(l: Pick<LookRecord, "body" | "age" | "costume" | "colour" | "hair" | "headwear">): Signature {
  const hw = HEADWEAR_INFO[l.headwear.id]?.outline;
  return { silhouette: `${heightBand(l.body.height, l.age)}|${l.body.build}|${l.costume.silhouette}`, colour: hueOf(l.colour), head: hw || HAIR_INFO[l.hair.style]?.outline || l.hair.style, age: ageGroup(l.age) };
}
/** Which levers two people differ on, how many the rule needs, and whether it holds. */
export function distinctness(a: Pick<LookRecord, "signature" | "side">, b: Pick<LookRecord, "signature" | "side">): { differ: string[]; need: number; ok: boolean } {
  const s = a.signature, t = b.signature;
  // silhouette differs when any part of it (height band, build, garment) does
  const differ = [s.silhouette !== t.silhouette ? "silhouette" : "", s.colour !== t.colour ? "colour" : "", s.head !== t.head ? "head" : "", s.age !== t.age ? "age" : ""].filter(Boolean);
  // hero against villain: every lever a viewer can see in one frame (silhouette, colour, head); age may match
  const opposed = (a.side === "good" && b.side === "bad") || (a.side === "bad" && b.side === "good");
  const need = opposed ? 3 : 2;
  return { differ, need, ok: opposed ? ["silhouette", "colour", "head"].every((x) => differ.includes(x)) : differ.length >= need };
}
/** every pair in a cast that reads too alike */
export function lookClashes(cast: readonly LookRecord[]): { a: string; b: string; differ: string[]; need: number }[] {
  const out: { a: string; b: string; differ: string[]; need: number }[] = [];
  for (let i = 0; i < cast.length; i++) for (let j = i + 1; j < cast.length; j++) { const d = distinctness(cast[i], cast[j]); if (!d.ok) out.push({ a: cast[i].id, b: cast[j].id, differ: d.differ, need: d.need }); }
  return out;
}

// ───────────── one candidate ─────────────
const GENRE = new Set(["king_robe", "queen_gown", "prince", "princess", "wizard_robe", "witch_robe", "jinn_robe", "angel", "superhero", "astronaut", "petni_white", "armour_lite", "pirate", "space_jumpsuit"]);
/** everyday clothes that belong to one period: what an ordinary person of that time wore (never a uniform or a role) */
const ERA_EVERYDAY = new Set(["bellbottom", "safari_suit", "baggy_y2k", "dhoti_panjabi", "babu_colonial", "jama_mughal", "peshwaz", "tunic_medieval", "toga", "victorian_suit", "victorian_dress", "kurti_jeans", "space_jumpsuit", "lungi_kaachha", "saree_tucked"]);
/** what an ordinary person wears in a country that is not named, or not Bangladesh: no uniform, nothing for one weather or one sport */
const ANY_EVERYDAY = new Set(["tshirt_jeans", "tshirt_shorts", "check_shirt_pant", "shirt_pant", "hoodie_jeans", "dress_modern", "cardigan_trousers", "blouse_skirt", "jumper_jeans", "polo_chinos", "leggings_top", "sundress", "farm_jeans", "tracksuit"]);
const ORDINARY = new Set(["everyman", "everywoman", "hero", "heroine", "sidekick", "uncle", "aunt", "father", "mother", "sibling_brother", "sibling_sister", "college_student", "teen", "clerk"]);
const RELIGIOUS_FACE: FacialHair[] = ["beard_long"];
const DEFAULT_HAIR: Record<Gender, Partial<Record<AgeBand, HairStyle[]>>> = {
  male: { child: ["bowl", "messy", "crew", "curly"], teen: ["spiky", "side_part", "fade", "curly"], old: ["white_thin", "bald_sides", "receding", "bald"] },
  female: { child: ["pigtails", "two_plaits", "bob", "ponytail"], teen: ["ponytail", "loose_long", "long_braid", "bob"], old: ["grey_bun", "white_thin"] },
};
const ADULT_HAIR: Record<Gender, HairStyle[]> = { male: ["side_part", "crew", "curly", "receding", "fade", "slick_back"], female: ["bun", "long_braid", "loose_long", "ponytail", "bob"] };
const ERA_HAIR = (year: number, g: Gender): HairStyle[] => (g === "male" ? (year >= 1968 && year <= 1982 ? ["puffed_70s"] : year >= 1983 && year <= 1992 ? ["mullet_80s"] : year >= 1999 && year <= 2010 ? ["gel_spiky"] : []) : []);

type Ctx = { eraGiven: boolean; r: Reading; a: Archetype; gender: Gender; age: AgeBand; minor: boolean; era: string; year: number; culture: string; id: string; seedKey: number; notes: string[]; side: LookRecord["side"]; avoidHues: Set<string>; wear?: Wear };

/** Costumes for clothes the script named: rows with that top, best first by the role's own, the right bottom and the time. */
function dressedAs(c: Ctx, rnd: Rnd): CostumeRow | undefined {
  const w = c.wear; if (!w?.top) return undefined;
  const own = new Set(c.a.costumes[c.gender] ?? []), has = (x: string) => !!w.extras?.includes(x);
  const score = (r: CostumeRow) => (r.old.bottom === w.bottom ? 5 : 0) + (own.has(r.id) ? 4 : 0) + (c.r.wants.costume === r.id ? 6 : 0) + (r.culture === c.culture ? 1 : 0) + (c.year >= r.years[0] && c.year <= r.years[1] ? 2 : 0)
    + (r.id === "office_tie" ? (has("tie") ? 8 : -6) : 0) + (r.religious ? -4 : 0) + (/doctor_coat|lab_coat|lawyer|trench|army|police|gaye_holud|petni|rags|muktijoddha/.test(r.id) && !own.has(r.id) && c.r.wants.costume !== r.id ? -5 : 0) + (/^kameez$/.test(w.top!) && r.id === "salwar_kameez" ? 1 : 0);
  const rows = COSTUMES.filter((r) => r.old.top === w.top && (r.who === "any" || r.who === c.gender) && r.ages.includes(c.age) && r.status !== "draft" && !GENRE.has(r.id) && !(r.religious && c.side === "bad"));
  const all = rows.length ? rows : COSTUMES.filter((r) => r.old.top === w.top && (r.who === "any" || r.who === c.gender) && r.status !== "draft" && !GENRE.has(r.id));
  if (!all.length) return undefined;
  const best = Math.max(...all.map(score)), row = pickOf(all.filter((r) => score(r) >= best - 0.5), rnd("wear"));
  // the right top on the wrong legs: the bottom comes from a costume that has it (a panjabi over a lungi)
  if (!w.bottom || row.old.bottom === w.bottom || /^(?:saree|dress)$/.test(w.top)) return row;
  const low = COSTUMES.filter((r) => r.old.bottom === w.bottom && r.bottom && (r.who === "any" || r.who === c.gender) && r.status !== "draft" && (!GENRE.has(r.id) || r.id === "pirate"));
  if (!low.length) return row;
  const d = pickOf(low, rnd("wear_low")), side = w.bottom === "lungi" ? "lungi" : w.bottom === "skirt" ? d.silhouette : row.silhouette;
  return { ...row, bottom: d.id === "pirate" ? { ...d.bottom!, color: "denim" } : d.bottom, silhouette: side, shoes: w.bottom === "lungi" ? "sandal" : row.shoes, old: { top: w.top, bottom: w.bottom } };
}
const WEAR_HAIR = (c: Ctx, hair: string): HairStyle[] => (Object.keys(HAIR_INFO) as HairStyle[]).filter((h) => { const i = HAIR_INFO[h]; return i.old === hair && (i.who === "any" || i.who === c.gender) && (!i.kid || c.minor) && (!i.elder || c.age === "old" || c.age === "middle") && !["wild", "topknot", "puffed_70s", "mullet_80s"].includes(h); });

function chooseCostume(c: Ctx, rnd: Rnd): CostumeRow {
  const who = { gender: c.gender, age: c.age, year: c.year, culture: c.culture };
  const given = dressedAs(c, rnd); if (given) return given;
  const allowReligious = (row: CostumeRow) => !row.religious || c.r.wants.religious.includes(row.id) || ["imam", "fakir"].includes(c.a.id);
  const ok = (row: CostumeRow | undefined): row is CostumeRow => !!row && costumeFits(row, who) && cultureOk(row, c.culture) && allowReligious(row) && !(row.religious && c.side === "bad");
  const asked = c.r.wants.costume ? COSTUME_BY_ID[c.r.wants.costume] : undefined;
  if (asked && ok(asked)) return asked;
  // the role's own clothes: a genre role (a knight, a pirate, a cowboy) keeps its costume when the reel named no era
  // or culture, since a fable is timeless; with an era or culture named, the costume must belong to it
  const okB = (row: CostumeRow): boolean => ok(row);
  const roleOk = (row: CostumeRow | undefined): row is CostumeRow => !!row && (okB(row) || (!c.eraGiven && row.status !== "draft" && costumeFits(row, { ...who, year: Math.max(row.years[0], Math.min(row.years[1], c.year)), culture: row.culture }) && allowReligious(row) && !(row.religious && c.side === "bad")));
  const own = (c.a.costumes[c.gender] ?? []).map((id) => COSTUME_BY_ID[id]).filter(roleOk);
  // an ordinary person in a named era wears that era's own clothes more often than not (a 1978 shirt, a 1971 gamcha)
  if (c.eraGiven && ORDINARY.has(c.a.id)) {
    const eraRows = COSTUMES.filter((row) => ERA_EVERYDAY.has(row.id) && ok(row));
    if (eraRows.length && rnd("era_costume") < 0.65) return pickOf(eraRows, rnd("era_costume_id"));
  }
  if (c.eraGiven && ORDINARY.has(c.a.id) && !["bd", "south_asia"].includes(c.culture)) {
    const rows = COSTUMES.filter((row) => ANY_EVERYDAY.has(row.id) && ok(row));
    if (rows.length) return pickOf(rows, rnd("any_country"));
  }
  // a village person: lungi, sari, tucked cloth before trousers
  if (c.r.wants.village) {
    const rural = own.filter((row) => ["lungi", "saree", "vest"].includes(row.silhouette));
    if (rural.length && rnd("village") < 0.7) return pickOf(rural, rnd("village_id"));
  }
  if (own.length) {
    // the archetype's first costume leads; the rest share the remaining draws (variety inside the role)
    const u = rnd("costume");
    return u < 0.45 ? own[0] : pickOf(own, (u - 0.45) / 0.55);
  }
  // the era or culture has none of the role's own clothes: whatever that time and place wore
  const any = COSTUMES.filter((row) => ok(row) && !row.religious && !GENRE.has(row.id));
  if (any.length) { c.notes.push(`no ${c.a.label} costume for ${c.era} (${c.year}); dressed as ${c.culture === "bd" ? "people of the time" : "people of that time and place"}`); return pickOf(any, rnd("costume_any")); }
  const loose = COSTUMES.filter((row) => (row.who === "any" || row.who === c.gender) && row.ages.includes(c.age) && !row.religious && row.status !== "draft");
  c.notes.push(`no costume fits ${c.era} (${c.year}); kept a timeless one`);
  return loose.length ? pickOf(loose, rnd("costume_loose")) : COSTUME_BY_ID.tshirt_jeans;
}

function chooseHeadwear(c: Ctx, costume: CostumeRow, rnd: Rnd): Headwear {
  const cover = c.wear?.hair;
  if (cover) {
    const w = c.r.wants.headwear;
    if (cover === "hijab") return w === "burqa_hood" ? w : "hijab"; if (cover === "turban") return "turban";
    // a cap: the one the words or the uniform ask for, an old man's cap with panjabi or lungi, else a plain one
    if (cover === "cap") return w && HEADWEAR_INFO[w]?.hides === "top" && w !== "turban" && !(HEADWEAR_INFO[w].religious && c.side === "bad") ? w : costume.uniform ? (costume.headwear ?? []).find((h) => /cap/.test(h)) ?? "cap" : c.age === "old" && c.gender === "male" && (/panjabi|kurta/.test(c.wear?.top ?? "") || c.wear?.bottom === "lungi") ? "jinnah_cap" : "cap";
    return w && !HEADWEAR_INFO[w]?.religious ? w : "none";
  }
  const allowed = (h: Headwear) => !HEADWEAR_INFO[h]?.religious || c.r.wants.religious.includes(h) || costume.religious || c.a.id === "imam";
  let want = c.r.wants.headwear;
  if (want && HEADWEAR_INFO[want]?.religious && c.side === "bad") { c.notes.push(`${want} left off a villain (rule 8: religious dress never marks villainy)`); want = undefined; }
  if (want && allowed(want)) return want;
  const list = (costume.headwear ?? []).filter(allowed);
  if (list.length) {
    const u = rnd("headwear");
    // a lone headwear names the costume (a crown, a wizard's hat, a hijab): always worn; work hats most of the time
    if (list.length === 1) return u < (["gamcha_head", "mob_cap", "hard_hat", "bike_helmet", "mathal", "cone_hat", "head_basket"].includes(list[0]) ? 0.8 : 1) ? list[0] : "none";
    return u < 0.62 ? list[0] : pickOf(list.slice(1), (u - 0.62) / 0.38);
  }
  if (c.a.headwear && rnd("arch_headwear") < c.a.headwear.chance) { const h = pickOf(c.a.headwear.ids.filter(allowed), rnd("arch_headwear_id")); if (h) return h; }
  return "none";
}

function chooseHair(c: Ctx, hw: Headwear, rnd: Rnd): { style: HairStyle; color: string } {
  const fit = (h: HairStyle) => { const i = HAIR_INFO[h]; return !!i && (i.who === "any" || i.who === c.gender) && (!i.kid || c.age === "child" || c.age === "teen") && (!i.elder || c.age === "old" || c.age === "middle"); };
  const said = c.wear?.hair && !["cap", "hijab", "turban"].includes(c.wear.hair) ? c.wear.hair : undefined, asGrey = c.gender === "female" ? "bun" : c.age === "old" ? "grey" : "short";
  // the script's own cut: any style of that kind; "grey" is a colour on an ordinary cut
  const cuts = said ? [...WEAR_HAIR(c, said === "grey" ? asGrey : said), ...(said === "short" && c.gender === "female" && !c.minor ? ["bob" as HairStyle] : []), ...(said === "grey" && c.gender === "male" ? WEAR_HAIR(c, "short").filter((h) => h !== "spiky" && h !== "gel_spiky" && h !== "curly") : [])] : [];
  const wanted = cuts.length ? (c.r.wants.hair && cuts.includes(c.r.wants.hair) ? c.r.wants.hair : pickOf(cuts, rnd("wear_hair"))) : c.r.wants.hair && fit(c.r.wants.hair) ? c.r.wants.hair : undefined;
  const base = (c.a.hair?.[c.gender] ?? []).filter(fit);
  const byAge = (DEFAULT_HAIR[c.gender][c.age] ?? ADULT_HAIR[c.gender]).filter(fit);
  const era = (c.age === "young" || c.age === "teen" || c.age === "adult") ? ERA_HAIR(c.year, c.gender) : [];
  const list = base.length ? base : byAge;
  const u = rnd("hair");
  const style = wanted ?? (era.length && u < 0.4 ? era[0] : pickOf(list, u < 0.4 && era.length ? 0 : u));
  // colour: what was asked, else age, else the culture's spread (black most often in Bangladesh)
  const v = rnd("hair_colour");
  let color: string = said === "grey" ? (v < 0.5 ? HAIR.grey : HAIR.white) : c.r.wants.hairColor ?? (c.age === "old" ? (v < 0.55 ? HAIR.white : v < 0.85 ? HAIR.grey : c.gender === "male" ? HAIR.henna : HAIR.grey) : c.age === "middle" && v < 0.25 ? HAIR.grey : "");
  if (!color) color = c.culture === "bd" || c.culture === "south_asia" ? (v < 0.7 ? HAIR.black : v < 0.92 ? HAIR.darkBrown : HAIR.brown) : pickOf([HAIR.black, HAIR.darkBrown, HAIR.brown, HAIR.blonde, HAIR.auburn, HAIR.black], v);
  if (c.a.id === "influencer" && !c.r.wants.hairColor && v > 0.6) color = HAIR.blonde;
  if (HEADWEAR_INFO[hw]?.hides === "all") return { style: c.gender === "female" ? "bun" : "crew", color };
  return { style, color };
}

function chooseFace(c: Ctx, hairColor: string, rnd: Rnd): FaceKit {
  const f = c.a.face ?? {};
  const adultMan = c.gender === "male" && !c.minor;
  const shape: FaceShape = f.shape?.length ? pickOf(f.shape, rnd("shape")) : pickOf<FaceShape>(["oval", "round", "oval", "square", "long", "round", "heart"], rnd("shape"));
  const eyes: Eyes = c.age === "child" ? "big" : c.age === "old" && rnd("eyes") < 0.55 ? "hooded" : c.side === "bad" && rnd("eyes") < 0.4 ? "beady" : pickOf<Eyes>(["almond", "round", "almond", "sleepy"], rnd("eyes2"));
  const brows: Brows = f.brows?.length ? pickOf(f.brows, rnd("brows")) : c.age === "old" && c.gender === "male" && rnd("brows") < 0.4 ? "bushy_white" : c.minor ? "thin" : pickOf<Brows>(c.gender === "female" ? ["arched", "thin", "straight"] : ["straight", "thick", "thin", "straight"], rnd("brows2"));
  const nose: Nose = c.age === "child" ? "button" : f.nose?.length ? pickOf(f.nose, rnd("nose")) : pickOf<Nose>(["straight", "button", "broad", "straight", "long", "straight"], rnd("nose"));
  let facialHair: FacialHair = "clean";
  if (adultMan) {
    const list = f.facialHair?.length ? f.facialHair : (["clean", "clean", "moustache_thin", "moustache_thick", "stubble", "beard_short", "clean"] as FacialHair[]);
    facialHair = c.r.wants.facialHair ?? pickOf(list, rnd("facial"));
    if (RELIGIOUS_FACE.includes(facialHair) && !c.r.wants.religious.includes(facialHair) && !(f.facialHair ?? []).includes(facialHair)) facialHair = "beard_short";
    if (facialHair === "beard_long" && c.side === "bad") { facialHair = "goatee"; c.notes.push("a long beard without moustache left off a villain (rule 8)"); }
  } else if (c.r.wants.facialHair && c.r.wants.facialHair !== "clean") c.notes.push(c.minor ? "no facial hair on a child (rule 22)" : "facial hair asked for a woman: left off");
  // the script lists what is on the face: what it leaves out is not there
  if (c.wear?.extras && adultMan) {
    const x = c.wear.extras, m = x.includes("moustache"), b = x.includes("beard");
    if (b && !/^(?:beard|goatee)/.test(facialHair)) facialHair = "beard_short"; else if (!b && m && !/^moustache|handlebar/.test(facialHair)) facialHair = pickOf<FacialHair>(["moustache_thick", "moustache_thin", "moustache_thick"], rnd("wear_m")); else if (!b && !m) facialHair = "clean";
  }
  const facialHairColor = c.age === "old" && hairColor === HAIR.henna ? HAIR.henna : hairColor;
  let glasses: Glasses = c.r.wants.glasses ?? (f.glasses?.length && rnd("glasses") < (f.glassesChance ?? 0.3) ? pickOf(f.glasses, rnd("glasses_kind")) : rnd("glasses_any") < 0.08 && !c.minor ? "square" : "none");
  if (c.wear?.extras) glasses = c.wear.extras.includes("glasses") ? (glasses === "none" ? pickOf<Glasses>(["round", "square"], rnd("wear_g")) : glasses) : "none";
  if (c.minor && glasses === "sun" && !c.r.wants.glasses) glasses = "none";
  let makeup: Makeup = "none";
  if (!c.minor && c.gender === "female") makeup = c.r.wants.makeup ?? (f.makeup?.length && rnd("makeup") < 0.6 ? pickOf(f.makeup, rnd("makeup_kind")) : "none");
  else if (c.r.wants.makeup && c.minor) c.notes.push("no make-up on a child (rule 22)");
  let forehead = c.r.wants.forehead ?? "none";
  if (forehead !== "none" && c.minor && forehead !== "tip_black") { c.notes.push("no forehead mark drawn on a child unless it is a small black teep"); forehead = "none"; }
  if ((forehead === "sindoor" || forehead === "tilak" || forehead === "prayer_mark") && c.side === "bad") { c.notes.push(`${forehead} left off a villain (rule 8)`); forehead = "none"; }
  const ageLines = c.age === "old" ? r2(0.6 + rnd("lines") * 0.3) : c.age === "middle" ? r2(0.3 + rnd("lines") * 0.15) : 0;
  const mole = !c.minor && rnd("mole") < (c.side === "bad" ? 0.2 : 0.06);
  return { shape, eyes, brows, nose, mouth: pickOf(["small", "wide", "thin", "full"] as const, rnd("mouth")), facialHair, facialHairColor, glasses, glassesColor: glasses === "sun" ? "#14131a" : pickOf(["#1d1b2e", "#5a3b2a", "#2b2d3a", "#7a1f2b"], rnd("glasses_col")), forehead, makeup, ageLines, mole };
}

const BAND_HEIGHT: Record<AgeBand, number> = { child: 0.68, teen: 0.87, young: 1.0, adult: 1.0, middle: 0.98, old: 0.94 };
function chooseBody(c: Ctx, rnd: Rnd): LookRecord["body"] {
  const [t0, t1] = c.a.tall ?? [0.95, 1.05];
  let h = BAND_HEIGHT[c.age] * (t0 + (t1 - t0) * rnd("height")) * (c.gender === "female" && c.age !== "child" ? 0.965 : 1);
  if (c.r.wants.tall) h *= c.r.wants.tall > 0 ? 1.07 : 0.92;
  h = c.age === "child" ? clamp(h, 0.58, 0.8) : c.age === "teen" ? clamp(h, 0.8, 0.96) : clamp(h, 0.85, 1.2);
  const [w0, w1] = c.a.weight;
  let w = w0 + (w1 - w0) * rnd("weight");
  if (c.r.wants.build === "stout") w = Math.max(w, 0.55 + rnd("w2") * 0.35);
  if (c.r.wants.build === "slim") w = Math.min(w, -0.45 - rnd("w2") * 0.35);
  if (c.minor) w = clamp(w, -0.6, 0.5);
  w = clamp(w, -1, 1);
  return { height: r2(h), weight: r2(w), build: buildOf(w), shape: c.a.shape, stoop: c.age === "old" ? r2(0.25 + rnd("stoop") * 0.35) : 0 };
}

const SHOE_COLOUR = (s: CostumeRow["shoes"], skin: string, rnd: Rnd) => (s === "barefoot" ? skin : s === "sandal" ? pickOf(["#5a3b2a", "#2b2d3a", "#7a4a2a"], rnd("shoe")) : s === "heels" ? pickOf(["#7d2b33", "#23212c", "#d4a12a"], rnd("shoe")) : s === "boots" ? "#2b2622" : pickOf(["#23212c", "#3a2a22", "#5a3b2a"], rnd("shoe")));

function candidate(c: Ctx, k: number, skin: string): LookRecord {
  const base = (c.seedKey + Math.imul(k + 1, 0x9e3779b1)) >>> 0;
  const rnd: Rnd = (salt) => rand(base, salt);
  const notes = [...c.notes];
  const cc: Ctx = { ...c, notes };
  const costume = chooseCostume(cc, rnd);
  const headwear = chooseHeadwear(cc, costume, rnd);
  const hair = chooseHair(cc, headwear, rnd);
  const face = chooseFace(cc, hair.color, rnd);
  const body = chooseBody(cc, rnd);
  const family: Family = c.side === "bad" ? "dark" : c.a.family;
  const paint = paintFor(family, rnd, c.avoidHues, c.wear?.colour ?? c.r.wants.colour, costume.uniform ? UNIFORM[costume.uniform] : undefined);
  const top = garmentOf(costume.top, paint);
  const bottom = costume.bottom ? garmentOf(costume.bottom, paint) : undefined;
  const main = mainGarmentOf(top, bottom);
  const colour = main === "bottom" && bottom ? bottom.color : top.color;
  const hwc = headwearColours(headwear, paint, costume, rnd);
  const back: BackItem = c.wear?.extras ? (c.wear.extras.includes("bag") ? (c.age === "child" ? "school_bag" : c.gender === "male" && c.wear.top !== "panjabi" ? "backpack" : "none") : "none") : c.r.wants.back && costume.back !== "delivery_box" ? (c.minor ? "school_bag" : "backpack") : costume.back ?? "none";
  // the voice agrees with the look's gender and age band (a child never gets a grown man's preset)
  const wantedPreset = c.a.voice[c.gender];
  const vAge = toVoiceAge(c.age);
  const meta = wantedPreset ? VOICE_PRESETS[wantedPreset] : undefined;
  const preset = meta && meta.gender === c.gender && (meta.age === vAge || (vAge === "adult" && meta.age === "young") || (vAge === "young" && meta.age === "adult")) ? wantedPreset! : presetFor({ gender: c.gender, age: vAge });
  const rec: LookRecord = {
    v: 1, id: c.id, archetype: c.a.id, says: "", gender: c.gender, age: c.age, minor: c.minor, side: c.side, era: c.era, year: c.year, culture: c.culture,
    body, skin, hair, headwear: { id: headwear, ...hwc }, face,
    ...(c.wear ? { wear: c.wear } : {}),
    costume: { id: costume.id, label: costume.label, ...(costume.old !== COSTUME_BY_ID[costume.id]?.old ? { old: costume.old } : {}), silhouette: costume.silhouette, top, ...(bottom ? { bottom } : {}), back, shoes: costume.shoes, shoeColor: SHOE_COLOUR(costume.shoes, skin, rnd) },
    colour, prop: c.a.prop, voice: { preset, gender: c.gender, age: vAge },
    signature: { silhouette: "", colour: "dark", head: "", age: "" }, notes,
  };
  if (costume.status === "draft") notes.push(`${costume.label}: a world-culture garment still waiting for its named reviewer (rule 50)`);
  rec.signature = signatureOf(rec);
  rec.says = describeLook(rec);
  return rec;
}

/** One plain sentence: who this is to look at. */
export function describeLook(l: LookRecord): string {
  const age = { child: "child", teen: "teenage", young: "young", adult: "grown", middle: "middle-aged", old: "elderly" }[l.age];
  const who = l.age === "child" ? (l.gender === "female" ? "girl" : "boy") : l.gender === "female" ? "woman" : "man";
  const bits = [`${l.body.build === "average" ? "" : `${l.body.build} `}${age} ${who}`, `in ${l.costume.label}`];
  if (l.headwear.id !== "none") bits.push(l.headwear.id.replace(/_/g, " "));
  if (l.headwear.id === "none" || HEADWEAR_INFO[l.headwear.id].hides === "none") bits.push(`${l.hair.style.replace(/_/g, " ")} hair`);
  if (l.face.facialHair !== "clean") bits.push(l.face.facialHair.replace(/_/g, " "));
  if (l.face.glasses !== "none") bits.push(`${l.face.glasses === "sun" ? "sun" : l.face.glasses} glasses`);
  return `${ARCHETYPE_BY_ID[l.archetype]?.label ?? l.archetype}: ${bits.join(", ")}`.slice(0, 160);
}

/** Compose one person from a description. Never throws: junk in, an ordinary person out. */
export function castLook(text: unknown, opts: CastOpts = {}): LookRecord {
  const r = readText(text);
  const id = (typeof opts.id === "string" && opts.id.trim() ? opts.id.trim().toLowerCase() : r.cleaned.trim().slice(0, 40) || "someone").slice(0, 40);
  const seedKey = hash32(`${typeof opts.seed === "number" || typeof opts.seed === "string" ? opts.seed : 0}|${id}`);
  const notes: string[] = [];
  const g0 = givenGender(opts.gender) ?? r.gender;
  const ageHint: AgeBand | undefined = typeof opts.age === "string" && (AGE_BANDS as readonly string[]).includes(opts.age) ? (opts.age === "child" && r.age === "teen" ? "teen" : opts.age === "young" && r.age === "teen" ? "teen" : opts.age === "adult" && r.age === "middle" ? "middle" : (opts.age as AgeBand)) : r.age;
  let a = matchArchetype(r, g0, ageHint);
  const gender: Gender = g0 ?? a.gender ?? (rand(seedKey, "gender") < 0.5 ? "male" : "female");
  if (a.gender && a.gender !== gender) a = matchArchetype({ ...r, tokens: [], cleaned: "" }, gender, ageHint);
  const age = bandOf(opts.age, r.age, a);
  const minor = age === "child" || age === "teen";
  const role = typeof opts.role === "string" ? opts.role.toLowerCase() : "";
  let side = role === "villain" ? "bad" : role === "hero" || role === "heroine" ? "good" : a.side;
  // children are never dressed or framed as villains (rule 22): a "bad" child is a naughty one
  if (minor && side === "bad") { notes.push("a child is never drawn as a villain (rule 22): drawn as a naughty kid"); a = ARCHETYPE_BY_ID[age === "child" ? "naughty_kid" : "teen"]; side = "good"; }
  if (minor && !a.ages.some((x) => x === "child" || x === "teen") && !["prince", "princess", "superhero", "fairy"].includes(a.id)) a = ARCHETYPE_BY_ID[age === "child" ? "child" : "teen"];
  const { era, year } = yearOf(opts.era, opts.year);
  const culture = cultureOf(opts.culture, era);
  if (r.gates.living.length) notes.push(`a living person is named (${r.gates.living.join(", ")}): drawn as a generic person, never their likeness (rule 26)`);
  if (r.gates.historical.length) notes.push(`a historical figure is named (${r.gates.historical.join(", ")}): only in reviewed history formats; drawn generic here (rule 26)`);
  if (r.gates.canon.length) notes.push(`a known character is named (${r.gates.canon.join(", ")}): given an original look, not theirs (rule 36)`);
  if (r.gates.community.length) notes.push(`a community outside the Bengali mainstream is named (${r.gates.community.join(", ")}): its dress needs a reviewed community pack (rule 49); this reel should be refused until one exists`);
  if (r.gates.worldCulture.length) notes.push(`a world culture or living ritual is named (${r.gates.worldCulture.join(", ")}): needs a named reviewer before any art (rule 50)`);
  const used = (Array.isArray(opts.used) ? opts.used : []).filter((u): u is LookRecord => !!u && typeof u === "object" && !!(u as LookRecord).signature);
  const eraGiven = (typeof opts.era === "string" && !!opts.era.trim() && opts.era.trim().toLowerCase() !== "now") || typeof opts.year === "number" || (typeof opts.culture === "string" && !!opts.culture.trim());
  const ctx: Ctx = { eraGiven, r, a, gender, age, minor, era, year, culture, id, seedKey, notes, side, avoidHues: new Set(used.map((u) => u.signature.colour)), ...(opts.wear && typeof opts.wear === "object" ? { wear: opts.wear } : {}) };
  // skin: the person's own seed only, the same in every candidate (rule 9)
  const skins = culture === "bd" || culture === "south_asia" ? SKIN_BD : SKIN_WORLD;
  const skin = skins[Math.floor(rand(seedKey, "skin") * skins.length)];
  const tries = clamp(Math.round(typeof opts.tries === "number" ? opts.tries : 16), 1, 64);
  let best: LookRecord | null = null, bestCost = Infinity;
  for (let k = 0; k < tries; k++) {
    const cand = candidate(ctx, k, skin);
    let cost = 0;
    for (const u of used) {
      const d = distinctness(cand, u);
      cost += (d.ok ? 0 : Math.max(1, d.need - d.differ.length)) * 10 + (u.colour === cand.colour ? 3 : 0) + (u.hair.style === cand.hair.style && u.headwear.id === cand.headwear.id ? 2 : 0) + (u.costume.id === cand.costume.id ? 2 : 0);
    }
    if (cost < bestCost) { best = cand; bestCost = cost; }
    if (cost === 0) break;
  }
  const out = best!;
  if (bestCost >= 10) out.notes.push(`could not make ${out.id} fully distinct from the rest of the cast in ${tries} tries; kept the least alike`);
  return out;
}

export type CastAsk = { id: string; text?: string; gender?: string; age?: string; role?: string; wear?: Wear };
/** A whole cast, in order, each pushed apart from those before (03 §7.3). */
export function castLooks(people: readonly CastAsk[] | unknown, opts: Omit<CastOpts, "id" | "gender" | "age" | "role"> = {}): LookRecord[] {
  const list = (Array.isArray(people) ? people : []).filter((p): p is CastAsk => !!p && typeof p === "object" && typeof (p as CastAsk).id === "string");
  const done: LookRecord[] = [...(Array.isArray(opts.used) ? opts.used : [])];
  const out: LookRecord[] = [];
  for (const p of list.slice(0, 24)) {
    const rec = castLook(p.text ?? "", { ...opts, id: p.id, gender: p.gender, age: p.age, role: p.role, wear: p.wear, used: done });
    done.push(rec); out.push(rec);
  }
  return out;
}
