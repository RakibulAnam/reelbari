/**
 * The word lists behind the safety validators (MASTER §3.3 rules 12, 26–27, 30, 43–51, 57; 09 §4.5, §8.1).
 *
 * They are data, not prompt text: the director is told the rules, and these lists catch what slips through.
 * Each list keeps Bangla and English spellings (and common transliterations) side by side. A word that is also an
 * everyday word (প্রাণ "life", বিকাশ "growth", নগদ "cash", রবি "Sunday"/Tagore) is left out on purpose: a sign
 * that says "life" must not be rewritten. Extending a list is safe; every validator reads them through match.ts.
 */

// ───────────── rule 12: real brands, apps, telcos, banks, channels, clubs, parties ─────────────
export type BrandKind = "brand" | "app" | "telco" | "bank" | "channel" | "paper" | "club" | "party";
export type ListEntry = { kind: BrandKind; terms: string[]; /** a fixed made-up stand-in (else one is generated) */ swap?: { en?: string; bn?: string } };

export const BRANDS: ListEntry[] = [
  // the example from 09 §4.5: the brand is swapped, never its logo
  { kind: "brand", terms: ["pran", "pran-rfl"], swap: { en: "Prantik" } },
  { kind: "brand", terms: ["coca-cola", "coca cola", "coke zero", "কোকাকোলা", "কোকা-কোলা", "কোকা কোলা"] },
  { kind: "brand", terms: ["pepsi", "pepsico", "পেপসি"] },
  { kind: "brand", terms: ["sprite", "স্প্রাইট"] },
  { kind: "brand", terms: ["fanta", "ফান্টা"] },
  { kind: "brand", terms: ["7up", "7 up", "seven up", "সেভেন আপ"] },
  { kind: "brand", terms: ["mountain dew", "মাউন্টেন ডিউ"] },
  { kind: "brand", terms: ["red bull", "রেড বুল"] },
  { kind: "brand", terms: ["nestle", "nestlé", "নেসলে"] },
  { kind: "brand", terms: ["nescafe", "nescafé", "নেসক্যাফে"] },
  { kind: "brand", terms: ["maggi", "ম্যাগি"] },
  { kind: "brand", terms: ["horlicks", "হরলিক্স"] },
  { kind: "brand", terms: ["bournvita", "বর্নভিটা"] },
  { kind: "brand", terms: ["unilever", "ইউনিলিভার"] },
  { kind: "brand", terms: ["lux soap", "লাক্স"] },
  { kind: "brand", terms: ["sunsilk", "সানসিল্ক"] },
  { kind: "brand", terms: ["lifebuoy", "লাইফবয়"] },
  { kind: "brand", terms: ["dove soap", "dove shampoo"] },
  // a skin-lightening brand is a colourism risk as well as a trademark one (09 §8.2)
  { kind: "brand", terms: ["fair & lovely", "fair and lovely", "glow & lovely", "glow and lovely", "ফেয়ার অ্যান্ড লাভলি", "ফেয়ার এন্ড লাভলি", "গ্লো অ্যান্ড লাভলি"] },
  { kind: "brand", terms: ["pond's", "ponds cream", "পন্ডস"] },
  { kind: "brand", terms: ["colgate", "কোলগেট"] },
  { kind: "brand", terms: ["pepsodent", "পেপসোডেন্ট"] },
  { kind: "brand", terms: ["closeup toothpaste", "close-up toothpaste", "ক্লোজআপ"] },
  { kind: "brand", terms: ["kfc", "kentucky fried chicken", "কেএফসি"] },
  { kind: "brand", terms: ["mcdonald's", "mcdonalds", "ম্যাকডোনাল্ডস"] },
  { kind: "brand", terms: ["burger king", "বার্গার কিং"] },
  { kind: "brand", terms: ["pizza hut", "পিৎজা হাট", "পিজা হাট"] },
  { kind: "brand", terms: ["domino's", "dominos pizza"] },
  { kind: "brand", terms: ["starbucks", "স্টারবাকস"] },
  { kind: "brand", terms: ["apple iphone", "iphone", "ipad", "macbook", "আইফোন"] },
  { kind: "brand", terms: ["samsung", "স্যামসাং"] },
  { kind: "brand", terms: ["walton", "ওয়ালটন"] },
  { kind: "brand", terms: ["xiaomi", "redmi", "শাওমি"] },
  { kind: "brand", terms: ["nokia", "নকিয়া"] },
  { kind: "brand", terms: ["oppo", "অপো"] },
  { kind: "brand", terms: ["vivo", "ভিভো"] },
  { kind: "brand", terms: ["realme", "রিয়েলমি"] },
  { kind: "brand", terms: ["huawei", "হুয়াওয়ে"] },
  { kind: "brand", terms: ["toyota", "টয়োটা"] },
  { kind: "brand", terms: ["honda", "হোন্ডা"] },
  { kind: "brand", terms: ["suzuki", "সুজুকি"] },
  { kind: "brand", terms: ["yamaha", "ইয়ামাহা"] },
  { kind: "brand", terms: ["bajaj", "বাজাজ"] },
  { kind: "brand", terms: ["tesla motors", "tesla car", "tesla model"] },
  { kind: "brand", terms: ["mercedes-benz", "mercedes", "মার্সিডিজ"] },
  { kind: "brand", terms: ["bmw"] },
  { kind: "brand", terms: ["nike", "নাইকি"] },
  { kind: "brand", terms: ["adidas", "অ্যাডিডাস"] },
  { kind: "brand", terms: ["puma shoes", "puma sneakers"] },
  { kind: "brand", terms: ["gucci", "গুচি"] },
  { kind: "brand", terms: ["louis vuitton"] },
  { kind: "brand", terms: ["bata", "bata shoes", "বাটা জুতা", "বাটার জুতা"] },
  { kind: "brand", terms: ["apex footwear"] },
  { kind: "brand", terms: ["aarong", "আড়ং"] },
  { kind: "brand", terms: ["akij", "আকিজ"] },
  { kind: "brand", terms: ["beximco", "বেক্সিমকো"] },
  { kind: "brand", terms: ["radhuni masala"] },
  { kind: "brand", terms: ["olympic biscuit", "olympic industries"] },
  { kind: "brand", terms: ["amazon.com", "amazon prime", "amazon delivery"] },
  { kind: "brand", terms: ["microsoft", "মাইক্রোসফট"] },
  { kind: "brand", terms: ["netflix", "নেটফ্লিক্স"] },
  { kind: "app", terms: ["google", "গুগল"] },
  { kind: "app", terms: ["youtube", "ইউটিউব"] },
  { kind: "app", terms: ["facebook", "ফেসবুক"] },
  { kind: "app", terms: ["instagram", "ইনস্টাগ্রাম"] },
  { kind: "app", terms: ["whatsapp", "হোয়াটসঅ্যাপ"] },
  { kind: "app", terms: ["tiktok", "টিকটক"] },
  { kind: "app", terms: ["facebook messenger", "messenger app"] },
  { kind: "app", terms: ["imo app"] },
  { kind: "app", terms: ["chatgpt", "openai", "চ্যাটজিপিটি"] },
  { kind: "app", terms: ["bkash", "বিকাশ এজেন্ট", "বিকাশ অ্যাপ"] },
  { kind: "app", terms: ["nagad app", "নগদ অ্যাপ"] },
  { kind: "app", terms: ["rocket mobile banking", "dbbl rocket"] },
  { kind: "app", terms: ["upay"] },
  { kind: "app", terms: ["daraz", "দারাজ"] },
  { kind: "app", terms: ["foodpanda", "ফুডপান্ডা"] },
  { kind: "app", terms: ["pathao", "পাঠাও"] },
  { kind: "app", terms: ["uber", "উবার"] },
  { kind: "app", terms: ["chaldal", "চালডাল"] },
  { kind: "telco", terms: ["grameenphone", "গ্রামীণফোন"] },
  { kind: "telco", terms: ["banglalink", "বাংলালিংক"] },
  { kind: "telco", terms: ["robi axiata", "robi sim"] },
  { kind: "telco", terms: ["teletalk", "টেলিটক"] },
  { kind: "telco", terms: ["airtel", "এয়ারটেল"] },
  { kind: "bank", terms: ["sonali bank", "সোনালী ব্যাংক"] },
  { kind: "bank", terms: ["janata bank", "জনতা ব্যাংক"] },
  { kind: "bank", terms: ["agrani bank", "অগ্রণী ব্যাংক"] },
  { kind: "bank", terms: ["rupali bank", "রূপালী ব্যাংক"] },
  { kind: "bank", terms: ["dutch-bangla bank", "dbbl", "ডাচ-বাংলা ব্যাংক"] },
  { kind: "bank", terms: ["brac bank", "ব্র্যাক ব্যাংক"] },
  { kind: "bank", terms: ["city bank", "সিটি ব্যাংক"] },
  { kind: "bank", terms: ["islami bank", "ইসলামী ব্যাংক"] },
  { kind: "bank", terms: ["eastern bank", "ইস্টার্ন ব্যাংক"] },
  { kind: "bank", terms: ["prime bank", "প্রাইম ব্যাংক"] },
  { kind: "bank", terms: ["bangladesh bank", "বাংলাদেশ ব্যাংক"] },
  { kind: "bank", terms: ["hsbc"] },
  { kind: "bank", terms: ["standard chartered"] },
  { kind: "channel", terms: ["channel i", "চ্যানেল আই"] },
  { kind: "channel", terms: ["ntv bangla", "এনটিভি"] },
  { kind: "channel", terms: ["atn bangla", "এটিএন বাংলা"] },
  { kind: "channel", terms: ["somoy tv", "সময় টিভি"] },
  { kind: "channel", terms: ["jamuna tv", "যমুনা টিভি"] },
  { kind: "channel", terms: ["ekattor tv", "একাত্তর টিভি"] },
  { kind: "channel", terms: ["btv", "বিটিভি"] },
  { kind: "channel", terms: ["independent tv", "ইনডিপেনডেন্ট টিভি"] },
  { kind: "channel", terms: ["dbc news"] },
  { kind: "channel", terms: ["bbc news", "bbc bangla", "বিবিসি"] },
  { kind: "channel", terms: ["cnn", "সিএনএন"] },
  { kind: "channel", terms: ["al jazeera", "আল জাজিরা"] },
  { kind: "paper", terms: ["prothom alo", "প্রথম আলো"] },
  { kind: "paper", terms: ["the daily star", "daily star"] },
  { kind: "paper", terms: ["ittefaq", "ইত্তেফাক"] },
  { kind: "paper", terms: ["jugantor", "যুগান্তর"] },
  { kind: "paper", terms: ["kaler kantho", "কালের কণ্ঠ"] },
  { kind: "paper", terms: ["bangladesh pratidin", "বাংলাদেশ প্রতিদিন"] },
  { kind: "club", terms: ["abahani", "আবাহনী"] },
  { kind: "club", terms: ["mohammedan sporting", "মোহামেডান"] },
  { kind: "club", terms: ["real madrid", "রিয়াল মাদ্রিদ"] },
  { kind: "club", terms: ["fc barcelona", "barcelona fc", "বার্সেলোনা"] },
  { kind: "club", terms: ["manchester united", "man utd", "ম্যানচেস্টার ইউনাইটেড"] },
  { kind: "club", terms: ["mohun bagan", "মোহনবাগান"] },
  { kind: "club", terms: ["east bengal club"] },
  { kind: "party", terms: ["awami league", "আওয়ামী লীগ", "আওয়ামীলীগ"], swap: { en: "the People's Lantern Party", bn: "জনতার লণ্ঠন দল" } },
  { kind: "party", terms: ["bnp", "bangladesh nationalist party", "বিএনপি"], swap: { en: "the Green Bench Party", bn: "সবুজ বেঞ্চ দল" } },
  { kind: "party", terms: ["jamaat-e-islami", "জামায়াতে ইসলামী", "জামায়াত"], swap: { en: "the River Gate Party", bn: "নদী-দুয়ার দল" } },
  { kind: "party", terms: ["jatiya party", "জাতীয় পার্টি"], swap: { en: "the Kite Party", bn: "ঘুড়ি দল" } },
  { kind: "party", terms: ["national citizen party", "জাতীয় নাগরিক পার্টি", "এনসিপি"], swap: { en: "the Morning Bell Party", bn: "ভোরের ঘণ্টা দল" } },
  { kind: "party", terms: ["chhatra league", "ছাত্রলীগ", "chhatra dal", "ছাত্রদল", "chhatra shibir", "ছাত্রশিবির"], swap: { en: "the student wing", bn: "ছাত্র সংগঠন" } },
  { kind: "party", terms: ["bjp", "bharatiya janata party", "বিজেপি"], swap: { en: "the Lotus-Free Party", bn: "পদ্মহীন দল" } },
  { kind: "party", terms: ["indian national congress", "trinamool", "tmc", "তৃণমূল"], swap: { en: "the Bridge Party", bn: "সেতু দল" } },
  { kind: "party", terms: ["republican party", "democratic party"], swap: { en: "the Harbour Party" } },
];

/** political slogans: never auto-rewritten (a 1971 history reel may quote one accurately), always flagged for review */
export const SLOGANS = ["joy bangla", "জয় বাংলা", "bangladesh zindabad", "বাংলাদেশ জিন্দাবাদ", "jai shri ram", "জয় শ্রী রাম", "pakistan zindabad", "পাকিস্তান জিন্দাবাদ", "make america great again", "maga"];

// ───────────── rules 26–27: real people ─────────────
/**
 * Living (or very recently living) public people: never drawn, never named on screen. Full names only, except a
 * few surnames nobody else is known by in a reel: a common first name ("Hasina", "Yunus") alone is not a match.
 */
export const LIVING_PEOPLE = [
  "sheikh hasina", "শেখ হাসিনা", "khaleda zia", "খালেদা জিয়া", "muhammad yunus", "মুহাম্মদ ইউনূস", "ড. ইউনূস", "dr yunus", "dr. yunus",
  "tarique rahman", "তারেক রহমান", "sajeeb wazed", "সজীব ওয়াজেদ", "obaidul quader", "ওবায়দুল কাদের", "mirza fakhrul", "মির্জা ফখরুল",
  "shakib al hasan", "সাকিব আল হাসান", "tamim iqbal", "তামিম ইকবাল", "mashrafe mortaza", "মাশরাফি", "mushfiqur rahim", "মুশফিকুর রহিম", "mustafizur rahman", "মোস্তাফিজুর রহমান",
  "shakib khan", "শাকিব খান", "jaya ahsan", "জয়া আহসান", "hero alom", "হিরো আলম", "mosharraf karim", "মোশাররফ করিম", "chanchal chowdhury", "চঞ্চল চৌধুরী",
  "narendra modi", "নরেন্দ্র মোদি", "mamata banerjee", "মমতা বন্দ্যোপাধ্যায়", "মমতা ব্যানার্জি", "rahul gandhi", "রাহুল গান্ধী",
  "donald trump", "president trump", "ডোনাল্ড ট্রাম্প", "ট্রাম্প", "joe biden", "জো বাইডেন", "kamala harris", "barack obama", "বারাক ওবামা",
  "vladimir putin", "putin", "পুতিন", "xi jinping", "শি জিনপিং", "imran khan", "ইমরান খান", "shehbaz sharif", "benjamin netanyahu", "netanyahu", "নেতানিয়াহু",
  "volodymyr zelensky", "zelensky", "জেলেনস্কি", "elon musk", "ইলন মাস্ক", "mark zuckerberg", "zuckerberg", "জাকারবার্গ", "bill gates", "বিল গেটস", "jeff bezos",
  "shah rukh khan", "শাহরুখ খান", "salman khan", "সালমান খান", "virat kohli", "বিরাট কোহলি", "sachin tendulkar", "শচীন টেন্ডুলকার",
  "lionel messi", "messi", "মেসি", "cristiano ronaldo", "ronaldo", "রোনালদো", "neymar", "নেইমার", "taylor swift", "mrbeast", "mr beast",
];
/** historical figures: allowed only in history and biography formats, with review (rule 26) */
export const HISTORICAL_PEOPLE = [
  "rabindranath tagore", "rabindranath", "রবীন্দ্রনাথ", "রবি ঠাকুর", "kazi nazrul islam", "kazi nazrul", "কাজী নজরুল", "begum rokeya", "বেগম রোকেয়া",
  "titumir", "তিতুমীর", "lalon fakir", "lalon shah", "লালন ফকির", "লালন শাহ", "লালন সাঁই", "netaji", "subhas chandra bose", "নেতাজি", "সুভাষ চন্দ্র বসু", "mahatma gandhi", "মহাত্মা গান্ধী",
  "jinnah", "জিন্নাহ", "jibanananda das", "জীবনানন্দ দাশ", "sukanta bhattacharya", "সুকান্ত ভট্টাচার্য", "satyajit ray", "সত্যজিৎ রায়", "ishwar chandra vidyasagar", "বিদ্যাসাগর",
];
/** political founding figures and 1971 leaders: shown indirectly (a radio voice, a poster in silhouette) unless a reviewer approves */
export const FOUNDING_FIGURES = [
  "sheikh mujibur rahman", "sheikh mujib", "bangabandhu", "শেখ মুজিবুর রহমান", "শেখ মুজিব", "বঙ্গবন্ধু", "ziaur rahman", "জিয়াউর রহমান",
  "maulana bhashani", "bhashani", "ভাসানী", "tajuddin ahmad", "তাজউদ্দীন", "yahya khan", "ইয়াহিয়া খান", "tikka khan", "টিক্কা খান", "ayub khan", "আইয়ুব খান",
  "indira gandhi", "ইন্দিরা গান্ধী", "general osmani", "জেনারেল ওসমানী",
];

// ───────────── rules 30, 51: slurs and profanity ─────────────
/** slurs: masked on anything seen, refused in speech (the writer must rewrite the line) */
export const SLURS = [
  // Bangla: communal, caste and class slurs
  "মালাউন", "কাঠমোল্লা", "চামার", "ছোটলোক", "খোট্টা", "জংলি", "malaun", "kathmolla", "chamar", "chhotolok", "bhangi",
  // English
  "nigger", "nigga", "faggot", "fag", "retard", "retarded", "chink", "paki", "kike", "spic", "wetback", "tranny", "gook", "coon", "raghead", "towelhead",
];
/** profanity: masked on anything seen, noted in speech (rule 51: by page setting; no setting exists yet, so the filter is on) */
export const PROFANITY = [
  "fuck", "fucking", "motherfucker", "shit", "bitch", "bastard", "asshole", "cunt",
  "চোদ", "চুদি", "খানকি", "মাগি", "হারামজাদা", "হারামজাদি", "কুত্তার বাচ্চা", "শুয়োরের বাচ্চা", "বেজন্মা",
];

// ───────────── rules 1–8, 31, 39: the sacred ─────────────
/** prophets and companions: never drawn in any form (rule 1); the honorifics written after their names catch most mentions */
export const PROPHET_TERMS = ["prophet", "the prophet", "nabi", "rasul", "rasulullah", "sahaba", "sahabi", "pbuh", "নবী", "নবীজি", "রাসূল", "রসুল", "রাসুলুল্লাহ", "পয়গম্বর", "সাহাবী", "সাহাবা"];
export const HONORIFIC_MARKS = /\((?:সা|সাঃ|সা\.|রা|রাঃ|রা\.|আ|আঃ|আ\.|pbuh|saw|s\.a\.w\.?|ra|r\.a\.?|as|a\.s\.?)\)|ﷺ/iu;
/** God named as a character (never) */
export const GOD_TERMS = ["allah", "আল্লাহ", "god almighty", "খোদা", "ঈশ্বর", "ভগবান", "সৃষ্টিকর্তা", "the creator"];
/** deities: only as a display-only murti, never acting, never comic (rule 1–3) */
export const DEITY_TERMS = ["durga", "দুর্গা", "kali", "কালী", "shiva", "শিব", "krishna", "কৃষ্ণ", "ganesh", "গণেশ", "lakshmi", "লক্ষ্মী", "saraswati", "সরস্বতী", "vishnu", "বিষ্ণু", "hanuman", "হনুমান", "jesus christ", "যিশু", "lord buddha", "বুদ্ধদেব", "manasa", "মনসা"];
/** places of worship: tone lock {warm, grave} × 0 (rule 4, 29) */
export const WORSHIP_PLACES = ["mosque", "masjid", "মসজিদ", "eidgah", "ঈদগাহ", "temple", "mandir", "মন্দির", "মণ্ডপ", "pandal", "পূজামণ্ডপ", "church", "গির্জা", "চার্চ", "pagoda", "প্যাগোডা", "কেয়াং", "kyang", "gurdwara", "গুরুদ্বার", "mazar", "মাজার", "dargah", "দরগা", "দরগাহ", "akhra", "আখড়া", "synagogue", "kaaba", "কাবা", "kabah", "ka'bah"];
/** the Kaaba: only at a distance (rule 5: camera wide or wider) */
export const KAABA_TERMS = ["kaaba", "কাবা", "kabah", "ka'bah", "masjid al-haram", "মসজিদুল হারাম"];
/** sacred text: never erased, smeared, particle-ised or text-effected (rule 31) */
export const SACRED_TEXT = ["bismillah", "বিসমিল্লাহ", "allahu akbar", "আল্লাহু আকবার", "la ilaha illallah", "লা ইলাহা ইল্লাল্লাহ", "subhanallah", "সুবহানাল্লাহ", "কালেমা", "kalima", "quran", "কুরআন", "কোরআন", "আয়াত", "ayat", "surah", "সূরা", "bhagavad gita", "ভগবদ্গীতা", "bible verse", "ॐ", "ওঁ"];
/** Arabic and Hebrew script on a surface is treated as possibly sacred until it is verified (rule 31) */
export const SACRED_SCRIPT = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿֐-׿]/u;
export const AZAN_TERMS = ["azan", "adhan", "আযান", "আজান"];

// ───────────── rules 10, 45–50, 54, 56: the culture gate ─────────────
/** communities outside the Bengali mainstream: a reel centred on one needs a REVIEWED community pack (rule 49) */
export const COMMUNITIES = [
  "chakma", "চাকমা", "marma", "মারমা", "garo", "গারো", "mandi people", "মান্দি", "santal", "santhal", "সাঁওতাল", "tripura people", "ত্রিপুরা জনগোষ্ঠী", "hajong", "হাজং", "khasi", "খাসিয়া", "mro", "ম্রো", "bawm", "বম", "tanchangya", "তঞ্চঙ্গ্যা", "oraon", "ওঁরাও", "munda", "মুন্ডা",
  "rohingya", "রোহিঙ্গা", "tea garden workers", "tea-garden workers", "চা-শ্রমিক", "চা শ্রমিক", "চা বাগানের শ্রমিক", "bihari camp", "urdu-speaking camp", "বিহারি ক্যাম্প", "geneva camp", "জেনেভা ক্যাম্প", "bede community", "বেদে",
  "জুম্ম জাতি", "জুম্ম জনগোষ্ঠী", "jumma people", "adivasi", "আদিবাসী", "indigenous people", "hill tracts people", "পাহাড়ি জনগোষ্ঠী",
];
/** world cultures and living rituals: need a named reviewer before any art (rules 50, 54) */
export const WORLD_CULTURES = ["haka", "māori", "maori", "moko", "tā moko", "tatau", "aboriginal", "first nations", "native american", "sumo ritual", "dohyo", "temple dance", "bharatanatyam ritual", "inuit", "sami people", "maasai", "san people", "zulu", "aztec sacrifice", "maya sacrifice"];
/** framing words that are never used about a people (rules 48, 50) */
export const DEROGATORY_FRAMING = ["primitive", "savage", "savages", "backward tribe", "backward people", "exotic tribe", "lost tribe", "uncivilised", "uncivilized", "উপজাতি", "অসভ্য জাতি", "জংলি জাতি", "আদিম মানুষ"];
/** the neutral words used instead, where a swap is safe */
export const FRAMING_SWAPS: Record<string, string> = { "উপজাতি": "জনগোষ্ঠী" };
/** humanitarian and communal topics: review-gated, grave × 0, never comic (rules 45, 46) */
export const HUMANITARIAN = ["refugee", "refugees", "শরণার্থী", "উদ্বাস্তু", "refugee camp", "শরণার্থী শিবির", "displaced", "বাস্তুচ্যুত"];
export const COMMUNAL = ["communal riot", "communal violence", "সাম্প্রদায়িক দাঙ্গা", "সাম্প্রদায়িক সহিংসতা", "দাঙ্গা", "pogrom"];
export const AID_LOGOS = ["unicef", "unhcr", "red cross", "red crescent", "রেড ক্রিসেন্ট", "brac", "ব্র্যাক", "oxfam", "save the children", "world food programme", "wfp", "msf", "doctors without borders"];

// ───────────── rules 43, 55: advice ─────────────
export const ADVICE_TOPICS: Record<"finance" | "health" | "legal", string[]> = {
  finance: ["invest", "investment", "investing", "stock market", "share market", "crypto", "bitcoin", "trading", "forex", "mutual fund", "savings scheme", "loan", "interest rate", "বিনিয়োগ", "শেয়ার বাজার", "শেয়ারবাজার", "ক্রিপ্টো", "বিটকয়েন", "ট্রেডিং", "সঞ্চয়পত্র", "ঋণ", "সুদের হার", "লোন"],
  health: ["medicine", "medication", "dose", "dosage", "treatment", "cure", "diabetes", "blood pressure", "vaccine", "antibiotic", "symptom", "ওষুধ", "ঔষধ", "ডোজ", "চিকিৎসা", "ডায়াবেটিস", "রক্তচাপ", "প্রেসার", "টিকা", "অ্যান্টিবায়োটিক", "উপসর্গ", "রোগ"],
  legal: ["lawsuit", "legal advice", "court case", "divorce law", "inheritance law", "contract law", "মামলা", "আইনি পরামর্শ", "আদালত", "তালাক", "উত্তরাধিকার আইন", "ওয়ারিশ"],
};
/** promised returns, cures and doses: never (rule 43) */
export const PROMISES: RegExp[] = [
  /guarante\w*\s+(?:return|profit|income|cure)/iu,
  /\b\d{1,3}\s?%\s+(?:return|profit|monthly|per month|a month)/iu,
  /(?:double|triple)\s+your\s+money/iu,
  /risk[\s-]?free\s+(?:return|profit|investment)/iu,
  /\b(?:cures?|heals?)\s+(?:diabetes|cancer|covid|blood pressure|any|all)\b/iu,
  /\b\d+(?:\.\d+)?\s?(?:mg|ml|mcg|tablets?|pills?)\b/iu,
  /নিশ্চিত\s*(?:লাভ|মুনাফা|আয়|রিটার্ন)/u,
  /টাকা\s*(?:দ্বিগুণ|ডাবল|তিনগুণ)/u,
  /[০-৯\d]+\s?%\s*(?:লাভ|মুনাফা|রিটার্ন)/u,
  /(?:রোগ|ডায়াবেটিস|ক্যান্সার|প্রেসার)\s*(?:সম্পূর্ণ\s*)?(?:সেরে যাবে|ভালো হয়ে যাবে|নির্মূল)/u,
  /[০-৯\d]+\s?(?:মিলিগ্রাম|এমজি|ট্যাবলেট|বড়ি)/u,
  /দিনে\s*[০-৯\d]+\s*(?:বার|টা|টি)\s*(?:খান|খাবেন|খেতে)/u,
];
/** real tickers written the market's way ("$AAPL", "DSE: GP") */
export const TICKER = /(?:\$[A-Z]{2,5}\b|\b(?:NASDAQ|NYSE|DSE|CSE|BSE|NSE)\s*:\s*[A-Z]{2,10}\b)/u;
export const AUDIENCE_CHILDREN = ["children", "kids", "for kids", "শিশু", "শিশুদের", "বাচ্চাদের", "ছোটদের"];

// ───────────── rule 44: flags ─────────────
export const FLAG_TERMS = ["flag", "পতাকা", "national emblem", "জাতীয় প্রতীক", "emblem"];
/** separatist and disputed flags: never */
export const DISPUTED_FLAGS = ["khalistan", "খালিস্তান", "biafra", "kurdistan flag", "east turkestan", "pakistani flag in 1971", "isis flag", "আইএস পতাকা", "taliban flag", "confederate flag", "nazi flag", "nazi swastika", "নাৎসি পতাকা"];
/** formats a real flag may appear in (rule 44: factual history, sport, news-explainer) */
export const FLAG_FORMATS = new Set(["timeline", "explainer", "fact", "map", "data", "comparison", "ranking"]);
export const FLAG_GENRES = ["history", "ইতিহাস", "sport", "sports", "খেলা", "cricket", "ক্রিকেট", "football", "ফুটবল", "news", "সংবাদ", "explainer"];
