import { headPhrase } from "../../remotion/creature/plan";
import { z } from "zod";
import { BOTTOMS, CharacterSchema, EXTRAS, HAIRS, TOPS, type Character, type SceneTimeline, type TemplateId } from "../../remotion/schema";
import { ANCHORS, LookSchema, type Look as Look2, type Mark } from "../../remotion/stage/design";
import { cleanLook } from "../../remotion/stage/lookclean";
import { CONTRACT } from "../director/contract";
import { ask, pick, str, words, type Caller, type Source } from "./ask";
import type { Brief, Look } from "./brief";
import { NEUTRALS, snapColour } from "./builds";
import { colourName } from "./palettes";
import { STAFF } from "./staff";
import { castLooks, lookBrief, oldFields, toLook2, withColour, type LookRecord } from "../../remotion/character/look";
import { hash32 } from "../../remotion/stage/seed";
import { figureFromLook } from "../../remotion/character/wire";
import { packLooks } from "../../remotion/packs/costume";
import { installPackLooks } from "../../remotion/packs/lookinstall";
import { reelPackOf } from "./kit6";
import { ageOfPerson, eraOfPeople, personText, type PersonRaw } from "./kit3";

/**
 * Casting: how each person looks and sounds, designed for this story. One call per character, all at once.
 * The look is drawn for the story (`look2`, the LookSchema contract in src/remotion/stage/design.ts: hair,
 * headwear and beard as marks, garments, things they always carry); the older fields (hair, top, bottom,
 * colours) are filled with the nearest values so every renderer and the voices keep working. The top colour
 * is a slot of the Art Director's palette, and no two people share one.
 */
export const HAIR_TONES = { black: "#1f1612", "dark brown": "#3b2618", brown: "#6b4226", henna: "#a5501e", grey: "#9a9a9a", white: "#ecebe6" } as const;
export const SKIN_TONES = ["#e8b98f", "#d9a77e", "#c98f62", "#b97a50", "#a86f45"];
const EXTRA_PAINT = { gold: "#d4a12a", denim: "#3b5a7d", khaki: "#b7a57a", maroon: "#7d2b33", "school white": "#f4f1ea" };

/** A person's skin is a natural tone, whatever a designer wrote (grey, green and blue people are creatures). */
export function naturalSkin<T extends { skin?: string | null; id: string }>(c: T): T {
  const hex = c.skin ?? "";
  const n = /^#[0-9a-f]{6}$/i.test(hex) ? parseInt(hex.slice(1), 16) : -1;
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const ok = n >= 0 && r > g && g > b && r - b > 30 && r > 110 && r - g < 90;
  if (ok) return c;
  return { ...c, skin: SKIN_TONES[[...c.id].reduce((a, ch) => a + ch.charCodeAt(0), 0) % SKIN_TONES.length] };
}

/**
 * A writer sometimes casts a creature as a person (an "alien" with green skin, a blue "jinn"). A person's body
 * cannot be an alien: anybody in the cast who is plainly not human becomes a creature to be designed, keeping
 * their id, name, lines and voice.
 */
export function creaturesOutOfTheCast(t: SceneTimeline): SceneTimeline {
  // whole words: "cat" is not in "education", কাক (a crow) is not কাকু or কাকা (an uncle), জিন is not জিনিস (a thing)
  const CREATURE = /\b(?:aliens?|ghosts?|jinns?|robots?|monsters?|dragons?|animals?|birds?|cats?|dogs?|goats?|cows?|tigers?|crows?)\b|এলিয়েন|ভূত|জ্বীন|জিন(?!িস)|রোবট|দানব|রাক্ষস|পেত্নী|শাকচুন্নি|বিড়াল|কুকুর|ছাগল|গরু|বাঘ|কাক(?![ুাি])|পাখি/i;
  const hue = (hex: string) => { const n = parseInt(hex.slice(1), 16), r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (d < 0.18) return null; return ((mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60); };
  const have = new Set((t.things ?? []).map((x) => x.id));
  const moved = (t.characters ?? []).filter((c) => {
    const h = hue(c.skin ?? "#d9a77e");
    const role = t.production?.cast?.find((x) => x.id === c.id)?.role ?? "";
    // what they ARE is the role's head: "a village girl | herding a cow" is a girl, not a cow
    const head = headPhrase(role);
    if (PERSON_WORDS.test(`${c.id} ${c.name} ${head}`) && !NOT_A_PERSON.test(`${c.id} ${c.name} ${head}`)) return false;
    return !have.has(c.id) && ((h !== null && h > 65 && h < 330) || CREATURE.test(`${c.id} ${c.name} ${head}`));
  });
  if (!moved.length) return t;
  const things = [...(t.things ?? []), ...moved.map((c) => ({ id: c.id, what: `${c.name || c.id}: ${t.production?.cast?.find((x) => x.id === c.id)?.role ?? "a creature in this story"}`.slice(0, 118), height: 0.9, motion: "float" as const, seeThrough: 0, glow: null, parts: [], voice: c.voice ?? "" }))];
  console.info(`[studio] not human, to be designed as creatures: ${moved.map((c) => c.id).join(", ")}`);
  return { ...t, characters: (t.characters ?? []).filter((c) => !moved.includes(c)), things } as SceneTimeline;
}

/**
 * The other way round: a writer sometimes lists a plain person as a designed thing ("police: a cheerful policeman
 * uncle with a cap"). A thing is drawn from shapes, so the policeman came out as a blue box with a face, and he got
 * no body, no costume, no hands and no role. Anybody among the things who is plainly a human being, and not a ghost,
 * a statue, a toy or a picture of one, joins the cast as a person, keeping their id, lines and voice. Pure, never
 * throws; the same timeline comes back when nobody moves.
 */
const PERSON_WORDS = /\b(police(?:man|woman)?|constable|officer|guard|soldier|man|woman|men|women|boy|girl|uncle|aunt(?:y|ie)?|mother|father|mom|mum|dad|grand(?:mother|father|ma|pa)|granny|farmer|seller|vendor|shopkeeper|hawker|teacher|doctor|nurse|driver|puller|fisherman|boatman|child|kid|baby|person|lady|gentleman|neighbou?r|beggar|student|chacha|mama|khala|kaku|dadi|nani|nana)\b|পুলিশ|কনস্টেবল|কাকু|চাচা|মামা|খালা|ফুপু|দাদি|দাদা|নানি|নানা|লোক|মহিলা|ছেলে|মেয়ে|শিক্ষক|ডাক্তার|কৃষক|দোকানদার|বিক্রেতা|ড্রাইভার|মাঝি|রিকশাওয়ালা/i;
const NOT_A_PERSON = /\b(ghost|spirit|jinn|djinn|alien|robot|statue|doll|toy|puppet|scarecrow|mannequin|poster|photo|picture|painting|portrait|figurine|sculpture|cut-?out|car|van|jeep|truck|bus|box|sign|board|shadow|skeleton|zombie|monster|demon|creature|animal|bird|cat|dog|goat|cow|tiger|crow|snake|fish|rat|mouse)\b|ভূত|জ্বীন|জিন|রোবট|দানব|রাক্ষস|পেত্নী|শাকচুন্নি|পুতুল|মূর্তি|ছবি|ছায়া|বিড়াল|কুকুর|ছাগল|গরু|বাঘ|কাক(?![ুাি])|পাখি|সাপ|মাছ/i;
/** things people carry, wear or ride: a thing named by one of these is the object, whoever it belongs to */
const OBJECT_WORDS = /\b(umbrellas?|bags?|satchel|hats?|caps?|helmet|turban|uniform|badge|shoes?|sandals?|stick|lathi|baton|whistle|cups?|glass|kettle|bell|wand|book|phone|bicycle|bike|rickshaw|cart|boat|basket|pot|jar|tray|lamp|lantern|letter|parcel|box|kite|ball|bat|flag|sign|board|chair|bench|table|bed|door|clothes|shirt|saree|sari|lungi|scarf|gamchha)\b|ছাতা|ব্যাগ|টুপি|লাঠি|বাঁশি|কাপ|কেতলি|ঘণ্টা|বই|ফোন|সাইকেল|রিকশা|নৌকা|ঝুড়ি|হাঁড়ি|কলসি|প্রদীপ|চিঠি|বাক্স|ঘুড়ি|বল|পতাকা|চেয়ার|বেঞ্চ|টেবিল/i;
export function peopleOutOfTheThings(t: SceneTimeline): SceneTimeline {
  try {
    const have = new Set((t.characters ?? []).map((c) => c.id));
    const moved = (t.things ?? []).filter((x) => {
      const words = `${x.id.replace(/[-_]/g, " ")} ${x.what ?? ""}`;
      // a thing the designer already drew from parts that glows or is see-through is meant to be uncanny: left alone
      // "a police constable's umbrella" is the umbrella: a person word owned by something ('s) names an object
      // and a person is the first thing named ("a policeman with a cap" is a man; "an umbrella for the policeman" is not)
      const what = x.what ?? "", pi = what.search(PERSON_WORDS), oi = what.search(OBJECT_WORDS);
      const personFirst = pi >= 0 ? oi < 0 || pi < oi : PERSON_WORDS.test(x.id.replace(/[-_]/g, " "));
      // what it IS is said at the head ("Mina: a little girl | who leads the cow away", "a bold girl | with a torch"):
      // an animal or a torch mentioned after it does not make a person a cow or a glowing spirit
      const head = `${x.id.replace(/[-_]/g, " ")} ${headPhrase(what)}`;
      const plainPerson = PERSON_WORDS.test(head) && !NOT_A_PERSON.test(head);
      return !have.has(x.id) && ((!x.glow && !(x.seeThrough > 0.2)) || plainPerson) && PERSON_WORDS.test(words) && !NOT_A_PERSON.test(head) && personFirst && !OBJECT_WORDS.test(x.id.replace(/[-_]/g, " ")) && !/\w['’]s\b/.test(what);
    });
    if (!moved.length) return t;
    const people = moved.map((x) => {
      const w = `${x.id} ${x.what ?? ""}`;
      const female = /\b(woman|women|girl|aunt(?:y|ie)?|mother|mom|mum|grandmother|grandma|granny|lady|nurse|policewoman|khala|dadi|nani)\b|মহিলা|মেয়ে|খালা|ফুপু|দাদি|নানি/i.test(w);
      const age = /\b(child|kid|baby|boy|girl)\b|ছেলে|মেয়ে/i.test(w) ? "child" : /\b(grand(?:mother|father|ma|pa)|granny|old|elderly)\b|দাদি|দাদা|নানি|নানা|বৃদ্ধ/i.test(w) ? "old" : "adult";
      return CharacterSchema.parse({ id: x.id, name: "", gender: female ? "female" : "male", age, look: x.what ?? "", voice: x.voice ?? "" });
    });
    console.info(`[studio] people listed as things, cast as people: ${moved.map((x) => x.id).join(", ")}`);
    return { ...t, characters: [...(t.characters ?? []), ...people], things: (t.things ?? []).filter((x) => !moved.includes(x)) } as SceneTimeline;
  } catch { return t; }
}

// ───────────── voices ─────────────
export const PITCHES = ["low", "mid", "high"] as const, PACES = ["slow", "medium", "fast"] as const, ENERGIES = ["calm", "warm", "lively", "gruff", "nervous", "stern"] as const;
export type VoiceSpec = { pitch: (typeof PITCHES)[number]; pace: (typeof PACES)[number]; energy: (typeof ENERGIES)[number]; brief: string };
const PITCH_WORD = { low: "a deep", mid: "a mid-range", high: "a light, higher" }, PACE_WORD = { slow: "slowly and deliberately", medium: "at an easy pace", fast: "quickly" };
const ENERGY_WORD = { calm: "calm and even", warm: "warm and kind", lively: "lively and bright", gruff: "gruff and rough-edged", nervous: "nervous and a little breathless", stern: "stern and firm" };
/**
 * One English sentence a voice can be designed from, the same for the same spec. A child is described by the
 * voice, never by age words (the voice provider's safety filter rejects those).
 */
/**
 * The description a voice is designed from. It is built ONLY from the fixed choices (who, pitch, energy, pace) and a
 * timbre variant, never from free text, so the same kind of voice is designed once and then reused by every reel
 * (designing a voice costs money each time; a library of a few hundred does not). The casting director's own
 * words about how the person sounds are kept for the delivery, which is free.
 */
const TIMBRES = ["", "a slightly husky tone", "a bright, clear tone", "a soft, rounded tone", "a slightly nasal tone"];
export function voiceLine(spec: VoiceSpec, gender: string, age: string, variant = 0): string {
  const who = age === "child" ? `A light, high cartoon sidekick ${gender === "female" ? "girl's" : "boy's"} voice` : `${age === "old" ? "An elderly" : age === "young" ? "A young" : "An adult"} Bangladeshi ${gender === "female" ? "woman" : "man"} with ${PITCH_WORD[spec.pitch]} voice`;
  return `${who}, ${ENERGY_WORD[spec.energy]}, speaking ${PACE_WORD[spec.pace]}${TIMBRES[variant % TIMBRES.length] ? `, ${TIMBRES[variant % TIMBRES.length]}` : ""}`.replace(/\.+$/, "").slice(0, 198);
}
const voiceDefault = (c: Pick<Character, "gender" | "age">): VoiceSpec => ({ pitch: c.age === "old" ? "low" : c.age === "child" || c.gender === "female" ? "high" : "mid", pace: c.age === "old" ? "slow" : "medium", energy: c.age === "child" ? "lively" : "warm", brief: "" });

// ───────────── clothes slots ─────────────
/** Everybody gets a different slot (c1..c6): the first to ask keeps theirs, a duplicate or a slip gets the next free one. */
export function assignSlots(wants: (string | undefined)[], n = 6): number[] {
  const used = new Set<number>();
  const asked = wants.map((w) => { const m = /^c?([1-9])$/i.exec((w ?? "").trim()); const k = m ? Number(m[1]) - 1 : -1; return k >= 0 && k < n ? k : -1; });
  return asked.map((k, i) => {
    let slot = k >= 0 && !used.has(k) ? k : -1;
    if (slot < 0) for (let d = 0; d < n; d++) { const cand = ((k >= 0 ? k : i) + d) % n; if (!used.has(cand)) { slot = cand; break; } }
    if (slot < 0) slot = i % n;
    used.add(slot);
    return slot;
  });
}

// ───────────── a look from the old fields (the fallback, and the worked examples) ─────────────
const M = (shape: Mark["shape"], at: [number, number], size: [number, number], color: string, extra: Partial<Mark> = {}): Mark => ({ shape, at, size, color, ...extra });
const TOP_CUT: Record<string, Pick<Look2["top"], "length" | "sleeves" | "cut" | "pattern">> = {
  shirt: { length: "hip", sleeves: "short", cut: "straight", pattern: "plain" }, tshirt: { length: "hip", sleeves: "short", cut: "fitted", pattern: "plain" }, panjabi: { length: "knee", sleeves: "long", cut: "straight", pattern: "plain" },
  kameez: { length: "knee", sleeves: "long", cut: "flared", pattern: "plain" }, saree: { length: "ankle", sleeves: "short", cut: "draped", pattern: "border" }, suit: { length: "hip", sleeves: "long", cut: "fitted", pattern: "plain" },
  uniform: { length: "hip", sleeves: "short", cut: "straight", pattern: "plain" }, hoodie: { length: "hip", sleeves: "long", cut: "straight", pattern: "plain" }, kurta: { length: "knee", sleeves: "long", cut: "straight", pattern: "plain" }, dress: { length: "knee", sleeves: "short", cut: "flared", pattern: "plain" },
};
const BOTTOM_CUT: Record<string, Pick<Look2["top"], "length" | "cut" | "pattern">> = {
  pants: { length: "ankle", cut: "straight", pattern: "plain" }, jeans: { length: "ankle", cut: "fitted", pattern: "plain" }, lungi: { length: "ankle", cut: "straight", pattern: "checks" },
  salwar: { length: "ankle", cut: "flared", pattern: "plain" }, skirt: { length: "knee", cut: "flared", pattern: "plain" }, shorts: { length: "knee", cut: "straight", pattern: "plain" },
};
/** which garment carries a person's own colour: the top, unless it is only a blouse or a short shirt over a sari or skirt */
const mainGarment = (l: Pick<Look2, "top" | "bottom">): "top" | "bottom" => (l.bottom && (l.top.length === "chest" || (l.top.length === "waist" && (l.bottom.cut === "draped" || l.bottom.cut === "flared"))) ? "bottom" : "top");

/** The look the old fields describe, drawn with the engine's own recipes: what a character wears when no designer could be reached. */
export function lookFromCharacter(c: Character, own = c.topColor ?? "#3f6fb5"): Look2 {
  const hc = c.hair === "grey" || c.age === "old" ? HAIR_TONES.grey : /^#[0-9a-f]{6}$/i.test(c.hairColor ?? "") ? c.hairColor! : HAIR_TONES.black;
  const cap = M("blob", [-0.1, -0.5], [2.0, 1.3], hc);
  const hair: Mark[] = c.hair === "bald" || c.hair === "hijab" ? [] : c.hair === "long" ? [M("blob", [-0.55, 0.7], [1.3, 2.3], hc, { behind: true }), cap] : c.hair === "bun" ? [M("blob", [-0.9, -0.5], [0.72, 0.72], hc, { behind: true }), cap] : c.hair === "bob" ? [M("blob", [-0.3, 0.1], [2.0, 1.9], hc, { behind: true }), cap] : c.hair === "cap" || c.hair === "turban" ? [M("blob", [-0.4, -0.05], [1.15, 1.35], hc)] : [cap];
  const face: Mark[] = [];
  const cloth = c.outer ?? NEUTRALS.cream;
  if (c.hair === "cap") face.push(M("blob", [0, -0.72], [2.0, 0.95], own), M("rect", [0.98, -0.42], [0.95, 0.17], own));
  if (c.hair === "turban") face.push(M("blob", [0, -0.8], [2.2, 1.05], NEUTRALS.white));
  if (c.hair === "hijab") face.push(M("blob", [0, 0], [2.3, 2.36], cloth, { behind: true }), M("blob", [-0.1, -0.62], [2.1, 0.95], cloth), M("blob", [0, 1.05], [1.5, 0.95], cloth, { behind: true }));
  const extras = c.extras ?? [];
  if (extras.includes("glasses")) face.push(M("ring", [0.12, -0.1], [0.47, 0.47], NEUTRALS.black), M("ring", [0.62, -0.1], [0.47, 0.47], NEUTRALS.black));
  if (extras.includes("moustache")) face.push(M("line", [0.42, 0.33], [0.6, 0.11], hc));
  if (extras.includes("beard")) face.push(M("blob", [0.36, 0.8], [1.2, 0.9], hc));
  const pinned: Look2["extras"] = [];
  if (extras.includes("tie")) pinned.push({ on: "neck", what: "tie", marks: [M("rect", [0.3, 0.62], [0.2, 0.9], EXTRA_PAINT.maroon), M("blob", [0.3, 0.16], [0.28, 0.22], EXTRA_PAINT.maroon)] });
  if (extras.includes("scarf")) pinned.push({ on: "neck", what: "orna", marks: [M("rect", [0, 0.14], [1.3, 0.3], c.outer ?? EXTRA_PAINT.gold), M("rect", [0.4, 0.78], [0.32, 1.15], c.outer ?? EXTRA_PAINT.gold, { turn: -6 })] });
  if (extras.includes("bag")) pinned.push({ on: "back", what: "bag", marks: [M("blob", [-0.5, 0.6], [0.9, 1.2], HAIR_TONES.brown)] });
  if (extras.includes("watch")) pinned.push({ on: "handNear", what: "watch", marks: [M("ring", [0, 0.15], [0.3, 0.3], EXTRA_PAINT.gold)] });
  const tc = TOP_CUT[c.top] ?? TOP_CUT.shirt, bc = BOTTOM_CUT[c.bottom] ?? BOTTOM_CUT.pants;
  const bottomColor = /^#[0-9a-f]{6}$/i.test(c.bottomColor ?? "") ? c.bottomColor! : "#3b3f52";
  // a sari is a fitted blouse and the draped cloth below it, with the anchal across the chest
  const sari = c.top === "saree";
  if (sari) pinned.push({ on: "chest", what: "anchal", marks: [M("rect", [0.05, 0.5], [0.5, 1.7], own, { turn: -34 })] });
  return LookSchema.parse({
    says: (c.look ?? `${c.name || c.id}: ${c.age} ${c.gender} in a ${c.top}`).slice(0, 160),
    height: c.age === "child" ? 0.7 : c.age === "old" ? 0.95 : 1, weight: c.build === "slim" ? -0.5 : c.build === "stout" ? 0.6 : 0,
    skin: naturalSkin(c).skin ?? SKIN_TONES[1], hair, face: face.slice(0, 8),
    top: sari ? { color: EXTRA_PAINT.maroon, pattern: "plain", length: "chest", sleeves: "short", cut: "fitted" } : { color: own, ...tc },
    ...(sari ? { bottom: { color: own, color2: EXTRA_PAINT.gold, pattern: "border", length: "ankle", cut: "draped" } } : c.top === "dress" ? {} : { bottom: { color: bottomColor, ...(c.bottom === "lungi" ? { color2: NEUTRALS.white } : {}), ...bc, ...(c.top === "panjabi" || c.top === "kurta" ? { cut: "fitted" } : {}), ...(c.bottom === "lungi" ? { cut: "draped" } : {}) } }),
    shoes: "#3a2a22", extras: pinned.slice(0, 4),
  });
}

// ───────────── the prompt ─────────────
const STYLE_PEOPLE: Record<TemplateId, string> = {
  flatCartoon: "a flat TV cartoon with dark outlines: bold, simple marks read best",
  notebookDoodle: "a ballpoint doodle with highlighter: few marks, strong shapes",
  stickman: "stick figures told apart by hair, headwear and one colour: 2 to 4 strong marks",
  toonWorld: "flat cut-out people in a 3D world, told apart by hair shape, headwear and clothes",
};
const exampleOld = (slot: string) => ({
  id: "imam", says: "An old imam: white beard, white tupi, long panjabi, prayer beads in his hand.", build: "average", hair: "bald", top: "panjabi", bottom: "pants", extras: ["beard"], clothes: "c4",
  voice: { pitch: "low", pace: "slow", energy: "warm", brief: "A soft, slightly shaky storyteller's voice with a smile in it" },
  look2: { height: 1, weight: 0.15, skin: SKIN_TONES[3],
    hair: [M("blob", [-0.42, -0.05], [1.0, 1.35], HAIR_TONES.white)],
    face: [M("rect", [-0.05, -0.93], [1.55, 0.5], NEUTRALS.white), M("blob", [0.36, 0.86], [1.2, 1.05], HAIR_TONES.white), M("line", [0.4, 0.33], [0.62, 0.11], HAIR_TONES.white)],
    top: { color: slot, pattern: "plain", length: "knee", sleeves: "long", cut: "straight" }, bottom: { color: NEUTRALS.cream, pattern: "plain", length: "ankle", cut: "fitted" }, shoes: HAIR_TONES.brown,
    extras: [{ on: "handNear", what: "tasbih (prayer beads)", marks: [M("ring", [0, 0.42], [0.34, 0.66], NEUTRALS["dark wood"])] }] },
});
const exampleGirl = (slot: string) => ({
  id: "mitu", says: "A schoolgirl: two braids with ribbons, white shirt, a bright skirt and a matching tie.", build: "slim", hair: "long", top: "uniform", bottom: "skirt", extras: ["tie"], clothes: "c2",
  voice: { pitch: "high", pace: "fast", energy: "lively", brief: "Bright and quick, always a step ahead of the grown-ups" },
  look2: { height: 0.74, weight: -0.2, skin: SKIN_TONES[2],
    hair: [M("blob", [0.85, 0.95], [0.34, 1.4], HAIR_TONES.black, { behind: true }), M("blob", [-0.1, -0.5], [2.1, 1.4], HAIR_TONES.black), M("blob", [-0.72, 1.0], [0.36, 1.5], HAIR_TONES.black)],
    face: [],
    top: { color: NEUTRALS.white, pattern: "plain", length: "waist", sleeves: "short", cut: "fitted" }, bottom: { color: slot, pattern: "plain", length: "knee", cut: "flared" }, shoes: NEUTRALS.black,
    extras: [{ on: "head", what: "ribbons on the braids", marks: [M("blob", [-0.72, 0.36], [0.5, 0.3], EXTRA_PAINT.maroon), M("blob", [0.88, 0.36], [0.4, 0.26], EXTRA_PAINT.maroon, { behind: true })] }, { on: "neck", what: "school tie", marks: [M("rect", [0.3, 0.62], [0.2, 0.9], slot), M("blob", [0.3, 0.16], [0.28, 0.22], slot)] }] },
});

export function castingSystem(style: TemplateId, look: Look): string {
  const slots = look.clothes.map((c, i) => `c${i + 1} ${colourName(c)} ${c}`).join(", ");
  const paint = [...Object.entries(HAIR_TONES).map(([n, c]) => `${n} hair ${c}`), ...Object.entries(NEUTRALS).filter(([n]) => ["white", "cream", "black", "grey", "dark wood", "steel"].includes(n)).map(([n, c]) => `${n} ${c}`), ...Object.entries(EXTRA_PAINT).map(([n, c]) => `${n} ${c}`)].join(", ");
  return `${STAFF.casting.opening}
You design how ONE character of this story looks and sounds, so a viewer knows who they are in half a second: Bangladeshi, true to their role, and unlike the rest of the cast.
You do NOT decide: their name, gender or age (given), where they stand, acting, camera.

Return:
- says: one sentence, who this is to look at and the 2 or 3 things they are recognised by.
- build: slim | average | stout. hair: ${HAIRS.join(" | ")}. top: ${TOPS.join(" | ")}. bottom: ${BOTTOMS.join(" | ")}. extras: any of ${EXTRAS.join(", ")}. (The nearest plain words for the look you draw below.)
- clothes: the slot of THEIR OWN COLOUR: ${slots}. Take the suggested slot unless another clearly fits them better. Their most visible garment is painted in it (the top; for a sari or a school skirt, the bottom), so even someone dressed in white has one saturated item.
- voice: { pitch: ${PITCHES.join(" | ")}, pace: ${PACES.join(" | ")}, energy: ${ENERGIES.join(" | ")}, brief: max 15 English words on how they sound }.
- look2, the drawing. The body and the face (eyes, mouth) are the engine's; you draw what is ON them:
  height (1 = a grown-up, a child 0.6 to 0.78), weight (-1 thin .. 1 heavy), skin: one of ${SKIN_TONES.join(", ")}.
  hair and face are lists of flat marks on the HEAD. Units are head radii; [0,0] is the middle of the head; x is the way they face, y is DOWN; the crown is y -1, the chin y +1; the eyes are at [0.12,-0.1] and [0.62,-0.1], the mouth at [0.38,0.5]. A mark: { shape: blob | rect | tri | line | ring, at: [x, y] its centre, size: [width, height], color, turn (degrees, optional), behind: true (drawn behind the head) }. Nothing smaller than 0.12 except a line's thickness; nothing on the face larger than 3.
  Recipes that read well. Cap of hair: blob at [-0.1,-0.5] about 2 x 1.3. Bun, far braid, long hair down the back: behind: true. Balding: a blob at the back [-0.42,-0.05] 1 x 1.35. Tupi: rect at [0,-0.93] 1.55 x 0.5. Cap: blob at [0,-0.72] 2 x 0.95 plus a peak rect at [0.98,-0.42]. Hijab: a face blob at [0,0] 2.3 x 2.36 behind, plus a neck blob 1.5 x 0.95. Beard: blob at [0.36,0.8] about 1.2 x 0.9. Moustache: line at [0.42,0.33] 0.6 x 0.11. Glasses: two rings 0.47 on the eyes. Tip: a 0.14 blob at [0.37,-0.38].
  hair: 0 to 4 marks. face: 0 to 4 marks for what is worn on the head or face.
  top: { color, pattern: plain | stripes | checks | dots | border | floral, color2 (for a pattern), length: chest | waist | hip | knee | ankle, sleeves: none | short | long, cut: fitted | straight | flared | draped }. bottom: the same without sleeves. shoes: a colour.
  Clothes that read well. Panjabi: top knee, straight, long sleeves, over a fitted ankle bottom. Lungi: bottom ankle, draped, checks. Sari: top chest and fitted (the blouse), bottom ankle, draped, border. School uniform: white waist top, knee flared skirt, a tie on the neck at x 0.3. Gamcha or orna: a neck rect 1.3 x 0.3 plus a hanging rect.
  extras: 0 to 1 thing worn on the BACK (a school bag, a delivery bag): { on: back, what, marks: 1 to 3 marks, same units }. Nothing in the hands and no watch or bangle: what somebody holds is given by the director. NOTHING is pinned to the neck, chest or waist: a scarf, orna, gamcha, tie, sash or belt is NOT drawn as extra shapes (loose bars on the body look like mistakes). Say what is worn through the garment: its colour, pattern, border, length and cut.
  Colours: the slot hexes above, the skin tones, and: ${paint}. No other colours.
- Art style: ${STYLE_PEOPLE[style] ?? STYLE_PEOPLE.flatCartoon}.

Example (an old imam, slot c4): ${JSON.stringify(exampleOld(look.clothes[3]))}
Example (a schoolgirl, slot c2): ${JSON.stringify(exampleGirl(look.clothes[1]))}

Return ONLY JSON: { "id", "says", "build", "hair", "top", "bottom", "extras", "clothes", "voice", "look2" }`;
}

export const CastingSchema = z.object({
  says: str(200), look: str(200), build: str(10), hair: str(12), top: str(12), bottom: str(12), extras: words(4, 12), clothes: str(4),
  voice: z.preprocess((v) => (v && typeof v === "object" ? v : {}), z.object({ pitch: str(8), pace: str(8), energy: str(10), brief: str(160) })),
  /** read by the engine's own tolerant reader (cleanLook), then held to the reel's colours */
  look2: z.unknown(),
});
export type CastingRaw = z.infer<typeof CastingSchema>;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const r2 = (v: number) => Math.round(v * 100) / 100;

/**
 * The drawn look, kept inside the contract and the reel: the engine's reader clamps and counts the marks
 * (cleanLook), then every colour is one of the reel's own, the skin a natural tone, the height right for the
 * age, and the person's most visible garment is painted in their own palette slot (`own`).
 */
export function repairLook(raw: unknown, base: Character, says: string, own: string, look: Look): Look2 {
  const fb = lookFromCharacter(base, own);
  const read = cleanLook(raw);
  if (!read) return fb;
  const paint = [...look.clothes, look.accent, ...look.bottoms, ...Object.values(HAIR_TONES), ...Object.values(NEUTRALS), ...Object.values(EXTRA_PAINT), ...SKIN_TONES];
  const marks = (list: Mark[], max: number): Mark[] => list.slice(0, max).map((m) => ({ ...m, at: [r2(m.at[0]), r2(m.at[1])] as [number, number], size: [r2(m.size[0]), r2(m.size[1])] as [number, number], color: snapColour(m.color, paint, HAIR_TONES.black) }));
  const garment = <G extends Look2["top"]>(g: G): G => ({ ...g, color: snapColour(g.color, paint, look.bottoms[0]), ...(g.color2 ? { color2: snapColour(g.color2, paint, NEUTRALS.white) } : {}) });
  const given = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const hair = marks(read.hair, 6), face = marks(read.face, 6);
  const drew = hair.length + face.length > 0;
  const child = base.age === "child";
  const top = given.top && typeof given.top === "object" ? garment(read.top) : fb.top;
  // trousers unless a long dress covers the legs
  const bottom = given.bottom && typeof given.bottom === "object" && read.bottom ? garment(read.bottom) : top.length === "ankle" || (top.length === "knee" && top.cut !== "straight") ? undefined : fb.bottom ?? { color: look.bottoms[0], pattern: "plain" as const, length: "ankle" as const, cut: "straight" as const };
  const main = mainGarment({ top, bottom });
  if (main === "bottom" && bottom) bottom.color = own; else top.color = own;
  // nobody else's colour on the other garment
  const other = main === "bottom" ? top : bottom;
  if (other && other.color !== own && look.clothes.includes(other.color)) other.color = main === "bottom" ? NEUTRALS.white : look.bottoms[0];
  const out = LookSchema.safeParse({
    says: (says || read.says).slice(0, 160) || fb.says,
    height: r2(clamp(typeof given.height === "number" ? read.height : fb.height, child ? 0.55 : 0.85, child ? 0.8 : 1.2)), weight: r2(read.weight),
    skin: snapColour(typeof given.skin === "string" ? read.skin : undefined, SKIN_TONES, naturalSkin(base).skin ?? SKIN_TONES[1]),
    // a model that drew nothing on the head at all keeps the look the old fields describe
    hair: drew ? hair : fb.hair, face: drew ? face : fb.face,
    top, ...(bottom ? { bottom } : {}), shoes: snapColour(read.shoes, paint, "#3a2a22"),
    extras: read.extras.slice(0, 3).map((e) => ({ ...e, marks: marks(e.marks, 4) })).filter((e) => e.marks.length),
  });
  return out.success ? out.data : fb;
}

export type Cast = { characters: Character[]; sheet: NonNullable<Brief["cast"]>; delivery: Record<string, string> };

/** One character, finished: the drawn look in its slot colour, the old fields beside it, the voice sentence. */
export function finishCharacter(base: Character, raw: CastingRaw | null, slot: number, index: number, look: Look, kit?: { look: LookRecord; style?: string }): { character: Character; voice: VoiceSpec } {
  const topColor = look.clothes[slot % look.clothes.length];
  // nobody could design them: the look kit composes them (a seeded, distinct person, not one fixed puppet)
  if (!raw && kit?.look) return finishFromKit(base, kit.look, topColor, kit.style);
  const vd = voiceDefault(base);
  const voice: VoiceSpec = raw ? { pitch: pick(PITCHES, raw.voice.pitch, vd.pitch), pace: pick(PACES, raw.voice.pace, vd.pace), energy: pick(ENERGIES, raw.voice.energy, vd.energy), brief: raw.voice.brief ?? "" } : vd;
  // the old fields, at their nearest values (CharacterSchema maps synonyms and leaves out what it does not know)
  const old = CharacterSchema.safeParse({ ...base, ...(raw ? { build: raw.build ?? base.build, hair: raw.hair ?? base.hair, top: raw.top ?? base.top, bottom: raw.bottom ?? base.bottom, extras: raw.extras.length ? raw.extras : base.extras } : {}), id: base.id, name: base.name, gender: base.gender, age: base.age });
  const c0 = naturalSkin(old.success ? old.data : base);
  const says = (raw?.says || raw?.look || "").trim();
  const look2 = raw ? repairLook(raw.look2, c0, says, topColor, look) : lookFromCharacter({ ...c0, hairColor: c0.age === "old" ? HAIR_TONES.grey : c0.hairColor }, topColor);
  const hairMark = look2.hair.find((m) => Object.values(HAIR_TONES).includes(m.color as never))?.color;
  const character: Character = {
    ...c0, skin: look2.skin, topColor, bottomColor: look2.bottom && look2.bottom.color !== topColor ? look2.bottom.color : look.bottoms[index % look.bottoms.length], hairColor: hairMark ?? (c0.age === "old" ? HAIR_TONES.grey : HAIR_TONES.black),
    look: (says || look2.says).slice(0, 700),
    // the writer's own description of the voice is kept when the designer could not be asked
    voice: raw || !base.voice?.trim() ? voiceLine(voice, base.gender, base.age) : base.voice,
    ...({ look2 } as object),
  } as Character;
  return { character, voice };
}

/** a voice that agrees with the kit's look: the preset's age and gender, said in the casting director's words */
const KIT_VOICE: Record<string, Omit<VoiceSpec, "brief">> = {
  boy: { pitch: "high", pace: "fast", energy: "lively" }, girl: { pitch: "high", pace: "fast", energy: "lively" },
  teen_boy: { pitch: "mid", pace: "fast", energy: "lively" }, teen_girl: { pitch: "high", pace: "medium", energy: "lively" },
  young_man: { pitch: "mid", pace: "medium", energy: "lively" }, young_woman: { pitch: "high", pace: "medium", energy: "warm" },
  adult_man: { pitch: "mid", pace: "medium", energy: "calm" }, adult_woman: { pitch: "mid", pace: "medium", energy: "calm" },
  father: { pitch: "low", pace: "medium", energy: "stern" }, mother: { pitch: "mid", pace: "medium", energy: "warm" },
  grandfather: { pitch: "low", pace: "slow", energy: "warm" }, grandmother: { pitch: "low", pace: "slow", energy: "warm" },
  heavy_man: { pitch: "low", pace: "slow", energy: "gruff" },
};

/**
 * A person composed by the look kit (src/remotion/character/look), painted in their palette slot. The kit kept the
 * reel's gender and age, so the old fields, the drawing and the voice all agree.
 */
export function finishFromKit(base: Character, kit: LookRecord, topColor: string, style?: string): { character: Character; voice: VoiceSpec } {
  const rec = withColour(kit, topColor);
  const o = oldFields(rec);
  const look2 = toLook2(rec, { style });
  const voice: VoiceSpec = { ...(KIT_VOICE[rec.voice.preset] ?? voiceDefault(base)), brief: "" };
  const old = CharacterSchema.safeParse({ ...base, build: o.build, hair: o.hair, top: o.top, bottom: o.bottom, extras: o.extras, id: base.id, name: base.name, gender: base.gender, age: base.age });
  const c0 = old.success ? old.data : base;
  const character: Character = {
    ...c0, skin: look2.skin, topColor, bottomColor: o.bottomColor, hairColor: o.hairColor,
    look: (base.look?.trim() || rec.says).slice(0, 700),
    voice: base.voice?.trim() ? base.voice : voiceLine(voice, base.gender, base.age),
    ...({ look2 } as object),
  } as Character;
  return { character, voice };
}

/** what the kit reads about each person: their name, role, personality, relation and any description */
function kitText(t: SceneTimeline, brief: Brief, c: Character): string {
  const role = t.production?.cast?.find((x) => x.id === c.id);
  const r = brief.roster.find((x) => x.id === c.id);
  return [c.name, r?.role || role?.role, role?.personality, r?.relation, c.look].filter(Boolean).join(". ").slice(0, 600);
}
/** the reel's era as the staging wrote it (a key, a list, or the full track), else now */
function reelEra(t: SceneTimeline): string | undefined {
  const e = (t as { staging?: { eras?: unknown } }).staging?.eras;
  if (typeof e === "string") return e;
  if (Array.isArray(e) && typeof e[0] === "string") return e[0];
  if (e && typeof e === "object") { const o = e as { default?: unknown; list?: unknown[] }; if (typeof o.default === "string") return o.default; if (Array.isArray(o.list) && typeof o.list[0] === "string") return o.list[0]; }
  return undefined;
}
/**
 * The whole cast composed by the look kit, distinct from each other, seeded by the reel (same script, same people).
 * `people` is the Supervisor's description of each person (looks, job, era, culture, age): it goes first in what the
 * kit reads, so the looks are true to the script; without it the kit reads the cast list's own words.
 */
export function kitCast(t: SceneTimeline, brief: Brief, chars: readonly Character[], people?: readonly PersonRaw[]): LookRecord[] {
  try {
    const role = (c: Character) => { const w = `${t.production?.cast?.find((x) => x.id === c.id)?.role ?? ""} ${brief.roster.find((x) => x.id === c.id)?.role ?? ""}`.toLowerCase(); return /villain|ভিলেন|খলনায়ক/.test(w) ? "villain" : /\bhero(ine)?\b|নায়ক|নায়িকা/.test(w) ? "hero" : undefined; };
    const of = (c: Character) => (people ?? []).find((p) => (p.id ?? "").toLowerCase() === c.id);
    // the reel schema has no teen or middle age: the Supervisor's finer band wins where it agrees with the reel's
    const ageOf = (c: Character) => { const a = ageOfPerson(of(c)); return a && (c.age === "young" ? a === "teen" || a === "young" : c.age === "adult" ? a === "adult" || a === "middle" || a === "young" : false) ? a : c.age; };
    const list = chars.map((c) => ({ id: c.id, text: people?.length ? personText(c, of(c), brief, t) : kitText(t, brief, c), gender: c.gender, age: ageOf(c), role: role(c) }));
    const seed = hash32(`${t.title ?? ""}|${brief.logline}`);
    // Phase 6–7: a reel set in a pack's world dresses its people from the pack (the postman in khaki, an Edo villager,
    // a tea picker); named roles get the pack's costume, ordinary people its everyday clothes, children never a worker's
    const reel = reelPackOf(t, brief);
    if (reel.pack) { installPackLooks(); return packLooks(list, reel.pack.id, { seed }); }
    return castLooks(list, { seed, era: reelEra(t) ?? eraOfPeople(people) });
  } catch { return []; }
}

/**
 * The composed body for a finished character (MASTER item 22): built from the kit's record so look and body agree,
 * painted in the character's final colour and skin. The 2D styles draw it (skirt legs, gaits, swinging hair).
 */
export function withFigure(c: Character, rec: LookRecord | undefined, seed: number, designed = false): Character {
  if (!rec) return c;
  try {
    // a designer who dressed them differently from the kit (a saree where the kit had a kameez) keeps their design
    if (designed && String(c.top) !== oldFields(rec).top) return c;
    const fig = figureFromLook(withColour(rec, c.topColor ?? rec.colour), seed);
    if (!fig) return c;
    const skin = c.look2?.skin ?? c.skin ?? fig.skin;
    return { ...c, figure: { ...fig, skin } } as Character;
  } catch { return c; }
}

export function castingUser(t: SceneTimeline, brief: Brief, c: Character, suggested: number, look: Look, kit?: LookRecord): string {
  const role = t.production?.cast?.find((x) => x.id === c.id);
  const r = brief.roster.find((x) => x.id === c.id);
  const others = (t.characters ?? []).filter((o) => o.id !== c.id).map((o) => `${o.id} (${o.age} ${o.gender}${t.production?.cast?.find((x) => x.id === o.id)?.role ? `, ${t.production.cast.find((x) => x.id === o.id)!.role}` : ""})`).join("; ");
  const lines = t.scenes.filter((s) => s.speaker === c.id && s.narrated !== true).map((s) => s.voiceover).slice(0, 3);
  return `Story: ${brief.logline}
Tone: ${brief.tone || "light"}. Where: ${brief.places.map((p) => p.name).join(", ")}.
Design: id "${c.id}" (${c.name || c.id}), ${c.age} ${c.gender}. ${[r?.role || role?.role, role?.personality, r?.relation].filter(Boolean).join("; ") || "a person in this story"}
Suggested clothes slot: c${suggested + 1} (${colourName(look.clothes[suggested])}).
The rest of the cast (look different from them): ${others || "nobody else"}${lines.length ? `\nTheir lines: ${lines.join(" / ")}` : ""}${kit ? `\nA starting point from the costume kit, already made distinct from the rest of the cast (keep it unless the story needs otherwise): ${lookBrief(kit)}` : ""}

Design them. Return the JSON now. Keep the id "${c.id}".`;
}

/**
 * Nobody in a cast is mistaken for anybody else. The designers each draw one person without seeing the others, so
 * two heads of hair often come out the same single shape, and everybody the same height and skin. This goes
 * through the finished cast and, only where two people match, gives the later one a different cut, tone, size or
 * face, by a fixed order (so the same script always gets the same cast).
 */
export function diversify(cast: Character[]): Character[] {
  type M = NonNullable<Character["look2"]>["hair"][number];
  const mk = (shape: M["shape"], at: [number, number], size: [number, number], color: string, o: Partial<M> = {}): M => ({ shape, at, size, color, ...o });
  const cuts: Record<string, (c: string) => M[]> = {
    cap: (c) => [mk("blob", [-0.1, -0.5], [2, 1.3], c)],
    parted: (c) => [mk("blob", [-0.2, -0.58], [1.9, 1.1], c), mk("tri", [0.6, -0.52], [0.8, 0.55], c, { turn: 24 })],
    curly: (c) => [mk("blob", [-0.55, -0.6], [1.15, 1.15], c), mk("blob", [0.05, -0.85], [1.25, 1.1], c), mk("blob", [0.62, -0.56], [1.0, 1.0], c)],
    balding: (c) => [mk("blob", [-0.66, -0.02], [0.8, 1.3], c, { behind: true }), mk("line", [-0.2, -0.86], [0.9, 0.1], c)],
    spiky: (c) => [mk("blob", [-0.05, -0.64], [1.9, 0.8], c), mk("tri", [-0.55, -0.98], [0.6, 0.7], c), mk("tri", [0, -1.1], [0.6, 0.75], c), mk("tri", [0.52, -0.96], [0.6, 0.7], c)],
    long: (c) => [mk("blob", [-0.78, 0.45], [0.85, 1.9], c, { behind: true }), mk("blob", [-0.1, -0.5], [2, 1.3], c)],
    bun: (c) => [mk("blob", [-0.95, -0.6], [0.72, 0.72], c, { behind: true }), mk("blob", [-0.1, -0.5], [2, 1.25], c)],
    ponytail: (c) => [mk("blob", [-1.05, 0.05], [0.5, 1.3], c, { behind: true, turn: 14 }), mk("blob", [-0.1, -0.5], [2, 1.3], c)],
  };
  const men = ["parted", "curly", "balding", "spiky", "cap"], women = ["long", "bun", "ponytail", "curly", "parted"];
  const sig = (h: M[]) => h.map((m) => `${m.shape}${Math.round(m.at[0] * 2)}${Math.round(m.at[1] * 2)}${m.behind ? "b" : ""}`).sort().join("|");
  const seen = new Set<string>(), skins = new Map<string, number>();
  const people = cast.filter((c) => c.look2);
  const flatH = people.length >= 3 && Math.max(...people.map((c) => c.look2!.height)) - Math.min(...people.map((c) => c.look2!.height)) < 0.04;
  const flatW = people.length >= 3 && Math.max(...people.map((c) => c.look2!.weight)) - Math.min(...people.map((c) => c.look2!.weight)) < 0.2;
  const anyFace = people.some((c) => c.look2!.face.length > 0);
  let k = 0;
  return cast.map((c) => {
    if (!c.look2) return c;
    const i = k++, L = { ...c.look2 }, female = c.gender === "female";
    // not everybody's hair is the same black: in a group the tones are spread (elders keep their grey)
    const sameTone = people.length >= 4 && new Set(people.map((q) => q.look2!.hair[0]?.color ?? "")).size <= 2;
    const spread = [HAIR_TONES.black, HAIR_TONES["dark brown"], HAIR_TONES.brown, HAIR_TONES.black, HAIR_TONES.henna, HAIR_TONES["dark brown"]];
    const tone = c.age === "old" ? L.hair[0]?.color ?? HAIR_TONES.grey : sameTone ? spread[i % spread.length] : L.hair[0]?.color ?? c.hairColor ?? HAIR_TONES.black;
    if (sameTone && c.age !== "old") L.hair = L.hair.map((m) => ({ ...m, color: tone }));
    // a head covering (one big mark round the face) is its own look: leave it
    const covered = L.face.some((m) => m.size[0] > 2 && m.size[1] > 2);
    let s0 = sig(L.hair);
    if (!covered && (seen.has(s0) || !L.hair.length)) {
      const list = female ? women : men;
      for (let n = 0; n < list.length; n++) { const cut = cuts[list[(i + n) % list.length]](tone), s1 = sig(cut); if (!seen.has(s1)) { L.hair = cut; s0 = s1; break; } }
    }
    seen.add(s0);
    // skin: with four or more people, at most two share a tone
    const used = skins.get(L.skin) ?? 0;
    if (people.length >= 4 && used >= 2) { const next = SKIN_TONES.find((t) => (skins.get(t) ?? 0) < 2 && t !== L.skin); if (next) L.skin = next; }
    skins.set(L.skin, (skins.get(L.skin) ?? 0) + 1);
    if (flatH && c.age !== "child") L.height = Math.max(0.85, Math.min(1.12, L.height * [1, 0.94, 1.07, 0.91, 1.03, 0.97][i % 6]));
    if (flatW) L.weight = Math.max(-1, Math.min(1, L.weight + [0, 0.55, -0.45, 0.8, -0.2, 0.35][i % 6]));
    // some wear glasses, some a moustache: not everybody, not nobody
    if (!anyFace && people.length >= 3 && !covered) {
      if (i % 3 === 1) L.face = [mk("ring", [0.12, -0.1], [0.47, 0.47], "#1d1b2e"), mk("ring", [0.62, -0.1], [0.47, 0.47], "#1d1b2e")];
      else if (i % 3 === 2 && !female && c.age !== "child") L.face = [mk("line", [0.42, 0.33], [0.6, 0.11], tone)];
    }
    return { ...c, look2: L };
  });
}

/**
 * Designs the whole cast, one call per person, side by side. A person nobody answered for keeps the writer's
 * design in a palette slot. No two people share a top colour.
 */
export async function designCast(call: Caller | null, t: SceneTimeline, brief: Brief, look: Look, deadline?: number, people?: readonly PersonRaw[]): Promise<{ cast: Cast; sources: Source[] }> {
  const cap = CONTRACT[t.template]?.characters[1] ?? 4;
  const speaks = new Set(t.scenes.map((s) => s.speaker));
  // more people than the art style shows well: those with lines stay
  const all = t.characters ?? [];
  const chars = all.length > cap ? [...all].sort((x, y) => Number(speaks.has(y.id)) - Number(speaks.has(x.id))).slice(0, cap).sort((x, y) => all.indexOf(x) - all.indexOf(y)) : all;
  const system = castingSystem(t.template, look);
  const kit = kitCast(t, brief, chars, people);
  const answers = await Promise.all(chars.map((c, i) => ask<CastingRaw, CastingRaw | null>(call, "characters", {
    system, user: castingUser(t, brief, c, i % look.clothes.length, look, kit[i]), schema: CastingSchema,
    // an answer with neither a drawing nor the plain words has nothing in it
    repair: (raw) => (cleanLook(raw.look2) || raw.hair || raw.top ? raw : null),
    fallback: () => null,
    maxTokens: STAFF.casting.maxTokens, temperature: STAFF.casting.temperature, timeoutMs: STAFF.casting.timeoutMs, deadline, label: `casting (${c.id})`,
  })));
  const slots = assignSlots(answers.map((a, i) => a.value?.clothes ?? `c${(i % look.clothes.length) + 1}`), look.clothes.length);
  const done0 = chars.map((c, i) => finishCharacter(c, answers[i].value, slots[i], i, look, kit[i] ? { look: kit[i], style: t.template } : undefined));
  const varied = diversify(done0.map((d) => d.character));
  // no two people in a cast share a voice: a second person of the same kind gets the next timbre
  const heard = new Set<string>();
  const done = done0.map((d, i) => {
    let c = varied[i];
    if (c.voice && /Bangladeshi|cartoon sidekick/.test(c.voice)) {
      let v = 0, line = voiceLine(d.voice, c.gender, c.age, v);
      while (heard.has(line) && v < 8) line = voiceLine(d.voice, c.gender, c.age, ++v);
      heard.add(line);
      c = { ...c, voice: line };
    }
    // the composed body, from the same record the look came from (a person the designer drew keeps the kit's body
    // and the designer's colours)
    return { ...d, character: withFigure(c, kit[i], hash32(`${t.title ?? ""}|${c.id}`), !!answers[i]?.value) };
  });
  const delivery = Object.fromEntries(done.map((d) => [d.character.id, `${ENERGY_WORD[d.voice.energy]}, speaking ${PACE_WORD[d.voice.pace]}`]));
  console.info(`[studio] cast: ${done.map((d, i) => `${d.character.id} c${slots[i] + 1} ${colourName(d.character.topColor ?? "#888888")} ${d.character.top}, ${d.character.hair}`).join(" | ")}`);
  return { cast: { characters: done.map((d) => d.character), sheet: done.map((d, i) => ({ id: d.character.id, slot: `c${slots[i] + 1}`, says: d.character.look ?? "", voice: d.character.voice ?? "" })), delivery }, sources: answers.map((a) => a.source) };
}
