/**
 * From a sound's words (Bangla or English) to a recipe the synthesiser can play (src/lib/sound/synth.ts). One list,
 * read top to bottom: the first entry whose words are in the text wins, so the exact ones ("রিকশার বেল") stand above
 * the loose ones ("ঘণ্টা"). Every entry is a sound of its own; only words nobody foresaw get the soft knock at the end.
 */
export type RawLayer = Record<string, unknown>;
const L = (o: RawLayer): RawLayer => ({ source: "noise", from: 220, to: 220, filter: "none", cutoff: 1200, attack: 0.01, decay: 0.4, wobble: 0, depth: 0, repeat: 1, gap: 0.3, volume: 0.7, delay: 0, ...o });
const sine = (from: number, to: number, o: RawLayer = {}) => L({ source: "sine", from, to, ...o });
const tri = (from: number, to: number, o: RawLayer = {}) => L({ source: "triangle", from, to, ...o });
const saw = (from: number, to: number, o: RawLayer = {}) => L({ source: "saw", from, to, ...o });
const square = (from: number, to: number, o: RawLayer = {}) => L({ source: "square", from, to, ...o });
const low = (cutoff: number, o: RawLayer = {}) => L({ filter: "lowpass", cutoff, ...o });
const high = (cutoff: number, o: RawLayer = {}) => L({ filter: "highpass", cutoff, ...o });
const band = (cutoff: number, o: RawLayer = {}) => L({ filter: "bandpass", cutoff, ...o });

/** The fixed names a script may use (docs/script-stock/PROMPT.md), and what each is called on a Bangla script page. */
export const FIXED_SOUNDS = {
  "door knock": "দরজায় টোকা", "bell ring": "ঘণ্টার শব্দ", "phone ring": "ফোন বাজে", heartbeat: "বুক ধুকপুক", thud: "ধপ করে শব্দ", whoosh: "হুশ করে শব্দ", wind: "বাতাসের শব্দ", rain: "বৃষ্টির শব্দ",
  sizzle: "তেলে ছ্যাঁৎ শব্দ", "glass shatter": "কাচ ভাঙার শব্দ", crunch: "মচমচ শব্দ", siren: "সাইরেন", "kettle whistle": "কেটলির সিটি", "car horn": "গাড়ির হর্ন", laughter: "হাসির শব্দ", applause: "হাততালি", drum: "ঢোলের শব্দ", slap: "ঠাস করে চড়", "flute melody": "বাঁশির সুর",
} as const;
export type FixedSound = keyof typeof FIXED_SOUNDS;
export const isFixedSound = (v: string): v is FixedSound => Object.hasOwn(FIXED_SOUNDS, v);

/** id, English words, Bangla words (stems: the endings are left off, so দরজায়, দরজার and দরজা all match), recipe */
const TABLE: [string, string, string, RawLayer[]][] = [
  ["door slam", String.raw`\bslam`, "দরজা[^।]*(?:ধড়াম|দড়াম|আছড়ে)|(?:ধড়াম|দড়াম)[^।]*দরজা|দরজা (?:জোরে )?বন্ধ", [low(420, { decay: 0.3, volume: 0.95 }), sine(110, 45, { decay: 0.35, volume: 0.8 }), band(1500, { decay: 0.08, volume: 0.4 })]],
  ["door knock", String.raw`knock|\brap(?:s|ping)? on`, "টোকা|কড়া ?না[ড়ড]|কড়া ?নে[ড়ড]|ঠক[\\s-]*ঠক|খটখটা|দরজায় (?:ধাক্কা|আঘাত|শব্দ|আওয়াজ)|নক কর", [sine(190, 95, { decay: 0.1, repeat: 3, gap: 0.24, volume: 0.9 }), band(900, { decay: 0.05, repeat: 3, gap: 0.24, volume: 0.45 })]],
  ["door creak", String.raw`creak|squeak(?:y|s|ing)? door|door (?:slowly )?opens`, "ক্যাঁচ[\\s-]*ক্যাঁচ|ক্যাঁ+চ|ক্যাচক্যাচ|দরজা (?:ধীরে |আস্তে )?খোলা|দরজা (?:ধীরে |আস্তে )?খুল", [saw(140, 260, { filter: "bandpass", cutoff: 900, attack: 0.1, decay: 1.1, wobble: 18, depth: 0.5, volume: 0.5 })]],
  ["brakes", String.raw`\bbrak(?:e|es|ing)\b|screech|skid|tyres?|tires?\b`, "ব্রেক|চাকা(?:র)? (?:ঘষ|ঘর্ষ|শব্দ)", [saw(1500, 900, { filter: "bandpass", cutoff: 2100, attack: 0.03, decay: 0.8, wobble: 24, depth: 0.25, volume: 0.45 }), high(2600, { attack: 0.03, decay: 0.7, volume: 0.35 })]],
  ["glass shatter", String.raw`shatter|glass|smash|crockery|(?:plate|cup|bottle|vase)s? (?:break|crash)`, "ঝনঝন|ঝন[\\s-]*ঝন|চুরমার|(?:কাচ|কাঁচ|গ্লাস|গেলাস|কাপ|প্লেট|থালা|বোতল|আয়না|ফুলদানি|জানালা|বাতি|বাল্ব)[^।]*(?:ভা[ঙং]|ভেঙে|ফাট)", [high(3200, { decay: 0.28, volume: 0.85 }), tri(3400, 2600, { decay: 0.25, repeat: 5, gap: 0.07, volume: 0.4, delay: 0.04 }), tri(4700, 4100, { decay: 0.18, repeat: 4, gap: 0.09, volume: 0.3, delay: 0.1 })]],
  ["rickshaw bell", String.raw`(?:rickshaw|bicycle|bike|cycle) bell`, "(?:রিকশা|রিক্সা|রিকসা|সাইকেল)[^।]*(?:বেল|ঘণ্টা|ঘন্টা|ঘণ্টি|ঘন্টি|টুংটাং)|ক্রিং|টুং[\\s-]*টাং|ট্রিং[\\s-]*ট্রিং", [tri(2350, 2350, { decay: 0.35, repeat: 2, gap: 0.16, volume: 0.6 }), sine(3150, 3150, { decay: 0.3, repeat: 2, gap: 0.16, volume: 0.35, delay: 0.03 })]],
  ["school bell", String.raw`school bell`, "স্কুল(?:ের)? ঘ[ণন]্টা|ছুটির ঘ[ণন]্টা|ঢং", [tri(720, 715, { decay: 1.2, repeat: 4, gap: 0.45, volume: 0.6 }), sine(1610, 1600, { decay: 0.7, repeat: 4, gap: 0.45, volume: 0.3 })]],
  ["alarm", String.raw`alarm`, "অ্যালার্ম|এলার্ম", [square(1050, 1050, { filter: "lowpass", cutoff: 3000, decay: 0.12, repeat: 8, gap: 0.2, volume: 0.4 })]],
  ["phone buzz", String.raw`\bbuzz(?:es|ing)? phone|phone (?:buzz|vibrat)|vibrat`, "ভাইব্রেট|ভাইব্রেশন|ফোন (?:কাঁপ|কেঁপে)", [saw(150, 150, { filter: "lowpass", cutoff: 500, attack: 0.02, decay: 0.45, wobble: 28, depth: 0.6, repeat: 2, gap: 0.7, volume: 0.6 })]],
  ["phone ring", String.raw`phone|ringtone|\brings?\b`, "ফোন|মোবাইল|রিংটোন|রিং|টেলিফোন", [tri(1180, 1180, { decay: 0.09, repeat: 8, gap: 0.09, volume: 0.5 }), tri(1480, 1480, { decay: 0.09, repeat: 8, gap: 0.09, volume: 0.4, delay: 0.045 })]],
  ["notification", String.raw`notification|\bding\b|\bping\b|\bting\b|message tone`, "নোটিফিকেশন|মেসেজ|টুং|টিং", [sine(1320, 1320, { decay: 0.25, volume: 0.6 }), sine(1760, 1760, { decay: 0.6, volume: 0.5, delay: 0.12 })]],
  ["bell ring", String.raw`\bbells?\b|chime|doorbell`, "ঘ[ণন]্টা|ঘ[ণন]্টি|কলিং ?বেল|বেল|মন্দির", [tri(1320, 1310, { decay: 1.3, volume: 0.6 }), sine(1980, 1970, { decay: 0.9, volume: 0.35, delay: 0.01 }), sine(660, 658, { decay: 1.6, volume: 0.25 })]],
  ["heartbeat", String.raw`heart ?beat|heart (?:pound|thump|rac)`, "হৃৎস্পন্দন|হৃদস্পন্দন|হৃৎপিণ্ড|ধুক[\\s-]*পুক|ধুক[\\s-]*ধুক|ঢিপ[\\s-]*ঢিপ|ধড়ফড়|বুকের? (?:ধক|কাঁপ|শব্দ)", [sine(72, 42, { decay: 0.22, repeat: 3, gap: 0.85, volume: 0.95 }), sine(62, 38, { decay: 0.25, repeat: 3, gap: 0.85, volume: 0.75, delay: 0.26 })]],
  ["horse", String.raw`horse|hoof|hooves|gallop`, "ঘোড়া|খুরের|টগবগিয়ে", [band(1100, { decay: 0.05, repeat: 12, gap: 0.17, volume: 0.7 }), sine(260, 160, { decay: 0.05, repeat: 12, gap: 0.17, volume: 0.5 })]],
  ["running feet", String.raw`running|sprint|(?:fast|hurried|quick) (?:foot)?steps`, "দৌড়|ছুটে|ছোটার|দ্রুত পা", [low(700, { decay: 0.07, repeat: 9, gap: 0.21, volume: 0.8 }), sine(130, 70, { decay: 0.07, repeat: 9, gap: 0.21, volume: 0.6 })]],
  ["footsteps", String.raw`foot ?steps?|steps\b|walking|shoes`, "পায়ের|পদশব্দ|পা ফেল|জুতা|জুতো|খড়ম|স্যান্ডেল|হাঁটা|হেঁটে|খট[\\s-]*খট", [low(520, { decay: 0.1, repeat: 5, gap: 0.52, volume: 0.8 }), band(1700, { decay: 0.04, repeat: 5, gap: 0.52, volume: 0.3, delay: 0.05 })]],
  ["thunder", String.raw`thunder|lightning`, "বজ্র|বাজ (?:পড়|পড়|পরা)|বাজের|মেঘ|গুড়[\\s-]*গুড়|বিদ্যুৎ|বিজলি", [low(180, { attack: 0.05, decay: 2.6, volume: 0.95 }), low(900, { attack: 0, decay: 0.35, volume: 0.6 })]],
  ["kettle whistle", String.raw`kettle|tea (?:boil|whistl)`, "কেটলি|কেতলি|চায়ের পানি|সিটি", [sine(1500, 2300, { attack: 0.5, decay: 1.5, wobble: 9, depth: 0.12, volume: 0.45 }), high(3800, { attack: 0.4, decay: 1.5, volume: 0.25 })]],
  ["boiling", String.raw`boil|bubbl`, "টগবগ|ফুটছে|ফুটতে|ফুটন্ত|ফোটার|বুদবুদ", [sine(260, 480, { decay: 0.07, repeat: 12, gap: 0.12, volume: 0.6 }), low(700, { attack: 0.2, decay: 1.4, wobble: 11, depth: 0.6, volume: 0.35 })]],
  ["sizzle", String.raw`sizzl|fry(?:ing)?|hiss(?:ing)? pan`, "ছ্যাঁৎ|ছ্যাঁক|ছ্যাৎ|ছ্যাক|ভাজা|ভাজছ|ভাজি|তেলে|কড়াই", [high(4200, { attack: 0.04, decay: 1.4, wobble: 13, depth: 0.5, volume: 0.5 }), band(2400, { decay: 0.12, volume: 0.4 })]],
  ["ship horn", String.raw`(?:ship|launch|steamer|ferry|boat)(?:'s)? (?:horn|whistle)|foghorn`, "(?:লঞ্চ|জাহাজ|স্টিমার|ফেরি)", [saw(98, 96, { filter: "lowpass", cutoff: 500, attack: 0.15, decay: 2.2, volume: 0.8 }), saw(147, 146, { filter: "lowpass", cutoff: 600, attack: 0.15, decay: 2, volume: 0.4 })]],
  ["siren", String.raw`siren|ambulance|police car`, "সাইরেন|অ্যাম্বুলেন্স|এম্বুলেন্স|দমকল|পুলিশের গাড়ি", [sine(620, 1250, { attack: 0.1, decay: 1, repeat: 2, gap: 1, volume: 0.5 }), tri(1250, 620, { attack: 0.1, decay: 1, repeat: 2, gap: 1, volume: 0.3, delay: 0.5 })]],
  ["car horn", String.raw`horn|honk|\bbeep`, "হর্ন|হর্ণ|ভেঁপু|প্যাঁ[\\s-]*পোঁ|পিপ[\\s-]*পিপ|প্যাঁ", [square(420, 420, { filter: "lowpass", cutoff: 1600, attack: 0.02, decay: 0.45, repeat: 2, gap: 0.5, volume: 0.45 }), square(530, 530, { filter: "lowpass", cutoff: 1600, attack: 0.02, decay: 0.45, repeat: 2, gap: 0.5, volume: 0.35 })]],
  ["storm", String.raw`storm|cyclone|gale`, "ঝড়|তুফান|সাইক্লোন", [low(600, { attack: 0.6, decay: 2.4, wobble: 1.2, depth: 0.5, volume: 0.8 }), high(2600, { attack: 0.4, decay: 2.2, wobble: 3, depth: 0.4, volume: 0.35 }), low(160, { decay: 1.8, volume: 0.6, delay: 0.7 })]],
  ["water drops", String.raw`drip|drops? of water|leaking tap`, "ফোঁটা|টুপ[\\s-]*টুপ|টপ[\\s-]*টপ|টুপ করে|কল (?:থেকে|চুঁই)", [sine(900, 1500, { decay: 0.06, repeat: 5, gap: 0.55, volume: 0.6 })]],
  ["rain", String.raw`\brain|drizzle|downpour|shower`, "বৃষ্টি|ঝম[\\s-]*ঝম|ঝমঝমি|টিপ[\\s-]*টিপ|ঝিরঝির|টাপুর|বর্ষা", [high(3600, { attack: 0.3, decay: 2.4, wobble: 17, depth: 0.3, volume: 0.5 }), band(1500, { attack: 0.3, decay: 2.2, wobble: 11, depth: 0.4, volume: 0.25 })]],
  ["splash", String.raw`splash|plunge|dive`, "ঝপাং|ঝপাৎ|ঝপ করে|ছপ[\\s-]*ছপ|ছলাৎ|ছিট(?:ে|কে|ানো)|পানিতে (?:পড়|লাফ|ঝাঁপ|পড়)|পুকুরে (?:পড়|লাফ|ঝাঁপ|পড়)|ঝাঁপ", [band(1300, { attack: 0.01, decay: 0.6, volume: 0.8 }), high(3000, { attack: 0.06, decay: 0.9, wobble: 14, depth: 0.5, volume: 0.4 }), sine(320, 120, { decay: 0.2, volume: 0.4 })]],
  ["water flowing", String.raw`river|waves?\b|stream|water|\bsea\b|\boars?\b`, "নদী|ঢেউ|স্রোত|কল[\\s-]*কল|কুল[\\s-]*কুল|পানি|জলের|সমুদ্র|বৈঠা|ঝরনা|ঝর্ণা", [band(800, { attack: 0.5, decay: 2, wobble: 1.5, depth: 0.7, volume: 0.6 }), sine(420, 620, { decay: 0.09, repeat: 8, gap: 0.27, volume: 0.25 })]],
  ["train", String.raw`train|railway`, "ট্রেন|রেল|ঝিক[\\s-]*ঝিক", [low(900, { decay: 0.12, repeat: 10, gap: 0.24, volume: 0.8 }), square(320, 310, { filter: "lowpass", cutoff: 1400, attack: 0.08, decay: 1.1, volume: 0.3 })]],
  ["engine", String.raw`engine|motor|\bcar\b|\bbus\b|truck|\bcng\b|vehicle|traffic`, "ইঞ্জিন|মোটর|গাড়ি|বাসের|ট্রাক|সিএনজি|বাইক|ভটভট|জেনারেটর|যানজট|ট্রাফিক", [saw(62, 92, { filter: "lowpass", cutoff: 420, attack: 0.15, decay: 1.8, wobble: 16, depth: 0.4, volume: 0.8 }), low(300, { attack: 0.1, decay: 1.6, volume: 0.4 })]],
  ["dog", String.raw`\bdogs?\b|bark|\bwoof`, "কুকুর|ঘেউ", [saw(430, 240, { filter: "bandpass", cutoff: 850, attack: 0.01, decay: 0.16, repeat: 3, gap: 0.32, volume: 0.8 }), band(1200, { decay: 0.1, repeat: 3, gap: 0.32, volume: 0.4 })]],
  ["cat", String.raw`\bcats?\b|meow|\bmew`, "বিড়াল|বেড়াল|ম্যাও|মিউ|মিয়াঁও", [saw(520, 760, { filter: "bandpass", cutoff: 1400, attack: 0.12, decay: 0.5, wobble: 6, depth: 0.3, volume: 0.5 })]],
  ["crow", String.raw`\bcrows?\b|\bcaw`, "কাক(?![াি])|কা[\\s-]+কা", [saw(620, 480, { filter: "bandpass", cutoff: 1700, attack: 0.02, decay: 0.24, wobble: 27, depth: 0.8, repeat: 3, gap: 0.42, volume: 0.6 })]],
  ["rooster", String.raw`rooster|cock(?:erel|[- ]a)|\bhens?\b`, "মোরগ|মুরগি|কুক্কুরু|কুক[\\s-]*কুরু", [saw(620, 900, { filter: "bandpass", cutoff: 1500, decay: 0.16, repeat: 2, gap: 0.2, volume: 0.5 }), saw(980, 620, { filter: "bandpass", cutoff: 1700, attack: 0.05, decay: 0.8, volume: 0.6, delay: 0.42 })]],
  ["owl", String.raw`\bowl`, "পেঁচা|প্যাঁচা", [sine(410, 370, { attack: 0.06, decay: 0.3, repeat: 2, gap: 0.45, volume: 0.6 }), sine(390, 340, { attack: 0.08, decay: 0.6, volume: 0.6, delay: 0.95 })]],
  ["birds", String.raw`birds?\b|chirp|tweet|cuckoo`, "পাখি|কিচির|কোকিল|দোয়েল|শালিক|ডানা", [sine(2600, 3500, { decay: 0.08, repeat: 6, gap: 0.19, volume: 0.45 }), sine(3300, 2500, { decay: 0.07, repeat: 5, gap: 0.27, volume: 0.35, delay: 0.3 })]],
  ["cow", String.raw`\bcows?\b|\bmoo\b|buffalo`, "গরু|হাম্বা|মহিষ|গাভী|বাছুর", [saw(150, 118, { filter: "lowpass", cutoff: 700, attack: 0.2, decay: 1.4, volume: 0.75 })]],
  ["goat", String.raw`\bgoats?\b|bleat|sheep`, "ছাগল|ভেড়া|ভ্যাঁ|ব্যাঁ|ম্যাঁ", [saw(400, 350, { filter: "bandpass", cutoff: 1100, attack: 0.03, decay: 0.75, wobble: 13, depth: 0.9, volume: 0.6 })]],
  ["night insects", String.raw`cricket(?:s| chirp)|insects?|cicada`, "ঝিঁঝি|ঝিঝি|পোকা", [sine(4300, 4300, { decay: 0.05, repeat: 12, gap: 0.09, volume: 0.35 }), sine(4700, 4700, { decay: 0.04, repeat: 12, gap: 0.13, volume: 0.25, delay: 0.3 })]],
  ["frog", String.raw`frogs?\b|croak`, "ব্যাঙ|ঘ্যাঙর|ঘ্যাঙ", [square(170, 130, { filter: "bandpass", cutoff: 600, decay: 0.16, wobble: 30, depth: 0.8, repeat: 4, gap: 0.38, volume: 0.6 })]],
  ["mosquito", String.raw`mosquito|\bbees?\b|\bfl(?:y|ies) buzz|\bbuzz`, "মশা|মাছি|মৌমাছি|ভন[\\s-]*ভন|ভোঁ[\\s-]*ভোঁ|গুন[\\s-]*গুন", [saw(620, 700, { filter: "highpass", cutoff: 900, attack: 0.3, decay: 1.6, wobble: 5, depth: 0.5, volume: 0.35 })]],
  ["snake", String.raw`snake|\bhiss`, "সাপ|ফোঁস|হিস", [high(5200, { attack: 0.15, decay: 1, volume: 0.6 })]],
  ["roar", String.raw`\broar|growl|tiger|lion|monster`, "বাঘ|সিংহ|গর্জন|হুঙ্কার|হুংকার|গরগর|দৈত্য|রাক্ষস", [saw(120, 62, { filter: "lowpass", cutoff: 800, attack: 0.08, decay: 1.3, wobble: 26, depth: 0.6, volume: 0.9 }), low(500, { attack: 0.08, decay: 1.1, volume: 0.5 })]],
  ["fan", String.raw`\bfan\b`, "ফ্যান|পাখার|পাখা", [low(380, { attack: 0.4, decay: 2, wobble: 7, depth: 0.7, volume: 0.6 })]],
  ["snore", String.raw`snor`, "নাক ডাক|ঘড়[\\s-]*ঘড়|ঘোঁৎ", [saw(85, 125, { filter: "lowpass", cutoff: 600, attack: 0.35, decay: 0.6, wobble: 25, depth: 0.7, repeat: 2, gap: 1.4, volume: 0.7 })]],
  ["laughter", String.raw`laugh|giggl|chuckl|haha`, "হাসি|হাসে|হাসা|হাসছ|হাসত|হেসে|হা[\\s-]*হা|হি[\\s-]*হি|হো[\\s-]*হো|খিল[\\s-]*খিল|খিকখিক", [saw(300, 230, { filter: "bandpass", cutoff: 1000, attack: 0.02, decay: 0.12, repeat: 6, gap: 0.17, volume: 0.6 }), saw(410, 320, { filter: "bandpass", cutoff: 1400, attack: 0.02, decay: 0.11, repeat: 6, gap: 0.19, volume: 0.4, delay: 0.12 })]],
  ["applause", String.raw`applau|clap`, "হাততালি|তালি|করতালি", [band(1900, { decay: 0.05, repeat: 12, gap: 0.09, volume: 0.6 }), high(2300, { decay: 0.05, repeat: 12, gap: 0.11, volume: 0.45, delay: 0.04 }), band(1500, { attack: 0.15, decay: 1.5, wobble: 19, depth: 0.7, volume: 0.35 })]],
  ["cheering", String.raw`cheer|hooray|hurray`, "উল্লাস|হুররে|জয়ধ্বনি|হই[\\s-]*হই", [band(1500, { attack: 0.25, decay: 1.7, wobble: 7, depth: 0.4, volume: 0.6 }), saw(420, 560, { filter: "bandpass", cutoff: 1300, attack: 0.2, decay: 1.2, wobble: 5, depth: 0.5, volume: 0.35 })]],
  ["crying", String.raw`\bcry|\bsob|weep|whimper`, "কান্না|কাঁদ|কেঁদে|ফোঁপা|ফুঁপি", [tri(520, 390, { attack: 0.08, decay: 0.45, wobble: 7, depth: 0.7, repeat: 3, gap: 0.6, volume: 0.5 })]],
  ["whisper", String.raw`whisper`, "ফিস[\\s-]*ফিস|কানাকানি", [high(2800, { attack: 0.04, decay: 0.14, repeat: 6, gap: 0.2, volume: 0.35 })]],
  ["scream", String.raw`scream|shriek|\byell|shout`, "চিৎকার|চিত্কার|আর্তনাদ|চেঁচ|চিল্লা", [saw(780, 1150, { filter: "bandpass", cutoff: 1900, attack: 0.04, decay: 0.9, wobble: 11, depth: 0.3, volume: 0.6 })]],
  ["crowd", String.raw`crowd|chatter|murmur|people talking|market noise`, "ভিড়|ভীড়|জনতা|মানুষ|লোকজন|লোকের|হই[\\s-]*চই|হৈ[\\s-]*চৈ|কোলাহল|হট্টগোল|বাজার|গুঞ্জন|শোরগোল|আড্ডা", [band(650, { attack: 0.3, decay: 2.2, wobble: 5, depth: 0.6, volume: 0.6 }), band(1200, { attack: 0.4, decay: 2, wobble: 8, depth: 0.7, volume: 0.35 })]],
  ["sneeze", String.raw`sneez|cough`, "হাঁচি|হ্যাঁচ|কাশি|খুক[\\s-]*খুক", [high(1500, { attack: 0.02, decay: 0.2, volume: 0.8 }), saw(240, 170, { filter: "bandpass", cutoff: 900, decay: 0.18, volume: 0.5 })]],
  ["breath", String.raw`\bsigh|gasp|breath|pant(?:s|ing)`, "নিঃশ্বাস|নিশ্বাস|শ্বাস|হাঁপ|হাঁফ", [band(1100, { attack: 0.25, decay: 0.6, repeat: 2, gap: 0.95, volume: 0.5 })]],
  ["sip", String.raw`\bsip|slurp|gulp|swallow`, "চুমুক|ঢোঁক|ঢোক|ঢকঢক|ঢক", [band(700, { attack: 0.05, decay: 0.18, volume: 0.5 }), sine(210, 120, { decay: 0.12, repeat: 2, gap: 0.3, volume: 0.6, delay: 0.22 })]],
  ["drum", String.raw`drum|tabla|dhol|dhak`, "ঢোল|ঢাক(?!া)|তবলা|ডুগডুগি|ড্রাম|মাদল|খোল বাজ", [sine(150, 70, { decay: 0.22, repeat: 4, gap: 0.36, volume: 0.95 }), sine(330, 240, { decay: 0.09, repeat: 8, gap: 0.18, volume: 0.5, delay: 0.09 })]],
  ["referee whistle", String.raw`referee|police whistle|\bwhistle`, "হুইসেল|হুইসল|রেফারি|(?:পুলিশ|দারোয়ান|গার্ড)[^।]*বাঁশি|শিস", [square(2350, 2450, { filter: "lowpass", cutoff: 5200, attack: 0.01, decay: 0.5, wobble: 28, depth: 0.5, volume: 0.35 })]],
  ["flute melody", String.raw`flute|bansuri`, "বাঁশি|বাঁশরি|বাঁশের বাঁ", [tri(880, 988, { attack: 0.12, decay: 0.7, wobble: 5, depth: 0.15, volume: 0.45 }), tri(1175, 1175, { attack: 0.12, decay: 1.2, wobble: 5, depth: 0.2, volume: 0.45, delay: 0.65 })]],
  ["music", String.raw`music|melody|swell|song|harmonium|guitar`, "গান|সুর|সঙ্গীত|সংগীত|মিউজিক|বাজনা|হারমোনিয়াম|গিটার|একতারা|দোতারা", [tri(392, 392, { attack: 0.05, decay: 1.3, volume: 0.4 }), tri(494, 494, { attack: 0.05, decay: 1.2, volume: 0.35, delay: 0.25 }), tri(587, 587, { attack: 0.05, decay: 1.4, volume: 0.35, delay: 0.5 })]],
  ["slap", String.raw`slap|smack`, "থাপ্পড়|থাপ্পর|চড় ?(?:মার|দে|খা|কষ|র|$)|ঠাস|চপেটাঘাত", [high(1300, { attack: 0, decay: 0.09, volume: 0.95 }), band(900, { attack: 0, decay: 0.07, volume: 0.5 })]],
  ["punch", String.raw`punch|kick|\bhits?\b|whack`, "ঘুষি|লাথি|ঢিসুম|মারামারি|কিল|ধোলাই", [low(700, { decay: 0.12, volume: 0.95 }), sine(170, 60, { decay: 0.16, volume: 0.9 })]],
  ["explosion", String.raw`explo|\bbomb|\bboom|\bblast|gun|firework|firecracker`, "বিস্ফোরণ|বোমা|বোম|দ্রুম|পটকা|আতশবাজি|বাজি ফোট|গুলি|বুম", [low(300, { attack: 0, decay: 1.6, volume: 1 }), sine(75, 28, { decay: 1.1, volume: 0.9 }), high(1800, { attack: 0, decay: 0.2, volume: 0.4 })]],
  ["clang", String.raw`clang|clank|metal|\bpots?\b|utensil|\btin\b|\bcans?\b`, "হাঁড়ি|পাতিল|বাসন|টিনের|লোহার|ঢং ঢং|ঠন[\\s-]*ঠন|ঠং|চামচ|বালতি|কলসি", [square(870, 860, { filter: "bandpass", cutoff: 2600, decay: 0.5, volume: 0.45 }), tri(2140, 2120, { decay: 0.4, volume: 0.4 }), high(2500, { decay: 0.06, volume: 0.5 })]],
  ["crunch", String.raw`crunch|munch|chew|crisp|dry leaves`, "মচ|কচ[\\s-]*কচ|কচমচ|কুড়মুড়|মুড়মুড়|মটমট|কামড়|চিবা|শুকনো পাতা", [high(2300, { decay: 0.07, repeat: 5, gap: 0.14, volume: 0.8 }), band(1200, { decay: 0.06, repeat: 5, gap: 0.14, volume: 0.45, delay: 0.03 })]],
  ["tear", String.raw`\btear(?:s|ing)?\b|\brip(?:s|ping)?\b`, "ছেঁড়া|ছিঁড়|ছেঁড়ার|ফড়ফড়|ফ্যাঁস", [high(1900, { attack: 0.1, decay: 0.5, wobble: 29, depth: 0.7, volume: 0.65 })]],
  ["paper", String.raw`paper|\bpages?\b|rustl|envelope|letter`, "কাগজ|পাতা|চিঠি|খাম|বইয়ের|খসখস|খাতা", [high(3300, { attack: 0.03, decay: 0.16, repeat: 3, gap: 0.2, volume: 0.45 })]],
  ["crack", String.raw`crack|snap|break|crash|splinter|collapse`, "ভাঙ|ভাং|ভেঙে|ভেঙ্গে|ফাটা|ফেটে|ধসে|মড়মড়|মড়াৎ", [band(1700, { attack: 0, decay: 0.06, repeat: 3, gap: 0.07, volume: 0.9 }), low(500, { decay: 0.3, volume: 0.6, delay: 0.1 })]],
  ["clock", String.raw`clock|tick`, "ঘড়ি|টিক[\\s-]*টিক|টিকটিক", [high(2600, { decay: 0.025, repeat: 6, gap: 0.5, volume: 0.6 }), sine(1900, 1700, { decay: 0.02, repeat: 6, gap: 0.5, volume: 0.35, delay: 0.25 })]],
  ["typing", String.raw`typ(?:e|es|ing)\b|keyboard`, "টাইপ|কিবোর্ড|কীবোর্ড", [band(2300, { decay: 0.03, repeat: 12, gap: 0.11, volume: 0.6 })]],
  ["coins", String.raw`coins?\b|cash|money`, "কয়েন|পয়সা|টাকা|মুদ্রা|খুচরা", [tri(3800, 3600, { decay: 0.12, repeat: 4, gap: 0.1, volume: 0.5 }), sine(5100, 5000, { decay: 0.1, repeat: 4, gap: 0.13, volume: 0.35, delay: 0.05 })]],
  ["lock", String.raw`\bkeys?\b|\block|latch|bolt`, "চাবি|তালা|ছিটকিনি|খিল|সিন্দুক", [high(2100, { decay: 0.03, repeat: 2, gap: 0.18, volume: 0.7 }), square(1400, 900, { filter: "bandpass", cutoff: 2100, decay: 0.05, volume: 0.4, delay: 0.3 })]],
  ["click", String.raw`click|switch|shutter|camera|button`, "সুইচ|ক্লিক|ক্যামেরা|বোতাম|ছবি তোল|শাটার", [high(3000, { attack: 0, decay: 0.025, volume: 0.8 }), high(2200, { attack: 0, decay: 0.03, volume: 0.6, delay: 0.09 })]],
  ["bangles", String.raw`anklet|bangle|jingl|ghungroo`, "নূপুর|নুপুর|চুড়ি|রিনিঝিনি|রিনঝিন|রুনুঝুনু|ঘুঙুর", [tri(4200, 4200, { decay: 0.07, repeat: 9, gap: 0.12, volume: 0.4 }), sine(5400, 5400, { decay: 0.06, repeat: 9, gap: 0.12, volume: 0.25, delay: 0.05 })]],
  ["magic", String.raw`magic|shimmer|sparkle|twinkl`, "জাদু|যাদু|ঝিলমিল|ঝিকিমিকি|মন্ত্র", [sine(1050, 2100, { attack: 0.02, decay: 0.3, repeat: 4, gap: 0.13, volume: 0.4 }), tri(2100, 4200, { attack: 0.05, decay: 0.7, volume: 0.3, delay: 0.3 })]],
  ["electric spark", String.raw`spark|electric|short circuit`, "স্পার্ক|কারেন্ট|শর্ট সার্কিট|চিড়চিড়|বৈদ্যুতিক", [saw(110, 110, { filter: "highpass", cutoff: 2400, attack: 0, decay: 0.12, wobble: 30, depth: 1, repeat: 4, gap: 0.17, volume: 0.6 })]],
  ["fire", String.raw`\bfire|flame|burn`, "আগুন|চুলা|জ্বল", [low(900, { attack: 0.3, decay: 1.8, wobble: 9, depth: 0.5, volume: 0.5 }), high(2500, { decay: 0.03, repeat: 8, gap: 0.21, volume: 0.6 })]],
  ["wind", String.raw`\bwind|breeze|howl`, "বাতাস|হাওয়া|শন[\\s-]*শন|শোঁ[\\s-]*শোঁ|সোঁ[\\s-]*সোঁ|হু[\\s-]*হু", [band(520, { attack: 0.8, decay: 2.2, wobble: 0.8, depth: 0.6, volume: 0.7 }), band(1100, { attack: 1, decay: 1.8, wobble: 1.6, depth: 0.6, volume: 0.3 })]],
  ["whoosh", String.raw`whoosh|swoosh|swish|\bzip|fly past|throw`, "হুশ|হুস|সাঁই|সাঁ|শাঁ|ঝট করে|ছুঁড়|ছুড়|উড়ে", [band(1400, { attack: 0.12, decay: 0.35, volume: 0.75 })]],
  ["tension", String.raw`tension|suspense|rising|drone|eerie|spooky|ghost`, "টানটান|রহস্য|ভৌতিক|ভূত|ভুতুড়ে|অশুভ|গা ছমছম|ছমছম", [saw(82, 98, { filter: "lowpass", cutoff: 420, attack: 1.2, decay: 2, wobble: 4, depth: 0.3, volume: 0.6 }), sine(740, 790, { attack: 1, decay: 1.8, wobble: 6, depth: 0.4, volume: 0.25 })]],
  ["thud", String.raw`thud|thump|\bfalls?\b|\bdrop|\bbang|bass|bump|plop`, "ধপ|ধপাস|ধুপ|ধুম|ধড়াম|দুম|আছাড়|পড়ে|পড়ার|ধাক্কা|লাফ|ঢিল", [sine(95, 40, { decay: 0.3, volume: 0.95 }), low(420, { decay: 0.12, volume: 0.6 })]],
];
// the same letter can be typed as one sign or as two (ড় as U+09DC or ড + nukta): both sides are put in one form
const READ = TABLE.map(([id, en, bn, layers]) => ({ id, re: new RegExp(`${en}|${bn}`.normalize("NFC"), "iu"), layers }));
const BY_ID = new Map(READ.map((r) => [r.id, r]));

/** Which sound the words mean (null = none we know). */
export function soundOf(text: string): string | null {
  const t = text.toLowerCase().normalize("NFC").trim();
  return BY_ID.has(t) ? t : READ.find((r) => r.re.test(t))?.id ?? null;
}
/** A sound recipe from its description, for a sound the analysis did not design (synthesised on the server). */
export function recipeFromWords(text: string): RawLayer[] {
  const id = soundOf(text);
  return id ? BY_ID.get(id)!.layers.map((l) => ({ ...l })) : [low(900, { decay: 0.3, volume: 0.6 })];
}
