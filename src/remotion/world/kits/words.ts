import type { Assembly } from "../types";

/**
 * From what a script calls a machine to what a machine IS: what it goes on, by what, how big, how many it takes, and what sticks out
 * of it. Nothing here is a picture. A noun nobody has listed still says a lot ("a flying boat with two propellers", "ছয় পায়ের
 * হাঁটা যন্ত্র"), and the rest is a plain guess; kits/build.ts puts exactly these words together.
 */
type Goes = NonNullable<Assembly["goes"]>;
export type Form = "tower" | "vessel" | "capsule" | "bubble" | "boat" | "board" | "beast" | "man" | "frame" | "cab" | "coach" | "bench" | "arm" | "saucer" | "basket" | "crate" | "wing";
export type Attrs = {
  form: Form; on: Goes["on"]; by: Goes["by"]; /** m: along, up, across */ size: [number, number, number]; seats: number; top: number;
  c: string; c2: string; wheels: number; legs: number; arms: number; wings: number; rotors: number; roof: boolean; /** what it carries on top or before it */ gear: string[]; closed: boolean;
};
type Row = [name: string, words: string, a: Partial<Attrs>];
/** what the nouns of stories mean; sizes in metres */
const ROWS: Row[] = [
  ["rocket", "space ?rocket|rocket ?ship|rocket|রকেট", { form: "tower", on: "space", by: "rocket", size: [3.4, 12, 3.4], seats: 2, top: 400, c: "#f1ece0", c2: "#d8433a", closed: true }],
  ["submarine", "submarine|submersible|bathyscaphe|সাবমেরিন|ডুবোজাহাজ", { form: "vessel", on: "underwater", by: "screw", size: [8, 3.6, 2.6], seats: 2, top: 6, c: "#e6b12f", c2: "#c9483a", closed: true }],
  ["saucer", "ufo|flying saucer|saucer|alien (?:ship|craft)|উড়ন্ত চাকতি|ইউএফও", { form: "saucer", on: "air", by: "jet", size: [6, 2.6, 6], seats: 2, top: 60, c: "#a9b4c2", c2: "#58c27d", closed: true }],
  ["spacecraft", "space ?(?:craft|ship|shuttle|capsule|station|vehicle)|lunar (?:module|lander)|lander|satellite|মহাকাশ(?:যান| যান|ের জাহাজ)|নভোযান|নভোখেয়াযান|স্পেসশিপ", { form: "capsule", on: "space", by: "jet", size: [7, 4.4, 3.4], seats: 2, top: 60, c: "#e9e6dc", c2: "#3e6fae", closed: true }],
  ["helicopter", "helicopter|chopper|হেলিকপ্টার", { form: "bubble", on: "air", by: "rotor", size: [8, 3.2, 2], seats: 2, top: 50, c: "#d84a3a", c2: "#f2e6c8", rotors: 1, roof: true }],
  ["cablecar", "cable ?cars?|cable ?way|ropeway|rope ?way|gondola lift|chair ?lift|ski ?lift|কেবল ?কার|কেব্‌ল ?কার|ক্যাবল ?কার|রোপওয়ে", { form: "cab", on: "air", by: "none", size: [4.4, 2.6, 2.2], seats: 4, top: 6, c: "#d8433a", c2: "#f3ead6", wheels: 0, closed: true, roof: true }],
  ["drone", "drone|quadcopter|ড্রোন", { form: "crate", on: "air", by: "rotor", size: [1.1, 0.4, 1.1], seats: 0, top: 15, c: "#3b4350", c2: "#e2574c", rotors: 4 }],
  ["balloon", "hot[- ]air balloon|balloon ride|gas balloon|airship|zeppelin|বেলুনে চড়|উড়ন্ত বেলুন|গরম হাওয়ার বেলুন", { form: "basket", on: "air", by: "none", size: [6, 10, 6], seats: 2, top: 5, c: "#e2574c", c2: "#f4c542" }],
  ["sailboat", "sail(?:ing)? ?boat|sailing ship|yacht|catamaran|dinghy|পালতোলা(?: নৌকা)?|পাল তোলা(?: নৌকা)?|পালের নৌকা", { form: "boat", on: "water", by: "sail", size: [5.4, 6.4, 1.8], seats: 2, top: 7, c: "#a8623a", c2: "#f3ead6" }],
  ["jetski", "jet ?ski|water scooter|জেট ?স্কি", { form: "boat", on: "water", by: "jet", size: [2.8, 1.1, 1.1], seats: 2, top: 18, c: "#2f7fb5", c2: "#f4c542" }],
  ["speedboat", "speed ?boat|motor ?boat|lifeboat|স্পিড ?বোট|ইঞ্জিনের নৌকা|ইঞ্জিন নৌকা", { form: "boat", on: "water", by: "screw", size: [5, 1.5, 1.9], seats: 3, top: 15, c: "#e9e4d8", c2: "#d8433a" }],
  ["raft", "raft|ভেলা", { form: "board", on: "water", by: "oar", size: [3, 0.4, 2], seats: 2, top: 1.2, c: "#a87443", c2: "#7d5530" }],
  ["surfboard", "surf ?board|surfing board|সার্ফ ?বোর্ড|সার্ফিং বোর্ড", { form: "board", on: "water", by: "none", size: [2.1, 0.1, 0.56], seats: 1, top: 9, c: "#fff1d2", c2: "#e0523f" }],
  ["snowboard", "snow ?board|sledge|sled|sleigh|toboggan|স্লেজ|স্নোবোর্ড", { form: "board", on: "snow", by: "runner", size: [1.7, 0.3, 0.5], seats: 1, top: 12, c: "#c9483a", c2: "#f3ead6" }],
  ["skateboard", "skate ?board|hover ?board|স্কেট ?বোর্ড", { form: "board", on: "road", by: "wheels", size: [0.9, 0.14, 0.24], seats: 1, top: 6, c: "#d8743a", c2: "#2c3038", wheels: 4 }],
  ["horse", "horse|pony|stallion|mare|ঘোড়া|অশ্ব", { form: "beast", on: "ground", by: "legs", size: [2.3, 1.95, 0.6], seats: 1, top: 10, c: "#8a5533", c2: "#3a2418", legs: 4 }],
  ["donkey", "donkey|mule|zebra|গাধা|খচ্চর", { form: "beast", on: "ground", by: "legs", size: [1.7, 1.5, 0.5], seats: 1, top: 6, c: "#8d857b", c2: "#4a443e", legs: 4 }],
  ["camel", "camel|উট", { form: "beast", on: "ground", by: "legs", size: [2.7, 2.5, 0.75], seats: 1, top: 6, c: "#c99a5b", c2: "#8a6233", legs: 4, gear: ["hump"] }],
  ["elephant", "elephant|হাতি", { form: "beast", on: "ground", by: "legs", size: [3.4, 2.9, 1.5], seats: 2, top: 4, c: "#8f959c", c2: "#6c7178", legs: 4, gear: ["trunk"] }],
  ["ox", "ox|bull|buffalo|ষাঁড়|বলদ|মহিষ", { form: "beast", on: "ground", by: "legs", size: [2.2, 1.6, 0.75], seats: 1, top: 4, c: "#e6dccb", c2: "#5b4636", legs: 4, gear: ["horns"] }],
  ["excavator", "excavator|digger|backhoe|এক্সকাভেটর|মাটি কাটার (?:মেশিন|যন্ত্র)|ভেকু", { form: "arm", on: "ground", by: "wheels", size: [6.4, 4.2, 2.4], seats: 1, top: 1.5, c: "#eab02c", c2: "#3a3f48", gear: ["tracks", "bucket"], roof: true }],
  ["crane", "crane|ক্রেন", { form: "arm", on: "road", by: "wheels", size: [6, 9, 2.4], seats: 1, top: 4, c: "#eab02c", c2: "#d8433a", wheels: 6, gear: ["hook"], roof: true }],
  ["bulldozer", "bulldozer|বুলডোজার", { form: "cab", on: "ground", by: "wheels", size: [4.4, 2.9, 2.6], seats: 1, top: 2, c: "#eab02c", c2: "#3a3f48", gear: ["tracks", "blade"], roof: true }],
  ["tank", "army tank|battle tank|tank|ট্যাংক|ট্যাঙ্ক", { form: "crate", on: "ground", by: "wheels", size: [5.4, 2.5, 3], seats: 0, top: 10, c: "#6d7a4c", c2: "#4b5535", gear: ["tracks", "gun"] }],
  ["tractor", "tractor|power tiller|ট্রাক্টর|পাওয়ার টিলার", { form: "frame", on: "ground", by: "wheels", size: [3.2, 2.5, 1.9], seats: 1, top: 6, c: "#d8433a", c2: "#f4c542", wheels: 4, gear: ["bigwheels", "engine", "chimney"], roof: true }],
  ["robot", "robot|android|mech|cyborg|রোবট|যন্ত্রমানব", { form: "man", on: "ground", by: "legs", size: [0.8, 1.9, 1.1], seats: 0, top: 1.6, c: "#9fb0c0", c2: "#e2574c", legs: 2, arms: 2 }],
  ["truck", "truck|lorry|pick-?up|ট্রাক|পিকআপ|লরি", { form: "coach", on: "road", by: "wheels", size: [6.4, 2.9, 2.2], seats: 2, top: 20, c: "#e8ab2c", c2: "#9a5c33", wheels: 6, gear: ["bed"], roof: true }],
  ["ambulance", "ambulance|অ্যাম্বুলেন্স|এম্বুলেন্স", { form: "coach", on: "road", by: "wheels", size: [5, 2.5, 2], seats: 2, top: 25, c: "#f3f0e8", c2: "#d8433a", wheels: 4, gear: ["beacon", "cross"], roof: true }],
  ["fire engine", "fire ?(?:engine|truck|brigade)|দমকল(?:ের গাড়ি)?|ফায়ার সার্ভিসের গাড়ি", { form: "coach", on: "road", by: "wheels", size: [7, 3, 2.3], seats: 2, top: 22, c: "#d8362c", c2: "#f4f0e4", wheels: 6, gear: ["beacon", "ladder"], roof: true }],
  ["minibus", "micro ?bus|mini ?(?:bus|van)|camper ?van|caravan|মাইক্রোবাস|মিনিবাস|লেগুনা", { form: "coach", on: "road", by: "wheels", size: [4.8, 2.2, 1.9], seats: 4, top: 25, c: "#e9e4d8", c2: "#3e6fae", wheels: 4, roof: true }],
  // (a van for goods: shut sides, windows only for who drives)
  ["van", "(?:cargo|delivery|bread|milk|post|mail|police|bakery|ice ?cream|panel|removal|cream|parcel) ?van|van|ডেলিভারি ভ্যান|কাভার্ড ভ্যান|পুলিশ ভ্যান", { form: "coach", on: "road", by: "wheels", size: [4.6, 2.3, 1.9], seats: 2, top: 25, c: "#efe6d2", c2: "#c8553d", wheels: 4, gear: ["box"], roof: true }],
  ["cart", "(?:bullock|ox|horse|hand|push)[- ]?cart|cart|wagon|carriage|গরুর গাড়ি|ঘোড়ার গাড়ি|ঠেলাগাড়ি|ঠেলা|ভ্যানগাড়ি|ভ্যান", { form: "bench", on: "road", by: "wheels", size: [2.6, 1.3, 1.5], seats: 3, top: 2.5, c: "#a87443", c2: "#7d5530", wheels: 2 }],
  ["scooter", "scooter|moped|স্কুটার|স্কুটি", { form: "frame", on: "road", by: "wheels", size: [1.7, 1.1, 0.6], seats: 2, top: 14, c: "#58a5a0", c2: "#f3ead6", wheels: 2, gear: ["engine"] }],
  // the eleven carriers of the stage, the same way
  ["rickshaw", "cycle rickshaw|rickshaw|রিকশা", { form: "frame", on: "road", by: "wheels", size: [2.9, 2.1, 1.2], seats: 3, top: 4, c: "#c9382f", c2: "#2f8f6b", wheels: 3, gear: ["pedals", "hood"] }],
  ["cycle", "(?:bi|push)?cycle|bike|সাইকেল", { form: "frame", on: "road", by: "wheels", size: [1.75, 1.05, 0.5], seats: 2, top: 6, c: "#2f7f8f", c2: "#2c3038", wheels: 2, gear: ["pedals"] }],
  ["motorbike", "motor[- ]?(?:bike|cycle)|মোটর ?সাইকেল|মোটরবাইক|বাইক|হোন্ডা", { form: "frame", on: "road", by: "wheels", size: [2.05, 1.1, 0.7], seats: 2, top: 20, c: "#c9382f", c2: "#8d97a3", wheels: 2, gear: ["engine"] }],
  ["cng", "cng|auto ?rickshaw|tuk[- ]?tuk|সিএনজি|অটো ?রিকশা|অটো|ইজিবাইক", { form: "cab", on: "road", by: "wheels", size: [2.7, 1.9, 1.35], seats: 3, top: 12, c: "#1f8a4c", c2: "#7a4a2c", wheels: 3, roof: true }],
  ["car", "race ?car|racing car|taxi|jeep|car|গাড়ি|ট্যাক্সি|জিপ", { form: "cab", on: "road", by: "wheels", size: [4.2, 1.6, 1.75], seats: 4, top: 25, c: "#3f86b8", c2: "#e9e4d8", wheels: 4, roof: true }],
  ["bus", "bus|বাস", { form: "coach", on: "road", by: "wheels", size: [9, 3, 2.4], seats: 8, top: 18, c: "#d8593a", c2: "#f3dfae", wheels: 4, roof: true }],
  ["train", "steam (?:engine|train)|locomotive|train|tram|metro|ট্রেন|রেলগাড়ি|মেট্রো ?রেল", { form: "coach", on: "rail", by: "wheels", size: [13, 3.6, 2.7], seats: 8, top: 25, c: "#2f7a5b", c2: "#eccb5a", wheels: 8, roof: true }],
  ["launch", "launch(?![- ]?(?:fields?|pads?|sites?|zones?|areas?|towers?|centers?|centres?|days?|party|base|control|ramps?)\\b)|steamer|ferry|ship|cruise|barge|trawler|tanker|frigate|house ?boat|tug ?boat|vessel|লঞ্চ|জাহাজ|স্টিমার|ফেরি", { form: "coach", on: "water", by: "screw", size: [18, 7, 4.4], seats: 8, top: 7, c: "#e9e4d8", c2: "#3e6fae", roof: true }],
  ["boat", "canoe|kayak|gondola|punt|coracle|felucca|pirogue|sampan|row(?:ing)? ?boat|boat|নৌকা|ডিঙি|ডিঙ্গি|সাম্পান", { form: "boat", on: "water", by: "oar", size: [6, 1.7, 1.5], seats: 3, top: 2, c: "#6d4a2f", c2: "#c9a25e", gear: ["hood"] }],
  ["plane", "aeroplane|airplane|aircraft|jet plane|fighter jet|glider|plane|বিমান|উড়োজাহাজ|প্লেন", { form: "wing", on: "air", by: "wing", size: [9, 3.2, 10], seats: 2, top: 70, c: "#efe9dc", c2: "#3e7fc0", wings: 2, closed: true }],
];
const B = "[^\\p{L}\\p{M}\\p{N}]", re = (w: string) => { try { return new RegExp(`(?:^|${B})(?:${w})(?:s|es|য়|য়|য়ে|য়ে|ের|য়ের|র|টা|টি|টার|টির|টাকে|টিকে|কে|তে|এ|ে|টায়|টিতে|গুলো|গুলোর)?(?=$|${B})`, "iu"); } catch { return /$^/; } };
let rows: { name: string; re: RegExp; a: Partial<Attrs> }[] | null = null;
const table = () => (rows ??= ROWS.map(([name, w, a]) => ({ name, re: re(w), a })));
/** the listed noun in some words, the one that comes last: "a rocket on a truck" is about neither more than the other, a "toy car horse" is a horse */
export function nounIn(text: string): { name: string; at: number; long: number } | null {
  let best: { name: string; at: number; long: number } | null = null;
  for (const r of table()) { const m = r.re.exec(text); if (m && (!best || m[0].length > best.long)) best = { name: r.name, at: m.index, long: m[0].length }; }
  return best;
}
export const NOUNS = (): string[] => ROWS.map((r) => r[0]);
/** every listed noun in a text, each once, in the order they are said; a longer one hides the one inside it ("cycle rickshaw" is no cycle) */
export function nounsIn(text: string): { name: string; at: number; said: string }[] {
  const all: { name: string; at: number; said: string }[] = []; for (const r of table()) { const m = r.re.exec(text); if (m) all.push({ name: r.name, at: m.index, said: m[0].trim() }); }
  return all.filter((a) => !all.some((b) => b !== a && b.said.length > a.said.length && a.at >= b.at - 1 && a.at + a.said.length <= b.at + b.said.length + 2)).sort((a, b) => a.at - b.at);
}
const COLOURS: [RegExp, string][] = [[/\bred\b|লাল/i, "#cf3a30"], [/\bblue\b|নীল/i, "#3a73b5"], [/\bgreen\b|সবুজ/i, "#3f8f58"], [/\byellow\b|হলুদ/i, "#eab830"], [/\borange\b|কমলা/i, "#e5802f"], [/\bpurple\b|বেগুনি/i, "#7a55a5"], [/\bpink\b|গোলাপি/i, "#e58aa5"], [/\bwhite\b|সাদা/i, "#f1ede4"], [/\bblack\b|কালো/i, "#33343c"], [/\bgold(?:en)?\b|সোনালি/i, "#d9a63a"], [/\bsilver\b|রুপালি/i, "#b3bcc6"], [/\bbrown\b|বাদামি/i, "#8a5533"]];
const NUM: Record<string, number> = { one: 1, a: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, এক: 1, দুই: 2, দু: 2, তিন: 3, চার: 4, পাঁচ: 5, ছয়: 6, আট: 8, দশ: 10 };
const count = (t: string, thing: string, some: number): number => { const m0 = new RegExp(`(?:(\\d+|[a-z]+|[\\u0980-\\u09ff]+)[ -]?(?:টা |টি |টা|টি|জোড়া )?(?:[a-z]+ )?)?(?:${thing})`, "iu"), said = new RegExp(`(?<![a-z\\u0980-\\u09ff])(\\d+|[০-৯]+|${Object.keys(NUM).join("|")})(?:টা|টি|জোড়া)?[ -](?:[a-z]+ )?(?:${thing})`, "iu").exec(t), m = said ?? m0.exec(t); if (!m) return 0; const w = (m[1] ?? "").toLowerCase().replace(/(?:টা|টি)$/, ""), n = /^[০-৯0-9]+$/.test(w) ? Number([...w].map((c) => (c >= "০" ? "০১২৩৪৫৬৭৮৯".indexOf(c) : c)).join("")) : NUM[w]; return Math.max(1, Math.min(10, n || some)); };

/** what the words say it is; a listed noun gives the plain facts and the other words change them. Read once for the same words: a ride is asked for several times in every picture */
export function attrsOf(what: string, seed = 1): Attrs & { noun: string | null } {
  const k = `${seed}|${what}`; let a = known.get(k); if (!a) { if (known.size > 400) known.clear(); known.set(k, (a = read(what, seed))); } return structuredClone(a);
}
const known = new Map<string, Attrs & { noun: string | null }>();
function read(what: string, seed: number): Attrs & { noun: string | null } {
  const t = ` ${what} `, hit = nounIn(t), row = hit ? ROWS.find((r) => r[0] === hit.name)![2] : undefined, has = (r: RegExp) => r.test(t);
  const flies = has(/\bfl(?:y|ies|ying)|winged|\bair\b|\bsky\b|উড়|আকাশ/i), swims = has(/\bwater|\bsea\b|\briver|float|amphib|পানি|জল|সমুদ্র|নদী|ভাস/i), deep = has(/under ?water|deep|dive|diving|ডুব|পানির নিচে/i), space = has(/\bspace|\bmoon|\bmars|মহাকাশ|চাঁদ/i), snow = has(/\bsnow|\bice\b|বরফ|তুষার/i);
  const legs = count(t, "leg(?:s|ged)?|পা(?:য়ের|ওয়ালা|য়ে)?(?= )|walking", 4), wheels = count(t, "wheel(?:s|ed)?|চাকা(?:র|ওয়ালা)?", 4), wings = count(t, "wing(?:s|ed)?|ডানা(?:র|ওয়ালা)?|পাখাওয়ালা", 2), arms = count(t, "arm(?:s|ed)?(?= )|হাত(?:ওয়ালা|ের)?(?= )|claws?", 2), rotors = count(t, "rotors?|propellers?|প্রপেলার|পাখা(?= )", 1);
  const palette = ["#d8743a", "#3f86b8", "#58a578", "#c9483a", "#e0ae35", "#7a6bb0"], base: Attrs = { form: "cab", on: "road", by: "wheels", size: [3, 1.8, 1.6], seats: 2, top: 10, c: palette[Math.abs(Math.round(seed)) % palette.length], c2: "#efe6d2", wheels: 4, legs: 0, arms: 0, wings: 0, rotors: 0, roof: false, gear: [], closed: false };
  const a: Attrs = { ...base, ...(row ? { wheels: 0 } : {}), ...row, gear: [...(row?.gear ?? [])] };
  if (!row) {
    // nobody has listed it: what it goes on and by follows from the words, its body from what it is for
    if (space) Object.assign(a, { form: "capsule", on: "space", by: "rocket", wheels: 0, closed: true, size: [5, 3.4, 3] });
    else if (deep) Object.assign(a, { form: "vessel", on: "underwater", by: "screw", wheels: 0, closed: true, size: [5, 2.6, 2] });
    else if (flies) Object.assign(a, { form: "cab", on: "air", by: rotors && !wings ? "rotor" : "wing", wheels: wheels || 3, rotors: rotors || 1, wings: wings || (rotors ? 0 : 2) });
    else if (swims) Object.assign(a, { form: "boat", on: "water", by: "screw", wheels: 0, size: [4.4, 1.6, 1.7] });
    else if (legs) Object.assign(a, { on: "ground", by: "legs", wheels: 0, legs, size: [3, 3, 2.2] });
    else if (snow) Object.assign(a, { on: "snow", by: "runner", wheels: 0 });
    // a machine that stands and works: no seat to drive off on
    else if (has(/machine|device|engine|apparatus|generator|computer|printer|press|mill|pump|telescope|যন্ত্র|মেশিন|কল\b|পাম্প|ইঞ্জিন/i) && !wheels) Object.assign(a, { form: "crate", on: "ground", by: "none", wheels: 0, seats: 0, size: [1.6, 1.7, 1.1], top: 0, gear: ["dial", "gears", "lamp"] });
    // wheels are there when the words, or what kind of thing it is, ask for them; anything else on the ground stands on runners
    else if (!wheels && !has(/vehicle|truck|lorry|\bvan\b|cart|wagon|trolley|tractor|buggy|carriage|rover|\bdriv|roll|গাড়ি|গাড়ি|যান|চালা/i)) Object.assign(a, { on: "ground", by: "runner", wheels: 0 });
  } else {
    // "a flying car", "a car with wings", "a rocket with wheels"
    if (flies && a.on !== "air" && a.on !== "space") { a.on = "air"; a.by = rotors ? "rotor" : "wing"; a.top = Math.max(a.top, 30); if (!rotors) a.wings = 2; }
    if (deep && a.on === "water") { a.on = "underwater"; }
    if (legs && has(/\blegg?|পায়ের|পাওয়ালা/i) && a.form !== "beast" && a.form !== "man") { a.by = "legs"; a.wheels = 0; a.on = "ground"; }
  }
  if (legs && has(/\blegs?\b|legged|walking|পায়ের|পাওয়ালা/i)) a.legs = legs; if (wheels && has(/wheel|চাকা/i)) a.wheels = wheels; if (wings) a.wings = wings; if (arms) a.arms = arms; if (rotors && has(/rotor|propeller|প্রপেলার|পাখা/i)) a.rotors = rotors;
  for (const [r, g] of [[/drill|ড্রিল|খনন/i, "drill"], [/crane|hook|হুক/i, "hook"], [/bucket|shovel|dig/i, "bucket"], [/ladder|মই/i, "ladder"], [/track|caterpillar/i, "tracks"], [/cannon|gun|কামান/i, "gun"], [/lamp|light|beacon|বাতি/i, "beacon"], [/chimney|steam|smoke|ধোঁয়া|বাষ্প/i, "chimney"], [/antenna|radar|dish|অ্যান্টেনা/i, "dish"], [/gear|cog|গিয়ার/i, "gears"], [/hood|canopy|ছাউনি|ছই/i, "hood"], [/\bsail|পাল\b/i, "sail"], [/\bpaddle/i, "paddle"], [/magnet|চুম্বক/i, "hook"], [/basket|ঝুড়ি/i, "bed"]] as const) if (r.test(t) && !a.gear.includes(g)) a.gear.push(g);
  if (a.gear.includes("tracks") && !row) { a.by = "wheels"; a.top = 3; a.size = [3, 2.1, 1.9]; a.gear = a.gear.filter((g) => !/^(?:dial|gears|lamp)$/.test(g)); }
  const col = COLOURS.find(([r]) => r.test(t)); if (col) a.c = col[1];
  const k = has(/\b(?:giant|huge|enormous|gigantic|massive)\b|বিশাল|দৈত্যাকার|প্রকাণ্ড/i) ? 2 : has(/\bbig\b|\blarge\b|বড়/i) ? 1.25 : has(/\b(?:tiny|toy|model|miniature)\b|খেলনা|ক্ষুদে/i) ? 0.22 : has(/\b(?:small|little|mini)\b|ছোট/i) ? 0.8 : 1; a.size = a.size.map((v) => v * k) as Attrs["size"]; if (k < 0.5) a.seats = 0; /* ("a boat for 3": nobody sits beside it) */ const many = /\bfor (\d)\b/.exec(what); if (many && a.seats && a.seats < +many[1]) a.seats = +many[1];
  // a robot is something to sit in only when it is big
  if (a.form === "man" && k >= 2) { a.seats = 1; a.size = [2.2, 5.2, 3]; }
  if (/\bopen\b|খোলা/i.test(t)) { a.roof = false; a.gear = a.gear.filter((g) => g !== "hood"); }
  return { ...a, noun: hit?.name ?? null };
}
