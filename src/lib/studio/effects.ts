import type { VfxKind } from "../../remotion/stage/types";
import { literal } from "../../remotion/place/words";

/**
 * What a shot's own words ask to SEE beyond people and furniture: light, energy, smoke, fire, magic, something
 * that flies off. The Director writes these as vfx and lift actions; this is the code's reading of the same
 * words, used when the Director wrote none for a shot that names them, and by the coverage check. English and
 * Bangla. Every rule is about words any script may use, never about one story.
 */
export type VfxOut = { at: number; kind: VfxKind; from?: string; to?: string; color?: string };
export type Cue = { kind: VfxKind; re: RegExp; /** sent at somebody (a bolt): from the doer to the other */ aimed?: boolean; /** where it is: the doer, the other one, a piece the words name, or the sky */ on: "doer" | "other" | "piece" | "sky" };

// Bangla words are matched as whole words where a longer word shares the start: ঢাল is a shield, ঢালছেন is pouring
// tea; ছিটকে পড়া is being thrown off your feet, কাদা ছিটকে is only mud splashing; লিপি alone is any writing (a
// scribe is a লিপিকর), so runes need জাদুর লিপি
export const CUES: Cue[] = [
  { kind: "bolt", aimed: true, on: "doer", re: /\b(?:bolts?|blasts? of|zaps?|zapp\w*|curses?|hex\w*|fires? (?:a|an|the) (?:spell|curse|bolt|blast|ray)|shoots? (?:a |an )?(?:spell|bolt|blast|ray|fireball)|fireballs?|spell (?:hits|flies|strikes))\b|অভিশাপ|জাদুর গোলা|মন্ত্র ছুঁ/i },
  { kind: "beam", aimed: true, on: "doer", re: /\b(?:beams?|rays?|lasers?)\b|রশ্মি/i },
  { kind: "shield", on: "doer", re: /\b(?:shields?|barriers?|force[- ]?fields?|protective dome)\b|ঢাল(?![\u0980-\u09FF])|বর্ম|সুরক্ষা বলয়/i },
  { kind: "runes", on: "piece", re: /\b(?:runes?|glyphs?|glowing (?:letters|script|symbols)|letters of light)\b|জাদুর লিপি|আলোর লিপি|জাদুকরী অক্ষর/i },
  { kind: "sparks", on: "doer", re: /\b(?:sparks?|sparkl\w*|crackl\w*|embers?)\b|স্ফুলিঙ্গ|ফুলকি/i },
  { kind: "burst", on: "other", re: /\b(?:explo\w*|bursts?|blows? up|shockwave)\b|বিস্ফোরণ|ফেটে/i },
  { kind: "steam", on: "piece", re: /\b(?:steam\w*|vapou?r|kettle whistles)\b|বাষ্প|ভাপ/i },
  { kind: "smoke", on: "piece", re: /\b(?:smoke|smoky|smoking|puff of)\b|ধোঁয়া/i },
  { kind: "fire", on: "piece", re: /\b(?:fire|flames?|burning|ablaze|blaz\w*)\b|আগুন|দাউদাউ/i },
  { kind: "lightning", on: "sky", re: /\b(?:lightning|thunderbolt)\b|বজ্রপাত|বিদ্যুৎ চমক/i },
  { kind: "glow", on: "piece", re: /\b(?:glow\w*|shimmer\w*|ignit\w*|lights? up|lit up|luminous|radiant|gleam\w*|magic light)\b|জ্বলজ্বল|জ্বলে ওঠ|ঝলমল|আলো ছড়া/i },
  { kind: "stars", on: "other", re: /\b(?:dizzy|seeing stars|knocked (?:out|backward|back)|stunned|dazed)\b|মাথা ঘুর|(?<!থেকে\s+(?:\S+\s+){0,3})ছিটকে পড়/i },
];

/** Something takes off: a vehicle, a broom, a person flying up. */
export const LIFT = /\b(?:lifts? off|takes? off|flies? (?:up|away|off|into|over)|flying (?:up|away|into|over)|soars?|soaring|floats? up|levitat\w*|rises? (?:into|up into) the (?:air|sky)|into the (?:night |stormy )?sky)\b|উড়ে|উড়াল|আকাশে উঠ|আকাশের দিকে|ভেসে ওঠ|শূন্যে/i;
const VEHICLE = /\b(?:rickshaws?|cars?|bus|buses|taxi|truck|boats?|bikes?|bicycles?|cycles?|scooters?|brooms?|carpets?|balloons?|ships?|planes?|cart)\b|রিকশা|গাড়ি|বাস|নৌকা|সাইকেল|ঝাড়ু|বেলুন|ভ্যান/i;

const esc = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/**
 * The cast's names taken out of the words before they are read for effects: a boy called Bolt, a girl called রশ্মি
 * (Roshmi, "ray") or Blaze is a person, never a zap, a beam or a fire. Latin names match as whole words; Bangla
 * names where no Bangla letter follows (রশ্মির is still her). Ids are read with their dashes as spaces too.
 */
export function maskNames(text: string, names: readonly string[] = []): string {
  let out = text;
  const list = [...new Set(names.flatMap((n) => [n, n.replace(/[-_]+/g, " ")]).map((n) => n.trim()).filter((n) => n.length >= 2))].sort((a, b) => b.length - a.length);
  for (const n of list) {
    const bn = /[\u0980-\u09FF]/.test(n);
    // a Bangla name keeps its case endings (রশ্মির, রশ্মিকে): only a following letter of a longer word stops it
    const re = bn ? new RegExp(`(?<![\u0980-\u09FF])${esc(n)}(?=র|কে|ও|ই|দের|[^\u0980-\u09FF]|$)`, "g") : new RegExp(`\\b${esc(n)}(?:'s|’s)?\\b`, "gi");
    out = out.replace(re, bn ? "সে" : "someone");
  }
  return out;
}

/**
 * Everyday senses of the effect words, read as what they are before the cues: a door bolted, a boy who bolts off,
 * a mother who beams with pride, a man who curses under his breath, rays of morning sun (warm light: a glow).
 */
const NOT_CUES: [RegExp, string][] = [
  [/\bbolt(?:s|ed|ing)? (?:the |a |his |her |their )?(?:door|gate|window|shutter|latch)s?\b/gi, "shuts the door"],
  [/\bbolt(?:s|ed|ing)? (?:out|off|down|up|upright|for|away|from|into|across|through|to|toward|towards|past|home|back)\b/gi, "runs off"],
  [/\bbeam(?:s|ed|ing)? (?:with|at|proudly|happily|brightly|widely|back)\b/gi, "smiles at"],
  [/\bcurs(?:es|ed|ing|e) (?:under|at|loudly|softly|quietly|his|her|their|himself|herself|the)\b/gi, "mutters"],
  [/\b(?:rays? of (?:the )?(?:morning |evening |early |warm |golden |afternoon )?(?:sun|sunlight|light|morning|evening|dawn|hope)|sun ?rays?|sun'?s rays?|x-?rays?)\b/gi, "a warm glow"],
  [/(?:সূর্যের|আলোর|রোদের|ভোরের) রশ্মি/g, "আলো ছড়া"],
  // what fights a fire is not burning, a shot fired is no flame, and nobody who bursts into tears explodes
  [/\bfire[- ]?(?:hoses?|trucks?|engines?|m[ae]n|fighters?|brigade|stations?|extinguishers?|alarms?|escapes?|works?|flies|fly|place|side|wood|proof|drill|exit)\b/gi, "helper"], [/\b(?:fires?|fired|firing) (?:him|her|them|the (?:manager|worker|staff|boss)|at|up|off|back|questions?|a shot|shots)\b/gi, "sends"],
  [/\b(?:burning|on fire|ablaze) (?:with|to|for) (?:anger|rage|shame|desire|love|questions?|curiosity|fever|ideas?)\b|\b(?:stage|court|pitch|form|internet|game|career|streak) (?:is )?on fire\b|\bburst(?:s|ing)? (?:into|out|in|through|with) (?:tears|laugh\w*|song|cry\w*|the (?:room|door)|pride|joy|life|applause)?\b/gi, "feels"],
  [/(?:রাগে|ক্ষোভে|জ্বরে|হিংসায়|লজ্জায়)\s(?:\S+\s)?(?:আগুন|জ্বল|ফেটে)\S*|(?:দামে|দাম|বাজারে)\s(?:\S+\s)?আগুন\S*|(?:হাসিতে|কান্নায়|আনন্দে|উল্লাসে)\s(?:\S+\s)?ফেটে|বুক ফেটে|দমকল\S*|অগ্নিনির্বাপ\S*|আগুন নেভানো\S*/g, "কেউ"],
];
export function plainSense(text: string): string {
  // (a comparison is not there either: "eyes like fire", "আগুনের মতো চোখ")
  return literal(NOT_CUES.reduce((t, [re, to]) => t.replace(re, to), text));
}

/** The effects the words of a shot name, in order of first mention (the cast's names and everyday senses left out). */
const SCREENLIGHT = /\b(?:phone|mobile|screen|laptop|tv|television|monitor|lamp|bulb|torch|flashlight|street ?lights?)\b|ফোন|মোবাইল|স্ক্রিন|পর্দা|বাতি|বাল্ব|টর্চ|ল্যাম্প/i;
export function cuesIn(text: string, names: readonly string[] = []): Cue[] {
  const t = plainSense(maskNames(text, names));
  return CUES.map((c) => ({ c, at: t.search(c.re) }))
    // a phone or a lamp that comes on is lit by itself: no cloud of magic round whoever holds it
    .filter((x) => x.c.kind !== "glow" || x.at < 0 || !SCREENLIGHT.test((t.match(/[^.!?।]+/g) ?? [t]).find((s) => x.c.re.test(s)) ?? "")).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at).map((x) => x.c);
}

/** Steam, smoke and dust also "fly up" (Bangla উড়ে): a sentence about them is no take-off. */
const AIRBORNE = /\b(?:steam|smoke|dust|sparks?|leaves|feathers?|papers?|birds?|crows?|pigeons?)\b|ধোঁয়া|ভাপ|বাষ্প|ধুলো|স্ফুলিঙ্গ|পাতা|পাখি|কাক|কবুতর|কাগজ/i;
/** what comes off somebody's head or shoulders and blows away ("the wig flew off") is dropped, it does not take off; a ride in the same words still does */
const WORN = /\b(?:hair|wigs?|hats?|caps?|scar(?:f|ves)|veils?|turbans?|shawls?|umbrellas?)\b|চুল(?!া)|পরচুলা|টুপি|ওড়না|গামছা|পাগড়ি|ছাতা/i;
const sentencesOf = (t: string) => t.match(/[^.!?।]+[.!?।]*/g) ?? [t];

/** The sentence that says something takes off, when one does: its subject comes before the verb ("the rickshaw lifts off"). */
function liftSentence(text: string, rides = false): string | null {
  // (words in brackets remind of the shot before: what they say has happened already)
  for (const s of sentencesOf(text.replace(/\([^()]*\)/g, " "))) {
    const at = s.search(LIFT);
    if (at < 0 || AIRBORNE.test(s) || (WORN.test(s) && !VEHICLE.test(s))) continue;
    if (!rides) return s;
    const v = s.search(VEHICLE);
    if (v >= 0 && v < at) return s;
  }
  return null;
}

/** True when the words say something takes off or flies up. */
export const liftsIn = (text: string) => liftSentence(text) !== null;

/**
 * The code's own vfx for a shot that names effects, each at its own source: a spell on who casts it and who it is sent
 * at, flames, smoke, steam and a blast on the thing their own sentence says they are on. A source that is not on the set
 * ("the house is on fire", and no house) means no effect: a flame never goes to whoever happens to be speaking.
 */
/** what puts a fire out, or holds steam in somebody's hand, is not what burns */
const QUENCH = /\b(?:hose|extinguisher|bucket|water|sand|sprinkler|ladder)\b|পাইপ|বালতি|পানি|মই/i;
/** light and sparks of somebody's own: they come from a body, a hand, a charm */
const OF_BODY = /\b(?:hands?|palms?|fingers?|eyes?|bod(?:y|ies)|skin|wand|staff|spell|magic\w*|charm|amulet|robot|suit)\b|হাত|চোখ|শরীর|আঙুল|জাদু|তাবিজ|লাঠি/i;
function sourceOf(c: Cue, text: string, names: readonly string[], pieces: { id: string; what: string }[]): { piece?: string; body: boolean } {
  const plain = plainSense(maskNames(text, names)), own = sentencesOf(plain).find((s) => c.re.test(s)) ?? plain, at = Math.max(0, own.search(c.re));
  const fuel = c.kind === "fire" || c.kind === "smoke" ? pieces.filter((p) => !QUENCH.test(`${p.id.replace(/[-_]/g, " ")} ${p.what}`)) : pieces;
  // the thing nearest to the word in its own sentence
  const near = fuel.map((p) => ({ id: p.id, d: nearest(own, p, at) })).filter((x) => x.d < Infinity).sort((a, b) => a.d - b.d)[0];
  return { ...(near ? { piece: near.id } : {}), body: OF_BODY.test(own) };
}
/** a set piece's name in Bangla, for scripts whose pieces are listed in English */
const BN_OF: [RegExp, RegExp][] = [[/\b(?:house|home|hut|building)\b/i, /বাড়ি|বাড়ি|বাসা|ঘর(?!ে ঢ)|ভবন|কুঁড়ে|কুঁড়ে/], [/\bstove|chula|oven\b/i, /চুলা|চুলো|উনুন/], [/\bkettle\b/i, /কেতলি/], [/\b(?:pot|pan)\b/i, /হাঁড়ি|হাঁড়ি|পাতিল|কড়াই|কড়াই/], [/\b(?:cup|tea)\b/i, /কাপ|চা(?=য়|য়|ের|\s)/], [/\bcar\b/i, /গাড়ি|গাড়ি/], [/\bbus\b/i, /বাস/], [/\bboat\b/i, /নৌকা/], [/\btree\b/i, /গাছ/], [/\brocket\b/i, /রকেট/], [/\bvolcano\b/i, /আগ্নেয়গিরি|আগ্নেয়গিরি/], [/\b(?:candle|lamp|lantern)\b/i, /মোমবাতি|প্রদীপ|হারিকেন|কুপি/], [/\bshop|stall|store\b/i, /দোকান/], [/\bfactory\b/i, /কারখানা/], [/\bengine\b/i, /ইঞ্জিন/]];
function nearest(s: string, p: { id: string; what: string }, at: number): number {
  const all = `${p.id.replace(/[-_]/g, " ").replace(/\d+$/, "")} ${p.what}`.toLowerCase(), words = all.split(/[^\p{L}\p{M}]+/u).filter((w) => w.length > 2 && !COMMON.has(w) && w !== "the" && w !== "and"); let d = Infinity;
  for (const w of words) { const r = /[\u0980-\u09FF]/.test(w) ? new RegExp(esc(w), "g") : new RegExp(`\\b${esc(w)}s?\\b`, "gi"); for (const m of s.matchAll(r)) d = Math.min(d, Math.abs(m.index! - at)); }
  for (const [en, bn] of BN_OF) if (en.test(all)) { const i = s.search(bn); if (i >= 0) d = Math.min(d, Math.abs(i - at)); }
  return d;
}
export function effectsFromWords(text: string, doer: string | undefined, other: string | undefined, pieces: { id: string; what: string }[], names: readonly string[] = []): { vfx: VfxOut[]; lift: { to?: string; who?: string } | null } {
  const named = pieceNamed(text, pieces), cues = cuesIn(text, names).slice(0, 4), kinds = new Set(cues.map((c) => c.kind));
  const vfx: VfxOut[] = [];
  cues.forEach((c, k) => {
    const at = Math.min(0.8, 0.25 + k * 0.17);
    const src = sourceOf(c, text, names, pieces), struck = kinds.has("bolt") || kinds.has("beam");
    const where = c.on === "sky" ? "sky"
      : c.kind === "stars" ? other ?? doer
      : c.kind === "burst" ? src.piece ?? (struck ? other : undefined)
      : c.kind === "sparks" || c.kind === "glow" || c.kind === "runes" ? src.piece ?? (src.body || struck || /\bspark(?:l\w*|s in)\b/i.test(text) ? doer : undefined)
      : c.on === "piece" ? src.piece : doer ?? named;
    if (!where) return;
    if (c.aimed) { const to = other ?? named; if (to && to !== where) { vfx.push({ at, kind: c.kind, from: where, to }); return; } vfx.push({ at, kind: "sparks", from: where }); return; }
    vfx.push({ at, kind: c.kind, from: where });
  });
  let lift: { to?: string; who?: string } | null = null;
  const going = liftSentence(text, true);
  if (going) {
    const said = pieceNamed(going, pieces);
    const ride = pieces.find((p) => VEHICLE.test(`${p.id} ${p.what}`) && (said === p.id || !said)) ?? (said ? pieces.find((p) => p.id === said) : undefined);
    // only a ride the set really has is sent up by the code: a person who flies is the Director's call
    lift = ride ? { to: ride.id } : null;
    if (lift && !vfx.some((v) => v.kind === "trail")) vfx.push({ at: 0.35, kind: "trail", from: lift.to ?? lift.who });
  }
  return { vfx: vfx.slice(0, 5), lift };
}

const COMMON = new Set(["with", "from", "that", "this", "into", "onto", "over", "under", "small", "large", "little", "wooden", "metal", "plastic", "old", "worn", "tall", "short", "long", "wide", "round", "square", "painted", "bright", "dark", "light", "white", "black", "blue", "green", "yellow", "orange", "brown", "red", "pink", "grey", "gray", "colorful", "colourful", "heavy", "empty", "full", "front", "back", "side", "pile", "stack", "piece", "made", "some", "their", "there", "where", "which"]);

/** The set piece the words name: its id, or the first word of what it is, written in the text. */
export function pieceNamed(text: string, pieces: { id: string; what: string }[]): string | undefined {
  const t = text.toLowerCase();
  const hit = pieces.map((p) => {
    const words = [p.id, ...p.what.toLowerCase().split(/[^\p{L}\p{M}]+/u).filter((w) => w.length > 3 && !COMMON.has(w))].map((w) => w.toLowerCase());
    const at = Math.min(...words.map((w) => { const i = t.indexOf(w); return i < 0 ? Infinity : i; }));
    return { id: p.id, at };
  }).filter((x) => Number.isFinite(x.at)).sort((a, b) => a.at - b.at)[0];
  return hit?.id;
}
