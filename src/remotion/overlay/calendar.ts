/**
 * Calendar-track dressings (MASTER §3.2): optional festive or commemorative borders laid over a reel for the
 * season's occasions. They are dressing, never content: a dressing is drawn ONLY when the script asks for it, by
 * name (`calendarFor` matches the occasion's own words, never a guess from the month), and the respect rules gate it:
 *
 *  - Ekushey and Victory Day are commemorations (rule 11): solemn palettes, no comic register, no confetti, no
 *    sticker look; the Shaheed Minar is a plain, respectful silhouette, never comic or stood on.
 *  - Durga Puja shows no murti at all (rule 1–3 keeps deities display-only; a border has no place for one): dhak,
 *    kash flowers and a lamp only.
 *  - Eid shows a crescent and lanterns; nothing sacred is drawn (no mosque interior, no text from scripture).
 *  - National flags (rule 44) are drawn only to the verified spec, only in factual formats (`factual: true`);
 *    otherwise Victory Day uses plain red-and-green bunting, which is not a flag.
 *  - No song lyrics (rule 21): greetings are the plain words people say ("শুভ নববর্ষ"), not lines of a song.
 */
export const CALENDAR_IDS = ["boishakh", "eid", "durga_puja", "ekushe", "victory_day", "monsoon", "winter_pitha"] as const;
export type CalendarId = (typeof CALENDAR_IDS)[number];

export type CalendarDef = {
  bn: string; en: string;
  /** the greeting shown with greeting: true */
  greet: { bn: string; en: string };
  /** solemn dressings refuse the comic register and confetti-like motion */
  tone: "festive" | "solemn" | "seasonal";
  palette: { a: string; b: string; c: string; ink: string };
  motifs: string[];
  /** words that name the occasion in a script (Bangla and English); the dressing appears only when one is present */
  words: RegExp;
  /** when it falls (approximate; lunar dates move ~11 days earlier a year) */
  when: string;
};

export const CALENDAR: Record<CalendarId, CalendarDef> = {
  boishakh: {
    bn: "পহেলা বৈশাখ", en: "Pohela Boishakh", greet: { bn: "শুভ নববর্ষ", en: "Shubho Noboborsho" }, tone: "festive",
    palette: { a: "#d7261e", b: "#ffffff", c: "#f4b400", ink: "#5a1410" }, motifs: ["alpana", "fish", "owl_mask", "dhol"],
    words: /pohela\s*boishakh|pohela\s*baishakh|bengali new year|noboborsho|nababarsha|পহেলা বৈশাখ|পয়লা বৈশাখ|নববর্ষ|বৈশাখ/i, when: "14 April",
  },
  eid: {
    bn: "ঈদ", en: "Eid", greet: { bn: "ঈদ মোবারক", en: "Eid Mubarak" }, tone: "festive",
    palette: { a: "#0f5a4a", b: "#f2c14e", c: "#fff7e0", ink: "#0b3a30" }, motifs: ["crescent", "lantern", "stars"],
    words: /\beid\b|eid[\s-]?ul|ঈদ|ইদ/i, when: "lunar (≈ Mar and May 2027)",
  },
  durga_puja: {
    bn: "দুর্গাপূজা", en: "Durga Puja", greet: { bn: "শুভ শারদীয়া", en: "Shubho Sharodiya" }, tone: "festive",
    palette: { a: "#c0392b", b: "#f6d365", c: "#fffaf0", ink: "#5b1a12" }, motifs: ["kash", "dhak", "prodip"],
    words: /durga\s*puja|pujo|sharod|দুর্গাপূজা|দুর্গা পূজা|পূজা|শারদীয়|পুজো/i, when: "Sep–Oct (lunar)",
  },
  ekushe: {
    bn: "অমর একুশে", en: "Ekushey February", greet: { bn: "অমর একুশে", en: "International Mother Language Day" }, tone: "solemn",
    palette: { a: "#1a1a1a", b: "#f5f2ea", c: "#b3261e", ink: "#111111" }, motifs: ["minar", "krishnachura", "letters"],
    words: /ekushe|ekushey|21(st)?\s*feb|mother language day|language movement|একুশে|২১শে ফেব্রুয়ারি|ভাষা আন্দোলন|মাতৃভাষা দিবস/i, when: "21 February",
  },
  victory_day: {
    bn: "বিজয় দিবস", en: "Victory Day", greet: { bn: "মহান বিজয় দিবস", en: "Victory Day" }, tone: "solemn",
    palette: { a: "#006a4e", b: "#f42a41", c: "#fbf7ef", ink: "#0b2f24" }, motifs: ["bunting", "flag_spec", "sun"],
    words: /victory day|bijoy dibosh|16(th)?\s*dec|বিজয় দিবস|১৬ই ডিসেম্বর|১৬ ডিসেম্বর/i, when: "16 December",
  },
  monsoon: {
    bn: "বর্ষা", en: "Monsoon", greet: { bn: "বর্ষা এলো", en: "Monsoon" }, tone: "seasonal",
    palette: { a: "#2f5d7c", b: "#bfe3f2", c: "#f2c14e", ink: "#173246" }, motifs: ["rain", "kadam", "umbrella", "paper_boat"],
    words: /monsoon|borsha|barsha|rainy season|বর্ষা|বর্ষাকাল|কদম/i, when: "Jun–Sep",
  },
  winter_pitha: {
    bn: "পিঠা উৎসব", en: "Winter pitha", greet: { bn: "শীতের পিঠা", en: "Winter pitha" }, tone: "seasonal",
    palette: { a: "#8a4b2a", b: "#f6e2c4", c: "#e9a23b", ink: "#4a2614" }, motifs: ["pitha", "steam", "shawl", "date_palm"],
    words: /pitha|pithe|winter festival|পিঠা|পিঠে|শীতের/i, when: "Nov–Feb",
  },
};

const ALIAS: Record<string, CalendarId> = {
  pohela_boishakh: "boishakh", baishakh: "boishakh", boishakhi: "boishakh", new_year_bn: "boishakh", eid_fitr: "eid", eid_adha: "eid", eid_ul_fitr: "eid", eid_ul_adha: "eid",
  puja: "durga_puja", durga: "durga_puja", sharodiya: "durga_puja", ekushey: "ekushe", ekushey_february: "ekushe", language_day: "ekushe", "21_feb": "ekushe",
  victory: "victory_day", bijoy: "victory_day", "16_dec": "victory_day", rain: "monsoon", borsha: "monsoon", barsha: "monsoon", pitha: "winter_pitha", winter: "winter_pitha",
};
export function calendarId(v: unknown): CalendarId | undefined {
  if (typeof v !== "string") return undefined;
  const k = v.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return (CALENDAR_IDS as readonly string[]).includes(k) ? (k as CalendarId) : ALIAS[k];
}

/** the occasions a script names in so many words (never inferred from a date or a mood) */
export function calendarFor(text: unknown): CalendarId[] {
  if (typeof text !== "string" || !text.trim()) return [];
  return CALENDAR_IDS.filter((id) => CALENDAR[id].words.test(text));
}

/**
 * May this dressing be laid over this shot? Solemn commemorations refuse the comic register (rule 11) and any shot
 * at slapstick or above; nothing is refused at grave or warm. Returns a reason when refused.
 */
export function dressingRefused(id: CalendarId, tone: { register?: string; intensity?: number } = {}): string | undefined {
  const d = CALENDAR[id];
  if (!d) return "unknown dressing";
  if (d.tone === "solemn" && tone.register === "comic") return `${d.en} is a commemoration: never dressed over a comic shot`;
  if (d.tone === "solemn" && (tone.intensity ?? 0) >= 2) return `${d.en} is a commemoration: not over a shot at intensity ${tone.intensity}`;
  return undefined;
}
