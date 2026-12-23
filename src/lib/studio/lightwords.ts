import { SHADE_DOES } from "../../remotion/stage/shades";
import type { GlassKey, ShadeDoes, ShadeKey } from "../../remotion/stage/types";

/**
 * What a script says shadows, glasses and lamps do, read from its data (an item's `effect`) or, when it has none, from
 * its words, Bangla and English. Only what is out of the ordinary is found: a shadow that is merely mentioned, or two
 * people groping in the dark "as shadows", is nothing for the stage to do.
 */

/** the short form the writer is taught; also what `effect` may hold */
export const EFFECT_RULES = `effect (optional, on a visual or an action): ONLY when a shadow, a reflection or the light itself is part of the story. One of:
    "shadow <cast id> none" (throws no shadow) | "shadow <cast id> double" (two shadows from one body) | "shadow <cast id> <what it does while its owner does not>": ${SHADE_DOES.filter((d) => d !== "follow").join(", ")} | "shadow <cast id> normal" | "shadow nobody" (a shadow with no owner)
    "mirror true" | "mirror nobody" | "mirror <another cast id>" | "mirror older" | "mirror younger" | "mirror back" (its back is to us); the same with "screen" (a dark TV or monitor) or "water"
    "lights out" (the power goes, a switch) | "lights on" | "candle lit" | "candle out" | "torch"`;

type Name = (text: string) => string | undefined;
export type LightWord = "out" | "on" | "candle" | "candle-out" | "torch";
export type Effects = { shades: Omit<ShadeKey, "t">[]; glass: Omit<GlassKey, "t">[]; lights: LightWord[] };
const none = (): Effects => ({ shades: [], glass: [], lights: [] });

/** One written effect ("shadow rina wave", "mirror nobody", "lights out"). `ids`: the cast; `where`: the thing a glass word stands for. */
export function readEffect(raw: string, ids: ReadonlySet<string>, where: (glass: "mirror" | "screen" | "water") => string | undefined): Effects {
  const out = none(), w = raw.trim().toLowerCase().replace(/[:,;|]+/g, " ").split(/\s+/).filter(Boolean), [kind, a = "", b = ""] = w;
  if (/^shadows?$/.test(kind ?? "")) {
    if (/^(?:nobody|noone|unowned)$/.test(a)) { const does = SHADE_DOES.find((d) => d === b); out.shades.push({ n: 1, ...(does ? { does } : {}) }); return out; }
    if (!ids.has(a)) return out; const does = SHADE_DOES.find((d) => d === b);
    if (/^(?:none|no|missing|gone)$/.test(b)) out.shades.push({ who: a, n: 0 }); else if (/^(?:double|two|2)$/.test(b)) { const d2 = SHADE_DOES.find((d) => d === w[3]); out.shades.push({ who: a, n: 2, ...(d2 ? { does: d2 } : {}) }); } else if (/^(?:normal|one|1|back)$/.test(b)) out.shades.push({ who: a, n: 1, does: "follow" }); else if (does) out.shades.push({ who: a, does });
  } else if (/^(?:mirror|screen|water)$/.test(kind ?? "")) {
    const at = where(kind as "mirror"), shows = /^(?:nobody|none|empty)$/.test(a) ? "nobody" : /^(?:back|turned)$/.test(a) ? "back" : ids.has(a) ? a : /^(?:true|self|older|younger|normal)$/.test(a) ? "true" : undefined, age = [a, b].find((x) => x === "older" || x === "younger") as "older" | "younger" | undefined;
    if (at && shows) out.glass.push({ in: at, shows, ...(age ? { age } : {}) });
  } else if (/^lights?$/.test(kind ?? "")) out.lights.push(/^(?:on|back)$/.test(a) ? "on" : "out"); else if (kind === "candle" || kind === "lamp") out.lights.push(/^out$/.test(a) ? "candle-out" : "candle"); else if (kind === "torch") out.lights.push("torch");
  return out;
}

const SHADOW = /ছায়া|ছায়া|\bshadows?\b/i, GLASSY = /আয়না|আয়না|আরশি|\bmirror/i, SCREEN = /(?:টিভি|টেলিভিশন|মনিটর)\S*|পর্দা(?:য়|য়|টা|র|তে)|\b(?:tv|television|monitor|laptop)\b|\b(?:dark|black|blank|tv) screen/i, WATER = /(?:পানি|জল|পুকুর|দিঘি|নদী)(?:তে|র|ে|র ওপর)?(?=\s|$|[।,])|\b(?:puddle|pond|water|lake)\b/i;
const SEEN_IN = /ছায়া|ছায়া|প্রতিবিম্ব|প্রতিচ্ছবি|দেখা যা|দেখা যায়|ভাস|\breflect\w*|\bshows?\b|\bseen\b|\bappears?\b|\bsees?\b/i;
const DOES: [RegExp, ShadeDoes][] = [
  [/হাতছানি|ডাকছে|ডাকে|\bbeckon/i, "beckon"], [/হাত\S*\s(?:\S+\s){0,3}(?:নাড়|নাড়|দোলা)|\bwav(?:es?|ing)\b/i, "wave"], [/হাত\S*\s(?:\S+\s){0,2}বাড়া|হাত\S*\s(?:\S+\s){0,2}বাড়া|\breach/i, "reach"],
  [/আঙুল\S*\s(?:\S+\s){0,2}(?:তোল|তুল|দেখ)|\bpoint(?:s|ing)\b/i, "point"], [/নাচ|\bdanc(?:es?|ing)\b/i, "dance"], [/(?:নিজে নিজে|একা একা|আলাদা\S*)?\s*(?:হাঁট|হেঁটে|সরে যা|চলে যা)|\bwalks?\b|\bwalking\b|\bmoves? (?:off|away|on)\b|\bslips? away\b/i, "walk"],
  [/বড় হ|বড় হ|লম্বা হ|বাড়তে থাক|বাড়তে থাক|\bgrow(?:s|ing)?\b|\bstretch(?:es|ing)\b/i, "grow"], [/ঘুরে (?:যা|দাঁড়|তাক)|\bturns? (?:round|around|its head|to)\b/i, "turn"], [/স্থির|নড়ে না|নড়ে না|নড়ছে না|নড়ছে না|\bstays? (?:still|behind|put)\b|\b(?:does not|doesn't) move\b|\bfrozen\b/i, "still"],
];
const TWO = /(?:দুইটা|দুইটি|দুটো|দুটি|দুটা|দ্বিতীয়|দ্বিতীয়|আরেকটা|জোড়া|জোড়া)\s(?:\S+\s){0,3}(?:ছায়া|ছায়া)|(?:ছায়া|ছায়া)\S*\s(?:\S+\s)?(?:দুইটা|দুটো|দুটি|দুটা)|\b(?:two|second|double|extra)\s(?:\w+\s){0,2}shadows?\b/i;
const THREE = /(?:তিনটা|তিনটে|তিনটি)\s(?:\S+\s){0,2}(?:ছায়া|ছায়া)|(?:ছায়া|ছায়া)\S*\s(?:\S+\s)?(?:তিনটা|তিনটে|তিনটি)|\bthree\s(?:\w+\s)?shadows\b/i;
const GONE = /(?:ছায়া|ছায়া)\S*\s(?:\S+\s){0,2}(?:নেই|নাই|পড়ে না|পড়ে না|পড়ছে না|পড়ছে না|পড়েনি|পড়েনি|উধাও|হারিয়ে|হারিয়ে|মিলিয়ে|মিলিয়ে)|\b(?:no|without (?:a|his|her|its|any)|lost (?:his|her|its)|missing)\s(?:\w+\s)?shadow\b|\bshadow\s(?:\w+\s){0,2}(?:gone|missing|vanish\w*|disappear\w*)/i;
const OWNERLESS = /কারও না|কারো না|কারোর না|কারও নয়|কারো নয়|মালিক নেই|মালিক ছাড়া|মানুষ নেই|মানুষ ছাড়া|\bnobody'?s\b|\bbelongs? to (?:nobody|no ?one)\b|\bwith (?:nobody|no ?one|no owner)\b|\b(?:nobody|no ?one) (?:is )?(?:there|casting|standing)\b/i;
const ONE_AGAIN = /একটাই (?:ছায়া|ছায়া)|(?:ছায়া|ছায়া)\S*\s(?:আবার\s)?(?:একটাই|ঠিক|স্বাভাবিক)|\b(?:only )?one shadow\b|\bshadow is (?:back|normal)\b/i;
const NOBODY_IN = /কেউ নেই|কাউকে দেখা যা\S* না|(?:ছায়া|ছায়া|প্রতিবিম্ব|প্রতিচ্ছবি|মুখ)\S*\s(?:নেই|নাই|পড়ে না|পড়ে না|দেখা যা\S* না)|দেখা যা\S* না|ফাঁকা|\bno reflection\b|\b(?:nobody|no ?one)\b|\bis empty\b|\bnot (?:there|in it)\b/i;
const OLDER = /বুড়ো|বুড়ো|বুড়ি|বুড়ি|বৃদ্ধ|বয়স্ক|বয়স্ক|\bolder\b|\bold (?:man|woman|face|self)\b|\baged\b/i, YOUNGER = /ছোটবেলা|তরুণ|তরুণী|কিশোর|অল্প বয়স|\byounger\b|\bas a (?:child|boy|girl)\b|\byoung(?:er)? (?:man|woman|self)\b/i;
const TO_WALL = /উল্টো|উল্টা|দেয়ালের দিকে|দেয়ালের দিকে|(?:কাঠের )?পিঠ(?:ে|টা)?(?=\s)|\b(?:turned|faces|facing) (?:to|toward|towards|the)\b.*\bwall\b|\bback of the mirror\b|\bmirror is (?:backwards|turned)\b/i, TURNS = /ঘুরি|ঘোরা|ফিরি|সোজা কর|\bturns? (?:the |it )?.*\b(?:mirror|round|around|over)\b/i;

/** What the picture's words say. `name` finds somebody the words name; `at` the glass they mean; `owner` whose shadow it was before. */
export function effectsIn(text: string, o: { name: Name; ids: readonly string[]; at: (glass: "mirror" | "screen" | "water") => string | undefined; owner?: string; alone?: string }): Effects {
  const out = none();
  for (const s of text.split(/(?<=[।.!?;])\s+/)) {
    const glass = GLASSY.test(s) ? "mirror" : SCREEN.test(s) ? "screen" : WATER.test(s) && (/প্রতিবিম্ব|প্রতিচ্ছবি|reflect/i.test(s) || SHADOW.test(s) && !/\bon the ground\b|মাটিতে|রাস্তায়|রাস্তায়/i.test(s)) ? "water" : undefined;
    if (glass) {
      const at = o.at(glass); if (!at) continue;
      if (glass === "mirror" && TO_WALL.test(s) && !(TURNS.test(s) && !/দেয়ালের দিকে|দেয়ালের দিকে|to(?:wards?)? the wall/i.test(s))) { out.glass.push({ in: at, shows: "back" }); continue; }
      if (glass === "mirror" && TURNS.test(s)) { out.glass.push({ in: at, shows: "true" }); continue; }
      if (glass !== "mirror" && !/ছায়া|ছায়া|প্রতিবিম্ব|প্রতিচ্ছবি|নিজের মুখ|\breflect\w*|\b(?:his|her) own face\b/i.test(s)) continue;
      const age = OLDER.test(s) ? "older" as const : YOUNGER.test(s) ? "younger" as const : undefined, inner = s.slice(s.search(glass === "mirror" ? GLASSY : glass === "screen" ? SCREEN : WATER));
      if (NOBODY_IN.test(inner)) { out.glass.push({ in: at, shows: "nobody" }); continue; }
      if (!SEEN_IN.test(s) && !age) continue;
      // two are named and only the second is in it: "রিনা আয়নায় তাকায়, দেখা যায় করিমকে"
      const outer = o.name(s.slice(0, s.length - inner.length)), who = outer && o.name(inner), other = who && who !== outer && /দেখা যা|\bshows?\b|\bappears?\b|\bsees?\b|জায়গায়|\binstead\b/i.test(inner) && !/একসাথে|দুজন|\bboth\b|\btogether\b/i.test(s) ? who : undefined;
      const mind = /কিন্তু|অথচ|\bbut\b|\bthough\b/i.test(inner), mood = mind && /হাস|\bsmil|\bgrin/i.test(inner) ? "happy" as const : mind && /কাঁদ|\bcr(?:y|ies|ying)\b/i.test(inner) ? "sad" as const : undefined, does = mind || /প্রতিবিম্ব\S*\s|the reflection/i.test(inner) ? DOES.find(([re]) => re.test(inner))?.[1] : undefined;
      out.glass.push({ in: at, shows: other ?? "true", ...(age ? { age } : {}), ...(mood ? { mood } : {}), ...(does ? { does } : {}) }); continue;
    }
    if (!SHADOW.test(s) || /দুজনের (?:ছায়া|ছায়া)|(?:গাছ|দেয়াল|ঘর|মেঘ)\S* (?:ছায়া|ছায়া)|(?:ছায়া|ছায়া)(?:ঘেরা|ঢাকা)|\bin the shadows?\b|\beye ?shadow/i.test(s)) continue;
    const from = s.search(SHADOW), after = s.slice(from), named = o.name(s.slice(0, from)) ?? o.name(after), who = named ?? o.owner ?? o.alone, does = DOES.find(([re]) => re.test(after.replace(/^\S+/, "")))?.[1];
    if (THREE.test(s)) out.shades.push({ n: 1 });
    else if (OWNERLESS.test(s)) out.shades.push({ n: 1, ...(does ? { does } : {}) });
    else if (!who) continue;
    else if (ONE_AGAIN.test(s)) out.shades.push({ who, n: 1, does: "follow" });
    else if (TWO.test(s)) out.shades.push({ who, n: 2, ...(does ? { does } : {}) });
    else if (GONE.test(s)) out.shades.push({ who, n: 0 });
    else if (does && (/নিজে|একা একা|আলাদা|কিন্তু|অথচ|\bby itself\b|\bits own\b|\bon its own\b|\bbut\b|\bwhile\b|\bthough\b/i.test(s) || o.owner === who)) out.shades.push({ who, does });
  }
  return out;
}
/** how many shadows a spoken line counts, when the picture says nothing of it ("why are there three shadows here?") */
export const shadowsSaid = (line: string): 3 | 2 | undefined => (THREE.test(line) ? 3 : TWO.test(line) && /[?？]|কেন|ক্যান|\bwhy\b/i.test(line) ? 2 : undefined);

// ───────────── lamps ─────────────
/** the only light in the picture is a flame */
export const FLAMELIT = /(?:মোম(?:বাতি)?|কুপি|হারিকেন|প্রদীপ|লণ্ঠন|লন্ঠন)\S*\s(?:একমাত্র\s)?আলো|(?:শুধু|একটা|একটি)\s(?:\S+\s)?(?:মোম|কুপি|হারিকেন|প্রদীপ)\S*\s(?:জ্বল|আলো)|\b(?:candle|lamp|lantern) ?-?lit\b|\bby (?:candle|lantern|lamp) ?light\b|\bin (?:the )?(?:candle|lantern) ?light\b|\b(?:only|single|one) (?:candle|lantern|oil lamp)\b/i;
export const FLAME_DIES = /(?:মোম|কুপি|হারিকেন|প্রদীপ)\S*\s(?:\S+\s){0,3}(?:নিভে|নেভে|নিভিয়ে|নিভিয়ে)|\b(?:candle|lantern|flame)\s(?:\w+\s){0,3}(?:goes|went|is blown|blows|dies|flickers) out|\bblows? out (?:the|a|his|her) (?:candle|lamp|lantern)|\b(?:candle|flame) dies\b/i;
/** how far into a line its words come (0..1), for a light that changes on the word */
export function momentOf(line: string | undefined, re: RegExp, or: number): number { const m = line ? re.exec(line) : null; return m && line ? Math.max(0.12, Math.min(0.85, (m.index + m[0].length * 0.7) / line.length)) : or; }
/** a phone that lights up in a pocket: only it, not the place */
export const POCKET_LIGHT = /পকেট\S*[^।]{0,24}(?:ফোন|মোবাইল)\S*\s(?:\S+\s)?(?:আলো|স্ক্রিন|পর্দা)?\s?(?:জ্বল|কাঁপ)|(?:ফোন|মোবাইল)\S*\s(?:\S+\s)?পকেট\S*\s(?:\S+\s){0,2}(?:জ্বল|কাঁপ)|\b(?:phone|mobile)\b[^.]{0,24}\b(?:lights? up|glows?|lit|buzz\w*|vibrat\w*)\b[^.]{0,20}\bpocket|\bpocket\b[^.]{0,24}\b(?:lights? up|glows?|phone)\b/i;
/** the light of a small thing (a phone, a torch) says nothing of the lamps of the place */
export const lampWords = (s: string) => s.replace(/(?:ফোন|মোবাইল|টর্চ|স্ক্রিন|পর্দা|মোমবাতি|মোম|চাঁদ|আগুন)(?:ের|র|টার|টির)\s(?:\S+\s)?আলো/g, "").replace(/\b(?:phone|screen|torch|candle|moon|fire)(?:'s)? ?-?lights?\b/gi, "");
