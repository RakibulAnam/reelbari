/**
 * The shared vocabulary of the script → picture contract.
 *
 * The script (written by any model, or a person) chooses WHAT is in each scene from closed lists: where it
 * happens, who is there, how they feel, what they do, which objects appear. Each art style decides only HOW
 * those things look. So every style must draw every item in these lists (tests: scripts/check-contract.ts),
 * and the script is checked and repaired against them before anything renders.
 *
 * Synonyms (English and Bangla) map the near-misses a smaller model writes ("school", "বাজার", "surprised",
 * "t-shirt") to the intended value instead of silently falling back to a default.
 */

export type Vocab<T extends string> = { list: readonly T[]; syn: Record<string, T>; fallback: T };

const norm = (s: string) => s.trim().toLowerCase().replace(/[\s_]+/g, " ").replace(/[.!?,;:'"`]/g, "");

/** Resolve a free-text value to the closest item of a vocabulary: exact, synonym, de-pluralised, contained word. */
export function resolve<T extends string>(v: Vocab<T>, raw: unknown): T {
  if (typeof raw !== "string" || !raw.trim()) return v.fallback;
  const s = norm(raw);
  const dashed = s.replace(/ /g, "-");
  for (const c of [s, dashed, s.replace(/ /g, "")]) {
    if ((v.list as readonly string[]).includes(c)) return c as T;
    if (v.syn[c]) return v.syn[c];
  }
  const single = s.replace(/(ies)$/, "y").replace(/(es|s)$/, "");
  if ((v.list as readonly string[]).includes(single)) return single as T;
  if (v.syn[single]) return v.syn[single];
  // a known word inside a longer phrase ("a red umbrella", "চায়ের দোকানে")
  for (const word of s.split(/[\s-]+/)) {
    if ((v.list as readonly string[]).includes(word)) return word as T;
    if (v.syn[word]) return v.syn[word];
  }
  // inside a longer word only for Bangla, which joins words ("চায়ের দোকানে"); in English "spaceship" is not a ship
  for (const [k, val] of Object.entries(v.syn)) if (k.length >= 2 && /[\u0980-\u09FF]/.test(k) && s.includes(k)) return val;
  return v.fallback;
}
/** True when `raw` resolves to something other than the fallback by a real match (for reporting repairs). */
export function knows<T extends string>(v: Vocab<T>, raw: unknown): boolean {
  if (typeof raw !== "string") return false;
  const r = resolve({ ...v, fallback: "\u0000" as T }, raw);
  return r !== "\u0000";
}

// ───────────── places ─────────────
export const PLACES = ["village", "street", "market", "office", "classroom", "home", "shop", "ghat", "field", "rooftop", "park", "stage"] as const;
export const PLACE_VOCAB: Vocab<(typeof PLACES)[number]> = {
  list: PLACES,
  fallback: "street",
  syn: {
    school: "classroom", class: "classroom", "class room": "classroom", college: "classroom", university: "classroom", library: "classroom", coaching: "classroom",
    "স্কুল": "classroom", "ক্লাস": "classroom", "ক্লাসরুম": "classroom", "শ্রেণিকক্ষ": "classroom", "কলেজ": "classroom",
    bazar: "market", bazaar: "market", haat: "market", hat: "market", mall: "market", fair: "market", mela: "market", "বাজার": "market", "হাট": "market", "মেলা": "market",
    store: "shop", cafe: "shop", restaurant: "shop", "tea stall": "shop", teastall: "shop", hotel: "shop", pharmacy: "shop", salon: "shop", "দোকান": "shop", "চায়ের দোকান": "shop", "রেস্টুরেন্ট": "shop",
    river: "ghat", pond: "ghat", lake: "ghat", beach: "ghat", sea: "ghat", riverbank: "ghat", boat: "ghat", "নদী": "ghat", "পুকুর": "ghat", "ঘাট": "ghat", "সমুদ্র": "ghat", "লেক": "ghat",
    house: "home", room: "home", bedroom: "home", kitchen: "home", "living room": "home", apartment: "home", flat: "home", "বাড়ি": "home", "বাসা": "home", "ঘর": "home", "রান্নাঘর": "home",
    road: "street", city: "street", town: "street", "bus stop": "street", station: "street", alley: "street", "রাস্তা": "street", "শহর": "street", "গলি": "street",
    farm: "field", paddy: "field", "rice field": "field", playground: "field", ground: "field", "মাঠ": "field", "ক্ষেত": "field", "খেত": "field",
    countryside: "village", "গ্রাম": "village", "উঠোন": "village", courtyard: "village",
    garden: "park", forest: "park", jungle: "park", "বাগান": "park", "পার্ক": "park", "জঙ্গল": "park",
    bank: "office", hospital: "office", clinic: "office", company: "office", workshop: "office", garage: "office", factory: "office", "অফিস": "office", "হাসপাতাল": "office", "ব্যাংক": "office",
    roof: "rooftop", terrace: "rooftop", "ছাদ": "rooftop",
    studio: "stage", hall: "stage", theatre: "stage", theater: "stage", "মঞ্চ": "stage",
  },
};

export const TIMES = ["day", "golden", "night", "rain"] as const;
export const TIME_VOCAB: Vocab<(typeof TIMES)[number]> = {
  list: TIMES, fallback: "day",
  syn: { morning: "day", noon: "day", afternoon: "day", daytime: "day", "সকাল": "day", "দুপুর": "day", "দিন": "day",
    evening: "golden", sunset: "golden", sunrise: "golden", dusk: "golden", dawn: "golden", "বিকেল": "golden", "সন্ধ্যা": "golden",
    midnight: "night", dark: "night", "রাত": "night", "রাতে": "night", rainy: "rain", storm: "rain", monsoon: "rain", "বৃষ্টি": "rain" },
};

// ───────────── people ─────────────
export const MOODS = ["neutral", "happy", "excited", "worried", "sad", "angry", "shock", "scared", "think", "sly", "laugh", "pain"] as const;
export const MOOD_VOCAB: Vocab<(typeof MOODS)[number]> = {
  list: MOODS, fallback: "neutral",
  syn: { calm: "neutral", serious: "neutral", normal: "neutral", smile: "happy", smiling: "happy", glad: "happy", proud: "happy", relieved: "happy", love: "happy", joy: "happy", joyful: "happy", content: "happy", "খুশি": "happy",
    thrilled: "excited", eager: "excited", amazed: "excited", "উত্তেজিত": "excited",
    nervous: "worried", anxious: "worried", confused: "worried", unsure: "worried", embarrassed: "worried", "চিন্তিত": "worried",
    unhappy: "sad", crying: "sad", upset: "sad", disappointed: "sad", tired: "sad", "দুঃখী": "sad", "মন খারাপ": "sad",
    mad: "angry", furious: "angry", annoyed: "angry", frustrated: "angry", "রাগ": "angry", "রাগী": "angry",
    surprised: "shock", surprise: "shock", shocked: "shock", astonished: "shock", stunned: "shock", "অবাক": "shock",
    afraid: "scared", fear: "scared", terrified: "scared", frightened: "scared", "ভয়": "scared",
    thinking: "think", curious: "think", thoughtful: "think", doubtful: "think", wondering: "think",
    smug: "sly", cunning: "sly", mischievous: "sly", teasing: "sly", naughty: "sly",
    laughing: "laugh", lol: "laugh", hilarious: "laugh", "হাসি": "laugh",
    hurt: "pain", injured: "pain", ouch: "pain", dizzy: "pain", "ব্যথা": "pain" },
};

export const POSES = ["idle", "wave", "armsup", "think", "point", "shrug", "hold", "hips", "scared", "type", "cheer"] as const;
export const POSE_VOCAB: Vocab<(typeof POSES)[number]> = {
  list: POSES, fallback: "idle",
  syn: { stand: "idle", standing: "idle", neutral: "idle", rest: "idle", waving: "wave", hello: "wave", "arms up": "armsup", celebrate: "cheer", victory: "cheer", jump: "armsup",
    thinking: "think", "hand on chin": "think", pointing: "point", explain: "point", explaining: "point", "dont know": "shrug", shrugging: "shrug", holding: "hold", carry: "hold", carrying: "hold",
    "hands on hips": "hips", angry: "hips", akimbo: "hips", afraid: "scared", fear: "scared", typing: "type", working: "type", phone: "hold", cheering: "cheer" },
};

export const ACTIONS = ["enter-left", "enter-right", "exit-left", "exit-right", "walk-to", "run-to", "turn", "point", "wave", "cheer", "shrug", "facepalm", "phone", "type", "throw", "jump", "sit", "stand", "fall", "react", "think"] as const;
export const ACTION_VOCAB: Vocab<(typeof ACTIONS)[number]> = {
  list: ACTIONS, fallback: "react",
  syn: { enter: "enter-left", arrive: "enter-left", "come in": "enter-left", "walk in": "enter-left", leave: "exit-right", exit: "exit-right", "walk away": "exit-right", "go out": "exit-right",
    walk: "walk-to", approach: "walk-to", run: "run-to", rush: "run-to", chase: "run-to", "look at": "turn", "turn around": "turn",
    celebrate: "cheer", dance: "cheer", "hands up": "cheer", "dont know": "shrug", headdesk: "facepalm", "face palm": "facepalm", call: "phone", "phone call": "phone", "talk on phone": "phone",
    typing: "type", write: "type", toss: "throw", hop: "jump", "jump up": "jump", "sit down": "sit", seat: "sit", "stand up": "stand", "get up": "stand", trip: "fall", slip: "fall", faint: "fall",
    gasp: "react", surprised: "react", startle: "react", shock: "react", wonder: "think", ponder: "think" },
};

export const HAIRS = ["short", "long", "bun", "bob", "bald", "cap", "hijab", "turban", "grey"] as const;
export const HAIR_VOCAB: Vocab<(typeof HAIRS)[number]> = {
  list: HAIRS, fallback: "short",
  syn: { spiky: "short", curly: "short", "short hair": "short", crew: "short", ponytail: "long", braid: "long", braids: "long", "long hair": "long", wavy: "long",
    "hair bun": "bun", topknot: "bob", "bob cut": "bob", shaved: "bald", none: "bald", hat: "cap", "baseball cap": "cap", tupi: "cap", "টুপি": "cap",
    headscarf: "hijab", scarf: "hijab", "orna": "hijab", "ওড়না": "hijab", "হিজাব": "hijab", pagri: "turban", "পাগড়ি": "turban", gray: "grey", white: "grey", old: "grey", "পাকা চুল": "grey" },
};
export const TOPS = ["shirt", "tshirt", "panjabi", "kameez", "saree", "suit", "uniform", "hoodie", "kurta", "dress"] as const;
export const TOP_VOCAB: Vocab<(typeof TOPS)[number]> = {
  list: TOPS, fallback: "shirt",
  syn: { "t-shirt": "tshirt", tee: "tshirt", "t shirt": "tshirt", polo: "tshirt", "ফতুয়া": "kurta", fotua: "kurta", punjabi: "panjabi", "পাঞ্জাবি": "panjabi", salwar: "kameez", "salwar kameez": "kameez", "কামিজ": "kameez",
    sari: "saree", "শাড়ি": "saree", blazer: "suit", coat: "suit", jacket: "hoodie", sweater: "hoodie", sweatshirt: "hoodie", "school uniform": "uniform", gown: "dress", frock: "dress", "জামা": "shirt", "শার্ট": "shirt" },
};
export const BOTTOMS = ["pants", "jeans", "lungi", "salwar", "skirt", "shorts"] as const;
export const BOTTOM_VOCAB: Vocab<(typeof BOTTOMS)[number]> = {
  list: BOTTOMS, fallback: "pants",
  syn: { trousers: "pants", trouser: "pants", chinos: "pants", "প্যান্ট": "pants", denim: "jeans", "লুঙ্গি": "lungi", pajama: "salwar", pyjama: "salwar", "সালোয়ার": "salwar", "half pant": "shorts", "হাফপ্যান্ট": "shorts", frock: "skirt" },
};
export const EXTRAS = ["glasses", "moustache", "beard", "tie", "scarf", "bag", "watch"] as const;
export const EXTRA_VOCAB: Vocab<(typeof EXTRAS)[number]> = {
  list: EXTRAS, fallback: "glasses",
  syn: { spectacles: "glasses", specs: "glasses", sunglasses: "glasses", "চশমা": "glasses", mustache: "moustache", "গোঁফ": "moustache", "দাড়ি": "beard", necktie: "tie", muffler: "scarf", backpack: "bag", schoolbag: "bag", "ব্যাগ": "bag", wristwatch: "watch", "ঘড়ি": "watch" },
};

// ───────────── objects ─────────────
/** Objects a scene can show (held, on the floor, or as set dressing). Every style draws each of these. */
export const PROP_KINDS = [
  "table", "chair", "desk", "bench", "sofa", "bed", "tv", "laptop", "phone", "book", "letter", "bag", "money", "coins",
  "cup", "plate", "cake", "fruit", "ball", "umbrella", "fishingrod", "gift", "crate", "plant", "tree", "car", "rickshaw",
  "bicycle", "boat", "clock", "bottle", "trophy", "sign", "door", "custom",
] as const;
export type PropKind = (typeof PROP_KINDS)[number];
export const PROP_VOCAB: Vocab<PropKind> = {
  list: PROP_KINDS, fallback: "crate",
  syn: {
    dining: "table", "dining table": "table", counter: "table", stall: "table", "টেবিল": "table", stool: "chair", seat: "chair", "চেয়ার": "chair", "school desk": "desk", "পড়ার টেবিল": "desk",
    "park bench": "bench", couch: "sofa", "সোফা": "sofa", "খাট": "bed", "বিছানা": "bed", television: "tv", "টিভি": "tv", computer: "laptop", pc: "laptop", "ল্যাপটপ": "laptop", "কম্পিউটার": "laptop",
    mobile: "phone", smartphone: "phone", cellphone: "phone", "মোবাইল": "phone", "ফোন": "phone", remote: "phone",
    books: "book", notebook: "book", textbook: "book", diary: "book", "বই": "book", "খাতা": "book", paper: "letter", exam: "letter", "exam paper": "letter", note: "letter", envelope: "letter", "চিঠি": "letter", "কাগজ": "letter",
    backpack: "bag", schoolbag: "bag", purse: "bag", "ব্যাগ": "bag", cash: "money", taka: "money", wallet: "money", "টাকা": "money", coin: "coins", "পয়সা": "coins",
    tea: "cup", coffee: "cup", mug: "cup", glass: "cup", "চা": "cup", "কাপ": "cup", food: "plate", rice: "plate", biryani: "plate", meal: "plate", "ভাত": "plate", "খাবার": "plate", "প্লেট": "plate",
    "birthday cake": "cake", "কেক": "cake", "মিষ্টি": "cake", sweets: "cake", mango: "fruit", apple: "fruit", banana: "fruit", orange: "fruit", "আম": "fruit", "ফল": "fruit", "কলা": "fruit",
    football: "ball", cricket: "ball", "বল": "ball", "ছাতা": "umbrella", rod: "fishingrod", "fishing rod": "fishingrod", "বড়শি": "fishingrod", present: "gift", "উপহার": "gift", box: "gift",
    sack: "crate", basket: "crate", "বাক্স": "crate", "ঝুড়ি": "crate", flower: "plant", flowers: "plant", pot: "plant", "গাছ": "tree", "ফুল": "plant",
    taxi: "car", bus: "car", truck: "car", "গাড়ি": "car", "বাস": "car", "রিকশা": "rickshaw", cng: "rickshaw", "অটো": "rickshaw", cycle: "bicycle", bike: "bicycle", motorbike: "bicycle", "সাইকেল": "bicycle",
    "নৌকা": "boat", ship: "boat", watch: "clock", alarm: "clock", "ঘড়ি": "clock", water: "bottle", medicine: "bottle", "বোতল": "bottle", "ওষুধ": "bottle", medal: "trophy", award: "trophy", prize: "trophy", "পুরস্কার": "trophy",
    board: "sign", signboard: "sign", poster: "sign", banner: "sign", blackboard: "sign", whiteboard: "sign", "সাইনবোর্ড": "sign", gate: "door", "দরজা": "door",
  },
};

export const CARD_KINDS = ["bubble", "label", "number", "icon"] as const;
export const ICONS = ["question", "idea", "sparkle", "stars", "burst", "heart", "money", "warning", "check", "cross", "clock", "fire"] as const;
export const ICON_VOCAB: Vocab<(typeof ICONS)[number]> = {
  list: ICONS, fallback: "sparkle",
  syn: { "?": "question", confused: "question", bulb: "idea", lightbulb: "idea", "light bulb": "idea", sparkles: "sparkle", star: "stars", dizzy: "stars", explosion: "burst", boom: "burst", bang: "burst", "!": "burst",
    love: "heart", hearts: "heart", cash: "money", taka: "money", dollar: "money", alert: "warning", danger: "warning", tick: "check", yes: "check", correct: "check", ok: "check", no: "cross", wrong: "cross", x: "cross", time: "clock", hot: "fire", angry: "fire" },
};

const NAMED: Record<string, string> = {
  red: "#d83a3a", blue: "#3f7fd6", green: "#3fa04a", yellow: "#f2c230", orange: "#f08a2c", purple: "#7a4fc9", violet: "#7a4fc9", pink: "#e86a9a",
  black: "#1f1f24", white: "#f4f2ec", grey: "#8a8a90", gray: "#8a8a90", brown: "#8a5a3a", navy: "#24305e", teal: "#2f9a96", maroon: "#7a2430",
  gold: "#e8b83a", cream: "#f2e6c8", sky: "#8ac8f0", lime: "#9ad83a", olive: "#6a7a3a", beige: "#e0cfa8", cyan: "#3ad0e0", magenta: "#d83aa8",
};
/** Read a colour as #rrggbb: hex with or without '#', 3-digit hex, or a colour name; anything else → undefined. */
export function toHex(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim().toLowerCase();
  if (NAMED[s]) return NAMED[s];
  const word = s.split(/[\s-]+/).find((w) => NAMED[w]);
  const h = s.replace(/^#/, "");
  if (/^[0-9a-f]{6}$/.test(h)) return `#${h}`;
  if (/^[0-9a-f]{3}$/.test(h)) return `#${h.split("").map((c) => c + c).join("")}`;
  if (/^[0-9a-f]{8}$/.test(h)) return `#${h.slice(0, 6)}`;
  return word ? NAMED[word] : undefined;
}
