import { RECIPES, type Recipe } from "./recipes";
import { TIMES, type Condition, type PlaceMods, type Season, type TimeName } from "./types";
import { OPEN_BARE, bareRecipe, type Bare } from "./bare";

/**
 * Words → a composed place and its modifiers ("a rainy night in the village during Eid"). Light: the player loads it for reels
 * that carry words instead of a recipe. What the studio alone needs (the moon, the sea floor, named things) is in words.ts.
 */
const isAscii = (s: string) => /^[\x00-\x7f]+$/.test(s);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const has = (text: string, w: string) => (isAscii(w) ? new RegExp(`(^|[^a-z0-9])${esc(w)}([^a-z0-9]|$)`, "i").test(text) : text.includes(w));

/** words.ts puts its reader of special places and of figures of speech here when the studio loads it; the player gets ids and settled modifiers and needs neither */
export const special: { read?: (text: string) => Bare | undefined; literal: (text: string) => string } = { literal: (t) => t.normalize("NFC") };
/** The recipe a few words describe, with a score (0: nothing matched, and the place is a bare one). Longer, more specific words win. */
export function matchRecipe(text: unknown): { recipe: Recipe; score: number } {
  const t = typeof text === "string" ? text.toLowerCase() : "";
  let best: Recipe = bareRecipe(special.read?.(t) ?? OPEN_BARE), score = 0;
  if (!t.trim()) return { recipe: best, score: 0 };
  for (const r of RECIPES) {
    if (r.group === "filter") continue;
    let s = 0;
    for (const w of r.words) if (has(t, w.toLowerCase())) s += w.length + (w.includes(" ") ? 4 : 0);
    if (r.id.replace(/_/g, " ") && has(t, r.id.replace(/_/g, " "))) s += 6;
    if (s > score) { score = s; best = r; }
  }
  return { recipe: best, score };
}

const TIME_WORDS: [RegExp, TimeName][] = [
  [/\b(pre-?dawn|fajr)\b|ফজর|শেষরাত/i, "predawn"], [/\b(dawn|sunrise|daybreak)\b|ভোর|সূর্যোদয়|প্রভাত/i, "dawn"], [/\bmorning\b|সকাল/i, "morning"],
  [/\b(noon|midday)\b|দুপুর/i, "noon"], [/\bafternoon\b|বিকেল|বিকাল/i, "afternoon"], [/\bgolden hour\b|পড়ন্ত বিকেল/i, "golden"],
  [/\b(sunset|dusk|twilight|maghrib|godhuli)\b|সন্ধ্যা|সন্ধে|গোধূলি|সূর্যাস্ত|মাগরিব/i, "dusk"], [/\bevening\b/i, "evening"],
  [/\b(midnight|dead of night)\b|মাঝরাত|গভীর রাত|মধ্যরাত/i, "deep_night"], [/\b(night|tonight|nighttime)\b|রাত|রাতে|রাতের/i, "night"],
];
const WEATHER_WORDS: [RegExp, PlaceMods["weather"]][] = [
  [/kalboishakhi|nor'?wester|কালবৈশাখী/i, "nor_wester"], [/\b(storm|cyclone|thunder|lightning)\b|ঝড়|ঘূর্ণিঝড়|বজ্র/i, "storm"], [/\bdrizzle\b|গুঁড়ি গুঁড়ি|ঝিরঝির/i, "drizzle"],
  [/\b(rain|raining|rainy|downpour)\b|বৃষ্টি|বর্ষণ/i, "rain"], [/\b(fog|foggy|mist|misty)\b|কুয়াশা/i, "fog"], [/\b(snowing|snowfall|snows|blizzard|snow (?:is )?fall\w*|falling snow|snowstorm|snowy (?:day|night|morning|evening|weather))\b|(?:বরফ|তুষার) (?:পড়|পড়|ঝর)|তুষার(?:পাত|ঝড়|ঝড়)/i, "snow"],
  [/\b(heat ?wave|scorching|hot)\b|তাপদাহ|প্রচণ্ড গরম/i, "heat"], [/\b(dust|dusty)\b|ধুলো|ধুলা/i, "dust"], [/\bovercast\b|মেঘলা/i, "overcast"], [/\bcloud(y|s)?\b|মেঘ/i, "cloudy"],
];
const SEASON_WORDS: [RegExp, Season][] = [
  [/\b(monsoon|rainy season)\b|বর্ষা|বর্ষাকাল|আষাঢ়|শ্রাবণ/i, "borsha"], [/\b(winter|wintry|cold season)\b|শীত|শীতকাল|পৌষ|মাঘ|পিঠা/i, "sheet"],
  [/\b(spring)\b|বসন্ত|ফাল্গুন|চৈত্র/i, "boshonto"], [/\b(harvest|nabanna)\b|হেমন্ত|নবান্ন|কার্তিক|অগ্রহায়ণ/i, "hemonto"],
  [/\b(autumn|durga puja)\b|শরৎ|শরত|কাশফুল|ভাদ্র|আশ্বিন/i, "sharat"], [/\b(summer)\b|গ্রীষ্ম|বৈশাখ|জ্যৈষ্ঠ|আমের/i, "grishmo"],
];
const CONDITION_WORDS: [RegExp, Condition][] = [
  [/\b(gaye holud|holud|haldi)\b|গায়ে হলুদ|হলুদ সন্ধ্যা/i, "wedding_holud"], [/\b(wedding|marriage|biye)\b|বিয়ে|বিবাহ|বৌভাত/i, "wedding"], [/\b(eid)\b|ঈদ/i, "eid"],
  [/\b(puja)\b|পূজা|পুজো/i, "puja"], [/\b(festival|mela|fair|pohela|boishakh|celebration)\b|উৎসব|মেলা|পহেলা|নববর্ষ/i, "festive"], [/\b(flood|flooded)\b|বন্যা|জলাবদ্ধ/i, "flooded"],
  [/\b(ruin|ruined|ruins|crumbling)\b|ধ্বংসস্তূপ|ভগ্ন/i, "ruined"], [/\b(abandoned|deserted|haunted)\b|পরিত্যক্ত|পোড়ো|ভূতের/i, "abandoned"], [/\b(burnt|burned|fire)\b|আগুন|পোড়া/i, "burnt"],
  [/\b(election|vote|rally)\b|নির্বাচন|ভোট|মিছিল/i, "election"], [/\b(messy|untidy)\b|অগোছালো/i, "messy"], [/\b(old|worn|shabby)\b|পুরনো|জীর্ণ/i, "worn"],
];
const ERA_WORDS: [RegExp, string][] = [
  [/\b(1971|liberation war|muktijuddho|freedom fighter)\b|একাত্তর|মুক্তিযুদ্ধ|৭১/i, "war71"], [/\b(british|colonial|raj|zamindar era)\b|ব্রিটিশ|ইংরেজ আমল/i, "colonial"],
  [/\b(mughal|nawab|sultan)\b|মুঘল|নবাব|সুলতান/i, "sultanate_mughal"], [/\b(pakistan era|1950s|1960s)\b|পাকিস্তান আমল/i, "pak"],
  [/\b(80s|90s|1980s|1990s|nineties|eighties)\b|নব্বই|আশির দশক/i, "nostalgia"], [/\b(2000s|y2k)\b/i, "y2k"], [/\b(future|futuristic|sci-?fi|2080)\b|ভবিষ্যৎ|ভবিষ্যতের/i, "future"],
  [/\b(folk ?tale|fairy ?tale|once upon)\b|রূপকথা|লোককথা|ঠাকুরমার/i, "folk_timeless"], [/\b(ancient)\b|প্রাচীন/i, "ancient"],
];
/** Modifiers a sentence implies ("a rainy night in the village during Eid"): only what it says, nothing guessed. */
export function modsFromText(text: unknown): Partial<PlaceMods> & { time?: TimeName } {
  // what is only compared, wished for or denied is no weather and no season; বরফ is falling snow only when it falls (ice under the feet is a ground)
  const t = typeof text === "string" ? special.literal(text) : "";
  if (!t.trim()) return {};
  const out: Partial<PlaceMods> & { time?: TimeName } = {};
  const first = <T,>(list: [RegExp, T][]) => list.find(([re]) => re.test(t))?.[1];
  const time = first(TIME_WORDS); if (time) { out.time = time; out.hour = TIMES[time]; }
  const w = first(WEATHER_WORDS); if (w) out.weather = w;
  const s = first(SEASON_WORDS); if (s) out.season = s;
  const c = first(CONDITION_WORDS); if (c) out.condition = c;
  const e = first(ERA_WORDS); if (e) out.era = e;
  const y = /\b(1[6-9]\d\d|20\d\d)\b/.exec(t); if (y) out.year = Number(y[1]);
  if (/\b(poor|slum)\b|গরিব|দরিদ্র|বস্তি/i.test(t)) out.wealth = "poor"; else if (/\b(rich|wealthy|mansion|luxury)\b|ধনী|বড়লোক|বিলাসী/i.test(t)) out.wealth = "rich";
  if (/\b(packed|rush|stampede)\b|ঠাসা|উপচে পড়া/i.test(t)) out.crowd = "packed"; else if (/\b(crowd|crowded|busy)\b|ভিড়|জনাকীর্ণ/i.test(t)) out.crowd = "busy"; else if (/\b(empty|deserted|lonely)\b|নির্জন|ফাঁকা/i.test(t)) out.crowd = "empty";
  return out;
}

