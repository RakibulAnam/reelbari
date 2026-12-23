import { z } from "zod";
import { ownWords } from "./beats";
import { FORMATS, formatGuide, type FormatId } from "../formats";
import { BD_PLACES } from "../../remotion/overlay/geo";
import { calendarFor } from "../../remotion/overlay/calendar";
import { ACTIVITIES, activityOf, stampOf } from "../../remotion/routine/day";
import { MOUNT_KINDS, mountKindOf } from "../../remotion/screen/mount";
import { SHOW_FORMATS } from "../../remotion/feed/contract";

/**
 * The Phase 5 kit in the studio (MASTER §6 items 30–33): formats that feel native to a reel, kinetic type, split
 * panels with their own era, feeds and show-in-show, CCTV and comic pages, overlays (maps with routes, charts, HUDs,
 * counters, lower thirds, festival dressings, a day-in-the-life time stamp), the camera as a body and points of view,
 * and dance routines.
 *
 * Same shape as kit.ts … kit4.ts: the Director may write each field; code keeps only what the script's own words (or
 * the reel's format) call for, writes it from those words when the Director wrote nothing, and keeps a reel-wide
 * budget so no reel is a map or a split screen in every shot. Nothing here throws.
 *
 * Fields the stage contract knows (overlay, type, panels, routine) go into the direction and are checked again by
 * toStaging. The rest (feed, show, cctv, comic, rig) are not contract keys: the studio puts them on the finished
 * staging after the validator ran, as it does a shot's `transition`, and their own readers check them at render.
 */

/** the points of view a camera can be (screen/pov.tsx POVS, minus the three screen presentations a screen kit owns);
 * kept here so the studio does not load the drawing code */
const POV_WORDS = ["selfie", "cctv", "dashcam", "bodycam", "binoculars", "keyhole"] as const;
const POV_ALIAS: Record<string, (typeof POV_WORDS)[number]> = { vlog: "selfie", webcam: "selfie", security: "cctv", dash: "dashcam", dash_cam: "dashcam", gopro: "bodycam", body_cam: "bodycam", helmet_cam: "bodycam", binocular: "binoculars", peephole: "keyhole" };
const povOf = (w: string): string | undefined => { const k = w.trim().toLowerCase().replace(/[\s-]+/g, "_"); return (POV_WORDS as readonly string[]).includes(k) ? k : POV_ALIAS[k]; };
const TOWNS = BD_PLACES.slice(0, 14).map((p) => p.id).join(", ");

export const KIT5_PROMPT = `- overlay: ONLY when the shot explains, counts, labels or shows a journey: at most 3: [{ id, kind, at, d, text, on, data, icon, chart, layer }].
  kind: map (a journey on a map of Bangladesh: data "bd:dhaka>chandpur>barishal@launch", towns like ${TOWNS}; modes plane | launch | bus | train | car | rickshaw | walk) | chart (chart: bar | line | pie; data "label=value,label=value"; illustrative: true unless the script gives a source) | label | arrow | callout (on: a person or piece id, text) | lower_third (text: a name, a role) | caption (text) | icon (icon: health | speed | timer | score | progress | battery | counter with data "0>5000", or a festival: boishakh | eid | durga_puja | ekushe | victory_day | monsoon | winter_pitha).
  layer: stage only for a label or arrow the cast stands beside; else overlay. Never a real brand, logo, app or channel.
- type: ONLY when the line's words should fly on screen (a poem, a motto, a hook, lyrics): { layout: stack | cascade | orbit | path:wave | path:arc | path:lyric | path:karaoke | path:big_word, entrance: pop | fly_in | type_on | drop, exit: fade | fall | particles, emphasis: stress | beat }.
- panels: ONLY for then and now, two eras or two places at once: { layout: split_v | split_h | grid3 | pip, items: [{ year, era, grade }, ...2 or 3], merge: { at, style: dissolve | slide | wipe } }.
- feed: ONLY when a TV, phone, laptop, projector or cinema screen IN the scene plays another scene: { view: tv | phone | laptop | projector | cinema | billboard, scene: <the scene number it shows>, sync: live | loop | still }.
- show: ONLY when the scene IS a broadcast: news | talk | game | cooking, or { format, headline, ticker, topic, question: { text, options, answer } }. Our own made-up channel, never a real one.
- cctv: ONLY for a wall of security monitors: { tiles: [{ scene }, ...4] }. comic: ONLY for a comic page: { panels: [{ say, caption, sfx }, ...2 to 6] }.
- camera_body: ONLY when the script says how it is filmed: ${[...POV_WORDS, ...MOUNT_KINDS].join(" | ")}.
- dance: ONLY when people dance together: { who: [cast ids], moves: a few words }.`;

const loose = z.unknown().optional();
/** the Director's shot fields read by kit5 (passed through as written; shotKit5 checks them) */
export const Kit5ShotSchema = { overlay: loose, type: loose, panels: loose, feed: loose, show: loose, cctv: loose, comic: loose, camera_body: loose, dance: loose };
export type Kit5ShotRaw = { overlay?: unknown; type?: unknown; panels?: unknown; feed?: unknown; show?: unknown; cctv?: unknown; comic?: unknown; camera_body?: unknown; dance?: unknown };

/** `clock`: the last time stamp's minutes, so a day in the life only moves forward */
export type Kit5Budget = { overlays: number; types: number; panels: number; feeds: number; shows: number; grids: number; comics: number; rigs: number; dances: number; lowerThirds: Set<string>; clock?: number };
export const kit5Budget = (): Kit5Budget => ({ overlays: 0, types: 0, panels: 0, feeds: 0, shows: 0, grids: 0, comics: 0, rigs: 0, dances: 0, lowerThirds: new Set() });
/** reel budgets: shots with overlays, with a type track (outside a type-led format), split screens, feeds, shows, grids, comic pages, camera bodies, dances */
const REEL = { overlays: 6, types: 3, panels: 2, feeds: 2, shows: 2, grids: 1, comics: 1, rigs: 3, dances: 2 } as const;
/** formats that explain or report: an overlay may be on every shot */
const DIAGRAM_FORMATS: ReadonlySet<FormatId> = new Set(["explainer", "documentary", "news_report", "recipe", "tutorial"]);
/** formats whose words ARE the picture: every narrated line gets the format's type track */
const TYPE_LED = (f: FormatId) => ["kinetic", "karaoke", "title_card"].includes(FORMATS[f].captions.style);

export type Kit5In = {
  index: number;
  /** what is SEEN, and a narrator's words */
  words: string;
  /** the line as spoken, and the script's on-screen words */
  said: string; onscreen?: string;
  raw?: Kit5ShotRaw;
  /** the front row (cast ids), the speaker (null: narration) */
  present: string[]; speaker: string | null;
  /** everybody in the cast, and their names (for a name strap) */
  cast: Set<string>; names: Map<string, string>;
  /** minors in the cast: a routine never puts a child in a crowd of adults it does not name */
  minors: Set<string>;
  format: FormatId;
  lang: "bn" | "en";
  shotCount: number;
  /** the whole reel is a day in the life (a time stamp per shot) */
  dayInLife: boolean;
  budget: Kit5Budget;
  /** each shot's set (by shot index), so two places at once can show two different sets */
  sets?: number[];
  /** the ids of this shot's set pieces, so a CCTV wall's cameras each watch a different part of the place */
  pieces?: string[];
};
/** `v2`: contract fields for the direction; `post`: fields put on the staged shot after the validator */
export type Kit5Out = { v2: Record<string, unknown>; post: Record<string, unknown>; notes: string[] };

type O = Record<string, unknown>;
const obj = (v: unknown): O | undefined => (v && typeof v === "object" && !Array.isArray(v) ? (v as O) : undefined);
const objs = (v: unknown): O[] => (Array.isArray(v) ? v : v && typeof v === "object" ? [v] : []).filter((x): x is O => !!x && typeof x === "object" && !Array.isArray(x));
const str = (v: unknown, n = 80) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : undefined);
const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
/** Bangla digits as Latin, so one number reader serves both */
const latin = (s: string) => s.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));

// ───────────── words the script uses, English and Bangla ─────────────
export const W5 = {
  dance: /\b(?:dances?|danced|dancing|choreograph\w*|flash ?mob|dance[- ]?off)\b|নাচ(?:ে|ছে|তে|ের|লো|ল)?\b|নাচে|নাচছে|নৃত্য/i,
  then: /\b(?:then and now|before and after|split[- ]screen|side by side|years? (?:later|ago)|back in (?:19|20)\d\d)\b|আগে আর এখন|তখন আর এখন|তখন ও এখন|পাশাপাশি দুই/i,
  type: /\b(?:text (?:pops?|appears?|flies|slams?)|kinetic (?:type|text)|big (?:bold )?(?:text|words|letters)|words? (?:fly|flies|pop|appear)s? on screen|on-?screen text)\b|লেখা (?:ভেসে|উঠে|ফুটে)|বড় অক্ষরে/i,
  tv: /\b(?:on (?:the |a )?tv|television|tv (?:shows?|plays?|screen)|watch(?:es|ing)? (?:the )?(?:tv|news))\b|টিভিতে|টিভির পর্দায়|টেলিভিশনে/i,
  projector: /\bprojector\b|প্রজেক্টর/i,
  cinema: /\b(?:cinema hall|movie theat(?:er|re)|cinema screen|big screen)\b|সিনেমা হল/i,
  billboard: /\bbillboard\b|বিলবোর্ড/i,
  talk: /\btalk ?show\b|\binterview(?:ed)? on (?:tv|air)\b|টক ?শো/i,
  game: /\b(?:game|quiz) ?show\b|কুইজ শো|কুইজ প্রতিযোগিতা/i,
  cooking: /\bcooking show\b|রান্নার (?:অনুষ্ঠান|শো)/i,
  news: /\b(?:news (?:anchor|bulletin|studio|reader|desk)|newsroom|breaking news on (?:tv|air)|reads? the news)\b|সংবাদ পাঠ|খবর পড়(?:ছে|েন|ে)|সংবাদ স্টুডিও/i,
  grid: /\b(?:security (?:room|monitors?)|control room|wall of (?:monitors|screens)|cctv (?:monitors?|room|grid|screens))\b|সিসিটিভি (?:রুম|মনিটর)|কন্ট্রোল রুম/i,
  comic: /\bcomic(?:[- ](?:book|strip|page|panels?))?\b|কমিক/i,
  chart: /\b(?:chart|graph|percent|per cent|statistics|stats|survey)\b|%|শতাংশ|গ্রাফ|চার্ট|জরিপ/i,
  source: /\b(?:according to|source|survey by|data from)\b|সূত্র|তথ্য অনুযায়ী/i,
  travel: /\b(?:travels?|travelled|journey|trip|route|goes? (?:to|from)|from \w+ to)\b|থেকে .{0,30}(?:যায়|যাবে|গেল|যাত্রা|পর্যন্ত)|যাত্রা|সফর/i,
  dayInLife: /\b(?:day[- ]in[- ](?:the|my|his|her)[- ]life|(?:daily|morning|night|evening|study) routine|my routine|a day of)\b|দিনের রুটিন|আমার একদিন|একদিনের রুটিন|প্রতিদিনের রুটিন|সকালের রুটিন|রাতের রুটিন/i,
};
const MODE: [RegExp, string][] = [
  [/\b(?:launch|ferry|steamer|boat)\b|লঞ্চ|ফেরি|স্টিমার|নৌকা/i, "launch"], [/\b(?:plane|flight|flies|flew|airport)\b|বিমান|প্লেন|উড়োজাহাজ/i, "plane"],
  [/\b(?:train|rail)\b|ট্রেন|রেল/i, "train"], [/\bbus\b|বাস/i, "bus"], [/\brickshaw\b|রিকশা/i, "rickshaw"], [/\b(?:car|cng|taxi)\b|গাড়ি|সিএনজি/i, "car"], [/\b(?:walks?|on foot)\b|হেঁটে/i, "walk"],
];
const HUD: [RegExp, string][] = [
  [/\b(?:health ?bar|hp|life ?bar)\b|লাইফ বার|হেলথ বার/i, "health"], [/\b(?:countdown|timer|seconds left|time left)\b|কাউন্টডাউন|সেকেন্ড বাকি|সময় বাকি/i, "timer"],
  [/\b(?:speedometer|km\/?h|kmph)\b|স্পিডোমিটার/i, "speed"], [/\b(?:battery|low charge)\b|ব্যাটারি|চার্জ (?:শেষ|কম)/i, "battery"], [/\b(?:score ?board|the score)\b|স্কোর/i, "score"],
  [/\b(?:loading|progress bar|download(?:ing)?|upload(?:ing)?)\b|লোড হচ্ছে|ডাউনলোড|আপলোড/i, "progress"],
];
const COUNT = /(\d[\d,.]*)\s*(k|m|lakh|million|thousand|হাজার|লাখ|লক্ষ)?\s*(?:views|likes|followers|subscribers|shares|ভিউ|লাইক|ফলোয়ার|সাবস্ক্রাইবার|শেয়ার)/i;
const RIG: [RegExp, string][] = [
  [/\bselfie ?stick\b|সেলফি স্টিক/i, "selfie_stick"], [/\b(?:selfie|vlog\w*|front camera)\b|সেলফি|ভ্লগ/i, "selfie"], [/\b(?:dash ?cam\w*)\b|ড্যাশক্যাম/i, "dashcam"],
  [/\b(?:body ?cam|gopro|helmet cam\w*|action cam\w*)\b|গোপ্রো|বডিক্যাম/i, "bodycam"], [/\bbinoculars?\b|দূরবীন|দুরবিন|বাইনোকুলার/i, "binoculars"],
  [/\b(?:keyhole|peephole|door viewer)\b|চাবির ফুটো|দরজার ফুটো/i, "keyhole"], [/\b(?:cctv|security (?:camera|footage)|surveillance)\b|সিসিটিভি/i, "cctv"],
  [/\b(?:drone|aerial|bird'?s[- ]eye)\b|ড্রোন/i, "drone"], [/\b(?:handheld|shaky cam\w*|found footage|filmed on (?:a |his |her )?phone)\b|ফোনে ভিডিও/i, "handheld_phone"],
  [/\btripod\b|ট্রাইপড/i, "tripod"], [/\bcar mount\b/i, "car_mount"], [/\bhelmet\b/i, "helmet"],
];

/**
 * A festival dressing dresses the whole frame, so it needs the festival itself named, not a word it shares with
 * everyday life: pitha sent from home is not the winter pitha festival, a prayer is not Durga Puja. Festivals not
 * listed here are named by their own words already (calendar.ts).
 */
const FESTIVAL_NAMED: Record<string, RegExp> = {
  winter_pitha: /\b(?:pitha (?:festival|utsob|utshob|parbon)|winter pitha|pitha puli)\b|পিঠা ?(?:উৎসব|পুলি|পার্বণ)|শীতের পিঠা|পৌষ ?(?:পার্বণ|সংক্রান্তি|মেলা)/i,
  durga_puja: /\b(?:durga\s*puja|durga\s*pujo|sharod\w*)\b|দুর্গা ?পূজা|দুর্গা ?পুজো|শারদীয়/i,
};
const festivalNamed = (id: string, text: string) => (FESTIVAL_NAMED[id] ? FESTIVAL_NAMED[id].test(text) : true);

/** a rig word as the shot's `rig`: a point of view or a camera body */
function rigOf(word: string): O | undefined {
  const pov = povOf(word);
  if (pov) return { pov };
  const mount = mountKindOf(word);
  return mount ? { mount } : undefined;
}

/** towns of Bangladesh the words name, in the order they are named */
export function townsIn(text: string): string[] {
  const low = text.toLowerCase(), hits: { id: string; at: number }[] = [];
  for (const p of BD_PLACES) {
    const ats = [low.indexOf(p.en.toLowerCase()), text.indexOf(p.bn), ...(p.aka ?? []).map((a) => low.search(new RegExp(`\\b${a.replace(/_/g, "[ _]?")}\\b`)))].filter((n) => n >= 0);
    if (ats.length) hits.push({ id: p.id, at: Math.min(...ats) });
  }
  return hits.sort((a, b) => a.at - b.at).map((h) => h.id);
}

/** numbers in the words (Bangla or Latin digits), at most 6, years left out */
function numbersIn(text: string): number[] {
  // which part of the script this is, what the clock says and which floor or bus it is are not amounts
  const plain = latin(text).replace(/^\s*\([^)]*\)/gm, " ").replace(/\b(?:scenes?|parts?|sections?|chapters?|steps?|acts?|episodes?|shots?|page|floor|room|no\.?|number|bus|route)\s*#?\d+\b|(?:দৃশ্য|অংশ|পর্ব|ধাপ|অধ্যায়|অধ্যায়|পৃষ্ঠা|তলা|রুম|নম্বর)\s*[:-]?\s*\d+|\d+\s*(?:নম্বর|তলা|নং)|\b\d{1,2}:\d\d\b|\b\d{1,2}\s?(?:am|pm|o'clock)\b/gi, " ");
  return [...plain.matchAll(/(?<![\d.])(\d+(?:\.\d+)?)(?![\d.])/g)].map((m) => Number(m[1])).filter((n) => Number.isFinite(n) && !(n >= 1800 && n <= 2100 && Number.isInteger(n))).slice(0, 6);
}
const yearsIn = (text: string) => [...new Set([...latin(text).matchAll(/\b(1[89]\d\d|20\d\d)\b/g)].map((m) => Number(m[1])))].slice(0, 3);
/** Bangla hour words ("ছয়টায়", "রাত দুটো") as digits, so "সকাল সাতটায়" reads like "সকাল 7টায়" */
const HOUR_WORDS: Record<string, number> = { এগারো: 11, বারো: 12, এক: 1, দুই: 2, দু: 2, তিন: 3, চার: 4, পাঁচ: 5, "ছ\u09DF": 6, "ছ\u09AF\u09BC": 6, ছ: 6, সাত: 7, আট: 8, "ন\u09DF": 9, "ন\u09AF\u09BC": 9, দশ: 10 };
const HOUR_RE = new RegExp(`(${Object.keys(HOUR_WORDS).sort((x, y) => y.length - x.length).join("|")})(?:টা|টো)`, "g");
/** a clock the words name ("7am", "সকাল ৭টা", "ছয়টায়", "6:30"), as 24 h "HH:MM" */
export function clockIn(text: string): string | undefined {
  let t = latin(text);
  t = t.replace(HOUR_RE, (_m, w: string) => `${HOUR_WORDS[w] ?? w}টা`);
  // an hour on its own is a clock only as "at …" or on a clock ("উঠল ছয়টায়", "ঘড়িতে ছয়টা", "ছয়টা বাজে"; "দুটো
  // রসগোল্লা" is two sweets), morning unless the words say otherwise
  if (!/(সকাল|ভোর|দুপুর|বিকেল|সন্ধ্যা|রাত)\s*\d{1,2}/.test(t) && !/\d\s*(?:am|pm|a\.m\.|p\.m\.)/i.test(t)) {
    const onClock = /ঘড়ি(?:তে)?[^।.!?]{0,16}?(\d{1,2})(?:[:.](\d{2}))?\s*টা/.exec(t) ?? /(?<![\d:.])(\d{1,2})(?:[:.](\d{2}))?\s*টা(?:য়|\s*বাজ)/.exec(t);
    if (onClock) t = `সকাল ${onClock[1]}${onClock[2] ? `:${onClock[2]}` : ""}টা ${t}`;
  }
  const m = /\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)/i.exec(t) ?? /(সকাল|ভোর|দুপুর|বিকেল|সন্ধ্যা|রাত)\s*(\d{1,2})(?:[:.](\d{2}))?(?:\s*টা)?/.exec(t);
  if (!m) return undefined;
  let h: number, mm: number;
  if (/[a-z]/i.test(m[3] ?? "")) { h = Number(m[1]) % 12 + (/p/i.test(m[3]) ? 12 : 0); mm = Number(m[2] ?? 0); }
  else { h = Number(m[2]); mm = Number(m[3] ?? 0); if (/দুপুর|বিকেল|সন্ধ্যা/.test(m[1]) && h < 12) h += 12; if (m[1] === "রাত" && h >= 6 && h < 12) h += 12; }
  if (!(h >= 0 && h < 24 && mm >= 0 && mm < 60)) return undefined;
  return `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

/** the format's camera grammar in a few lines, for the Cameraman */
export function formatCameraLines(id: FormatId | undefined, lang: "bn" | "en" = "en"): string {
  if (!id || id === "story") return "";
  return formatGuide(id, lang).split("\n").filter((l) => /^(FORMAT|Shots:|Camera:|Never:)/.test(l)).join("\n");
}
/** the format's whole brief, for the Director (nothing for a plain story: the Director's own rules cover it) */
export function formatDirectorLines(id: FormatId | undefined, lang: "bn" | "en" = "en"): string {
  if (!id || id === "story") return "";
  return formatGuide(id, lang);
}

/**
 * The Director's split panels made fit to show: panels that name no picture of their own show different sets when
 * the reel has them (two places at once are two places, not the same room twice). A then-and-now of years keeps one
 * place, graded by its year. (A panel's era is an id, not a label: the split screen shows it only on English reels.)
 */
function panelsFixed(raw: O, k: Kit5In): O {
  const items = objs(raw.items).slice(0, 3).map((it) => ({ ...it }));
  const own = (it: O) => it.scene !== undefined || it.shot !== undefined || it.set !== undefined || it.index !== undefined || it.inline !== undefined;
  const years = items.some((it) => it.year !== undefined);
  if (!years && !items.some(own) && k.sets?.length) {
    const here = k.sets[k.index] ?? 0;
    // this shot's set first, then the other sets of the reel, nearest earlier shot first
    const order = [here, ...[...k.sets.slice(0, k.index)].reverse(), ...k.sets.slice(k.index + 1)];
    const distinct = [...new Set(order.filter((n) => Number.isInteger(n) && n >= 0))];
    if (distinct.length >= 2) items.forEach((it, j) => { it.set = distinct[j % distinct.length]; });
  }
  return { ...raw, items };
}

// ───────────── the per-shot kit ─────────────
export function shotKit5(k: Kit5In): Kit5Out {
  const v2: Record<string, unknown> = {}, post: Record<string, unknown> = {}, notes: string[] = [];
  try {
    const raw = k.raw ?? {};
    // the section's heading belongs to the shot it stood over first, and its number to nobody's data
    const words = `${k.words ?? ""}`.split("\n").map((l) => ownWords(l)).join("\n");
    const all = `${words} \n ${k.said ?? ""} ${k.onscreen ?? ""}`;
    const b = k.budget, fmt = FORMATS[k.format] ?? FORMATS.story;
    const at = `scene ${k.index + 1}`;

    // ── overlays (A11): the Director's, kept where the words or the format call for them; else from the words ──
    const ov: O[] = [];
    const diagrams = DIAGRAM_FORMATS.has(k.format);
    if (b.overlays < (diagrams ? k.shotCount : REEL.overlays)) {
      for (const o of objs(raw.overlay).slice(0, 3)) {
        const kind = str(o.kind, 16)?.toLowerCase();
        if (kind === "map" && !(townsIn(all).length || W5.travel.test(all))) { notes.push(`${at}: a map the script does not travel on was left out`); continue; }
        if (kind === "chart" && !(W5.chart.test(all) || numbersIn(all).length >= 2)) { notes.push(`${at}: a chart with no numbers in the script was left out`); continue; }
        if (kind === "chart" && !W5.source.test(all)) o.illustrative = true;
        const dress = /^dressing_(.+)$/.exec(String(o.icon ?? ""))?.[1];
        if (kind === "icon" && dress && !(calendarFor(all).includes(dress as never) && festivalNamed(dress, all))) { notes.push(`${at}: a ${dress} dressing the script does not name was left out`); continue; }
        ov.push({ ...o, ...(o.at !== undefined && o.t === undefined ? { t: o.at } : {}) });
      }
      if (!objs(raw.overlay).length) {
        // a journey between towns the script names: a map with the route and the way they travel
        const towns = townsIn(all);
        if (towns.length >= 2 && (W5.travel.test(all) || MODE.some(([re]) => re.test(all)))) {
          const mode = MODE.find(([re]) => re.test(all))?.[1];
          ov.push({ id: "map", kind: "map", data: `bd:${towns.slice(0, 4).join(">")}${mode ? `@${mode}` : ""}`.slice(0, 48), t: 0.05 });
        }
        // a count the script says goes up (views, likes, followers)
        const c = COUNT.exec(latin(all));
        if (c) {
          const mult = /k|thousand|হাজার/i.test(c[2] ?? "") ? 1000 : /m|million/i.test(c[2] ?? "") ? 1e6 : /lakh|লাখ|লক্ষ/i.test(c[2] ?? "") ? 1e5 : 1;
          const to = Math.round(Number(c[1].replace(/,/g, "")) * mult);
          if (Number.isFinite(to) && to > 0) ov.push({ id: "count", kind: "icon", icon: "counter", data: `0>${to}`, t: 0.15 });
        }
        // a game or device HUD the words name
        const hud = HUD.find(([re]) => re.test(all));
        // a battery sign shows a charge: a story about an old phone's missing battery has none to show
        if (hud && !(hud[1] === "battery" && !/[\d০-৯]+\s*(?:%|percent|per cent|শতাংশ|পার্সেন্ট)|low charge|low battery|চার্জ (?:শেষ|কম)|battery (?:is )?(?:low|dying|dead|full)/i.test(all))) ov.push({ id: hud[1], kind: "icon", icon: hud[1], t: 0.05 });
        // numbers the script compares: an illustrative bar chart (a source line only when the script gives one)
        const nums = numbersIn(all);
        if (W5.chart.test(all) && nums.length >= 2 && !c) ov.push({ id: "chart", kind: "chart", chart: "bar", data: nums.join(","), illustrative: !W5.source.test(all), text: (k.onscreen ?? "").slice(0, 40) || undefined, t: 0.1 });
        // a festival the script names in words: its dressing (solemn days refuse a comic shot at render)
        const fest = calendarFor(all).find((id) => festivalNamed(id, all));
        if (fest) ov.push({ id: "dress", kind: "icon", icon: `dressing_${fest}`, t: 0 });
        // a news or documentary reel straps a speaker's name the first time they speak
        if ((k.format === "news_report" || k.format === "documentary") && k.speaker && !b.lowerThirds.has(k.speaker)) {
          const name = k.names.get(k.speaker);
          if (name) { ov.push({ id: "strap", kind: "lower_third", text: name, t: 0.08, d: 0.5 }); b.lowerThirds.add(k.speaker); }
        }
      }
      // a day in the life: the time stamp card of each shot (routine montage, A18)
      if (k.dayInLife) {
        const act = activityOf(words.split(/\s+/).find((w) => activityOf(w.replace(/[^\p{L}_]/gu, ""))) ?? "") ?? Object.keys(ACTIVITIES).find((id) => new RegExp(`\\b${ACTIVITIES[id].en}\\b`, "i").test(all) || all.includes(ACTIVITIES[id].bn));
        // the words' own clock as said; an activity's usual hour only when the words name none, and then never
        // earlier than the stamp before (a montage's clock runs forward: tea at 8:00 does not follow class at 9:00)
        const said = clockIn(all);
        let clock = said ?? (act ? ACTIVITIES[act].at : undefined);
        const mins = (c: string) => Number(c.slice(0, 2)) * 60 + Number(c.slice(3, 5));
        // (nor hours later: "sleepy in class" is not 23:45; the montage moves on twenty minutes)
        if (clock && !said && b.clock !== undefined && (mins(clock) <= b.clock || mins(clock) - b.clock > 180)) { const m = Math.min(23 * 60 + 59, b.clock + 20); clock = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; }
        if (clock) b.clock = mins(clock);
        if (clock) { const label = act ? (k.lang === "bn" ? ACTIVITIES[act].bn : ACTIVITIES[act].en) : ""; ov.unshift({ id: "stamp", kind: "caption", text: `${stampOf(clock, k.lang)}${label ? ` · ${label}` : ""}`.slice(0, 80), t: 0 }); }
      }
      if (ov.length) { v2.overlay = ov.slice(0, 3); b.overlays++; }
    }

    // ── kinetic type (A-5): the format's own track on narrated lines, else only where the words ask ──
    const fmtType = fmt.captions.type;
    const rawType = obj(raw.type) ?? (typeof raw.type === "string" ? { layout: raw.type } : undefined);
    const wantsType = !!rawType || W5.type.test(words) || (!!fmtType && !k.speaker);
    const typeLed = TYPE_LED(k.format) && !!fmtType;
    if (wantsType && (k.said || k.onscreen) && (typeLed || b.types < REEL.types)) {
      const base = { ...(fmtType ?? { unit: "word", layout: "stack", entrance: "pop", exit: "fade" }), ...(rawType ?? {}) };
      v2.type = { ...base, source: k.onscreen && !k.said ? `phrase:s${k.index + 1}` : `line:s${k.index + 1}` };
      if (!typeLed) b.types++;
    }

    // ── panels (A-4): then and now, two eras, a split screen ──
    const rawPanels = obj(raw.panels);
    const years = yearsIn(all);
    if (b.panels < REEL.panels && (rawPanels || W5.then.test(all) || years.length >= 2)) {
      if (rawPanels && objs(rawPanels.items).length >= 2) v2.panels = panelsFixed(rawPanels, k);
      else if (years.length >= 2) v2.panels = { layout: years.length === 3 ? "grid3" : "split_v", items: years.map((year) => ({ year })), merge: { t: 0.8, style: "dissolve" } };
      else if (W5.then.test(all)) v2.panels = { layout: "split_v", items: /before and after|আগে আর এখন/i.test(all) ? [{ grade: "faded" }, {}] : [{ year: 1995 }, { year: 2026 }], merge: { t: 0.8, style: "wipe" } };
      if (v2.panels) b.panels++;
    }

    // ── dance (A18): the front row in formations on the beat ──
    const rawDance = obj(raw.dance);
    if (b.dances < REEL.dances && (rawDance || W5.dance.test(words))) {
      const named = (Array.isArray(rawDance?.who) ? (rawDance!.who as unknown[]) : []).map((w) => String(w).toLowerCase()).filter((w) => k.cast.has(w));
      const who = [...new Set(named.length ? named : k.present.filter((w) => k.cast.has(w)))].slice(0, 8);
      if (who.length) {
        const n = who.length;
        v2.routine = {
          performers: who, grid: { bpm: 116, beatsPerBar: 4, startBar: 0 },
          formations: n >= 3 ? [{ bar: 0, shape: "line" }, { bar: 4, shape: "v", transition: "slide" }, { bar: 8, shape: "circle", transition: "weave" }] : [{ bar: 0, shape: "line" }, { bar: 6, shape: "line", transition: "swap_pairs" }],
          moves: [{ bar: 0, beat: 1, who: "all", move: "pose_hit" }, { bar: 1, beat: 1, who: "all", move: "step_touch" }, { bar: 3, beat: 1, who: n >= 2 ? "odd" : "all", move: "body_wave", ...(n >= 2 ? { mirror: "even", stagger: 0.25 } : {}) }, { bar: 6, beat: 1, who: "all", move: "clap" }, { bar: 8, beat: 1, who: "all", move: "point_dance" }],
        };
        b.dances++;
      }
    }

    // ── show-in-show, feeds, a CCTV console, a comic page (A3): not contract keys, put on the staged shot ──
    const showWord = typeof raw.show === "string" ? raw.show : str(obj(raw.show)?.format, 16);
    const showRule = W5.talk.test(all) ? "talk" : W5.game.test(all) ? "game" : W5.cooking.test(all) ? "cooking" : W5.news.test(all) || (k.format === "news_report" && k.index === 0) ? "news" : undefined;
    const show = showWord && (SHOW_FORMATS as readonly string[]).includes(showWord.toLowerCase()) && (showRule || k.format === "news_report") ? showWord.toLowerCase() : showRule;
    if (show && b.shows < REEL.shows) {
      const given = obj(raw.show) ?? {};
      const strap = k.speaker && k.names.get(k.speaker) ? [{ t: 0.1, name: k.names.get(k.speaker) }] : [];
      post.show = { ...given, format: show, ...(show === "news" && !given.headline ? { headline: (k.onscreen || k.said || "").split(/[।.!?]/)[0].slice(0, 60) } : {}), ...(strap.length && !given.lowerThirds ? { lowerThirds: strap } : {}) };
      b.shows++;
    }
    const feedRaw = obj(raw.feed);
    const view = str(feedRaw?.view, 12) ?? (W5.projector.test(all) ? "projector" : W5.cinema.test(all) ? "cinema" : W5.billboard.test(all) ? "billboard" : W5.tv.test(all) ? "tv" : undefined);
    if (view && !post.show && b.feeds < REEL.feeds && (feedRaw || W5.tv.test(all) || W5.projector.test(all) || W5.cinema.test(all) || W5.billboard.test(all))) {
      // the screen plays the scene the Director named, else the one before this (what was just seen), else the set
      const n = Number(feedRaw?.scene ?? feedRaw?.shot);
      const src = Number.isFinite(n) && n >= 1 && n <= k.shotCount && Math.round(n) - 1 !== k.index ? { scene: Math.round(n) } : k.index > 0 ? { scene: k.index } : { set: 0 };
      post.feed = { view, ...src, sync: str(feedRaw?.sync, 12) ?? "loop", ...(W5.news.test(all) || /খবর|news/i.test(all) ? { show: "news" } : {}) };
      b.feeds++;
    }
    const gridRaw = obj(raw.cctv);
    if (b.grids < REEL.grids && (gridRaw || W5.grid.test(all))) {
      const tiles = objs(gridRaw?.tiles).slice(0, 9);
      // no tiles named: the scenes just seen, else this place from four cameras, each on a different piece of it
      const here = k.sets?.[k.index] ?? 0, pcs = (k.pieces ?? []).filter(Boolean);
      const fill = tiles.length ? tiles : Array.from({ length: 4 }, (_, j) => (k.index - j >= 1 ? { scene: k.index - j } : { set: here, size: j % 2 ? "wide" : "medium", ...(pcs.length && j < pcs.length ? { on: pcs[j], size: "insert" } : {}) }));
      // the console's clock is the script's own hour when it names one ("রাত দুটো"), else late at night
      const hm = clockIn(all);
      post.cctv = { tiles: fill, clock: hm ? `${hm}:07` : "23:41:07" };
      b.grids++;
    }
    const comicRaw = obj(raw.comic) ?? (Array.isArray(raw.comic) ? { panels: raw.comic } : undefined);
    if (b.comics < REEL.comics && !post.cctv && (comicRaw || W5.comic.test(words))) {
      const given = objs(comicRaw?.panels).slice(0, 6);
      const parts = (k.said || k.onscreen || "").split(/(?<=[।.!?])\s+/).filter(Boolean).slice(0, 4);
      const panels = given.length >= 2 ? given : (parts.length >= 2 ? parts : [parts[0] ?? "", ""]).map((p, j) => ({ scene: k.index + 1, ...(p ? { say: p.slice(0, 70) } : {}), size: j === 0 ? "wide" : j % 2 ? "medium" : "close" }));
      post.comic = { panels };
      b.comics++;
    }

    // ── the camera as a body, and points of view (A-3) ──
    const rigWord = str(raw.camera_body, 24) ?? RIG.find(([re]) => re.test(words))?.[1];
    if (rigWord && b.rigs < REEL.rigs && !post.cctv && !post.comic) {
      const rig = rigOf(rigWord);
      if (rig && !(rig.pov === "cctv" && post.cctv)) { post.rig = rig; b.rigs++; }
    }
    // a CCTV console, a comic page or split panels fill the frame: a type track would be drawn under them, unseen
    // (a broadcast's own straps and ticker hold the lower third where the type would go: its words are on screen)
    if (v2.type && (post.cctv || post.comic || v2.panels || post.show)) { delete v2.type; if (!(TYPE_LED(k.format) && fmt.captions.type)) b.types = Math.max(0, b.types - 1); }
    // a caption that repeats the show's own headline or ticker would put the same words on screen twice
    const sh = obj(post.show);
    if (sh && Array.isArray(v2.overlay)) {
      const bare = (v: unknown) => String(v ?? "").replace(/[\s।.!?,]+/g, "");
      const said = new Set([bare(sh.headline), bare(sh.ticker)].filter(Boolean));
      const kept = (v2.overlay as O[]).filter((o) => !(o.kind === "caption" && said.has(bare(o.text))));
      if (kept.length) v2.overlay = kept; else delete v2.overlay;
    }
  } catch (e) {
    notes.push(`scene ${k.index + 1}: the Phase 5 kit was skipped (${e instanceof Error ? e.message : "unknown"})`);
  }
  return { v2, post, notes };
}

/** a reel that is a day in the life (its idea says so): every shot gets a time stamp */
export const isDayInLife = (idea: string) => W5.dayInLife.test(idea);
