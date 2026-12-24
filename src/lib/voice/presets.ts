/**
 * Voice presets (MASTER §2.8 V1, 10 "Voice" V1, 09 §2.3, 12 §1.3).
 *
 * The director never writes a supplier's voice name. It writes a PRESET id ("grandfather", "narrator_horror"), and
 * the preset names supplier-agnostic BASE voices plus a timbre (pitch, formant, rate, colour). The supplier table
 * below maps a base onto whichever licensed or free supplier is active, so a supplier can be swapped (D4) without
 * touching scripts, stagings or series canon (V12).
 *
 * Pure data and pure lookups: safe in scripts, the route and tests. Never throws; unknown ids fall back to a sane
 * preset for the gender and age.
 */

export type VoiceGender = "male" | "female";
export type VoiceAge = "child" | "teen" | "young" | "adult" | "old";
export type VoiceLang = "bn" | "en";
export type SupplierId = "azure" | "chirp" | "gemini" | "edge";

/** A timbre: what the ffmpeg chain does to a base voice. pitchSt in semitones, formant as a fraction (0.06 = +6%),
 *  rate as a speed multiplier (1.08 = 8% faster). The colour fields are in dB-ish units, 0 = off. */
export type Timbre = {
  pitchSt: number;
  formant: number;
  rate: number;
  /** elder shake: tremolo depth 0..0.3 */
  tremolo?: number;
  /** breathy lift at 4-6 kHz, dB */
  breath?: number;
  /** nasal ("khona") lift near 1 kHz, dB */
  nasal?: number;
  /** rasp / grit amount 0..3 */
  rasp?: number;
};
export const NEUTRAL: Timbre = { pitchSt: 0, formant: 0, rate: 1 };

/**
 * A base voice: one recognisable person as a supplier renders them. `supply` is the supplier's own voice name.
 * `standIn` is the base used when none of this base's suppliers is active (a dormant Chirp voice stands in as an
 * Edge/Azure voice), so casting can check distinctness on the voices that will really be heard.
 */
export type BaseVoice = {
  id: string;
  gender: VoiceGender;
  lang: VoiceLang;
  /** "bn-BD" voices are the only native Bangladeshi ones (12 F1) */
  locale: "bn-BD" | "bn-IN" | "en-US" | "en-GB" | "en-IN";
  supply: Partial<Record<SupplierId, string>>;
  standIn?: string;
  /** a word or two for the listener sheet and Gemini designs */
  note: string;
  /** the voice's own height, measured (median Hz of one spoken sentence): keeps a grandfather below his son */
  hz?: number;
  /** a child's own voice: for children only, and it needs no raising */
  child?: true;
};

const chirp = (name: string, locale = "bn-IN") => `${locale}-Chirp3-HD-${name}`;

export const BASE_VOICES: Record<string, BaseVoice> = {
  // Azure Neural = Edge's four Bangla voices (12 F1): same names, Azure carries the licence
  bn_bd_m: { id: "bn_bd_m", gender: "male", lang: "bn", locale: "bn-BD", supply: { azure: "bn-BD-PradeepNeural", edge: "bn-BD-PradeepNeural" }, note: "Pradeep, Bangladeshi man" },
  bn_bd_f: { id: "bn_bd_f", gender: "female", lang: "bn", locale: "bn-BD", supply: { azure: "bn-BD-NabanitaNeural", edge: "bn-BD-NabanitaNeural" }, note: "Nabanita, Bangladeshi woman" },
  bn_in_m: { id: "bn_in_m", gender: "male", lang: "bn", locale: "bn-IN", supply: { azure: "bn-IN-BashkarNeural", edge: "bn-IN-BashkarNeural" }, note: "Bashkar, Kolkata man" },
  bn_in_f: { id: "bn_in_f", gender: "female", lang: "bn", locale: "bn-IN", supply: { azure: "bn-IN-TanishaaNeural", edge: "bn-IN-TanishaaNeural" }, note: "Tanishaa, Kolkata woman" },
  // Google Chirp 3 HD bn-IN (12 F2): the only licensed source of 6+ distinct men. Dormant until GOOGLE_TTS_API_KEY.
  // Stand-ins alternate between the two Edge men so a dormant ensemble still spreads over both.
  bn_in_m_charon: { id: "bn_in_m_charon", gender: "male", lang: "bn", locale: "bn-IN", supply: { chirp: chirp("Charon") }, standIn: "bn_in_m", note: "Chirp Charon, deep man" },
  bn_in_m_fenrir: { id: "bn_in_m_fenrir", gender: "male", lang: "bn", locale: "bn-IN", supply: { chirp: chirp("Fenrir") }, standIn: "bn_bd_m", note: "Chirp Fenrir, deep man" },
  bn_in_m_algenib: { id: "bn_in_m_algenib", gender: "male", lang: "bn", locale: "bn-IN", supply: { chirp: chirp("Algenib") }, standIn: "bn_in_m", note: "Chirp Algenib, low man" },
  bn_in_m_puck: { id: "bn_in_m_puck", gender: "male", lang: "bn", locale: "bn-IN", supply: { chirp: chirp("Puck") }, standIn: "bn_bd_m", note: "Chirp Puck, light man" },
  bn_in_m_orus: { id: "bn_in_m_orus", gender: "male", lang: "bn", locale: "bn-IN", supply: { chirp: chirp("Orus") }, standIn: "bn_bd_m", note: "Chirp Orus, firm man" },
  bn_in_m_iapetus: { id: "bn_in_m_iapetus", gender: "male", lang: "bn", locale: "bn-IN", supply: { chirp: chirp("Iapetus") }, standIn: "bn_in_m", note: "Chirp Iapetus, clear man" },
  bn_in_m_achird: { id: "bn_in_m_achird", gender: "male", lang: "bn", locale: "bn-IN", supply: { chirp: chirp("Achird") }, standIn: "bn_bd_m", note: "Chirp Achird, friendly man" },
  bn_in_m_umbriel: { id: "bn_in_m_umbriel", gender: "male", lang: "bn", locale: "bn-IN", supply: { chirp: chirp("Umbriel") }, standIn: "bn_in_m", note: "Chirp Umbriel, easy-going man" },
  bn_in_f_kore: { id: "bn_in_f_kore", gender: "female", lang: "bn", locale: "bn-IN", supply: { chirp: chirp("Kore") }, standIn: "bn_bd_f", note: "Chirp Kore, firm woman" },
  bn_in_f_aoede: { id: "bn_in_f_aoede", gender: "female", lang: "bn", locale: "bn-IN", supply: { chirp: chirp("Aoede") }, standIn: "bn_in_f", note: "Chirp Aoede, breezy woman" },
  bn_in_f_leda: { id: "bn_in_f_leda", gender: "female", lang: "bn", locale: "bn-IN", supply: { chirp: chirp("Leda") }, standIn: "bn_bd_f", note: "Chirp Leda, youthful woman" },
  bn_in_f_zephyr: { id: "bn_in_f_zephyr", gender: "female", lang: "bn", locale: "bn-IN", supply: { chirp: chirp("Zephyr") }, standIn: "bn_in_f", note: "Chirp Zephyr, bright woman" },
  bn_in_f_despina: { id: "bn_in_f_despina", gender: "female", lang: "bn", locale: "bn-IN", supply: { chirp: chirp("Despina") }, standIn: "bn_in_f", note: "Chirp Despina, smooth woman" },
  bn_in_f_sulafat: { id: "bn_in_f_sulafat", gender: "female", lang: "bn", locale: "bn-IN", supply: { chirp: chirp("Sulafat") }, standIn: "bn_bd_f", note: "Chirp Sulafat, warm woman" },
  // English reels
  en_us_m: { id: "en_us_m", gender: "male", lang: "en", locale: "en-US", supply: { azure: "en-US-GuyNeural", edge: "en-US-GuyNeural" }, note: "Guy, American man", hz: 151 },
  en_us_f: { id: "en_us_f", gender: "female", lang: "en", locale: "en-US", supply: { azure: "en-US-AriaNeural", edge: "en-US-AriaNeural" }, note: "Aria, American woman", hz: 205 },
  en_us_m_andrew: { id: "en_us_m_andrew", gender: "male", lang: "en", locale: "en-US", supply: { azure: "en-US-AndrewNeural", edge: "en-US-AndrewNeural" }, note: "Andrew, warm American man", hz: 123 },
  en_us_m_brian: { id: "en_us_m_brian", gender: "male", lang: "en", locale: "en-US", supply: { azure: "en-US-BrianNeural", edge: "en-US-BrianNeural" }, note: "Brian, easy-going American man", hz: 119 },
  en_us_m_steffan: { id: "en_us_m_steffan", gender: "male", lang: "en", locale: "en-US", supply: { azure: "en-US-SteffanNeural", edge: "en-US-SteffanNeural" }, note: "Steffan, even American man", hz: 123 },
  en_us_m_roger: { id: "en_us_m_roger", gender: "male", lang: "en", locale: "en-US", supply: { azure: "en-US-RogerNeural", edge: "en-US-RogerNeural" }, note: "Roger, lively American man", hz: 145 },
  en_us_m_christopher: { id: "en_us_m_christopher", gender: "male", lang: "en", locale: "en-US", supply: { azure: "en-US-ChristopherNeural", edge: "en-US-ChristopherNeural" }, note: "Christopher, deep American man", hz: 111 },
  en_us_m_eric: { id: "en_us_m_eric", gender: "male", lang: "en", locale: "en-US", supply: { azure: "en-US-EricNeural", edge: "en-US-EricNeural" }, note: "Eric, low American man", hz: 107 },
  en_us_f_ava: { id: "en_us_f_ava", gender: "female", lang: "en", locale: "en-US", supply: { azure: "en-US-AvaNeural", edge: "en-US-AvaNeural" }, note: "Ava, bright American woman", hz: 195 },
  en_us_f_michelle: { id: "en_us_f_michelle", gender: "female", lang: "en", locale: "en-US", supply: { azure: "en-US-MichelleNeural", edge: "en-US-MichelleNeural" }, note: "Michelle, friendly American woman", hz: 190 },
  en_us_f_jenny: { id: "en_us_f_jenny", gender: "female", lang: "en", locale: "en-US", supply: { azure: "en-US-JennyNeural", edge: "en-US-JennyNeural" }, note: "Jenny, kind American woman", hz: 174 },
  en_us_f_emma: { id: "en_us_f_emma", gender: "female", lang: "en", locale: "en-US", supply: { azure: "en-US-EmmaNeural", edge: "en-US-EmmaNeural" }, note: "Emma, calm American woman", hz: 174 },
  en_us_c_ana: { id: "en_us_c_ana", gender: "female", lang: "en", locale: "en-US", supply: { azure: "en-US-AnaNeural", edge: "en-US-AnaNeural" }, note: "Ana, American child", hz: 296, child: true },
  // (Sonia and Ryan are off the free supplier's list though they still speak: the listed two stand behind them)
  en_gb_m: { id: "en_gb_m", gender: "male", lang: "en", locale: "en-GB", supply: { azure: "en-GB-OliverNeural", edge: "en-GB-OliverNeural" }, note: "Oliver, British man", hz: 140 },
  en_gb_m_ryan: { id: "en_gb_m_ryan", gender: "male", lang: "en", locale: "en-GB", supply: { azure: "en-GB-RyanNeural", edge: "en-GB-RyanNeural" }, standIn: "en_gb_m", note: "Ryan, British man", hz: 125 },
  en_gb_f: { id: "en_gb_f", gender: "female", lang: "en", locale: "en-GB", supply: { azure: "en-GB-SoniaNeural", edge: "en-GB-SoniaNeural" }, standIn: "en_gb_f_hollie", note: "Sonia, British woman", hz: 195 },
  en_gb_f_hollie: { id: "en_gb_f_hollie", gender: "female", lang: "en", locale: "en-GB", supply: { azure: "en-GB-HollieNeural", edge: "en-GB-HollieNeural" }, note: "Hollie, British woman", hz: 235 },
  en_in_f: { id: "en_in_f", gender: "female", lang: "en", locale: "en-IN", supply: { azure: "en-IN-NeerjaNeural", edge: "en-IN-NeerjaNeural" }, note: "Neerja, Indian English woman" },
  en_us_m_charon: { id: "en_us_m_charon", gender: "male", lang: "en", locale: "en-US", supply: { chirp: chirp("Charon", "en-US") }, standIn: "en_us_m", note: "Chirp Charon, deep American man" },
  en_us_m_puck: { id: "en_us_m_puck", gender: "male", lang: "en", locale: "en-US", supply: { chirp: chirp("Puck", "en-US") }, standIn: "en_us_m", note: "Chirp Puck, light American man" },
};

export type PresetRole = "character" | "narrator" | "commentator" | "announcer";

export type VoicePreset = {
  id: string;
  label: string;
  gender: VoiceGender;
  age: VoiceAge;
  role: PresetRole;
  /** base voices in order of preference, Bangla reels */
  bases: string[];
  /** the same for English reels */
  enBases: string[];
  timbre: Timbre;
  /** effect chains always on for this preset (e.g. a close-mic narrator) */
  effects?: string[];
  register: "plain" | "warm" | "gruff" | "whisper" | "announcer" | "storybook";
  /** English description, for designed-voice suppliers (Gemini) and the listener sheet */
  design: string;
};

const M_BN = ["bn_bd_m", "bn_in_m"], F_BN = ["bn_bd_f", "bn_in_f"];

/** ~15 human presets (09 §2.3, 12 §1.3) + narrator, commentator, announcer, child narrator (10 V1, V9). */
export const VOICE_PRESETS: Record<string, VoicePreset> = {
  // children always start from a FEMALE base: a pitched-up man sounds like a chipmunk (12 §1.3 step 5)
  boy: { id: "boy", label: "Boy, 6-12", gender: "male", age: "child", role: "character", bases: ["bn_bd_f", "bn_in_f_leda", "bn_in_f"], enBases: ["en_us_c_ana", "en_us_f", "en_us_f_ava"], timbre: { pitchSt: 2, formant: 0.07, rate: 1.1 }, register: "plain", design: "A lively Bangladeshi boy of about ten, quick and bright." },
  girl: { id: "girl", label: "Girl, 6-12", gender: "female", age: "child", role: "character", bases: ["bn_in_f_zephyr", "bn_bd_f", "bn_in_f"], enBases: ["en_us_c_ana", "en_us_f_ava", "en_us_f"], timbre: { pitchSt: 2.5, formant: 0.06, rate: 1.08 }, register: "plain", design: "A cheerful Bangladeshi girl of about nine, light and clear." },
  teen_boy: { id: "teen_boy", label: "Teen boy", gender: "male", age: "teen", role: "character", bases: ["bn_in_m_puck", "bn_bd_m", "bn_in_m"], enBases: ["en_us_m_puck", "en_us_m_roger", "en_us_m_brian", "en_us_m"], timbre: { pitchSt: 1.5, formant: 0.04, rate: 1.05 }, register: "plain", design: "A Bangladeshi teenage boy, light voice, a little cocky." },
  teen_girl: { id: "teen_girl", label: "Teen girl", gender: "female", age: "teen", role: "character", bases: ["bn_in_f_leda", "bn_in_f", "bn_bd_f"], enBases: ["en_us_f_ava", "en_us_f", "en_us_f_michelle"], timbre: { pitchSt: 1, formant: 0.03, rate: 1.05 }, register: "plain", design: "A Bangladeshi teenage girl, bright and quick." },
  young_man: { id: "young_man", label: "Young man", gender: "male", age: "young", role: "character", bases: ["bn_bd_m", "bn_in_m_achird", "bn_in_m_puck", "bn_in_m"], enBases: ["en_us_m_brian", "en_us_m_roger", "en_us_m_andrew", "en_us_m_puck", "en_us_m"], timbre: { ...NEUTRAL }, register: "plain", design: "A Bangladeshi man in his twenties, natural and friendly." },
  young_woman: { id: "young_woman", label: "Young woman", gender: "female", age: "young", role: "character", bases: ["bn_bd_f", "bn_in_f_aoede", "bn_in_f"], enBases: ["en_us_f_ava", "en_us_f_michelle", "en_us_f"], timbre: { ...NEUTRAL }, register: "plain", design: "A Bangladeshi woman in her twenties, warm and lively." },
  adult_man: { id: "adult_man", label: "Man, 30-45", gender: "male", age: "adult", role: "character", bases: ["bn_in_m_orus", "bn_bd_m", "bn_in_m"], enBases: ["en_us_m_andrew", "en_us_m_steffan", "en_us_m_brian", "en_us_m_roger", "en_us_m"], timbre: { pitchSt: -0.5, formant: -0.02, rate: 0.98 }, register: "plain", design: "A Bangladeshi man in his late thirties, firm and steady." },
  adult_woman: { id: "adult_woman", label: "Woman, 30-45", gender: "female", age: "adult", role: "character", bases: ["bn_in_f_kore", "bn_bd_f", "bn_in_f"], enBases: ["en_us_f_michelle", "en_us_f_emma", "en_us_f_jenny", "en_us_f"], timbre: { pitchSt: -0.5, formant: -0.02, rate: 0.98 }, register: "plain", design: "A Bangladeshi woman in her late thirties, composed and clear." },
  father: { id: "father", label: "Father, uncle", gender: "male", age: "adult", role: "character", bases: ["bn_in_m_algenib", "bn_bd_m", "bn_in_m"], enBases: ["en_us_m_steffan", "en_us_m_andrew", "en_us_m_christopher", "en_us_m"], timbre: { pitchSt: -1, formant: -0.03, rate: 0.95 }, register: "warm", design: "A Bangladeshi father in his forties, warm and a little tired." },
  mother: { id: "mother", label: "Mother, aunt", gender: "female", age: "adult", role: "character", bases: ["bn_in_f_sulafat", "bn_bd_f", "bn_in_f"], enBases: ["en_us_f_jenny", "en_us_f_michelle", "en_us_f_emma", "en_us_f"], timbre: { pitchSt: -0.7, formant: -0.03, rate: 0.96 }, register: "warm", design: "A Bangladeshi mother in her forties, warm and caring." },
  grandfather: { id: "grandfather", label: "Grandfather (dadu, nana)", gender: "male", age: "old", role: "character", bases: ["bn_in_m_iapetus", "bn_in_m", "bn_bd_m"], enBases: ["en_us_m_eric", "en_us_m_christopher", "en_us_m_brian", "en_us_m"], timbre: { pitchSt: -1.5, formant: -0.04, rate: 0.88, tremolo: 0.12, breath: 2, rasp: 1 }, register: "gruff", design: "An elderly Bangladeshi grandfather, slow, slightly shaky, kind." },
  grandmother: { id: "grandmother", label: "Grandmother (dadi, nani, thakuma)", gender: "female", age: "old", role: "character", bases: ["bn_in_f_despina", "bn_in_f", "bn_bd_f"], enBases: ["en_us_f_emma", "en_us_f_jenny", "en_us_f_michelle", "en_us_f"], timbre: { pitchSt: -1, formant: -0.03, rate: 0.88, tremolo: 0.1, breath: 2 }, register: "warm", design: "An elderly Bangladeshi grandmother, soft, slow and a little shaky." },
  heavy_man: { id: "heavy_man", label: "Big man, villain", gender: "male", age: "adult", role: "character", bases: ["bn_in_m_charon", "bn_in_m_fenrir", "bn_in_m", "bn_bd_m"], enBases: ["en_us_m_charon", "en_us_m_christopher", "en_us_m_eric", "en_us_m"], timbre: { pitchSt: -2, formant: -0.06, rate: 0.92, rasp: 1 }, register: "gruff", design: "A big, deep-voiced Bangladeshi man, slow and menacing." },
  kolkata_man: { id: "kolkata_man", label: "Kolkata man", gender: "male", age: "adult", role: "character", bases: ["bn_in_m", "bn_in_m_umbriel"], enBases: ["en_us_m_steffan", "en_us_m"], timbre: { ...NEUTRAL }, register: "plain", design: "A man from Kolkata, standard West Bengal Bangla." },
  kolkata_woman: { id: "kolkata_woman", label: "Kolkata woman", gender: "female", age: "adult", role: "character", bases: ["bn_in_f", "bn_in_f_aoede"], enBases: ["en_in_f", "en_us_f"], timbre: { ...NEUTRAL }, register: "plain", design: "A woman from Kolkata, standard West Bengal Bangla." },
  // role voices (10 V1, V9): the narrator is cast like everyone else so a character never sounds like them
  narrator_m: { id: "narrator_m", label: "Narrator, calm (man)", gender: "male", age: "adult", role: "narrator", bases: ["bn_bd_m", ...M_BN], enBases: ["en_us_m"], timbre: { pitchSt: -0.3, formant: 0, rate: 0.96 }, effects: ["close_mic"], register: "warm", design: "A Bangladeshi male storyteller, clear warm baritone, steady." },
  narrator_f: { id: "narrator_f", label: "Narrator, calm (woman)", gender: "female", age: "adult", role: "narrator", bases: ["bn_bd_f", ...F_BN], enBases: ["en_us_f"], timbre: { pitchSt: -0.3, formant: 0, rate: 0.96 }, effects: ["close_mic"], register: "warm", design: "A Bangladeshi woman storyteller, bright and warm, steady." },
  narrator_horror: { id: "narrator_horror", label: "Narrator, horror", gender: "male", age: "adult", role: "narrator", bases: ["bn_bd_m", ...M_BN], enBases: ["en_us_m_charon", "en_us_m_christopher", "en_us_m"], timbre: { pitchSt: -1.3, formant: -0.03, rate: 0.9, breath: 1 }, effects: ["close_mic", "dark_room"], register: "whisper", design: "A low, slow Bangladeshi male horror narrator, close and hushed." },
  narrator_story: { id: "narrator_story", label: "Narrator, storybook", gender: "female", age: "adult", role: "narrator", bases: ["bn_bd_f", ...F_BN], enBases: ["en_gb_f", "en_us_f"], timbre: { pitchSt: 0.5, formant: 0.01, rate: 0.95 }, effects: ["close_mic"], register: "storybook", design: "A gentle Bangladeshi woman reading a bedtime story." },
  narrator_doc: { id: "narrator_doc", label: "Narrator, documentary or history", gender: "male", age: "adult", role: "narrator", bases: ["bn_in_m", "bn_bd_m"], enBases: ["en_us_m_steffan", "en_us_m"], timbre: { pitchSt: -0.5, formant: 0, rate: 0.97 }, effects: ["close_mic"], register: "warm", design: "A measured Bengali documentary narrator, grave and clear." },
  child_narrator: { id: "child_narrator", label: "Child narrator", gender: "female", age: "child", role: "narrator", bases: ["bn_bd_f", "bn_in_f"], enBases: ["en_us_c_ana", "en_us_f"], timbre: { pitchSt: 2, formant: 0.07, rate: 1.04 }, register: "plain", design: "A bright Bangladeshi child telling a story." },
  commentator: { id: "commentator", label: "Sports commentator", gender: "male", age: "adult", role: "commentator", bases: ["bn_bd_m", "bn_in_m_puck", "bn_in_m"], enBases: ["en_us_m_roger", "en_us_m"], timbre: { pitchSt: 1, formant: 0.02, rate: 1.12 }, effects: ["shout"], register: "announcer", design: "An excited Bangladeshi cricket commentator, fast and rising." },
  announcer: { id: "announcer", label: "Announcer (station, school, mela)", gender: "male", age: "adult", role: "announcer", bases: ["bn_in_m", "bn_bd_m"], enBases: ["en_us_m_eric", "en_us_m"], timbre: { pitchSt: -0.5, formant: 0, rate: 0.95 }, effects: ["pa"], register: "announcer", design: "A Bangladeshi public announcer over a loudspeaker, slow and formal." },
};

export const PRESET_IDS = Object.keys(VOICE_PRESETS);

/** Words a director or writer might use for a preset, in English and Bangla. */
const ALIASES: Record<string, string> = {
  child: "boy", kid: "boy", son: "boy", chele: "boy", ছেলে: "boy", খোকা: "boy",
  daughter: "girl", meye: "girl", মেয়ে: "girl", খুকি: "girl",
  teen: "teen_boy", teenager: "teen_boy",
  man: "young_man", hero: "young_man", husband: "adult_man", brother: "young_man",
  woman: "young_woman", wife: "adult_woman", bou: "young_woman", heroine: "young_woman", sister: "young_woman",
  dad: "father", baba: "father", abba: "father", uncle: "father", chacha: "father", mama: "father", বাবা: "father",
  mom: "mother", ma: "mother", amma: "mother", aunt: "mother", khala: "mother", মা: "mother",
  grandpa: "grandfather", dadu: "grandfather", nana: "grandfather", dada: "grandfather", old_man: "grandfather", দাদু: "grandfather",
  grandma: "grandmother", dadi: "grandmother", nani: "grandmother", thakuma: "grandmother", old_woman: "grandmother", দাদি: "grandmother", নানি: "grandmother",
  villain: "heavy_man", big_man: "heavy_man", boss: "heavy_man", giant: "heavy_man",
  kolkata: "kolkata_man", probashi: "kolkata_man",
  narrator: "narrator_m", narrator_male: "narrator_m", narrator_female: "narrator_f", narrator_calm: "narrator_m",
  horror: "narrator_horror", storybook: "narrator_story", documentary: "narrator_doc", history: "narrator_doc",
  commentary: "commentator", caster: "commentator", announcer_pa: "announcer",
};

/** Reads a preset id leniently: exact ids, aliases, any case, spaces or hyphens. Unknown → undefined. */
export function readPresetId(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const raw = v.trim();
  if (!raw) return undefined;
  const k = raw.toLowerCase().replace(/[\s-]+/g, "_").replace(/^preset:/, "");
  if (VOICE_PRESETS[k]) return k;
  return ALIASES[k] ?? ALIASES[raw];
}

/** The best preset for a person when the director named none. */
export function presetFor(p: { gender?: unknown; age?: unknown; role?: unknown; locale?: unknown }): string {
  const female = p.gender === "female";
  const role = typeof p.role === "string" ? p.role.toLowerCase() : "";
  if (role === "narrator") return female ? "narrator_f" : "narrator_m";
  if (role === "commentator") return "commentator";
  if (role === "announcer") return "announcer";
  if (p.locale === "bn-IN" || p.locale === "kolkata") return female ? "kolkata_woman" : "kolkata_man";
  switch (p.age) {
    case "child": return female ? "girl" : "boy";
    case "teen": return female ? "teen_girl" : "teen_boy";
    case "old": return female ? "grandmother" : "grandfather";
    case "adult": return female ? "adult_woman" : "adult_man";
    default: return female ? "young_woman" : "young_man";
  }
}

/** The preset for an id, or a gender-and-age default; never undefined. */
export function getPreset(id: unknown, fallback?: { gender?: unknown; age?: unknown }): VoicePreset {
  const k = readPresetId(id);
  return VOICE_PRESETS[k ?? presetFor(fallback ?? {})] ?? VOICE_PRESETS.young_woman;
}

/** A preset's description for a reel in this language: "Bangladeshi" is said only of a voice that is. */
export function presetDesign(p: VoicePreset, lang: VoiceLang): string {
  if (lang !== "en") return p.design;
  return p.design.replace(/\b(An?|The)( [a-z, -]*?)?\s*\b(?:Bangladeshi|Bengali)\s+/g, (_, a: string, mid?: string) => `${a}${mid ?? ""} `.replace(/\s+/g, " ")).replace(/ from Kolkata, standard West Bengal Bangla/, ", clear and even").replace("cricket ", "").replace(/\b([Aa]) (?=[aeiou])/g, "$1n ").replace(/\b([Aa])n (?=[^aeiou])/g, "$1 ");
}

/** Bases in preference order for a language (English presets fall back to Bangla bases only if none are listed). */
export function presetBases(p: VoicePreset, lang: VoiceLang): string[] {
  const list = lang === "en" ? p.enBases : p.bases;
  return (list.length ? list : p.bases).filter((b) => BASE_VOICES[b]);
}
