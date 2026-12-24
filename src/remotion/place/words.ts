import { RECIPES, type Recipe, type Slot } from "./recipes";
import type { PlaceSpec } from "../world/types";
import { TIMES, type Condition, type PlaceMods, type Season, type TimeName } from "./types";

/**
 * Words → a place: which recipe a few words describe, and which modifiers they imply ("a rainy night in the
 * village during Eid"). Pure data and regular expressions with no drawing code, so the server (the studio's set
 * planner) can use it without loading any art.
 */
const isAscii = (s: string) => /^[\x00-\x7f]+$/.test(s);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const has = (text: string, w: string) => (isAscii(w) ? new RegExp(`(^|[^a-z0-9])${esc(w)}([^a-z0-9]|$)`, "i").test(text) : text.includes(w));

// ───────────── bare places: true, and nothing in them that nobody told ─────────────
/** the fewest facts a place has: what closes it in, what one stands on, what is far away */
export type Bare = { shell: PlaceSpec["shell"]; ground: PlaceSpec["ground"]; horizon: PlaceSpec["horizon"]["kind"]; /** the sky there is black at any hour */ night?: true };
const SHELLS = "open|room|corridor|cabin|cave|void", GROUNDS = "earth|grass|sand|rock|snow|ice|road|tiles|planks|metal|water|cloud|none", HORIZONS = "sky|sea|hills|mountains|city|forest|stars|wall|none";
const BARE_ID = new RegExp(`^bare_(${SHELLS})_(${GROUNDS})_(${HORIZONS})$`);
/** a bare place has an id like a recipe has ("bare_open_rock_stars"): a staging keeps it, and any player can draw it again from the id alone */
export const bareId = (b: Bare) => `bare_${b.shell}_${b.ground}_${b.horizon}`;
export const bareOf = (id: unknown): Bare | undefined => { const m = typeof id === "string" ? BARE_ID.exec(id.trim().toLowerCase()) : null; return m ? { shell: m[1] as Bare["shell"], ground: m[2] as Bare["ground"], horizon: m[3] as Bare["horizon"], ...(m[3] === "stars" ? { night: true as const } : {}) } : undefined; };
export const OPEN_BARE: Bare = { shell: "open", ground: "earth", horizon: "sky" }, ROOM_BARE: Bare = { shell: "room", ground: "tiles", horizon: "wall" };
const FY = 1240;
const FAR_OF: Record<Bare["horizon"], string | null> = { sky: "field_horizon", sea: "sea_horizon", hills: "hills_low", mountains: "hills_low", city: "skyline_modern", forest: "jungle_canopy", stars: null, wall: "wall_plaster", none: null };
const FLOOR_OF: Record<Bare["ground"], [part: string, colours?: string[]]> = {
  earth: ["ground_sand", ["#b08a62", "#a98560", "#b8946c"]], grass: ["ground_grass"], sand: ["ground_sand", ["#e6c88e", "#dcbc82"]], rock: ["ground_sand", ["#8d8a88", "#7f7c7a"]], snow: ["ground_sand", ["#eef3fa", "#e6edf6"]], ice: ["ground_sand", ["#cfe6f2", "#c2deee"]],
  road: ["ground_road"], tiles: ["floor_tile"], planks: ["floor_wood"], metal: ["floor_tile"], water: ["ground_water"], cloud: ["ground_sand", ["#f4f6fb"]], none: ["ground_sand", ["#141a30"]],
};
/** The grammar of a bare place: sky or wall, ground, one line far away. No hut, no tree, no palm, no bird, no person. */
export function bareRecipe(b: Bare): Recipe {
  const out = b.shell === "open" || b.shell === "void", dark = b.horizon === "stars" || b.shell === "void", farPart = out ? FAR_OF[b.horizon] : "wall_plaster", [floor, colours] = FLOOR_OF[b.ground], full = { x: [0.5, 0.5] as [number, number], y: FY, w: 1800 };
  const wall = b.shell === "cabin" ? ["#aab4c0", "#9fabb8"] : b.shell === "cave" ? ["#5a524c", "#4e4842"] : ["#c9d3da", "#d8d2c4", "#c4d2c6"], stone = b.horizon === "mountains" ? { farA: ["#8a93a4"], farB: ["#6f7a8e"] } : {};
  return {
    id: bareId(b), name: { en: "an open place with nothing in it", bn: "খালি জায়গা" }, group: out ? "natural" : "interior", outdoor: out, words: [], tags: ["bare"], says: "only what the script says: ground, sky or wall",
    layers: {
      ...(out ? { sky: [{ from: ["sky_dome"], ...full, y: FY + 80, o: { h: 1500 } }, { from: ["stars"], x: [0.5, 0.5], y: FY - 380, w: 1500, o: { h: 860 } }, ...(dark ? [] : [{ from: ["sun"], x: [0.6, 0.85], y: [240, 330] }, { from: ["moon"], x: [0.62, 0.86], y: [210, 300] }] as Slot[])] as Slot[] } : {}),
      ...(farPart ? { far: [{ from: [farPart], ...full }] as Slot[] } : {}),
      ground: [{ from: [floor], ...full, o: { h: 760, ...(b.ground === "water" ? { kind: b.horizon === "sea" ? "sea" : "lake", shore: 1 } : {}) } }],
    },
    // (only the stage's own light words are left: a black sky at noon is a night hour)
    defaults: { weather: "clear", season: "hemonto", ...(dark ? { hour: 23 } : {}) },
    pal: { ...(colours ? { ground: colours } : {}), ...stone, ...(out ? {} : { wall, floor: b.shell === "cabin" || b.ground === "metal" ? ["#8c96a2"] : b.shell === "cave" ? ["#4a443e"] : ["#cfc8ba", "#d6d2c8"] }) },
    ...(out ? {} : { depth: { sky: 0.9, far: 0.92, mid: 0.95, ground: 1, near: 1, framers: 1.2 } }),
  };
}

/** a figure of speech: nothing in it is there ("a sea of people", "over the moon", "চাঁদের মতো মুখ") */
const FIGURES: RegExp[] = ([
  /(?:\S+\s+){1,3}(?:মতো|মতন|ন্যায়|ন্যায়)(?=\s|$|[।,.])|(?:^|\s)যেন\s[^।,.]*/g, /\b(?:like|as if|as though)\b[^.,;!?]*|\bas \w+ as\b[^.,;!?]*/gi,
  /\b(?:sea|ocean|river|flood|wave|mountain|sky|storm|desert|forest|avalanche|tide)s? of (?!(?:water|sand|ice|snow|rock|fire|lava|trees?|galilee|japan|marmara|mars|mercury|venus|the )\b)\w+/gi,
  /\bover the moon\b|\bcloud nine\b|\bbreak(?:s|ing)? the ice\b|\bon thin ice\b|\btip of the iceberg\b|\bice[- ]?cream\w*|\bparking spaces?\b|\bpersonal space\b|\b(?:out of|enough|more|less|some|head|living|storage|disk) space\b|\bspace bar\b|\bsurf(?:s|ed|ing)? (?:the )?(?:web|net|internet|channels?|sofas?|couch\w*)\b|\bhead (?:is|was) swimming\b|\bswim(?:s|ming)? in (?:money|cash|debt|data)\b/gi,
  /\b(?:drown\w*|buried|under ?water|sink(?:s|ing)?|sank|swamped|flooded|snowed under|deep) (?:in|with|under|by) (?:\w+ )?(?:debts?|loans?|bills?|work|paperwork|emails?|calls|messages|love|thought|sorrow|grief|tears|sleep|requests|orders|homework)\b/gi,
  /\b(?:market|stock|price|share)s? (?:crash\w*|plunge\w*|div(?:e|es|ed)|sink\w*|slid\w*|tumbl\w*)|\btime (?:flies|flew)\b|\bmountains? to climb\b|\bclimb\w* the (?:ladder|ranks|charts)\b|\bcorporate ladder\b|\bskates? over\b|\bup in the air\b|\bfalls? (?:in love|asleep|ill|silent|apart|behind|for)\b|\bfell (?:in love|asleep|ill|silent|apart|behind|for)\b/gi,
  /(?:প্রেমে|প্রেমের|ভালোবাসায়|ভালবাসায়|চিন্তায়|কাজে|ঋণে|ঋণের|দেনায়|ঘুমে|সুখে|দুঃখে|শোকে|ভাবনায়|স্মৃতিতে|গানে|আনন্দে|অন্ধকারে|মেসেজে|কান্নায়|খুশিতে|স্বপ্নে)\s(?:\S+\s){0,2}(?:ডুব|ভাস|ভেসে|সাঁতার|পড়|পড়|উড়|উড়)\S*/g,
  /(?:মানুষের|জনতার|লোকের|কাজের|টাকার|ঋণের|দুঃখের|সুখের|স্বপ্নের|কান্নার|ভালোবাসার|চিন্তার|স্মৃতির|আলোর|জনতা|কথার|ফুলের)\s(?:সাগর|সমুদ্র|ঢেউ|ঢল|পাহাড়|পাহাড়|বন্যা|নদী|স্রোত|ঝড়|ঝড়|আকাশ)\S*/g, /আকাশ (?:ভেঙে|থেকে পড়|থেকে পড়)|আকাশকুসুম|বরফ\s?(?:গলা|গলল|গলে)|চাঁদের (?:হাট|টুকরো|আলো|আলোয়|আলোয়|কণা)|মাথায় আকাশ|(?:ভয়ে|লজ্জায়|রাগে)\s(?:জমে|পাথর|বরফ|আগুন)\S*|আইসক্রিম/g,
  // a hand that waves is no sea
  /(?<!\b(?:the|big|huge|high|giant|rough|of|by|in|as) )\bwaves? (?:goodbye|hello|hi|back|(?:his|her|their|both|a|one) (?:\w+ )?(?:hands?|arms?|flag|scarf|hat|stick|torch|ticket|paper|letter)|(?:to|at)(?= (?!the (?:shore|beach|sea|pier|coast|rocks))\w))/gi,
  // seen in a picture, on a screen or in the mind
  /\b(?:calendar|posters?|pictures?|paintings?|photo\w*|murals?|postcards?|magazines?|tv|television|screens?|snow globe)\b[^.,;!?]{0,24}\b(?:shows?|showing|of|with|plays?)\b[^.,;!?]*/gi, /(?:ছবি|ক্যালেন্ডার|পোস্টার|টিভি|পর্দা|ফ্রেম|ম্যাগাজিন|সিনেমা)(?:তে|য়|য়|ে|র|টায়)\s[^।,.!?]*|চোখে (?:\S+ ){0,4}(?:ভেসে|ভাস)\S*/g,
  // wished for, talked about, painted or on a screen: it is not here
  /\b(?:dream(?:s|t|ed|ing)?|stor(?:y|ies)|book|film|movie|picture|photo\w*|poster|painting|drawing|postcard|map|model|video|song|talks?|talking|reads?|thinks?|speaks?) (?:of|about) (?:the |a |an )?(?:\w+ ){0,3}\w+|\b(?:wants?|wish(?:es)?|hopes?|plans?|longs?) to [^.,;!?]*|\b(?:never|not|isn't|wasn't|aren't|no longer|don't|doesn't|didn't|can't|cannot|without|instead of) (?:\w+ ){0,4}(?:in|on|under|into|to|at|near|swim|climb|fly|dive|surf|see|the|a)\b[^.,;!?]*/gi,
  /[^।.,!?;]*(?:স্বপ্ন দেখ|স্বপ্ন ছিল|গল্প (?:শোন|বল|পড়|পড়)|ছবি (?:আঁক|দেখ|তোল)|সিনেমা|পোস্টার|মানচিত্র|যেতে চা|যাব একদিন|(?:ে|য়|য়|তে|মাটি|নয়) নয়|(?:ে|য়|য়|তে) (?:যায়নি|যায়নি|যাইনি|নেই|নাই))[^।.,!?;]*/g,
] as RegExp[]).map((r) => new RegExp(r.source.normalize("NFC"), r.flags)); // (য় and ড় are written in two ways: both sides one way)
/** The words with the figures of speech, the wishes and the denials taken out: what is left is there. */
export const literal = (text: string): string => FIGURES.reduce((t, r) => t.replace(r, (m) => " ".repeat(m.length)), text.normalize("NFC"));

/** a Bangla place word stands alone or with its ending; an English one after a preposition, or as the place's own name */
const BNW = "(?<![\\u0980-\\u09ff])", AT = "(?:\\b(?:climb(?:s|ing|ed)?|scal(?:es|ing|ed)|in|on|at|across|through|over|into|inside|under|up|down|by|along|onto|to|above|near|beside|off|from|reach(?:es)?|of|beneath|around)\\s(?:(?!and\\b|with\\b)[\\w'’-]+\\s){0,4}?)";
type PlaceNoun = { key: string; /** Bangla: the noun by itself, only where the words are the name of a place */ alone?: string; en: string; bn?: string; /** Bangla endings that say somebody is there */ at?: string; is: Bare; /** strong: the words alone are enough, no preposition */ own?: true; /** a composed recipe already draws it truly */ drawn?: true };
const IN = "(?:ে|তে|য়|য়|র (?:উপর|ওপর|ভেতর|ভিতর|নিচ|তল|মাঝ|বুক|পিঠ|ধার|পাড়|পাড়|কিনার|গভীর|মাটি|পৃষ্ঠ)\\S*|ের (?:উপর|ওপর|ভেতর|ভিতর|নিচ|তল|মাঝ|বুক|পিঠ|ধার|পাড়|পাড়|কিনার|গভীর|মাটি|পৃষ্ঠ|চূড়া|চূড়া|গা)\\S*)";
const PLACE_NOUNS: PlaceNoun[] = [
  { key: "station_space", en: "(?:inside|aboard|in|on|through) (?:the |a |an )?(?:\\w+ ){0,2}(?:space ?(?:ship|craft|station)|space capsule|orbital \\w+|space shuttle|(?:orbiting|space) (?:lab\\w*|module|station)|rocket(?:'s)? (?:cabin|cockpit))", bn: "(?:মহাকাশ\\s?(?:যান|স্টেশন|কেন্দ্র)|নভোযান|রকেট)(?:ে|টির|ের|র)? ?(?:ভেতর|ভিতর|কেবিন|ভিতরে)\\S*|মহাকাশ\\s?(?:যানে|স্টেশনে)|নভোযানে", at: "", own: true, is: { shell: "cabin", ground: "metal", horizon: "stars", night: true } },
  { key: "space", alone: "মহাকাশ|মহাশূন্য", en: "spacewalk\\w*|(?:outer|deep|open) space|in(?:to)? (?:the )?(?:\\w+ )?space(?! (?:between|of|for|where|to))|in (?:\\w+ )?orbit|orbits? (?:the )?(?:earth|moon|planet)|outside the (?:space )?(?:station|capsule|spaceship)", bn: "মহাকাশে|মহাশূন্যে|কক্ষপথে|মহাকাশের", at: "", own: true, is: { shell: "void", ground: "none", horizon: "stars", night: true } },
  { key: "moon", alone: "চাঁদ", en: "on the moon(?:'s surface)?|lunar (?!new|year|month|calendar|eclipse|cycle)\\w+|moon (?:surface|landscape|rover|dust|crater|rock)s?|the moon's \\w+|the moon's surface|moon ?walk on|(?:across|over) the moon|surface of the moon|moon base", bn: "চাঁদে(?!র)|চন্দ্রযান\\S*|চাঁদের (?:\\S+ ){0,2}(?:ঢাল|পাহাড়|ধুলো|মাটি|বুক|পিঠ|পৃষ্ঠ|গর্ত|ধুলো|ধুলা|উপর|ওপর)\\S*", at: "", own: true, is: { shell: "open", ground: "rock", horizon: "stars", night: true } },
  { key: "mars", alone: "মঙ্গল ?গ্রহ", en: "(?:on|across|over|around) mars|martian \\w+|\\w+ of mars(?! (?:bar|and venus))|(?:the )?red planet", bn: "মঙ্গলে(?!র)|মঙ্গলের (?:মাটি|বুক|পৃষ্ঠ|উপর|ওপর)\\S*|মঙ্গল\\s?গ্রহে(?!র)", at: "", own: true, is: { shell: "open", ground: "sand", horizon: "hills" } },
  { key: "submarine", alone: "সাবমেরিন|ডুবোজাহাজ", en: "(?:inside|in|aboard) (?:the |a |an )?(?:\\w+ )?submarine|submarine(?:'s)? (?:cabin|control room)", bn: "সাবমেরিনে(?!র)|সাবমেরিনের (?:ভেতর|ভিতর|কেবিন)\\S*|ডুবোজাহাজে(?!র)|ডুবোজাহাজের (?:ভেতর|ভিতর)\\S*", at: "", own: true, is: { shell: "cabin", ground: "metal", horizon: "wall" } },
  { key: "under_water", en: "under ?(?:the )?water|under the (?:sea|ocean|waves|surface of the water)|beneath the (?:\\w+ )?(?:sea|ocean|waves|water|surface of the)|(?:sea|ocean) ?(?:floor|bed)|bottom of the (?:sea|ocean|lake|river|pool|pond)|coral reef|deep in the (?:sea|ocean|lake)|scuba", bn: "(?:পানি|জল|সাগর|সমুদ্র|নদী|পুকুর|হ্রদ|লেক)(?:ের|র) (?:নিচ|তল|গভীর|অতল|ভেতর|ভিতর)\\S*|প্রবাল প্রাচীর\\S*|প্রবালের", at: "", own: true, is: { shell: "open", ground: "sand", horizon: "none" } },
  { key: "volcano", en: "volcano\\w*|crater(?: rim)?|lava (?:field|lake|flow)s?", bn: "আগ্নেয়গিরি|আগ্নেয়গিরি", at: IN.replace("(?:", "(?:|র|টা|"), own: true, is: { shell: "open", ground: "rock", horizon: "mountains" } },
  { key: "launch_pad", en: "launch ?pad|space ?port|launch site", bn: "(?:রকেট )?উৎক্ষেপণ (?:মঞ্চ|কেন্দ্র|প্যাড)\\S*|লঞ্চ\\s?প্যাড\\S*", at: "", own: true, is: { shell: "open", ground: "metal", horizon: "sky" } },
  { key: "ring", en: "boxing ring|wrestling ring|(?:boxing|fight) (?:hall|arena)", bn: "বক্সিং\\s?রিং\\S*|কুস্তির (?:রিং|আখড়া)\\S*|রিংয়ে|রিংয়ে", at: "", own: true, is: { shell: "room", ground: "planks", horizon: "wall" } },
  { key: "court", en: "(?:basketball|badminton|volleyball|squash|indoor) (?:court|hall)|sports hall", bn: "(?:বাস্কেটবল|ব্যাডমিন্টন|ভলিবল)(?:ের)?\\s?(?:কোর্ট|মাঠ|হল)\\S*", at: "", own: true, is: { shell: "room", ground: "planks", horizon: "wall" } },
  { key: "tennis", en: "tennis court", bn: "টেনিস\\s?কোর্ট\\S*", at: "", own: true, is: { shell: "open", ground: "earth", horizon: "sky" } },
  { key: "rink", en: "(?:ice|skating) rink|frozen (?:lake|river|pond|sea)|(?:sheet|field) of ice|ice field|icy lake", bn: "জমাট (?:হ্রদ|নদী|লেক|পুকুর)\\S*|জমে যাওয়া (?:হ্রদ|নদী|লেক|পুকুর)\\S*|বরফের (?:রিঙ্ক|মাঠ|হ্রদ)\\S*|বরফ জমা (?:হ্রদ|নদী|লেক|পুকুর)\\S*", at: "", own: true, is: { shell: "open", ground: "ice", horizon: "mountains" } },
  { key: "stadium", en: "stadium|(?:football|soccer|cricket|rugby|hockey) (?:pitch|field|ground)|goal ?mouth|penalty (?:area|spot|box)|running track|athletics track", bn: "স্টেডিয়াম\\S*|স্টেডিয়াম\\S*|(?:ফুটবল|ক্রিকেট|হকি)(?:ের)?\\s?মাঠ\\S*|পেনাল্টি (?:বক্স|এরিয়া)\\S*", at: "", own: true, is: { shell: "open", ground: "grass", horizon: "sky" } },
  { key: "pool", en: "swimming pool|pool ?side|(?:olympic|indoor|the) pool(?! table)|swimming lanes?", bn: "সুইমিং\\s?পুল\\S*|সাঁতারের পুল\\S*", at: "", own: true, is: { shell: "open", ground: "water", horizon: "wall" } },
  { key: "sky", en: "(?:high )?(?:above|over|in|through) the clouds|in the (?:open )?sky|in mid-?air|free ?fall\\w*|sky ?div\\w*|thousand (?:feet|metres|meters) up", bn: "মেঘের (?:উপর|ওপর|ভেতর|ভিতর|মাঝ)\\S*|মাঝ\\s?আকাশে|আকাশ থেকে (?:লাফ|ঝাঁপ)\\S*|স্কাইডাইভ\\S*", at: "", own: true, is: { shell: "open", ground: "cloud", horizon: "sky" } },
  { key: "cave", en: "cave|cavern|tunnel|mine ?shaft", bn: "গুহা|সুড়ঙ্গ|সুড়ঙ্গ", is: { shell: "cave", ground: "rock", horizon: "wall" } },
  { key: "snow", en: "snow|snowy (?:slope|mountain|peak|hill|field|forest)|ski (?:slope|run|resort)|glacier|the (?:north|south) pole|arctic|antarctica|avalanche", bn: "তুষার|বরফ ঢাকা \\S+|বরফে ঢাকা \\S+|বরফের (?:পাহাড়|পাহাড়|ঢাল|দেশ)|হিমবাহ|উত্তর মেরু|দক্ষিণ মেরু", at: `(?:|${IN.slice(3)}`, is: { shell: "open", ground: "snow", horizon: "mountains" } },
  { key: "desert", en: "deserts?|(?:sand )?dunes?|sand hills?|sahara", bn: "বালির (?:পাহাড়|টিলা|ঢিবি)|মরুভূমি|বালিয়াড়ি|বালিয়াড়ি|মরু", is: { shell: "open", ground: "sand", horizon: "hills" } },
  { key: "mountain", en: "mountains?(?:side|top)?|cliff(?:s|face)?|rock ?face|summit|peak|ridge|canyon|gorge", bn: "পর্বত|পাহাড়|পাহাড়|খাদ|চূড়া|চূড়া|পর্বতশৃঙ্গ", is: { shell: "open", ground: "rock", horizon: "mountains" } },
  { key: "beach", en: "beach|(?:sea ?)?shore|shoreline|seaside|sea ?side|coast|edge of the (?:sea|water|ocean)", bn: "(?:সমুদ্র|সাগর)(?:ের)? (?:পাড়|পাড়|তীর|ধার|কিনার)|সৈকত|সমুদ্রতীর|সাগরপাড়|সাগরপাড়|বেলাভূমি|সমুদ্র\\s?সৈকত", is: { shell: "open", ground: "sand", horizon: "sea" }, drawn: true },
  { key: "sea", en: "(?:open |deep |rough |stormy )?(?:sea|ocean)|surf|waves", bn: "সমুদ্র|সাগর|মহাসাগর|ঢেউ", is: { shell: "open", ground: "water", horizon: "sea" } },
  { key: "forest", en: "forest|jungle|woods|rainforest", bn: "জঙ্গল|বন|অরণ্য", is: { shell: "open", ground: "grass", horizon: "forest" }, drawn: true },
  { key: "lab", en: "lab(?:oratory)?", bn: "ল্যাব|গবেষণাগার|ল্যাবরেটরি", is: { shell: "room", ground: "tiles", horizon: "wall" } },
  { key: "corridor", en: "corridor|hallway", bn: "করিডোর|বারান্দা পথ", is: { shell: "corridor", ground: "tiles", horizon: "wall" } },
  { key: "deck", en: "ship's deck|deck of (?:a|the) (?:\\w+ )?(?:ship|boat|ferry|trawler|liner)", is: { shell: "open", ground: "planks", horizon: "sea" } },
  { key: "stage", alone: "মঞ্চ", en: "on (?:the )?stage|concert (?:hall|stage)|theatre|theater|auditorium", bn: "মঞ্চে|অডিটোরিয়াম\\S*|অডিটোরিয়াম\\S*|কনসার্টে", at: "", own: true, is: { shell: "room", ground: "planks", horizon: "wall" } },
];
const READ = PLACE_NOUNS.map((n) => JSON.parse(JSON.stringify(n).normalize("NFC")) as PlaceNoun).map((n) => ({ ...n, named: new RegExp(`\\b(?:${n.en})\\b${n.bn ? `|${BNW}(?:${n.bn})` : ""}${n.alone ? `|${BNW}(?:${n.alone})(?![ঀ-৿])` : ""}`, "i"), told: new RegExp(`${n.own ? "" : AT}\\b(?:${n.en})\\b${n.bn ? `|${BNW}(?:${n.bn})${n.own ? "" : n.at ?? IN}` : ""}`, "i") }));
/** an English name of a place that is a sentence's object as often as its place: only when the name starts with it */
const ALONE: Record<string, RegExp> = { moon: /^(?:the )?moon(?=$|[,.]| (?:surface|crater|valley))/i, mars: /^(?:planet )?mars(?=$|[,.])/i, space: /^space(?=$|[,.])/i };
/**
 * Places nobody names, known by two signs that agree: a diver's mask and "kicks for the surface", an astronaut and "drifts away".
 * One sign is no place (a mask on a wall, an astronaut at a school), and what tells of dry land takes it back.
 */
const nf = (r: RegExp) => new RegExp(r.source.normalize("NFC"), r.flags);
const SEA_SIGNS = [
  nf(/\b(?:regulator|snorkels?|(?:swim )?fins|flippers|(?:air|oxygen|diving|dive) (?:tank|gauge|hose|bell|cylinder)s?|wet ?suit|divers?|scuba|bubbles|diving (?:mask|suit|helmet|torch|light)|mask)\b|ডুবুরি|অক্সিজেন|বুদবুদ|মাস্ক|ডাইভিং/i),
  nf(/\b(?:reefs?|corals?|(?:ship)?wrecks?|sunken|sea ?(?:bed|floor|weed)|ocean floor|river ?bed|lake ?bed|kelp|jelly ?fish|sharks?|whales?|octopus|squid|manta|stingrays?|sea turtles?|(?:school|shoal)s? of \w+|silt|anemones?|trench)\b|প্রবাল|ডোবা জাহাজ|ডুবে যাওয়া|জাহাজের ধ্বংসাবশেষ|তলদেশ|জেলিফিশ|হাঙর|হাঙ্গর|তিমি|অক্টোপাস|মাছের ঝাঁক|শৈবাল|সামুদ্রিক/i),
  nf(/\b(?:metres?|meters?|feet|fathoms?) (?:down|deep|below|under)\b|\b(?:the )?depths?\b|\bthe deep\b|\bthe (?:surface|bottom)\b|\b(?:murky|blue|dark|green|black) (?:water|gloom|deep)\b|\bseeps? air\b|গভীর|অতল|তলায়|তলদেশ|মিটার নিচে|ফুট নিচে|পানির নিচ|নিচের দিকে/i),
  nf(/\b(?:swims?|swimming|swam|glid(?:es?|ing)|drift(?:s|ing)?|float(?:s|ing)?|kicks?|kicking|sinks?|sinking|descends?|dives?|diving|hovers?|paddles?)\b|সাঁতা?র\S*|সাঁতরে|ভাস\S*|ভেসে|ডুব\S*|নেমে|নামছে/i),
], DRY_LAND = nf(/\b(?:boats?|beach|deck|aquarium|museum|shop|market|plate|kitchen|classroom|school|bed(?:room)?|office|street|desk|table|sofa|bath|gym|hospital|bank|dock|pier|net|watch\w*|party|costume|clouds?|sky|cinema|street|horses?|space\w*|astronaut|orbit\w*)\b|নৌকা|সৈকত|বাজার|রান্নাঘর|হাসপাতাল|স্কুল|অফিস|রাস্তা|টেবিল|জাল|পাড়ে|ঘাটে|জাদুঘর|মহাকাশ|নভো|আকাশ/i);
const STAR_SIGN = nf(/ক্যাপসুল|গ্রহের (?:\S+ )?পাশ|\bringed planet\b|\b(?:galley|cargo bay|crew quarters)\b(?=.*\bfloat)|স্লিপিং ব্যাগ(?=.*শূন্যে)|কেবিন(?=.*শূন্যে)|\b(?:space ?(?:walk\w*|suit\w*|ship|craft|station|man|woman)|astronauts?|cosmonauts?|orbit\w*|airlock|satellites?|shuttle|solar (?:panel|array)s?|galax\w+|nebula|asteroids?|escape pod|gas giant|the dark side of|porthole(?=.*\b(?:planet|stars|giant)\b)|(?:earth|planet|the globe|continents?|oceans?) (?:\S+ ){0,3}(?:below|beneath|turns|spins|glows|shrinks)|zero[- ]g\w*|mission control|docking (?:port|hatch)|module|cupola|(?:earth|planet)(?:'s|’s) (?:\w+ )?(?:curve|glow|edge|blue)|(?:curve|rim|edge) of (?:the )?earth|blue earth|visor|antenna|tethers?)\b|নভোচারী|মহাকাশ\S*|গ্রহাণু|নভোযান|স্পেস\s?(?:স্যুট|স্টেশন|শাটল|ওয়াক)\S*|কক্ষপথ|উপগ্রহ|স্যাটেলাইট|(?:সৌর|সোলার)\s?প্যানেল|নীল পৃথিবী|টেদার|পৃথিবী (?:\S+ )?ঘুর/i),
  NO_WEIGHT = nf(/\b(?:float\w*|drift\w*|hover\w*|tumbl\w*|spin(?:s|ning)?|somersault\w*|upside down|weightless\w*|glid\w*|dangl\w*|untethered|spacewalk\w*|pushes off|bob(?:s|bing)?|grab rail|clings?|hangs from)\b|ভাস\S*|ভেসে|ওজনহীন|ভারহীন|সরে যা\S*|দূরে (?:চলে|সরে|ছিটকে)|ঘুরপাক|ডিগবাজি|উল্টো|দোল\S*|দুল\S*|ঝুল\S*|তার ধরে|দড়ি/i),
  IN_THERE = nf(/\b(?:inside|aboard|within|through the (?:hatch|module|cabin|corridor)|(?:in|across|around|into) (?:the |a )?(?:\w+ )?(?:cabin|module|station|capsule|cupola|bay|galley|cockpit|shuttle|lab|hatch|spaceship|spacecraft|sleeping \w+)|window|porthole|sleeping bag|breakfast|toothpaste)\b|ভেতর|ভিতর|কেবিন|স্লিপিং ব্যাগ|স্টেশনে|যানে(?=\s|$)|শাটলে|ক্যাপসুল|জানালা|মডিউল/i),
  OUT_THERE = nf(/\boutside\b|\basteroids?\b|\bescape pod\b|\bspace ?walk\w*|\btether\w*|\bopen space\b|\b(?:hull|antenna|visor|solar (?:panel|array)s?|away from (?:the |his |her )?(?:\w+ )?(?:station|ship|shuttle|capsule|craft|spacecraft|spaceship))\b|বাইরে|টেদার|গ্রহাণু|যানের গায়ে|জানালার দিকে|(?:যান|স্টেশন|শাটল) থেকে|স্পেসওয়াক|(?:সৌর|সোলার)\s?প্যানেল/i), ON_EARTH = nf(/\b(?:museum|school|classroom|training|costume|poster|launch\w*|rocket|toy|party|telescope|office|parade|moon|mars|lunar|martian)\b|জাদুঘর|স্কুল|প্রশিক্ষণ|খেলনা|টেলিস্কোপ|উৎক্ষেপণ|চাঁদ|মঙ্গল/i);
/** low gravity, by the ground and by the sky over it */
const MOON_SIGNS = [nf(/\b(?:craters?|regolith|lander|rover|solar panel|(?:grey|gray|pale|silver) (?:dust|powder|plain|dust plain)|moon ?dust|silver lander|boot ?prints?|footpad|basalt|grey ridge)\b|গর্ত|খাদ|ধূসর (?:ধুল|পিঠ|মাটি)|পায়ের ছাপ|বুটের (?:দাগ|ছাপ)|ধুলোর (?:ওপর|উপর|টিলা)|পতাকা|ল্যান্ডার/i), nf(/\b(?:blue earth|earth hangs|black horizon|(?:floating|slow),? (?:\w+ )?arcs|earth (?:\w+ )?(?:hang\w*|ris\w*|glow\w*|in the|above|low)|black sky|gravity|space ?suit|white suit|regolith|lander|astronaut|helmet|long,? (?:\w+,? )?(?:slow|lazy) arcs|bounds)\b|(?:নীল )?পৃথিবী (?:\S+ )?(?:ঝুল|ভাস|উঠ|দেখা)|কালো আকাশ|মাধ্যাকর্ষণ|নভোচারী|স্পেস\s?স্যুট/i)];
const spot = (key: string) => PLACE_NOUNS.find((n) => n.key === key)!;
function bySigns(t: string): PlaceNoun | undefined {
  const craft = /\b(?:space ?(?:ship|craft|station|walk\w*)|escape pod|capsule|asteroid|zero[- ]g\w*)\b|মহাকাশ\s?(?:যান|স্টেশন)|নভোযান|গ্রহাণু/i.test(t) && NO_WEIGHT.test(t) && !/\b(?:on|across) the moon\b|চাঁদে(?!র)/i.test(t);
  if (craft && !/\b(?:museum|school|classroom|training|costume|toy|party|launch\w*|rocket)\b|জাদুঘর|স্কুল|প্রশিক্ষণ|খেলনা|রকেট/i.test(t)) return spot(OUT_THERE.test(t) || !IN_THERE.test(t) ? "space" : "station_space");
  if (MOON_SIGNS.every((r) => r.test(t)) && !/\b(?:volcano|museum|training|school|drifts?|floats?)\b|জাদুঘর|আগ্নেয়|ভাসছে/i.test(t)) return spot(/\bred dust|\bmars\b|মঙ্গল/i.test(t) ? "mars" : "moon");
  t = t.replace(/\b(?:sunken|wrecked|drowned) (?:\w+ ){0,2}(?:boats?|ships?|trawler|ferry|city|temple|plane)\b/gi, "shipwreck depths");
  if (STAR_SIGN.test(t) && NO_WEIGHT.test(t) && !ON_EARTH.test(t)) return spot(OUT_THERE.test(t) || !IN_THERE.test(t) ? "space" : "station_space");
  const [gear, life, deep, moves] = SEA_SIGNS.map((r) => r.test(t)); return (gear || life) && (deep || moves) && (gear && life || deep && moves || gear && moves || life && deep) && !DRY_LAND.test(t) ? spot("under_water") : undefined;
}
const LOOKS = /\b(?:look|star|gaz|point|wav|glanc|peer|shout|scream|smil)\w*\s(?:\w+\s)?(?:at|over|to|towards?|into|up at) (?:the |a |an )?(?:\w+ )?\w+/gi;
export type PlaceWord = { key: string; is: Bare; drawn?: true };
/**
 * The special place some words are about: the moon, the sea floor, a boxing ring. `name`: the words ARE the place's name (a
 * noun is enough); else they are a sentence, and somebody has to be IN, ON or UNDER it. Nothing for a simile or a wish.
 */
export function placeWord(text: unknown, name = false): PlaceWord | undefined {
  if (typeof text !== "string" || !text.trim()) return undefined;
  // (what somebody only looks at is not where they are)
  const t = (name ? literal(text) : literal(text).replace(LOOKS, " ")).slice(0, 2000), said = READ.find((n) => (name ? n.named : n.told).test(t) || name && ALONE[n.key]?.test(t.trim())), hit = name || said && !/^(?:sea|space|station_space|moon|snow|mountain|volcano|desert)$/.test(said.key) ? said : bySigns(t) ?? said;
  return hit && { key: hit.key, is: hit.is, ...(hit.drawn ? { drawn: true as const } : {}) };
}
const NOT_HEAD = new RegExp(/\b(?:is|are|has|the \w+ (?:starts?|stops?))\b|(?:ছে|ছেন|আছে|যায়|দেয়)$/.source.normalize("NFC"));
/** the place a picture opens with, when the writer set it apart: "Outer space. Ivo floats", "অফিস। তানিম বসে আছে" */
export function headingOf(shot: string, names: string[] = []): string {
  const m = shot.trim().match(/^([^.।:!?]{3,60})[.।:]\s/); if (!m || m[1].trim().split(/\s+/).length > 6) return "";
  const s = m[1].toLowerCase().normalize("NFC"); return names.some((n) => n && s.includes(n.toLowerCase().normalize("NFC"))) || NOT_HEAD.test(s) ? "" : m[1].trim();
}
const SPOTS = "class ?room|kitchen|office|bed ?room|living room|bathroom|hospital(?: ward| room)?|clinic|library|garage|barn|workshop|warehouse|factory|museum|temple|mosque|church|school(?: ?yard)?|restaurant|caf[eé]|bakery|shop|supermarket|pharmacy|bank|gym|market|street|alley|lane|road|bus (?:shelter|stop|stand)|railway platform|train station|station platform|airport|roof ?top|park|garden|playground|parking lot|car park|field|courtyard|balcony|attic|basement|cellar|court ?room|police station|prison cell|studio|lift|elevator";
const SPOT_EN = new RegExp(`\\b(?:in|inside|on|at|outside|beside|by|across|through|along|under) (?:the |a |an |his |her |their |its )(?:(?!${SPOTS})[a-z-]+ ){0,3}?(${SPOTS})(?=$|[.,;:!?]|\\s(?:as|and|while|with|at|in|on|near|where|full|when|by|under|during|after|before|of|holding|beside|next)\\b)`, "i");
const SPOT_BN = new RegExp("(?<![\\u0980-\\u09ff])(ক্লাসরুম|শ্রেণিকক্ষ|রান্নাঘর|অফিস|শোবার ঘর|বসার ঘর|হাসপাতাল|ক্লিনিক|লাইব্রেরি|গ্রন্থাগার|গ্যারেজ|গুদাম|কারখানা|জাদুঘর|মন্দির|মসজিদ|স্কুল|রেস্তোরাঁ|ক্যাফে|দোকান|ফার্মেসি|ব্যাংক|জিম|বাজার|রাস্তা|গলি|বাস\\s?স্টপ|বাস\\s?স্ট্যান্ড|রেলস্টেশন|প্ল্যাটফর্ম|বিমানবন্দর|ছাদ|পার্ক|বাগান|মাঠ|উঠান|উঠোন|বারান্দা|থানা|লিফট)(?:ে|তে|য়|য়|(?:ে|)র (?:ভেতর|ভিতর|মাঝখান|সামন|পাশ|মোড়)(?:ে|))(?=\\s|$|[।,])(?!\\s(?:যা|যেতে|যাব|রওনা|পাঠা|ফির))".normalize("NFC"));
/** the ordinary place somebody is said to be in, in the middle of a sentence: "The floor shakes in the classroom". A kitchen window and the way to the market are no places to be. */
export function spotOf(shot: string): string { const t = literal(shot).replace(LOOKS, " "); return (t.match(/\b(?:the |a |an )?(?:ship's deck|deck of (?:a|the) (?:\w+ )?(?:ship|boat|ferry|trawler|liner))\b/i) ? "the deck of a ship" : t.match(SPOT_EN)?.[1].toLowerCase() ?? t.match(SPOT_BN)?.[1]) ?? ""; }
/** the words really speak of a village, or of the country round one: only then is one drawn */
export const VILLAGE_WORDS = /\b(?:village\w*|rural|countryside|farm\w*|paddy|homestead|courtyard|huts?)\b|গ্রাম|গাঁ|গেরস্ত|উঠান|উঠোন|কুঁড়ে|কুঁড়ে|ধানক্ষেত|ধান\s?খেত|মেঠো|খামার/i;

/** The recipe a few words describe, with a score (0: nothing matched, and the place is a bare one). Longer, more specific words win. */
export function matchRecipe(text: unknown): { recipe: Recipe; score: number } {
  const t = typeof text === "string" ? text.toLowerCase() : "";
  let best: Recipe = bareRecipe(placeWord(t, true)?.is ?? OPEN_BARE), score = 0;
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
  const t = typeof text === "string" ? literal(text) : "";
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

