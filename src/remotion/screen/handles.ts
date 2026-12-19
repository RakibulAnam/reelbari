import { BRANDS, LIVING_PEOPLE, PROFANITY, SLURS } from "../../lib/safety/lists";
import { has, matcher } from "../../lib/safety/match";
import { rand } from "../stage/seed";
import { toBanglaDigits } from "../text/graphemes";

/**
 * The HANDLE GENERATOR (MASTER §2.11, §6 item 30; rule 12): names, @handles, channel names, phone numbers, email
 * addresses and web addresses that are CLEARLY made up, for chat apps, comment sections, feeds, call screens and news
 * channels. A reel must never show a real account, a real channel or a real number someone could call.
 *
 * How "clearly fictional" is made sure:
 *  - handles are built from made-up syllables (the same stock the signage filter uses for stand-ins) plus an everyday
 *    word and a two-digit tail ("@rumo_cha_lover_07"): no real person's handle is built like that on purpose, and the
 *    result is checked against a DENYLIST (real brands, apps, telcos, banks, channels, living people, slurs, swear
 *    words, and words that impersonate an authority: official, verified, police, bank, support ...);
 *  - phone numbers use the 0100 prefix, which no Bangladeshi operator has (operators use 013–019), and the 555-01xx
 *    block that films use worldwide, so the number is fictional on both readings: "0100-555-0123";
 *  - email and web addresses end in the reserved test domains (.test, .example), which can never be registered;
 *  - channel names are a made-up syllable name plus a word and a number no real channel uses together.
 * Every function is deterministic in its seed and never throws.
 */

// made-up syllables (no meaning in Bangla or English), and everyday words people put in handles
const SYL_A = ["ru", "mo", "ka", "li", "zo", "pa", "tri", "ne", "vo", "sa", "be", "do", "ki", "lu", "fa", "ji", "nu", "te"];
const SYL_B = ["mo", "lin", "ra", "vex", "tu", "no", "ka", "si", "dor", "pi", "la", "zen", "bu", "ri"];
const HANDLE_WORDS = ["cha", "mishti", "bristi", "golpo", "nodi", "akash", "rannaghor", "cycle", "phuchka", "gaan", "boi", "khela", "shapla", "jhal", "tiffin", "rickshaw", "sapno", "chander", "bhaat", "doodle"];
const HANDLE_TAILS = ["lover", "diary", "wala", "kotha", "vibes", "corner", "official_not", "fan", "zone", "life", "ghor", "bari"];

// first names that are common everyday names (a name alone is nobody in particular); surnames are made up
const FIRST_BN_F = ["রিনা", "সুমি", "তানিয়া", "মিতু", "শাপলা", "নাজমা", "পপি", "লাবণী", "রুমা", "জুঁই"];
const FIRST_BN_M = ["রাজু", "বাবু", "সজল", "তুহিন", "মামুন", "রবিন", "শুভ", "কামাল", "জসিম", "নয়ন"];
const FIRST_EN_F = ["Rina", "Sumi", "Tania", "Mitu", "Shapla", "Najma", "Popy", "Laboni", "Ruma", "Jui"];
const FIRST_EN_M = ["Raju", "Babu", "Sajal", "Tuhin", "Mamun", "Robin", "Shuvo", "Kamal", "Jashim", "Noyon"];
const KIN_BN = ["আম্মু", "আব্বু", "আপু", "ভাইয়া", "খালা", "মামা", "দাদু", "নানু", "বস", "স্যার"];
const KIN_EN = ["Ammu", "Abbu", "Apu", "Bhaiya", "Khala", "Mama", "Dadu", "Nanu", "Boss", "Sir"];
const SURNAME_STEMS_BN = ["রুমো", "কালিন", "জোরা", "পাতু", "নেসি", "বোদোর", "সাপি", "লুলা"];
const SURNAME_STEMS_EN = ["Rumo", "Kalin", "Zora", "Patu", "Nesi", "Bodor", "Sapi", "Lula"];
const CHANNEL_WORDS_EN = ["News", "Khobor", "Live", "Desk", "Times"];
const CHANNEL_WORDS_BN = ["নিউজ", "খবর", "লাইভ", "ডেস্ক", "টাইমস"];

const pick = <T,>(list: readonly T[], seed: number, salt: string): T => list[Math.floor(rand(seed, salt) * list.length) % list.length];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ───────────── the denylist ─────────────
/** words that make a handle look like an authority, a real service or a scam bait */
const AUTHORITY = [
  "official", "verified", "admin", "support", "helpdesk", "customercare", "customer_care", "police", "rab", "army", "govt", "gov", "government",
  "ministry", "bank", "bkash", "nagad", "rocket", "upay", "pay", "wallet", "court", "election", "ec", "dmp", "unicef", "who", "un", "president",
  "pm", "minister", "news24", "bbc", "cnn", "aljazeera", "reuters", "breaking", "real", "theReal", "original", "fanpage",
  "অফিসিয়াল", "ভেরিফায়েড", "পুলিশ", "সরকার", "মন্ত্রণালয়", "ব্যাংক",
];
const brandM = matcher(BRANDS.flatMap((b) => b.terms));
const peopleM = matcher(LIVING_PEOPLE);
const rudeM = matcher([...SLURS, ...PROFANITY]);
const authorityRe = new RegExp(`(?:^|[^a-z])(?:${AUTHORITY.filter((w) => /^[a-z_]+$/i.test(w)).map((w) => w.toLowerCase()).join("|")})(?:$|[^a-z])`, "i");
const authorityBn = AUTHORITY.filter((w) => /[ঀ-৿]/.test(w));

export type HandleCheck = { ok: boolean; why?: string };

/**
 * Is this name, handle or channel name safe to show as a FICTIONAL account? False when it contains a real brand,
 * app, telco, bank or channel, a living person, a slur or swear word, or a word that impersonates an authority.
 * The `official_not` tail is our own joke tail and is allowed.
 */
export function checkHandle(raw: unknown): HandleCheck {
  const s = typeof raw === "string" ? raw.normalize("NFC").trim() : "";
  if (!s) return { ok: false, why: "empty" };
  // the handle's words as a phrase ("rumo_cha_07" reads "rumo cha 07")
  const spaced = s.replace(/^@/, "").replace(/official_not/gi, "").replace(/[_.\-]+/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2");
  const squash = spaced.replace(/\s+/g, "");
  if (has(brandM, spaced) || has(brandM, squash)) return { ok: false, why: "real brand or channel" };
  if (has(peopleM, spaced) || has(peopleM, squash)) return { ok: false, why: "real person" };
  if (has(rudeM, spaced)) return { ok: false, why: "rude word" };
  if (authorityRe.test(` ${spaced.toLowerCase()} `)) return { ok: false, why: "impersonates an authority" };
  if (authorityBn.some((w) => spaced.includes(w))) return { ok: false, why: "impersonates an authority" };
  return { ok: true };
}

/** a made-up syllable stem ("rumo", "kalin") */
function stem(seed: number, salt: string): string {
  return pick(SYL_A, seed, `${salt}.a`) + pick(SYL_B, seed, `${salt}.b`);
}

/**
 * A fictional @handle: a made-up stem, an everyday word, sometimes a tail, and a two-digit number:
 * "@rumo_cha_07", "@kalin.bristi.diary_42". Checked against the denylist (re-rolled until clean; a fixed safe
 * handle at worst).
 */
export function fictionalHandle(seed: number, salt = "h"): string {
  for (let k = 0; k < 12; k++) {
    const s = `${salt}.${k}`;
    const sep = rand(seed, `${s}.sep`) < 0.7 ? "_" : ".";
    const parts = [stem(seed, s), pick(HANDLE_WORDS, seed, `${s}.w`)];
    if (rand(seed, `${s}.tail`) < 0.4) parts.push(pick(HANDLE_TAILS, seed, `${s}.t`));
    const nn = String(Math.floor(rand(seed, `${s}.n`) * 90) + 10);
    const h = `@${parts.join(sep)}_${nn}`;
    if (checkHandle(h).ok) return h;
  }
  return "@rumo_cha_07";
}

export type NameKind = "person" | "kin";

/**
 * A display name: an everyday first name with a made-up surname ("Rina Kalin", "রাজু জোরা"), or a kinship name
 * ("Ammu", "আপু") for family chats. A first name alone is nobody in particular; the made-up surname keeps the full
 * name from being a real person's.
 */
export function fictionalName(seed: number, lang: "bn" | "en", opts: { gender?: "f" | "m"; kind?: NameKind; salt?: string } = {}): string {
  const salt = opts.salt ?? "n";
  if (opts.kind === "kin") return pick(lang === "bn" ? KIN_BN : KIN_EN, seed, `${salt}.kin`);
  const female = opts.gender ? opts.gender === "f" : rand(seed, `${salt}.g`) < 0.5;
  for (let k = 0; k < 8; k++) {
    const first = pick(lang === "bn" ? (female ? FIRST_BN_F : FIRST_BN_M) : female ? FIRST_EN_F : FIRST_EN_M, seed, `${salt}.f${k}`);
    const last = pick(lang === "bn" ? SURNAME_STEMS_BN : SURNAME_STEMS_EN, seed, `${salt}.l${k}`);
    const name = `${first} ${last}`;
    if (checkHandle(name).ok) return name;
  }
  return lang === "bn" ? "রিনা রুমো" : "Rina Rumo";
}

/**
 * A fictional TV or YouTube-style channel: "Rumo 36 News", "কালিন ৭২ খবর". The two-digit number is never 24 or 71
 * (real Bangladeshi channels use those), and the result passes the denylist.
 */
export function channelName(seed: number, lang: "bn" | "en", salt = "ch"): string {
  for (let k = 0; k < 12; k++) {
    const s = `${salt}.${k}`;
    let n = Math.floor(rand(seed, `${s}.n`) * 80) + 12;
    if (n === 24 || n === 71 || n === 52) n += 3;
    const name = cap(stem(seed, s));
    const shown = lang === "bn"
      ? `${pick(SURNAME_STEMS_BN, seed, `${s}.bn`)} ${toBanglaDigits(String(n))} ${pick(CHANNEL_WORDS_BN, seed, `${s}.w`)}`
      : `${name} ${n} ${pick(CHANNEL_WORDS_EN, seed, `${s}.w`)}`;
    if (checkHandle(shown).ok) return shown;
  }
  return lang === "bn" ? "রুমো ৩৬ খবর" : "Rumo 36 News";
}

/** an app or shop name: one made-up word ("Kalin", "Zorapi") */
export function fictionalBrand(seed: number, salt = "brand"): string {
  for (let k = 0; k < 8; k++) {
    const b = cap(stem(seed, `${salt}.${k}`));
    if (checkHandle(b).ok) return b;
  }
  return "Rumo";
}

/**
 * A fictional phone number: the unassigned 0100 prefix and the 555-01xx film block ("0100-555-0137"), in Bangla
 * digits for a Bangla reel. Nobody can be called by it.
 */
export function fictionalPhone(seed: number, lang: "bn" | "en", salt = "ph"): string {
  const nn = String(Math.floor(rand(seed, salt) * 100)).padStart(2, "0");
  const n = `0100-555-01${nn}`;
  return lang === "bn" ? toBanglaDigits(n) : n;
}

/** true for a number this generator could have made (both digit sets); anything else shown on screen is suspect */
export function isFictionalPhone(raw: unknown): boolean {
  if (typeof raw !== "string") return false;
  const latin = raw.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/[\s\-()+]/g, "");
  return /^(?:880)?0?100555 ?01\d{2}$/.test(latin) || /^555 ?01\d{2}$/.test(latin);
}

/** a fictional email address on the reserved .test domain ("rumo.cha07@mail.test") */
export function fictionalEmail(seed: number, salt = "em"): string {
  const h = fictionalHandle(seed, salt).replace(/^@/, "").replace(/_/g, ".");
  return `${h}@${pick(["mail", "inbox", "post"], seed, `${salt}.d`)}.test`;
}

/** a fictional web address on the reserved .example domain ("rannaghor-kalin.example/…") */
export function fictionalSite(seed: number, topic = "", salt = "site"): string {
  const word = topic.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 18) || pick(HANDLE_WORDS, seed, `${salt}.w`);
  return `${word}-${stem(seed, salt)}.example`;
}

/** any shown string with real phone numbers swapped for fictional ones (a model may write a real-looking number) */
export function scrubNumbers(text: string, seed: number, lang: "bn" | "en"): string {
  let k = 0;
  return text.replace(/(?:\+?৮৮০|\+?880)?[\s-]?[০0][১1][\d০-৯][\d০-৯\s-]{7,10}/g, (m) => (isFictionalPhone(m) ? m : fictionalPhone(seed, lang, `scrub.${k++}`)));
}
