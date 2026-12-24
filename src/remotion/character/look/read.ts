import { COMMUNITIES, HISTORICAL_PEOPLE, LIVING_PEOPLE, WORLD_CULTURES } from "../../../lib/safety/lists";
import { ARCHETYPES, type Archetype } from "./archetype";
import type { AgeBand, FacialHair, Forehead, Gender, Glasses, HairStyle, Headwear, Makeup } from "./types";

/**
 * Reading a character description, English or Bangla, into what the kit needs: gender, age, the archetype, and the
 * things the writer named (a hijab, a beard, a red sari, "fat", "tall"). Lenient: any text, any mix of scripts.
 *
 * Bangla has no word boundary in JS regular expressions, so Bangla words are matched as whole tokens with the
 * common case endings (মা, মায়ের, মাকে …), which keeps মা ("mother") from matching মামা ("uncle").
 */
const SUFFIXES = ["", "র", "ের", "এর", "কে", "রা", "েরা", "দের", "টা", "টি", "টির", "টিকে", "য়ের", "য়", "য়েরা", "ও", "ই", "জান", "মণি", "সাহেব", "বাবু", "মশাই", "দা", "দি", "ভাই", "রানী", "গুলো", "দেরকে", "ের্"];
export const tokensOf = (text: string): string[] => text.toLowerCase().split(/[\s,.;:!?()"'“”‘’\-–—/।॥]+/u).filter(Boolean);
const hasBn = (tokens: readonly string[], word: string) => {
  const parts = word.split(/\s+/);
  if (parts.length > 1) return tokens.join(" ").includes(word);
  return tokens.some((t) => t === word || (t.startsWith(word) && SUFFIXES.includes(t.slice(word.length))));
};
const anyBn = (tokens: readonly string[], words: readonly string[]) => words.some((w) => hasBn(tokens, w));

const FEMALE_EN = /\b(woman|women|girl|mother|mom|mum|wife|sister|she|her|hers|lady|queen|princess|grand(mother|ma)|aunt|aunty|bride|heroine|madam|daughter|actress|mrs|ms|nun|witch|niece|housewife|girlfriend)\b/gi;
const MALE_EN = /\b(man|men|boy|father|dad|husband|brother|he|his|him|king|prince|grand(father|pa)|uncle|son|mr|sir|gentleman|nephew|boyfriend|guy|groom)\b/gi;
const FEMALE_BN = ["মেয়ে", "মহিলা", "মা", "বোন", "স্ত্রী", "বউ", "বৌ", "দাদি", "নানি", "রানী", "রাণী", "রাজকন্যা", "খালা", "ফুপু", "মামি", "চাচি", "শাশুড়ি", "ভাবি", "আপা", "আপু", "ছাত্রী", "নায়িকা", "তরুণী", "যুবতী", "বুড়ি", "দিদি", "শিক্ষিকা", "কিশোরী", "পেত্নী", "ডাইনি", "খুকি", "বৃদ্ধা", "মাসি", "পিসি", "কন্যা"];
const MALE_BN = ["ছেলে", "লোক", "বাবা", "ভাই", "স্বামী", "দাদু", "নানা", "রাজা", "রাজপুত্র", "চাচা", "মামা", "ছাত্র", "নায়ক", "যুবক", "তরুণ", "বুড়ো", "কিশোর", "শিক্ষক", "খোকা", "ভদ্রলোক", "পুত্র", "কাকা", "জেলে", "রিকশাওয়ালা", "ইমাম", "হুজুর"];

export function readGender(text: string, tokens = tokensOf(text)): Gender | undefined {
  const f = (text.match(FEMALE_EN)?.length ?? 0) + FEMALE_BN.filter((w) => hasBn(tokens, w)).length;
  const m = (text.match(MALE_EN)?.length ?? 0) + MALE_BN.filter((w) => hasBn(tokens, w)).length;
  return f > m ? "female" : m > f ? "male" : undefined;
}

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
const latinDigits = (s: string) => s.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
export const bandOfYears = (n: number): AgeBand => (n < 13 ? "child" : n < 18 ? "teen" : n < 30 ? "young" : n < 45 ? "adult" : n < 60 ? "middle" : "old");

export function readAge(text: string, tokens = tokensOf(text)): AgeBand | undefined {
  const t = latinDigits(text.toLowerCase());
  const num = /(\d{1,3})\s*[- ]?\s*(?:years?|yrs?|y\/o|yo)\b|\baged?\s*(\d{1,3})\b|(\d{1,3})\s*বছর/.exec(t);
  if (num) { const n = Number(num[1] ?? num[2] ?? num[3]); if (n > 0 && n < 120) return bandOfYears(n); }
  if (/\b(teen|teenager|teenage|adolescent|high ?school)\b/.test(t) || anyBn(tokens, ["কিশোর", "কিশোরী", "টিনএজার"])) return "teen";
  if (/\b(elderly|old|aged|senior|grand(father|mother|pa|ma)|granny|retired|elder)\b/.test(t) || anyBn(tokens, ["বৃদ্ধ", "বৃদ্ধা", "বুড়ো", "বুড়ি", "দাদু", "দাদি", "নানি", "নানা", "মুরুব্বি", "ঠাকুমা"])) return "old";
  if (/\bmiddle[- ]aged\b|\b(forties|fifties)\b/.test(t) || anyBn(tokens, ["মাঝবয়সী", "মধ্যবয়সী"])) return "middle";
  if (/\b(child|kid|little|toddler|baby|school ?(boy|girl|kid))\b/.test(t) || anyBn(tokens, ["শিশু", "বাচ্চা", "খোকা", "খুকি", "পুচকে", "ছোট্ট"])) return "child";
  if (/\b(young|youth|twenties|college|university)\b/.test(t) || anyBn(tokens, ["যুবক", "যুবতী", "তরুণ", "তরুণী"])) return "young";
  return undefined;
}

/** what the writer asked for by name: these win over the archetype's ranges */
export type Wants = {
  costume?: string; headwear?: Headwear; hair?: HairStyle; hairColor?: string; facialHair?: FacialHair; glasses?: Glasses;
  forehead?: Forehead; makeup?: Makeup; build?: "slim" | "stout"; tall?: 1 | -1; colour?: string; back?: "backpack" | "school_bag";
  /** the person lives in a village (lungi and sari before trousers) */
  village?: boolean;
  /** religious dress or marks the writer named themselves (the only way the kit draws them) */
  religious: string[];
};
type Rule = [RegExp, string[], (w: Wants) => void];
const RULES: Rule[] = [
  [/\bhijab|hijabi|headscarf\b/i, ["হিজাব", "হিজাবি", "ওড়না মাথায়"], (w) => { w.headwear = "hijab"; w.religious.push("hijab"); }],
  [/\b(burqa|burka|abaya|niqab)\b/i, ["বোরকা", "বোরখা", "নেকাব"], (w) => { w.costume = "burqa"; w.religious.push("burqa"); }],
  [/\b(tupi|topi|skull ?cap|prayer cap|taqiyah)\b/i, ["টুপি"], (w) => { w.headwear = "tupi"; w.religious.push("tupi"); }],
  [/\blong (white )?beard\b/i, ["লম্বা দাড়ি"], (w) => { w.facialHair = "beard_long"; w.religious.push("beard_long"); }],
  [/\bbeard(ed)?\b/i, ["দাড়ি", "দাড়িওয়ালা"], (w) => { w.facialHair ??= "beard_short"; }],
  [/\bgoatee\b/i, [], (w) => { w.facialHair = "goatee"; }],
  [/\b(moustache|mustache|mustachioed)\b/i, ["গোঁফ", "গোঁফওয়ালা"], (w) => { w.facialHair ??= "moustache_thick"; }],
  [/\bclean[- ]shaven\b/i, [], (w) => { w.facialHair = "clean"; }],
  [/\b(sunglasses|shades|sunnies)\b/i, ["সানগ্লাস", "কালো চশমা"], (w) => { w.glasses = "sun"; }],
  [/\b(glasses|spectacles|specs|bespectacled)\b/i, ["চশমা", "চশমাপরা"], (w) => { w.glasses ??= "round"; }],
  [/\b(sindoor|sindur|vermilion)\b/i, ["সিঁদুর"], (w) => { w.forehead = "sindoor"; w.religious.push("sindoor"); }],
  [/\b(tilak|tilaka)\b/i, ["তিলক"], (w) => { w.forehead = "tilak"; w.religious.push("tilak"); }],
  [/\b(teep|bindi)\b/i, ["টিপ"], (w) => { w.forehead ??= "tip_red"; }],
  [/\b(lipstick)\b/i, ["লিপস্টিক"], (w) => { w.makeup = "lipstick"; }],
  [/\b(kajal|kohl|eyeliner)\b/i, ["কাজল"], (w) => { w.makeup = "kajal"; }],
  [/\blungi\b/i, ["লুঙ্গি"], (w) => { w.costume ??= "lungi_shirt"; }],
  [/\b(sari|saree)\b/i, ["শাড়ি", "শাড়ী"], (w) => { w.costume ??= "saree_nivi"; }],
  [/\b(panjabi|punjabi|kurta)\b/i, ["পাঞ্জাবি"], (w) => { w.costume ??= "panjabi_pajama"; }],
  [/\b(salwar|kameez|shalwar)\b/i, ["সালোয়ার", "কামিজ", "থ্রিপিস"], (w) => { w.costume ??= "salwar_kameez"; }],
  [/\b(fotua|fatua)\b/i, ["ফতুয়া"], (w) => { w.costume ??= "fotua_pant"; }],
  [/\bdhoti\b/i, ["ধুতি"], (w) => { w.costume ??= "dhoti_panjabi"; }],
  [/\b(suit|blazer|tuxedo)\b/i, ["স্যুট", "ব্লেজার", "কোট-টাই"], (w) => { w.costume ??= "suit"; }],
  [/\b(hoodie|sweatshirt)\b/i, ["হুডি"], (w) => { w.costume ??= "hoodie_jeans"; }],
  [/\b(jeans|t-?shirt|tee)\b/i, ["জিন্স", "টিশার্ট", "টি-শার্ট"], (w) => { w.costume ??= "tshirt_jeans"; }],
  [/\b(lab ?coat)\b/i, [], (w) => { w.costume ??= "lab_coat"; }],
  [/\b(waiter|waitress|barista)\b/i, ["ওয়েটার"], (w) => { w.costume ??= "waiter"; }],
  [/\bchef\b/i, ["শেফ", "বাবুর্চি"], (w) => { w.costume ??= "chef"; }],
  [/\bpilot\b/i, ["পাইলট", "বৈমানিক"], (w) => { w.costume ??= "pilot"; }],
  [/\b(builder|construction worker|bricklayer)\b/i, [], (w) => { w.costume ??= "builder_vest"; }],
  [/\b(climber|mountaineer|alpinist)\b/i, ["পর্বতারোহী"], (w) => { w.costume ??= "climber"; }],
  [/\b(diver|scuba|wetsuit)\b/i, ["ডুবুরি"], (w) => { w.costume ??= "wetsuit"; }],
  [/\b(gamcha|gamchha)\b/i, ["গামছা"], (w) => { w.headwear ??= "gamcha_head"; }],
  [/\b(turban|pagri|pagdi)\b/i, ["পাগড়ি"], (w) => { w.headwear ??= "turban"; }],
  [/\b(crown)\b/i, ["মুকুট"], (w) => { w.headwear ??= "crown"; }],
  [/\b(helmet)\b/i, ["হেলমেট"], (w) => { w.headwear ??= "helmet"; }],
  [/\b(baseball cap|cap)\b/i, ["ক্যাপ"], (w) => { w.headwear ??= "cap"; }],
  [/\bbald\b/i, ["টাক", "টাকমাথা", "টেকো"], (w) => { w.hair = "bald"; }],
  [/\b(braid|plait)s?\b/i, ["বেণী", "বিনুনি"], (w) => { w.hair ??= "long_braid"; }],
  [/\bbun\b/i, ["খোঁপা"], (w) => { w.hair ??= "bun"; }],
  [/\bponytail\b/i, ["পনিটেল"], (w) => { w.hair ??= "ponytail"; }],
  [/\bcurly\b/i, ["কোঁকড়া"], (w) => { w.hair ??= "curly"; }],
  [/\bspiky\b/i, [], (w) => { w.hair ??= "spiky"; }],
  [/\blong hair\b/i, ["লম্বা চুল"], (w) => { w.hair ??= "loose_long"; }],
  [/\b(grey|gray|white|silver)[- ]hair(ed)?\b/i, ["পাকা চুল", "সাদা চুল"], (w) => { w.hairColor = "#9a9a9a"; }],
  [/\b(henna|hennaed|red[- ]dyed)\b/i, ["মেহেদি"], (w) => { w.hairColor = "#a5501e"; }],
  [/\b(fat|stout|chubby|plump|heavy[- ]set|pot[- ]?bell(y|ied)|big[- ]bellied|overweight)\b/i, ["মোটা", "মোটাসোটা", "নাদুসনুদুস", "ভুঁড়ি", "ভুঁড়িওয়ালা"], (w) => { w.build = "stout"; }],
  [/\b(thin|skinny|slim|lean|wiry|scrawny)\b/i, ["রোগা", "চিকন", "শুকনো", "পাতলা", "হ্যাংলা"], (w) => { w.build = "slim"; }],
  [/\b(tall|lanky|towering)\b/i, [], (w) => { w.tall = 1; }],
  [/\b(short|tiny|small)\b(?! (hair|sleeve|kurti|story|film))/i, ["বেঁটে", "খাটো", "বাটুল"], (w) => { w.tall = -1; }],
  [/\b(village|villager|rural|countryside)\b/i, ["গ্রাম", "গ্রামের", "গ্রাম্য", "গেঁয়ো", "গ্রামবাসী"], (w) => { w.village = true; }],
  [/\b(backpack|school ?bag)\b/i, ["ব্যাগ", "স্কুলব্যাগ"], (w) => { w.back = "backpack"; }],
];
/** Bangla লম্বা is "tall" unless it is the hair that is long */
const TALL_BN = (tokens: readonly string[], text: string) => hasBn(tokens, "লম্বা") && !/লম্বা\s*(চুল|দাড়ি|পাঞ্জাবি|জামা)/.test(text);

const COLOUR_WORDS: [RegExp, string[], string][] = [
  [/\bred\b/i, ["লাল"], "#d64545"], [/\bblue\b/i, ["নীল"], "#2f7fbf"], [/\bgreen\b/i, ["সবুজ"], "#2e9e6b"], [/\byellow\b/i, ["হলুদ"], "#f2c81e"],
  [/\borange\b/i, ["কমলা"], "#ef7d22"], [/\bpink\b/i, ["গোলাপি"], "#e8488a"], [/\bpurple|violet\b/i, ["বেগুনি"], "#8455c7"], [/\bmaroon\b/i, ["মেরুন"], "#7d2b33"],
  [/\bwhite\b/i, ["সাদা"], "#f4f0e4"], [/\bblack\b/i, ["কালো"], "#23212c"], [/\bbrown\b/i, ["খয়েরি", "বাদামি"], "#7a5230"], [/\b(navy)\b/i, [], "#1f3a8a"],
];

export type Gates = { living: string[]; historical: string[]; community: string[]; worldCulture: string[]; canon: string[] };
/** well-known characters whose looks are never imitated (rule 36): the kit draws an original person instead */
const CANON = ["feluda", "ফেলুদা", "byomkesh", "ব্যোমকেশ", "gopal bhar", "গোপাল ভাঁড়", "meena", "মীনা", "raju and mithu", "tintin", "naruto", "goku", "spider-man", "spiderman", "batman", "superman", "mr bean", "harry potter", "doraemon", "ডোরেমন", "nobita", "shin chan", "শিনচ্যান", "motu patlu", "chhota bheem", "mario", "pikachu", "elsa", "aladdin", "mickey mouse", "sherlock holmes", "tenida", "টেনিদা", "ghanada", "ঘনাদা", "himu", "হিমু", "misir ali", "মিসির আলি", "professor shonku", "প্রফেসর শঙ্কু", "bontu", "batul the great", "বাটুল"];
const found = (low: string, list: readonly string[]) => [...new Set(list.filter((w) => w.length > 2 && low.includes(w.toLowerCase())))];
export const gatesOf = (text: string): Gates => {
  const low = text.toLowerCase();
  return { living: found(low, LIVING_PEOPLE), historical: found(low, HISTORICAL_PEOPLE), community: found(low, COMMUNITIES), worldCulture: found(low, WORLD_CULTURES), canon: found(low, CANON) };
};

export type Reading = { tokens: string[]; gender?: Gender; age?: AgeBand; wants: Wants; gates: Gates; cleaned: string };

export function readText(raw: unknown): Reading {
  const text = (typeof raw === "string" ? raw : raw == null ? "" : String(raw)).slice(0, 800);
  const gates = gatesOf(text);
  // a named real person or canon character is drawn as an original, generic person: their name never steers the look
  let cleaned = text;
  for (const w of [...gates.living, ...gates.historical, ...gates.canon]) cleaned = cleaned.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), " ");
  const tokens = tokensOf(cleaned);
  const wants: Wants = { religious: [] };
  for (const [en, bn, apply] of RULES) if (en.test(cleaned) || anyBn(tokens, bn)) apply(wants);
  if (wants.tall === undefined && TALL_BN(tokens, cleaned)) wants.tall = 1;
  // "short hair" is hair, not height
  if (wants.tall === -1 && /\bshort hair/i.test(cleaned)) delete wants.tall;
  for (const [en, bn, hex] of COLOUR_WORDS) { if (en.test(cleaned) || anyBn(tokens, bn)) { wants.colour = hex; break; } }
  return { tokens, gender: readGender(cleaned, tokens), age: readAge(cleaned, tokens), wants, gates, cleaned };
}

/** how strongly an archetype is named in the text (0: not at all) */
export function archetypeScore(a: Archetype, r: Pick<Reading, "tokens" | "cleaned">): number {
  const en = a.en.test(r.cleaned) ? 1 : 0;
  const bn = a.bn.filter((w) => hasBn(r.tokens, w)).length;
  if (!en && !bn) return 0;
  return 10 + (a.rank ?? 1) * 4 + (en + bn) * 2;
}

/** The archetype the text names best that fits a known gender and age; else the ordinary person of that age. */
export function matchArchetype(r: Reading, gender?: Gender, age?: AgeBand): Archetype {
  const scored = ARCHETYPES.map((a, i) => ({ a, i, s: archetypeScore(a, r) })).filter((x) => x.s > 0);
  const fitsG = (a: Archetype) => !gender || !a.gender || a.gender === gender;
  // an age only rules an archetype out when the band is far apart (an "old teacher" is still a teacher)
  const fitsA = (a: Archetype) => !age || a.ages.includes(age) || (age === "middle" && a.ages.includes("adult")) || (age === "adult" && (a.ages.includes("middle") || a.ages.includes("young")));
  const best = scored.filter((x) => fitsG(x.a) && fitsA(x.a)).sort((x, y) => y.s - x.s || x.i - y.i)[0] ?? scored.filter((x) => fitsG(x.a)).sort((x, y) => y.s - x.s || x.i - y.i)[0];
  if (best) return best.a;
  const by = (id: string) => ARCHETYPES.find((a) => a.id === id)!;
  if (age === "child") return by("child");
  if (age === "teen") return by("teen");
  if (age === "old") return gender === "female" ? by("grandmother") : by("grandfather");
  return gender === "female" ? by("everywoman") : by("everyman");
}
