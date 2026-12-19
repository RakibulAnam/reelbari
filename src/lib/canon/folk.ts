import type { TonePreset } from "../../remotion/stage/types";
import { has, matcher } from "../safety/match";
import type { Bounds } from "./compose";
import type { CanonKind, CreatureLook, LockField, Text2 } from "./types";

/**
 * The folk canon (A15): TYPES from public Bengali and wider South Asian folklore, described in our own words and
 * drawn in our own design (composed from parameterised parts with a seed, compose.ts). Nothing here copies any
 * broadcast cartoon, film, comic, channel or game: no character model, colour scheme, costume detail, theme music
 * or catchphrase of theirs. A type is not a fixed puppet: every series that uses one composes its own member of
 * the type (its own face, build and colours within the type's bounds) and then keeps it.
 *
 * Catchphrases below are original lines written for this kit. Ghost types are described as TYPES (what the folk
 * belief says they are like), never as a specific film's or show's ghost, and stay at spooky comedy or above.
 * Respect: no type uses a religious marker as the joke or the scare (rule 8); the wise-fool type stays gentle and
 * never mocks religious practice (A15); a ghost type is never a child (rule 22).
 */

export type FolkType = {
  id: string;
  kind: CanonKind;
  /** names a director or a user may use for it (any language); the first is the display name */
  names: Text2;
  aliases: string[];
  /** what kind of figure this is, in one line (the director reads it) */
  about: string;
  bounds?: Bounds;
  creature?: CreatureLook;
  years: [number, number];
  voice: { preset: string; effects?: string[] };
  catchphrases?: Text2[];
  signature?: string;
  locked: LockField[];
  rules: { noModernTech?: boolean; toneMax?: TonePreset; toneMin?: TonePreset; gentle?: boolean };
  relations?: { type: string; as: string }[];
};

const WARM = ["#3f6fb5", "#2f7d4f", "#8a2d2d", "#b8892f", "#5b3a8c", "#c0592b", "#2d6b6b", "#7a5a1f"];

export const FOLK_TYPES: Record<string, FolkType> = {
  court_wit: {
    id: "court_wit", kind: "person", names: { bn: "রসিক ভাঁড়", en: "the court wit" },
    // the folk figure of the clever barber-jester at a king's court is public folklore; our design is our own
    aliases: ["gopal", "gopal_bhar", "gopal bhar", "গোপাল", "গোপাল ভাঁড়", "jester", "bhar", "ভাঁড়"],
    about: "a round, quick-tongued village wit at a king's court who wins every argument with a trick of words; never cruel",
    bounds: { gender: "male", height: [0.86, 0.95], weight: [0.45, 0.9], skins: ["#d0946b", "#c08259", "#a86e48", "#dca27a"], hair: ["bald_sides", "bald", "short"], faceHair: ["moustache", "big_moustache", "none"], head: ["none", "none", "gamchha_head"], costumes: ["dhoti_fatua", "kurta_dhoti"], palette: WARM, extras: ["gamchha_neck"], extraMax: 1, says: "a round, merry court wit in a fatua and dhoti, with a sly half-smile" },
    years: [38, 55], voice: { preset: "father" },
    catchphrases: [{ bn: "বুদ্ধি থাকলে উপায় হয়!", en: "Where there's wit, there's a way!" }, { bn: "মহারাজ, একটু ভেবে দেখুন তো!", en: "Your Majesty, just think it over!" }],
    signature: "a small brass box he taps before a trick", locked: ["face", "build", "height", "costume", "voice", "signature"],
    rules: { noModernTech: true, toneMax: "comic" }, relations: [{ type: "folk_raja", as: "king" }],
  },
  folk_raja: {
    id: "folk_raja", kind: "person", names: { bn: "মহারাজ", en: "the raja" },
    // a GENERIC, unnamed king (09 §8.1: no real historical ruler is named or drawn)
    aliases: ["raja", "king", "maharaj", "রাজা", "মহারাজ"],
    about: "a vain but good-hearted king who loves a riddle and always falls for the wit's tricks; generic, never a real ruler",
    bounds: { gender: "male", height: [0.98, 1.1], weight: [0.2, 0.8], skins: ["#e8b48c", "#dca27a", "#d0946b", "#c08259"], hair: ["short", "side_part"], faceHair: ["big_moustache", "beard", "moustache"], head: ["crown"], costumes: ["court_robe"], palette: ["#7a2d5a", "#2d4f7a", "#8a2d2d", "#2d6b4f"], extras: [], says: "a grand, generic raja in a flared court robe and a gold crown" },
    years: [45, 65], voice: { preset: "heavy_man" }, locked: ["face", "build", "costume", "voice"],
    rules: { noModernTech: true, toneMax: "comic" },
  },
  wise_fool: {
    id: "wise_fool", kind: "person", names: { bn: "জ্ঞানী বোকা", en: "the wise fool" },
    // the travelling wise-fool of Near-Eastern and South Asian folk tales; gentle, never mocking religious practice
    aliases: ["nasruddin", "mulla", "mullah nasruddin", "hodja", "নাসিরুদ্দিন", "মোল্লা নাসিরুদ্দিন"],
    about: "a gentle, upside-down thinker who rides a donkey backwards and teaches with jokes that turn out to be wise; never mocks religion",
    bounds: { gender: "male", height: [0.92, 1.02], weight: [-0.3, 0.3], skins: ["#dca27a", "#d0946b", "#c08259", "#a86e48"], hair: ["short"], faceHair: ["beard"], head: ["pagri"], costumes: ["kurta_dhoti", "panjabi_pajama"], palette: ["#7a5a1f", "#2d6b6b", "#8a6b3a", "#5b6a3c"], extras: [], says: "a thin, kindly wise fool with a neat beard and a wrapped turban" },
    years: [50, 70], voice: { preset: "grandfather" },
    catchphrases: [{ bn: "উল্টো দিক থেকেও তো দেখা যায়!", en: "You can see it from the other side too!" }],
    signature: "his donkey", locked: ["face", "build", "costume", "voice", "signature"],
    rules: { noModernTech: true, toneMax: "comic", gentle: true },
  },
  tailorbird: {
    id: "tailorbird", kind: "creature", names: { bn: "টুনটুনি পাখি", en: "the tailorbird" },
    // the tiny clever bird of Bengali nursery tales is folklore; drawn as our own small olive bird
    aliases: ["tuntuni", "টুনটুনি", "tailor bird", "little bird"],
    about: "a tiny, cheeky tailorbird who outwits the cat, the king and the jackal with nerve and quick wings",
    creature: { plan: "bird", size: 0.22, body: "#8a9a3b", accent: "#c0592b", says: "a tiny olive-green tailorbird with a rust-red cap and a cocked tail" },
    years: [1, 3], voice: { preset: "girl", effects: ["small_creature"] },
    catchphrases: [{ bn: "টুনটুনি বড় চালাক!", en: "Small, but smart!" }],
    locked: ["face", "voice"], rules: { noModernTech: true, toneMax: "comic" },
  },
  clever_jackal: {
    id: "clever_jackal", kind: "creature", names: { bn: "শিয়াল পণ্ডিত", en: "the jackal scholar" },
    aliases: ["shiyal", "shiyal pandit", "শিয়াল", "jackal", "fox"],
    about: "a sly jackal who sets himself up as a teacher of the forest and talks his way out of every trap",
    creature: { plan: "q4", size: 0.5, body: "#b88a4a", accent: "#f2e6cf", says: "a lean tan jackal with a cream chest and a know-all squint" },
    years: [3, 8], voice: { preset: "adult_man", effects: ["talking_object"] }, locked: ["face", "voice"], rules: { toneMax: "comic" },
  },
  storyteller_grandma: {
    id: "storyteller_grandma", kind: "person", names: { bn: "ঠাকুমা", en: "Grandma" },
    aliases: ["thakuma", "dadi", "nani", "grandma", "ঠাকুমা", "দাদি", "নানি"],
    about: "a warm grandmother who opens every tale on the veranda at dusk; the page's narrator figure",
    bounds: { gender: "female", height: [0.86, 0.94], weight: [-0.2, 0.5], skins: SKINS_ALL(), hair: ["bun"], hairColors: ["#d9d6cf", "#c9c4bb"], head: ["ghomta", "none"], costumes: ["saree"], palette: ["#f1ede2", "#e6d3a8", "#c9d6c3", "#d8c3d6"], extras: ["glasses"], extraMax: 1, says: "a small, warm grandmother in a pale saree with a grey bun" },
    years: [68, 80], voice: { preset: "grandmother" }, locked: ["face", "costume", "voice", "hair"], rules: { toneMax: "comic", gentle: true },
  },
  // ── ghost types (types only: what the folk belief says; our own drawing; spooky comedy or above) ──
  mechho_bhoot: {
    id: "mechho_bhoot", kind: "ghost", names: { bn: "মেছো ভূত", en: "the fish ghost" },
    aliases: ["mechho", "mecho bhoot", "মেছো", "fish ghost"],
    about: "a skinny, greedy pond ghost who begs and steals fish from people walking home at dusk; more silly than scary",
    bounds: { gender: "male", height: [1.05, 1.18], weight: [-1, -0.6], skins: ["#b9c4c9", "#a9b8b0", "#c4cfc7"], hair: ["wild"], hairColors: ["#3b4a44", "#2f3a36"], faceHair: ["none"], costumes: ["ghost_rags"], palette: ["#9aa69a"], extras: [], says: "a very thin, long-limbed grey-green ghost in rags, eyes always on the fish basket" },
    years: [40, 80], voice: { preset: "adult_man", effects: ["ghost_m"] },
    catchphrases: [{ bn: "একটা মাছ দে না রে...", en: "Just one little fish..." }],
    locked: ["face", "build", "voice"], rules: { toneMin: "spooky_comic", toneMax: "stylised" },
  },
  shakchunni: {
    id: "shakchunni", kind: "ghost", names: { bn: "শাকচুন্নি", en: "the pond-side spirit" },
    // folk belief: a woman's spirit by a pond who tries to take a young wife's place; drawn WITHOUT any religious
    // or marital ornament (no bangles or vermilion as the scare, rule 8)
    aliases: ["shakchunni", "shankhachunni", "শাকচুন্নি", "শাঁখচুন্নি"],
    about: "a pond-side woman's spirit in white who wants another's household for herself; may possess (A2), never a child",
    bounds: { gender: "female", height: [1.0, 1.12], weight: [-0.6, -0.2], skins: ["#d9dfe0", "#cfd8d6"], hair: ["long_open"], hairColors: ["#14110f"], costumes: ["ghost_saree"], palette: ["#f2f1ea"], extras: [], says: "a tall, pale spirit in a white saree with long open hair, standing by the water" },
    years: [25, 40], voice: { preset: "adult_woman", effects: ["ghost_f"] }, locked: ["face", "costume", "voice"],
    rules: { toneMin: "spooky_comic", toneMax: "stylised" },
  },
  petni: {
    id: "petni", kind: "ghost", names: { bn: "পেত্নী", en: "the tree-top spirit" },
    aliases: ["petni", "petny", "পেত্নী", "পেত্নি"],
    about: "a long-legged woman's spirit who sits in a tamarind or banyan tree at night and laughs in a nasal voice",
    bounds: { gender: "female", height: [1.08, 1.2], weight: [-1, -0.5], skins: ["#cfd6d8", "#c7cfcc"], hair: ["long_open", "wild"], hairColors: ["#14110f"], costumes: ["ghost_saree"], palette: ["#f2f1ea"], extras: [], says: "a very tall, thin spirit in white with wild long hair, legs dangling from a branch" },
    years: [25, 50], voice: { preset: "adult_woman", effects: ["ghost_f"] }, locked: ["face", "costume", "voice"],
    rules: { toneMin: "spooky_comic", toneMax: "stylised" },
  },
  gechho_bhoot: {
    id: "gechho_bhoot", kind: "ghost", names: { bn: "গেছো ভূত", en: "the tree ghost" },
    aliases: ["gechho", "gecho bhoot", "গেছো", "tree ghost"],
    about: "a ghost who lives in a tree and drops twigs on people below; grumpy, territorial, easily fooled",
    bounds: { gender: "male", height: [0.95, 1.1], weight: [-0.8, -0.3], skins: ["#a9b8a0", "#b3c2a5"], hair: ["wild"], hairColors: ["#3d4f2c", "#4a5a33"], faceHair: ["stubble"], costumes: ["ghost_rags"], palette: ["#7d887c"], extras: [], says: "a twiggy green-grey ghost with leaves in his wild hair" },
    years: [40, 90], voice: { preset: "adult_man", effects: ["ghost_m"] }, locked: ["face", "build", "voice"],
    rules: { toneMin: "spooky_comic", toneMax: "stylised" },
  },
};

/** the whole skin range: a type that is about everyone uses all of it */
function SKINS_ALL() { return ["#f1c9a5", "#e8b48c", "#dca27a", "#d0946b", "#c08259", "#a86e48", "#8f5a3a"]; }

/** Finds a folk type by its id or any alias, in any language ("Gopal Bhar", "টুনটুনি", "folk.petni"). */
export function findFolkType(name: unknown): FolkType | undefined {
  if (typeof name !== "string") return undefined;
  const s = name.trim().toLowerCase().replace(/^folk\./, "").replace(/[\s-]+/g, "_");
  if (FOLK_TYPES[s]) return FOLK_TYPES[s];
  const plain = s.replace(/_/g, " ");
  return Object.values(FOLK_TYPES).find((t) => t.aliases.some((a) => a.toLowerCase() === plain || a.toLowerCase().replace(/\s+/g, "_") === s));
}

// ───────────── exemptions ─────────────
/**
 * The freshness EXEMPTION list (MASTER §4.3, "continuity overrides freshness"): the fields of a canon character
 * the freshness engine must not count as a repeat, by tier. A series keeps its people; a page mascot is meant to be
 * identical every time; a folk type keeps its face, costume, voice and signature but may change outfit and place.
 */
export const FRESHNESS_EXEMPT: Record<"folk" | "page_mascot" | "series", LockField[]> = {
  folk: ["face", "costume", "voice", "signature", "build", "height"],
  page_mascot: ["face", "costume", "voice", "build", "height", "hair", "signature", "catchphrase", "walk", "dialect"],
  series: ["face", "voice", "build", "height", "hair"],
};

/**
 * Names that are NEVER canon: characters owned by broadcasters, studios, publishers or game makers (we never build
 * a look-alike, rule 36; the owner's direction: never copy any channel's or game's characters, names or skins).
 * Matched as whole words on a record's names and description. Real people are refused through lib/safety's lists.
 */
export const BLOCKED_CHARACTERS: { terms: string[]; owner: string }[] = [
  { terms: ["meena", "মীনা", "raju and mithu"], owner: "UNICEF's Meena (build our own girl character instead)" },
  { terms: ["motu", "patlu", "motu patlu"], owner: "a broadcast cartoon" },
  { terms: ["chhota bheem", "chota bheem", "bheem", "ছোটা ভীম"], owner: "a broadcast cartoon" },
  { terms: ["doraemon", "nobita", "shizuka", "gian", "suneo", "ডোরেমন"], owner: "a broadcast cartoon" },
  { terms: ["shin chan", "shinchan", "শিনচ্যান"], owner: "a broadcast cartoon" },
  { terms: ["oggy", "tom and jerry", "mickey mouse", "donald duck", "peppa pig", "bluey", "spongebob", "minion", "minions", "mr bean"], owner: "a studio's character" },
  { terms: ["pikachu", "pokemon", "mario", "luigi", "sonic", "among us", "crewmate", "fortnite", "free fire", "pubg", "minecraft steve", "roblox", "subway surfers"], owner: "a game's character or skin" },
  { terms: ["sisimpur", "ikri", "halum", "tuktuki"], owner: "a broadcast children's programme" },
  { terms: ["batman", "superman", "spider-man", "spiderman", "iron man", "naruto", "goku"], owner: "a publisher's character" },
  { terms: ["tenida", "feluda", "byomkesh", "ghanada", "budhdhu bhutum", "goopy", "bagha", "bhooter raja"], owner: "an author's or film's character still in copyright" },
];
const BLOCK_RE = BLOCKED_CHARACTERS.map((b) => ({ owner: b.owner, m: matcher(b.terms) }));
/** the owner of a protected character named in `text`, if any (whole words, Bangla endings allowed) */
export function blockedCharacter(text: unknown): string | null {
  if (typeof text !== "string" || !text) return null;
  for (const b of BLOCK_RE) if (has(b.m, text)) return b.owner;
  return null;
}

/** words that make a folk scene modern: a folk figure with `noModernTech` never holds or uses these */
export const MODERN_TECH = ["phone", "mobile", "smartphone", "laptop", "computer", "tv", "television", "car", "motorbike", "bike", "drone", "selfie", "camera", "tablet", "headphones", "মোবাইল", "ফোন", "ল্যাপটপ", "টিভি"];
