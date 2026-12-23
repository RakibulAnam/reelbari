import { z } from "zod";
import type { BriefScene } from "./brief";
import { TUTORIAL_IDS } from "../../remotion/fp/tutorial";

/**
 * The Phase 4 kit in the studio (MASTER §6 items 27–29, §1.9 A-1): props that change while the story plays (tea
 * poured, a mango eaten, a lantern lit, a cup broken), events in the place (a hut collapses, a seed grows, the day
 * passes, the river eats the bank, the room is decorated), a camera that follows a chase, replays of a comic or
 * sports beat, and how-to scenes seen through the maker's own eyes (first-person hands, tutorial steps).
 *
 * Same shape as kit.ts, kit2.ts and kit3.ts: the Director may write each field; code keeps only what the script's own
 * words show and writes it from those words when the Director wrote nothing; budgets per shot and per reel keep a
 * reel from turning into a time-lapse or a replay in every shot. Nothing here throws.
 */

export const KIT4_PROMPT = `- states: ONLY when the scene shows a prop CHANGING: at most 2: [{ on: <piece id>, param, from, to, at, d }].
  param: fill (0 empty .. 1 full: tea poured into a cup, a kolshi emptied) | count (how many: 5 mangoes become 2 as they are eaten) | lit (a lantern or candle lit 0 -> 1, blown out 1 -> 0) | open (a trunk, umbrella, book, tiffin opened 0 -> 1) | broken (0 -> 1 when it breaks) | steaming | wet | condition (clean 0 .. dirty, cracked, rotten, rusty 1) | cut (a fruit, a rope, a letter cut or torn 0 -> 1).
- events: ONLY when the scene shows it happen: at most 2: [{ kind, on, at, d }]: collapse (on: a hut, wall or shed piece) | grow (on: a plant or tree piece; into: plant, tree, banyan, flower, paddy, bamboo) | timelapse (on: "sky", or a building piece going up; to: dusk, night, morning, days) | erode (region: the bank or a piece by the river; into: "river") | transform_set (to: decorated, night, ruined, or "set1" to become the reel's second place).
- subject: in a chase, a race, a kite or a ball in flight: the id the camera follows: { on, tight (1 to 2) }.
- replay: ONLY for a comic or sports beat the script shows again (a replay, slow motion, a rewind, a freeze-frame): { of: <the earlier scene number>, mode: replay | slowmo | instant | rewind | freeze }.
- fp: ONLY for a how-to, recipe or tutorial scene seen through the maker's own eyes: { tutorial: ${TUTORIAL_IDS.join(" | ")} } or { hands: [{ at, d, verb, hand: R | L | both, on, with }] }.
  verbs: pick_up, put_down, pour, stir, cut, write, type, swipe, open_door, open_box, knock, wave, point, count_money, tie, fold, wash, peel, press, turn_page, wipe. Objects: cup, tea_glass, kettle, hari, spoon, jug, knife, potato, notebook, pen, laptop, phone, door, box, trunk, money, book, gamchha, lungi, saree, shirt, basin, paper, slate.`;

const loose = z.unknown().optional();
/** the Director's shot fields read by kit4 (passed through as written; shotKit4 checks them) */
export const Kit4ShotSchema = { states: loose, events: loose, subject: loose, replay: loose, fp: loose };
export type Kit4ShotRaw = { states?: unknown; events?: unknown; subject?: unknown; replay?: unknown; fp?: unknown };

/** `replayed`: the shots already made replays (a replay is never replayed, and two replays never run back to back) */
export type Kit4Budget = { states: number; events: number; follows: number; replays: number; fp: number; replayed?: number[] };
export const kit4Budget = (): Kit4Budget => ({ states: 0, events: 0, follows: 0, replays: 0, fp: 0, replayed: [] });
/** reel budgets: shots with state changes, with events, with a follow, replays, first-person shots */
const REEL = { states: 8, events: 4, follows: 4, replays: 2, fp: 3 } as const;

export type Kit4In = {
  index: number;
  /** what is SEEN, and a narrator's words */
  words: string;
  raw?: Kit4ShotRaw;
  scene?: BriefScene;
  /** the shot set's pieces (ids as the stage knows them), and which of them are library props */
  pieces: { id: string; what: string; lib?: boolean }[];
  /** people in the cast */
  people: Set<string>;
  minors: Set<string>;
  /** the ids of the shot's props on paths (a ball, a kite), from the Phase 2 kit */
  paths: string[];
  /** the words of earlier shots (for a replay's source), and their action kinds */
  earlier: { words: string; acts: string[] }[];
  /** the reel is a how-to (its title or logline says so) */
  howTo: boolean;
  /** the tone preset (no collapse, erosion or ruin in a gentle reel unless the words insist; no comic replay in a grave one) */
  tone?: string;
  budget: Kit4Budget;
};
export type Kit4Out = {
  curves?: Record<string, unknown>[];
  events?: Record<string, unknown>[];
  subject?: Record<string, unknown>;
  /** a replay: the earlier shot it replays (index) and the mode */
  replay?: { of: number; mode: string };
  /** a first-person shot's fields, as the stage validator reads them */
  fp?: Record<string, unknown>;
  notes: string[];
};

type O = Record<string, unknown>;
const objs = (v: unknown): O[] => (Array.isArray(v) ? v : v && typeof v === "object" ? [v] : []).filter((x): x is O => !!x && typeof x === "object" && !Array.isArray(x));
const num = (v: unknown): number | undefined => { const n = typeof v === "string" ? parseFloat(v) : v; return typeof n === "number" && Number.isFinite(n) ? n : undefined; };
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const idOf = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase().split(".")[0] : "");

// ───────────── words the script uses, English and Bangla ─────────────
export const W4 = {
  pour: /\b(?:pours?|poured|pouring|fills?|filled|filling)\b|ঢাল(?:ে|েন|ল|লো|ছে)|ঢেলে|ভরে (?:দেয়|দিল|নেয়)|ভর্তি কর/i,
  drink: /\b(?:drinks?|drank|sips?|sipped|gulps?|empties|emptied|drains?)\b|চুমুক|পান কর|খেয়ে শেষ|খালি কর/i,
  eat: /\b(?:eats?|ate|eating|munch\w*|gobbles?)\b|খায়|খেল|খেলো|খাচ্ছে|খেয়ে/i,
  light: /\blights? (?:up )?(?:the |a |his |her )?(?:lamp|lantern|hurricane|candle|stove|chula|diya|prodip)|\b(?:lamp|lantern|candle) (?:is )?lit\b|(?:বাতি|হারিকেন|মোমবাতি|প্রদীপ|চুলা|কুপি) জ্বাল/i,
  blowOut: /\bblows? out\b|\bputs? out the (?:lamp|lantern|candle)|নিভিয়ে|নিভে (?:যায়|গেল)/i,
  open: /\bopens? (?:up )?(?:the |a |his |her )?(?:[a-z]+ )?(?:trunk|box|umbrella|book|almirah|tiffin|lid|laptop|letter|suitcase|bag)|(?:ট্রাঙ্ক|বাক্স|ছাতা|বই|আলমারি|টিফিন|চিঠি)\S* খোল/i,
  close: /\bcloses? (?:the |a |his |her )?(?:[a-z]+ )?(?:trunk|box|umbrella|book|almirah|tiffin|lid|laptop)|বন্ধ কর/i,
  break: /\b(?:breaks?|broke|broken|smash(?:es|ed)?|shatters?|shattered)\b|ভেঙে (?:গেল|যায়|ফেল|চুরমার)|ভাঙল|টুকরো টুকরো/i,
  cut: /\b(?:cuts?|slices?|sliced|chops?|chopped|tears? up|tore up|rips? up|snips?)\b|কাট(?:ে|ল|লো|ছে)|কেটে|ছিঁড়ে ফেল|টুকরো কর/i,
  dirty: /\b(?:gets? (?:dirty|muddy|stained)|rusts?|rusted|rots?|rotten|cracks? (?:appear|spread))\b|ময়লা হয়|মরচে|পচে|দাগ লেগে/i,
  steam: /\b(?:steaming|piping hot|hot tea)\b|গরম চা|ধোঁয়া ওঠা/i,
  collapse: /\b(?:collapses?|collapsed|caves? in|crumbles?|crumbled|falls? down|fell down|comes? down)\b|ভেঙে পড়|ধসে (?:পড়|গেল|যায়)|ধসে|হুড়মুড়/i,
  grow: /\b(?:grows?|grew|grown|sprouts?|sprouted|blooms?|bloomed|shoots? up)\b|গজা|গজিয়ে|বড় হয়ে (?:ওঠে|উঠল)|ফুল ফোট|চারা (?:থেকে|বড়)/i,
  timelapse: /\b(?:days? (?:pass|passed|go by|went by)|weeks? (?:pass|passed)|months? (?:pass|passed)|years? (?:pass|passed|go by)|time (?:passes|flies|goes by)|seasons? (?:change|pass)|from (?:dawn|morning) (?:till|to|until) (?:dusk|night)|all day long|as the day passes|time-?lapse)\b|দিন (?:কেটে|গড়িয়ে|যায়)|সময় (?:গড়িয়ে|কেটে|বয়ে)|বছর (?:কেটে|পেরিয়ে|ঘুরে)|সকাল থেকে (?:সন্ধ্যা|রাত)/i,
  rising: /\b(?:being built|goes up|rises floor|construction|is built)\b|নির্মাণ|তৈরি হচ্ছে|গড়ে ওঠে/i,
  erode: /\b(?:river (?:eats|swallows|takes|devours)|(?:river)?bank (?:breaks|collapses|gives way|crumbles|erodes)|erosion|erod\w*)\b|নদী ভাঙন|ভাঙনে|পাড় ভাঙ|নদীতে বিলীন|নদী গিলে/i,
  decorate: /\b(?:decorat\w*|fairy lights|bunting|garlands? (?:hung|up))\b|সাজা(?:নো|য়|চ্ছে|ল)|সাজিয়ে|আলোকসজ্জা|মরিচবাতি/i,
  ruin: /\b(?:in ruins|ruined|destroyed|wrecked)\b|ধ্বংস|ধ্বংসস্তূপ/i,
  nightFalls: /\b(?:night falls|darkness falls|it grows dark|dusk falls)\b|সন্ধ্যা নাম|রাত নাম|আঁধার নাম/i,
  chase: /\b(?:chases?|chased|chasing|runs? after|ran after|races?|racing|pursu\w*|follows? the (?:ball|kite)|flies? (?:a|the|his|her) kite)\b|ধাওয়া|পিছু (?:নেয়|ছোট|ধাওয়া)|পিছনে ছুট|দৌড় (?:প্রতিযোগিতা)|ঘুড়ি ওড়া/i,
  replay: /\b(?:replay|replayed|slow[- ]?mo(?:tion)?|in slow motion|rewinds?|rewound|freeze[- ]frame|once more in|action replay)\b|রিপ্লে|স্লো মোশন|রিওয়াইন্ড|আবার দেখা(?:নো|য়)|ফ্রিজ/i,
  sports: /\b(?:goal|sixer|six!|wicket|bowled|header|penalty|scores?|catch(?:es)? it|out!)\b|গোল|ছক্কা|উইকেট|আউট|চার মার/i,
  howTo: /\bhow to\b|\brecipe\b|step[- ]by[- ]step|\btutorial\b|\bfirst[- ]person\b|\bPOV\b|through (?:his|her|my|their) (?:own )?eyes|\bDIY\b|কীভাবে (?:বানা|তৈরি|করে)|বানানোর (?:নিয়ম|পদ্ধতি)|রেসিপি|ধাপে ধাপে|নিজের হাতে(?!র)[^।]{0,30}(?:বানা|তৈরি|রাঁধ|রান্না)/i,
};
const VESSEL = /\b(?:cup|glass|kolshi|kalshi|jug|bucket|bowl|mug|pot|hari|handi|lota|bottle|kettle|tiffin)\b|কাপ|গ্লাস|কলসি|জগ|বালতি|বাটি|হাঁড়ি|লোটা|বোতল|কেতলি/i;
const RECEIVER = /\b(?:cup|glass|bowl|mug|kolshi|kalshi|bucket|lota|bottle)\b|কাপ|গ্লাস|বাটি|কলসি|বালতি|লোটা|বোতল/i;
const FOOD = /\b(?:mangoe?s?|bananas?|roti|ruti|fish|sweets?|mishti|litchis?|eggs?|pitha|jilapi|plate|fruits?|biscuits?|muri)\b|আম|কলা|রুটি|মাছ|মিষ্টি|লিচু|ডিম|পিঠা|জিলাপি|ফল|বিস্কুট|মুড়ি/i;
const LAMP = /\b(?:lamp|lantern|hurricane|candle|diya|prodip|stove|chula|kupi)\b|বাতি|হারিকেন|মোমবাতি|প্রদীপ|চুলা|কুপি/i;
const OPENS = /\b(?:trunk|box|umbrella|book|almirah|tiffin|laptop|suitcase|letter|bag|chest)\b|ট্রাঙ্ক|বাক্স|ছাতা|বই|আলমারি|টিফিন|চিঠি|ব্যাগ/i;
const FRAGILE = /\b(?:cup|glass|plate|pot|kolshi|mirror|vase|bottle|bowl|window|slate)\b|কাপ|গ্লাস|প্লেট|কলসি|আয়না|বোতল|বাটি|স্লেট/i;
const CUTS = /\b(?:mango|fruit|rope|letter|paper|bread|cake|watermelon|jackfruit|wood|cloth)\b|আম|ফল|দড়ি|চিঠি|কাগজ|রুটি|কেক|তরমুজ|কাঁঠাল|কাঠ|কাপড়/i;
const STRUCTURE = /\b(?:hut|house|wall|shed|building|stall|tower|bridge|shack|cottage|roof)\b|ঘর|দেয়াল|কুঁড়ে|চালা|বাড়ি|দোকান|সেতু/i;
const PLANT = /\b(?:plant|tree|sapling|seed|flower|bush|paddy|bamboo|banyan|pot plant)\b|গাছ|চারা|বীজ|ফুল|ধান|বাঁশ|বট/i;
const BUILDING = /\b(?:building|tower|house|hut|shop|stall)\b|দালান|ভবন|বাড়ি|ঘর|দোকান/i;

const STATE_PARAMS = new Set(["fill", "count", "lit", "on", "open", "broken", "steaming", "wet", "dirty", "condition", "cut", "eaten", "burning", "wear"]);
const STEP = new Set(["lit", "on", "broken", "steaming", "wet", "dirty", "eaten", "burning"]);
/** which words show a change in each parameter (the Director's state is kept only when the words show one) */
const SHOWS: Record<string, RegExp[]> = {
  fill: [W4.pour, W4.drink], count: [W4.eat], eaten: [W4.eat], lit: [W4.light, W4.blowOut], on: [W4.light, W4.blowOut], open: [W4.open, W4.close],
  broken: [W4.break], steaming: [W4.steam, W4.pour], wet: [/\bwet\b|soak|ভিজ/i], dirty: [W4.dirty], condition: [W4.dirty, W4.break], cut: [W4.cut], burning: [/\bburn|fire|আগুন|পুড়/i], wear: [W4.dirty, W4.timelapse],
};

/** a curve from `from` to `to` over [at, at + d] (a step for an on/off state) */
function curveOf(on: string, param: string, from: number, to: number, at: number, d: number): Record<string, unknown> {
  const t0 = clamp(at, 0, 0.9), t1 = clamp(at + Math.max(0.05, d), t0 + 0.05, 1);
  if (param === "count") {
    // one goes at a time: a step down through the counts between `from` and `to`
    const n = Math.max(1, Math.round(Math.abs(from - to))), keys: [number, number][] = [[0, from]];
    for (let i = 1; i <= n; i++) keys.push([Math.round((t0 + ((t1 - t0) * i) / n) * 100) / 100, from + Math.sign(to - from) * i]);
    return { target: on, param, keys, step: true };
  }
  if (STEP.has(param)) return { target: on, param, keys: [[0, from], [t0, to]], step: true };
  return { target: on, param, keys: [[0, from], [t0, from], [t1, to]] };
}

/**
 * Phase 4 for one shot. Each field is kept only when the shot's words show it, and written from the words when the
 * Director wrote none. Per shot: at most 2 state changes and 2 events (the validator's budget); per reel: 8 shots
 * with state changes, 4 with events, 4 follows, 2 replays, 3 first-person shots.
 */
export function shotKit4(k: Kit4In): Kit4Out {
  const out: Kit4Out = { notes: [] };
  try {
    const words = k.words ?? "";
    // a piece is matched by what it IS, not by what it holds or stands near: "a tea counter with glass jars" is a
    // counter, so a pour must not fill it. Only the words before a describing clause count, plus the piece's id.
    const headOf = (w: string) => w.toLowerCase().split(/\s(?:with|of|on|in|holding|full|near|beside|under|and|that|which)\s|,/)[0];
    const pieces = (k.pieces ?? []).map((p) => ({ id: p.id.toLowerCase(), what: `${headOf(String(p.what ?? ""))} ${p.id}`.toLowerCase(), lib: !!p.lib }));
    const pieceIds = new Set(pieces.map((p) => p.id));
    const find = (re: RegExp, prefer?: RegExp) => (prefer ? pieces.find((p) => prefer.test(p.what) && re.test(p.what)) : undefined) ?? pieces.find((p) => re.test(p.what));
    const present = (k.scene?.present ?? []).map((w) => w.toLowerCase());
    const lead = k.scene?.speaker && present.includes(k.scene.speaker) ? k.scene.speaker : present.find((w) => k.people.has(w));
    const gentle = k.tone === "gentle" || k.tone === "solemn";

    // ── state changes on props ──
    if (k.budget.states < REEL.states) {
      let curves: Record<string, unknown>[] = [];
      for (const s of objs(k.raw?.states).slice(0, 4)) {
        const on = idOf(s.on ?? s.target), param = typeof s.param === "string" ? s.param.trim().toLowerCase() : "";
        if (!pieceIds.has(on) || !STATE_PARAMS.has(param) || !(SHOWS[param] ?? []).some((re) => re.test(words))) continue;
        const from = num(s.from) ?? (param === "count" ? 4 : 0), to = num(s.to) ?? (param === "count" ? 1 : 1);
        curves.push(curveOf(on, param, from, to, num(s.at) ?? 0.3, num(s.d) ?? 0.4));
      }
      if (!curves.length) curves = statesFromWords(words, find);
      curves = curves.slice(0, 2);
      if (curves.length) { out.curves = curves; k.budget.states++; }
    }

    // ── events in the place ──
    if (k.budget.events < REEL.events) {
      const kept: Record<string, unknown>[] = [];
      for (const e of objs(k.raw?.events).slice(0, 4)) {
        const kind = typeof e.kind === "string" ? e.kind.trim().toLowerCase() : "";
        const on = idOf(e.on);
        if (kind === "collapse" && W4.collapse.test(words) && pieceIds.has(on)) kept.push({ kind, on, at: num(e.at) ?? 0.35, d: num(e.d) ?? 0.4 });
        else if (kind === "grow" && W4.grow.test(words) && pieceIds.has(on)) kept.push({ kind, on, into: typeof e.into === "string" ? e.into : undefined, at: num(e.at) ?? 0.15, d: num(e.d) ?? 0.7 });
        else if (kind === "timelapse" && W4.timelapse.test(words)) kept.push({ kind, on: pieceIds.has(on) ? on : "sky", to: typeof e.to === "string" ? e.to : "dusk", at: num(e.at) ?? 0.1, d: num(e.d) ?? 0.8 });
        else if (kind === "erode" && W4.erode.test(words)) kept.push({ kind, region: idOf(e.region ?? e.on) || "bank", into: "river", at: num(e.at) ?? 0.25, d: num(e.d) ?? 0.6 });
        else if (kind === "transform_set" && (W4.decorate.test(words) || W4.ruin.test(words) || W4.nightFalls.test(words)) && typeof e.to === "string") kept.push({ kind, to: e.to.trim().toLowerCase(), style: e.style ?? "spread", at: num(e.at) ?? 0.3, d: num(e.d) ?? 0.4 });
      }
      const evs = (kept.length ? kept : eventsFromWords(words, find, gentle)).slice(0, 2);
      if (evs.length) { out.events = evs; k.budget.events++; }
    }

    // ── a follow for a chase, a race, a kite or a ball ──
    if (k.budget.follows < REEL.follows && W4.chase.test(words)) {
      const given = k.raw?.subject, gid = typeof given === "string" ? idOf(given) : idOf((given as O | undefined)?.on);
      const path = k.paths.find((p) => /ball|kite|boat|বল|ঘুড়ি/.test(p)) ?? k.paths[0];
      const on = (gid && (present.includes(gid) || pieceIds.has(gid) || k.paths.includes(gid))) ? gid : path ?? lead;
      if (on) { out.subject = { on, tight: clamp(num((given as O | undefined)?.tight) ?? 1.15, 1, 2), lead: 0.6, lag: 0.4 }; k.budget.follows++; }
    }

    // ── a replay of an earlier beat ──
    const replayed = new Set(k.budget.replayed ?? []);
    if (k.budget.replays < REEL.replays && k.index > 0 && !replayed.has(k.index - 1) && k.tone !== "grave" && (W4.replay.test(words) || (objs(k.raw?.replay).length && W4.sports.test(words)))) {
      const r = objs(k.raw?.replay)[0];
      const asked = num(r?.of);
      let of = asked !== undefined ? Math.round(asked) - 1 : -1;
      if (!(of >= 0 && of < k.index) || replayed.has(of)) {
        // the latest earlier shot with a beat worth replaying (a kick, a throw, a fall, a hit), else the one just before
        of = k.index - 1;
        for (let j = k.index - 1; j >= 0; j--) if (!replayed.has(j) && ((k.earlier[j]?.acts ?? []).some((a) => /kick|throw|hit|fall|drop/.test(a)) || W4.sports.test(k.earlier[j]?.words ?? ""))) { of = j; break; }
      }
      const w = typeof r?.mode === "string" ? r.mode.toLowerCase() : words.toLowerCase();
      const mode = /slow|স্লো/.test(w) ? "slowmo" : /rewind|রিওয়াইন্ড/.test(w) ? "rewind" : /freeze|ফ্রিজ/.test(w) ? "freeze" : /instant/.test(w) ? "instant" : "replay";
      out.replay = { of, mode };
      k.budget.replays++;
      (k.budget.replayed ??= []).push(k.index);
    }

    // ── a how-to seen through the maker's own eyes ──
    if (k.budget.fp < REEL.fp && (W4.howTo.test(words) || (k.howTo && fpVerbsIn(words).length > 0))) {
      const given = (k.raw?.fp && typeof k.raw.fp === "object" ? k.raw.fp : {}) as O;
      const topic = tutorialFor(`${words} ${typeof given.tutorial === "string" ? given.tutorial : ""}`);
      const handsGiven = objs(given.hands).slice(0, 12);
      const hands = handsGiven.length ? handsGiven.map((h) => ({ ...h, t: num(h.at ?? h.t) ?? 0.1 })) : fpHandsFromWords(words);
      const who = lead && k.minors.has(lead) && /lungi|লুঙ্গি|saree|শাড়ি/.test(words) ? undefined : lead;
      if (topic) out.fp = { pov: "fp", tutorial: topic, ...(who ? { povWho: who } : {}) };
      else if (hands.length) out.fp = { pov: "fp", hands, ...(who ? { povWho: who } : {}) };
      if (out.fp) k.budget.fp++;
    }
  } catch { /* the shot keeps what it had */ }
  return out;
}

/** state changes read from the words: what is poured, drunk, eaten, lit, opened, broken, cut or dirtied */
function statesFromWords(words: string, find: (re: RegExp, prefer?: RegExp) => { id: string; what: string; lib: boolean } | undefined): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  const add = (c: Record<string, unknown> | null) => { if (c && !out.some((x) => x.target === c.target && x.param === c.param)) out.push(c); };
  if (W4.pour.test(words)) { const v = find(RECEIVER) ?? find(VESSEL); if (v) add(curveOf(v.id, "fill", 0.05, 0.9, 0.3, 0.45)); }
  // somebody drinks from a cup, a glass or a lota, never from the kettle or the cooking pot
  else if (W4.drink.test(words)) { const v = find(RECEIVER); if (v) add(curveOf(v.id, "fill", 0.85, 0.1, 0.3, 0.5)); }
  if (W4.eat.test(words)) { const f = find(FOOD); if (f) add(f.lib ? curveOf(f.id, "eaten", 0, 1, 0.7, 0.1) : curveOf(f.id, "count", 4, 1, 0.25, 0.6)); }
  if (W4.light.test(words)) { const l = find(LAMP); if (l) add(curveOf(l.id, l.lib ? "lit" : "on", 0, 1, 0.4, 0.1)); }
  else if (W4.blowOut.test(words)) { const l = find(LAMP); if (l) add(curveOf(l.id, l.lib ? "lit" : "on", 1, 0, 0.6, 0.1)); }
  if (W4.open.test(words)) { const o = find(OPENS); if (o) add(curveOf(o.id, "open", 0, 1, 0.3, 0.3)); }
  else if (W4.close.test(words)) { const o = find(OPENS); if (o) add(curveOf(o.id, "open", 1, 0, 0.5, 0.25)); }
  if (W4.break.test(words) && !W4.collapse.test(words)) { const b = find(FRAGILE); if (b) add(b.lib ? curveOf(b.id, "broken", 0, 1, 0.5, 0.1) : curveOf(b.id, "condition", 0, 1, 0.45, 0.15)); }
  if (W4.cut.test(words)) { const c = find(CUTS); if (c) add(curveOf(c.id, "cut", 0, 1, 0.3, 0.45)); }
  if (W4.dirty.test(words)) { const d = find(/./); if (d) add(curveOf(d.id, "condition", 0, 1, 0.2, 0.6)); }
  if (W4.steam.test(words) && out.length < 2) { const v = find(RECEIVER) ?? find(VESSEL); if (v?.lib) add(curveOf(v.id, "steaming", 1, 1, 0, 0.1)); }
  return out;
}

/** events read from the words: a collapse, a growth, a time-lapse, erosion, a change of dressing */
function eventsFromWords(words: string, find: (re: RegExp) => { id: string; what: string } | undefined, gentle: boolean): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  if (W4.erode.test(words)) out.push({ kind: "erode", region: find(/bank|house|hut|ghat|পাড়|ঘর|বাড়ি/)?.id ?? "bank", into: "river", at: 0.25, d: 0.6 });
  if (W4.collapse.test(words) && !(gentle && !/\bcollapses?\b|ধসে/.test(words))) { const s = find(STRUCTURE); if (s) out.push({ kind: "collapse", on: s.id, at: 0.35, d: 0.4 }); }
  if (W4.grow.test(words)) {
    const p = find(PLANT);
    if (p) out.push({ kind: "grow", on: p.id, into: /banyan|বট/.test(words) ? "banyan" : /paddy|ধান/.test(words) ? "paddy" : /bamboo|বাঁশ/.test(words) ? "bamboo" : /flower|bloom|ফুল/.test(words) ? "flower" : /tree|গাছ/.test(words) ? "tree" : "plant", at: 0.12, d: 0.75 });
  }
  if (W4.timelapse.test(words)) {
    const b = W4.rising.test(words) ? find(BUILDING) : undefined;
    // where the clock runs TO: "from morning till dusk" ends at dusk; else the longest span the words name
    const end = /\b(?:till|to|until|into)\s+(\w+)|থেকে\s+(\S+)/i.exec(words);
    const goal = `${end?.[1] ?? end?.[2] ?? ""} ${end ? "" : words}`;
    out.push({ kind: "timelapse", on: b?.id ?? "sky", to: /years?|বছর|months?|মাস|weeks?|seasons?|days/i.test(goal) ? "days" : /night|রাত/i.test(goal) ? "night" : /dusk|evening|sunset|সন্ধ্যা/i.test(goal) ? "dusk" : /morning|dawn|সকাল|ভোর/i.test(goal) ? "morning" : "dusk", at: 0.08, d: 0.84 });
  }
  if (!out.some((e) => e.kind === "timelapse")) {
    const to = W4.decorate.test(words) ? "decorated" : W4.ruin.test(words) && !gentle ? "ruined" : W4.nightFalls.test(words) ? "night" : "";
    if (to) out.push({ kind: "transform_set", to, style: to === "decorated" ? "spread" : "dissolve", at: 0.3, d: 0.4 });
  }
  return out;
}

/** the built-in tutorial a how-to's words name (null: none) */
export function tutorialFor(words: string): string | null {
  if (/paper ?boat|কাগজের নৌকা/i.test(words)) return "paper_boat";
  if (/\blungi\b|লুঙ্গি/i.test(words)) return "lungi";
  if (/\b(?:tea|cha|chai)\b|চা /i.test(words + " ")) return "cha";
  return null;
}
const FP_VERBS: [RegExp, Record<string, unknown>][] = [
  [/\bpours?\b|ঢাল/i, { verb: "pour", hand: "R", with: "kettle", on: "cup" }],
  [/\bstirs?\b|নাড়/i, { verb: "stir", hand: "R", with: "spoon", on: "cup" }],
  [/\bpeels?\b|খোসা ছাড়া/i, { verb: "peel", hand: "both", with: "peeler", on: "potato" }],
  [/\b(?:cuts?|chops?|slices?)\b|কাট/i, { verb: "cut", hand: "both", with: "knife", on: "potato" }],
  [/\bwrites?\b|লেখ/i, { verb: "write", hand: "both", with: "pen", on: "notebook" }],
  [/\btypes?\b|টাইপ/i, { verb: "type", hand: "both", on: "laptop" }],
  [/\bswipes?\b|scrolls?|স্ক্রল/i, { verb: "swipe", hand: "both", on: "phone" }],
  [/\bfolds?\b|ভাঁজ/i, { verb: "fold", hand: "both", on: "paper" }],
  [/\bwash(?:es)?\b|ধোয়|ধুয়ে/i, { verb: "wash", hand: "both", on: "basin" }],
  [/\bcounts? (?:the )?(?:money|notes|taka)|টাকা গোন/i, { verb: "count_money", hand: "both", on: "money" }],
  [/\bturns? the pages?|পাতা উল্টা/i, { verb: "turn_page", hand: "R", on: "book" }],
  [/\bknocks?\b|টোকা|কড়া নাড়/i, { verb: "knock", hand: "R", on: "door" }],
  [/\bwipes?\b|মোছ|মুছে/i, { verb: "wipe", hand: "R", on: "slate" }],
];
/** the hand verbs a how-to's words name, in order */
export function fpVerbsIn(words: string): Record<string, unknown>[] {
  return FP_VERBS.filter(([re]) => re.test(words)).map(([, k]) => k);
}
/** first-person hands from the words: each verb found gets an even share of the shot */
function fpHandsFromWords(words: string): Record<string, unknown>[] {
  const vs = fpVerbsIn(words).slice(0, 4);
  return vs.map((v, i) => ({ ...v, t: Math.round((0.06 + (i * 0.9) / vs.length) * 100) / 100, d: Math.round((0.85 / vs.length) * 100) / 100 }));
}
