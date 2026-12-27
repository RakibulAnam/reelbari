import { headPhrase } from "../../remotion/creature/plan";
import { z } from "zod";
import { CharacterSchema, type Character, type SceneTimeline, type TemplateId, type Thing } from "../../remotion/schema";
import { LookSchema, type Look as Look2, type Mark } from "../../remotion/stage/design";
import { CONTRACT } from "../director/contract";
import { WRITING } from "../looks";
import { ask, pick, type Caller, type Source } from "./ask";
import { callingsOf, callingWords, dressedForWork } from "./gear";
import { readLedger } from "./ledger";
import type { Brief, Look } from "./brief";
import { NEUTRALS } from "./builds";
import { colourName } from "./palettes";
import { MEASURES } from "../../remotion/recipe/build/sculpt";
import { clothed } from "../../remotion/recipe/wears";
import { STAFF } from "./staff";
import { countryOf, homely, worldOf, type StoryWorld } from "../world";
import { SKIN_RAMP } from "../../remotion/character/body/skin";
import { castLooks, oldFields, toLook2, withColour, type LookRecord } from "../../remotion/character/look";
import type { Wear } from "../../remotion/character/look/types";
import { hash32 } from "../../remotion/stage/seed";
import { withBody } from "../../remotion/recipe/build/who";
import { crowned, inItsBody, isBeastPerson, massRecipe } from "../../remotion/recipe/species";
import { figureFromLook } from "../../remotion/character/wire";
import { packLooks } from "../../remotion/packs/costume";
import { installPackLooks } from "../../remotion/packs/lookinstall";
import { reelPackOf } from "./kit6";
import { beastOf, isBeing } from "./beasts";
import { ageOfPerson, eraOfPeople, personText, type PersonRaw } from "./kit3";
import { ARM_KINDS, ATTACH, BEARD_KINDS, BODY_PLANS, BODY_TALK, BROW_KINDS, EAR_KINDS, EXTRA_KINDS, EYE_KINDS, GARMENT_SHAPES, GARMENT_SLOTS, HAIR_STYLES, HEAD_SHAPES, IDLES, LEG_KINDS, MOUSTACHE_KINDS, MOUTH_KINDS, NOSE_KINDS, PATTERNS, TORSO_SHAPES, WALKS, asAnimal, castApart, fieldsRecipe, madeOf, readRecipe, repairRecipe, tooAlike, wordsOf, type CastFields, type Recipe, styleOf } from "../../remotion/recipe/design";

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

const RAMP: ReadonlySet<string> = new Set(SKIN_RAMP.map((s) => s.base));
/** A person's skin is a natural tone, whatever a designer wrote (grey, green and blue people are creatures). */
export function naturalSkin<T extends { skin?: string | null; id: string }>(c: T): T {
  const hex = c.skin ?? "";
  const n = /^#[0-9a-f]{6}$/i.test(hex) ? parseInt(hex.slice(1), 16) : -1;
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const ok = RAMP.has(hex.toLowerCase()) || n >= 0 && r > g && g > b && r - b > 30 && r > 110 && r - g < 90;
  if (ok) return c;
  return { ...c, skin: SKIN_TONES[[...c.id].reduce((a, ch) => a + ch.charCodeAt(0), 0) % SKIN_TONES.length] };
}

/**
 * A writer sometimes casts a creature as a person (an "alien" with green skin, a blue "jinn"). A person's body
 * cannot be an alien: anybody in the cast who is plainly not human becomes a creature to be designed, keeping
 * their id, name, lines and voice.
 */
export function creaturesOutOfTheCast(t: SceneTimeline): SceneTimeline {
  // whole words: "cat" is not in "education", কাক (a crow) is not কাকু or কাকা (an uncle), জিন is not জিনিস (a thing), and there is no কাক in তাকাক (look)
  const CREATURE = /\b(?:aliens?|ghosts?|jinns?|robots?|monsters?|dragons?|animals?|birds?|cats?|dogs?|goats?|cows?|tigers?|crows?)\b|(?<![\u0980-\u09ff])(?:এলিয়েন|ভূত|জ্বীন|জিন(?!িস)|রোবট|দানব|রাক্ষস|পেত্নী|শাকচুন্নি|বিড়াল|কুকুর|ছাগল|গরু|বাঘ|কাক(?![ুাি])|পাখি)/i;
  const hue = (hex: string) => { const n = parseInt(hex.slice(1), 16), r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (d < 0.18) return null; return ((mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60); };
  const have = new Set((t.things ?? []).map((x) => x.id));
  const moved = (t.characters ?? []).filter((c) => {
    const h = hue(c.skin ?? "#d9a77e");
    const role = t.production?.cast?.find((x) => x.id === c.id)?.role ?? "";
    // what they ARE is the role's head: "a village girl | herding a cow" is a girl, not a cow
    const head = headPhrase(role);
    /* (the kind of animal wins over boy, uncle, old) */ if (isBeastPerson(head) && !have.has(c.id)) return true;
    if (PERSON_WORDS.test(`${c.id} ${c.name} ${head}`) && !NOT_A_PERSON.test(`${c.id} ${c.name} ${head}`)) return false;
    return !have.has(c.id) && ((h !== null && h > 65 && h < 330) || CREATURE.test(`${c.id} ${c.name} ${head}`) || !!beastOf({ id: c.id, what: head || c.id }));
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
const PERSON_WORDS = /\b(character|protagonist|hero(?:ine)?|narrator|somebody|someone|police(?:man|woman)?|constable|officer|guard|soldier|man|woman|men|women|boy|girl|uncle|aunt(?:y|ie)?|mother|father|mom|mum|dad|grand(?:mother|father|ma|pa)|granny|farmer|seller|vendor|shopkeeper|hawker|teacher|doctor|nurse|driver|puller|fisherman|boatman|child|kid|baby|person|lady|gentleman|neighbou?r|beggar|student|chacha|mama|khala|kaku|dadi|nani|nana)\b|পুলিশ|কনস্টেবল|কাকু|চাচা|মামা|খালা|ফুপু|দাদি|দাদা|নানি|নানা|লোক|মহিলা|ছেলে|মেয়ে|শিক্ষক|ডাক্তার|কৃষক|দোকানদার|বিক্রেতা|ড্রাইভার|মাঝি|রিকশাওয়ালা/i;
const NOT_A_PERSON = /\b(ghost|spirit|jinn|djinn|alien|robot|statue|doll|toy|puppet|scarecrow|mannequin|poster|photo|picture|painting|portrait|figurine|sculpture|cut-?out|car|van|jeep|truck|bus|box|sign|board|shadow|skeleton|zombie|monster|demon|creature|animal|bird|cat|dog|goat|cow|tiger|crow|snake|fish|rat|mouse|fox|vixen|jackal|wolf|bear|lion|lioness|leopard|panther|monkey|ape|gorilla|elephant|hippo|rhino|giraffe|zebra|camel|deer|horse|donkey|pony|buffalo|bull|ox|calf|sheep|lamb|ram|pig|boar|rabbit|hare|squirrel|hedgehog|mongoose|otter|hen|rooster|chicken|duck|goose|swan|heron|crane|owl|eagle|kite bird|parrot|pigeon|peacock|sparrow|turtle|tortoise|frog|toad|lizard|crocodile|gecko|crab|octopus|shark|whale|dolphin|snail|spider|bee|ant|mosquito|butterfly|dragon|mermaid)\b|শেয়াল|শিয়াল|কচ্ছপ|বানর|হাতি|সিংহ|ভালুক|খরগোশ|ভূত|জ্বীন|জিন|রোবট|দানব|রাক্ষস|পেত্নী|শাকচুন্নি|পুতুল|মূর্তি|ছবি|ছায়া|বিড়াল|কুকুর|ছাগল|গরু|বাঘ|কাক(?![ুাি])|পাখি|সাপ|মাছ/i;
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
      if (isBeastPerson(headPhrase(what))) return false; const plainPerson = PERSON_WORDS.test(head) && !NOT_A_PERSON.test(head);
      return !have.has(x.id) && ((!x.glow && !(x.seeThrough > 0.2)) || plainPerson) && PERSON_WORDS.test(words) && !NOT_A_PERSON.test(head) && personFirst && !OBJECT_WORDS.test(x.id.replace(/[-_]/g, " ")) && !/\w['’]s\b/.test(what);
    });
    if (!moved.length) return t;
    const people = moved.map((x) => {
      const w = `${x.id} ${x.what ?? ""}`;
      const female = /\b(woman|women|girl|aunt(?:y|ie)?|mother|mom|mum|grandmother|grandma|granny|lady|nurse|policewoman|khala|dadi|nani|witch)\b|ডাইনি|মহিলা|মেয়ে|খালা|ফুপু|দাদি|নানি/i.test(w);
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
/** whose voice it is, by the story's country; nothing when none is named */
const PEOPLE_OF: Record<string, string> = { bd: "Bangladeshi ", us: "American ", gb: "British ", xx: "" };
export function voiceLine(spec: VoiceSpec, gender: string, age: string, variant = 0, world?: StoryWorld): string {
  const land = world?.country ?? "bd", of = PEOPLE_OF[land] ?? "", from = land in PEOPLE_OF ? "" : ` from ${countryOf(land).name}`;
  const who = age === "child" ? `A light, high cartoon sidekick ${gender === "female" ? "girl's" : "boy's"} voice` : `${age === "old" ? "An elderly" : age === "young" ? "A young" : "An adult"} ${of}${gender === "female" ? "woman" : "man"}${from} with ${PITCH_WORD[spec.pitch]} voice`;
  return `${who}, ${ENERGY_WORD[spec.energy]}, speaking ${PACE_WORD[spec.pace]}${TIMBRES[variant % TIMBRES.length] ? `, ${TIMBRES[variant % TIMBRES.length]}` : ""}`.replace(/\.+$/, "").slice(0, 198);
}
/** a line voiceLine wrote, whoever it is about */
const CAST_VOICE = /^An? (?:elderly|young|adult) [\w ]*(?:wo)?man[\w ]* with (?:a deep|a mid-range|a light, higher) voice/i;
const voiceDefault = (c: Pick<Character, "gender" | "age">): VoiceSpec => ({ pitch: c.age === "old" ? "low" : c.age === "child" || c.gender === "female" ? "high" : "mid", pace: c.age === "old" ? "slow" : "medium", energy: c.age === "child" ? "lively" : "warm", brief: "" });

// ───────────── clothes slots ─────────────
// ───────────── a look from the old fields (the fallback) ─────────────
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

// ───────────── the clothes the script names ─────────────
const PLAIN = (c: Character) => (!c.hair || c.hair === "short") && (!c.top || c.top === "shirt") && (!c.bottom || c.bottom === "pants") && !(c.extras ?? []).length;
const GARMENT_WORDS: Record<string, string> = { panjabi: "পাঞ্জাবি|পাঞ্জাবী|panjabi|punjabi", saree: "শাড়ি|শাড়ি|saree|sari", kameez: "কামিজ|kameez", shirt: "শার্ট|shirt", tshirt: "গেঞ্জি|টি-?শার্ট|t-?shirt", dress: "ফ্রক|জামা|dress|frock", hoodie: "হুডি|hoodie", suit: "কোট|স্যুট|suit|coat", uniform: "ইউনিফর্ম|uniform", kurta: "কুর্তা|ফতুয়া|kurta" };
const COLOUR_SAID: [RegExp, string][] = [[/সাদা|ধবধবে|white/i, "#f4f0e4"], [/কালো|black/i, "#23212c"], [/লাল|\bred\b/i, "#d64545"], [/নীল|blue/i, "#2f7fbf"], [/সবুজ|green/i, "#2e9e6b"], [/হলুদ|yellow/i, "#f2c81e"], [/কমলা|orange/i, "#ef7d22"], [/গোলাপি|pink/i, "#e8488a"], [/বেগুনি|purple/i, "#8455c7"], [/আকাশি|sky/i, "#6db7e0"], [/খাকি|khaki/i, "#b7a57a"]];
/** the colour the script gives the garment this person wears ("সবুজ শাড়ি পরা খালা"), read from a sentence that names them */
export function clothesColour(t: SceneTimeline, c: Character): string | undefined {
  const g = GARMENT_WORDS[String(c.top)], name = (c.name || "").split(/\s+/).filter((w) => w.length > 2); if (!g) return undefined;
  const re = new RegExp(`(\\S+)\\s+(?:${g})`, "i"), others = (t.characters ?? []).filter((o) => o.id !== c.id && o.top === c.top);
  const text = [c.look ?? "", ...t.scenes.flatMap((s) => `${s.shot ?? ""}।${(s.acts ?? []).map((a) => a.text ?? "").join("।")}`.split(/[।.!?]/))];
  for (const [i, s] of text.entries()) {
    const m = s.match(re); if (!m) continue;
    // their own sentence, and nobody else in it who wears the same; a new or folded one is a thing in somebody's hand
    if (i > 0 && (!name.some((w) => s.includes(w)) || others.some((o) => (o.name || "").split(/\s+/).some((w) => w.length > 2 && s.includes(w)))) || /ভাঁজ|নতুন|এলোমেলো|folded|\bnew\b/i.test(s.slice(0, (m.index ?? 0) + m[0].length))) continue;
    const hit = COLOUR_SAID.find(([w]) => w.test(m[1])); if (hit) return hit[1];
  }
  return undefined;
}
/** What the script dressed each person in. Empty when it dressed nobody (a cast left on the schema's defaults): then the designers are free. */
export function clothesSaid(t: SceneTimeline, chars: readonly Character[] = t.characters ?? []): Map<string, Wear> {
  if (!chars.length || chars.every(PLAIN)) return new Map();
  // (somebody described in words and left on the defaults is dressed from the words)
  return new Map(chars.filter((c) => !(PLAIN(c) && c.look?.trim())).map((c) => { const colour = clothesColour(t, c); return [c.id, { hair: c.hair, top: c.top, bottom: c.bottom, extras: c.extras ?? [], ...(colour ? { colour } : {}) }]; }));
}
const HAIR_SAID: Record<string, string> = { cap: "a cap", hijab: "a hijab", turban: "a turban", bald: "a bald head", grey: "grey hair", bob: "hair in a bob", bun: "hair in a bun", long: "long hair", short: "short hair" };
/** the same in words for a designer, who draws it but does not change it */
export const wearWords = (w: Wear | undefined) => (w ? [HAIR_SAID[w.hair ?? ""] ?? w.hair, `${w.colour ? `${colourName(w.colour)} ` : ""}${w.top}`, /^(?:saree|dress)$/.test(w.top ?? "") ? "" : w.bottom, ...(w.extras ?? [])].filter(Boolean).join(", ") : "");
/**
 * A designed body in the script's own clothes. The designer's cut and colours stay where the garments are the ones the
 * script names; otherwise the garments, the hair or what is on the face come from the script's fields.
 */
export function inTheirClothes(r: Recipe, own: Recipe, w: Wear | undefined): Recipe {
  if (!w) return r;
  const out: Recipe = { ...r, garments: [...r.garments], face: { ...r.face }, hair: { ...r.hair } }, worn = r.garments.filter((g) => ["top", "full", "outer", "drape", "bottom"].includes(g.slot)).map((g) => g.what).join(" ");
  const named = (k: string | undefined) => !k || new RegExp(GARMENT_WORDS[k] ?? k, "i").test(worn);
  if (!named(w.top) || (w.bottom === "lungi" && !/lungi|লুঙ্গি/i.test(worn)) || (w.bottom === "shorts" && !/short/i.test(worn))) out.garments = [...own.garments.filter((g) => !["head", "neck", "feet"].includes(g.slot)), ...r.garments.filter((g) => ["neck", "feet"].includes(g.slot))].slice(0, 6);
  if (w.colour) out.garments = out.garments.map((g) => ((w.top === "saree" ? ["full", "drape", "bottom"].includes(g.slot) : ["top", "full"].includes(g.slot)) ? { ...g, color: w.colour! } : g));
  const cover = ["cap", "hijab", "turban"].includes(w.hair ?? ""), hat = own.garments.find((g) => g.slot === "head");
  if (cover) { if (!out.garments.some((g) => g.slot === "head") && hat) out.garments = [...out.garments.slice(0, 5), hat]; } else out.garments = out.garments.filter((g) => g.slot !== "head" || r.signature.at === "top" && /crown|flower|ribbon/i.test(g.what));
  const bald = /bald/.test(out.hair.style); if ((w.hair === "bald") !== bald && !cover) out.hair = { ...out.hair, style: own.hair.style }; if (["bun", "bob"].includes(w.hair ?? "") && out.hair.style !== w.hair) out.hair = { ...out.hair, style: w.hair as Recipe["hair"]["style"] }; if (w.hair === "grey") out.hair = { ...out.hair, color: own.hair.color };
  const x = w.extras ?? [];
  if (x.includes("moustache") !== (out.face.moustache.kind !== "none")) out.face.moustache = own.face.moustache;
  if (x.includes("beard") !== (out.face.beard.kind !== "none")) out.face.beard = own.face.beard;
  if (x.includes("glasses") !== !!out.face.eyes.glasses) out.face.eyes = { ...out.face.eyes, glasses: own.face.eyes.glasses };
  return out;
}

export type Cast = { characters: Character[]; sheet: NonNullable<Brief["cast"]>; delivery: Record<string, string>; /** the designed body of everybody alive, people and creatures alike, by id */ recipes?: Record<string, Recipe> };

/**
 * One character's drawn look and old fields, made by code in their slot colour: what the pens do not draw from (they draw
 * the recipe) but the planning, the voices and older readers still ask for. The look kit composes it; without the kit's
 * record the writer's own fields do.
 */
export function finishCharacter(base: Character, slot: number, index: number, look: Look, kit?: LookRecord, world?: StoryWorld): { character: Character; voice: VoiceSpec } {
  const topColor = look.clothes[slot % look.clothes.length];
  if (kit) return finishFromKit(base, kit, topColor, world);
  const voice = voiceDefault(base), c0 = naturalSkin(base);
  const look2 = lookFromCharacter({ ...c0, hairColor: c0.age === "old" ? HAIR_TONES.grey : c0.hairColor }, topColor);
  const hairMark = look2.hair.find((m) => Object.values(HAIR_TONES).includes(m.color as never))?.color;
  const character: Character = {
    ...c0, skin: look2.skin, topColor, bottomColor: look2.bottom && look2.bottom.color !== topColor ? look2.bottom.color : look.bottoms[index % look.bottoms.length], hairColor: hairMark ?? (c0.age === "old" ? HAIR_TONES.grey : HAIR_TONES.black),
    look: look2.says.slice(0, 700),
    voice: base.voice?.trim() ? base.voice : voiceLine(voice, base.gender, base.age, 0, world),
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
export function finishFromKit(base: Character, kit: LookRecord, topColor: string, world?: StoryWorld): { character: Character; voice: VoiceSpec } {
  const rec = withColour(kit, topColor);
  const o = oldFields(rec);
  const look2 = toLook2(rec);
  const voice: VoiceSpec = { ...(KIT_VOICE[rec.voice.preset] ?? voiceDefault(base)), brief: "" };
  const old = CharacterSchema.safeParse({ ...base, build: o.build, ...(kit.wear ? {} : { hair: o.hair, top: o.top, bottom: o.bottom, extras: o.extras }), id: base.id, name: base.name, gender: base.gender, age: base.age });
  const c0 = old.success ? old.data : base;
  const character: Character = {
    ...c0, skin: look2.skin, topColor, bottomColor: o.bottomColor, hairColor: o.hairColor,
    look: (base.look?.trim() || rec.says).slice(0, 700),
    voice: base.voice?.trim() ? base.voice : voiceLine(voice, base.gender, base.age, 0, world),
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
 * The tones dealt by lot. The deepest one of the ramp is left out until the ink styles can draw it: seen in a night room
 * of halftoneComic its shade is the colour of the outline and the face is gone, which nobody should be given.
 */
const TONES = SKIN_RAMP.slice(0, -1).map((s) => s.base);
const ODD_CLOTHES = /^(?:worker_overall|puffer|peshwaz)$/, ODD_SAID = /\b(?:hard hat|builders?|construction|labou?rers?|site|mechanic|plumber|electrician|snow\w*|winter|ski\w*|puffer|beanie|mughal)\b/i;
/** everyday clothes of nowhere in particular */
const plainWear = (gender: string, age: string, seed: number): Wear => (age === "child" && gender === "female" && seed % 2 ? { top: "dress", bottom: "skirt" } : gender === "female" || seed % 3 === 0 ? { top: "tshirt", bottom: "jeans" } : { top: "shirt", bottom: "pants" });
/** The writer's fields for a story elsewhere: Bangladeshi clothes only on whom the script itself dresses in them, and a skin by lot, never by part. */
export function abroad(t: SceneTimeline, chars: readonly Character[], world: StoryWorld): Character[] {
  if (homely(world)) return [...chars];
  const said = t.scenes.map((s) => `${s.voiceover ?? ""} ${s.shot ?? ""} ${(s.acts ?? []).map((a) => a.text ?? "").join(" ")}`).join(" "), named = (re: RegExp) => re.test(said);
  const toldSkin = /\b(?:skin(?:ned)?|complexion|freckle[sd]|pale|albino)\b/i.test(`${said} ${t.production?.input ?? ""}`);
  return chars.map((c) => {
    const female = c.gender === "female", out = { ...c };
    if (/^(?:saree|panjabi|kameez|kurta)$/.test(c.top) && !named(/\b(?:sari|saree|panjabi|kameez|salwar|kurta)s?\b/i)) { out.top = female ? "dress" : "shirt"; if (female) out.bottom = "skirt"; }
    if (/^(?:lungi|salwar)$/.test(out.bottom) && !named(/\b(?:lungi|salwar)s?\b/i)) out.bottom = female ? "skirt" : "pants";
    if (!toldSkin && !c.look2) out.skin = TONES[hash32(`skin|${t.title ?? ""}|${c.id}`) % TONES.length];
    return out;
  });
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
    const worn = clothesSaid(t, chars), jobs = callingsOf(t, readLedger(t));
    const list = chars.map((c) => ({ id: c.id, ...(worn.has(c.id) ? { wear: worn.get(c.id) } : {}), text: [callingWords(jobs?.get(c.id)), people?.length ? personText(c, of(c), brief, t) : kitText(t, brief, c)].filter(Boolean).join(". "), gender: c.gender, age: ageOf(c), role: role(c) }));
    const seed = hash32(`${t.title ?? ""}|${brief.logline}`);
    // Phase 6–7: a reel set in a pack's world dresses its people from the pack (the postman in khaki, an Edo villager,
    // a tea picker); named roles get the pack's costume, ordinary people its everyday clothes, children never a worker's
    const reel = reelPackOf(t, brief), world = worldOf(t);
    if (reel.pack) { installPackLooks(); return packLooks(list, reel.pack.id, { seed, ...(!homely(world) && ["bd", "south_asia", undefined].includes(reel.pack.lookCulture) ? { culture: "xx" } : {}) }); }
    const era = reelEra(t) ?? eraOfPeople(people);
    if (homely(world)) return castLooks(list, { seed, era });
    // another country: only clothes that belong to none ("xx" to the kit), and nobody in a hard hat or a winter jacket
    // because the kit had nothing nearer for them
    const looks = castLooks(list, { seed, era, culture: "xx" }), odd = (r: LookRecord, i: number) => ODD_CLOTHES.test(r.costume.id) && !ODD_SAID.test(list[i].text);
    return looks.some(odd) ? castLooks(list.map((p, i) => (odd(looks[i], i) ? { ...p, wear: { ...p.wear, ...plainWear(p.gender, p.age, hash32(`${seed}|${p.id}`)) } } : p)), { seed, era, culture: "xx" }) : looks;
  } catch { return []; }
}

/**
 * The composed body for a finished character (MASTER item 22): built from the kit's record so look and body agree,
 * painted in the character's final colour and skin. The 2D styles draw it (skirt legs, gaits, swinging hair).
 */
export function withFigure(c: Character, rec: LookRecord | undefined, seed: number): Character {
  if (!rec) return c;
  try {
    const fig = figureFromLook(withColour(rec, c.topColor ?? rec.colour), seed);
    if (!fig) return c;
    const skin = c.look2?.skin ?? c.skin ?? fig.skin;
    return { ...c, figure: { ...fig, skin } } as Character;
  } catch { return c; }
}

/**
 * Nobody in a cast is mistaken for anybody else. The kit composes one person at a time, so
 * two heads of hair often come out the same single shape, and everybody the same height and skin. This goes
 * through the finished cast and, only where two people match, gives the later one a different cut, tone, size or
 * face, by a fixed order (so the same script always gets the same cast).
 */
export function diversify(cast: Character[], dressed?: ReadonlyMap<string, unknown>, tones: readonly string[] = SKIN_TONES): Character[] {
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
    if (!covered && !dressed?.has(c.id) && (seen.has(s0) || !L.hair.length)) {
      const list = female ? women : men;
      for (let n = 0; n < list.length; n++) { const cut = cuts[list[(i + n) % list.length]](tone), s1 = sig(cut); if (!seen.has(s1)) { L.hair = cut; s0 = s1; break; } }
    }
    seen.add(s0);
    // skin: with four or more people, at most two share a tone
    const used = skins.get(L.skin) ?? 0;
    if (people.length >= 4 && used >= 2) { const next = tones.find((t) => (skins.get(t) ?? 0) < 2 && t !== L.skin); if (next) L.skin = next; }
    skins.set(L.skin, (skins.get(L.skin) ?? 0) + 1);
    if (flatH && c.age !== "child") L.height = Math.max(0.85, Math.min(1.12, L.height * [1, 0.94, 1.07, 0.91, 1.03, 0.97][i % 6]));
    if (flatW) L.weight = Math.max(-1, Math.min(1, L.weight + [0, 0.55, -0.45, 0.8, -0.2, 0.35][i % 6]));
    // some wear glasses, some a moustache: not everybody, not nobody
    if (!anyFace && people.length >= 3 && !covered && !dressed?.has(c.id)) {
      if (i % 3 === 1) L.face = [mk("ring", [0.12, -0.1], [0.47, 0.47], "#1d1b2e"), mk("ring", [0.62, -0.1], [0.47, 0.47], "#1d1b2e")];
      else if (i % 3 === 2 && !female && c.age !== "child") L.face = [mk("line", [0.42, 0.33], [0.6, 0.11], tone)];
    }
    return { ...c, look2: L };
  });
}

// ───────────── the cast as recipes (docs/CHARACTER_SYSTEM.md): one call designs everybody together ─────────────
const RECIPE_EXAMPLE = { cast: [
  { id: "kamar", says: "A blacksmith whose arms are thicker than his legs", height: 1.05, body: { age: "adult", sex: "m", mass: 0.2, strength: 1, stoop: 0.1 }, head: { shape: "square", jaw: 1.2 }, face: { eyes: { kind: "dot", size: 0.14 }, nose: { kind: "wide", size: 0.24 }, mouth: { kind: "line" }, brows: { kind: "bushy", tilt: 0.3 }, moustache: { kind: "walrus", width: 0.8 } }, hair: { style: "crop", color: "#1f1612" }, colors: { skin: "#8a5636" }, garments: [{ what: "sleeveless vest", slot: "top", shape: "fitted", color: "#c8443c", length: 0 }, { what: "checked lungi", slot: "bottom", shape: "wrap", color: "#3b4a5c", pattern: "checks", length: 0.8 }, { what: "gamcha", slot: "neck", shape: "loose", color: "#e0a32e", length: 0.4 }], signature: { what: "enormous shoulders and fists", at: "chest" }, exaggeration: { trait: "arms like tree trunks", amount: 0.8 }, movement: { walk: "stomp", weight: 0.9, talk: "big" }, voice: { pitch: "low", pace: "slow", energy: "gruff", brief: "Rough and short of words" } },
  { id: "bok", says: "A vain heron with a needle beak", plan: "bird", height: 0.95, torso: { shape: "bean", width: 0.24, depth: 0.27 }, legs: { length: 0.42, thick: 0.016 }, face: { eyes: { kind: "dot", size: 0.2 }, nose: { kind: "beak", size: 1.3, color: "#e8a33a" } }, colors: { skin: "#e9edf0", second: "#8ea3b5" }, extras: [{ kind: "crest", at: "top", size: 0.2, color: "#2b3140" }], signature: { what: "a needle beak on a long neck", at: "head" }, movement: { walk: "strut", talk: "proud" }, voice: { pitch: "high", pace: "slow", energy: "calm", brief: "Drawls, pleased with himself" } },
] };
/** the same two for a story elsewhere: what a model is shown is what it draws */
const EXAMPLE_ABROAD = [RECIPE_EXAMPLE.cast[0], RECIPE_EXAMPLE.cast[1]].map((c, i) => (i ? { ...c, id: "heron" } : { ...c, id: "smith", garments: [{ what: "sleeveless work shirt", slot: "top", shape: "fitted", color: "#c8443c", length: 0 }, { what: "canvas trousers", slot: "bottom", shape: "straight", color: "#3b4a5c", length: 0.95 }, { what: "leather apron", slot: "outer", shape: "loose", color: "#7a5230", length: 0.6 }] }));
/** The brief for a whole cast. Short on purpose: a cheap model follows a few rules and one example better than a page. */
export function recipeSystem(style: TemplateId, world?: StoryWorld, language: "bn" | "en" = "bn"): string {
  const away = !!world && !homely(world), at = away && world.country !== "xx" ? `in ${countryOf(world.country).name}` : "in no country in particular";
  const l = (a: readonly string[]) => a.join("|");
  return `You are the Character Designer of a short ${language === "en" ? "English" : "Bangla"} cartoon reel. You design the WHOLE CAST TOGETHER, as bodies made for this one story: ${WRITING[style].people}.

What makes a cast good:
1. As black shapes they are told apart at once. Any two differ in at least three of: body plan, real height, thin or heavy, strong or slight, stoop, hair outline, the outline of the clothes, headwear or beard. Different colours or faces do not count.
2. One big idea per character: a role seen in the body (a blacksmith is all arms, a gossip all head and thin neck, a miser bent over his purse). Push that ONE trait, and keep a person a believable person: the art style decides the proportions.
3. Each has ONE signature seen in the outline (a part of the body, the hair or the clothes, never an object in the hand), on a different place of the body from the others'.
4. Clothes and things come from the story's own place and time. ${away ? `It plays ${at}: everyday clothes of today as fits the person (shirt, jumper, jeans, dress, jacket, work clothes), nothing Bangladeshi and no national costume unless the cast list says so. Job, wealth and character never follow from where somebody's family comes from.` : "If it is Bangladesh: lungi, panjabi, sari, salwar kameez, gamcha, tupi, school uniform, as fits the person."} People in the story keep their gender and age.
5. Animals keep their own body plan and hold things in the mouth or beak, unless the story dresses them like people. Then plan biped, and it must still be that animal at a glance: ears on top, nose snout or beak, extras with its tail (horns, shell, mane), colors.pattern and mark for its coat. A tiger without stripes, ears and tail is only an orange man.

Fields, for each character (leave out what is ordinary):
id (as given), says (who this is to look at, one sentence)
plan: ${l(BODY_PLANS)}. object = a thing with a face. mix = {mix:{upper,lower}}, a mermaid is biped over serpent
height: 1 is a grown-up, a child 0.5-0.75, a cat 0.35, an elephant 1.4
body, for every PERSON: {age: toddler|child|teen|adult|old, sex: m|f, mass -1 bony, 0 ordinary, 1 very fat, strength 0 slight, 0.3 ordinary, 1 a wrestler, stoop 0 upright to 1 bent double}. Never give a person torso, arms or legs
Only for animals, spirits, robots and things: torso: {shape: ${l(TORSO_SHAPES)}, width 0.18 thin - 0.3 usual - 0.6 huge, depth, belly 0-1, hunch 0-0.6, neck 0-0.12} as shares of the height
arms: {kind: ${l(ARM_KINDS)}, count, length 0.3-0.6, thick 0.025-0.1, hand 0.7-1.6}; legs: {kind: ${l(LEG_KINDS)}, count, length 0.1-0.5, thick, foot}
head: {shape: ${l(HEAD_SHAPES)}, width, jaw 0-1.5, chin 0-1.5, ears: {kind: ${l(EAR_KINDS)}, size}}
face: {eyes: {kind: ${l(EYE_KINDS)}, size 0.1-0.35, gap, lid 0-0.6, glasses: "round" if worn}, nose: {kind: ${l(NOSE_KINDS)}, size 0.1-0.4}, mouth: {kind: ${l(MOUTH_KINDS)}, width}, brows: {kind: ${l(BROW_KINDS)}, tilt -1 worried to 1 cross}, beard: {kind: ${l(BEARD_KINDS)}, length}, moustache: {kind: ${l(MOUSTACHE_KINDS)}, width}}
hair: {style: ${l(HAIR_STYLES)}, color, volume 0-2, length 0-1}; colors: {skin, second, pattern (${l(PATTERNS)}) and mark for an animal's coat}
garments: up to 6 of {what, slot: ${l(GARMENT_SLOTS)}, shape: ${l(GARMENT_SHAPES)}, color, color2, pattern: ${l(PATTERNS)}, length 0-1 (1 the ground), flare 0-1}. A person wears something on top and below
carried: usually []. Only a walking aid, or a bag, basket or tool that the cast list itself says they wear or have on them. {what, at: ${l(ATTACH)}, color, size}. NEVER an object of the plot: the stage puts those into hands and takes them out again, so one drawn on the body would be there twice; extras: up to 4 of {kind: ${l(EXTRA_KINDS)}, at, size, color}
Anything the lists lack: a garment, carried thing or extra may have parts: up to 6 of {shape: ball|box|cone|cylinder|capsule|ring, at:[x,y,z], size:[x,y,z], color}, where 1 is the half size of what it sits on.
signature: {what, at}; exaggeration: {trait, amount}; movement: {walk: ${l(WALKS)}, idle: ${l(IDLES)}, speed, weight 0-1, talk: ${l(BODY_TALK)}}
voice: {pitch: low|mid|high, pace: slow|medium|fast, energy: ${ENERGIES.join("|")}, brief: how it sounds, 6 words}

Colours are hex. ${away ? `Skin: every tone, whatever the part: ${TONES.join(" ")}.` : `Skin of Bangladeshi people: ${SKIN_TONES.join(" ")} #8a5636.`} Never real people, brands or film characters.
Example of two (do not copy them): ${JSON.stringify(away ? { cast: EXAMPLE_ABROAD } : RECIPE_EXAMPLE)}
Return {"cast":[...]} with every id you were given, as JSON only.`;
}
/** what a clay sculptor is asked for on top: a body and a face of their own, in numbers, and free pieces for what no number says */
const SCULPTING = `THIS REEL IS MADE OF CLAY, and every figure is sculpted new from its description. There is no standard body to dress up. Read the description as a sculptor would, then give:
sculpt: {measure: -1..1}, 0 is an ordinary person. Give 12 to 20 of them, and push the ones that make this person who they are to 0.7 or more, in both directions. Measures:
${Object.entries(MEASURES).map(([k, v]) => `${k}: ${v}`).join("; ")}
Every word of the description must be seen: "gaunt" is flesh, cheeks, neckthick far down, "a crooked nose" is crooked near 1. What it does not say, invent so that it fits the life they have led: a boatman has big hands and a lined face, a scholar a high forehead and thin arms.
Clothes: exactly what the description says, with its colours. Muted cloth colours (teal, mustard, navy, brick, cream, olive), at most three on one person.
What no measure and no list can say (a wooden leg, a patch on a sleeve, a scar, a crown of leaves, an eye patch, a hump, a tool belt, a third arm) is a garment or an extra with parts: 2 to 6 of {shape, at, size, color}. Use it whenever the description names such a thing.`;
/** who is alive in this reel besides the people: animals, ghosts and talking objects, which are designed with them. A thing that only acts, a balloon that rises, is no one of them */
export function livingThings(t: SceneTimeline, brief: Brief): Thing[] {
  const seen = new Set(brief.scenes.flatMap((s) => [...s.present, ...(s.watchers ?? [])])), roster = new Set(brief.roster.filter((r) => r.kind === "creature").map((r) => r.id));
  return (t.things ?? []).filter((x) => x.voice || x.feels || x.creature || (seen.has(x.id) || roster.has(x.id)) && (isBeing(x) || !!beastOf(x)));
}
/** the objects the plot moves about: the stage draws them, in a hand or on a table, so no body may have one built in */
export function plotThings(t: SceneTimeline, brief: Brief): string[] {
  const alive = new Set(livingThings(t, brief).map((x) => x.id));
  return [...new Set([...(t.things ?? []).filter((x) => !alive.has(x.id)).map((x) => `${x.what || ""} (${x.id})`), ...(brief.carried ?? []).map((c) => `${c.what} (${c.id})`), ...t.scenes.flatMap((s) => (s.acts ?? []).map((a) => a.thing ?? ""))].map((w) => w.trim()).filter((w) => w && !alive.has(w)))];
}
const AID = /\b(cane|walking[ -]stick|crutch(?:es)?|staff|lathi)\b|লাঠি/i;
/**
 * What stays on a body for the whole reel. An object of the plot never does (the stage hands it over, puts it down, has
 * it stolen), whatever the designer drew; and a hand holds only a walking aid, or what `said`, the character's own
 * description, gives them. If the thing left out was what they were known by, their build is instead.
 */
export function ownThings(r: Recipe, said: string, plot: readonly string[]): Recipe {
  const plotWords = new Set(plot.flatMap(wordsOf)), own = new Set(wordsOf(said)), gone: string[] = [];
  const carried = r.carried.filter((c) => { const w = wordsOf(c.what), head = w[w.length - 1] ?? "", keep = !w.some((x) => plotWords.has(x)) && (AID.test(c.what) || !/^(grasper|mouth)/.test(c.at) || own.has(head)); if (!keep) gone.push(...w); return keep; });
  if (!gone.length) return r;
  const known = wordsOf(r.signature.what).some((w) => gone.includes(w));
  return { ...r, carried, ...(known ? { signature: { ...r.signature, what: r.exaggeration.trait || r.says.slice(0, 80), at: "chest" as const } } : {}) };
}
export function recipeUser(t: SceneTimeline, brief: Brief, look: Look, people: readonly Character[], alive: readonly Thing[]): string {
  const about = (id: string) => { const role = t.production?.cast?.find((x) => x.id === id), r = brief.roster.find((x) => x.id === id); return [r?.role || role?.role, role?.personality, r?.relation].filter(Boolean).join("; "); };
  const worn = clothesSaid(t, people);
  const said = (id: string) => t.scenes.filter((s) => s.speaker === id && s.narrated !== true).map((s) => s.voiceover).slice(0, 2).join(" / ").slice(0, 160);
  return `Story: ${brief.logline}
Tone: ${brief.tone || "light"}. Where: ${brief.places.map((p) => p.name).join(", ")}.
The cast (${people.length + alive.length}):
${people.map((c, i) => `- id "${c.id}" (${c.name || c.id}), ${c.age} ${c.gender}. ${[about(c.id), c.look].filter(Boolean).join(". ").slice(0, 320)}${worn.has(c.id) ? ` WEARS (keep these): ${wearWords(worn.get(c.id))}.` : ""} Main garment colour ${worn.get(c.id)?.colour ?? look.clothes[i % look.clothes.length]}.${said(c.id) ? ` Says: ${said(c.id)}` : ""}`).join("\n")}${alive.length ? `\n${alive.map((x) => `- id "${x.id}", ALIVE: ${[x.what, about(x.id), x.look].filter(Boolean).join(". ").slice(0, 320)}${said(x.id) ? ` Says: ${said(x.id)}` : ""}`).join("\n")}` : ""}
${plotThings(t, brief).length ? `Objects of the plot, which the stage draws. Nobody carries or wears one: ${plotThings(t, brief).slice(0, 12).join("; ").slice(0, 500)}\n` : ""}Design them all, as different from one another as this story allows. Return the JSON now.`;
}
/**
 * An answer with one bracket too many or too few, put right. The designs are long, and a slip in one of them lost the
 * whole cast (asked again, a small model repeats its own slip): each design is read on its own, from its id to the
 * bracket that closes it, or to where the next one starts.
 */
export function mendCast(text: string, ids: readonly string[]): string {
  const from = text.indexOf("{"), to = text.lastIndexOf("}"); try { JSON.parse(text.slice(from, to + 1)); return text; } catch { /* read it piece by piece */ }
  const known = new Set(ids.map((i) => i.toLowerCase())), starts = [...text.matchAll(/\{\s*"id"\s*:\s*"([^"]+)"/g)].filter((m) => known.has(m[1].trim().toLowerCase())).map((m) => m.index!), got: string[] = [];
  starts.forEach((s, i) => {
    const end = starts[i + 1] ?? text.length, open: string[] = []; let quoted = false, out = "";
    for (let k = s; k < end; k++) {
      const c = text[k]; if (quoted) { out += c; if (c === "\\") out += text[++k] ?? ""; else if (c === '"') quoted = false; continue; }
      if (c === '"') quoted = true; else if (c === "{" || c === "[") open.push(c === "{" ? "}" : "]"); else if (c === "}" || c === "]") { if (open[open.length - 1] !== c) continue; open.pop(); }
      out += c; if (!open.length) break;
    }
    if (quoted) out += '"'; const whole = out.replace(/[,\s]+$/, "") + open.reverse().join(""); try { JSON.parse(whole); got.push(whole); } catch { /* this one is made from its fields */ }
  });
  return got.length ? `{"cast":[${got.join(",")}]}` : text;
}
const RecipeCastSchema = z.object({ cast: z.preprocess((v) => (Array.isArray(v) ? v : v && typeof v === "object" ? Object.entries(v).map(([id, r]) => ({ id, ...(r as object) })) : []), z.array(z.record(z.string(), z.unknown()))) });
export type RecipeCast = { recipes: Map<string, Recipe>; voices: Map<string, VoiceSpec>; source: Source; changed: Record<string, string[]> };
/** what the reel already knows about somebody, for a body made without the AI */
const fieldsOf = (t: SceneTimeline, brief: Brief, c: Character): CastFields => ({ ...c, trait: [t.production?.cast?.find((x) => x.id === c.id)?.personality, brief.roster.find((r) => r.id === c.id)?.role].filter(Boolean).join(", ") });
/**
 * The whole cast as recipes, from ONE call. Every answer is read field by field, repaired and told apart in code; it is
 * asked again only when most of the cast is missing or code could not put it right. Somebody the answer left out, or
 * everybody when the AI is down, is made from their own fields. `known`: characters of the customer's earlier reels
 * nobody here may look like. Never throws.
 */
export async function designRecipes(call: Caller | null, t: SceneTimeline, brief: Brief, look: Look, o: { people?: readonly Character[]; deadline?: number; known?: readonly Recipe[] } = {}): Promise<RecipeCast> {
  const people = o.people ?? t.characters ?? [], alive = livingThings(t, brief).filter((x) => x.voice || !beastOf(x)).slice(0, 6) /* (an animal nobody speaks as has its own kind's body, made in code) */, ids = [...people.map((c) => c.id), ...alive.map((x) => x.id)], voices = new Map<string, VoiceSpec>();
  type Got = { id: string; recipe: Recipe }[]; let spare: Got | null = null;
  const plot = plotThings(t, brief), saidOf = (id: string) => { const c = people.find((q) => q.id === id), x = alive.find((q) => q.id === id); return [c?.look, ...(c?.extras ?? []), x?.what, x?.look, t.production?.cast?.find((q) => q.id === id)?.role].filter(Boolean).join(" "); };
  const worn = clothesSaid(t, people), world = worldOf(t), away = !homely(world), jobs = callingsOf(t, readLedger(t));
  // (a sari or a lungi the script names stays on whoever cooks or waits in it)
  const atWork = (id: string, r: Recipe): Recipe => { const k = jobs?.get(id), w = worn.get(id); return !k || w && !/^(?:diver|astronaut|climber|captain)$/.test(k) && (/^(?:saree|panjabi|kameez|kurta|dress)$/.test(w.top ?? "") || w.bottom === "lungi") ? r : dressedForWork(r, k); };
  const ruler = (id: string, r: Recipe): Recipe => { /* (a bridge, a mountain that is alive has its own shape) */ const big = massRecipe(alive.find((q) => q.id === id && !people.some((c) => c.id === id))?.what ?? "", r.seed); if (big) return big; const c = people.find((q) => q.id === id), x = c && crowned(r, [c.name, c.look, (t.story as { cast?: { id: string; what?: string }[] } | null | undefined)?.cast?.find((q) => q.id === id)?.what].filter(Boolean).join(". ")); return x && x !== r ? readRecipe({ ...x, seed: r.seed }) ?? r : r; };
  // (abroad() gave each person a skin by lot: the designer's own guess would follow the part)
  const tinted = (r: Recipe, c: Character | undefined): Recipe => (away && c?.skin ? { ...r, colors: { ...r.colors, skin: c.skin } } : r);
  // people are told apart as the bodies the style will draw
  const style = styleOf(t), ageOf = (id: string) => { const c = people.find((q) => q.id === id); return c ? { age: c.age, gender: c.gender } : {}; };
  // (what the script itself says of somebody's looks is theirs; the rest may be dealt out so that two people differ)
  const ownWords = (id: string) => { const c = people.find((q) => q.id === id); return [saidOf(id), t.production?.cast?.find((q) => q.id === id)?.personality, c?.look2?.says, plot.join(" ")].filter(Boolean).join(" "); };
  const settle = (got: Got) => castApart(ids.map((id, i) => {
    const mine = got.find((q) => q.id === id), c = people.find((x) => x.id === id), x = alive.find((q) => q.id === id);
    const kind = x && !c ? beastOf({ ...x, what: `${x.what}${x.look ? `. ${x.look}` : ""}` }) : null; if (kind) return { id, recipe: ownThings(kind, saidOf(id), plot), c };
    const said = (r: Recipe): Recipe => (style === "clay" && c?.look ? clothed(r, c.look, readRecipe) : /* (a machine too is what is said of it: rusty) */ style === "clay" && x && r.plan === "machine" ? clothed(r, [x.what, x.look].filter(Boolean).join(". "), readRecipe) : r), made0 = mine?.recipe ?? (c ? fieldsRecipe(fieldsOf(t, brief, c), i) : fieldsRecipe({ id, kind: "creature", look: [x?.what, x?.look].filter(Boolean).join(". "), voice: x?.voice }, i)), made = said(made0);
    if (c && !(style === "clay" && c.look) && worn.has(id)) { const own = fieldsRecipe({ ...fieldsOf(t, brief, c), topColor: worn.get(id)?.colour ?? c.topColor ?? look.clothes[i % look.clothes.length] }, i); return { id, recipe: tinted(ownThings(inTheirClothes(mine?.recipe ?? own, own, worn.get(id)), saidOf(id), plot), c) }; }
    // an animal that stands and dresses like a person is still that animal
    return { id, recipe: tinted(madeOf(ownThings(x && !c ? asAnimal(style === "clay" ? inItsBody(made, x.what) : made, saidOf(id)) : made, saidOf(id), plot), saidOf(id)), c) };
  }).map((q) => ({ ...q, recipe: ruler(q.id, atWork(q.id, q.recipe)), said: ownWords(q.id), ...(jobs?.get(q.id) ? { dressed: "work" as const } : worn.has(q.id) ? { dressed: "script" as const } : {}), ...ageOf(q.id) })), { known: o.known, style });
  /** one answer of the designer read field by field: a real person of their own age, whatever else it holds */
  const read1 = (r: Record<string, unknown>, id: string): Got[number] | null => {
    // a person stays a person of their own age, whatever the designer thought of
    const c = people.find((x) => x.id === id), recipe = readRecipe({ ...(c ? withBody(r, c) : r), seed: hash32(`${t.title ?? ""}|${id}`), ...(style === "clay" && c?.look ? { says: c.look } : {}) }); if (!recipe || Object.keys(r).length < 4) return null;
    if (c && !["biped", "mix"].includes(recipe.plan)) recipe.plan = "biped";
    if (c) recipe.height = c.age === "child" ? Math.min(0.78, Math.max(0.42, recipe.height)) : Math.min(1.45, Math.max(0.7, recipe.height));
    const v = r.voice && typeof r.voice === "object" ? (r.voice as Record<string, string>) : {}, vd = voiceDefault(c ?? { gender: "male", age: "adult" }); voices.set(id, { pitch: pick(PITCHES, v.pitch, vd.pitch), pace: pick(PACES, v.pace, vd.pace), energy: pick(ENERGIES, v.energy, vd.energy), brief: String(v.brief ?? "").slice(0, 160) });
    return { id, recipe };
  };
  const n = ids.length;
  if (style === "clay" && n) {
    // every person is sculpted by a call of their own, all at the same time: a small model gives one figure its whole thought, and one lost answer costs one figure
    const about = [...people.map((c) => `${c.id}: ${c.look || `${c.age} ${c.gender}`}`), ...alive.map((x) => `${x.id}: ${x.what}`)].join("\n").slice(0, 900), sys = `${recipeSystem(t.template, world, t.language)}\n\n${SCULPTING}`;
    const got = (await Promise.all(ids.map(async (id, i) => {
      const c = people.find((q) => q.id === id), x = alive.find((q) => q.id === id); let mine: Got[number] | null = null;
      const { value } = await ask<z.infer<typeof RecipeCastSchema>, Got>(call && Object.assign(async (...a: Parameters<Caller>) => mendCast(await call(...a), [id]), { report: call.report }), "characters", {
        system: sys, user: `${recipeUser(t, brief, look, c ? [c] : [], x && !c ? [x] : [])}\nThe others in this story, only so that this one is nothing like them:\n${about}\nSculpt ONLY "${id}" now: {"cast":[one]}.`, schema: RecipeCastSchema,
        repair: (raw) => { const r = raw.cast[0]; mine = r ? read1(r, id) : null; if (!mine) return null; const bad = repairRecipe(mine.recipe).failed; if (bad.length) throw new Error(bad.join("; ")); if (Object.keys((mine.recipe as { sculpt?: object }).sculpt ?? {}).length < 6) throw new Error('"sculpt" is missing or has too few measures: give 12 to 20 of the listed ones as numbers'); return [mine]; },
        fallback: () => (mine ? [mine] : []), maxAttempts: 2, maxTokens: 1900, temperature: STAFF.casting.temperature, timeoutMs: 45_000, deadline: o.deadline, label: `sculptor (${id})`,
      });
      if (!value.length) console.warn(`[studio] ${id} (${i + 1} of ${n}) was sculpted without the designer, from the words of the description`);
      return value;
    }))).flat();
    const done = settle(got), changed = Object.fromEntries([...done].filter(([, v]) => v.changed.length).map(([id, v]) => [id, v.changed]));
    return { recipes: new Map([...done].map(([id, v]) => [id, v.recipe])), voices, source: got.length ? "ai" : "fallback", changed };
  }
  const mended: Caller | null = call && Object.assign(async (...a: Parameters<Caller>) => mendCast(await call(...a), ids), { report: call.report });
  const { value, source } = n ? await ask<z.infer<typeof RecipeCastSchema>, Got>(mended, "characters", {
    system: recipeSystem(t.template, world, t.language), user: recipeUser(t, brief, look, people, alive), schema: RecipeCastSchema,
    repair: (raw) => {
      const got: Got = [];
      for (const [i, r] of raw.cast.entries()) {
        const said = String(r.id ?? "").trim().toLowerCase(), id = ids.find((q) => q.toLowerCase() === said) ?? (raw.cast.length === n ? ids[i] : undefined); if (!id || got.some((q) => q.id === id)) continue;
        const one = read1(r, id); if (one) got.push(one);
      }
      if (!got.length) return null;
      const missing = ids.filter((id) => !got.some((q) => q.id === id)), broken = got.flatMap((q) => repairRecipe(q.recipe).failed.map((w) => `${q.id}: ${w}`)), alike = tooAlike([...settle(got)].map(([id, v]) => ({ id, recipe: v.recipe, ...ageOf(id) })), style);
      if (!spare || got.length > spare.length) spare = got;
      if (missing.length * 2 > n) throw new Error(`these are missing: ${missing.join(", ")}`);
      if (broken.length) throw new Error(broken.join("; "));
      if (alike.length > 1) throw new Error(`these look alike as black shapes, change build, height and posture: ${alike.map((a) => `${a.a} and ${a.b}`).join(", ")}`);
      return got;
    },
    fallback: () => spare ?? [], maxAttempts: 2, maxTokens: Math.min(6000, 700 + 750 * n), temperature: STAFF.casting.temperature, timeoutMs: Math.max(STAFF.casting.timeoutMs, 45_000), deadline: o.deadline, label: `cast design (${n})`,
  }) : { value: [] as Got, source: "fallback" as Source };
  const done = settle(value), changed = Object.fromEntries([...done].filter(([, v]) => v.changed.length).map(([id, v]) => [id, v.changed]));
  console.info(`[studio] cast design: ${[...done].map(([id, v]) => `${id} ${v.recipe.plan} ${v.recipe.height.toFixed(2)}/${v.recipe.heads.toFixed(1)} ${v.recipe.torso.shape}${v.changed.length ? ` (changed: ${v.changed.join(", ")})` : ""}`).join(" | ")}`);
  return { recipes: new Map([...done].map(([id, v]) => [id, v.recipe])), voices, source: value.length ? source : "fallback", changed };
}

/**
 * Designs the whole cast. Their bodies come from one call that sees everybody together (designRecipes); the drawn look
 * beside each comes from the costume kit by code, for whatever still reads it. No two people share a top colour.
 */
export async function designCast(call: Caller | null, t: SceneTimeline, brief: Brief, look: Look, deadline?: number, people?: readonly PersonRaw[], known?: readonly Recipe[]): Promise<{ cast: Cast; sources: Source[] }> {
  const speaks = new Set(t.scenes.flatMap((s) => [...(s.narrated ? [] : [s.speaker]), ...(s.acts ?? []).map((a) => a.who)]));
  // more people than the art style shows well: whoever has a line or does something is never cut from the story
  const cap = Math.min(6, Math.max(CONTRACT[t.template]?.characters[1] ?? 4, (t.characters ?? []).filter((c) => speaks.has(c.id)).length));
  const world = worldOf(t), all = abroad(t, t.characters ?? [], world); if (!homely(world)) t = { ...t, characters: all };
  const chars = all.length > cap ? [...all].sort((x, y) => Number(speaks.has(y.id)) - Number(speaks.has(x.id))).slice(0, cap).sort((x, y) => all.indexOf(x) - all.indexOf(y)) : all;
  const kit = kitCast(t, brief, chars, people).map((k, i) => (homely(world) || !chars[i]?.skin ? k : { ...k, skin: chars[i].skin! })), 
    // (whom nobody designs wears what the kit chose for a story of that country, not the one shirt of the old menus)
    plain = clothesSaid(t, chars), drawn = !homely(world) ? chars.map((c, i): Character => { if (!kit[i] || plain.has(c.id)) return c; const o = oldFields(kit[i]); return { ...c, top: o.top, bottom: o.bottom } as Character; }) : chars,
    bodies = await designRecipes(call, t, brief, look, { people: drawn, deadline, ...(known?.length ? { known } : {}) });
  const slots = chars.map((_, i) => i % look.clothes.length);
  // a colour the script gives somebody's clothes is worn, whatever slot of the palette they were dealt
  const dressed = clothesSaid(t, chars), lookOf = (i: number): Look => { const own = dressed.get(chars[i].id)?.colour; return own ? { ...look, clothes: look.clothes.map((x, k) => (k === slots[i] % look.clothes.length ? own : x)) } : look; };
  const done0 = chars.map((c, i) => finishCharacter(c, slots[i], i, lookOf(i), kit[i], world));
  const varied = diversify(done0.map((d) => d.character), dressed, homely(world) ? SKIN_TONES : []);
  // no two people in a cast share a voice: a second person of the same kind gets the next timbre
  const heard = new Set<string>();
  const done = done0.map((d, i) => {
    let c = varied[i];
    if (c.voice && (/Bangladeshi|cartoon sidekick/.test(c.voice) || CAST_VOICE.test(c.voice))) {
      let v = 0, line = voiceLine(d.voice, c.gender, c.age, v, world);
      while (heard.has(line) && v < 8) line = voiceLine(d.voice, c.gender, c.age, ++v, world);
      heard.add(line);
      c = { ...c, voice: line };
    }
    // the composed body, from the same record the look came from
    const made = withFigure(c, kit[i], hash32(`${t.title ?? ""}|${c.id}`)), recipe = bodies.recipes.get(c.id), said = bodies.voices.get(c.id);
    return { ...d, ...(said ? { voice: said } : {}), character: recipe ? { ...made, recipe, look: (recipe.says || made.look || "").slice(0, 700), ...(said ? { voice: voiceLine(said, c.gender, c.age, 0, world) } : {}) } : made };
  });
  const delivery = Object.fromEntries(done.map((d) => [d.character.id, `${ENERGY_WORD[d.voice.energy]}, speaking ${PACE_WORD[d.voice.pace]}`]));
  console.info(`[studio] cast: ${done.map((d, i) => `${d.character.id} c${slots[i] + 1} ${colourName(d.character.topColor ?? "#888888")} ${d.character.top}, ${d.character.hair}`).join(" | ")}`);
  return { cast: { characters: done.map((d) => d.character), sheet: done.map((d, i) => ({ id: d.character.id, slot: `c${slots[i] + 1}`, says: d.character.look ?? "", voice: d.character.voice ?? "" })), delivery, recipes: Object.fromEntries(bodies.recipes) }, sources: chars.map(() => bodies.source) };
}
