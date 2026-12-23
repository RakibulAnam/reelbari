import { z } from "zod";
import { mention, ownWords } from "./beats";
import { readPropPath, readTravel, type Travel } from "../../remotion/stage/travel";
import { readSurfaces } from "../../remotion/stage/surfaces";
import type { BriefPlace, BriefScene } from "./brief";

/**
 * The Phase 2 kit, directed (MASTER §6 items 15–21): per shot, the water people stand in, the crowd that has
 * gathered, the ride, the set that rocks or shakes, the surfaces people sit or climb on, props moving on paths and
 * the light the shot is lit by. (The PLACE a set is composed from is chosen per set: sets.ts recipeFor.)
 *
 * Same rule as the Phase 1 kit (kit.ts): two sources for every choice — what the Director wrote, kept only when the
 * shot's own words or its place ask for it, and a code fallback read from those words — and nothing is sprinkled.
 * A shot whose words name no water, no gathering, no ride, no quake gets none of these fields, so most shots stay
 * exactly as before. The stage validator (contract.ts) still checks every value afterwards, and its budgets hold
 * (two crowds a shot, 200 people, 60 on a carrier, 4 set events).
 *
 * Pure and lenient: nothing here throws and nothing here calls a model.
 */

const loose = z.preprocess((v) => (v === undefined || v === null || v === "" ? undefined : v), z.unknown().optional());
/** what the Director may write on a shot for the Phase 2 kit (checked in shotKit2) */
export const Kit2ShotSchema = { water: loose, crowd: loose, crowds: loose, ride: loose, travel: loose, rock: loose, setMotion: loose, sit: loose, surfaces: loose, lighting: loose, paths: loose };
export type Kit2ShotRaw = Partial<Record<keyof typeof Kit2ShotSchema, unknown>>;
/** the Phase 2 fields of one shot, as the stage contract reads them */
export type Kit2Shot = { water?: Record<string, unknown>; crowds?: Record<string, unknown>[]; travel?: Travel; setMotion?: Record<string, unknown>; surfaces?: Record<string, unknown>[]; lighting?: Record<string, unknown>; paths?: Record<string, unknown>[] };

const obj = (v: unknown): Record<string, unknown> | undefined => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : undefined);
const fin = (v: unknown): number | undefined => { const n = typeof v === "string" ? parseFloat(v) : v; return typeof n === "number" && Number.isFinite(n) ? n : undefined; };
const clampN = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** a water level as the contract reads it (a number or curve keys) from whatever a small model wrote: 0.3, "0.3",
 *  "knee", [0.1, 0.4], { from, to }; undefined when it is none of those */
function levelOf(v: unknown): number | { t: number; v: number; ease?: string }[] | undefined {
  const n = fin(v);
  if (n !== undefined) return clampN(n > 1 ? n / 100 : n, 0, 1);
  if (typeof v === "string") { const w = v.toLowerCase(); return /ankle|গোড়ালি/.test(w) ? 0.1 : /knee|হাঁটু/.test(w) ? 0.2 : /waist|কোমর/.test(w) ? 0.35 : /chest|বুক/.test(w) ? 0.45 : /neck|গলা/.test(w) ? 0.55 : undefined; }
  const pair = (a: unknown, b: unknown) => { const x = levelOf(a), y = levelOf(b); return typeof x === "number" && typeof y === "number" ? [{ t: 0, v: x }, { t: 1, v: y, ease: "inOut" }] : undefined; };
  if (Array.isArray(v)) return v.every((k) => obj(k) && fin(obj(k)!.v) !== undefined) ? (v as { t: number; v: number }[]) : v.length >= 2 ? pair(v[0], v[v.length - 1]) : levelOf(v[0]);
  const o = obj(v);
  return o ? pair(o.from ?? o.start, o.to ?? o.end) ?? levelOf(o.level ?? o.v) : undefined;
}

// ───────────── what the words say (English and Bangla) ─────────────
const W_FLOOD = /\bflood(?:s|ed|ing|water)?\b|water (?:is )?(?:rising|rises|comes in|pours in|up to)|knee[- ]deep|waist[- ]deep|বন্যা|(?:পানি|জল) (?:উঠ|ঢুক|বাড়|বাড়|গড়ি|গড়ি)|নদী\S*(?:\s+\S+){0,3}\s+ঢুক|(?:গোড়ালি|গোড়ালি|হাঁটু|কোমর|বুক|গলা)\S*(?:\s+(?:সমান|পর্যন্ত|অবধি|ছুঁই ছুঁই))?\s+(?:পানি|জল)|জলমগ্ন|(?:পানিতে|জলে|বানে|ঘর|গ্রাম|রাস্তা) (?:\S+ )?ডুবে গেছে/i;
/** a flood that has only started to come in */
const W_SEEPS = /(?:পানি|জল) গড়ি|(?:পানি|জল) গড়ি|water (?:seeps|trickles|creeps)/i;
const W_RISING = /rising|rises|comes in|pours in|higher|উঠছে|বাড়ছে|ঢুকছে/i;
const W_WADE = /\b(?:wad(?:e|es|ing)|swim(?:s|ming)?|bath(?:e|es|ing)|dives?|jumps? into the (?:river|pond|water|lake|sea)|in the (?:river|pond|water|lake|sea)|splash(?:es|ing)?|fishing net|casts? (?:a|the) net)\b|সাঁতার|(?<!সূর্য\S*\s|চাঁদ\S*\s|বেলা\s|দিন\s)ডুব(?:\s|দ|\u09bf|সাঁতার|ে (?:যাচ্ছে মান|ম(?:রা|র)|গোসল))|গোসল|স্নান|নদীতে নাম|পুকুরে নাম|পানিতে নাম|জলে নাম|জাল ফেল/i;
const W_SEA = /\bsea\b|\bbeach\b|ocean|waves?\b|সমুদ্র|সাগর|সৈকত|ঢেউ/i;
const W_RIVER = /\briver\b|\bghat\b|নদী|ঘাট|খাল/i;
const W_POND = /\bpond\b|\blake\b|পুকুর|দিঘি|বিল|হ্রদ/i;
const W_BATH = /\bbath ?tub|bucket|\bbathroom\b|বালতি|বাথরুম|গামলা/i;
const W_FLOATS = /\b(?:float(?:s|ing)?|drift(?:s|ing)?|paper boat|slipper|sandal|bottle|pot)\b|ভাস|কাগজের নৌকা|চপ্পল|স্যান্ডেল|বোতল|হাঁড়ি|কলসি/i;

const W_CROWD = /\bcrowds?\b|\bmob\b|gathered|gathering|audience|spectators|onlookers|\bfans\b|the whole (?:village|class|market|neighbou?rhood)|everyone (?:gathers|watches|cheers|claps|runs)|people (?:gather|watch|cheer|clap|run|line up)|queue|ভিড়|জনতা|লোকজন|লোকের ভিড়|মানুষের ভিড়|দর্শক|সবাই (?:জড়ো|দেখ|হাততালি|দৌড়)|জড়ো হ|লাইনে দাঁড়|সারিবদ্ধ|গ্রামবাসী|মহল্লার লোক/i;
const W_CHEER = /cheer|clap|applau|celebrat|roar|hooray|হাততালি|উল্লাস|চিৎকার করে উঠ|হৈচৈ|জয়ধ্বনি|উৎসব/i;
const W_FLEE = /panic|flee|run(?:s)? away|scatter|scream|পালা|দৌড়ে পালা|চিৎকার|আতঙ্ক|ছুটে পালা/i;
const W_GATHER = /gather|crowd(?:s|ed)? (?:round|around)|form a ring|জড়ো|ঘিরে ধর/i;
const W_WALK = /march|procession|rally|walk(?:s|ing)? past|মিছিল|শোভাযাত্রা|র‍্যালি/i;
const W_PRAYER = /pray|namaz|jamaat|congregation|mosque|নামাজ|জামাত|মসজিদ|দোয়া/i;
const W_CLASS = /classroom|students|pupils|class (?:laughs|watches)|ছাত্র|ছাত্রী|শিক্ষার্থী|ক্লাসের সবাই/i;
const W_GHOSTS = /ghosts|spirits|ভূতের দল|ভূতেরা|প্রেতাত্মা/i;
const W_SEATED = /\bsit(?:s|ting)?\b|seated|audience|cinema|jatra|waz|iftar|বসে|বসা|দর্শক|যাত্রা|ওয়াজ|ইফতার/i;
const W_TRAFFIC = /traffic|jam\b|honk|যানজট|জ্যাম|হর্ন/i;

const VEHICLE: [RegExp, string][] = [
  [/rickshaw|রিকশা|রিক্সা/i, "rickshaw"], [/\bcng\b|auto ?rickshaw|tempo|সিএনজি|টেম্পো/i, "cng"], [/\bbus\b|বাস(?:ে|ের|টা)?\b/i, "bus"],
  [/\btrains?\b|\brail(?:way|road)?s?\b|ট্রেন|রেলগাড়ি|রেলে/i, "train"], [/\blaunch\b|ferry|steamer|লঞ্চ|ফেরি|স্টিমার/i, "launch"], [/\bboats?\b|নৌকা|ডিঙি/i, "boat"],
  [/\b(?:car|taxi|jeep|microbus)\b|গাড়ি|ট্যাক্সি|মাইক্রো/i, "car"], [/\b(?:bicycle|cycle|bike)\b|সাইকেল/i, "cycle"], [/\b(?:plane|aeroplane|airplane|flight)\b|বিমান|প্লেন/i, "plane"],
];
const W_MOVING = /\b(?:rides?|riding|travel(?:s|ling|ing)?|journey|on the way|heads? (?:home|to|for)|goes? (?:home|to)|going (?:home|to)|drives?|driving|speeds?|sails?|rows?|rowing|pedal(?:s|ling)?|commut|set(?:s)? off|leaves for|passes)\b|যাচ্ছে|চলছে|চলেছে|ফেরার পথে|পথে|যাত্রা|রওনা|চড়ে|চেপে|চালাচ্ছে|বাইছে|ভেসে চল/i;
const W_WINDOW = /out of the window|through the window|window seat|জানালা দিয়ে|জানালার পাশে/i;
/** getting off a ride: the shot is not a ride any more */
const W_GET_OFF = /\b(?:climbs? (?:down|off|out)|clambers? (?:down|off|out)|gets? (?:off|out|down)|steps? (?:down|off|out)|jumps? (?:down|off|out)|hops? (?:down|off|out)|alights?|dismounts?|arriv\w+ at)\b|নেমে|নামে(?!র)|নামল|নামলেন|পৌঁছ/i;
/** a ride that stops in the shot */
const W_HALT = /\b(?:stops?|stopped|brakes?|braked|halts?|pulls? up|parks?)\b|থামে|থামল|থেমে|ব্রেক/i;
/** somebody makes it go: the first one named is the driver */
const W_DRIVES = /\b(?:drives?|driving|pedals?|pedalling|pulls?|pulling|rows?|rowing|steers?|steering)\b|চালা|টান(?:ছে|ে)|বাইছে|বাইতে/i;
const W_ON_FOOT = /\bwalk(?:s|ing)? (?:home|to|along|down|through)|on foot|হেঁটে (?:যাচ্ছে|চল|বাড়ি)|হাঁটতে হাঁটতে/i;

const W_QUAKE = /earthquake|quake|tremor|ground shakes|everything shakes|ভূমিকম্প|কেঁপে উঠ|মাটি কাঁপ/i;
const W_CAPSIZE = /capsiz|overturn|tips over|turns over|উল্টে (?:যায়|গেল)|ডুবে (?:যায়|গেল)/i;
const W_ROUGH = /storm|rough|waves|rock(?:s|ing)|sway(?:s|ing)|lurch|ঝড়|ঢেউ|দুল|টলম/i;
const W_LIGHTS_FAIL = /power (?:cut|goes|fails)|load ?shedding|lights? (?:go out|went out|fail)|কারেন্ট চলে|লোডশেডিং|বাতি নিভে/i;

const W_STEPS = /\bsteps\b|stairs|ghat steps|সিঁড়ি|ঘাটের সিঁড়ি/i;
const W_BENCH = /\bbench(?:es)?\b|বেঞ্চ/i;
const W_MAT = /\bmat\b|on the floor|on the ground|পাটি|মাদুর|মাটিতে বসে|মেঝেতে বসে/i;
const W_ROOF = /on the roof|rooftop|ছাদে|ছাদের ওপর/i;
const W_STANDS = /stands|stadium|gallery|গ্যালারি|স্টেডিয়াম/i;

const W_JALI = /jali|lattice|জালি/i, W_BLINDS = /blinds|venetian/i, W_BARS = /\bbars\b|prison|jail|cell|lock ?up|গরাদ|হাজত|জেল/i, W_LEAVES = /under (?:a|the) tree|dappled|shade of|গাছের ছায়া|ছায়ায়/i, W_SUNBEAM = /sun(?:light|beam)s? (?:through|in)|light through the window|রোদ (?:এসে|পড়)|জানালা দিয়ে রোদ/i;
const W_GHOST = /ghost|haunt|spirit|horror|creepy|ভূত|পেত্নী|শাঁকচুন্নি|জ্বিন|ডাইনি|অশরীরী/i, W_FLICKER = /flicker|blinks?|নিভু নিভু|দপদপ|মিটমিট/i, W_SWING = /swinging bulb|bulb swings|ঝুলন্ত বাল্ব|বাল্ব দুল/i, W_UNDER = /torch under|flashlight under|টর্চ মুখের নিচে/i;
const W_LEAK = /roof leaks|leaking roof|drips? from the (?:roof|ceiling)|চাল দিয়ে পানি|ছাদ চুইয়ে|টিনের চাল ফুটো/i;
const W_RAIN_IN = /rain|storm|wind|ঝড়|বৃষ্টি|বাতাস/i;

const W_KITE = /\bkites?\b|ঘুড়ি/i, W_BALL = /ball bounces|bouncing ball|ball rolls|বল গড়ি|বল লাফ/i, W_PAPER_BOAT = /paper boat|কাগজের নৌকা/i, W_PLANE = /paper plane|কাগজের প্লেন|কাগজের বিমান/i, W_BALLOON = /balloon|বেলুন/i;

/** the pool a crowd is drawn from, from the words and the place */
function poolFor(words: string, recipe: string, place?: BriefPlace): string {
  if (W_GHOSTS.test(words)) return "ghost";
  if (W_PRAYER.test(words) || /mosque|eidgah/.test(recipe)) return "prayer";
  if (W_CLASS.test(words) || /class|school/.test(recipe)) return W_SEATED.test(words) || recipe === "classroom" ? "classroom" : "students";
  if (/jatra|waz|cinema|iftar/i.test(words)) return /jatra|যাত্রা/i.test(words) ? "jatra_audience" : /waz|ওয়াজ/i.test(words) ? "waz" : /iftar|ইফতার/i.test(words) ? "iftar_rows" : "cinema";
  if (/bazaar|market|haat|bazar|বাজার|হাট/i.test(`${words} ${recipe}`)) return "market";
  if (/street|lane|city|dhaka|station|rooftop|office/i.test(recipe) || place?.backdrop === "city") return "city";
  return "village";
}

/** a crowd from the words: who they are, how many, sitting or standing, and what they do */
function crowdFromWords(words: string, recipe: string, place: BriefPlace | undefined, busy: string | undefined): Record<string, unknown> | null {
  const traffic = W_TRAFFIC.test(words) && !!place && !place.indoor;
  if (traffic) return { id: "traffic", kind: "vehicles", pool: "traffic", count: 14, keys: [{ t: 0, state: /honk|হর্ন/i.test(words) ? "honk" : "jam" }] };
  const named = W_CROWD.test(words) || W_GHOSTS.test(words) || (W_PRAYER.test(words) && /jamaat|congregation|জামাত|কাতার/i.test(words));
  if (!named && !(busy === "busy" || busy === "packed")) return null;
  const pool = poolFor(words, recipe, place);
  const seated = W_SEATED.test(words) || ["classroom", "jatra_audience", "waz", "iftar_rows", "cinema", "prayer"].includes(pool);
  // sixty people only when this shot's words say so; a packed place alone gives a fuller background, not a wall of people
  const count = place?.indoor ? (seated ? 18 : 12) : /whole (?:village|market)|huge|hundreds|packed|stadium|সবাই|হাজার|শত শত/i.test(words) ? 60 : named ? (busy === "packed" ? 34 : 26) : busy === "packed" ? 14 : 10;
  const state = W_FLEE.test(words) ? "flee" : W_CHEER.test(words) ? (seated ? "seated_cheer" : "cheer") : W_GATHER.test(words) ? "gather" : W_WALK.test(words) ? "walk" : seated ? "seated" : "idle";
  const out: Record<string, unknown> = { id: "crowd", kind: "people", pool, count, keys: [{ t: 0, state: state === "cheer" || state === "seated_cheer" || state === "flee" ? (seated ? "seated" : "idle") : state }, ...(state === "cheer" || state === "seated_cheer" || state === "flee" ? [{ t: 0.35, state }] : [])] };
  if (seated) { out.posture = pool === "prayer" ? "kneel_rows" : place?.indoor && pool !== "jatra_audience" && pool !== "waz" ? "sit_chair" : "sit_ground"; out.formation = "rows"; }
  if (state === "gather") out.formation = "ring";
  // a standing crowd keeps to the back of the place, so the leads and the place itself stay in view
  else if (!seated && state !== "flee") out.region = "back";
  return out;
}

/** water from the words: a flood rising, somebody wading or swimming, a bath; null when nobody is in water */
function waterFromWords(words: string, recipe: string, place: BriefPlace | undefined): Record<string, unknown> | null {
  const floats = W_FLOATS.test(words) ? [{ kind: /paper boat|কাগজের নৌকা/i.test(words) ? "boat" : /slipper|sandal|চপ্পল|স্যান্ডেল/i.test(words) ? "slipper" : /bottle|বোতল/i.test(words) ? "bottle" : /pot|হাঁড়ি|কলসি/i.test(words) ? "pot" : "leaf" }, { kind: "hyacinth" }] : undefined;
  if (W_FLOOD.test(words)) {
    const rising = W_RISING.test(words);
    return { kind: "flood", place: "all", level: /waist|কোমর/i.test(words) ? 0.21 : W_SEEPS.test(words) ? [{ t: 0, v: 0.02 }, { t: 1, v: 0.1, ease: "inOut" }] : rising ? [{ t: 0, v: 0.06 }, { t: 1, v: 0.2, ease: "inOut" }] : 0.14, color: undefined, flow: 0.15, ...(floats ? { floats } : {}) };
  }
  if (W_BATH.test(words) && /bath|tub|bucket|গোসল|গামলা|বালতি/i.test(words)) return { kind: "bath", place: "pool", level: 0.6 };
  if (!W_WADE.test(words)) return null;
  const outdoor = !place?.indoor;
  if (!outdoor) return null;
  const kind = W_SEA.test(words) || /beach/.test(recipe) ? "sea" : W_POND.test(words) || /pond|ghat/.test(recipe) && !W_RIVER.test(words) ? "pond" : "river";
  const deep = /swim|dives?|সাঁতার|ডুব\s|ডুবসাঁতার/i.test(words);
  return { kind, place: kind === "pond" ? "pool" : kind === "sea" ? "back" : "front", level: deep ? 0.45 : 0.25, flow: kind === "river" ? 0.5 : 0, ...(floats ? { floats } : {}) };
}

/** a ride from the words: a vehicle named AND moving (a parked rickshaw is set dressing, not a ride) */
function rideFromWords(words: string, recipe: string, place: BriefPlace | undefined, light: string): Travel | null {
  const v = VEHICLE.find(([re]) => re.test(words))?.[1] ?? (/bus_inside|launch_cabin|train/.test(recipe) ? (recipe.includes("launch") ? "launch" : recipe.includes("train") ? "train" : "bus") : undefined);
  const onFoot = !v && W_ON_FOOT.test(words) && !place?.indoor;
  if (!v && !onFoot) return null;
  if (!W_MOVING.test(words) && !onFoot) return null;
  const carrier = v ?? "feet";
  const through: string[] = [];
  const add = (r: string) => { if (!through.includes(r)) through.push(r); };
  // the places the words pass through, in the order they are named; else the place's own kind
  for (const [re, r] of [[/city|town|street|dhaka|শহর|ঢাকা/i, "city"], [/village|গ্রাম/i, "village"], [/field|paddy|ক্ষেত|মাঠ/i, "field"], [/river|নদী/i, "river"], [/highway|motorway|মহাসড়ক|হাইওয়ে/i, "highway"], [/forest|jungle|বন|জঙ্গল/i, "forest"], [/sea|beach|সমুদ্র|সৈকত/i, "beach"]] as [RegExp, string][]) {
    const m = re.exec(words); if (m) add(r);
  }
  if (!through.length) add(/river|ghat|launch|boat/.test(recipe) || carrier === "boat" || carrier === "launch" ? "river" : /village|field|path/.test(recipe) || place?.backdrop === "village" || place?.backdrop === "field" ? "village" : "city");
  const view = W_WINDOW.test(words) || /inside|cabin/.test(recipe) ? "window" : "side";
  return readTravel({ carrier, through, view, light, speed: /fast|speeds|races|জোরে|দ্রুত/i.test(words) ? "fast" : undefined });
}

/** the set moving: a quake, a capsize, a boat rocking on rough water, the lights failing */
function motionFromWords(words: string, carrier: string | undefined, onBoat: boolean): Record<string, unknown> | null {
  if (W_QUAKE.test(words)) return { frame: "world", events: [{ t: 0.3, kind: "quake" }], loose: "topple", actors: "stagger" };
  if ((onBoat || carrier === "boat" || carrier === "launch") && W_CAPSIZE.test(words)) return { frame: "world", events: [{ t: 0.55, kind: "capsize" }], loose: "slide", actors: "slide" };
  if (onBoat || carrier === "boat" || carrier === "launch") {
    const rough = W_ROUGH.test(words);
    return { frame: "world", pivot: "keel", rock: { period: rough ? 1.8 : 3, roll: rough ? 8 : 3, pitch: rough ? 2 : 0.6 }, keys: [], loose: rough ? "slide" : "fixed", actors: rough ? "stagger" : "brace" };
  }
  if (W_LIGHTS_FAIL.test(words)) return { frame: "world", events: [{ t: 0.4, kind: "lights_fail" }] };
  return null;
}

function surfacesFromWords(words: string, crowd: Record<string, unknown> | null, place: BriefPlace | undefined): Record<string, unknown>[] | null {
  if (W_STANDS.test(words) && crowd) return [{ id: "stands", support: "stands", x0: 4, x1: 96, depth: 0.1, rows: 4 }];
  if (W_STEPS.test(words)) return [{ id: "steps", support: "steps", x0: 10, x1: 90, depth: 0.25, rows: 3 }];
  if (W_ROOF.test(words) && /bus|বাস/i.test(words)) return [{ id: "bus_roof", support: "bus_roof", x0: 20, x1: 80, depth: 0.2, carrier: true }];
  if (W_BENCH.test(words) && crowd) return [{ id: "benches", support: "benches", x0: 8, x1: 92, depth: 0.3, rows: 2 }];
  if (W_MAT.test(words) && crowd && !place?.indoor) return [{ id: "mat", support: "mat", x0: 12, x1: 88, depth: 0.3 }];
  return null;
}

function lightingFromWords(words: string, place: BriefPlace | undefined, night: boolean, hasWindow: boolean, weather: string | null): Record<string, unknown> | null {
  const out: Record<string, unknown> = {};
  if (W_JALI.test(words)) out.gobo = "jali";
  else if (W_BLINDS.test(words)) out.gobo = "blinds";
  else if (W_BARS.test(words) && place?.indoor) out.gobo = "bars";
  else if (W_LEAVES.test(words) && !place?.indoor) out.gobo = "leaves";
  else if (W_SUNBEAM.test(words) && place?.indoor && !night) out.gobo = "window";
  if (W_GHOST.test(words) && (night || W_FLICKER.test(words))) out.horror = W_SWING.test(words) ? "bulb" : W_UNDER.test(words) ? "under" : W_FLICKER.test(words) ? "flicker" : place?.indoor ? "flicker" : "sodium";
  if (W_LEAK.test(words) && place?.indoor) out.leak = 0.6;
  if (place?.indoor && hasWindow && (W_RAIN_IN.test(words) || /rain|storm|wind|snow/.test(weather ?? ""))) out.window = /storm|ঝড়/i.test(words) || weather === "storm" ? "storm" : /wind|বাতাস/i.test(words) || weather === "wind" ? "wind" : weather === "snow" ? "snow" : "rain";
  return Object.keys(out).length ? out : null;
}

function pathsFromWords(words: string, place: BriefPlace | undefined): Record<string, unknown>[] | null {
  const out: Record<string, unknown>[] = [];
  if (W_KITE.test(words) && !place?.indoor) out.push({ prop: "kite", path: "kite", from: { x: 260, y: 1500 }, to: { x: 760, y: 420 }, t0: 0, t1: 1, loop: true });
  if (W_BALL.test(words)) out.push({ prop: "ball", path: "bounce", from: { x: 160, y: 1560 }, to: { x: 940, y: 1560 }, t0: 0.15, t1: 0.85 });
  if (W_PAPER_BOAT.test(words)) out.push({ prop: "boat", path: "river", from: { x: 120, y: 1640 }, to: { x: 980, y: 1600 }, t0: 0, t1: 1, scale: 0.45 });
  if (W_PLANE.test(words)) out.push({ prop: "paper_plane", path: "flutter", from: { x: 200, y: 900 }, to: { x: 900, y: 1300 }, t0: 0.2, t1: 0.8 });
  if (W_BALLOON.test(words) && /float|fly|rise|উড়|ভেসে/i.test(words)) out.push({ prop: "balloon", path: "flutter", from: { x: 540, y: 1400 }, to: { x: 640, y: 200 }, t0: 0.2, t1: 1 });
  return out.length ? out.slice(0, 2) : null;
}

/**
 * The Phase 2 fields of one shot. `raw` is what the Director wrote (any shape); `words` the shot's own words (what is
 * SEEN and a narrator's line); `recipe` the place recipe of the shot's set; `light` its light.
 */
export function shotKit2(o: {
  index: number; words: string; raw?: Kit2ShotRaw; scene?: BriefScene; place?: BriefPlace; recipe?: string; light?: string; weather?: string | null;
  /** the set's recipe crowd modifier (sets.ts recipeFor): a busy or packed place gets a background crowd */
  crowdMod?: string;
  pieces: { id: string; what: string; use?: string }[];
  /** the people of the reel by id: whoever the words name with the vehicle rides it */
  names?: ReadonlyMap<string, string>;
  /** the shot before this one, for a ride that goes on while somebody speaks */
  before?: { travel?: unknown; set?: number; seen: string }; set?: number;
  /** reel-wide counts so far (mutated): a reel never turns into a crowd or a ride in every shot */
  budget: { crowds: number; rides: number; water: number };
}): Kit2Shot {
  const words = o.words ?? "", recipe = o.recipe ?? "", place = o.place, raw = o.raw ?? {};
  const night = o.light === "night" || o.light === "lit" || place?.time === "night";
  const light = night ? "night" : o.light === "evening" || place?.time === "evening" ? "evening" : "day";
  const out: Kit2Shot = {};
  const busy = o.crowdMod;

  // ── the ride first: on a ride the set's own pieces stay home, so it must be what the words really say ──
  // (the shot's OWN words: a section heading in brackets, "(The Ride: rickshaw splashing…)", is another beat's)
  const own = ownWords(words);
  const aiRide = readTravel(raw.ride ?? raw.travel);
  const wordRide = rideFromWords(own, recipe, place, light);
  let ride = aiRide && (wordRide || (VEHICLE.some(([re]) => re.test(own)) && W_MOVING.test(own))) ? { ...aiRide, light: aiRide.light === "day" ? (light as Travel["light"]) : aiRide.light } : wordRide;
  // somebody climbs down or gets off: the ride is over in this shot (they cannot step off a rolling rickshaw); a ride
  // that stops slows to a halt where the words say it does
  if (ride && W_GET_OFF.test(own)) ride = null;
  else if (ride && ride.carrier !== "feet") {
    const at = own.search(W_HALT);
    if (at >= 0) { const t = Math.max(0.2, Math.min(0.85, at / Math.max(1, own.length))); ride = { ...ride, speedKeys: [{ t: 0, v: 1 }, { t: Math.max(0.05, t - 0.15), v: 1 }, { t, v: 0, ease: "out" as const }, { t: 1, v: 0 }] }; }
  }
  // the same scene goes on ("(The ride: ...)" is its heading) and nobody has got off: they talk on the road, not beside a parked rickshaw
  const goesOn = readTravel(o.before?.travel), head = /^\s*\(([^:)]*):\s*([^)]*)\)\s*$/.exec(o.scene?.seen ?? "")?.[2]?.replace(/[\s…।.]+$/, "");
  if (!ride && goesOn && !goesOn.speedKeys && o.before!.set === o.set && head && o.before!.seen.includes(head) && !W_GET_OFF.test(o.words ?? "")) ride = { ...goesOn, goesOn: true };
  // who is on it, as the words say: whoever is named first beside the vehicle rides or drives it, the others named come along
  if (ride && !ride.driver && o.names && ride.carrier !== "feet") {
    const s = (own.match(/[^.!?।]+/g) ?? []).find((x) => VEHICLE.some(([re, k]) => k === ride!.carrier && re.test(x))) ?? "", at = (text: string) => [...o.names!].map(([id, n]) => ({ id, i: mention(text, [n, ...n.split(/\s+/).filter((q) => q.length > 2)]) })).filter((q) => q.i < Infinity).sort((p, q) => p.i - q.i).map((q) => q.id), on = at(s), by = at(s.split(/[,;]/).find((x) => W_DRIVES.test(x) && at(x).length) ?? "")[0]; // ("Grandma sits in the rickshaw, Ratan drives it": the one the driving word belongs to)
    if (on.length && (ride.carrier === "cycle" || W_DRIVES.test(s))) ride = { ...ride, driver: by ?? on[0], riders: at(own) };
  }
  if (ride && o.budget.rides < 6) { out.travel = ride; o.budget.rides++; }

  // ── water: only where somebody is in it, or the place floods ──
  const aiWater = obj(raw.water) ?? (typeof raw.water === "number" ? { level: raw.water } : undefined);
  const wordWater = waterFromWords(words, recipe, place);
  const waterOk = !!wordWater || W_FLOOD.test(words) || W_WADE.test(words);
  const water = aiWater && waterOk ? { ...wordWater, ...aiWater, level: levelOf(aiWater.level) ?? wordWater?.level ?? 0.25 } : wordWater;
  // people must stay readable: a flood rises at most to the chest of somebody standing, a river or pond to the neck
  if (water) { const top = water.kind === "flood" ? 0.38 : water.kind === "bath" ? 0.8 : 0.5; const lv = water.level; water.level = Array.isArray(lv) ? lv.map((k: { t: number; v: number }) => ({ ...k, v: clampN(k.v, 0, top) })) : clampN(fin(lv) ?? 0.25, 0, top); }
  if (water && !out.travel && o.budget.water < 8) { out.water = water; o.budget.water++; }

  // ── crowds: people gathered, an audience, traffic; at most two (the validator's budget) ──
  const aiCrowds = (Array.isArray(raw.crowds) ? raw.crowds : raw.crowd !== undefined ? [raw.crowd] : []).map(obj).filter((c): c is Record<string, unknown> => !!c);
  const wordCrowd = crowdFromWords(words, recipe, place, busy);
  const crowdOk = !!wordCrowd || W_CROWD.test(words);
  // the place's own crowd modifier caps the head count: a lane the recipe calls "few" or "empty" never fills with 26 people
  // and only words that say a huge crowd (or a whole village) let the AI's head count past three dozen
  const huge = /whole (?:village|market)|huge|hundreds|packed|stadium|সবাই|হাজার|শত শত/i.test(words);
  const cap = busy === "empty" ? 6 : busy === "few" ? 9 : place?.indoor ? 40 : huge ? 120 : 36;
  const crowds = (aiCrowds.length && crowdOk ? aiCrowds.map((c) => ({ ...(wordCrowd ?? {}), ...c, count: clampN(fin(c.count) ?? fin(wordCrowd?.count) ?? 20, 1, cap) })) : wordCrowd ? [{ ...wordCrowd, count: clampN(fin(wordCrowd.count) ?? 14, 1, cap) }] : []).slice(0, 2);
  // on a ride the ground stays behind: a standing crowd would float beside the carrier (traffic and riders on it stay)
  const riding = !!out.travel;
  const kept = riding ? crowds.filter((c) => { const r = c as Record<string, unknown>; return r.kind === "vehicles" || /^on\(/.test(String(r.region ?? "")); }) : crowds;
  if (kept.length && o.budget.crowds < 10) { out.crowds = kept; o.budget.crowds++; }

  // ── the set moves: a quake, a boat on the water, the lights failing ──
  // aboard a boat or a launch that is not travelling this shot (a piece of the set, or the words put them on deck)
  const onBoat = !out.travel && /boat|launch|নৌকা|লঞ্চ/i.test(words) && (o.pieces.some((p) => /boat|launch|নৌকা|লঞ্চ/i.test(`${p.id} ${p.what}`)) || /\bdeck\b|on board|aboard|rocks|ডেকে|দুল/i.test(words));
  const aiMotion = obj(raw.setMotion ?? raw.rock);
  const wordMotion = motionFromWords(words, out.travel?.carrier, onBoat);
  const motion = aiMotion && wordMotion ? { ...wordMotion, ...aiMotion } : wordMotion;
  if (motion) out.setMotion = motion;

  // ── surfaces people sit, stand or climb on (steps, stands, a bus roof, mats) ──
  const aiSurf = readSurfaces(raw.surfaces ?? raw.sit);
  const wordSurf = surfacesFromWords(words, out.crowds?.[0] ?? null, place);
  if (aiSurf.length && (wordSurf || out.crowds)) out.surfaces = aiSurf.slice(0, 3) as unknown as Record<string, unknown>[];
  else if (wordSurf) out.surfaces = wordSurf;
  // a crowd on the steps or in the stands sits on them
  if (out.surfaces && out.crowds?.length && !/^(?:ring|line|on)\(/.test(String(out.crowds[0].region ?? ""))) out.crowds[0] = { ...out.crowds[0], region: `on(${String(out.surfaces[0].id ?? "steps")})`, count: Math.min(60, fin(out.crowds[0].count) ?? 20) };

  // ── the light the shot is lit by ──
  const hasWindow = o.pieces.some((p) => /window|জানালা/i.test(`${p.id} ${p.what}`) || p.use === "wall" && /window/i.test(p.what));
  const aiLight = obj(raw.lighting) ?? (typeof raw.lighting === "string" ? { gobo: raw.lighting } : undefined);
  const wordLight = lightingFromWords(words, place, night, hasWindow, o.weather ?? null);
  const lit = aiLight && wordLight ? { ...wordLight, ...aiLight } : wordLight;
  if (lit && !out.travel) out.lighting = lit;

  // ── props on paths: a kite, a bouncing ball, a paper boat ──
  const aiPaths = (Array.isArray(raw.paths) ? raw.paths : []).map((p, i) => (readPropPath(p, i) ? (p as Record<string, unknown>) : null)).filter((p): p is Record<string, unknown> => !!p);
  const wordPaths = pathsFromWords(words, place);
  const paths = aiPaths.length && wordPaths ? aiPaths.slice(0, 2) : wordPaths;
  if (paths) out.paths = paths;
  return out;
}

/** the Director's prompt lines for the Phase 2 kit (one paragraph, appended to the field list) */
export const KIT2_PROMPT = `- water: ONLY when somebody is IN water or the place floods: { kind: river | pond | sea | flood | bath, level: 0..1 (or { from, to } when it rises), floats: [{ kind: slipper | pot | bottle | log | leaf | boat | hyacinth | cloth | ball }] }.
- crowd: ONLY when people have gathered, an audience watches, a market is busy, or traffic is jammed: { pool: village | city | school | market | prayer | ghost | jatra_audience | waz | classroom | traffic, count (6 to 60), posture: stand | sit_ground | sit_chair, keys: [{ at, state: idle | cheer | gather | flee | walk | seated | seated_cheer }] }. The named cast stays in front; the crowd is the background.
- ride: ONLY when a vehicle is MOVING with people on it: { carrier: rickshaw | cycle | cng | car | bus | train | boat | launch | plane | feet, through: [city | village | field | river | highway | forest | beach], view: side | window }.
- rock: ONLY for a boat or launch on the water, an earthquake, or the lights failing: { rock: { period, roll }, events: [{ at, kind: quake | capsize | lights_fail }] }.
- sit: ONLY when a crowd sits on steps, stands, benches, a mat or a bus roof: { support: steps | stands | benches | mat | bus_roof }.
- lighting: ONLY when the words name it: { gobo: window | jali | blinds | bars | leaves, horror: flicker | bulb | under | sodium, leak: 0..1 (a leaking roof), window: rain | storm | wind }.
- paths: ONLY for a kite, a bouncing ball, a paper boat, a paper plane or a balloon that moves across the picture: [{ prop: kite | ball | boat | paper_plane | balloon }].`;
