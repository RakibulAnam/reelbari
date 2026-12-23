import type { SceneTimeline } from "../../remotion/schema";
import type { Crowd, Shot, Staging } from "../../remotion/stage/types";
import type { Arena, Force, Formation, Medium, MediumKind, Mediums, PlaceSpec, WorldBlock, WorldSupport, WorldSurface } from "../../remotion/world/types";
import { MEDIUMS } from "../../remotion/world/medium";
import { sizeOf } from "../../remotion/world/scale";
import { turnFor } from "../../remotion/world/support";
import { bareOf, literal, placeWord, type Bare, type PlaceWord } from "../../remotion/place/words";
import type { Ledger } from "./ledger";

/**
 * The world round the people, read from the words: where they are, what surrounds them (water, no air), what the ground is,
 * what carries each of them, what comes at them and how big it is. Bangla and English, no AI, pure data.
 *
 *   readWorld(...)    one scene's words → what is true there (WorldScene). The ledger calls it and keeps it from scene to scene.
 *   applyWorld(...)   writes it into the staging as `shot.world`, takes out the old field it replaces, and says what cannot be shown.
 *
 * A rare fact needs two words that agree: a verb and what it is done in or on ("swims" and "the river", "hangs" and "a rope").
 * One alone changes nothing: "time flies", "the market dives", "প্রেমে ডুবে". What is compared, wished for or denied was taken out
 * before (place/words.ts `literal`). A new word is a new alternative in a pattern; a new way of being carried is a line in CARRIED.
 */
export type WorldAnswer = {
  scene: number; shell?: PlaceSpec["shell"]; ground?: PlaceSpec["ground"]; horizon?: PlaceSpec["horizon"]["kind"]; medium?: MediumKind; surface?: WorldSurface["kind"];
  support?: { who: string; by: WorldSupport["by"]; on?: string; move?: WorldSupport["move"] }[]; force?: Force["kind"]; from?: string; /** metres the picture shows */ size?: number; goal?: Arena["goal"]; crowd?: Formation["shape"];
}[];

/** what surrounds the people here. `deep`: how high the water stands on whoever stands in it, metres */
export type Around = "air" | "under" | "afloat" | "wade" | "vacuum" | "weightless" | "thin" | "mars" | "smoke";
export type SurfaceFact = { kind: WorldSurface["kind"]; mat: string; grip: number; A?: number; L?: number; from?: [number, number]; to?: [number, number]; dir?: 1 | -1 };
export type SupportFact = { by: WorldSupport["by"]; move: WorldSupport["move"]; on?: string; pitch?: number; effort?: 0 | 1 | 2 | 3 };
export type ForceFact = {
  kind: Force["kind"]; shape: Force["shape"]; /** the words that name its source; "left", "right", "sky" and "below" are sides of the picture */ src: string; at: number; d: number; size: number; power: 0 | 1 | 2 | 3; speed?: number; warns?: number; carries?: Force["carries"];
};
/** what is true in one scene, and goes on being true until the words change it */
export type WorldScene = {
  place?: PlaceWord; around: Around; deep?: number; surface?: SurfaceFact;
  /** who is carried by something else than their own feet, as the scene opens and as it closes */
  start: Record<string, SupportFact>; end: Record<string, SupportFact>;
  forces: ForceFact[]; /** what still burns or floods when the scene is over */ after: ForceFact[]; hero?: { what: string; h: number };
  /** the words seemed to say it, and only half: nothing was changed */ unsure: string[];
  /** a word of the scene spoke about any of this */ told: boolean;
};
type Hit = { id: string; at: number; end: number; how: "" | "of" | "to" };

const re = (r: RegExp) => new RegExp(r.source.normalize("NFC"), r.flags);
// ───────────── what is there ─────────────
const WATER = re(/\b(?:water|sea|ocean|river|lake|pond|pool|waves?|tide|reef|stream|canal|current|lagoon|flood\w*|lanes)\b|পানি|জলে|(?<![\u0980-\u09ff])জল(?=\s|ের)|নদী|সাগর|সমুদ্র|পুকুর|দিঘি|হ্রদ|লেক|খাল|ঢেউ|স্রোত|সুইমিং|বন্যা/i);
const SEA = re(/\b(?:sea|ocean|surf\w*|waves?|shore|beach)\b|সাগর|সমুদ্র|ঢেউ/i);
const ROPE = re(/\b(?:rope|cable|wire|line|cord|vine)s?\b|দড়ি|রশি|তার(?=ে\s|ের উপর)/i);
const ICE = re(/\b(?:ice|icy|rink|frozen)\b|বরফ|জমাট|জমে যাওয়া/i), SNOW = re(/\b(?:snow\w*|ski\w*|avalanche|glacier)\b|তুষার|বরফ|স্কি/i), HILL = re(/\b(?:slopes?|hills?(?:side)?|mountains?(?:side)?|dunes?|piste|ramp|valley)\b|ঢাল|পাহাড়|পর্বত|টিলা|বালিয়াড়ি/i);
const WALLS = re(/\b(?:cliffs?|rock ?face|(?:rock|climbing|ice|castle|stone|brick|steep) walls?|crag|precipice|ice cliff|rock tower)\b|খাড়া (?:পাহাড়|দেয়াল|পাথর)|দেয়াল (?:বেয়ে|টপক)|পাথরের দেয়াল|পাহাড়ের গা/i);
const VOID = re(/\b(?:space(?:walk\w*|ship| station)?|orbit|zero gravity|weightless\w*|microgravity|capsule)\b|মহাকাশ|মহাশূন্য|ওজনহীন|ভারহীন|কক্ষপথ|নভোযান/i);
const G0 = re(/\b(?:zero[- ]gravity|weightless\w*|microgravity|no gravity)\b|ওজনহীন|ভারহীন|শূন্য মাধ্যাকর্ষণ/i);
const SMOKE = re(/\b(?:(?:thick|dense|heavy|black|choking) smoke|smoke (?:fills|filled|everywhere|is everywhere|chokes)|(?:full of|filled with|fills with|thick with) (?:\w+ )?smoke|smoke-filled|smoky (?:room|corridor|hall|stairwell))\b|ঘন (?:কালো )?ধোঁয়া|কালো ধোঁয়া|ধোঁয়ায় (?:ভর|ঢাক|ঢেকে|ছেয়ে|কিছু দেখা|আচ্ছন্ন)\S*|ধোঁয়া (?:ভরে|ছেয়ে)/i);
/** nothing of this is asked of somebody at a goal, or of a thing that is no person */
const GOALIE = re(/\b(?:goal\w*|keeper|save[sd]?|penalty|the ball|catch\w*|wicket)\b|গোল|বল(?=\s|টা|ের)|কিপার|ক্যাচ/i);
const WAVES = re(/\b(?:waves?|swell|rough sea|stormy sea|choppy)\b|ঢেউ|উত্তাল/i), HUGE = re(/\b(?:huge|giant|massive|enormous|monster|towering|mountain-high|big)\b|বিশাল|বিরাট|দৈত্যাকার|প্রকাণ্ড|পাহাড়সমান|বড় বড়|উত্তাল/i);

// ───────────── what carries somebody ─────────────
type Ctx = { part: string; all: string; /** only the narrator or a speaker says it */ told: boolean; around: Around; place?: string; surface?: SurfaceFact };
const wet = (c: Ctx) => WATER.test(c.part) || c.around === "under" || c.around === "afloat" || c.around === "wade" || WATER.test(c.all) || /^(?:sea|pool|beach|under_water)$/.test(c.place ?? "");
type Way = { re: RegExp; ok: (c: Ctx) => boolean; is: (c: Ctx, m: RegExpMatchArray) => SupportFact | null; /** what else it says of the place */ makes?: (c: Ctx) => { around?: Around; surface?: SurfaceFact; deep?: number } | undefined; /** the word that is missing when `ok` says no */ needs?: string };
const always = () => true;
const inWater = (c: Ctx) => ({ around: c.around === "under" ? "under" as const : "afloat" as const });
const STEEP: SurfaceFact = { kind: "wall", mat: "rock", grip: 0.8, from: [0.9, 0], to: [0.9, 30], dir: 1 };
const LINE: SurfaceFact = { kind: "rope", mat: "rope", grip: 0.6, A: 0.3, from: [-5, 3], to: [5, 3] }, HANGING: SurfaceFact = { kind: "rope", mat: "rope", grip: 0.8, from: [0, 0], to: [0, 9] };
const SLOPE = (mat: string): SurfaceFact => ({ kind: "slope", mat, grip: mat === "snow" ? 0.15 : 0.7, from: [-8, 4], to: [8, -4] });
const CARRIED: Way[] = [
  // in the air
  { re: re(/\bparachutes?\b(?! (?:won't|does not|doesn't|fails|failed|is stuck))|\bcanopy opens\b|\bparaglid\w+\b|\bhang ?glid\w+\b|প্যারাসুট(?!\S* (?:খোলে না|খুলছে না|খুলল না|খোলেনি))/i), ok: (c) => !re(/\b(?:won't|not|doesn't|never) open\b|খোলে না|খুলছে না|খুলল না/i).test(c.part) && re(/\b(?:open\w*|under|glid\w*|float\w*|drift\w*|cord|hang\w*|descend\w*|down)\b|খোল|খুল|ভাস|ভেসে|নাম|ঝুল/i).test(c.part), is: () => ({ by: "harness", move: "still", on: "parachute" }) },
  { re: re(/\bsky ?div\w+|\bfree ?fall\w*|\b(?:falls?|falling|fell|tumbl\w+|plunges?|drops?|plummets?) (?:\w+ )?(?:through|from|out of) (?:the |a )?(?:\w+ )?(?:sky|clouds?|air|plane|helicopter|aircraft)|\b(?:jumps?|jumped|leaps?|leapt) (?:out of|from|off) (?:the |a |an )?(?:\w+ )?(?:plane|helicopter|aircraft|airplane|balloon)|(?:প্লেন|বিমান|হেলিকপ্টার|উড়োজাহাজ|আকাশ|বেলুন)\S* থেকে (?:\S+ ){0,2}(?:লাফ|ঝাঁপ|পড়)\S*|মেঘের (?:ভেতর|ভিতর|মাঝ|মধ্য)\S* (?:দিয়ে )?(?:\S+ )?(?:পড়|নাম|নেমে)\S*|স্কাইডাইভ\S*/i), ok: always, is: () => ({ by: "none", move: "still", pitch: 80, effort: 1 }) },
  { re: re(/\b(?:falls?|falling|fell|slips?|slipped|tumbles?|plunges?|pushed|thrown)\b.{0,24}?\b(?:off|from|over|down) (?:the |a |an )?(?:\w+ ){0,2}(?:cliff|roof(?:top)?|building|bridge|tower|edge|mountain|balcony|scaffold\w*|branch|tree)\b|(?:ছাদ|পাহাড়|খাদ|সেতু|ব্রিজ|বিল্ডিং|ভবন|বারান্দা|গাছ)\S* থেকে (?:\S+ ){0,2}পড়\S*|খাদে (?:\S+ )?পড়\S*/i), ok: always, is: () => ({ by: "none", move: "still", pitch: 95, effort: 3 }) },
  { re: re(/\bbungee\b|বাঞ্জি/i), ok: always, is: () => ({ by: "harness", move: "still", on: "rope", pitch: 180, effort: 2 }) },
  // carried by somebody
  { re: re(/\b(?:on|onto) (?:his|her|their|the|\w+['’]s) (?:\w+ )?(?:shoulders|back)\b|\bpiggy ?back\b|\bin (?:his|her|\w+['’]s) arms\b|\bcarr(?:y|ies|ied|ying)\b|(?:কাঁধে|কোলে|পিঠে)(?=\s)/i), ok: always, is: () => null },
  // on a wave, on ice, on snow
  { re: re(/\bpaddl(?:es?|ing|ed)\b(?=.{0,40}(?:board|out|wave))|(?:সার্ফ|বোর্ড)\S*\s(?:\S+\s){0,3}(?:শুয়ে|হাত বেয়ে)/i), ok: (c) => /board|surf|সার্ফ|বোর্ড/i.test(c.all) && wet(c), is: () => ({ by: "belly", move: "paddle", on: "board" }), makes: () => ({ around: "afloat", surface: { kind: "waves", mat: "water", grip: 0.2, A: 0.7, L: 14 } }) },
  { re: re(/\bsurf(?:s|ing|ed)\b|\b(?:rides?|riding|rode|catch(?:es)?|caught) (?:the |a |an |that |this )?(?:\w+ ){0,3}waves?\b|\bstands? up on (?:the |her |his )?(?:surf)?board\b|\bdrops? into (?:a|the) (?:\w+ )?waves?\b|\bsurfs? (?:the|a|in|on|through)\b|সার্ফিং|ঢেউ(?:য়ের|ের|টার)? (?:উপর|ওপর|মাথায়|চূড়ায়)\S* (?:\S+ )?(?:চড়|চড়ে|দাঁড়|ভাস|ছুট)\S*|সার্ফ(?:বোর্ড)?\S* (?:\S+ )?(?:দাঁড়|চড়|কর)\S*/i), ok: (c) => SEA.test(c.all) || wet(c), is: () => ({ by: "feet", move: "glide", on: "wave" }), makes: (c) => ({ around: "afloat", surface: { kind: "breaker", mat: "water", grip: 0.3, A: HUGE.test(c.all) ? 6 : 2.4, L: 24, dir: 1 } }) },
  { re: re(/\b(?:ice[- ])?skat(?:es?|ing|ed)\b(?!board)|স্কেটিং|স্কেট (?:কর|পর|পায়)\S*|বরফের (?:উপর|ওপর) (?:\S+ )?(?:পিছলে|ঘুর|স্কেট)\S*/i), ok: (c) => ICE.test(c.all) || c.place === "rink", is: (c) => ({ by: "feet", move: re(/\bspin\w*|\btwirl\w*|\bpirouette|ঘুরপাক|পাক খা/i).test(c.part) ? "spin" : "glide", on: "ground" }), makes: () => ({ surface: { kind: "flat", mat: "ice", grip: 0.05 } }) },
  { re: re(/\b(?:skis|ski(?:ing|ed)?|snowboard\w*)\b(?! (?:resort|lift|jacket|mask|boots?))|স্কি (?:কর|নিয়ে|চড়)\S*|স্কিইং|স্নোবোর্ড\S*/i), ok: always, is: () => ({ by: "feet", move: "glide", on: "ground" }), makes: () => ({ surface: SLOPE("snow") }) },
  { re: re(/\b(?:sled(?:s|ges?|ding|ging)?|sleds|sledges?|toboggan\w*|sleighs?)\b|স্লেজ\S*/i), ok: (c) => SNOW.test(c.all) || HILL.test(c.all), is: () => ({ by: "seat", move: "slide", on: "sled" }), makes: () => ({ surface: SLOPE("snow") }) },
  { re: re(/\b(?:slides?|sliding|slid|rolls?|rolled|tumbles?) (?:\w+ )?down\b|(?:পিছলে|গড়িয়ে|হড়কে) (?:\S+ )?(?:নাম|পড়|যা|নেমে)\S*/i), ok: (c) => HILL.test(c.part) || HILL.test(c.all) && c.surface?.kind === "slope", is: () => ({ by: "back", move: "slide", on: "ground" }), makes: (c) => ({ surface: SLOPE(SNOW.test(c.all) ? "snow" : re(/\b(?:dunes?|sand)\b|বালি/i).test(c.all) ? "sand" : "earth") }) },
  // on a rope, on a wall
  { re: re(/\btight ?rope\b|\bhigh wire\b|\bslack ?line\b|\b(?:walks?|walking|crosses|balances?|balancing|steps?) (?:\w+ )?(?:on|along|across|over|onto) (?:the |a )?(?:\w+ )?(?:rope|wire|cable)\b|(?:দড়ি|তার)(?:র|ের|টার) (?:উপর|ওপর)\S* (?:দিয়ে )?(?:\S+ )?(?:হাঁট|হেঁট|দাঁড়|পার)\S*/i), ok: always, is: () => ({ by: "feet", move: "walk", on: "rope" }), makes: () => ({ surface: LINE }) },
  { re: re(/\b(?:hangs?|hanging|hung|dangl(?:es?|ing)|cling(?:s|ing)?|swings?|swinging)\b|ঝুল(?:ছে|তে|ে|ছেন|ে আছে|ল|ন্ত)\S*/i), ok: (c) => ROPE.test(c.part) || re(/\b(?:ledge|edge|cliff|branch|bar|rail(?:ing)?|roof|beam|window ?sill|bridge|helicopter|gutter|chandelier|rings?)\b|ডাল|কিনার|রেলিং|খাদ|ছাদ|জানালা|সেতু|রড/i).test(c.part), is: (c) => (re(/\bharness|\bclimbing rope|\bbungee|হার্নেস/i).test(c.part) || re(/\bbelow (?:him|her|them)\b/i).test(c.part) && ROPE.test(c.all) ? { by: "harness", move: "still", on: "rope" } : { by: "hands", move: "grip", on: ROPE.test(c.part) ? "rope" : re(/\bbranch|\btree|ডাল/i).test(c.part) ? "branch" : "edge", effort: 3 }), makes: (c) => (ROPE.test(c.part) ? { surface: c.surface?.kind === "wall" ? c.surface : HANGING } : undefined) },
  { re: re(/\b(?:climb(?:s|ing|ed)?|scal(?:es?|ing)|clambers?|shins?|abseils?|rappels?)\b|\b(?:goes|went|gets|runs|scrambles|hurries|inches|makes (?:his|her) way|pulls (?:him|her)self|halfway|high) up (?=(?:a|the) (?:\w+ )?(?:ladder|tree|rope|wall|cliff|pole|mast|palm|rock)\b)|(?:বেয়ে|চড়ে)\s(?:\S+\s){0,2}(?:ওঠ|উঠ|উঠে|নাম)\S*|(?:পাহাড়ে|গাছে|পর্বতে|মইয়ে|দেয়ালে)\s(?:\S+\s)?(?:চড়|ওঠ|উঠ)\S*/i), ok: (c) => WALLS.test(c.part) || HILL.test(c.part) || ROPE.test(c.part) || re(/\b(?:ladder|trees?|palm|pole|tower|walls?|mast|fence|peak|summit|crane|\w*pipe|balcony|scaffold\w*|gate|roof|window|chimney|building|statue|shelf|container|boulder|rocks?)\b|মই|গাছ|খুঁটি|দেয়াল|চূড়া/i).test(c.part) || c.surface?.kind === "wall",
    is: (c) => { const p = c.part; if (re(/\bladder\b|মই/i).test(p)) return { by: "hands+feet", move: "climb", on: "ladder" }; if (re(/\b(?:trees?|palm)\b|গাছ/i).test(p)) return { by: "hands+feet", move: "climb", on: "tree" }; if (WALLS.test(p) || c.surface?.kind === "wall" || re(/\b(?:walls?|tower)\b|দেয়াল/i).test(p)) return { by: "hands+feet", move: "climb", on: "wall" }; if (ROPE.test(p)) return { by: "hands+feet", move: "climb", on: "rope" }; if (HILL.test(p) || re(/\b(?:peak|summit)\b|চূড়া/i).test(p)) return { by: "feet", move: "walk", on: "ground", effort: 3 }; return { by: "hands+feet", move: "climb" }; },
    makes: (c) => { const p = c.part, mat = ICE.test(p) || SNOW.test(p) ? "ice" : "rock"; if (re(/\bladder\b|মই|\b(?:trees?|palm|pole|mast|fence)\b|গাছ|খুঁটি/i).test(p)) return undefined; if (WALLS.test(p) || re(/\b(?:walls?|tower)\b|দেয়াল/i).test(p)) return { surface: { ...STEEP, mat } }; if (c.surface?.kind === "wall") return undefined; if (ROPE.test(p)) return { surface: HANGING }; return HILL.test(p) || re(/\b(?:peak|summit)\b|চূড়া/i).test(p) ? { surface: { ...SLOPE(SNOW.test(c.all) ? "snow" : "rock"), grip: 0.6, from: [-8, -4], to: [8, 4] } } : undefined; } },
  // in water and where nothing has a weight
  { re: re(/\b(?:div(?:es?|ed|ing)|dove|plunges?|jumps?|jumped|leaps?|leapt|falls?|fell|thrown|slips?)\b.{0,30}?\b(?:in|into|under|off the (?:block|board|boat|pier|jetty|bridge|dock)s?|through the ice|overboard)\b|\b(?:falls?|fell|toss\w*|thrown|knocked|swept|flung) (?:out of|off|from) (?:his|her|their|the|a) (?:\w+ )?(?:boat|kayak|canoe|raft|ship|dinghy|board)\b|\bdiv(?:es?|ed|ing) (?:down|deep\w*|for (?:pearls|the))\b|(?:পানি|জল|নদী|পুকুর|সাগর|সমুদ্র|লেক|হ্রদ|খাল|দিঘি)\S*\s(?:\S+\s){0,2}(?:ঝাঁপ|লাফ|ডুব দ|পড়ে|পড়ে)\S*|ডুব দেয়/i), ok: (c) => (WATER.test(c.part) || c.around === "afloat" || c.place === "pool" || c.place === "sea" || re(/\boverboard\b|\b(?:off|out of|from) (?:his|her|their|the|a) (?:\w+ )?(?:block|pier|jetty|dock|boat|kayak|canoe|raft|ship|dinghy)|\bthrough the ice\b/i).test(c.part)) && !(GOALIE.test(c.part) && !WATER.test(c.part)), is: () => ({ by: "medium", move: "stroke", pitch: 140, effort: 2 }), makes: inWater, needs: "water" },
  { re: re(/\bdrown(?:s|ing|ed)?\b|\bstruggl\w+ (?:in|to stay above|against the (?:water|waves|current))|\bgoes under\b|\bgasps? for air\b|হাবুডুবু|ডুবে (?:যা|যাচ্ছ|মর)\S*|ডুবছে|তলিয়ে (?:যা|যাচ্ছ)\S*/i), ok: wet, is: () => ({ by: "medium", move: "kick", pitch: 12, effort: 3 }), makes: inWater, needs: "water" },
  { re: re(/\b(?:swims?|swam|swimming|snorkel\w*|freestyle|breast ?stroke|backstroke|scuba div\w+|treads? water)\b|সাঁতার (?:কাট|দি|দে|কেটে)\S*|সাঁতরা\S*|সাঁতরে/i), /* (in a picture somebody who swims is in water, named or not) */ ok: (c) => wet(c) || !c.told && !re(/\bswim\w* (?:in|through) (?:money|debt|work|cash|praise|\w+ tears)\b|\bhead (?:is )?swim/i).test(c.part), is: (c) => (re(/\btreads? water\b/i).test(c.part) ? { by: "medium", move: "still" } : re(/\bbackstroke\b|চিৎ সাঁতার/i).test(c.part) ? { by: "medium", move: "stroke", pitch: -84 } : { by: "medium", move: "stroke", pitch: 80, ...(re(/\b(?:rac\w+|fast|hard|sprint\w*|freestyle|desperate\w*)\b|জোরে|দ্রুত|প্রাণপণ/i).test(c.part) ? { effort: 3 as const } : {}) }), makes: inWater, needs: "water" },
  { re: re(/\b(?:wad(?:es?|ing|ed)|(?:ankle|knee|waist|chest|neck)[- ](?:deep|high)|up to (?:his|her|their) (?:ankles?|knees?|waists?|chests?|necks?|shoulders))\b|(?:হাঁটু|কোমর|বুক|গলা|গোড়ালি)\s?(?:সমান |অব্দি |পর্যন্ত )?(?:পানি|জল)\S*|(?:পানি|জল) (?:\S+ ){0,2}(?:হাঁটু|কোমর|বুক|গলা) (?:পর্যন্ত|অব্দি|সমান)/i), ok: (c) => WATER.test(c.part), is: (c) => ({ by: "feet", move: re(/\bstand|দাঁড়/i).test(c.part) ? "still" : "walk", on: "ground", effort: 2 }), makes: (c) => ({ around: "wade", deep: re(/\bankle|গোড়ালি/i).test(c.part) ? 0.12 : re(/\bwaist|কোমর/i).test(c.part) ? 0.95 : re(/\bchest|বুক/i).test(c.part) ? 1.2 : re(/\b(?:neck|shoulder)|গলা/i).test(c.part) ? 1.4 : 0.5 }), needs: "water" },
  { re: re(/\b(?:floats?|floating|floated|drifts?|drifting|drifted|hovers?|hovering|tumbles? through space)\b|\b(?:goes|on|does|during) (?:a |the |her |his )?spacewalk\b|\bspacewalks\b|ভাসছে\S*|ভাসে(?=\s|$|ন)|ভাসতে|ভেসে (?:থাক|বেড়া|আছ|চল|যা)\S*|ভাসমান/i), ok: (c) => c.around === "vacuum" || c.around === "weightless" || VOID.test(c.all) || !re(/\b(?:boat|raft|ship|leaf|bottle|canoe)\b|নৌকা|ভেলা|জাহাজ|লঞ্চ|পাতা/i).test(c.part) && (WATER.test(c.part) || c.around === "under" || c.around === "afloat"), is: (c) => ({ by: "medium", move: "still", pitch: c.around === "vacuum" || c.around === "weightless" || VOID.test(c.all) ? 14 : 8 }), makes: (c) => (c.around === "vacuum" || c.around === "weightless" ? undefined : VOID.test(c.all) ? { around: "vacuum" } : inWater(c)), needs: "water or space" },
  // hands, knees, head, back
  { re: re(/\bhand ?stands?\b|\bwalks? on (?:his|her|their) hands\b|\bupside down on (?:his|her) hands\b|হাতে ভর দিয়ে (?:\S+ )?(?:উল্টো|উল্টা)\S*|হাতের (?:উপর|ওপর) (?:ভর দিয়ে )?(?:উল্টো|উল্টা|দাঁড়|হাঁট)\S*/i), ok: always, is: (c) => ({ by: "hands", move: re(/\bwalks?\b|হাঁট/i).test(c.part) ? "walk" : "still", on: "ground", pitch: 180 }) },
  { re: re(/\bhead ?stands?\b|\bstand(?:s|ing) on (?:his|her) head\b|শীর্ষাসন|মাথার (?:উপর|ওপর) ভর/i), ok: always, is: () => ({ by: "head", move: "still", on: "ground", pitch: 180 }) },
  { re: re(/\bcrawl(?:s|ing|ed)?\b|হামাগুড়ি|হামা দি\S*/i), ok: always, is: () => ({ by: "hands+feet", move: "crawl", on: "ground" }) },
  { re: re(/\b(?:kneels?|kneeling|knelt|(?:falls?|drops?|gets?|fell|sinks?|down) (?:\w+ )?(?:to|on|onto) (?:his|her|their|one) knees?)\b|হাঁটু গেড়ে|হাঁটু মুড়ে|হাঁটু গেঁড়ে/i), ok: always, is: () => ({ by: "knees", move: "still", on: "ground", pitch: 0 }) },
  { re: re(/\b(?:face down|on (?:his|her) (?:stomach|belly))\b|উপুড় হয়ে/i), ok: always, is: () => ({ by: "belly", move: "still", on: "ground" }) },
  { re: re(/\b(?:lies|lying|lay|lays) (?:\w+ )?(?:(?:down )?on|flat|still|unconscious|awake|in)\b|\bon (?:his|her) back\b|শুয়ে (?:আছে|থাক|পড়|রয়েছে|আছেন)\S*|চিৎ হয়ে/i), ok: (c) => !re(/\blies in (?:wait|the|his|her) (?:way|heart|details?|fact|future)\b/i).test(c.part), is: () => ({ by: "back", move: "still", on: "ground" }) },
  { re: re(/\btrampolines?\b|ট্রাম্পোলিন\S*/i), ok: always, is: () => ({ by: "feet", move: "bounce", on: "trampoline" }), makes: () => ({ surface: { kind: "bounce", mat: "cloth", grip: 0.8, A: 1.4 } }) },
  { re: re(/\b(?:hops?|hopping|leaps?|leaping|bounds?|bounces?|bouncing|jumps?|jumping|skips?)\b|লাফ\S*/i), ok: (c) => c.around === "thin" || c.around === "mars", is: () => ({ by: "feet", move: "bounce", on: "ground" }) },
  { re: re(/\b(?:walks?|walking|steps?|strolls?|marches|strides?)\b|হাঁট\S*|হেঁটে/i), ok: (c) => c.around === "thin" || c.around === "mars" || c.around === "wade" || !!c.surface && c.surface.kind !== "flat" && c.surface.kind !== "wall" && c.surface.kind !== "rope", is: () => ({ by: "feet", move: "walk", on: "ground" }) },
  { re: re(/\b(?:runs?|running|ran|sprints?|races?)\b|দৌড়\S*|ছুট(?:ছে|ে)\S*/i), ok: (c) => c.around === "thin" || c.around === "mars" || c.around === "wade" || !!c.surface && c.surface.kind !== "flat" && c.surface.kind !== "wall" && c.surface.kind !== "rope", is: () => ({ by: "feet", move: "run", on: "ground" }) },
];
/** back on their own feet, on dry land */
const FALLS = re(/\b(?:falls?|fell|loses? (?:his|her|their) grip|lets? go)\b|হাত ফসকে|(?<![\u0980-\u09ff])পড়ে (?:যা|গে)\S*/i), BACK_ON_EARTH = re(/\bback (?:on earth|home)\b|পৃথিবীতে (?:ফি|নে|নাম)\S*/i), PUT_DOWN = re(/\b(?:puts?|sets?|lowers?|lets?) (?:\w+ ){1,3}down\b|(?:নামিয়ে) (?:দে|দি|রাখ)\S*/i), OUTSIDE = re(/\b(?:street|outside|outdoors|road|fresh air)\b|রাস্তা|বাইরে/i);
const LANDS = re(/\b(?:climbs?|gets?|comes?|steps?|crawls?|walks?|pulled|dragged|hauls?|swims?) (?:\w+ ){0,3}?(?:out of|from|out onto|onto|ashore|to|up on(?:to)?) (?:the |a )?(?:\w+ )?(?:water|pool|sea|river|shore|bank|beach|land|dock|jetty|surface of the ice|ledge|deck)\b|\b(?:pulls?|drags?|hauls?|lifts?|heaves?) (?:him|her|them|the \w+|\w+)(?:self|selves)? (?:out|up|onto|ashore|to safety)\b|\bout of the (?:water|pool|river|sea|lake|waves)\b|\bon (?:dry land|solid ground|firm ground)(?: again)?\b|\breach(?:es|ed)? (?:the |dry )?(?:\w+ )?(?:shore|land|bank|top|summit|beach|ledge|ground)\b|\blands? (?:on|safely|softly|gently|in)\b|\bstands? up\b|\bgets? up\b|\bgets? to (?:his|her|their) feet\b|(?:পানি|জল|নদী|পুকুর|সাগর|সমুদ্র) থেকে (?:\S+ )?(?:উঠ|ওঠ|উঠে|তুল|তোল|টেনে)\S*|(?:তীরে|পাড়ে|কূলে|ঘাটে|কিনারে|মাটিতে|চূড়ায়|ডাঙায়) (?:\S+ )?(?:ওঠ|উঠ|উঠে|নাম|নেমে|পৌঁছ|পা রা)\S*|উঠে দাঁড়া\S*/i);
const SURFACES = re(/\b(?:(?:comes?|swims?|rises?|shoots?|kicks?|floats?) (?:back )?up (?:to|for)|breaks? (?:the |through the )surface|reach(?:es)? the surface|surfaces(?= |$)|heads? (?:is |comes? )?above (?:the )?water)\b|(?:পানি|জল)ের (?:উপর|ওপর)\S* (?:\S+ )?(?:ওঠ|উঠ|ভেসে|মাথা)\S*|ভেসে ওঠ\S*|ভেসে উঠ\S*/i);
const GOES_DOWN = re(/\b(?:sinks?|dives?|swims?|descends?|goes) (?:\w+ )?(?:down|deeper|under|below|to the bottom)\b|(?:পানি|জল|সাগর|সমুদ্র|নদী)(?:র|ের) (?:নিচে|নীচে|তলায়|গভীরে|অতলে)/i);

// ───────────── what comes at them ─────────────
const S4 = "(?:\\S+\\s){0,4}?";
const FRONT_WAVE = re(new RegExp(`\\btsunami\\b|\\btidal wave\\b|\\bwall of water\\b|\\b(?:huge|giant|massive|enormous|towering|monster|great) waves? (?:\\w+ ){0,3}(?:crash\\w*|hits?|sweeps?|rush\\w*|com(?:es|ing)|rolls?|smash\\w*|races?|approach\\w*|swallow\\w*)|সুনামি|জলোচ্ছ্বাস|(?:বিশাল|বিরাট|দৈত্যাকার|প্রকাণ্ড|পাহাড়সমান) ঢেউ\\S* ${S4}(?:ছুট|আছড়|ধেয়|আস|গ্রাস|ভাসি|এগি)\\S*`, "i"));
const PULLS_BACK = re(/\b(?:sea|water|ocean|tide) (?:\w+ )?(?:pulls?|draws?|goes|rolls?|sucks?|is sucked|retreats?|recedes?|drains?)(?: (?:back|away|out|far))?\b|(?:সমুদ্র|সাগর|পানি|জল)\S* (?:\S+ ){0,2}(?:পিছিয়ে|পিছিয়ে|সরে|নেমে) (?:যা|গে|গিয়ে)\S*/i);
const FLOOD = re(/\b(?:flood ?water|flood)s? (?:\w+ )?(?:rush\w*|pours?|ris\w+|sweeps?|enters?|fills?|swallow\w*|surg\w*|hits?)|\bflash flood\b|\bdam (?:breaks?|bursts?|broke|gives way)\b|\bwater (?:\w+ )?(?:rushes|pours|bursts|gushes|surges|is rising|rises|keeps rising|fills)(?: (?:in|into|through|over|fast))?\b|\brising water\b|(?:বন্যার|বানের) (?:পানি|জল)\S* (?:\S+ ){0,3}(?:ঢুক|বাড়|ছুট|তোড়|আস|ওঠ|উঠ|ঢোক)\S*|বাঁধ\S* (?:\S+ )?(?:ভেঙে|ভেঙ্গে|ভাঙ)\S*|(?:পানি|জল)\S* (?:হু হু করে|হুড়মুড়|তোড়ে|দ্রুত|হুহু) ?\S*/i);
const CURRENT = re(/\b(?:current|river|stream|water|waves?) (?:\w+ )?(?:pulls?|carr(?:y|ies)|drags?|sweeps?|tugs?) (?:\w+ ){0,3}(?:away|down|under|out|along|him|her|them)\b|\bswept away\b|স্রোতে? (?:\S+ ){0,2}(?:টান|ভাসি|ভেসে|নিয়ে)\S*|স্রোতের টানে/i);
const BLAST = re(/\bexplo(?:des?|ded|ding|sions?)\b|\bblows? up\b|\bbl(?:ew|own) up\b|\b(?:bomb|grenade|gas cylinder|mine) (?:goes|went) off\b|\bdetonat\w+|বিস্ফোরণ\S*|বিস্ফোরিত|বোমা\S* (?:\S+ )?ফাট\S*|সিলিন্ডার\S* (?:\S+ )?ফাট\S*/i);
const ERUPTS = re(/\b(?:volcano|lava|magma|crater)\b.{0,60}\b(?:erupt\w*|bursts?|shoots?|spews?|explodes?)\b|\berupt(?:s|ion|ing|ed)\b(?=.{0,40}(?:volcano|lava|ash|magma|$))|(?:আগ্নেয়গিরি|লাভা)\S* (?:\S+ ){0,4}(?:ফাট|ফেটে|অগ্ন্যুৎপাত|বেরি|ছিটকে|উদ্গীরণ)\S*|অগ্ন্যুৎপাত/i);
const QUAKE = re(/\bearthquake\b|\b(?:the )?(?:ground|earth|\w*room|building|floor|house|walls?|city|bridge|tunnel|school|office|kitchen|hut|tower|shelves|windows|everything) (?:\w+ )?(?:shakes?|shaking|trembles?|trembling|rocks violently|quakes|starts? to shake)\b|\baftershock\b|ভূমিকম্প\S*|(?:মাটি|ঘর|মেঝে|বিল্ডিং|ভবন|দালান|বাড়ি|দেয়াল)\S* (?:\S+ ){0,2}(?:কাঁপ|কেঁপে|দুল|দুলে)\S*/i);
const FIRE = re(/\b(?:(?:is|are|catch\w*|caught|set|sets|goes|on) (?:\w+ )?(?:on fire|fire|ablaze)|on fire|in flames|(?:goes|go|went) up in flames|flames? (?:\w+ ){0,3}(?:rise|leap|lick|come|burst|shoot|spread|engulf|swallow|climb|pour)\w*|fire (?:\w+ )?(?:spreads?|rages?|burns?|grows?|breaks? out|engulfs?|roars?)|(?:house|building|forest|car|bus|shop|hut|boat|ship|factory|barn|market|slum|train|truck|tree|kitchen|room|curtains?)\b.{0,20}\b(?:burns?|burning|blazing)|burning (?:\w+ )?(?:house|building|forest|car|bus|shop|hut|boat|ship|factory|barn|market|truck|tree|room))\b|আগুন\S* (?:\S+ ){0,2}(?:লাগ|লেগ|ধর|ধরে|জ্বল|ছড়|দাউদাউ|গ্রাস)\S*|দাউদাউ|জ্বলন্ত (?:বাড়ি|ঘর|দোকান|বাস|গাড়ি|কারখানা|বস্তি)|(?:বাড়ি|ঘর|দোকান|বাস|গাড়ি|কারখানা|বস্তি|বন)\S* (?:\S+ )?(?:পুড়ছে|পুড়ে|জ্বলছে)/i);
const FIRE_OUT = re(/\bfire (?:is |goes |has gone )(?:out|put out|under control|over)\b|\b(?:puts?|putting) (?:\w+ ){0,3}out\b|\bextinguish\w+|আগুন\S* (?:\S+ )?(?:নিভ|নেভা|নেভে|নিয়ন্ত্রণ)\S*/i);
const SMALL_FIRE = re(/\b(?:camp ?fire|bon ?fire|candle|stove|fireplace|torch|lantern|matches|match)\b|চুলা|উনুন|মোমবাতি|প্রদীপ|মশাল|ক্যাম্পফায়ার/i);
const GALE = re(/\b(?:hurricane|tornado|twister|cyclone|blizzard|gale|sand ?storm|dust ?storm)\b|\bstorm (?:\w+ )?(?:hits|rages|rips|tears|breaks loose|howls)\b|\b(?:strong|fierce|howling|violent|mighty|icy|terrible) winds?\b|\bwinds? (?:\w+ )?(?:howls?|roars?|tears?|rips?|blows? (?:hard|him|her|them|the))\b|ঘূর্ণিঝড়|টর্নেডো|কালবৈশাখী|তুষারঝড়|ধূলিঝড়|বালুঝড়|ঝড় (?:\S+ )?(?:ওঠ|উঠে|উঠল|শুরু|আঘাত|বইছে|বয়ে)\S*|ঝড়ো (?:হাওয়া|বাতাস)|(?:প্রবল|প্রচণ্ড|তীব্র) (?:বাতাস|হাওয়া|ঝড়)/i);
const SLIDE = re(/\b(?:avalanche|land ?slide|mud ?slide|rock ?fall)\b|তুষারধস|তুষারধ্বস|ভূমিধস|পাহাড়ি ঢল|(?:বরফ|মাটি|পাথর|পাহাড়)(?:ের|র)? ?ধস\S*|পাহাড় ?ধস\S*|পাহাড় ধসে/i);
const LIFTOFF = re(/\brocket\b.{0,40}\b(?:lifts? off|launch(?:es|ed|ing)|blasts? off|takes? off|roars? (?:up|into)|rises?|soars?|ignites?|engines? (?:fire|ignite|roar)\w*)\b|\b(?:lift ?off|blast ?off)\b|রকেট\S* (?:\S+ ){0,4}(?:উৎক্ষেপণ|উড়ে|উড়ল|ওঠে|উঠে|ছুটে|ছোটে)\S*/i), STRIKES = re(/\blightning (?:\w+ )?(?:strikes?|hits?|struck)\b|বজ্রপাত|বাজ পড়\S*/i), ATTRACTS = re(/\b(?:magnet|black hole|whirlpool|vortex)\b.{0,40}\b(?:pulls?|sucks?|drags?|attracts?|draws?)\b|(?:চুম্বক|কৃষ্ণগহ্বর|ঘূর্ণিপাক)\S* (?:\S+ ){0,3}(?:টান|টেনে|গিল)\S*/i);

/** what a scene shows that is bigger or smaller than people: Bangla words for the sizes of world/scale.ts, and a few of its own */
const BIG_BN: [RegExp, string][] = [[/তিমি/, "whale"], [/হাঙর|হাঙ্গর/, "shark"], [/হাতি/, "elephant"], [/ডাইনোসর/, "trex"], [/রকেট/, "rocket"], [/জাহাজ/, "ship"], [/পিঁপড়া|পিঁপড়া|পিঁপড়ে|পিঁপড়ে/, "ant"], [/আগ্নেয়গিরি|আগ্নেয়গিরি/, "volcano"], [/জিরাফ/, "giraffe"], [/ট্রেন/, "train"], [/বাতিঘর/, "lighthouse"], [/গগনচুম্বী|আকাশছোঁয়া|আকাশছোঁয়া/, "skyscraper"], [/পরমাণু/, "atom"], [/(?:রক্ত|দেহ)?কোষ/, "cell"], [/গ্রহ(?!ণ)/, "planet"]];
const HERO = /\b(whale|shark|elephant|trex|t-?rex|dinosaur|dragon|giant robot|giant|rocket|ship|ant|volcano|giraffe|train|lighthouse|skyscraper|castle|crane|helicopter|plane|atom|cell|planet|mosque|tower|bee|mouse)s?\b/gi;
const OWN_SIZE: Record<string, number> = { dinosaur: 5, "t-rex": 4, trex: 4, dragon: 9, "giant robot": 30, giant: 12 };
/** what a script can see burning, blowing up or standing there without having listed it: where it stands, metres */
const MARKS: [RegExp, string, number][] = [
  [re(/\b(?:three|two|four|multi)[- ]store?y\b|\b(?:building|tower|apartment|flats?)\b|ভবন|বিল্ডিং|দালান|তলা বাড়ি/i), "building", 12], [re(/\b(?:house|home|cottage|barn)\b|বাড়ি|বাসা(?!য়)/i), "house", 6], [re(/\bhuts?\b|\bslum\b|কুঁড়ে|বস্তি|ঝুপড়ি/i), "hut", 3.2], [re(/\b(?:factory|warehouse)\b|কারখানা|গুদাম/i), "factory", 10], [re(/\b(?:shop|store|market)\b|দোকান|বাজার/i), "shop", 3.5],
  [re(/\bforest\b|\btrees?\b|জঙ্গল|বনে|গাছ/i), "tree", 8], [re(/\bcar\b|গাড়ি/i), "car", 1.5], [re(/\bbus\b|(?<![\u0980-\u09ff])বাস(?=\s|ে|টা|ের)/i), "bus", 3.2], [re(/\btruck\b|ট্রাক/i), "truck", 3], [re(/\bship\b|জাহাজ/i), "ship", 20], [re(/\bboat\b|নৌকা/i), "boat", 1.2], [re(/\bvolcano\b|আগ্নেয়গিরি/i), "volcano", 60], [re(/\b(?:mountain|hill)s?\b|পাহাড়/i), "mountain", 60],
  [re(/\b(?:gas )?cylinder\b|সিলিন্ডার/i), "gas cylinder", 0.9], [re(/\b(?:bomb|grenade)\b|বোমা|গ্রেনেড/i), "bomb", 0.3], [re(/\brocket\b|রকেট/i), "rocket", 40], [re(/\bcurtains?\b|পর্দা/i), "curtain", 2.2], [re(/\b(?:barrel|drum|tank)\b|ড্রাম|ট্যাংক/i), "barrel", 0.9], [re(/\bengine\b|ইঞ্জিন/i), "engine", 1], [re(/\bpots?\b|\bpans?\b|\bstove\b|চুলা|কড়াই/i), "stove", 0.8], [re(/\bplane\b|বিমান|প্লেন/i), "plane", 8],
];

const PARTS = re(/[,–—:]|\s(?:আর|এবং|তারপর|এরপর|কিন্তু)\s|\s(?:and|then|while|but|as)\s/gi), PRONOUN = re(/(?<![\u0980-\u09ff])(?:সে|তিনি)(?=\s|$)|\b(?:he|she)\b/i), ALL = re(/\b(?:they|both|the two|all of them|everyone|everybody)\b|দুজন|দুইজন|(?<![\u0980-\u09ff])(?:তারা|ওরা|সবাই)/i);
/** the thing in the picture is what floats, falls or sinks, not a person */
const A_THING = re(/^\s*(?:the |a |an |his |her |their )?(?:\w+ )?(?:ship|boat|bottle|ball|wrench|book|leaf|leaves|stone|glass|bag|box|letter|phone|kite|rain|snow|water|sun|moon|curtain|plane|rocket|price|market|car|feather|paper|balloon|lantern|debris|wreck)s?\b|^\s*(?:\S+\s)?(?:জাহাজ|নৌকা|বোতল|বল|পাতা|পাথর|গ্লাস|বই|ব্যাগ|চিঠি|ঘুড়ি|বৃষ্টি|সূর্য|গাড়ি|দাম|কাগজ|বেলুন|লঞ্চ|ধ্বংসাবশেষ)(?=টা|টি|গুলো|\s|ে|র)/i);

const AROUND_OF: Record<string, Around> = { under_water: "under", space: "vacuum", moon: "thin", mars: "mars" };
const SURFACE_OF: Record<string, SurfaceFact> = {
  sea: { kind: "waves", mat: "water", grip: 0.2, A: 0.5, L: 12 }, desert: { kind: "dunes", mat: "sand", grip: 0.5, A: 2.5, L: 30 }, rink: { kind: "flat", mat: "ice", grip: 0.05 }, moon: { kind: "flat", mat: "rock", grip: 0.7 }, mars: { kind: "flat", mat: "sand", grip: 0.7 }, snow: { kind: "flat", mat: "snow", grip: 0.4 },
};
/** a place that keeps nobody's swimming: everybody in it is dry */
const DRY: Around = "air";
const copy = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
export const NO_WORLD: WorldScene = { around: DRY, start: {}, end: {}, forces: [], after: [], unsure: [], told: false };

/**
 * One scene. `lines`: its own pictures and its narrator's words, each picture once (the ledger's reading). `place`: the
 * writer's words for where it is. `moved`: somewhere else than the scene before. `who`: the people some words name, in order.
 */
export function readWorld(o: { lines: { text: string; told: boolean }[]; place: string; moved: boolean; prev?: WorldScene; present: string[]; who: (text: string) => Hit[]; riding: ReadonlySet<string>; /** on a vehicle as the scene opens */ rode?: ReadonlySet<string> }): WorldScene {
  const texts = o.lines.map((l) => ({ ...l, text: literal(l.text) })), seen = texts.filter((l) => !l.told).map((l) => l.text).join(". "), all = texts.map((l) => l.text).join(". "), was = o.prev ?? NO_WORLD;
  const named = placeWord(o.place, true), shown = placeWord(seen) ?? placeWord(all), place = BACK_ON_EARTH.test(all) ? undefined : named && !(named.key === "beach" && shown?.key === "sea") ? named : shown ?? (o.moved ? undefined : was.place);
  // somewhere else: what was true there stays there
  const home = BACK_ON_EARTH.test(all) && /^(?:vacuum|thin|mars|weightless)$/.test(was.around), stays = !home && (!o.moved || !!place && place.key === was.place?.key), now: WorldScene = { ...(place ? { place } : {}), around: DRY, start: stays ? copy(was.end) : {}, end: stays ? copy(was.end) : {}, forces: [], after: [], unsure: [], told: !!shown || !!named && !stays };
  if (stays) { now.around = was.around; if (was.deep) now.deep = was.deep; if (was.surface) now.surface = copy(was.surface); }
  const sudden = place && place.key !== was.place?.key;
  if (place && (sudden || !stays)) { now.around = AROUND_OF[place.key] ?? (place.key === "sea" || place.key === "pool" ? "afloat" : place.key === "station_space" && (G0.test(all) || VOID.test(`${o.place} ${all}`) && !re(/\b(?:rocket|launch)\b|রকেট/i).test(`${o.place} ${all}`)) ? "weightless" : DRY); if (SURFACE_OF[place.key]) now.surface = copy(SURFACE_OF[place.key]); else if (now.around === "under") delete now.surface; }
  else if (!stays && G0.test(all)) now.around = "weightless";
  if (now.around === DRY && G0.test(all)) { now.around = place && place.is.shell !== "cabin" && place.is.shell !== "room" ? "vacuum" : "weightless"; now.told = true; }
  if (now.around === "smoke" && OUTSIDE.test(`${o.place} ${seen}`)) now.around = DRY;
  if (SMOKE.test(all) && now.around === DRY) { now.around = "smoke"; now.told = true; }
  // the ground, where the words shape it: a sea with waves, stairs somebody is on, a deck, dunes
  const ground = (s: SurfaceFact) => { now.surface = s; now.told = true; };
  if (WAVES.test(seen) && SEA.test(`${o.place} ${all}`) && now.around !== "under") ground({ kind: "waves", mat: "water", grip: 0.2, A: HUGE.test(seen) ? 2.5 : 0.7, L: HUGE.test(seen) ? 30 : 14 }), now.around = now.around === DRY && place?.key !== "beach" ? "afloat" : now.around;
  if (re(/\b(?:on|across|along) (?:the |a |its )?(?:\w+ )?(?:deck|raft)\b|\bship's deck\b|\bthe deck\b(?=.*\b(?:ship|sea|sails?|captain|boat|waves|storm)\b)|(?:জাহাজ|লঞ্চ|ট্রলার|ফেরি)ের (?:ডেক|ছাদ|পাটাতন)\S*|(?<![\u0980-\u09ff])ডেকে(?=\s|$|[,।])|ভেলা(?:য়|র উপর|র ওপর)/i).test(`${o.place}. ${all}`) && !re(/\bdeck of cards|\bon the deck of the house/i).test(all)) { ground({ kind: "deck", mat: "wood", grip: 0.7, A: re(/\b(?:storm\w*|rough|huge|pitch\w*|rolls?)\b|ঝড়|উত্তাল|দুল/i).test(all) ? 1.2 : 0.25, L: 24 }); if (now.surface?.kind === "deck" && now.around === DRY) now.around = "afloat"; }
  if (re(/\b(?:climbs?|runs?|walks?|goes|comes?|falls?|races|hurries|sits?|stands?|tiptoes|carries|stops?) (?:\w+ ){0,4}(?:stairs|staircase|stairway|steps)\b|\b(?:up|down|on) the (?:\w+ )?(?:stairs|steps|staircase|stairway|stairwell)\b|সিঁড়ি(?:তে| দিয়ে| বেয়ে| ভেঙে|র (?:উপর|ওপর|ধাপ)\S*)/i).test(all)) ground({ kind: "steps", mat: "stone", grip: 0.8, L: 0.3, from: [-2.5, 0], to: [2.5, 2.8] });

  // ── who is carried by what ──
  let last: string | undefined; const total = Math.max(1, texts.length); const open = new Set<string>();
  const set = (w: string, f: SupportFact | null, first: boolean) => { if (o.riding.has(w)) return; if (first && !open.has(w) && !o.rode?.has(w)) { if (f) now.start[w] = f; else delete now.start[w]; } open.add(w); if (f) now.end[w] = f; else delete now.end[w]; now.told = true; };
  texts.forEach(({ text, told }, li) => {
    const hits = o.who(text), cuts = [0]; let subject: string[] = [];
    for (const m of text.matchAll(PARTS)) if (!hits.some((p) => Math.abs(p.end - m.index!) < 2 && hits.some((q) => q !== p && Math.abs(q.at - m.index! - m[0].length) < 2))) cuts.push(m.index! + m[0].length);
    cuts.push(text.length);
    for (let c = 0; c < cuts.length - 1; c++) {
      const part = text.slice(cuts[c], cuts[c + 1]); if (part.trim().length < 3) continue;
      const ppl = hits.filter((p) => p.at >= cuts[c] && p.at < cuts[c + 1]).map((p) => ({ ...p, at: p.at - cuts[c], end: p.end - cuts[c] })), bn = /[ঀ-৿]/.test(part);
      const nom = ppl.filter((p) => p.how === "" && (bn || !/\b(?:to|behind|at|for|with|of|after|from|beside|near|past|toward|towards|against|over|on|and saves|saves|sees|carries|carrying|lifts|pulls|drags|holds|catches|hauls) (?:the |little |old )?$/i.test(part.slice(0, p.at))));
      if (nom.length) subject = nom.map((p) => p.id); else if (ALL.test(part)) subject = o.present.slice(); else if (PRONOUN.test(part) && !subject.length && last) subject = [last];
      const owners = /parachute|প্যারাসুট/i.test(part) ? ppl.filter((p) => p.how === "of").map((p) => p.id) : [], who = owners.length ? owners : subject.length ? subject : last && !A_THING.test(part) && !nom.length && !ppl.length && c > 0 ? [last] : told && o.present.length === 1 && !A_THING.test(part) ? o.present : [], first = li === 0 || !open.size;
      const ctx: Ctx = { part, all: `${o.place}. ${all}`, told, around: now.around, ...(place ? { place: place.key } : {}), ...(now.surface ? { surface: now.surface } : {}) };
      if (nom.length) last = nom[nom.length - 1].id;
      if (A_THING.test(part) && !nom.length) continue;
      // out of the water, down on the ground
      if (now.around === "under" && SURFACES.test(part)) { now.around = "afloat"; now.told = true; for (const w of who) set(w, { by: "medium", move: "still", pitch: 8 }, false); continue; }
      if (now.around === "afloat" && GOES_DOWN.test(part) && WATER.test(part)) { now.around = "under"; now.told = true; }
      if (LANDS.test(part) && who.some((w) => now.end[w]) && !WALLS.test(part)) { for (const w of who) if (now.end[w]) { const s = now.end[w]; if (!open.has(w)) { open.add(w); now.start[w] = s; } delete now.end[w]; now.told = true; } continue; }
      if (PUT_DOWN.test(part)) { const held = ppl.filter((p) => now.end[p.id]?.by === "person"); if (held.length) { for (const p of held) set(p.id, null, false); continue; } }
      // whoever falls lets go of what held them
      if (FALLS.test(part)) for (const w of who) if (/^(?:hands|hands\+feet|harness|person)$/.test(now.end[w]?.by ?? "")) set(w, null, false);
      for (const way of CARRIED) {
        const m = part.match(way.re); if (!m) continue; if (!way.ok(ctx)) { if (way.needs && !GOALIE.test(part) && who.length && !(way.needs === "water" && re(/\b(?:jumps?|leaps?|falls?|slips?|thrown|floats?|drifts?)\b|ভাস|ভেসে|পড়/i).test(m[0])) && !/ভেলা|নৌকা|\braft|\bboat/i.test(part)) now.unsure.push(way.needs); continue; }
        const f = way.is(ctx, m);
        // on somebody's shoulders, in somebody's arms: two people, one of them on the ground
        if (!f) {
          const owner = ppl.find((p) => p.how === "of") ?? (re(/\bpiggy ?back on\b|\brides? on\b/i).test(part) ? ppl.find((p) => !nom.includes(p)) : undefined), given = ppl.find((p) => p.how === "to"), obj = !bn ? ppl.find((p) => !nom.includes(p)) : undefined, carries = re(/\b(?:carr\w+|lifts?|takes?|hoists?|puts?|swings?|holds?)\b|(?:তুলে|নিয়ে|নেয়|নেন|তোলে|তোলেন|রেখে|কর)/i).test(part);
          const up = owner && nom.length && owner.id !== nom[0].id ? nom[0].id : given?.id ?? (carries ? obj?.id : undefined), under = owner && owner.id !== up ? owner.id : up ? (nom[0]?.id !== up ? nom[0]?.id : undefined) ?? subject.find((w) => w !== up) ?? last : undefined;
          if (up && under && up !== under) { set(up, { by: "person", move: "still", on: under }, first); break; } continue;
        }
        // a sentence with nobody in it says what is there, not who does it
        const makes = way.makes?.(ctx); if (!who.length && !told && !makes) continue;
        if (makes) { if (makes.around) { now.around = makes.around; if (makes.deep) now.deep = makes.deep; else if (makes.around !== "wade") delete now.deep; } if (makes.surface) now.surface = copy(makes.surface); now.told = true; }
        const chain = who.length > 1 && nom.length > 1 && !re(/^\s*(?:আর|ও|এবং|,|and|&)?\s*$/i).test(part.slice(nom[0].end, nom[1].at)) ? [nom[0].id] : who;
        for (const w of chain) set(w, copy(f), first && li / total < 0.5);
        break;
      }
    }
  });
  // in a place without a ground everybody floats, whoever the words forgot
  if (now.around === "under" || now.around === "vacuum" || now.around === "weightless") for (const w of o.present) for (const s of [now.start, now.end]) if (!s[w] && !o.riding.has(w) && place?.key !== "submarine") s[w] = { by: "medium", move: "still", pitch: now.around === "under" ? 8 : 14 };
  for (const s of [now.start, now.end]) for (const w of Object.keys(s)) if (o.riding.has(w) || (now.around === DRY || now.around === "smoke" || now.around === "wade" && s === now.end) && s[w].by === "medium") delete s[w];

  // ── what comes at them ──
  texts.forEach(({ text }, i) => {
    const at = Math.round(Math.min(0.7, 0.12 + (i / total) * 0.7) * 100) / 100, d = Math.round((1 - at) * 100) / 100, put = (f: Omit<ForceFact, "at" | "d"> & { at?: number; d?: number }) => { if (!now.forces.some((x) => x.kind === f.kind && x.shape === f.shape)) { now.forces.push({ at, d, ...f }); now.told = true; } };
    const rider = Object.values(now.end).some((s) => s.on === "wave" || s.on === "board"), carries: Force["carries"] = { medium: "water", surface: { kind: "waves", mat: "water", A: 0.8, L: 10 } };
    if (PULLS_BACK.test(text) && SEA.test(`${o.place} ${all}`) && !rider) put({ kind: "pull", shape: "front", src: "left", size: 2, power: 1, speed: 3 });
    if (FRONT_WAVE.test(text) && !rider) put({ kind: "flow", shape: "front", src: "left", size: re(/\btaller than|houses?|পাহাড়|বাড়ির/i).test(text) ? 9 : 6, power: 3, speed: 9, warns: Math.min(0.2, at), carries: { ...carries, debris: ["planks", "leaves"] } });
    else if (FLOOD.test(text)) put({ kind: "flow", shape: "front", src: "left", size: 1.1, power: 2, speed: 3, carries });
    else if (CURRENT.test(text) && WATER.test(all)) put({ kind: "flow", shape: "everywhere", src: "left", size: 1, power: 2, speed: 2 });
    if (SLIDE.test(text)) put({ kind: "flow", shape: "front", src: "left", size: 5, power: 3, speed: 15, warns: Math.min(0.15, at), carries: { debris: [re(/\bavalanche|তুষার/i).test(text) ? "snow" : re(/\bmud/i).test(text) ? "mud" : "rock"] } });
    if (ERUPTS.test(text)) { put({ kind: "burst", shape: "point", src: "volcano", size: 20, power: 3, carries: { debris: ["rock", "ash"] } }); put({ kind: "shake", shape: "everywhere", src: "below", size: 1, power: 1 }); }
    else if (BLAST.test(text) && !re(/\b(?:crowd|audience|applause|laughter|stadium|colou?rs?|flavou?rs?|sales)\b.{0,12}explo|\bexplo\w+ (?:in|with|into) (?:laughter|joy|applause|colou?r|cheers|anger|rage)|(?:রাগে|হাসিতে|আনন্দে)\s\S*বিস্ফোর/i).test(text)) put({ kind: "burst", shape: "point", src: text, size: 4, power: 3, carries: { debris: ["splinters"] } });
    if (QUAKE.test(text)) put({ kind: "shake", shape: "everywhere", src: "below", size: 1, power: re(/\b(?:violent\w*|terrible|massive|collaps\w*)\b|প্রচণ্ড|ভয়াবহ|ধসে/i).test(text) ? 3 : 2 });
    if (FIRE.test(text) && !FIRE_OUT.test(text)) { const small = SMALL_FIRE.test(text) && !re(/\b(?:spread\w*|curtain|house|catch\w*)\b|ছড়|বাড়ি|ঘরে আগুন/i).test(text); put({ kind: "heat", shape: "point", src: text, size: small ? 0.6 : 3, power: small ? 1 : 2 }); if (!small) put({ kind: "spread", shape: "point", src: text, size: 5, power: 2 }); }
    if (GALE.test(text)) put({ kind: "wind", shape: "everywhere", src: "left", size: 1, power: re(/\b(?:hurricane|tornado|twister|cyclone|blizzard|violent)\b|ঘূর্ণিঝড়|টর্নেডো|প্রচণ্ড|তুষারঝড়/i).test(text) ? 3 : 2, speed: 25 });
    if (LIFTOFF.test(text)) { put({ kind: "push", shape: "cone", src: "rocket", size: 12, power: 3 }); put({ kind: "shake", shape: "everywhere", src: "below", size: 1, power: 1 }); }
    if (STRIKES.test(text)) put({ kind: "light", shape: "point", src: "sky", size: 6, power: 3, d: 0.08 });
    if (ATTRACTS.test(text)) put({ kind: "pull", shape: "point", src: text, size: 4, power: 2 });
  });
  // what burned before goes on burning here until the words put it out
  if (stays) for (const f of was.after) if (!now.forces.some((x) => x.kind === f.kind) && !(f.kind !== "flow" && FIRE_OUT.test(all))) now.forces.unshift({ ...f, at: 0, d: 1, warns: undefined });
  now.after = now.forces.filter((f) => (f.kind === "heat" || f.kind === "spread") && !FIRE_OUT.test(all) || f.kind === "flow" && f.shape === "front" && f.carries?.medium === "water").map((f) => ({ ...f, at: 0, d: 1 }));
  // a flood that came is water they stand in, from then on
  if (stays && was.after.some((f) => f.kind === "flow") && now.around === DRY) { now.around = "wade"; now.deep = Math.min(1, was.after.find((f) => f.kind === "flow")!.size * 0.45); now.forces = now.forces.filter((f) => f.kind !== "flow" || f.at > 0); }

  // ── how big ──
  const sizes = [...seen.matchAll(HERO)].map((m) => ({ what: m[1].toLowerCase(), h: OWN_SIZE[m[1].toLowerCase()] ?? sizeOf(m[1]) })), bnSizes = BIG_BN.filter(([r]) => re(r).test(seen)).map(([, what]) => ({ what, h: OWN_SIZE[what] ?? sizeOf(what) }));
  const hero = [...sizes, ...bnSizes].filter((x): x is { what: string; h: number } => !!x.h).sort((a, b) => Math.abs(Math.log(b.h / 1.7)) - Math.abs(Math.log(a.h / 1.7)))[0]; if (hero) { now.hero = hero; now.told = true; }
  return now;
}

// ───────────── the block ─────────────
const AIR = MEDIUMS.air, G_FREE: Medium = { ...MEDIUMS.air, g: 0, tempo: 0.7 };
function mediumOf(w: Pick<WorldScene, "around" | "deep" | "place">, night: boolean): Mediums | undefined {
  const water = (y: number): Mediums => ({ base: { ...AIR }, parts: [{ kind: "water", region: "below", y }] });
  switch (w.around) {
    case "under": return { base: { ...MEDIUMS.water, ...(night ? { see: 7 } : {}) } };
    case "afloat": return water(0); case "wade": return water(w.deep ?? 0.5);
    case "vacuum": return { base: { ...MEDIUMS.vacuum } }; case "weightless": return { base: { ...G_FREE } };
    case "thin": return { base: { ...MEDIUMS.thin } }; case "mars": return { base: { ...MEDIUMS.thin, g: 3.7 } }; case "smoke": return { base: { ...MEDIUMS.smoke } };
  }
  return undefined;
}
const aroundOf = (m: MediumKind): Around => (m === "water" ? "under" : m === "vacuum" ? "vacuum" : m === "thin" ? "thin" : m === "smoke" ? "smoke" : "air");
/** true when the story's own words leave room for what the AI adds: it may never go against them */
const free = (w: WorldScene) => !w.told && w.around === DRY && !w.place;
/**
 * What the AI may add needs a word of the picture that agrees (two answers, not one): "he fights the wild river" and an AI
 * that says water. Alone, neither changes anything; and what the ledger read is never replaced.
 */
const AGREES: Partial<Record<string, RegExp>> = {
  water: WATER, vacuum: re(/\b(?:space\w*|orbit|stars|astronaut)\b|মহাকাশ|মহাশূন্য|নভোচারী/i), thin: re(/\b(?:moon|mars|lunar|martian)\b|চাঁদে|মঙ্গলে|মঙ্গল গ্রহ/i), smoke: re(/\bsmok\w+|ধোঁয়া/i),
  waves: SEA, breaker: re(/\b(?:wave|surf\w*)\b|ঢেউ|সার্ফ/i), slope: HILL, wall: re(/\b(?:cliff|walls?|rock|climb\w*)\b|দেয়াল|পাহাড়|খাদ/i), rope: ROPE, deck: re(/\b(?:deck|ship|raft|boat)\b|ডেক|জাহাজ|ভেলা/i), dunes: re(/\b(?:sand|dunes?|desert)\b|বালি|মরু/i), steps: re(/\b(?:stairs?|steps|staircase|stairwell)\b|সিঁড়ি/i), bounce: re(/\b(?:trampoline|mattress|bouncy)\b|ট্রাম্পোলিন/i),
  shake: re(/\b(?:shak\w+|trembl\w+|quake|rattl\w+)\b|কাঁপ|ভূমিকম্প/i), burst: re(/\b(?:explo\w+|blast|bomb)\b|বিস্ফোর|বোমা/i), flow: re(/\b(?:flood\w*|waves?|river|current|avalanche|mud|lava|tsunami)\b|বন্যা|স্রোত|ঢেউ|ধস|সুনামি|লাভা/i), wind: re(/\b(?:wind(?!ow)\w*|storm|gale|hurricane|blizzard|tornado|cyclone)\b|ঝড়|বাতাস|হাওয়া/i), heat: re(/\b(?:on fire|flames?|burn\w*|blaz\w+|lava)\b|আগুন|পুড়ছে|জ্বলছে/i),
};
const CARRY: Partial<Record<WorldSupport["by"], RegExp>> = { "hands+feet": re(/\b(?:climb\w*|crawl\w*|scrambl\w*|cliff|ladder|tunnel)\b|বেয়ে|হামাগুড়ি|মই|সুড়ঙ্গ/i), hands: re(/\b(?:hang\w*|grab\w*|grip\w*|cling\w*|dangl\w*|swing\w*|ledge)\b|ঝুল|আঁকড়ে/i), none: re(/\b(?:fall\w*|fell|leap\w*|jump\w*|plung\w*|plummet\w*|tumbl\w*)\b|পড়ে যা|লাফ|ঝাঁপ/i), harness: re(/\b(?:harness|parachut\w*|bungee|rope)\b|দড়ি|প্যারাসুট/i), belly: re(/\b(?:crawl\w*|lies|lying|squeez\w*|board|stomach|belly)\b|শুয়ে|উপুড়/i) };
const FORCE_IS: Partial<Record<Force["kind"], Omit<ForceFact, "kind" | "src" | "at" | "d">>> = { shake: { shape: "everywhere", size: 1, power: 2 }, burst: { shape: "point", size: 4, power: 3 }, flow: { shape: "front", size: 1.5, power: 2, speed: 4 }, wind: { shape: "everywhere", size: 1, power: 2, speed: 18 }, heat: { shape: "point", size: 3, power: 2 } };
const GROUND_IS: Partial<Record<WorldSurface["kind"], SurfaceFact>> = { waves: { kind: "waves", mat: "water", grip: 0.2, A: 0.6, L: 14 }, breaker: { kind: "breaker", mat: "water", grip: 0.3, A: 2.4, L: 24, dir: 1 }, slope: SLOPE("earth"), wall: STEEP, rope: LINE, deck: { kind: "deck", mat: "wood", grip: 0.7, A: 0.25, L: 24 }, dunes: SURFACE_OF.desert, steps: { kind: "steps", mat: "stone", grip: 0.8, L: 0.3, from: [-2.5, 0], to: [2.5, 2.8] }, bounce: { kind: "bounce", mat: "cloth", grip: 0.8, A: 1.4 } };

type AnyShot = Shot & { world?: unknown; [k: string]: unknown };
type Pieces = { id: string; what: string }[];
const SHAPE_OF: Record<string, Formation["shape"]> = { rows: "rows", lanes: "column", line: "queue", ring: "ring", scatter: "scatter", cluster: "scatter" };
/** a crowd of the old kind as a formation: the same people, in metres behind the actors. One that rides a deck or is made of cars stays what it is */
function formationOf(c: Crowd): Formation | null {
  if (c.kind === "vehicles" || /^on\(/.test(String(c.region ?? ""))) return null;
  const seated = /^sit|kneel|mixed/.test(c.posture ?? ""), behind = !/front|near/.test(String(c.region ?? "")), left = /left/.test(String(c.region ?? "")), right = /right/.test(String(c.region ?? ""));
  return { id: c.id, of: c.pool || c.kind, n: Math.max(1, Math.round(c.count)), shape: seated && c.count > 14 ? "tiers" : SHAPE_OF[c.formation ?? "cluster"] ?? "scatter", area: [right ? 1 : -7, behind ? -9 : 1.5, left ? -1 : 7, behind ? -3 : 3], faces: behind ? "camera" : "away", does: (c.keys ?? []).slice(0, 8).map((k) => ({ t: k.t, act: k.state })), vary: 2 };
}
const wordsIn = (what: string) => what.toLowerCase().split(/[^\p{L}\p{M}]+/u).filter((x) => x.length > 2 && !/^(?:the|and|with|big|old|new|red|blue|green|white|black|tall|small|large|little|wooden|metal|steel|long|own|for|its|his|her|two|three|made|fire)$/.test(x));
/** the thing on the set some words name as what burns, blows up or pulls */
function onSet(src: string, pieces: Pieces): string | undefined {
  const t = src.toLowerCase(), marks = MARKS.filter(([r]) => r.test(src)).map(([, what]) => what);
  return pieces.map((p) => { const own = wordsIn(`${p.id.replace(/[-_]/g, " ").replace(/\d+$/, "")} ${p.what}`); const at = Math.min(...own.map((w) => { const i = t.search(new RegExp(/[ঀ-৿]/.test(w) ? w : `\\b${w}s?\\b`, "i")); return i < 0 ? Infinity : i; }), marks.some((m) => own.includes(m) || own.includes(m.split(" ").pop()!)) ? 0 : Infinity); return { id: p.id, at, helps: /\b(?:hose|extinguisher|bucket|ladder)\b/i.test(`${p.id} ${p.what}`) }; }).filter((x) => x.at < Infinity && !x.helps).sort((a, b) => a.at - b.at)[0]?.id;
}
const SAY = {
  en: { source: (n: number, k: string) => `Scene ${n}: ${k} needs something it comes from, and nothing in the picture is it. Name the thing (a house, a car, a stove) and it will be shown.`, half: (n: number, k: string) => `Scene ${n}: it was not clear that this happens in ${k}, so everybody stays on dry ground. Say where it happens ("in the river") to see it.`, tiny: (n: number, k: string) => `Scene ${n}: ${k} is far smaller than a person; the two cannot be seen in one picture yet.`, k: { heat: "the fire", burst: "the explosion", pull: "the pull" } as Record<string, string> },
  bn: { source: (n: number, k: string) => `দৃশ্য ${n}: ${k} কোথা থেকে আসছে, ছবিতে সেটা নেই। জিনিসটার নাম লিখলে (বাড়ি, গাড়ি, চুলা) দেখানো যাবে।`, half: (n: number, _k: string) => `দৃশ্য ${n}: ঘটনাটা পানিতে কি না বোঝা যায়নি, তাই সবাই শুকনো মাটিতে আছে। কোথায় ঘটছে লিখলে ("নদীতে") দেখানো যাবে।`, tiny: (n: number, k: string) => `দৃশ্য ${n}: ${k} মানুষের চেয়ে অনেক ছোট; দুটো এখনো এক ছবিতে দেখানো যায় না।`, k: { heat: "আগুনটা", burst: "বিস্ফোরণটা", pull: "টানটা" } as Record<string, string> },
};

/**
 * Writes the world into every shot and leaves one truth in it: what `world` says, no older field says too (`water`, `gravity`,
 * `crowds`, a `setMotion` that rocks the same deck, a flame of the same fire). The ledger decides; the AI's answer only fills what
 * the script left open. `gaps`: what cannot be shown, in words for the customer, before anything is paid.
 */
export function applyWorld(staging: Staging, ledger: Ledger, t: SceneTimeline, ai?: WorldAnswer): { staging: Staging; gaps: string[] } {
  const scenes = ledger?.scenes; if (!Array.isArray(scenes) || !scenes.length || !Array.isArray(staging?.shots)) return { staging, gaps: [] };
  const gaps: string[] = [], say = SAY[t.language === "bn" ? "bn" : "en"], people = new Set((t.characters ?? []).map((c) => c.id)), things: Pieces = (t.things ?? []).map((x) => ({ id: x.id, what: x.what ?? "" }));
  const shots = staging.shots.map((shot0, i) => {
    const led = scenes[i]?.world; if (!led) return shot0;
    const shot = { ...shot0 } as AnyShot, set = staging.sets[shot.set ?? 0], rec = (set as { recipe?: { id?: string } } | undefined)?.recipe?.id, bare = bareOf(rec), told = ai?.find((a) => a.scene === i + 1);
    const w: WorldScene = copy(led), block: WorldBlock = {}, onStage = Object.keys(shot.actors ?? {}).filter((x) => people.has(x) || things.some((y) => y.id === x));
    const pieces: Pieces = [...(set?.pieces ?? []).map((p) => { const q = p as { id: string; kind?: string; thing?: string; build?: string }; const b = (t as { builds?: { id: string; name?: string; what?: string }[] }).builds?.find((x) => x.id === q.build); return { id: q.id, what: `${q.kind === "built" || q.kind === "thing" ? "" : q.kind ?? ""} ${b?.what ?? b?.name ?? ""} ${things.find((x) => x.id === (q.thing ?? q.id))?.what ?? ""}` }; }), ...things.filter((x) => shot.actors?.[x.id] || ((shot.props ?? []) as unknown as { thing?: string; id?: string }[]).some((p) => p.thing === x.id || p.id === x.id))];
    // ── the AI may add where the script is silent, from the closed lists only
    if (told) {
      const seen = literal(t.scenes[i]?.shot ?? ""), yes = (k: string | undefined) => !!k && !!AGREES[k]?.test(seen);
      if (w.around === DRY && !GOALIE.test(seen) && yes(told.medium)) w.around = told.medium === "water" ? ((told.support ?? []).some((s) => s.by === "medium") ? "afloat" : DRY) : aroundOf(told.medium!);
      if (!w.surface && told.surface && GROUND_IS[told.surface] && yes(told.surface)) w.surface = copy(GROUND_IS[told.surface]!);
      for (const s of told.support ?? []) {
        if (!onStage.includes(s.who) || !people.has(s.who) || w.start[s.who] || w.end[s.who]) continue;
        const rests = /^(?:knees|back|belly|person)$/.test(s.by) && free(led) && (s.by !== "person" || !!s.on && onStage.includes(s.on) && s.on !== s.who);
        if (rests || s.by === "medium" && /^(?:under|afloat|vacuum|weightless)$/.test(w.around) || CARRY[s.by]?.test(seen)) { w.start[s.who] = { by: s.by, move: s.move ?? "still", ...(s.on ? { on: s.on } : {}) }; w.end[s.who] = copy(w.start[s.who]); }
      }
      const f = told.force && FORCE_IS[told.force]; if (f && yes(told.force) && !w.forces.some((x) => x.kind === told.force) && !FIRE_OUT.test(seen)) w.forces.push({ kind: told.force!, ...f, at: 0.2, d: 0.8, src: told.force === "shake" ? "below" : /^(?:left|right|sky|below)$/.test(told.from ?? "") ? told.from! : f.shape === "point" ? seen : "left" });
      if (w.around !== DRY && w.around !== led.around) w.unsure = [];
    }
    // ── the place
    const is: Bare | undefined = w.place?.is ?? bare, night = !!is?.night || set?.light === "night";
    if (is) block.place = { shell: is.shell, ground: is.ground, horizon: { kind: is.horizon, at: 0.45 }, marks: [], fill: [], ...(night ? { night: true } : {}) };
    const medium = mediumOf(w, night); if (medium) block.medium = medium;
    const waterAt = w.around === "afloat" ? 0 : w.around === "wade" ? w.deep ?? 0.5 : undefined;
    if (w.surface) block.surfaces = [{ id: "ground", ...w.surface }];
    // ── who is carried by what: the old way first, the new one from where the words change it
    const ground = w.surface, supports: WorldSupport[] = [], kindNow: MediumKind = w.around === "under" || w.around === "afloat" ? "water" : w.around === "vacuum" || w.around === "weightless" ? "vacuum" : "air";
    const make = (who: string, f: SupportFact, at: number): WorldSupport => ({ who, t: at, by: f.by, ...(f.on ? { on: f.on === "wave" || f.on === "board" || f.on === "ground" || f.on === "rope" && ground?.kind === "rope" || f.on === "wall" && ground?.kind === "wall" ? (ground ? "ground" : undefined) : f.on } : {}), turn: { pitch: f.pitch ?? turnFor(f.by, f.move, kindNow) }, move: f.move, ...(f.effort !== undefined ? { effort: f.effort } : {}) });
    for (const who of new Set([...Object.keys(w.start), ...Object.keys(w.end)])) {
      if (!onStage.includes(who)) continue; const a = w.start[who], b = w.end[who], same = JSON.stringify(a) === JSON.stringify(b);
      if (a) supports.push(make(who, a, 0)); else if (b) supports.push({ who, t: 0, by: "feet", turn: { pitch: 0 }, move: "still" });
      if (!same) supports.push(b ? make(who, b, 0.45) : { who, t: 0.6, by: "feet", turn: { pitch: 0 }, move: "still" });
    }
    for (const s of supports) if (s.on === undefined) delete s.on;
    if (supports.length) block.supports = supports;
    // ── what comes at them, each from its own source or not at all
    const forces: Force[] = [], missing = new Set<string>(); let fireOn: string | undefined, blastOn: string | undefined;
    for (const f of w.forces) {
      let from: Force["from"] | undefined;
      if (/^(?:left|right|sky|below)$/.test(f.src)) from = f.src;
      else {
        const hit = onSet(f.src, pieces);
        if (hit && !people.has(hit)) from = hit;
        else { const mark = MARKS.find(([r]) => r.test(f.src)); if (mark && !(set?.place === "room" && mark[2] > 2.5 && !/kitchen|room|curtain/i.test(f.src))) { block.place ??= { shell: set?.place === "room" ? "room" : "open", ground: "earth", horizon: { kind: set?.place === "room" ? "wall" : "sky", at: 0.45 }, marks: [], fill: [] }; const had = block.place.marks.find((m) => m.what === mark[1]) ?? { what: mark[1], at: [3.2 + mark[2] * 0.25, -4 - mark[2] * 0.7] as [number, number], h: mark[2] }; if (!block.place.marks.includes(had)) block.place.marks.push(had); from = [had.at[0], had.h * 0.4, had.at[1]]; } }
      }
      if (from === undefined && set?.place === "room" && f.kind !== "pull" && (/\b(?:room|kitchen|home)\b|ঘর/i.test(f.src) || MARKS.some(([r, , h]) => h > 2.5 && r.test(f.src)))) from = [2.4, 0.4, -1.6];
      if (from === undefined) { missing.add(f.kind === "spread" ? "heat" : f.kind); continue; }
      if (f.kind === "heat") fireOn = String(from); if (f.kind === "burst") blastOn = String(from);
      forces.push({ id: `${f.kind}${forces.length + 1}`, t: f.at, d: f.d, kind: f.kind, from, shape: f.shape, size: f.size, power: f.power, ...(f.speed ? { speed: f.speed } : {}), ...(f.warns ? { warns: f.warns } : {}), ...(f.carries ? { carries: f.carries } : {}) });
    }
    if (forces.length) block.forces = forces.slice(0, 6);
    for (const k of missing) gaps.push(say.source(i + 1, say.k[k] ?? k)); if (w.unsure.length) gaps.push(say.half(i + 1, w.unsure[0]));
    // ── how big the picture is
    if (!w.hero && told?.size && free(w) && told.size >= 2 && told.size <= 60) block.scale = { m: told.size, far: 200, ...(onStage[0] ? { ref: onStage[0] } : {}) };
    if (w.hero) { const { what, h } = w.hero, ref = onStage.find((x) => people.has(x)), hit = onSet(what, pieces); if (h < 0.02 && ref) gaps.push(say.tiny(i + 1, what)); else block.scale = { m: Math.max(h < 1.7 ? h * 4 : h * 1.35, h < 1.7 ? 1e-9 : 5), far: Math.max(200, h * 8), hero: hit ?? what, ...(ref ? { ref } : {}) }; }

    // ── one truth: what the block says, the older fields no longer say ──
    if (shot.water !== undefined) { const wetWords = WATER.test(literal(`${t.scenes[i]?.shot ?? ""} ${t.scenes[i]?.place?.detail ?? ""} ${t.scenes[i]?.voiceover ?? ""}`)); if (!block.medium && (wetWords || shot.travel) && !(w.surface?.kind === "waves") ) { const level = (shot.water as { level?: unknown }).level, y = typeof level === "number" ? level * 3 : Array.isArray(level) ? level.map((k) => ({ ...(k as object), v: Number((k as { v?: number }).v ?? 0) * 3 })) : 0.3; block.medium = { base: { ...AIR }, parts: [{ kind: "water", region: "below", y: y as never }] }; } delete shot.water; }
    else if (waterAt !== undefined && !block.medium) block.medium = mediumOf(w, night);
    if (shot.gravity !== undefined) { const g = shot.gravity as { magnitude?: number }; if (!block.medium && typeof g.magnitude === "number" && g.magnitude <= 0.05) block.medium = { base: { ...G_FREE } }; delete shot.gravity; }
    if (Array.isArray(shot.crowds) && shot.crowds.length) { const kept: Crowd[] = [], made: Formation[] = []; for (const c of shot.crowds as Crowd[]) { const f = formationOf(c); if (f) made.push(f); else kept.push(c); } if (made.length) block.formations = made.slice(0, 4); if (kept.length) shot.crowds = kept; else delete shot.crowds; }
    if (shot.setMotion && !shot.routine && (w.surface?.kind === "deck" || forces.some((f) => f.kind === "shake"))) delete shot.setMotion;
    if (Array.isArray(shot.vfx) && (fireOn || blastOn || missing.size)) { const gone = new Set([...(fireOn || missing.has("heat") ? ["fire", "smoke"] : []), ...(blastOn || missing.has("burst") ? ["burst"] : [])]), left = (shot.vfx as { kind: string }[]).filter((v) => !gone.has(v.kind)); if (left.length) (shot as { vfx?: unknown }).vfx = left; else delete (shot as { vfx?: unknown }).vfx; }
    if (forces.some((f) => f.kind === "light" && f.from === "sky") && Array.isArray(shot.vfx)) (shot as { vfx?: unknown }).vfx = (shot.vfx as { kind: string }[]).filter((v) => v.kind !== "lightning");
    // no rain in space, no wind under the sea
    if (/^(?:under|vacuum|thin|mars|weightless)$/.test(w.around)) { delete shot.weather; delete shot.weatherIntensity; }
    // a swimmer's depth of the old kind goes with the old water
    if (block.medium || supports.some((s) => s.by === "medium")) shot.actors = Object.fromEntries(Object.entries(shot.actors ?? {}).map(([id, keys]) => [id, keys.map((k) => { const { depth: _d, swim: _s, float: _f, ...rest } = k as typeof k & { depth?: unknown; swim?: unknown; float?: unknown }; void _d; void _s; void _f; return rest as typeof k; })]));
    if (Object.keys(block).length) shot.world = block; else delete shot.world;
    return shot as Shot;
  });
  return { staging: { ...staging, shots }, gaps: [...new Set(gaps)] };
}
