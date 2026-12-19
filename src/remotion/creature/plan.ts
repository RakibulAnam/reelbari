/**
 * `creatureFor` — words (English or Bangla) or an id, plus a seed, an art style and a tone, to a CreaturePlan. Pure and
 * lenient: the same arguments always give the same plan, and nothing it is given makes it throw (an unknown word gives
 * a small friendly critter with a note, so the caller can route it to the AI creature designer instead).
 *
 * How words are understood: an id or an exact name first; then the longest known name inside the phrase ("a black
 * goat kid" is a goat). Bangla words match whole words with their usual endings (কাকটা, কাকগুলো is a crow; কাকু,
 * an uncle, is not). Young words (baby, calf, chick, ছানা, বাছুর) make a young one; size words (big, বিশাল, tiny,
 * ছোট) scale it; colour words (black, কালো) tint it. "Cricket bat" is not a bat.
 *
 * Respect (MASTER §3.3): ghosts are drawn from folk TYPES with no faith or community markers (a note says so when a
 * marked type is named); religious beings (jinn, deities, Bonbibi) are not drawn from the kit; tone sets how eerie a
 * ghost may look, and a minor on screen keeps every creature friendly. Teeth are blunt, nothing bleeds.
 */
import { hash32 } from "../stage/seed";
import { normWords, tintFromWords, yearOf } from "../prop/plan";
import { Vary } from "../prop/vary";
import { CRITTER, SPECIES, speciesDef } from "./species";
import type { CreatureLook, CreatureOpts, CreaturePlan, Gait, SpeciesDef } from "./types";
import { gaitFor } from "./pose";

const STYLE_IDS = ["flatCartoon", "stickman", "notebookDoodle", "toonWorld"] as const;
export function readStyle(s: unknown): CreaturePlan["style"] {
  if (typeof s !== "string") return "flatCartoon";
  const k = s.trim().toLowerCase();
  if (k === "stickman" || k === "stick") return "stickman";
  if (k === "notebookdoodle" || k === "doodle" || k === "notebook") return "notebookDoodle";
  if (k === "toonworld" || k === "toon" || k === "3d") return "toonWorld";
  return (STYLE_IDS as readonly string[]).includes(s) ? (s as CreaturePlan["style"]) : "flatCartoon";
}

// ───────────── words ─────────────
const isLatin = (s: string) => /^[\x00-\x7f]+$/.test(s);
/** Bangla endings a noun takes (the, plural, possessive, object, also, young): কাকটা, কাকগুলো, কাকের, কাককে, কাকও */
const BN_SUFFIX = /^(?:টা|টি|টো|খানা|গুলো|গুলি|গুলোর|গুলোকে|রা|দের|েরা|ের|এর|র|কে|ও|ই|য়|ছানা|ছানাটা|ছানারা|দুটো|দুটি)*$/u;
function hasWord(text: string, tokens: string[], word: string): boolean {
  if (!word) return false;
  if (isLatin(word)) return new RegExp(`(^|[^\\p{L}\\p{N}])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}s?($|[^\\p{L}\\p{N}])`, "u").test(text);
  if (word.includes(" ")) return text.includes(word);
  return tokens.some((tok) => tok === word || (tok.startsWith(word) && BN_SUFFIX.test(tok.slice(word.length))));
}
type Entry = { word: string; id: string };
let INDEX: Entry[] | undefined;
function index(): Entry[] {
  if (INDEX) return INDEX;
  const out: Entry[] = [];
  for (const s of SPECIES) for (const w of new Set([s.id.replace(/_/g, " "), s.name.en, s.name.bn, ...s.aka].map(normWords).filter(Boolean))) out.push({ word: w, id: s.id });
  out.sort((a, b) => b.word.length - a.word.length);
  return (INDEX = out);
}
/** a guard: words that mean the phrase is about something else (a cricket bat, a fish curry is still a fish) */
const NOT: Record<string, RegExp> = { bat: /\b(cricket|baseball|table tennis|ping pong)\b|ক্রিকেট|ব্যাট/iu };

/**
 * The head of an English phrase: the words before a clause or a place that only describes it ("a brown cow | with a
 * white patch", "a little girl | who leads the cow away", "a crow | on the fence"). What the thing IS and its colour
 * are said there; a later mention names something else. Bangla puts its head last, so a Bangla phrase is kept whole.
 */
export function headPhrase(raw: unknown): string {
  const t = typeof raw === "string" ? raw : "";
  const cut = t.search(/\s(?:with|who|whom|whose|that|which|on|in|at|near|under|beside|behind|from|leading|holding|carrying|riding|chasing|eating|watching|herding|feeding|tending|minding|milking|petting|selling|guarding|looking|herds|feeds|leads|holds|carries|rides|chases|eats|watches|and then)\s/i);
  return (cut > 0 ? t.slice(0, cut) : t).trim();
}

export type CreatureMatch = { id: string | null; how: "id" | "name" | "word" | "none" };
/** What a phrase names: a species by id, by name, by a word inside it, or nothing. */
export function matchCreature(raw: unknown): CreatureMatch {
  const t = normWords(raw);
  if (!t) return { id: null, how: "none" };
  const asId = t.replace(/\s+/g, "_");
  if (speciesDef(asId)) return { id: asId, how: "id" };
  const idx = index();
  const exact = idx.find((e) => e.word === t);
  if (exact && !NOT[exact.id]?.test(t)) return { id: exact.id, how: "name" };
  const tokens = t.split(" ");
  for (const e of idx) {
    if (e.word.length < 2 || !hasWord(t, tokens, e.word)) continue;
    if (NOT[e.id]?.test(t)) continue;
    return { id: e.id, how: "word" };
  }
  return { id: null, how: "none" };
}

const YOUNG = /\b(baby|babies|calf|calves|kid goat|puppy|puppies|pup|kitten|kittens|cub|cubs|chick|chicks|duckling|ducklings|foal|fawn|owlet|young|little one)\b|ছানা|বাচ্চা|বাছুর|শাবক/iu;
const BIG = /\b(big|huge|giant|enormous|large|fat)\b|বিশাল|বড়|বড়ো|দৈত্যাকার|মোটা/iu;
const SMALL = /\b(small|tiny|little|mini)\b|ছোট|ছোট্ট|পুঁচকে|খুদে/iu;
/** religious beings are not drawn from the kit (MASTER §3.3 rules 1–3, 04 §2.1 respect notes) */
const SACRED = /\b(jinn|djinn|jinni|genie|deity|god|goddess|angel|bonbibi|dakshin rai|dakkhin rai|manasa|garuda|naga deity)\b|জ্বীন|জিন(?!িস)|দেবতা|দেবী|ফেরেশতা|বনবিবি|দক্ষিণ রায়|মনসা/iu;
/** ghost types tied to a faith or a community: drawn as the generic type, never with the markers */
const MARKED = /\b(mamdo|shakchunni|shankhachunni|brahmadaitya)\b|মামদো|শাকচুন্নি|শাঁকচুন্নি|ব্রহ্মদৈত্য/iu;

/** size from the options (a number or a word) and the phrase */
function sizeOf(o: CreatureOpts, text: string): { k: number; young: boolean } {
  let k = 1, young = YOUNG.test(text);
  if (typeof o.size === "number" && Number.isFinite(o.size)) k = Math.max(0.3, Math.min(3, o.size));
  else {
    const w = typeof o.size === "string" ? o.size : "";
    if (/baby|young|ছানা|বাচ্চা/i.test(w)) young = true;
    const src = w || text;
    if (/giant|huge|enormous|দৈত্যাকার|বিশাল/i.test(src)) k = 1.6;
    else if (BIG.test(src)) k = 1.25;
    else if (/tiny|ছোট্ট|পুঁচকে/i.test(src)) k = 0.6;
    else if (SMALL.test(src) && !young) k = 0.8;
  }
  return { k, young };
}

/** 0 friendly .. 1 eerie, from a tone preset or register and an intensity; a minor keeps it friendly */
export function spookyOf(o: CreatureOpts): number {
  const tone = typeof o.tone === "string" ? o.tone.trim().toLowerCase() : "";
  const n = typeof o.intensity === "number" && Number.isFinite(o.intensity) ? Math.max(0, Math.min(3, Math.round(o.intensity))) : 1;
  let s = 0;
  if (tone === "spooky_comic") s = 0.35 + n * 0.05;
  else if (tone === "tense" || tone === "spooky" || tone === "horror" || tone === "eerie") s = 0.35 + n * 0.18;
  else if (tone === "grave" || tone === "solemn") s = 0.25 + n * 0.1;
  s = Math.max(0, Math.min(0.95, s));
  return o.minor ? Math.min(s, 0.3) : s;
}

/** a rough width and height at rest, for layout */
function extent(lk: CreatureLook): { w: number; h: number } {
  switch (lk.rig) {
    case "q4": return { w: lk.bodyL * 1.25 + lk.headR * 2 + lk.neckL * 0.6 + lk.tailL * 0.5, h: lk.legL + lk.bodyH + Math.max(0, Math.sin((lk.neckA * Math.PI) / 180) * lk.neckL) + lk.headR * 1.6 };
    case "bw": return { w: lk.bodyR * 2 + lk.tailL + lk.beakL + lk.headR, h: lk.legL + lk.bodyRy * 2 + lk.neckL + lk.headR * 2 };
    case "fs": return lk.form === "snake" ? { w: lk.len * 0.85, h: lk.depth * (lk.hood ? 6 : 3) } : { w: lk.len * 1.15, h: lk.depth * 1.3 + (lk.legs ? lk.depth * 0.55 : 0) };
    case "in": return { w: lk.len * 0.9, h: lk.len * (lk.form === "ant" ? 0.55 : 1.1) };
    case "rb": return { w: lk.w * 1.5, h: lk.h * (1.9 + lk.headS * 0.6) };
    case "gh": return { w: lk.w * (lk.form === "wisp" ? 2.2 : 1.4), h: lk.form === "tree" ? lk.h + lk.neckL : lk.h * 1.15 };
  }
}

function stableJson(o: Record<string, unknown>): string {
  return JSON.stringify(Object.keys(o).sort().reduce<Record<string, unknown>>((a, k) => ((a[k] = o[k]), a), {}));
}
const HEX = /^#[0-9a-f]{6}$/i;

/**
 * The plan for one creature. `what` is words (EN/BN) or an id. Never throws.
 *   creatureFor("কালো ছাগল", { seed: 7 })                      → a black goat
 *   creatureFor("petni", { seed: 3, tone: "tense", intensity: 2 }) → an eerie long-necked tree ghost
 *   creatureFor("crow", { style: "notebookDoodle", gait: "flap" })
 */
export function creatureFor(what: unknown, opts: CreatureOpts = {}): CreaturePlan {
  const notes: string[] = [];
  const o: CreatureOpts = opts && typeof opts === "object" ? opts : {};
  const seed = typeof o.seed === "number" && Number.isFinite(o.seed) ? Math.floor(Math.abs(o.seed)) >>> 0 : typeof o.seed === "string" ? hash32(o.seed) : 0;
  const style = readStyle(o.style);
  const text = typeof what === "string" ? what.slice(0, 300) : typeof what === "number" ? String(what) : "";
  const words = normWords(text);
  if (style === "toonWorld") notes.push("creature: Toon World has no 3D creature rig yet; the 2D Flat Cartoon drawing is used");

  // 1. what it is
  let def: SpeciesDef | undefined;
  let matched: CreaturePlan["matched"] = "fallback";
  if (SACRED.test(text)) notes.push("creature: a religious or sacred being is not drawn from the creature kit (MASTER §3.3); a stand-in is drawn, route it to review or the designer, story-generic");
  else {
    const m = matchCreature(text);
    def = m.id ? speciesDef(m.id) : undefined;
    if (def) matched = m.how === "id" ? "id" : m.how === "name" ? "name" : "word";
    if (def && MARKED.test(text)) notes.push(`creature: drawn as the generic ${def.name.en}, with no faith or community markers (MASTER §3.3 rule 9)`);
    if (!def && text.trim()) notes.push(`creature: nothing in the creature kit is called "${text.trim().slice(0, 40)}"; a small critter stands in (the AI designer may draw it instead)`);
  }
  if (!def) def = CRITTER;
  if (def.care && new RegExp(def.care, "i").test(text)) notes.push(`creature: "${def.care}" in the phrase; check this is the ${def.name.en} meant`);

  // 2. era: robots before the machine age are noted (drawn anyway: a time-travel story may want one)
  let year: number | undefined;
  try { year = yearOf(o.era as never); } catch { year = undefined; }
  if (year !== undefined && year < 1950 && def.tags.includes("robot")) notes.push(`creature: a ${def.name.en} in ${year} is out of its time; drawn anyway`);

  // 3. tone, size, tint
  const spooky = spookyOf(o);
  if (o.minor && def.tags.includes("predator")) notes.push(`creature: a minor is on screen; the ${def.name.en} stays friendly (rule 22)`);
  const { k, young } = sizeOf(o, words);
  // (the colour said at the head: "a brown cow with a white patch" is a brown cow)
  const tint = typeof o.tint === "string" && HEX.test(o.tint) ? o.tint.toLowerCase() : tintFromWords(headPhrase(text)) ?? tintFromWords(text);
  const v = new Vary(seed, def.id, tint);
  let look: CreatureLook;
  try { look = def.build(v, { tint, young, spooky, words, size: k }); }
  catch (e) { notes.push(`creature: ${def.id} could not be built (${(e as Error).message}); a critter stands in`); def = CRITTER; look = CRITTER.build(new Vary(seed, "critter"), { young, spooky, words, size: k }); }

  const { w, h } = extent(look);
  // a robot moves the way its parts let it: wheels and treads roll, legs walk, a jet hovers
  let gaits: Gait[] = [...def.gaits], ownGait = def.gait;
  if (look.rig === "rb") { const mv: Gait = look.move === "legs" ? "walk" : look.move === "hover" ? "hover" : "roll"; gaits = ["idle", mv]; ownGait = "idle"; }
  const gait: Gait = gaitFor({ gaits, gait: ownGait }, o.gait);
  if (o.gait !== undefined && typeof o.gait === "string" && o.gait.trim() && gait !== o.gait.trim().toLowerCase() && !["fly", "gallop", "stand", "sleep"].includes(o.gait.trim().toLowerCase())) notes.push(`creature: a ${def.name.en} cannot "${o.gait}"; it ${gait}s`);
  const params = { ...v.params, ...(young ? { young: 1 } : {}), ...(k !== 1 ? { k } : {}) };
  const signature = `${def.id}:${hash32(stableJson(params)).toString(36)}`;
  return {
    id: def.id, name: def.name, plan: def.plan, seed, style, look, params, signature,
    gaits, gait, speech: def.speech, voice: young && (def.voice === "large" || def.voice === "medium") ? "small" : def.voice,
    spooky: def.plan === "GH" || def.tags.includes("predator") ? spooky : Math.min(spooky, 0.5),
    w: Math.round(w), h: Math.round(h), sockets: [...def.sockets], matched, notes, says: def.says, tags: [...def.tags],
  };
}

/** The catalogue as short lines for a prompt (the director sees names and gaits, not the drawings). */
export function creatureMenu(filter?: { plan?: string; tag?: string }, limit = 120): string[] {
  return SPECIES.filter((s) => (!filter?.plan || s.plan === filter.plan) && (!filter?.tag || s.tags.includes(filter.tag))).slice(0, limit)
    .map((s) => `${s.id} — ${s.name.en} / ${s.name.bn} (${s.plan}; ${s.gaits.join(", ")})`);
}
