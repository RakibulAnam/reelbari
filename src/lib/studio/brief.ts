import type { Mount } from "./mount";
import { z } from "zod";
import type { SceneTimeline, TemplateId } from "../../remotion/schema";
import { BACKDROPS, PIECES } from "../../remotion/stage/catalog";
import { USES } from "../../remotion/stage/design";
import { MOODS, type Mood } from "../../remotion/stage/rig";
import { ACTION_KINDS, type ActionKind } from "../../remotion/stage/types";
import { arr, bool, num, pick, slug, str, words, type Source } from "./ask";
import { mention, noteOnce } from "./beats";
import { VILLAGE_WORDS, headingOf, literal, placeWord, spotOf, type PlaceWord } from "../../remotion/place/words";
import { MAX_PIECES, PLACE_KINDS, type PlaceKind } from "./palettes";

/**
 * The production brief: the one sheet every department of the studio works from. The Script Supervisor fills
 * in where each scene happens, who is seen and which set pieces the script uses; the Art Director adds the
 * look; the builders, the designers and the director add their work. It is stored on the timeline (`brief`).
 *
 * Nothing is picked from a menu: a place's `pieces` are ordered in words ("treadmill", "hospital bed with a
 * drip stand") and each is built for this script (builds.ts).
 */
export const BEATS = ["hook", "build", "turn", "payoff"] as const;
export const EVENTS = ["none", "knock", "enter", "exit", "handover", "reveal"] as const;
export const SIZES = ["small", "medium", "large"] as const;
export const ROSTER_KINDS = ["lead", "support", "extra", "creature", "prop"] as const;
export type Use = (typeof USES)[number];
/** how somebody who watches takes what happens */
export const REACTIONS = ["laugh", "shock", "cheer", "facepalm", "jeer", "clap", "worry", "cry", "angry"] as const;
export type Reaction = (typeof REACTIONS)[number];
/**
 * Something that physically HAPPENS in a scene (the engine's Action, without its timing: the Director sets `t`):
 * who does it, with which designed thing, to whom or what, and how it ends.
 */
export type Happen = { kind: ActionKind; who?: string; thing?: string; to?: string; result?: "hit" | "miss" | "catch"; count?: number };
/** the most people a scene puts in the front row; everybody else who is there stands in the back row and reacts */
export const FRONT_ROW = 3, ON_STAGE = 6;

/** a set piece ordered for a place: what it is, what it is for, and the scenes that use it */
export type BriefPiece = { id: string; what: string; use: Use; size: (typeof SIZES)[number]; usedBy: number[]; /** somebody sits or lies on it: it keeps its length */ bears?: boolean };
export type BriefPlace = { id: string; name: string; /** what falls outside a room, seen through its window */ weather?: "rain" | "storm" | "snow"; /** the story brings its rain later, or none: the set does not begin with it */ dry?: boolean; kind: PlaceKind; indoor: boolean; time: "day" | "evening" | "night"; backdrop: (typeof BACKDROPS)[number]; pieces: BriefPiece[]; /** the writer's own words for the place, when the script has them */ detail?: string; /** it is on something that carries it: a train's roof, a deck (studio/mount.ts) */ mount?: Mount; /** vehicles stand on it: a road over the water; after it fell, the bank beside what is left */ bridge?: "whole" | "cracked" | "broken"; /** boats sail here */ afloat?: boolean };
export type BriefScene = {
  line: string; speaker: string; narrated: boolean;
  /** what is SEEN: the user's own shot description when they wrote one (a storyboard), else the writer's */
  seen?: string;
  /** index into places */
  place: number;
  /** the people the line is between (the front row): the speaker and who they talk to or act on, at most three */
  present: string[]; emotion: Mood; beat: (typeof BEATS)[number]; focus: string; event: (typeof EVENTS)[number];
  /** everybody else who is there and watches (the back row) */
  watchers?: string[];
  /** what physically happens in this scene, in order: the story is shown, not only said */
  happens?: Happen[];
  /** how the others on stage take it */
  reacts?: { who: string; how: Reaction }[];
};
export type Roster = { id: string; kind: (typeof ROSTER_KINDS)[number]; role: string; relation: string };
export type Look = { palette: string; why: string; warmth: "warm" | "neutral" | "cool"; density: "sparse" | "normal"; maxPieces: number; clothes: string[]; bottoms: string[]; accent: string; places: { wall: string; floor: string }[] };
export type Brief = {
  logline: string; genre: string[]; tone: string; format: string; people: "cast" | "guide" | "none"; style: TemplateId;
  scenes: BriefScene[]; places: BriefPlace[]; roster: Roster[];
  /** small objects the story is about that somebody holds (a fish, a marksheet): drawn as things, never set pieces */
  carried?: { id: string; what: string }[];
  look?: Look;
  cast?: { id: string; slot: string; says: string; voice: string }[];
  sets?: { place: string; look: string; pieces: string[] }[];
  blocking?: { present: string[] }[];
  /** who did each job: the model, the model on a second try, or the code fallback */
  sources?: Record<string, Source>;
  /** the studio's own record of the run: each role's time, and why a role fell back to code */
  notes?: string[];
};

/** may this person be drawn in the scene? No when the script lists who is in its picture and leaves them out: they have gone, or are only heard */
const inView = (s: { present?: string[] } | undefined, w: string) => !s?.present || s.present.includes(w);
/** a set piece's id: lowercase letters and digits only, the way the engine's layout names pieces and their spots */
export const pieceId = (v: string | undefined) => slug(v).replace(/-/g, "").slice(0, 22);
/** the most pieces one place and one reel may order (each is one Set Builder call) */
export const PLACE_PIECES = 4, REEL_PIECES = 8;

// ───────────── what kind of place, read from words (the fallback, and a check on the model) ─────────────
const KIND: Record<PlaceKind, { indoor: boolean | null; backdrop: (typeof BACKDROPS)[number]; must: string[]; words: RegExp }> = {
  gym: { indoor: true, backdrop: "none", must: ["dumbbell-rack"], words: /\bgym\b|fitness|জিম|ব্যায়াম/i },
  hospital: { indoor: true, backdrop: "none", must: ["hospital-bed"], words: /hospital|clinic|হাসপাতাল|ক্লিনিক|চেম্বার/i },
  classroom: { indoor: true, backdrop: "none", must: ["blackboard"], words: /class|school|স্কুল|ক্লাস|পাঠশালা|coaching|কোচিং|মাদ্রাসা/i },
  office: { indoor: true, backdrop: "none", must: ["desk"], words: /office|অফিস|\bbank\b|ব্যাংক/i },
  restaurant: { indoor: true, backdrop: "none", must: ["table"], words: /restaurant|cafe|রেস্টুরেন্ট|রেস্তোরাঁ|ক্যাফে|খাবার হোটেল/i },
  kitchen: { indoor: true, backdrop: "none", must: ["stove"], words: /kitchen|রান্নাঘর/i },
  bedroom: { indoor: true, backdrop: "none", must: ["bed"], words: /bedroom|শোবার|বিছানা|ঘুমা/i },
  rooftop: { indoor: false, backdrop: "city", must: [], words: /roof|ছাদ/i },
  river: { indoor: false, backdrop: "river", must: [], words: /river|ghat|নদী|ঘাট|pond|পুকুর|নৌকা|\bboat\b|\bsea\b|সমুদ্র/i },
  field: { indoor: false, backdrop: "field", must: [], words: /\bfield\b|মাঠ|ক্ষেত|cricket|ক্রিকেট|football|ফুটবল|playground|\bfarm\b/i },
  market: { indoor: false, backdrop: "market", must: [], words: /market|bazar|bazaar|বাজার|হাট|আড়ত/i },
  street: { indoor: false, backdrop: "city", must: [], words: /street|\broad\b|রাস্তা|সড়ক|জ্যাম|traffic|ফুটপাত|bus ?stand|বাসস্ট্যান্ড|মোড়|রিকশা|rickshaw|highway/i },
  shop: { indoor: true, backdrop: "none", must: ["counter"], words: /\bshop\b|\bstore\b|দোকান|pharmacy|ফার্মেসি/i },
  village: { indoor: false, backdrop: "village", must: [], words: /village|গ্রাম|উঠান|উঠোন|(?<!\b(?:construction|ship|school|railway|rail|brick|timber|scrap|prison|back|goods|builder's|church|coal|junk|palace|castle|temple|royal|fort) ?)\byard\b|(?<!\b(?:palace|castle|temple|royal|fort|mansion|hotel|museum|prison) )courtyard/i },
  park: { indoor: false, backdrop: "field", must: [], words: /\bpark\b|পার্ক|garden|বাগান|forest|জঙ্গল|বটতলা/i },
  living: { indoor: true, backdrop: "none", must: [], words: /living|sitting room|drawing room|বসার ঘর|\bhome\b|\bhouses?\b|বাড়ি|বাসা|ঘরে/i },
  other: { indoor: null, backdrop: "none", must: [], words: /$^/ },
};
/** what a place of this kind cannot be recognised without: a boxing ring filed under "gym" has no rack of dumbbells */
const mustOf = (kind: PlaceKind, words: string) => (kind === "gym" && placeWord(words, true) ? [] : KIND[kind].must);
const SHUT = (w: PlaceWord) => w.is.shell !== "open" && w.is.shell !== "void";
/** seen whole, these stand under the sky */
const OUT_SEEN = new RegExp(/\b(?:buildings?|towers?|house|barn|volcano|hills?|mountains?|cliffs?|trees?|trucks?|cars?|rockets?|bridges?|sun(?:rise|set)?|clouds?|sky|rain|snow|avalanche|cyclone|storm|factory|warehouse)\b|গাড়ি|ট্রাক|কারখানা|ভবন|বিল্ডিং|দালান|বাড়ি|পাহাড়|আগ্নেয়গিরি|গাছ|মেঘ|বিমান|রকেট|সেতু|ঝড়|মেলায়/.source.normalize("NFC"), "i");
/** the special place a planned place is, by the writer's own words for it */
export const ownPlace = (pl: { name: string; detail?: string }): PlaceWord | undefined => placeWord((pl.detail ?? "").replace(/^[a-z]+: ?/, ""), true) ?? placeWord(pl.name, true);
export function guessKind(text: string): PlaceKind {
  // a ready script names its kind outright ("ghat river: …", src/lib/stock/timeline.ts): its words are not searched
  const own = text.match(/^[a-z]+ ([a-z]+): /)?.[1];
  if (own && Object.hasOwn(KIND, own)) return own as PlaceKind;
  for (const [k, v] of Object.entries(KIND)) if (v.words.test(text)) return k as PlaceKind;
  return "other";
}

/**
 * Pieces the code can order by itself from the words of a line (Bangla and English): the Supervisor's
 * fallback. `kit` names the old kit piece that can stand in when the Set Builder cannot be reached.
 */
export const KNOWN: Record<string, { what: string; use: Use; size: BriefPiece["size"]; words: RegExp; kit?: string; outdoor?: boolean }> = {
  bed: { what: "bed with pillow and blanket", use: "bed", size: "large", words: /\bbed\b|বিছানা|খাট|ঘুম/i, kit: "bed" },
  door: { what: "wooden room door", use: "doorway", size: "large", words: /\bdoor\b|দরজা|knock|টোকা|কড়া নাড়|ঠক ঠক/i, kit: "door" },
  window: { what: "grilled window with curtains", use: "wall", size: "medium", words: /window|জানালা/i, kit: "window" },
  clock: { what: "round wall clock", use: "wall", size: "small", words: /clock|ঘড়ি|টা বাজ|বারোটা/i, kit: "clock" },
  tv: { what: "flat wall television", use: "screen", size: "medium", words: /\btv\b|টিভি|television/i, kit: "tv" },
  sofa: { what: "two-seat sofa", use: "seat", size: "large", words: /sofa|সোফা/i, kit: "sofa" },
  desk: { what: "study desk with a chair", use: "table", size: "medium", words: /\bdesk\b|ডেস্ক|পড়ার টেবিল/i, kit: "desk" },
  table: { what: "dining table with two chairs", use: "table", size: "medium", words: /\btable\b|টেবিল/i, kit: "table" },
  chair: { what: "wooden chair", use: "seat", size: "small", words: /chair|চেয়ার/i, kit: "chair" },
  bench: { what: "wooden bench for two", use: "seat", size: "medium", words: /bench|বেঞ্চ/i, kit: "bench" },
  almirah: { what: "steel almirah wardrobe", use: "decor", size: "large", words: /almirah|wardrobe|আলমারি/i, kit: "almirah" },
  fridge: { what: "kitchen fridge", use: "decor", size: "large", words: /fridge|ফ্রিজ/i, kit: "fridge" },
  counter: { what: "shop counter", use: "counter", size: "medium", words: /counter|কাউন্টার|ক্যাশ/i, kit: "counter" },
  stall: { what: "roadside tea stall with awning", use: "counter", size: "large", words: /\bstall\b|চায়ের দোকান|টং/i, kit: "stall", outdoor: true },
  tree: { what: "big shady tree", use: "decor", size: "large", words: /\btree\b|গাছ/i, kit: "tree", outdoor: true },
  rickshaw: { what: "cycle rickshaw", use: "vehicle", size: "large", words: /rickshaw|রিকশা|রিক্সা/i, kit: "rickshaw", outdoor: true },
  blackboard: { what: "classroom blackboard", use: "wall", size: "large", words: /blackboard|ব্ল্যাকবোর্ড/i, kit: "blackboard" },
  bus: { what: "colourful local city bus", use: "vehicle", size: "large", words: /\bbus\b(?![\s-](?:stop|shelter|station|stand|depot|terminal|terminus|ticket|driver|lane|queue|timetable|sign)s?\b)|বাসে |বাসের(?! (?:টিকিট|লাইন|ছাউনি))/i, outdoor: true },
  boat: { what: "small wooden country boat", use: "vehicle", size: "large", words: /নৌকা|\bboat\b/i, outdoor: true },
  treadmill: { what: "gym treadmill running machine", use: "decor", size: "medium", words: /treadmill|ট্রেডমিল/i },
  "dumbbell-rack": { what: "dumbbell rack with weights", use: "decor", size: "medium", words: /dumbbell|ডাম্বেল/i },
  "hospital-bed": { what: "hospital bed with a drip stand", use: "bed", size: "large", words: /hospital bed|স্যালাইন|হাসপাতালের বেড/i },
  stumps: { what: "three cricket stumps with bails", use: "decor", size: "small", words: /cricket|ক্রিকেট|stumps|উইকেট/i, outdoor: true },
  goalpost: { what: "football goalpost with a net", use: "decor", size: "large", words: /football|ফুটবল|goal ?post|গোলপোস্ট/i, outdoor: true },
  stove: { what: "kitchen stove with a pot", use: "decor", size: "medium", words: /stove|(?<!পর)চুলা|রান্না করছ/i },
};
/** the old kit piece that can stand in for an ordered piece, by its id or its words (the safety net only) */
export function kitFor(piece: { id: string; what: string }, indoor: boolean): string | null {
  const ok = (k: string) => !!PIECES[k] && k !== "thing" && (PIECES[k].where === "any" || PIECES[k].where === (indoor ? "room" : "outdoor"));
  const text = `${piece.id} ${piece.what}`.toLowerCase();
  for (const k of Object.keys(PIECES)) if (ok(k) && new RegExp(`\\b${k}\\b`).test(text.replace(/-/g, " "))) return k;
  for (const [id, v] of Object.entries(KNOWN)) if (v.kit && ok(v.kit) && (piece.id === pieceId(id) || v.words.test(text))) return v.kit;
  return null;
}

const GLAD = /হাস|হেসে|খুশি|আনন্দ|উল্লাস|নাচ|মজা|তালি|\b(?:laugh\w*|smil\w*|grin\w*|happ\w*|joy\w*|cheer\w*|danc\w*|celebrat\w*|delight\w*)\b/i;
const MOOD_OF: Record<string, Mood> = { happy: "happy", excited: "happy", proud: "happy", laugh: "happy", sly: "deadpan", sad: "sad", crying: "sad", pain: "sad", angry: "angry", scared: "nervous", nervous: "nervous", worried: "nervous", surprised: "shock", shocked: "shock", shock: "shock", sleepy: "sleepy", tired: "sleepy", bored: "deadpan", smug: "deadpan", think: "neutral", thinking: "neutral", neutral: "neutral" };
const beatAt = (i: number, n: number): BriefScene["beat"] => (i === 0 ? "hook" : i === n - 1 ? "payoff" : i === n - 2 && n > 3 ? "turn" : "build");
const timeOf = (t: string | undefined): BriefPlace["time"] => (t === "night" ? "night" : t === "golden" || t === "evening" ? "evening" : "day");

/** getting into, onto or riding a vehicle, in English or Bangla */
const BOARDS = /\b(?:climb\w*|gets? (?:in|on|into|onto)|got (?:in|on|into|onto)|getting (?:in|on|into|onto)|board\w*|hops? (?:in|on|into|onto)|rides?|riding|rode|sits? (?:in|on)|sat (?:in|on)|seat(?:ed)?)\b|উঠ|বস|চড়|চাপ/i;
/** a sentence of `text` that names the vehicle (its words) and getting into it or riding it */
export function boards(text: string, vehicle: RegExp): boolean {
  return (text.match(/[^.!?।]+[.!?।]*/g) ?? [text]).some((x) => vehicle.test(x) && BOARDS.test(x));
}
/** words that say somebody (or something) falls, in English or Bangla */
const FALL_WORDS = /\b(?:collaps\w*|faint\w*|fall(?:s|en|ing)?|fell|slump\w*|trip(?:s|ped|ping)?|tumbl\w*|keels? over|knock\w* (?:down|over|out|flat)|topple\w*|slips?|slipped|sprawl\w*)\b|আছাড়|লুটিয়ে|পড়ে|অজ্ঞান|ধপাস|উল্টে/i;
/** something that falls or is dropped into the water ("the first letters fell into the sea") */
const INTO_WATER = /\b(?:fell|falls?|falling|fallen|dropped|drops?|tumbled?|sank|sinks?|splash\w*)\s+(?:\w+\s+){0,2}(?:into|in)\s+(?:the\s+)?(?:sea|water|river|waves|ocean|pond|lake|bay)\b|(?:পানিতে|জলে|সমুদ্রে|নদীতে|পুকুরে)\s*(?:পড়ে|পড়ল|পড়লো|ডুবে)/i;
const BALL = /ball|বল\b|ফুটবল|football|cricket|ক্রিকেট|stone|ঢিল|পাথর|shoe|জুতা|জুতো|চটি|স্যান্ডেল/i;
/**
 * What a line plainly says happens, read from its words (the fallback only: the Supervisor reads the story). It
 * needs a designed object to act with, so a script with no ball in its things gives nothing.
 */
export function happensFromWords(line: string, who: string, t: SceneTimeline, opts: { dropsBy?: "anyone" } = {}): Happen[] {
  const things = (t.things ?? []).filter((x) => !x.voice && (x.height ?? 1) <= 0.7 && x.id !== who);
  if (!who) return [];
  // a creature (a gull with a letter bag) may let something fall; everything else here is a person's
  if (!(t.characters ?? []).some((c) => c.id === who)) {
    if (opts.dropsBy !== "anyone" || !(t.things ?? []).some((x) => x.id === who)) return [];
    const it = INTO_WATER.test(line) || /\b(?:drops?|dropped|lets? go of)\b|ফেলে দে/i.test(line) ? things.find((x) => [x.id, ...(x.what ?? "").toLowerCase().split(/[^\p{L}]+/u)].some((w) => w.length >= 3 && !/^(?:the|and|with|small|big|tiny|old|new|glowing)$/.test(w) && new RegExp(`\\b${w}`, "iu").test(line))) : undefined;
    return it ? [{ kind: "drop", who, thing: it.id }] : [];
  }
  // falling down and dropping something are named in so many words; the Supervisor sees them too, this is the floor
  const out: Happen[] = [];
  const named = (x: { id: string; what: string }) => [x.id, ...x.what.toLowerCase().split(/[^\p{L}]+/u)].some((w) => w.length >= 3 && !/^(?:the|and|with|small|big|tiny|old|new|glowing)$/.test(w) && new RegExp(`\\b${w}`, "iu").test(line));
  const dropped = (/\b(?:drops?|dropped|slips? (?:out of|from)|falls? (?:out of|from) (?:his|her|their) hands?|lets? go of|fumbles?)\b|হাত থেকে (?:পড়ে|ফস্কে)|ফেলে দে/i.test(line) || INTO_WATER.test(line)) ? things.find(named) : undefined;
  if (/\b(?:collapses?|collapsed|faints?|fainted|falls? (?:down|over|flat|onto|to the (?:floor|ground))|slumps? (?:to|onto) the floor|trips?|tripped|keels over)\b|আছাড়|লুটিয়ে পড়|পড়ে গেল|পড়ে যায়|অজ্ঞান/i.test(line)) out.push({ kind: "fall", who });
  if (dropped) out.push({ kind: "drop", who, thing: dropped.id });
  const ball = things.find((x) => BALL.test(`${x.id} ${x.what}`));
  if (!ball) return out;
  const kick = /kick|shoot|শট|কিক|লাথি/i.test(line), thrown = /throw|ছুড়|ছুঁড়|ঢিল মার/i.test(line);
  if (!kick && !thrown) return out;
  const miss = /miss|মিস|লাগল না|লাগলো না|লাগেনি|বাইরে|ফসকা/i.test(line);
  const target = things.find((x) => x.id !== ball.id);
  return [...out, { kind: kick ? "kick" : "throw", who, thing: ball.id, to: miss || !target ? "off" : pieceId(target.id), result: miss ? "miss" : "hit" }];
}

/** everybody who can be on screen: the designed people, and the designed things */
export const castIds = (t: SceneTimeline) => ({ people: (t.characters ?? []).map((c) => c.id), things: (t.things ?? []).map((x) => x.id) });

/** words that put some person in a story without their name */
const SOMEBODY = /\b(?:he|she|they|his|her|boy|girl|man|woman|men|women|people|person|child|children|kids?|mother|father|friends?|doctor|teacher|farmer|soldier|guide|presenter|host|anchor|i|we|you)\b|ছেলে|মেয়ে|মেয়ে|লোক|মানুষ|সে\s|তিনি|তারা|ওরা|শিশু|বাচ্চা|মা\s|বাবা|বন্ধু|ডাক্তার|শিক্ষক|কৃষক|আমি|আমরা|তুমি|আপনি/i;
/**
 * People the script never had: a volcano told by a voice gets no man who stands by and shows it (a style that plans for
 * somebody adds one of its own before the studio sees the script). Only where the report lists no cast, nobody speaks as
 * them, no scene of the writer's puts them there and no word is about a person at all.
 */
export function inventedPeople(t: SceneTimeline): Set<string> {
  const p = t.production, all = t.scenes.map((s) => `${s.voiceover ?? ""} ${s.shot ?? ""} ${s.subtext ?? ""}`).join(" ");
  if (!p?.cast || p.cast.length || p.people === "guide" || SOMEBODY.test(`${all} `)) return new Set();
  return new Set((t.characters ?? []).filter((c) => !t.scenes.some((s) => s.speaker === c.id || (s.present ?? []).includes(c.id)) && mention(all, [c.id, c.name ?? ""]) === Infinity).map((c) => c.id));
}

/**
 * L0: the brief the code can write by itself from the script (the writer's place notes, cast lists and the
 * words of each line). It is what every role falls back on, so it is always complete and valid.
 */
export function seedBrief(t: SceneTimeline): Brief {
  const p = t.production;
  const extra = inventedPeople(t), { people: all, things } = castIds(t), people = all.filter((x) => !extra.has(x));
  const known = new Set([...people, ...things]);
  // "nobody on screen" is for an explainer with no cast. A story with a designed character, or a designed thing with
  // a voice (a robot, a talking cat), has somebody to show, whatever the analysis' `people` said (a robot-and-cat
  // story was once read as "none" and staged as an empty room)
  const living = people.length > 0 || (t.things ?? []).some((x) => !!x.voice?.trim());
  const none = (p?.people === "none" && !living) || !known.size || (extra.size > 0 && !living);
  const script = t.scenes.map((s) => s.voiceover).join(" ");
  // who a line or its shot names: a character by id or name, a designed thing by the words of its id
  const named = (s: SceneTimeline["scenes"][number]) => {
    const text = `${s.voiceover ?? ""} ${s.shot ?? ""} ${s.subtext ?? ""}`.toLowerCase();
    const has = (w: string) => !!w && w.length >= 2 && (/[a-z]/.test(w) ? new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text) : text.includes(w));
    const who = (t.characters ?? []).filter((c) => has(c.id.toLowerCase()) || has((c.name ?? "").toLowerCase())).map((c) => c.id);
    const what = (t.things ?? []).filter((x) => x.voice?.trim() || /\b(?:cat|dog|robot|cow|goat|bird|ghost|alien|monster|creature|animal)s?\b/i.test(x.what ?? "")).filter((x) => has(x.id.replace(/[-_]/g, " ").toLowerCase())).map((x) => x.id);
    return [...who, ...what];
  };
  const places: BriefPlace[] = [];
  const keys: string[] = [];
  const where: number[] = [];
  for (const s of t.scenes) {
    const note = s.place ? `${s.place.kind} ${s.place.detail ?? ""}` : "", detail = String(s.place?.detail ?? "").replace(/^[a-z]+: ?/, "");
    // the moon, the sea floor, a boxing ring: places the list of kinds has no word for. The writer's note names it, or the picture puts somebody in it
    // (no note at all: what the picture opens with is its place, and before any place is known, what the picture shows)
    const spot = s.place ? "" : spotOf(s.shot ?? ""), head = s.place ? "" : headingOf(s.shot ?? "", (t.characters ?? []).map((c) => c.name ?? "")) || spot, shown = s.place ? "other" : guessKind(head) !== "other" ? guessKind(head) : where.length ? "other" : guessKind(literal(s.shot ?? ""));
    const own = placeWord(detail, true) ?? (head ? placeWord(head, true) : undefined) ?? (!detail && guessKind(note) === "other" ? placeWord(s.shot ?? "") : undefined);
    // (two places of one kind are two places when they are not the same place at all)
    const key = s.place ? `${s.place.kind}|${timeOf(String(s.place.time))}|${own?.key ?? ""}` : own ? `|${own.key}` : shown !== "other" ? `|${shown}` : spot ? `|${spot}` : "";
    let idx = key ? keys.indexOf(key) : where.length ? where[where.length - 1] : -1;
    if (idx < 0 && places.length < (own || spot ? 5 : 3)) {
      const wide = `${(p?.places ?? []).map((x) => `${x.name} ${x.look}`).join(" ")} ${script}`;
      // the writer's own place word first; the whole script settles what the note leaves open
      const kind = note && guessKind(note) !== "other" ? guessKind(note) : own || detail.length > 3 || spot && shown === "other" ? "other" : shown !== "other" ? shown : guessKind(wide);
      const k = KIND[kind];
      // a carriage, a lift, a cabin is a room whatever the rest of the story says about outside
      const indoor = !own && spot && kind === "other" ? !/bus|platform|station|court ?yard|balcony|airport|parking|car park|স্টপ|স্ট্যান্ড|প্ল্যাটফর্ম|স্টেশন|বারান্দা/i.test(spot) : own && (k.indoor === null || kind === "gym") ? SHUT(own) : k.indoor ?? (/কামরা|ভেতর|ভিতর|কেবিন|লিফট|carriage|compartment|cabin|elevator|\b(?:inside|room|lift)\b/i.test(note) || !/outdoor|outside|open[- ]air|বাইরে|খোলা|আকাশ/i.test(detail.length > 3 ? note : `${note} ${wide}`) && !(!s.place && OUT_SEEN.test(literal(s.shot ?? "")) && !/\binside\b|\broom\b|ঘরের|ভেতর|ভিতর/i.test(s.shot ?? "")));
      places.push({ id: `p${places.length + 1}`, name: p?.places?.[places.length]?.name ?? (s.place?.kind ? String(s.place.kind) : kind), kind, indoor, time: timeOf(String(s.place?.time ?? "day")), backdrop: indoor || k.backdrop === "none" ? "none" : (kind === "street" && /গ্রাম|মেঠো|বটগাছ|ধানক্ষেত|village|\blane through|rural/i.test(note)) ? "village" : k.backdrop, pieces: [], ...(s.place?.detail ? { detail: String(s.place.detail) } : own ? { detail: String(s.shot ?? "").slice(0, 160) } : spot && kind === "other" ? { detail: spot } : {}) });
      keys.push(key);
      idx = places.length - 1;
    }
    where.push(Math.max(0, idx < 0 ? places.length - 1 : idx));
  }
  const told0 = new Set<string>(), notes = t.scenes.map((s) => noteOnce(s.shot ?? "", told0));
  const scenes: BriefScene[] = t.scenes.map((s, i) => {
    const given = none ? [] : [...new Set([...(s.speaker ? [s.speaker] : []), ...(s.cast ?? []).map((c) => c.who), ...(s.present ?? [])])].filter((w) => known.has(w) && inView(s, w)).slice(0, 2);
    // a scene the writer gave nobody: whoever its line or shot names (a narrated story told over its own people)
    const seen = none || s.present || s.cast?.length ? [] : (t.characters ?? []).filter((c) => known.has(c.id) && !given.includes(c.id) && mention(s.shot ?? "", [c.name ?? ""]) < Infinity).map((c) => c.id);
    const present = given.length || none ? [...given, ...seen].slice(0, 2) : [...new Set(named(s))].filter((w) => known.has(w)).slice(0, 2);
    // the speaker's own mood; one the cast list leaves out gets nobody else's. Under a narrator's voice or in a silent shot nobody smiles unless the words themselves are glad
    const told = !s.speaker || s.narrated === true, mood0 = String((s.cast ?? []).find((c) => c.who === s.speaker)?.mood ?? (told ? s.cast?.[0]?.mood : undefined) ?? "neutral");
    const mood = told && MOOD_OF[mood0] === "happy" && !GLAD.test(`${s.voiceover} ${s.shot ?? ""}`) ? "neutral" : mood0;
    // a story with a group in it: whoever the line is not between is still there, watching
    const watchers = none || (people.length <= FRONT_ROW && !s.present) ? [] : people.filter((w) => !present.includes(w) && inView(s, w)).slice(0, ON_STAGE - present.length);
    return { line: s.voiceover, seen: (notes[i] || (s.shot ? "" : s.subtext) || "").slice(0, 600), speaker: s.speaker ?? "", narrated: s.narrated === true, place: where[i], present, watchers, happens: happensFromWords(`${s.voiceover} ${notes[i]}`, s.speaker ?? present[0] ?? "", t), reacts: [], emotion: MOOD_OF[mood] ?? "neutral", beat: beatAt(i, t.scenes.length), focus: present[0] ?? "", event: /knock|টোকা|কড়া নাড়|ঠক ঠক/i.test(s.voiceover) ? "knock" : "none" };
  });
  // what the lines name, and what a place of this kind cannot be recognised without
  for (const [i, pl] of places.entries()) {
    const here = scenes.map((s, n) => ({ s, n })).filter((x) => x.s.place === i);
    const add = (id: string, usedBy: number[]) => { const k = KNOWN[id]; if (k && !pl.pieces.some((x) => x.id === pieceId(id)) && !known.has(id)) pl.pieces.push({ id: pieceId(id), what: k.what, use: k.use, size: k.size, usedBy }); };
    for (const [id, k] of Object.entries(KNOWN)) {
      if (k.outdoor !== undefined ? k.outdoor === pl.indoor : !!k.kit && !pl.indoor && PIECES[k.kit]?.where === "room") continue;
      const usedBy = here.filter((x) => k.words.test(x.s.line)).map((x) => x.n);
      if (usedBy.length) add(id, usedBy);
    }
    for (const id of mustOf(pl.kind, pl.detail ?? "")) add(id, []);
  }
  const roster: Roster[] = [
    ...(t.characters ?? []).map((c, i) => ({ id: c.id, kind: (i === 0 ? "lead" : "support") as Roster["kind"], role: p?.cast?.find((x) => x.id === c.id)?.role ?? "", relation: "" })),
    ...(t.things ?? []).map((x) => ({ id: x.id, kind: (x.voice || scenes.some((s) => s.speaker === x.id || s.present.includes(x.id)) || ["walk", "hop", "fly", "crawl", "swim", "float"].includes(x.motion) ? "creature" : "prop") as Roster["kind"], role: x.what ?? "", relation: "" })),
  ];
  // the writer's own designed objects stand in the place they are spoken of
  for (const r of roster) if (r.kind === "prop") {
    const used = scenes.flatMap((s, i) => (s.line.toLowerCase().includes(r.id) ? [i] : []));
    places[scenes[used[0] ?? 0]?.place ?? 0]?.pieces.unshift({ id: pieceId(r.id), what: r.role || r.id, use: "decor", size: "medium", usedBy: used.length ? used : [0] });
  }
  return settle({ logline: p?.logline || t.title, genre: p?.genre ?? [], tone: p?.tone ?? "", format: p?.format ?? "story", people: (none ? "none" : p?.people && p.people !== "none" ? p.people : "cast") as Brief["people"], style: t.template, scenes, places, roster }, t);
}

// ───────────── the Script Supervisor's answer, and putting it right ─────────────
const sceneNumbers = z.preprocess((v) => (Array.isArray(v) ? v : v == null ? [] : [v]).map(Number).filter(Number.isFinite), z.array(z.number()));
export const SupervisorSchema = z.object({
  places: arr(z.object({ id: str(12), name: str(60), kind: str(16), indoor: bool, time: str(10), backdrop: str(12), pieces: arr(z.object({ id: str(40), what: str(90), use: str(10), size: str(8), usedBy: sceneNumbers }), 8) }), 4),
  roster: arr(z.object({ id: str(24), kind: str(10), role: str(80), relation: str(100) }), 12),
  carried: arr(z.object({ id: str(40), what: str(90) }), 5),
  scenes: arr(z.object({
    n: num, place: str(12), present: words(6), watchers: words(6), emotion: str(12), beat: str(8), focus: str(40), event: str(10),
    happens: arr(z.object({ kind: str(8), who: str(24), thing: str(40), to: str(40), result: str(8), count: num }), 4),
    reacts: arr(z.object({ who: str(24), how: str(10) }), 8),
  }), 20),
});
export type SupervisorRaw = z.infer<typeof SupervisorSchema>;

/**
 * Makes the Supervisor's answer safe to build on: one brief scene per script scene, only ids that exist, the
 * speaker in the scene, at most three places, outdoors where the kind of place is outdoors, and pieces within
 * budget. Returns null when the answer has nothing to build on.
 */
/** the carried examples the Supervisor's prompt gives, and the words a script uses when it really has one */
const PROMPT_EXAMPLES: [RegExp, RegExp][] = [
  [/cricket|\bbat\b/i, /cricket|\bbat\b|ক্রিকেট|ব্যাট/i], [/marksheet|mark sheet|report card/i, /mark ?sheet|report card|result|মার্কশিট|রেজাল্ট|ফলাফল/i],
  [/water bottle/i, /bottle|বোতল/i],
];

export function repairBrief(raw: SupervisorRaw, seed: Brief, t: SceneTimeline): Brief | null {
  if (!raw.places.length || !raw.scenes.length) return null;
  const { people: all, things } = castIds(t), extra = inventedPeople(t), people = all.filter((x) => !extra.has(x));
  const known = new Set([...people, ...things]);
  const none = seed.people === "none";
  // a village only when the script speaks of one: else the place the code read from the words, whatever the AI called it
  const rural = VILLAGE_WORDS.test(literal([t.title, t.direction, ...t.scenes.flatMap((s) => [s.voiceover, s.shot, s.subtext, s.place?.kind, s.place?.detail])].filter(Boolean).join(". ")));
  const places: BriefPlace[] = raw.places.slice(0, 3).map((pl0, i) => {
    const said0 = pick(PLACE_KINDS, pl0.kind, "other"), kind0 = said0 === "other" ? guessKind(`${pl0.kind ?? ""} ${pl0.name ?? ""}`) : said0, invented = !rural && (kind0 === "village" || VILLAGE_WORDS.test(pl0.name ?? ""));
    const mineAt = invented ? seed.places[seed.scenes[raw.scenes.findIndex((s) => s.place && s.place === pl0.id)]?.place ?? 0] ?? seed.places[0] : undefined, pl = mineAt ? { ...pl0, name: mineAt.name, kind: mineAt.kind as string, indoor: mineAt.indoor, backdrop: mineAt.backdrop as string, pieces: pl0.pieces.filter((c) => !VILLAGE_WORDS.test(`${c.id ?? ""} ${c.what ?? ""}`)) } : pl0;
    const said = pick(PLACE_KINDS, pl.kind, "other");
    const kind = said === "other" ? guessKind(`${pl.kind ?? ""} ${pl.name ?? ""}`) : said;
    const k = KIND[kind];
    // a road, a field, a ghat or a rooftop is outdoors whatever was ticked; a gym is indoors
    const indoor = k.indoor ?? pl.indoor ?? true;
    const time = pick(["day", "evening", "night"] as const, pl.time === "golden" ? "evening" : pl.time, "day");
    const back = pick(BACKDROPS, pl.backdrop, k.backdrop);
    const pieces: BriefPiece[] = [];
    for (const c of pl.pieces) {
      const id = pieceId(c.id || c.what);
      // a person is never a set piece
      if (!id || people.includes(id) || pieces.some((x) => x.id === id)) continue;
      pieces.push({ id, what: (c.what || id.replace(/-/g, " ")).slice(0, 80), use: pick(USES, c.use, Object.entries(KNOWN).find(([k]) => pieceId(k) === id)?.[1].use ?? "decor"), size: pick(SIZES, c.size, "medium"), usedBy: [...new Set(c.usedBy.map((n) => Math.round(n) - 1).filter((n) => n >= 0 && n < t.scenes.length))] });
    }
    return { id: (pl.id || `p${i + 1}`).toLowerCase(), name: pl.name || kind, kind, indoor, time, backdrop: indoor ? "none" : back === "none" ? k.backdrop : back, pieces };
  });
  // what is held in the hand, kicked or thrown is a thing, not furniture (the rig already has a phone, a book, a cup, money and a bag)
  // (a cheap model echoes the prompt's own examples: a cricket bat in a kabaddi match. An example object is kept only
  // when the script itself names it)
  const told = [t.title ?? "", t.direction ?? "", ...t.scenes.map((s) => s.voiceover ?? ""), (() => { try { return JSON.stringify(t.script ?? ""); } catch { return ""; } })()].join(" ");
  const echoed = (what: string) => PROMPT_EXAMPLES.some(([re, said]) => re.test(what) && !said.test(told));
  const carried = raw.carried.map((c) => ({ id: pieceId(c.id || c.what), what: (c.what || c.id || "").slice(0, 80) })).filter((c, i, l) => c.id && c.what && !known.has(c.id) && !things.some((x) => pieceId(x) === c.id) && !/^(phone|book|cup|money|bag)$/.test(c.id) && !echoed(`${c.id} ${c.what}`) && l.findIndex((x) => x.id === c.id) === i).slice(0, 4);
  const carriedIds = new Map(carried.map((c) => [c.id, c.id]));
  for (const pl of places) pl.pieces = pl.pieces.filter((x) => !carried.some((c) => c.id === x.id));
  const byId = new Map(places.map((pl, i) => [pl.id, i]));
  // scenes by their number when the model gave one, else in order
  const numbered = raw.scenes.every((s) => s.n !== undefined) && new Set(raw.scenes.map((s) => Math.round(s.n!))).size === raw.scenes.length;
  let last = 0;
  const scenes: BriefScene[] = t.scenes.map((_, i) => {
    const s = numbered ? raw.scenes.find((x) => Math.round(x.n!) === i + 1) : raw.scenes[i];
    const base = seed.scenes[i];
    if (!s) return { ...base, place: Math.min(last, places.length - 1) };
    const place = byId.get((s.place ?? "").toLowerCase()) ?? (/^\d+$/.test(s.place ?? "") && places[Number(s.place) - 1] ? Number(s.place) - 1 : last);
    last = place;
    const pieceIds = new Set(places[place].pieces.map((c) => c.id));
    let present = none ? [] : [...new Set(s.present.map((w) => w.toLowerCase()))].filter((w) => known.has(w) && inView(t.scenes[i], w));
    // whoever speaks is seen; a third face only when the Supervisor itself put three in the line
    if (!none && base.speaker && known.has(base.speaker) && inView(t.scenes[i], base.speaker) && !present.includes(base.speaker)) present = [base.speaker, ...present];
    // what happens: only with ids that exist; an object named here that nobody ordered is ordered now (carried)
    const idOf = (v: string | undefined) => { const w = (v ?? "").toLowerCase().trim(); return known.has(w) ? w : things.find((x) => pieceId(x) === pieceId(w)) ?? w; };
    const happens: Happen[] = [];
    const sc = t.scenes[i];
    const words = `${sc?.voiceover ?? ""} ${sc?.shot ?? ""} ${sc?.subtext ?? ""}`;
    for (const h of s.happens) {
      const kind = pick(ACTION_KINDS, h.kind === "shoot" ? "kick" : h.kind === "strike" || h.kind === "slap" || h.kind === "push" ? "hit" : h.kind === "pass" || h.kind === "hand" ? "give" : h.kind, "" as ActionKind);
      if (!kind) continue;
      // nobody falls unless the script says so (a cheap model reads "he brakes beside her" as a fall)
      if (kind === "fall" && !FALL_WORDS.test(words)) continue;
      const who = idOf(h.who), thing = idOf(h.thing), toRaw = idOf(h.to);
      const doer = people.includes(who) ? who : "";
      if (kind !== "fall" && !doer) continue;
      let obj = things.includes(thing) ? thing : carriedIds.get(pieceId(thing)) ?? "";
      // an everyday object (a phone, a cup) that is dropped, thrown or handed over leaves the hand: it becomes a
      // designed thing of its own, so it can fall, fly and break on the stage
      const everyday = /^(?:phone|mobile|smartphone|cellphone|book|cup|glass|money|bag)$/.test(pieceId(thing)) || /\bphone\b/.test(thing);
      if (!obj && everyday && (kind === "drop" || kind === "throw" || kind === "give")) {
        const id = /phone|mobile/.test(thing) ? "phone" : pieceId(thing);
        if (!carried.some((c) => c.id === id)) carried.push({ id, what: id === "phone" ? "a smartphone with a glowing screen" : `a ${thing}` });
        carriedIds.set(id, id);
        obj = id;
      }
      if ((kind === "kick" || kind === "throw" || kind === "give" || kind === "drop") && !obj) continue;
      // aimed at a person, at a piece of the place, or at a designed thing (which is then stood in the place as a piece)
      const aimedThing = toRaw && things.some((x) => pieceId(x) === pieceId(toRaw)) && pieceId(toRaw) !== pieceId(obj);
      const to = people.includes(toRaw) && toRaw !== doer ? toRaw : pieceIds.has(pieceId(toRaw)) || aimedThing ? pieceId(toRaw) : kind === "kick" || kind === "throw" ? "off" : "";
      // a person who falls down is a fall with nobody else involved
      if (kind === "fall" && !to && doer) { happens.push({ kind, who: doer }); if (happens.length >= 3) break; continue; }
      if (kind === "fall" && people.includes(toRaw)) { happens.push({ kind, who: toRaw }); if (happens.length >= 3) break; continue; }
      if ((kind === "give" && !people.includes(to)) || ((kind === "hit" || kind === "fall") && !to)) continue;
      const result = kind === "kick" || kind === "throw" ? pick(["hit", "miss", "catch"] as const, h.result, to === "off" ? "miss" : "hit") : undefined;
      happens.push({ kind, ...(doer ? { who: doer } : {}), ...(obj ? { thing: obj } : {}), ...(to ? { to: result === "miss" && !to ? "off" : to } : {}), ...(result ? { result: result === "catch" && !people.includes(to) ? "hit" : result } : {}), ...(h.count !== undefined && h.count >= 1 ? { count: Math.max(1, Math.min(5, Math.round(h.count))) } : {}) });
      if (happens.length >= 3) break;
    }
    // whoever acts is in the front row; everybody else the Supervisor saw is in the back row
    for (const h of happens) for (const w of [h.who, people.includes(h.to ?? "") ? h.to : undefined]) if (w && !present.includes(w)) present.push(w);
    const asked = none ? [] : [...new Set(s.watchers.map((w) => w.toLowerCase()))].filter((w) => people.includes(w) && inView(t.scenes[i], w));
    const lead = [base.speaker, ...happens.flatMap((h) => [h.who ?? "", h.to ?? ""])].filter((w) => present.includes(w));
    const front = [...new Set([...lead, ...present.filter((w) => !asked.includes(w) || lead.includes(w))])].slice(0, FRONT_ROW);
    const watchers = [...new Set([...present, ...asked])].filter((w) => !front.includes(w) && people.includes(w)).slice(0, ON_STAGE - front.length);
    const here = new Set([...front, ...watchers]);
    const reacts = s.reacts.map((r) => ({ who: (r.who ?? "").toLowerCase(), how: pick(REACTIONS, r.how === "gasp" || r.how === "shocked" || r.how === "surprise" ? "shock" : r.how === "mock" || r.how === "taunt" ? "jeer" : r.how, "" as Reaction) })).filter((r, k, l) => r.how && here.has(r.who) && people.includes(r.who) && l.findIndex((x) => x.who === r.who) === k);
    const focus = (s.focus ?? "").toLowerCase();
    return { ...base, place, present: front, watchers, happens, reacts, emotion: pick(MOODS, s.emotion, base.emotion), beat: pick(BEATS, s.beat, base.beat), focus: known.has(focus) ? focus : pieceIds.has(pieceId(focus)) ? pieceId(focus) : front[0] ?? "", event: pick(EVENTS, s.event, base.event) };
  });
  // the script's own places are facts: a moon the answer made a village stays the moon, with whatever furniture was ordered for it
  const mine = new Map<number, number>();
  scenes.forEach((sc, i) => {
    const from = seed.scenes[i].place, told = seed.places[from], word = told && ownPlace(told), asked = places[sc.place]; if (!told || !asked) return;
    const kind = asked.kind, wrong = word ? true : told.kind === "other" && !!told.detail && kind !== "other" && KIND[kind].indoor === false && !KIND[kind].words.test(told.detail) && !(kind === "village" && VILLAGE_WORDS.test(told.detail));
    if (!wrong) return;
    if (!mine.has(from)) { mine.set(from, places.length); places.push({ ...told, id: `own${from + 1}`, pieces: [...told.pieces] }); }
    const to = places[mine.get(from)!]; for (const c of asked.pieces) if (c.usedBy.includes(i) && (to.indoor || c.use !== "wall") && !to.pieces.some((x) => x.id === c.id)) to.pieces.push({ ...c });
    sc.place = mine.get(from)!;
  });
  const roster: Roster[] = seed.roster.map((r) => {
    const m = raw.roster.find((x) => (x.id ?? "").toLowerCase() === r.id);
    // a designed thing stays a thing and a person a person, whatever the list says
    const said = pick(ROSTER_KINDS, m?.kind, r.kind);
    const isThing = said === "creature" || said === "prop";
    const kind = things.includes(r.id) ? (r.kind === "creature" || !isThing ? r.kind : said) : isThing ? r.kind : said;
    return { id: r.id, kind, role: m?.role || r.role, relation: m?.relation || r.relation };
  });
  // a carried thing nothing ever happens with, beyond the two a reel has room for, is left out
  const acted = new Set(scenes.flatMap((sc) => (sc.happens ?? []).map((h) => h.thing)));
  // (an example object a "happens" item named is checked against the script too)
  const kept = carried.filter((c) => !echoed(`${c.id} ${c.what}`)).filter((c, i, all) => acted.has(c.id) || all.slice(0, i + 1).filter((x) => !acted.has(x.id)).length <= 2).slice(0, 3);
  return settle({ ...seed, scenes, places, roster, carried: kept }, t);
}

/**
 * The rules every brief keeps, whoever wrote it: places nobody plays in are dropped; a place holds only what
 * the script uses, the pieces the scenes use first, within the art style's piece budget and the reel's; a
 * thing that acts is not also furniture; where somebody knocks there is a door.
 */
export function settle(b: Brief, t: SceneTimeline): Brief {
  b = { ...b, places: b.places.map(outdoorsWhereNamed) };
  const max = Math.min(PLACE_PIECES, b.look?.maxPieces ?? MAX_PIECES[b.style] ?? 4);
  const usedPlaces = [...new Set(b.scenes.map((s) => s.place))].filter((i) => b.places[i]).sort((x, y) => x - y);
  const places = usedPlaces.map((i) => ({ ...b.places[i], pieces: b.places[i].pieces.map((c) => ({ ...c })) }));
  const scenes = b.scenes.map((s) => ({ ...s, place: Math.max(0, usedPlaces.indexOf(s.place)) }));
  // a thing the line says is dropped or falls into the water is SEEN falling, whatever the Supervisor listed: the
  // first person on stage lets it go (a story beat "the first letters fell into the sea" is not only said)
  const people0 = new Set((t.characters ?? []).map((c) => c.id));
  for (const [n, sc] of scenes.entries()) {
    const doer = people0.has(sc.speaker) && sc.present.includes(sc.speaker) ? sc.speaker : sc.present.find((w) => people0.has(w)) ?? sc.present[0];
    if (!doer) continue;
    const drops = happensFromWords(`${sc.line} ${sc.seen ?? ""}`, doer, t, { dropsBy: "anyone" }).filter((h) => h.kind === "drop" && h.thing && !(sc.happens ?? []).some((x) => x.thing === h.thing));
    if (drops.length) scenes[n] = { ...sc, happens: [...(sc.happens ?? []), ...drops].slice(0, 4) };
  }
  const acting = new Set(scenes.flatMap((s) => s.present));
  const people = new Set((t.characters ?? []).map((c) => c.id));
  const things = new Set((t.things ?? []).map((x) => pieceId(x.id)));
  let budget = REEL_PIECES;
  const whats = new Map<string, string>();
  for (const [i, pl] of places.entries()) {
    const here = scenes.map((s, n) => ({ s, n })).filter((x) => x.s.place === i);
    const mine = new Set(here.map((x) => x.n));
    // the hour the script itself names wins over a guess: a place it calls night (neon, the moon, the night sky) is night
    const said = here.map((x) => `${x.s.seen ?? ""} ${x.s.line}`).join(" ");
    // (a ready script gives every place its hour outright, "living: …" as in guessKind above: that is not guessed at)
    const own = here.map((x) => t.scenes[x.n]?.place).find((p) => p && Object.hasOwn(KIND, (p.detail ?? "").match(/^([a-z]+): /)?.[1] ?? ""));
    const hour = own ? timeOf(String(own.time)) : timeNamed(said);
    if (hour) pl.time = hour;
    // a vehicle somebody gets into or rides in this place is there to get into ("দাদি রিকশায় উঠে বসল"), whatever was ordered
    if (!pl.indoor) for (const [id, k] of Object.entries(KNOWN)) {
      if (k.use !== "vehicle" || k.outdoor === false) continue;
      const usedBy = here.filter((x) => boards(`${x.s.seen ?? ""} ${x.s.line}`, k.words)).map((x) => x.n);
      if (!usedBy.length) continue;
      const has = pl.pieces.find((c) => c.use === "vehicle" && (c.id === pieceId(id) || k.words.test(`${c.id} ${c.what}`)));
      if (has) has.usedBy = [...new Set([...has.usedBy, ...usedBy])];
      else pl.pieces.unshift({ id: pieceId(id), what: k.what, use: "vehicle", size: k.size, usedBy });
    }
    // the engine hangs wall pieces only on a room's wall: outdoors there is none
    let list = pl.pieces.filter((c) => !acting.has(c.id) && !people.has(c.id) && (pl.indoor || c.use !== "wall"));
    for (const c of list) {
      c.usedBy = [...new Set([...c.usedBy.filter((n) => mine.has(n)), ...here.filter((x) => x.s.focus === c.id).map((x) => x.n)])].sort((x, y) => x - y);
      // the same word for a different object in another place gets its own design
      if (whats.has(c.id) && whats.get(c.id) !== c.what) { const old = c.id; c.id = `${old.slice(0, 22)}${i + 1}`; for (const x of here) if (x.s.focus === old) x.s.focus = c.id; }
      whats.set(c.id, c.what);
    }
    const knock = here.find((x) => x.s.event === "knock");
    if (knock && !list.some((c) => c.use === "doorway")) list.unshift({ id: whats.has("door") && whats.get("door") !== KNOWN.door.what ? `door${i + 1}` : "door", what: KNOWN.door.what, use: "doorway", size: "large", usedBy: [knock.n] });
    // what the scenes use comes first, so that is what stays when the place is over budget
    list = list.map((c, n) => ({ c, n })).sort((x, y) => Number(y.c.usedBy.length > 0) - Number(x.c.usedBy.length > 0) || x.n - y.n).map((x) => x.c);
    pl.pieces = list.slice(0, max).slice(0, Math.max(0, budget));
    budget -= pl.pieces.length;
    const kept = new Set(pl.pieces.map((c) => c.id));
    for (const x of here) if (x.s.focus && !kept.has(x.s.focus) && !acting.has(x.s.focus) && !people.has(x.s.focus) && !things.has(pieceId(x.s.focus)) && !(b.carried ?? []).some((c) => c.id === x.s.focus)) x.s.focus = x.s.present[0] ?? "";
  }
  return { ...b, scenes, places };
}

/** a place whose name is an outdoor landmark (a lighthouse rock, a jetty, the shore, a field, a hill) */
const OUTDOOR_NAME = /\b(?:lighthouses?|rocks?|jett(?:y|ies)|piers?|shores?|seashore|beach(?:es)?|coast\w*|cliffs?|harbou?rs?|docks?|islands?|sea|seas|ocean|waves|bay|river\w*|lakes?|ponds?|ghats?|fields?|meadows?|paddy|hills?|hilltop|mountains?|desert|forest|woods|jungle|garden|courtyard|yard)\b|সমুদ্র|সৈকত|নদী|দ্বীপ|ঘাট|মাঠ|ক্ষেত|পাহাড়|বাতিঘর|জেটি|উঠান|বাগান|জঙ্গল/i;
/** a set piece only the outdoors has, whatever the place is called */
const OUTDOOR_PIECE = /\b(?:lighthouses?|jett(?:y|ies)|piers?|cliffs?|wharf)\b|বাতিঘর|জেটি/i;
/** words that do put a place indoors ("inside the lighthouse", "the keeper's room") */
const INSIDE_NAME = /\b(?:inside|interior|indoors?|rooms?|cabin|hall|kitchen|bedroom|office|corridor|stairs?|stairwell|lobby|shop|store|classroom|ward)\b|ভেতর|ভিতর|ঘর|কক্ষ/i;
const WATER = /\b(?:lighthouses?|rocks?|jett(?:y|ies)|piers?|shores?|seashore|beach(?:es)?|coast\w*|cliffs?|harbou?rs?|docks?|islands?|sea|seas|ocean|waves|bay|river\w*|lakes?|ponds?|ghats?|wharf)\b|সমুদ্র|সৈকত|নদী|দ্বীপ|ঘাট|বাতিঘর|জেটি/i;
const GREEN = /\b(?:forest|woods|jungle|garden)\b|বাগান|জঙ্গল/i;
/**
 * A place the brief put indoors as a generic room (living, other) while its name, or a piece only the outdoors has,
 * says outdoors (a "lighthouse rock" with a jetty is not a drawing room with a ceiling fan): it is made an outdoor
 * place of the kind the words name. A named room ("inside the lighthouse") and the specific rooms keep their walls.
 */
export function outdoorsWhereNamed(pl: BriefPlace): BriefPlace {
  if (!pl.indoor || (pl.kind !== "living" && pl.kind !== "other")) return pl;
  if (INSIDE_NAME.test(pl.name)) return pl;
  const pieceSaysOut = pl.pieces.some((c) => c.use !== "wall" && OUTDOOR_PIECE.test(`${c.id.replace(/-/g, " ")} ${c.what}`));
  if (!OUTDOOR_NAME.test(pl.name) && !pieceSaysOut) return pl;
  const words = `${pl.name} ${pl.pieces.map((c) => `${c.id.replace(/-/g, " ")} ${c.what}`).join(" ")}`;
  const guessed = guessKind(pl.name);
  const kind: PlaceKind = guessed !== "other" && guessed !== "living" && KIND[guessed].indoor === false ? guessed : WATER.test(words) ? "river" : GREEN.test(words) ? "park" : "field";
  return { ...pl, kind, indoor: false, backdrop: KIND[kind].backdrop, pieces: pl.pieces.filter((c) => c.use !== "wall") };
}

/** The time of day a script's words name (null = none): the most named wins, night before evening before day. */
export function timeNamed(text: string): BriefPlace["time"] | null {
  const n = (re: RegExp) => (text.match(re) ?? []).length;
  const night = n(/\b(?:night\w*|midnight|moon\w*|neon|starry|stars? above|after dark|nocturnal)\b|রাত|মধ্যরাত|চাঁদ|নিয়ন|জোছনা/gi);
  const evening = n(/\b(?:evening|dusk|sunset|twilight|golden hour)\b|সন্ধ্যা|গোধূলি|সূর্যাস্ত|বিকেল/gi);
  const day = n(/\b(?:morning|noon|midday|sunny|sunlight|daylight|afternoon)\b|সকাল|দুপুর|রোদ/gi);
  if (!night && !evening && !day) return null;
  return night >= evening && night >= day ? "night" : evening >= day ? "evening" : "day";
}

/** Consecutive scenes in the same place: the director is asked about one run at a time. */
export function runsOf(b: Brief): { place: number; from: number; to: number }[] {
  const runs: { place: number; from: number; to: number }[] = [];
  b.scenes.forEach((s, i) => { const r = runs[runs.length - 1]; if (r && r.place === s.place) r.to = i; else runs.push({ place: s.place, from: i, to: i }); });
  return runs;
}
