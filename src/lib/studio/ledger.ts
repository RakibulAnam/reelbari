import type { SceneTimeline } from "../../remotion/schema";
import { headingOf, placeWord, spotOf } from "../../remotion/place/words";
import { readWorld, type WorldScene } from "./worldwords";

/**
 * The memory of the story. It reads the approved script from the first scene to the last, once, with no AI, and
 * keeps what is true in each scene: who sits on which vehicle and who drives it, whether it moves, who holds what,
 * what has changed on somebody's body and what the weather is. A thing stays true until the script changes it:
 * whoever got on a rickshaw is on it in every later shot until they get off. The stage takes this as fact
 * (ledger-stage.ts); the Director may add to it and never go against it. Pure data, Bangla and English.
 *
 * HOW TO USE IT
 *   const L = readLedger(timeline)      once, before any staging; the same timeline always gives the same ledger
 *   L.rides                             false: the story has no vehicle with somebody on it
 *   L.scenes[i].start / .end            what is true as scene i opens and closes (State); `end` of i is `start` of i + 1
 *   L.scenes[i].events                  what happens in between, in the order of the words (Ev): play these, invent none
 *   L.scenes[i].moving / .parked        vehicle ids under way (the one in front first) / standing here; `.roadside`: people passed
 *   L.scenes[i].world                   where they are and what surrounds, carries and hits them (worldwords.ts): it goes on
 *                                       being true from scene to scene until the words change it or the story goes elsewhere
 *   ridesOn(state, who), roleOn(vehicle, who), aboardOf(vehicle)      who is on what, and who drives
 *   namedIn(text, cast), thingNamed(text, things)                     the people and the thing some words are about
 *   realWeather(text, names)            weather the words really have (a name or a figure of speech is none)
 * A new kind of vehicle is a line in VEH, a new verb a word in its pattern (BOARD, ALIGHT, ...). A new kind of fact is a
 * field of State, an Ev that changes it, and a story in scripts/check-storystate.ts. Where things are DRAWN is not
 * decided here: cameras, sizes and spots belong to ledger-stage.ts (ridePlans, rideCams) and acts.ts.
 */
export type VKind = "rickshaw" | "cycle" | "motorbike" | "cng" | "car" | "bus" | "truck" | "train" | "boat" | "launch" | "plane";
export type Role = "drive" | "ride";
export type Vehicle = { id: string; kind: VKind; moving: boolean; broken?: boolean; driver?: string; riders: string[]; /** whose it is, when the words say so ("তুহিনের সাইকেল") */ owner?: string; /** standing where the scene is */ here: boolean; /** got on, and off with the next picture */ set?: boolean };
export type State = { vehicles: Record<string, Vehicle>; /** thing → who has it in their hands */ holds: Record<string, string>; body: Record<string, string[]>; /** got off, or stayed behind: nobody puts them on a vehicle again without a word for it */ afoot: string[] };
export type Ev =
  | { do: "board" | "alight"; who: string; v: string; role?: Role }
  | { do: "start" | "stop"; v: string }
  | { do: "give"; who: string; to: string; thing: string }
  | { do: "take" | "drop" | "put"; who: string; thing: string }
  | { do: "body"; who: string; what: string; on: boolean };
export type Weather = "rain" | "storm" | "fog" | "snow" | "dust" | "leaves" | "wind";
export type SceneState = {
  start: State; events: Ev[]; end: State;
  /** the vehicles under way in this shot, the one in front first (`halt`: it comes to a stop before the shot ends) */
  moving: string[]; halt?: boolean;
  /** the vehicles that stand here */
  parked: string[];
  /** seen from the moving vehicle, by the road */
  roadside: string[];
  /** the world round the people: medium, ground, support, forces, scale (worldwords.ts applyWorld writes it into the shot) */
  world?: WorldScene;
};
export type Ledger = { scenes: SceneState[]; /** the story has somebody on a vehicle at all */ rides: boolean };

// ───────────── words ─────────────
/** ড় and য় come as one letter or as two: both sides are written one way */
export const nfc = (s: string) => s.normalize("NFC");
const re = (r: RegExp) => new RegExp(nfc(r.source), r.flags);
const B = "\\u0980-\\u09ff";
const esc = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const KIN = nfc("চাচা|চাচি|চাচী|মামা|মামি|মামী|খালা|খালু|ফুপু|দাদা|দাদি|দাদী|দাদু|নানা|নানি|নানী|ভাইয়া|ভাই|আপা|আপু|দিদি|বোন|মা|বাবা|আব্বা|আম্মা|আম্মু|কাকা|কাকু|মাসি|মিয়া|সাহেব|স্যার|ম্যাডাম|বেগম|বুড়ি|বুড়ো|কাকি|ছোট|বড়");
const KIN_WORD = new RegExp(`^(?:${KIN}|uncle|aunt|auntie|grandpa|grandma|grandfather|grandmother|brother|sister|mr|mrs|miss|old|little|the)$`, "i");
/** a figure of speech: nothing in it happens */
const SIMILE = re(/(?:\S+\s+){1,3}(?:মতো|মতন|ন্যায়)(?=\s|$)|(?:^|\s)যেন\s[^।,]*|ঝড়ো?\s*(?:গতি|বেগ)\S*|ঝড়ের\s*(?:গতি|বেগ)\S*|\b(?:like|as if|as though)\b[^.,;]*|\bas \w+ as\b[^.,;]*/gi);

const VEH: [VKind, RegExp][] = [
  ["cng", re(/সিএনজি|অটো\s?রিকশা|অটোরিক্সা|(?<![\u0980-\u09ff])অটো(?=টা|তে|র|য়|\s|$|,)|ইজি\s?বাইক|\bcng\b|\bauto-?\s?rickshaws?\b|\btuk-?\s?tuks?\b/gi)],
  ["motorbike", re(/মোটর\s?সাইকেল|মোটর\s?বাইক|(?<![\u0980-\u09ff])বাইক|স্কুটার|স্কুটি|\bmotor-?\s?(?:bike|cycle)s?\b|\bscooters?\b/gi)],
  ["rickshaw", re(/রিকশা|রিক্সা|\brickshaws?\b/gi)],
  ["cycle", re(/সাইকেল|\b(?:bi)?cycle\b|\bbikes?\b/gi)],
  ["bus", re(/মাইক্রোবাস|মিনিবাস|(?<![\u0980-\u09ff])বাস(?=(?:টা|টি|টার|টির|টায়|টাতে|টিতে|ের|ে|েই|ও)?(?![\u0980-\u09ff]))|\b(?:mini|micro)?bus\b/gi)],
  ["truck", re(/ট্রাক|\btruck\b|\blorry\b/gi)],
  ["train", re(/ট্রেন|রেলগাড়ি|\btrain\b/gi)],
  ["boat", re(/নৌকা|ডিঙি|ট্রলার|\b(?:row|rowing |wooden )?boat\b|\bcanoe\b|\bdinghy\b/gi)],
  ["launch", re(/লঞ্চ|(?<![\u0980-\u09ff])ফেরি(?=তে|টা|র|\s|$)|\bferry\b|\bsteamer\b/gi)],
  ["plane", re(/প্লেন|উড়োজাহাজ|\b(?:air|aero)?plane\b/gi)],
  ["car", re(/(?<![\u0980-\u09ff])গাড়ি|ট্যাক্সি|প্রাইভেট\s?কার|\bcar\b|\btaxi\b|\bjeep\b/gi)],
];
/** a picture of one, a toy, a paper one, or the place where they stop */
const NOT_BEFORE = re(/(?:কাগজের|খেলনা|ছবিতে|গরুর|ঘোড়ার|মহিষের|ঠেলা|\btoy|\bpaper|\bmodel|\bpicture of an?|\bmiss(?:es|ed)? the)\s*$/i);
const NOT_AFTER = re(/^(?:\s?(?:স্ট্যান্ড|স্টপেজ|স্টপ|স্টেশন|টার্মিনাল|ডিপো|ঘাট|চালক|ওয়ালা)|(?:র|ের|টার)\s(?:টিকিট|শব্দ|হর্ন|ভাড়া|ছবি|চাবি|লাইন|ছাউনি|টার্মিনাল|ডিপো|গ্যারেজ)|[\s-](?:stop|station|stand|ticket|fare|horn|driver|park|key|puller|crash|shelter|depot|terminal|terminus|shed|garage|dock|yard|house|platform|timetable|queue|sign|lane|port|wash|dealer|showroom|track|pass|conductor|dispatcher)s?\b)/i);
const DRIVERS = re(/রিকশা\s?ওয়ালা|রিকশা\s?চালক|চালক|ড্রাইভার|(?<![\u0980-\u09ff])মাঝি|\b(?:rickshaw |bus |taxi )?(?:puller|driver)\b|\bboatman\b/i);

type VHit = { kind: VKind; at: number; end: number; how: "in" | "of" | "from" | "behind" | "beside" | ""; generic: boolean; owner?: string };
type PHit = { id: string; at: number; end: number; how: "" | "of" | "to" };
type Person = { id: string; name: string; gender?: string };

const BOARD = re(/(?:উঠে|ওঠে|উঠছে|উঠছেন|ওঠেন|উঠল|উঠলো|উঠলেন|উঠেছে|উঠেছেন|চড়ে বস|চড়েন|চড়ল|চড়লেন|চাপে|চেপে বস|চাপল)(?=\s|$|[,।]|েন|ে|ল)|\b(?:gets?|got|climb(?:s|ed)?|hop(?:s|ped)?|jump(?:s|ed)?|step(?:s|ped)?|scrambles?)\s+(?:back\s+|up\s+|quickly\s+)?(?:on|onto|in|into|aboard|up behind|on behind)\b|\bboard(?:s|ed)?\b|\bmounts?\b|\b(?:takes|took|catches|caught)\s+(?:a|the)\b/i);
const SEATED = re(/বসে(?:\s|$|,|।)|বসা(?:\s|$)|বসেছে|বসেছিল|চড়ে(?:\s|$)|চেপে(?:\s|$)|যাচ্ছে|যাচ্ছেন|(?:য়|ে|তে) করে|\b(?:sits?|sitting|seated|sat|rides?|riding|rode|is|are|travell?(?:s|ing)|aboard|passenger)\b/i);
const PILLION = re(/পেছনে|পিছনে|পেছনের|পিছনের|ক্যারিয়ার|\bbehind\b|\bon the back\b|\bcarrier\b|\bpillion\b|\bbackseat\b|\bback seat\b|\bback of\b/i);
const DRIVE = re(/চালিয়ে|চালা(?:য়|ন|চ্ছে|চ্ছেন|চ্ছিল|তে|ল|লো|লেন|িয়ে)|প্যাডেল|টানছে|টানেন|টানে(?=\s|$|,)|রিকশা টান|বৈঠা|(?:নৌকা|ডিঙি)\S*\s(?:\S+\s)?(?:বায়|বাই|বেয়ে)|(?:সাইকেল|বাইক|গাড়ি|রিকশা|সিএনজি|নৌকা)(?:টা|টি)?\s(?:নিয়ে|ছুটি|ঘুরিয়ে)|\bdriv(?:es?|ing)\b|\bdrove\b|\bpedall?(?:s|ing|ed)?\b|\brow(?:s|ing|ed)\b|\bsteer(?:s|ing)?\b|\bcycles\b|\bcycling\b|\b(?:pull(?:s|ing|ed)?|haul(?:s|ing|ed)?) (?:the|an?|his|her|their|its) (?:[\w-]+ ){0,3}(?:rickshaw|cart|van|carriage)\b|\b(?:fl(?:y|ies|ying|own)|flew|pilot(?:s|ing|ed)?|sail(?:s|ing|ed)?|captain(?:s|ing|ed)?|navigat(?:es?|ing|ed)|punt(?:s|ing|ed)?) (?:the|an?|his|her|their|its) (?:[\w-]+ ){0,3}(?:(?:aero|air)?planes?|helicopter|jet|boat|launch|ferry|ship|yacht|trawler|dinghy)\b|টেনে (?:নি|যা|চল)\S*|হাল ধর\S*|(?:রিকশা|ভ্যান)\S* (?:হ্যান্ডেল|হাতল)\S* ধর\S*|(?:উড়োজাহাজ|বিমান|হেলিকপ্টার|প্লেন)\S* (?:\S+ )?(?:উড়াচ্ছ|ওড়াচ্ছ|ওড়া|উড়া)\S*|\brid(?:es|ing) (?:his|her|the|a|their|an old)\b|\brode (?:his|her|the|a)\b|\bat the wheel\b|\bpaddl(?:es|ing)\b/i);
const LEARNS = re(/চালাতে\s+(?:শেখ|শিখ|পারে না|জানে না|চায়)|\blearn(?:s|ing)? to\b|\bwants? to\b|\btr(?:ies|ying) to (?:get|board|climb)\b|(?:উঠতে|চড়তে|নামতে)\s+(?:চায়|পারে না|দেয় না)|\bcan(?:not|'t)\b|\bmiss(?:es|ed) (?:the|his|her)\b/i);
const ALIGHT = re(/(?:থেকে|হতে)\s+(?:\S+\s+){0,3}(?:নাম(?!ে এক)|নেমে|লাফি)|\b(?:gets?|got|climb(?:s|ed)?|step(?:s|ped)?|jump(?:s|ed)?|hop(?:s|ped)?)\s+(?:down|off|out)\b|\bdismounts?\b|\balights?\b|\bleaves the (?:bus|train|rickshaw|car|boat)\b/i);
/** into the water, off a boat: nobody stays in the seat they fell out of */
const OVERBOARD = re(/\boverboard\b|\b(?:falls?|fell|jumps?|leaps?|dives?|toss\w*|thrown|knocked|swept|flung|slips?) (?:\w+ ){0,2}(?:into|in) (?:the )?(?:\w+ )?(?:water|sea|ocean|river|lake|waves)\b|\b(?:falls?|fell|toss\w*|thrown|knocked|swept|flung|dives?) (?:out of|off|from) (?:his|her|their|the|a) (?:\w+ )?(?:boat|kayak|canoe|raft|ship)\b|(?:পানি|জল|নদী|সাগর|সমুদ্র|হ্রদ)(?:তে|ে)\s(?:\S+\s){0,2}(?:ঝাঁপ|লাফ|পড়ে|পড়ে)/i);
const ALIGHT_BARE = re(/(?<!(?:বৃষ্টি|অন্ধকার|সন্ধ্যা|রাত)\s(?:\S+\s)?)(?:(?<![\u0980-\u09ff])নেমে(?=\s|,|$)|(?<![\u0980-\u09ff])নামে(?:ন)?(?=$|[,।])|নামল)/);
const WAS_DRIVING = re(/চালাচ্ছিল|\bwas (?:driving|riding|pedall?ing)\b/i), WITH_IT = re(/(?:সাইকেল|বাইক|স্কুটার)(?:টা|টি)?\s(?:নিয়ে|ধরে)|\bwith (?:his|her|a|the) (?:bi)?(?:cycle|bike|motorbike|scooter)\b/i);
const HALTED = re(/ঝুলে পড়া চেইন|চেইন\S*\sমাটিতে|থেমে (?:আছে|থাকে|রয়েছে)|থামা(?:\s|$)|থামানো|দাঁড়িয়ে (?:আছে|থাকে)(?!ন)|দাঁড় করা|পার্ক করা|চেইন\S*\s(?:\S+\s)?(?:পড়|ছিঁড়|খুল|ছেঁড়)|ছেঁড়া চেইন|পাংচার|বিকল|নষ্ট হয়ে|চাকা\S*\s(?:ফে|খুলে|বসে)|\bparked\b|\bstands? (?:still|by|at|beside|waiting|empty)\b|\bis stopped\b|\bhas stopped\b|\bbroken down\b|\bat a standstill\b|\bstuck\b|\bwaiting (?:at|by|for passengers)\b/i);
const BROKEN = re(/ঝুলে পড়া চেইন|চেইন\S*\sমাটিতে|চেইন\S*\s(?:\S+\s)?(?:পড়|ছিঁড়|খুল|ছেঁড়)|ছেঁড়া চেইন|পাংচার|বিকল|নষ্ট|চাকা\S*\s(?:ফে|খুলে|বসে)|\bbr(?:eaks?|oke|oken) down\b|\bpunctur\w*|\bflat t[iy]re\b|\bchain (?:\w+ )?(?:comes?|came|falls?|fell|breaks?|broke|snaps?|snapped|slips?|is off|has come)\b|\bbroken chain\b|\bwon't (?:move|start)\b|\bstall(?:s|ed)\b/i);
const STOP = re(/থামে(?! না)|থামিয়ে|থেমে (?:যায়|গেল|গেলেন|দাঁড়|পড়)|থামায়|থামান|থামাল|থামল|ব্রেক|(?:এসে|ঘাটে|স্টেশনে|ধারে) (?:দাঁড়া|থাম|ভেড়|ভিড়)|\bstop(?:s|ped)?\b|\bhalts?\b|\bbrakes?\b|\bpulls? (?:over|up|in)\b|\bcomes? to (?:a|the) (?:stop|halt)\b|\breach(?:es|ed)\b|\barrives?\b/i);
const START = re(/ছুট(?:ছে|ে|তে|ল|লো|ছেন)|চলছে|চলতে (?:শুরু|থাকে)|চলে যাচ্ছে|চলল|এগিয়ে|ছেড়ে (?:দেয়|দিল|যায়|গেল)|(?<![\u0980-\u09ff])ছাড়ে|রওনা|যাচ্ছে|যাচ্ছেন|উড়ে চল|(?:রাস্তা|নদী|মাঠ|সেতু|গলি)\S* (?:দিয়ে|ধরে|বেয়ে|পার)|ভেসে (?:যায়|চল|যাচ্ছে)|\bspeed(?:s|ing)?\b|\brac(?:es|ing)\b|\brolls? (?:on|along|away|off)\b|\bmov(?:es|ing)\b|\bsets? off\b|\bpulls? (?:away|out)\b|\bdeparts?\b|\bstarts? (?:moving|off|again)\b|\bfl(?:ies|ying) (?:down|along|past)\b|\bhurtl\w+\b|\brush(?:es|ing)\b|\bglid(?:es|ing)\b|\bsails?\b|\bdrives? (?:off|away|on)\b|\brattl(?:es|ing)\b|\bbounc(?:es|ing) (?:down|along)\b|\bunder way\b|\bgo(?:es)? (?:down|along|through)\b/i);
const WALKS = re(/হেঁটে|হাঁট(?:ে|ছে|ছেন|েন|ল|লেন|তে)|দৌড়|দাঁড়িয়ে|দাঁড়ায়|নিচু হয়ে|\bwalk(?:s|ing|ed)?\b|\bruns?\b|\bran\b|\brunning\b|\bstands?\b|\bstanding\b|\bon foot\b|\bkneels?\b|\bcrouch(?:es)?\b|\bbends? (?:down|over)\b/i);
const REPAIRS = re(/(?:চেইন|চাকা|ইঞ্জিন)\S*\s(?:\S+\s){0,3}(?:ঠিক|সারা|লাগা|দেখে|দেখছ|তাকা|ধরে টান)|\b(?:fix(?:es|ing)?|repairs?|mends?|looks? at|checks?|kneels? (?:by|at)) (?:the |his |a |its )?(?:broken )?(?:chain|wheel|tyre|tire|engine)\b/i);
const OVERTAKE = re(/ওভারটেক|(?:র|ের) (?:আগে|সামনে) (?:\S+ )?(?:চলে|ছুটে|বেরি|উঠে)|পাশ দিয়ে|\bpast\b|\bpasses\b|পাশ কাটিয়ে|পেছনে ফেলে|\bovertakes?\b|\bpulls? ahead\b/i);
const CHASES = re(/পিছু (?:নে|নি|ধর)|ধাওয়া|তাড়া কর|(?:র|ের) (?:পেছনে|পিছনে) (?:\S+ )?(?:ছুট|ধাওয়া|আস|সাইকেল|চাল)|\bchas(?:es|ing)\b|\bfollow(?:s|ing)\b|\bpursu\w+|\bcatch(?:es|ing) up\b|\b(?:races|pedals|rides|speeds) after\b/i);
const IN_WATER = re(/\bsw(?:im|ims|imming|am)\b|\b(?:in|under|into) the (?:\w+ )?(?:water|river|sea|lake|pond|canal)\b|\bfloats?\b|সাঁতার|(?:পানি|জল|নদী)তে(?=\s|$|,)|নদীতে (?:ভাস|পড়)/i);
const TWO = re(/দুজন|\b(?:both|the two)\b/i), NEVER_STOPS = re(/থামে না|\b(?:does not|doesn't|never|not) stop\b/i), UPRIGHT = re(/দাঁড়িয়ে|\bstand/i), GOING = re(/যাচ্ছে|চড়ে|করে|\b(?:rides?|riding|travel)/i), CRANKS = re(/প্যাডেল|বৈঠা|\bpedal|\brow|\bat the wheel/i), OARS = re(/বৈঠা|\brow|\bpaddl/i), GRIPS = re(/হ্যান্ডেল\S*\s(?:\S+\s){0,2}ধর|\b(?:holds?|holding|grips?|gripping|takes?)\s(?:\S+\s)?handlebars?\b/i);
const BOTH = re(/দুজন|দুইজন|দু'জন|(?<![\u0980-\u09ff])(?:ওরা|তারা|সবাই|তিনজন)|\bboth\b|\bthey\b|\bthe two\b|\ball (?:of them|three)\b|\beveryone\b|\beverybody\b/i);
const JOINS = re(/^\s*(?:আর|ও|এবং|,|and|&)?\s*$/i), SEAT_WORDS = re(/হুড|(?:পেছনের|পিছনের|পাশের) সিট|সিটে|\b(?:the hood|back seat|the seat|passenger seat)\b/i), OTHER_SEAT = re(/চেয়ার|বেঞ্চ|খাট|মাটিতে|মেঝে|ঘাস|গাছ|\b(?:chair|bench|ground|floor|bed|sofa|tree|table)\b/i), OFF_IT = re(/নেমে|ঝুঁকে|হাঁটু|\b(?:kneel\w*|crouch\w*|bend\w*)\b/i), STANDS_BY = re(/রাস্তার (?:পাশে|ধারে)|\b(?:by|at) the (?:road|side)|\broadside\b/i);
const SHE_HE = re(/(?<![\u0980-\u09ff])(?:সে|তিনি)(?=\s|$)|\b(?:he|she)\b/gi);
const HIS = re(/(?<![\u0980-\u09ff])(?:তার|তাঁর|নিজের)(?=\s)|\b(?:his|her)\b/i);
const CUT = re(/[,–—]|\s(?:আর|এবং|তারপর|এরপর|কিন্তু)\s|\s(?:and|then|while|but)\s/gi);

/** the bodies' changes the story keeps: the words that make them, the words that end them */
const BODY: [string, RegExp, RegExp][] = [
  ["bald", re(/(?:পরচুলা|উইগ)\S*\s(?:\S+\s){0,3}(?:খুলে|খোলে|খোলেন|উড়ে|পড়ে|খসে|সরে|টেনে)|টাক\s?(?:মাথা|বেরি|চকচক)|\bwig\b.{0,24}\b(?:flies|falls|slips|comes|blows|blown|off|slides)\b|\b(?:takes?|pulls?|snatch(?:es)?|lifts?) (?:off )?(?:his|her|the) (?:\w+ )?wig\b|\bbald head\b/i), re(/(?:পরচুলা|উইগ)\S*\s(?:\S+\s){0,3}(?:পরে নে|পরে ফেল|পরিয়ে|বসিয়ে|বসায়|মাথায় (?:দে|চাপ|পর))|মাথায়\s(?:\S+\s)?(?:পরচুলা|উইগ)\S*\s(?:পর|দে|বসা|চাপ)|\b(?:puts?|pulls?|sets?|jams?) (?:on )?(?:his|her|the|a) (?:\w+ )?wig (?:back )?(?:on|onto)\b|\bputs on (?:his|her|the|a) (?:\w+ )?wig\b|মাথায়\s(?:\S+\s){0,2}চুল\S*\s(?:ঠিক|আবার|ফির)|\bwig (?:is )?back (?:on|in place)\b/i)],
  ["wet", re(/ভিজে (?:যায়|গেছে|গেল|চুপ|একাকার|জব)|ভেজা (?:কাপড়|জামা|চুল|শাড়ি)|\b(?:is|are|gets?|got) (?:\w+ )?(?:soaked|drenched|wet)\b|\bsoaking wet\b/i), re(/শুকিয়ে|গা মোছ|গা মুছ|শুকনো (?:কাপড়|জামা)|\bdries? off\b|\bdry clothes\b/i)],
  ["bandaged", re(/ব্যান্ডেজ|\bbandag\w+/i), re(/ব্যান্ডেজ\S*\s(?:\S+\s)?(?:খুলে|খোলে)|\btakes? off the bandage\b|\bremoves? the bandage\b/i)],
];

// ───────────── things ─────────────
/** English words for a thing and their Bangla ones: a script says "লাল ফাইল" for the thing listed as "a red file folder" */
const NOUNS: [string, string][] = [["file|folder", "ফাইল|ফোল্ডার"], ["letter", "চিঠি"], ["envelope", "খাম"], ["bag|satchel|backpack|sack", "ব্যাগ|থলে|বস্তা"], ["umbrella", "ছাতা"], ["book|notebook", "বই|খাতা"], ["photo\\w*|picture", "ছবি"], ["key|keys", "চাবি"], ["box|parcel|package|gift", "বাক্স|প্যাকেট|উপহার|পার্সেল"], ["phone|mobile", "ফোন|মোবাইল"], ["money|note|notes|banknote|cash|taka", "টাকা|নোট"], ["cup|tea", "কাপ|চা(?:য়ের)?"], ["flower|flowers|rose", "ফুল|গোলাপ"], ["ticket", "টিকিট"], ["basket", "ঝুড়ি"], ["fish|hilsa", "মাছ|ইলিশ"], ["lantern|lamp", "হারিকেন|বাতি|লণ্ঠন"], ["ring", "আংটি"], ["wallet|purse", "মানিব্যাগ|পার্স"], ["wig", "পরচুলা|উইগ"], ["helmet", "হেলমেট"], ["ball|football", "বল|ফুটবল"], ["bat", "ব্যাট"], ["kite", "ঘুড়ি"], ["bottle", "বোতল"], ["paper|card|admit card|certificate", "কাগজ|কার্ড|প্রবেশপত্র|সার্টিফিকেট"], ["stick|cane", "লাঠি"], ["suitcase|trunk", "স্যুটকেস|ট্রাঙ্ক"], ["guitar", "গিটার"], ["medal", "মেডেল|পদক"], ["trophy", "ট্রফি"], ["food|lunch|tiffin\\w*", "খাবার|টিফিন"], ["mango", "আম"], ["banana", "কলা"], ["cake", "কেক"], ["hat|cap", "টুপি"], ["map", "মানচিত্র|ম্যাপ"], ["pot|pitcher", "হাঁড়ি|কলসি"], ["glasses|spectacles", "চশমা"], ["watch", "ঘড়ি"], ["pen", "কলম"], ["toy|doll", "খেলনা|পুতুল"], ["medicine", "ওষুধ"], ["rope", "দড়ি"], ["torch|flashlight", "টর্চ"], ["shoe|shoes|sandal", "জুতা|স্যান্ডেল"], ["bird", "পাখি"]];
const COLOURS: [string, string][] = [["red", "লাল"], ["blue", "নীল"], ["green", "সবুজ"], ["yellow", "হলুদ"], ["black", "কালো"], ["white", "সাদা"], ["old", "পুরনো|পুরোনো"], ["small|little", "ছোট"], ["big|large", "বড়"]];
export type NamedThing = { id: string; what?: string };
const wordMemo = new Map<string, { noun: RegExp[]; colour: RegExp[] }>();
/** the words a thing goes by: its own noun, and what is said about it */
function thingWords(t: NamedThing): { noun: RegExp[]; colour: RegExp[] } {
  const key = `${t.id}|${t.what ?? ""}`, had = wordMemo.get(key); if (had) return had;
  const w = nfc(`${t.id.replace(/[-_]+/g, " ")} ${t.what ?? ""}`).toLowerCase(), noun: RegExp[] = [], colour: RegExp[] = [], word = (x: string) => new RegExp(`\\b(?:${x})\\b`, "i"), tail = (x: string) => new RegExp(`(?:${x})\\d?$`, "i");
  // what it is stands before "holding", "with", "of": a folder holding a card is a folder
  const head = nfc((t.what ?? "").toLowerCase()).split(/\b(?:holding|with|containing|full of|for|from|that|which|in|on)\b/)[0] || w;
  const own = NOUNS.filter(([en, bn]) => word(en).test(head) || tail(en).test(t.id.toLowerCase()) || new RegExp(`(?<![${B}])(?:${nfc(bn)})`).test(w)), list = own.length ? own : NOUNS.filter(([en]) => word(en).test(w));
  for (const [en, bn] of list) noun.push(new RegExp(`\\b(?:${en})s?\\b`, "i"), new RegExp(`(?<![${B}])(?:${nfc(bn)})(?=টা|টি|গুলো|র|ের|ে|তে|খানা|$|[^${B}])`));
  for (const [en, bn] of COLOURS) if (word(en).test(w) || new RegExp(`(?<![${B}])(?:${nfc(bn)})`).test(w)) colour.push(new RegExp(`\\b(?:${en})\\b`, "i"), new RegExp(`(?<![${B}])(?:${nfc(bn)})(?![${B}])`));
  const out = { noun, colour }; if (wordMemo.size > 400) wordMemo.clear(); wordMemo.set(key, out); return out;
}
/** The listed thing a piece of the script means, and where it is named. */
export function thingNamed(text: string, things: readonly NamedThing[]): { id: string; at: number } | undefined {
  const s = nfc(text), low = s.toLowerCase(); let best: { id: string; at: number; score: number } | undefined;
  for (const t of things) {
    const w = thingWords(t), plain = t.id.replace(/[-_]+/g, " ").toLowerCase(); let at = -1, score = 0; const i0 = plain.length > 2 ? low.indexOf(plain) : -1; if (i0 >= 0) { at = i0; score = 3; }
    const i1 = !score && t.what ? low.indexOf(nfc(t.what.toLowerCase())) : -1; if (i1 >= 0) { at = i1; score = 3; }
    for (const r of w.noun) { const i = s.search(r); if (i >= 0) { at = at < 0 ? i : Math.min(at, i); score = Math.max(score, 2); } }
    if (score) score += w.colour.some((r) => r.test(s)) ? 0.5 : 0;
    if (score && (!best || score > best.score)) best = { id: t.id, at, score };
  }
  return best && { id: best.id, at: best.at };
}
const GIVE = re(/এগিয়ে দেয়|এগিয়ে দেন|তুলে দেয়|তুলে দেন|বাড়িয়ে দেয়|বাড়িয়ে দেন|ধরিয়ে দেয়|ধরিয়ে দেন|(?:হাতে|কে|টা|টি|ফেরত)\s(?:\S+\s)?(?:দেয়|দেন|দিচ্ছে|দিচ্ছেন|দিল|দিলেন|দিয়ে দেয়|দিয়ে দেন)|\b(?:gives?|gave|hands?|handed|pass(?:es|ed)|offers?|returns?|delivers?)\b/i);
const TAKE = re(/(?:হাত থেকে|হাতে|তুলে|কেড়ে|ছিনিয়ে|নিয়ে|টা|টি)\s(?:\S+\s)?(?:নেয়|নেন|নিল|নিলেন|নিচ্ছে|কুড়া|তোলে)|\b(?:takes?|took|grabs?|snatch(?:es)?|picks? up|picked up|receives?|accepts?|collects?)\b/i);
const LOSE = re(/ফেলে দেয়|ফেলে দেন|ফেলে দিল|হাত (?:থেকে|ফসকে)\s(?:\S+\s){0,2}পড়|পড়ে যায়|ছুঁড়ে|ছুড়ে|ভাসিয়ে|উড়িয়ে দে|\bdrops?\b|\bdropped\b|\bthrows?\b|\bthrew\b|\btoss(?:es)?\b|\bfalls? from\b|\blets? go\b/i);
const PUT = re(/রাখে|রাখেন|রেখে|রাখল|নামিয়ে|\bputs?\b.*\b(?:down|on|in|into)\b|\bsets?\b.*\bdown\b|\bplaces?\b|\blays?\b|\bleaves?\b.*\b(?:on|in)\b/i);
const HOLD = re(/হাতে|ধরে|জড়িয়ে|চেপে|নাড়|বুকে|বগলে|কাঁধে|মাথায় করে|নিয়ে|\bhold(?:s|ing)?\b|\bheld\b|\bcarr(?:y|ies|ying)\b|\bclutch\w*|\bwav(?:es?|ing)\b|\bin (?:his|her|one|the other) (?:hands?|arms)\b|\bhugs?\b|\bwith (?:a|an|the|his|her)\b/i);
const TOWARDS = new RegExp(`^\\s?(?:\\S+\\s)?${nfc("(?:হাতে|কোলে|দিকে)")}`), KEEPS = re(/ধরে রা|হাতে রা|বুকে/), IN_HAND = re(/হাতে|কাঁধে|বগলে|\bhand\b/i), HAND_WORDS = re(/হাতে|নিয়ে/g);

// ───────────── reading a sentence ─────────────
function peopleIn(s: string, cast: readonly Person[]): PHit[] {
  const out: PHit[] = [], names = cast.map((c) => nfc(c.name)), kin = KIN.split("|").filter((k) => !names.includes(k)).join("|");
  for (const c of cast) {
    const parts = nfc(c.name || c.id).split(/\s+/), own = parts.filter((w) => w.length > 1 && !KIN_WORD.test(w)), words = [...(own.length ? own : [nfc(c.name || c.id)]), c.id.length > 2 ? c.id : ""].filter(Boolean);
    for (const w of words) {
      const r = /[ঀ-৿]/.test(w) ? new RegExp(`(?<![${B}])${esc(w)}(?:\\s(?:${kin}))?(কে|দেরকে|${nfc("য়ের")}|ের|র|ও|ই)?(?![${B}])`, "g") : new RegExp(`\\b${esc(w)}('s|’s)?(?![A-Za-z])`, "gi");
      for (const m of s.matchAll(r)) if (!out.some((x) => x.id === c.id && Math.abs(x.at - m.index!) < 12)) out.push({ id: c.id, at: m.index!, end: m.index! + m[0].length, how: /(?:ের|র|'s|’s)$/.test(m[1] ?? "") ? "of" : /কে$/.test(m[1] ?? "") ? "to" : "" });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}
/** the people a picture's own words name */
export const namedIn = (text: string, cast: readonly { id: string; name?: string | null }[]): string[] => [...new Set(peopleIn(nfc(text).replace(SIMILE, " "), cast.map((c) => ({ id: c.id, name: c.name || c.id }))).map((p) => p.id))];
const SUFFIX = new RegExp(`^(?:টা|টি|খানা)?(${nfc("য়ের|ের|র|য়|তে|ে")})?(?=[^${B}]|$)`), T_FROM = new RegExp(`^\\s(?:${nfc("থেকে|হতে")})`), T_BEHIND = re(/^\s(?:\S+\s)?(?:পেছন|পিছন|ক্যারিয়ার)/), T_BESIDE = re(/^\s(?:চাকা\S*\s)?(?:পাশ|সামন|কাছ|নিচ|দিক)/), T_IN = re(/^\s(?:ভেতর|ভিতর|ওপর|উপর|সিট|ছাদ|জানালা|হুড)/), GENERIC = re(/^গাড়ি$/);
function vehiclesIn(s: string, people: PHit[]): VHit[] {
  const out: VHit[] = [], taken: [number, number][] = [];
  for (const [kind, r] of VEH) for (const m of s.matchAll(r)) {
    const at = m.index!; let end = at + m[0].length; if (taken.some(([a, b]) => at < b && end > a)) continue; taken.push([at, end]);
    const before = s.slice(0, at), after = s.slice(end); if (NOT_BEFORE.test(before) || NOT_AFTER.test(after)) continue;
    const suf = after.match(SUFFIX), tail = after.slice(suf?.[0].length ?? 0), pre = before.toLowerCase(), bn = /[ঀ-৿]/.test(m[0]); end += suf?.[0].length ?? 0;
    const how: VHit["how"] = bn
      ? T_FROM.test(tail) ? "from" : /র$/.test(suf?.[1] ?? "") ? (T_BEHIND.test(tail) ? "behind" : T_BESIDE.test(tail) ? "beside" : T_IN.test(tail) ? "in" : "of") : suf?.[1] ? "in" : ""
      : /\b(?:off|out of|down from|from) (?:the |his |her |a |an |\w+['’]s )?(?:\w+ )?$/.test(pre) ? "from" : /\b(?:on the back of|behind .{0,20} on|on the carrier of|behind) (?:the |his |her |a |an |\w+['’]s )?(?:\w+ )?$/.test(pre) ? "behind" : /\b(?:beside|next to|near|towards?|to|in front of|under) (?:the |his |her |a |an |\w+['’]s )?(?:\w+ )?$/.test(pre) ? "beside" : /\b(?:on|in|into|onto|inside|aboard|by|boards?|boarded|mounts?|takes?|took|catch(?:es)?) (?:the |his |her |a |an |\w+['’]s |\w+ )?(?:\w+ )?$/.test(pre) ? "in" : "";
    const o = people.filter((p) => p.how === "of" && p.end <= at && at - p.end < 14).at(-1);
    out.push({ kind, at, end, how, generic: GENERIC.test(m[0]), owner: o?.id });
  }
  return out.sort((a, b) => a.at - b.at);
}

/** the script's own words for a scene, each picture read once: a heading said again for a later shot of the section is no new event */
function wordsOf(sc: SceneTimeline["scenes"][number], said: Set<string>): { text: string; told: boolean }[] {
  const strip = (s: string) => nfc(s).replace(/^\s*\([^)]*\)\s*/, "").replace(/\bHeard:.*$/s, "").replace(/\bOn screen:.*$/s, "")./* ("cars are seen": nobody goes anywhere) */replace(new RegExp("(দেখা|শোনা|বোঝা) যা(?:চ্ছ|য়)\\S*".normalize("NFC"), "g"), "$1").trim();
  const shot = strip(sc.shot ?? ""), out: { text: string; told: boolean }[] = [], add = (s: string, told = false) => { for (const x of s.match(/[^।.!?\n;]+[।.!?;]*/g) ?? []) { const k = x.trim().replace(/[।.!?;]+$/, ""); if (k.length < 3 || out.some((o) => o.text === k)) continue; out.push({ text: k, told }); } };
  if (shot && !said.has(shot)) { said.add(shot); add(shot); }
  for (const a of sc.acts ?? []) { const s = strip(a.text ?? ""); if (s && !shot.includes(s)) add(s); }
  // what a narrator tells is part of the story; what somebody says is only what they say
  if ((sc.narrated || !sc.speaker) && sc.voiceover) add(nfc(sc.voiceover), true);
  return out;
}

const PUBLIC = /^(?:bus|train|launch|plane)$/, SELF = /^(?:cycle|motorbike)$/, ROOMY = /^(?:bus|train|launch|boat|truck)$/, INDOORS = /home|house|room|school|office|shop|hospital|kitchen|bed|station|class|bank|court|studio|gym|theat|stage|restaurant|roof|mosque|library/i;
const clone = (s: State): State => JSON.parse(JSON.stringify(s)) as State;
/** the vehicle somebody is on */
export const ridesOn = (st: State, who: string): Vehicle | undefined => Object.values(st.vehicles).find((v) => v.driver === who || v.riders.includes(who));
export const roleOn = (v: Vehicle, who: string): Role => (v.driver === who ? "drive" : "ride");
export const aboardOf = (v: Vehicle): string[] => [...(v.driver ? [v.driver] : []), ...v.riders];

/** Reads the whole script. `t` is the approved timeline: its scenes in order, its cast and its things. */
export function readLedger(t: Pick<SceneTimeline, "scenes" | "characters" | "things">): Ledger {
  // read twice: who drives the rickshaw is often said only in the second scene
  const usual: Record<string, string> = {}, first = readOnce(t, usual); if (!first.rides) return first;
  for (const s of first.scenes) for (const st of [s.start, s.end]) for (const v of Object.values(st.vehicles)) if (v.driver) usual[v.id] ??= v.driver;
  return readOnce(t, usual);
}
function readOnce(t: Pick<SceneTimeline, "scenes" | "characters" | "things">, usual: Record<string, string>): Ledger {
  const cast: Person[] = (t.characters ?? []).map((c) => ({ id: c.id, name: c.name || c.id, gender: c.gender })), things = (t.things ?? []) as NamedThing[], known = new Set(cast.map((c) => c.id));
  let now: State = { vehicles: {}, holds: {}, body: {}, afoot: [] }, last: string | undefined, lastPlace = "", rides = false; const said = new Set<string>(), order: string[] = [], scenes: SceneState[] = []; let world: WorldScene | undefined, lastHead = "";
  const off = (st: State, who: string) => { for (const v of Object.values(st.vehicles)) { if (v.driver === who) delete v.driver; v.riders = v.riders.filter((r) => r !== who); } };
  const put = (st: State, who: string, v: string, role: Role) => { const q = st.vehicles[v]; st.afoot = st.afoot.filter((w) => w !== who); if (!q || (role === "drive" ? q.driver === who : q.riders.includes(who))) return; off(st, who); if (role === "drive") { if (q.driver) q.riders.push(q.driver); q.driver = who; } else q.riders.push(who); };
  let before: State | undefined; const stuck = new Map<string, Set<string>>();
  t.scenes.forEach((sc, i) => {
    const place = `${sc.place?.kind ?? ""}|${sc.place?.detail ?? ""}`, elsewhere = i > 0 && place !== lastPlace, start = clone(now), end = clone(now), events: Ev[] = [], roadside: string[] = []; let halt = false, still = false, chase: [string, string] | undefined;
    const lines = wordsOf(sc, said), all = lines.map((l) => l.text).join(". "), present = (sc.present ?? (sc.cast ?? []).map((c) => c.who)).filter((w) => known.has(w));
    // somewhere else, and nobody says they are still riding: they have arrived, and the vehicle is not in the next room
    if (i && place !== lastPlace) {
      const kindNow = sc.place?.kind ?? "", moved = kindNow !== lastPlace.split("|")[0], inside = INDOORS.test(kindNow), says = VEH.some(([, r]) => { return all.search(r) >= 0; });
      if (moved) for (const s of [start, end]) for (const v of Object.values(s.vehicles)) if (inside && !says || !v.moving && !v.set) { v.moving = false; delete v.driver; v.riders = []; v.here = false; delete v.set; }
      // what was left at the last place stays there
      if (moved) for (const v of Object.values(end.vehicles)) if (v.here && !aboardOf(v).some((w) => present.includes(w))) { v.here = v.moving = false; delete v.set; const s = start.vehicles[v.id]; if (s) { s.here = s.moving = false; delete s.set; } }
      if (moved) for (const s of [start, end]) for (const w of Object.keys(s.body)) s.body[w] = s.body[w].filter((b) => b !== "wet");
    }
    lastPlace = place;
    // whoever got on is on the way by the next picture, unless it stands there broken (more talk under the same heading is the same picture)
    if (lines.length) for (const s of [start, end]) for (const v of Object.values(s.vehicles)) if (v.set) { delete v.set; if (!v.broken && v.here) v.moving = true; }
    const vehicle = (h: Pick<VHit, "kind" | "owner" | "generic">, who?: string): Vehicle => {
      const l = Object.values(end.vehicles).filter((v) => v.kind === h.kind || h.generic && v.here), mine = who ? l.find((v) => v.driver === who || v.riders.includes(who)) : undefined, owned = h.owner ? l.find((v) => v.owner === h.owner || v.driver === h.owner) : undefined;
      let v = owned ?? (h.owner && l.some((x) => x.owner && x.owner !== h.owner) ? undefined : mine ?? l.filter((x) => x.here).at(-1) ?? l.at(-1));
      if (!v) { let id: string = h.kind; for (let n = 2; end.vehicles[id]; n++) id = `${h.kind}${n}`; const made = (): Vehicle => ({ id, kind: h.kind, moving: false, riders: [], here: true, ...(h.owner ? { owner: h.owner } : {}) }); v = end.vehicles[id] = made(); start.vehicles[id] = made(); order.push(id); }
      v.here = true; if (start.vehicles[v.id]) start.vehicles[v.id].here = true; if (h.owner && !v.owner) v.owner = h.owner; return v;
    };
    /** true of the scene from its first moment */
    const foot = (w: string) => { for (const s of [start, end]) if (!s.afoot.includes(w)) s.afoot.push(w); };
    /** on their own feet from the start of the picture; what they drove stands */
    const leave = (w: string) => { const v = ridesOn(end, w), drove = !!v && roleOn(v, w) === "drive"; off(end, w); off(start, w); foot(w); if (v && drove) { if (v.moving) { moves(v, false); still = true; } if (SELF.test(v.kind)) for (const x of [...v.riders]) { off(end, x); off(start, x); foot(x); } } };
    const found = (who: string, v: Vehicle, role: Role) => { rides = true; const was = ridesOn(end, who); if (was && was.id === v.id && roleOn(was, who) === "drive" && role === "ride") return; put(end, who, v.id, role); if (!events.some((e) => "who" in e && e.who === who && "v" in e)) put(start, who, v.id, role); };
    const moves = (v: Vehicle, on: boolean, from = true) => { v.moving = on; if (on) { delete v.broken; delete v.set; } const s = start.vehicles[v.id]; if (from && s) { s.moving = on; if (on) delete s.broken; } };
    const breaks = (v: Vehicle) => { v.broken = true; if (start.vehicles[v.id]?.moving) { events.push({ do: "stop", v: v.id }); moves(v, false, false); halt = true; } else { moves(v, false); if (start.vehicles[v.id]) start.vehicles[v.id].broken = true; } };
    const board = (who: string, v: Vehicle, role: Role) => { rides = true; if (ridesOn(end, who)?.id === v.id) return; events.push({ do: "board", who, v: v.id, role }); put(end, who, v.id, role); if (!v.moving) v.set = true; };
    const alight = (who: string, v: Vehicle) => {
      const on = ridesOn(end, who); if (on && on.id !== v.id || /* (said again: they have already got off) */ !on && start.afoot.includes(who)) return; const role: Role = on ? roleOn(on, who) : SELF.test(v.kind) && !v.driver ? "drive" : "ride";
      // (nobody said they were on it: they were)
      if (!on || ridesOn(start, who)?.id !== v.id) put(start, who, v.id, role); events.push({ do: "alight", who, v: v.id, role }); off(end, who);
      // a bicycle does not stand by itself with somebody on the back
      if (role === "drive" && SELF.test(v.kind)) for (const w of [...v.riders]) { events.push({ do: "alight", who: w, v: v.id, role: "ride" }); off(end, w); end.afoot.push(w); } end.afoot.push(who); rides = true; moves(v, false); delete v.set;
    };

    let lastV: Vehicle | undefined;
    for (const { text, told } of lines) {
      const clean = text.replace(SIMILE, (m) => " ".repeat(m.length)), whole = peopleIn(clean, cast); let subject: string | undefined;
      // a sentence is taken in its parts: "…, তুহিন সামনে প্যাডেল মারছে"
      const cuts = [0]; for (const m of clean.matchAll(CUT)) if (!whole.some((p) => Math.abs(p.end - m.index!) < 2 && whole.some((q) => q !== p && Math.abs(q.at - m.index! - m[0].length) < 2))) cuts.push(m.index! + m[0].length); cuts.push(clean.length);
      for (let c = 0; c < cuts.length - 1; c++) {
        const part = clean.slice(cuts[c], cuts[c + 1]); if (!part.trim()) continue;
        const ppl = whole.filter((p) => p.at >= cuts[c] && p.at < cuts[c + 1]).map((p) => ({ ...p, at: p.at - cuts[c], end: p.end - cuts[c] })), veh = vehiclesIn(part, ppl), bn = /[ঀ-৿]/.test(part);
        const m0 = [...part.matchAll(SHE_HE)][0], pron = m0 && { at: m0.index!, sex: /^he$/i.test(m0[0]) ? "male" : /^she$/i.test(m0[0]) ? "female" : "" };
        const nom = ppl.filter((p) => p.how === "" && (bn || !/\b(?:to|behind|at|for|with|of|after|from|beside|near|past|gives|hands|gave|follows|chases) (?:the )?$/i.test(part.slice(0, p.at))));
        const prev = pron ? (pron.sex ? [subject, last].find((w) => w && (cast.find((x) => x.id === w)?.gender ?? pron.sex) === pron.sex) ?? cast.find((x) => x.gender === pron.sex && present.includes(x.id))?.id : subject ?? last) : undefined;
        const driver = DRIVERS.test(part) ? Object.values(end.vehicles).find((v) => v.here && v.driver)?.driver ?? (t.characters ?? []).find((x) => DRIVERS.test(nfc(`${x.name ?? ""} ${(x as { role?: string }).role ?? ""}`)) || /driver|puller|boatman|majhi/.test(x.id))?.id : undefined;
        let who = nom.map((p) => p.id); if (!who.length && prev) who = [prev]; if (!who.length && driver) who = [driver];
        const both = BOTH.test(part) && !nom.length; if (both) who = [...new Set(whole.length ? whole.map((p) => p.id) : present)].filter((w) => !(TWO.test(part) && present.length > 2 && !whole.length && !ridesOn(end, w)));
        // "রুমানা ও তুহিন রিকশায় ওঠে", "Rina and Tuhin get on": names standing together do it together
        const chain = nom.slice(0, 1); for (const p of nom.slice(1)) if (JOINS.test(part.slice(chain.at(-1)!.end, p.at)) || /(?:^|[^\u09cd])ও$/.test(part.slice(chain.at(-1)!.at, chain.at(-1)!.end))) chain.push(p); else break;
        // a part with nobody named goes on with whoever the sentence is about
        const me = who[0] ?? subject ?? (veh.length && !veh.some((v) => v.how === "in" || v.how === "behind" || v.how === "from") ? undefined : last), many = [...new Set(both ? who : chain.length ? chain.map((p) => p.id) : me ? [me] : [])];
        const no = LEARNS.test(part), sitting = me ? ridesOn(end, me) : undefined, V = veh[0], from = veh.find((v) => v.how === "from"), into = veh.find((v) => v.how === "in" || v.how === "behind"), boards = !no && BOARD.test(part), pillion = PILLION.test(part), drives = !no && DRIVE.test(part);
        // ── vehicles ──
        // (in the water one is on nothing that rolls: the rickshaw went into the river, they swim)
        if (IN_WATER.test(part) && !vehiclesIn(clean, whole).length) for (const w of new Set([...many, ...whole.map((p) => p.id)])) { const v = ridesOn(end, w) ?? ridesOn(start, w); if (v && !/^(?:boat|launch)$/.test(v.kind)) { leave(w); off(start, w); v.moving = false; if (start.vehicles[v.id]) start.vehicles[v.id].moving = false; } }
        if (from && ALIGHT.test(part) && !no) for (const w of many) { const v = ridesOn(end, w) ?? vehicle(from, w); alight(w, v); lastV = v; if (into && into.kind !== v.kind && (SEATED.test(part) || BOARD.test(part))) { lastV = vehicle(into); board(w, lastV, into.how === "behind" || lastV.driver || !SELF.test(lastV.kind) ? "ride" : "drive"); } }
        else if (!no && sitting && (ALIGHT_BARE.test(part) || OVERBOARD.test(part) && many.every((w) => /^(?:boat|launch)$/.test(ridesOn(end, w)?.kind ?? "")) || ALIGHT.test(part) && !V)) for (const w of many) { const v = ridesOn(end, w); if (v) { alight(w, v); lastV = v; } }
        else if (V && !no) {
          const h = into ?? veh.find((x) => x.how !== "beside") ?? V, v = vehicle(h, me); lastV = v; const seated = into && (SEATED.test(part) || !WALKS.test(part)), byJob = (w: string) => !v.driver && DRIVERS.test(nfc(cast.find((x) => x.id === w)?.name ?? "")), rider = (w: string): Role => (byJob(w) ? "drive" : h.how === "behind" || pillion || !SELF.test(v.kind) || v.driver && v.driver !== w ? "ride" : "drive");
          // standing with a bicycle in their hands: it is theirs, and nobody is on it
          if (SELF.test(v.kind) && nom.length && UPRIGHT.test(part) && WITH_IT.test(part)) { for (const w of many) leave(w); v.owner ??= me; }
          else if (h.how === "beside" && nom.length && (WALKS.test(part) || OFF_IT.test(part))) { for (const w of many) leave(w); if (STOP.test(part)) moves(v, false); }
          else if (drives && !(pillion && h.how === "behind") && h.how !== "beside") { many.forEach((w, n) => found(w, v, n ? "ride" : "drive")); if (!HALTED.test(part) && !(still && !v.moving && WAS_DRIVING.test(part))) moves(v, true); }
          else if (boards && (into || !bn && V.how !== "beside") && many.length) for (const w of many) board(w, v, rider(w));
          else if (seated && many.length && (h.how !== "behind" || SEATED.test(part) && !WALKS.test(part))) {
            const was = start.vehicles[v.id]?.moving; for (const w of many) found(w, v, DRIVERS.test(part) && !nom.length ? "drive" : rider(w));
            // on the back of somebody's bicycle: whoever owns it is the one who pedals
            if (h.how === "behind" && h.owner && !v.driver && known.has(h.owner) && !many.includes(h.owner)) found(h.owner, v, "drive");
            // whoever sits in one is on the way, unless the words have it stand
            if (!was && !HALTED.test(all) && !v.broken && (PUBLIC.test(v.kind) || START.test(part) || GOING.test(part) || !events.some((e) => e.do === "alight") && !still)) moves(v, true);
          }
          if (HALTED.test(part) && !(UPRIGHT.test(part) && many.length && !drives)) { moves(v, false); still = true; if (BROKEN.test(part)) { v.broken = true; if (start.vehicles[v.id]) start.vehicles[v.id].broken = true; } }
          else if (BROKEN.test(part)) breaks(v);
          else if (STOP.test(part) && !NEVER_STOPS.test(part)) { if (v.moving) { events.push({ do: "stop", v: v.id }); moves(v, false, false); halt = true; } }
          else if (START.test(part) && !boards && !WALKS.test(part.slice(0, V.at)) && !/^(?:beside|behind|from)$/.test(h.how)) { if (!still) moves(v, true); else { events.push({ do: "start", v: v.id }); moves(v, true, false); } if (v.driver || v.riders.length) rides = true; }
        } else if (drives && many.length && CRANKS.test(part)) { const v = ridesOn(end, many[0]) ?? lastV ?? Object.values(end.vehicles).filter((x) => x.here && !x.driver).at(-1) ?? vehicle({ kind: OARS.test(part) ? "boat" : "cycle", generic: false }, many[0]); found(many[0], v, "drive"); if (!HALTED.test(all)) moves(v, true); lastV = v; }
        // ("A black rickshaw. Rafi pulls from the front, Mina sits behind.": what he pulls or drives is the one just named, unless the words name something else)
        else if (drives && !V && !sitting && many.length && lastV && lastV.here && !lastV.driver && part.trim().split(/\s+/).length <= 6 && !/(?:দড়ি|রশি|দরজা|পর্দা|হাত|চেয়ার|ব্যাগ|বস্তা|\S+(?:টা|টি|টাকে|কে)(?=\s))/.test(part)) { found(many[0], lastV, "drive"); if (!HALTED.test(all)) moves(lastV, true); }
        // hands on the handlebar of the bicycle just named: they ride it, and "on the back seat" said of it is its own back seat, not the one of the rickshaw left behind
        else if (!no && !V && many.length && GRIPS.test(part) && lastV && SELF.test(lastV.kind)) { found(many[0], lastV, "drive"); if (!HALTED.test(all)) moves(lastV, true); }
        else if (!no && !V && sitting && many.length && pillion && SEAT_WORDS.test(part) && SEATED.test(part) && !OTHER_SEAT.test(part) && lastV && SELF.test(lastV.kind) && lastV.id !== sitting.id) for (const w of many) found(w, lastV, "ride");
        else if (!no && !V && !sitting && many.length && SEATED.test(part) && !OTHER_SEAT.test(part) && (lastV && !SELF.test(lastV.kind) || SEAT_WORDS.test(part) && (lastV ??= Object.values(end.vehicles).filter((x) => x.here).at(-1)))) for (const w of many) found(w, lastV!, "ride");
        else if (!no && !V && !sitting && nom.length && pillion && !WALKS.test(part) && lastV && lastV.moving) for (const w of many) found(w, lastV, "ride");
        else if (!no && sitting && !V && many.length) {
          // on their feet by the words, and not in something one can stand up in: they have got off
          if ((REPAIRS.test(part) || OFF_IT.test(part) && !sitting.moving || WALKS.test(part) && !START.test(part) && !ROOMY.test(sitting.kind)) && nom.length) { const v = sitting; if (v.moving && roleOn(v, me!) === "drive" && REPAIRS.test(part)) alight(me!, v); else for (const w of many) { leave(w); if (v.moving) roadside.push(w); } }
          else if (BROKEN.test(part)) breaks(nom.length ? sitting : lastV ?? sitting);
          else if (STOP.test(part) && roleOn(sitting, me!) === "drive" && !NEVER_STOPS.test(part) && sitting.moving) { events.push({ do: "stop", v: sitting.id }); moves(sitting, false, false); halt = true; }
        } else if (!V && BROKEN.test(part)) { const v = lastV ?? Object.values(end.vehicles).filter((x) => x.here).at(-1); if (v && CRANKLIKE.test(part)) breaks(v); }
        // the driver of a hired one, when the words name them with it
        if (V && driver && !SELF.test(V.kind) && !nom.length) { const v = vehicle(V); if (!v.driver) found(driver, v, "drive"); }
        // behind whom: the follower is the second one
        if (CHASES.test(part) && me) { const a = ridesOn(end, me), b = Object.values(end.vehicles).find((v) => v.here && v !== a && (veh.some((h) => h.kind === v.kind && h.kind !== a?.kind) || ppl.some((p) => p.id !== me && aboardOf(v).includes(p.id)))) ?? Object.values(end.vehicles).find((v) => v.here && v !== a && v.moving); if (a && b) { chase = [b.id, a.id]; moves(a, true); if (!still) moves(b, true); } }
        if (OVERTAKE.test(part) && me) { const a = ridesOn(end, me), b = Object.values(end.vehicles).find((v) => v.here && v !== a && v.moving); if (a && b) chase = [a.id, b.id]; }

        // ── what is in whose hand ──
        const th = thingNamed(part, things), owner = ppl.find((p) => p.how === "of");
        if (th && me) {
          const to = ppl.find((p) => p.id !== me && (p.how === "to" || p.how === "of" && TOWARDS.test(part.slice(p.end)) || !bn && (/\bto (?:the )?$/i.test(part.slice(0, p.at)) || /\b(?:gives?|gave|hands?|handed|pass(?:es|ed)|offers?) (?:the )?$/i.test(part.slice(0, p.at))))), holder = end.holds[th.id];
          if (GIVE.test(part) && to) { if (!holder) start.holds[th.id] = me; events.push({ do: "give", who: me, to: to.id, thing: th.id }); end.holds[th.id] = to.id; }
          else if (LOSE.test(part)) { if (!holder) start.holds[th.id] = me; events.push({ do: "drop", who: me, thing: th.id }); delete end.holds[th.id]; }
          else if (TAKE.test(part) && !HOLD.test(part.replace(TAKE, " ").replace(HAND_WORDS, " "))) { if (holder && holder !== me) events.push({ do: "give", who: holder, to: me, thing: th.id }); else if (!holder) events.push({ do: "take", who: me, thing: th.id }); end.holds[th.id] = me; }
          else if (PUT.test(part) && !KEEPS.test(part)) { if (holder) { events.push({ do: "put", who: holder, thing: th.id }); delete end.holds[th.id]; } }
          else if (HOLD.test(part)) { const w = owner && IN_HAND.test(part) && !nom.length ? owner.id : me; if (holder !== w) { if (holder) events.push({ do: "give", who: holder, to: w, thing: th.id }); else start.holds[th.id] = w; end.holds[th.id] = w; } }
        }
        // ── what changes on somebody ──
        for (const [what, on, offs] of BODY) {
          const w = (what === "bald" ? owner?.id : undefined) ?? (HIS.test(part) ? me : undefined) ?? nom[0]?.id ?? me; if (!w) continue; const has = end.body[w]?.includes(what);
          if (offs.test(part)) { if (has) { events.push({ do: "body", who: w, what, on: false }); end.body[w] = end.body[w].filter((x) => x !== what); } }
          else if (on.test(part) && !has && !told) { events.push({ do: "body", who: w, what, on: true }); end.body[w] = [...(end.body[w] ?? []), what]; }
        }
        if (nom.length && !V && (UPRIGHT.test(part) || STANDS_BY.test(part)) && !ridesOn(end, nom[0].id)) foot(nom[0].id);
        if (nom.length) { subject = nom[nom.length - 1].id; last = subject; } else if (prev) subject = prev;
      }
    }
    // a handover the script lists by itself (who, what, to whom), however its sentence was put
    for (const a of sc.acts ?? []) {
      if (a.do !== "give" || !a.thing || !a.to || !known.has(a.to) || !known.has(a.who)) continue; const id = things.find((x) => x.id === a.thing)?.id ?? thingNamed(a.thing, things)?.id; if (!id) continue;
      if (events.some((e) => e.do === "give" && e.thing === id && e.to === a.to)) continue;
      start.holds[id] ??= a.who; events.push({ do: "give", who: a.who, to: a.to, thing: id }); end.holds[id] = a.to;
    }
    // ── what this makes of the picture ──
    const act = Object.values(start.vehicles).filter((v) => v.here);
    // a bicycle or a hired one that runs with nobody on it runs nowhere
    for (const v of act) if (v.moving && !aboardOf(v).length && !aboardOf(end.vehicles[v.id]).length) { v.moving = false; end.vehicles[v.id].moving = false; }
    let moving = act.filter((v) => v.moving && aboardOf(v).length).map((v) => v.id); let parked = act.filter((v) => !v.moving).map((v) => v.id);
    // whoever is in the picture with a hired one, and has not been said to be on foot, sits in it: a rickshaw's hood does not hold itself
    const car = moving.map((id) => start.vehicles[id]).find((v) => !SELF.test(v.kind)); if (car) for (const w of present) if (!start.afoot.includes(w) && !end.afoot.includes(w) && !ridesOn(start, w) && !ridesOn(end, w) && !Object.values(end.vehicles).some((v) => v.here && v.owner === w)) { const role: Role = !car.driver && (usual[car.id] === w || !usual[car.id] && (DRIVERS.test(nfc((t.characters ?? []).find((x) => x.id === w)?.name ?? "")) || !!car.riders.length && /^(?:rickshaw|cng|boat|car)$/.test(car.kind) && (t.characters ?? []).find((x) => x.id === w)?.age !== "child")) ? "drive" : "ride"; put(start, w, car.id, role); put(end, w, car.id, role); }
    if (chase) { const [a, b] = chase, rest = order.filter((x) => x !== a && x !== b); order.splice(0, order.length, a, b, ...rest); }
    moving.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    // the picture is about one place: with something standing here that people get on or off, or that has broken down, nothing drives through it
    // one that broke down has its people waiting by it: what comes to them comes to stand there, until one of them rides on with it
    for (const v of act) if (!v.moving) { const l = stuck.get(v.id) ?? new Set<string>(); stuck.set(v.id, l); for (const w of [...aboardOf(v), ...(before?.vehicles[v.id] ? aboardOf(before.vehicles[v.id]) : [])]) l.add(w); }
    const waits = parked.some((id) => ![...(stuck.get(id) ?? [])].some((w) => moving.some((m) => aboardOf(start.vehicles[m]).includes(w))) && [...(stuck.get(id) ?? [])].some((w) => present.includes(w)));
    const settled = waits || events.some((e) => e.do === "alight" || e.do === "board") || still && parked.some((id) => aboardOf(start.vehicles[id]).length || start.vehicles[id].broken);
    if (settled && moving.length) { for (const id of moving) { start.vehicles[id].moving = false; const e = end.vehicles[id]; if (e.moving) { e.moving = false; if (aboardOf(e).length && !e.broken) e.set = true; } parked.push(id); } moving = []; }
    if (moving.length) {
      for (const id of parked) if (!aboardOf(end.vehicles[id]).length) end.vehicles[id].here = false;
      for (const w of present) if (!moving.some((id) => aboardOf(start.vehicles[id]).includes(w)) && !roadside.includes(w)) { roadside.push(w); off(end, w); off(start, w); foot(w); }
      parked = [];
    }
    if (events.some((e) => e.do === "alight")) halt = false;
    // (a script without place notes: the place its picture opens with)
    const head = sc.place ? "" : headingOf(sc.shot ?? "", cast.map((c) => c.name)) || spotOf(sc.shot ?? ""), at = head || (placeWord(sc.shot ?? "") ? "" : lastHead), h = head.toLowerCase(), was = lastHead.toLowerCase(), changed = elsewhere || !!h && (was ? !h.includes(was) && !was.includes(h) : /^(?:wall|rope|slope|deck|waves|breaker)$/.test(world?.surface?.kind ?? "")); lastHead = at;
    world = readWorld({ lines, place: nfc(sc.place ? (sc.place.detail ?? "").replace(/^[a-z]+: ?/, "") : at), moved: changed, prev: world, present: present.length ? present : [...new Set(lines.flatMap((l) => namedIn(l.text, cast)))], who: (s) => peopleIn(s, cast), sex: (id) => cast.find((c) => c.id === id)?.gender, riding: new Set(Object.values(end.vehicles).filter((v) => v.here).flatMap(aboardOf)), rode: new Set(Object.values(start.vehicles).filter((v) => v.here).flatMap(aboardOf)) });
    // (an aeroplane never stands or drives beside anybody: nothing draws one from the side with people next to it, and asking for it broke the whole staging)
    moving = moving.filter((id) => start.vehicles[id]?.kind !== "plane"); parked = parked.filter((id) => (start.vehicles[id] ?? end.vehicles[id])?.kind !== "plane");
    before = clone(end); scenes.push({ world, start, events, end, moving, ...(halt && moving.length ? { halt: true } : {}), parked, roadside: [...new Set(roadside)] });
    now = clone(end);
  });
  return { scenes, rides };
}
/** what breaks is part of a vehicle, not a vase */
const CRANKLIKE = re(/চেইন|চাকা|পাংচার|ইঞ্জিন|বিকল|\b(?:chain|t[iy]re|engine|break\w* down|broke down|punctur\w*)/i);

// ───────────── the weather ─────────────
const WEATHER: [Weather, RegExp][] = [
  ["storm", re(/\b(?:storm|stormy|thunder\w*|lightning|cyclone)\b|ঝড়|বজ্র|বিদ্যুৎ চমক|কালবৈশাখী/i)],
  ["rain", re(/\b(?:rain(?:s|y|ing|ed|fall|storm)?|drizzl\w*|downpour|pouring|monsoon)\b|বৃষ্টি|ঝুম|(?<![\u0980-\u09ff])বর্ষা(?:র|য়|কাল)?(?![\u0980-\u09ff])/i)],
  ["snow", re(/\b(?:snow\w*|blizzard|sleet)\b|তুষার/i)], ["fog", re(/\b(?:fog\w*|mist|haze|hazy)\b|কুয়াশা/i)], ["dust", re(/\b(?:dust storm|sandstorm|dusty wind)\b|ধুলোঝড়|ধূলিঝড়/i)],
  ["leaves", re(/\b(?:falling leaves|autumn leaves|leaves blow\w*)\b|ঝরা পাতা/i)], ["wind", re(/\b(?:windy|gust\w*|wind howls|howling wind|blowing wind)\b|দমকা হাওয়া|ঝোড়ো হাওয়া/i)],
];
/** the word is there and it is not weather: a storm of clapping, a rain of questions, a head full of storm */
const FIGURE = re(/(?:হাততালি|করতালি|প্রশ্ন|চিন্তা|অশ্রু|কান্না|হাসি|গালি|কথা|আবেগ|সমালোচনা|প্রশংসা|মন|মাথা|চোখ|বুক|ফুল|টাকা)(?:র|ের|য়|ে)?\s(?:\S+\s)?(?:ঝড়|বৃষ্টি)\S*|\b(?:storm|rain|hail|shower|thunder) of (?!rain|water)\w+|\bbrain-?storm\w*|\bstorm(?:s|ed|ing) (?:out|in|off|into|away|past|up)\b|\brain(?:s|ed|ing)? (?:down )?(?:punches|blows|kisses|money|insults|questions)\b|\bthunderous\b|\blightning[- ](?:fast|quick|speed)\b|\b(?:fast|quick) as lightning\b|\bmisty[- ]eye\w*|\brain ?(?:coat|bow|check)s?\b|\btake(?:s)? .{0,12} by storm\b/gi);
const NONE = re(/বৃষ্টি\S*\s(?:\S+\s)?(?:নেই|নাই|থেমে|থামল|থামে|হয় না|হবে না|ধরেছে)|ঝড়\S*\s(?:\S+\s)?(?:নেই|থেমে|থামল|থামে)|(?:বৃষ্টি|ঝড়)ের (?:পর|পরে|আগে)|\b(?:no|without|after the|before the) (?:\w+ )?(?:rain|storm|fog|snow|wind)\b|\b(?:rain|storm|fog|snow) (?:has |have )?(?:stop(?:s|ped)|clear(?:s|ed)|is over|lifts|ends|ended|passes|passed)\b|\bstops raining\b|\bnot rain\w*/gi);
const NAMED = re(/(?:বৃষ্টি|বর্ষা)\s(?:নামের|নামে এক|আপু|খালা)|\b(?:named|called) (?:rain|storm|misty)\b/gi);

/**
 * The weather a piece of the script really has. A simile is not weather ("ঝড়ের মতো ছুটছে"), nor a feeling, nor
 * somebody's name. `over`: the words say it has stopped. `names`: the cast, one of whom may be called Brishti.
 */
export function realWeather(text: string, names: readonly string[] = []): { is: Weather | null; over: boolean } {
  let s = nfc(text); const over = s.search(NONE) >= 0;
  s = s.replace(NONE, " ").replace(SIMILE, " ").replace(FIGURE, " ").replace(NAMED, " ");
  for (const n of names) { const w = nfc(n); if (WEATHER.some(([, r]) => r.test(w))) s = s.replace(new RegExp(`(?<![${B}A-Za-z])${esc(w)}(?:কে|র|ের|ও|ই)?(?![${B}A-Za-z])`, "gi"), " "); }
  for (const [k, r] of WEATHER) if (r.test(s)) return { is: k, over: false };
  return { is: null, over };
}
