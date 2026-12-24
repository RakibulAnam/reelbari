import type { Socket } from "../hands/grips";

/**
 * ROLES and PROFESSIONS as data (MASTER §6 item 23, A16h; 11 §4 and §8.7; 03 §5.2; v3 rows of MASTER §2.2).
 * A role is what a person DOES in the story: what they wear (costume slots, each with seeded options so two
 * tea-sellers never look the same), what they hold and where, how they stand, their idle loop and their signature
 * action. The director asks for a role by its English or Bangla name; `castRole` (roles.ts) makes one concrete,
 * seeded instance of it.
 *
 * Respect (MASTER §3.3): spiritual and religious roles are never comic and their rituals are shown wide (rules 2,
 * 4–8, 47: Baul and Sufi fakir are artists and seekers, never beggars); uniforms carry no real insignia (rule 12);
 * offices are fictional (rule 12, 26); community roles wait for a reviewed pack (rule 49); minors only in child
 * roles (rule 22). Nothing here copies any channel's, show's or game's character.
 */

/** costume slots (03 §4.1), back to front */
export const COSTUME_SLOTS = ["bottom", "top", "full", "outer", "wrap", "head", "feet", "acc"] as const;
export type CostumeSlot = (typeof COSTUME_SLOTS)[number];
export const RESPECT_FLAGS = ["spiritual", "religious", "never_comic", "wide_ritual", "no_insignia", "fictional_office", "community_pack", "review", "adult_only", "sensitive", "era_locked"] as const;
export type RespectFlag = (typeof RESPECT_FLAGS)[number];
export type Feel = "upright" | "relaxed" | "stiff" | "wiry" | "heavy" | "calm" | "brisk" | "slouch" | "proud";

export type RoleHold = { prop: string; socket?: Socket; axis?: number };
export type Role = {
  id: string;
  name: { en: string; bn: string };
  aliases: string[];
  group: "bangla" | "world";
  priority: "P0" | "P1" | "P2";
  /** a v3 row of MASTER §2.2 */
  v3?: boolean;
  /** the archetype it starts from (03 §5.2) */
  archetype: string;
  /** slot → options; the instance picks one per slot by seed */
  costume: Partial<Record<CostumeSlot, string[]>>;
  /** the same costume in today's character menu (schema.ts vocab), so a plain Character can be dressed now */
  menu: { top: string[]; bottom: string[]; hair?: string[]; extras?: string[]; /** extras always worn (the villain's moustache) */ keep?: string[]; topColor: string[]; bottomColor: string[]; outer?: (string | null)[] };
  /** carried all the time; `alt` sets are seeded alternatives (a farmer with a sickle, or a basket on the head) */
  holds: RoleHold[];
  alt?: RoleHold[][];
  stance: { pose: string; lean?: number; head?: number; feel: Feel };
  /** idle loops (seed picks one) and actions, the first being the signature */
  idle: string[];
  actions: string[];
  /** voice preset hint for casting (lib/voice) */
  voice?: string;
  genders: ("male" | "female")[];
  ages: ("young" | "adult" | "old")[];
  /** -1 thin … 1 heavy, the range the seed picks from */
  weight?: [number, number];
  respect?: RespectFlag[];
  /** played by a minor (rule 22: only child roles) */
  minorOk?: boolean;
  tags: string[];
  years?: { from?: number; to?: number | null };
  says: string;
};

// a few palettes reused across rows
const LUNGI = ["#2f5d8a", "#6b3f6e", "#3c6e47", "#7a3b2e", "#25466e"];
const VEST = ["#efeee8", "#e4ddcb", "#d8d3c2"];
const FADED = ["#9aa58a", "#a08f74", "#8796a8", "#b39c7a", "#7f8a7a"];
const WHITE = ["#f4f2ec", "#ecebe4"];
const KHAKI = ["#8c7f52", "#7d8a6a", "#3c4a6b"]; // a parameter: BD uniform colours changed over time, keep it generic
const SAREE = ["#b3122f", "#2f6b4f", "#6d3c8c", "#c46a1a", "#1f5f8b"];
const DARK = ["#1f1f26", "#2b2d3a"];

type Row = Omit<Role, "aliases" | "genders" | "ages" | "tags" | "group" | "priority"> & Partial<Pick<Role, "aliases" | "genders" | "ages" | "tags" | "group" | "priority">>;
const R = (r: Row): Role => ({ aliases: [], genders: ["male"], ages: ["adult"], tags: [], group: "bangla", priority: "P1", ...r });

export const ROLES: Role[] = [
  // ── the Bangla core the task names ──
  R({ id: "tea_seller", name: { en: "tea-stall mama", bn: "চা-ওয়ালা মামা" }, aliases: ["tea seller", "chawala", "cha wala", "tea stall", "চা-ওয়ালা", "চায়ের দোকানদার", "mama"], priority: "P0", archetype: "shopkeeper",
    costume: { bottom: ["lungi_check", "lungi_plain"], top: ["genji", "fatua", "shirt_half"], wrap: ["gamchha_shoulder", "gamchha_neck"], feet: ["sandal", "barefoot"] },
    menu: { top: ["kurta", "tshirt"], bottom: ["lungi"], extras: ["moustache", "beard"], topColor: VEST, bottomColor: LUNGI },
    holds: [{ prop: "kettle", socket: "hand.r" }], stance: { pose: "stand", lean: 2, feel: "relaxed" }, idle: ["wipe_glass", "breathe"], actions: ["pour_high"],
    voice: "warm_elder_male", ages: ["adult", "old"], weight: [-0.3, 0.8], tags: ["shop", "tea", "street", "village"], says: "pours tea from a height at the tong; knows everyone's news" }),
  R({ id: "rickshaw_puller", name: { en: "rickshaw-puller", bn: "রিকশাওয়ালা" }, aliases: ["rickshawala", "rickshaw wala", "rickshaw driver", "রিকশাচালক"], priority: "P0", archetype: "poor_man",
    costume: { bottom: ["lungi_tied_up"], top: ["genji", "shirt_torn", "tshirt_faded"], wrap: ["gamchha_head", "gamchha_shoulder"], feet: ["barefoot", "sandal"] },
    menu: { top: ["tshirt", "shirt"], bottom: ["lungi"], topColor: FADED, bottomColor: LUNGI },
    holds: [{ prop: "gamchha", socket: "shoulder" }], stance: { pose: "stand", lean: 6, feel: "wiry" }, idle: ["wipe_brow", "shift_weight"], actions: ["pedal"],
    voice: "rough_young_male", ages: ["young", "adult"], weight: [-1, -0.3], tags: ["street", "transport", "city"], years: { from: 1938, to: null }, says: "pedals through the jam, wiry and quick" }),
  R({ id: "teacher", name: { en: "teacher", bn: "শিক্ষক" }, aliases: ["shikkhok", "sir", "স্যার", "master", "মাস্টার", "ম্যাডাম", "madam", "shikkhika", "শিক্ষিকা"], priority: "P0", archetype: "teacher",
    costume: { top: ["shirt_full", "panjabi"], bottom: ["trousers"], full: ["taant_saree"], acc: ["glasses", "watch"], feet: ["sandal", "shoes"] },
    menu: { top: ["shirt", "panjabi", "saree"], bottom: ["pants"], extras: ["glasses", "watch"], topColor: ["#d9d3c0", "#9fb4c8", "#c8b98f", ...SAREE], bottomColor: ["#4a4a52", "#5b5348"] },
    holds: [{ prop: "cane", socket: "hand.r" }], alt: [[{ prop: "chalk", socket: "hand.r" }, { prop: "register", socket: "hand.l" }]], stance: { pose: "stand", feel: "upright" },
    idle: ["tap_cane", "breathe"], actions: ["write_board", "point_direct"], voice: "clear_adult", genders: ["male", "female"], ages: ["adult", "old"], tags: ["school", "study"], says: "writes on the board, cane in hand, glasses on the nose" }),
  R({ id: "fisher", name: { en: "fisherman", bn: "জেলে" }, aliases: ["jele", "fisher", "fisherman", "মাছধরা"], priority: "P0", archetype: "farmer",
    costume: { bottom: ["lungi_tied_up"], top: ["bare", "genji"], wrap: ["gamchha_head"], head: ["cone_hat", "none"], feet: ["barefoot"] },
    menu: { top: ["tshirt"], bottom: ["lungi"], topColor: VEST, bottomColor: LUNGI },
    holds: [{ prop: "net", socket: "shoulder" }], stance: { pose: "stand", lean: 4, feel: "wiry" }, idle: ["mend_net", "look_around"], actions: ["cast_net", "row"],
    voice: "rough_adult_male", ages: ["adult", "old"], weight: [-0.8, 0], tags: ["river", "village", "water"], says: "throws the net in a wide circle over the river" }),
  R({ id: "farmer", name: { en: "farmer", bn: "কৃষক" }, aliases: ["krishok", "chashi", "চাষি", "peasant"], priority: "P0", archetype: "farmer",
    costume: { bottom: ["lungi_tied_up"], top: ["genji", "bare"], wrap: ["gamchha_head", "gamchha_waist"], head: ["mathal", "none"], feet: ["barefoot"] },
    menu: { top: ["tshirt", "kurta"], bottom: ["lungi"], topColor: VEST, bottomColor: LUNGI },
    holds: [{ prop: "sickle", socket: "hand.r" }], alt: [[{ prop: "basket", socket: "head-carry" }]], stance: { pose: "stand", lean: 3, feel: "wiry" },
    idle: ["wipe_brow", "breathe"], actions: ["plough", "harvest", "carry_head_walk"], voice: "rough_adult_male", ages: ["adult", "old"], weight: [-0.8, 0.1], tags: ["village", "field"], says: "ploughs the field, wipes his brow with the gamchha" }),
  R({ id: "vendor", name: { en: "hawker", bn: "ফেরিওয়ালা" }, aliases: ["pheriwala", "feriwala", "hawker", "vendor", "street vendor", "হকার"], priority: "P0", archetype: "vendor",
    costume: { bottom: ["lungi_check", "trousers"], top: ["shirt_half", "genji"], wrap: ["gamchha_shoulder"], feet: ["sandal"] },
    menu: { top: ["shirt", "tshirt"], bottom: ["lungi", "pants"], topColor: FADED, bottomColor: LUNGI },
    holds: [{ prop: "basket", socket: "head-carry" }], alt: [[{ prop: "tray", socket: "hand.r" }], [{ prop: "hand_bell", socket: "hand.r" }, { prop: "basket", socket: "head-carry" }]], stance: { pose: "stand", feel: "brisk" },
    idle: ["steady_load", "look_around"], actions: ["call_out", "carry_head_walk"], voice: "hawker_call", genders: ["male", "female"], ages: ["young", "adult", "old"], tags: ["street", "market", "food"], says: "calls out the wares in a sing-song voice, basket on the head" }),
  R({ id: "constable", name: { en: "police constable", bn: "পুলিশ কনস্টেবল" }, aliases: ["police", "policeman", "cop", "পুলিশ", "সিপাহি"], priority: "P0", archetype: "police",
    costume: { top: ["uniform_shirt"], bottom: ["uniform_trousers"], head: ["beret", "peaked_cap"], acc: ["belt", "whistle_lanyard"], feet: ["boots"] },
    menu: { top: ["uniform"], bottom: ["pants"], hair: ["cap"], extras: ["moustache"], topColor: KHAKI, bottomColor: KHAKI },
    holds: [{ prop: "lathi", socket: "hand.r" }], alt: [[{ prop: "baton", socket: "hand.r" }]], stance: { pose: "stand", lean: -2, feel: "stiff" },
    idle: ["rock_heels", "hands_behind"], actions: ["whistle_blow", "point_direct", "yawn"], voice: "gruff_adult", genders: ["male", "female"], weight: [-0.2, 0.9],
    respect: ["no_insignia", "adult_only"], tags: ["law", "street", "uniform"], says: "blows the whistle, palm out; a generic uniform with no real insignia" }),
  R({ id: "doctor", name: { en: "doctor", bn: "ডাক্তার" }, aliases: ["daktar", "physician", "চিকিৎসক"], priority: "P0", archetype: "doctor",
    costume: { top: ["shirt_full", "kameez"], bottom: ["trousers", "salwar"], outer: ["white_coat"], acc: ["stethoscope", "glasses"], feet: ["shoes"] },
    menu: { top: ["shirt", "kameez"], bottom: ["pants", "salwar"], extras: ["glasses"], outer: ["#f6f6f2"], topColor: ["#9fb4c8", "#c9d6c4", "#e3c9d6"], bottomColor: ["#3b3f52", "#4b4b55"] },
    holds: [{ prop: "stethoscope", socket: "shoulder" }], stance: { pose: "stand", feel: "calm" }, idle: ["touch_stethoscope", "breathe"], actions: ["stethoscope_listen", "check_pulse"],
    voice: "calm_adult", genders: ["male", "female"], ages: ["young", "adult", "old"], respect: ["adult_only"], tags: ["hospital", "health"], says: "white coat, stethoscope round the neck, listens calmly" }),
  R({ id: "baul", name: { en: "Baul singer", bn: "বাউল" }, aliases: ["baul", "baul shilpi", "বাউল শিল্পী", "minstrel"], v3: true, archetype: "artist",
    costume: { full: ["alkhalla_ochre", "alkhalla_white"], wrap: ["uttariya"], head: ["long_hair_knot", "long_hair_open"], acc: ["rudraksha_beads"], feet: ["barefoot"] },
    menu: { top: ["kurta"], bottom: ["salwar"], hair: ["long"], extras: ["beard"], topColor: ["#d98a2b", "#c8742a", "#f2efe6"], bottomColor: ["#f2efe6", "#d98a2b"] },
    holds: [{ prop: "ektara", socket: "hand.l" }], stance: { pose: "stand", head: -4, feel: "calm" }, idle: ["sway"], actions: ["ektara_sing"],
    voice: "baul_singer", genders: ["male", "female"], ages: ["adult", "old"], weight: [-0.8, 0], respect: ["spiritual", "never_comic"], tags: ["music", "village", "folk", "spiritual"],
    says: "a seeker and artist: ochre or white robe, ektara, sings and sways (rule 47: never a beggar, never the joke)" }),
  R({ id: "sufi_fakir", name: { en: "Sufi fakir", bn: "সুফি ফকির" }, aliases: ["fakir", "faqir", "ফকির", "darvesh", "dervish", "দরবেশ"], v3: true, archetype: "elder",
    costume: { full: ["patched_robe"], wrap: ["shawl"], head: ["cap_round", "turban_simple"], acc: ["tasbih"], feet: ["barefoot", "sandal"] },
    menu: { top: ["panjabi"], bottom: ["salwar"], hair: ["turban", "cap"], extras: ["beard"], topColor: ["#6b5a3e", "#3f5a4a", "#7a5f3a"], bottomColor: ["#e6e0d2"] },
    holds: [{ prop: "staff", socket: "hand.r" }, { prop: "tasbih", socket: "hand.l" }], stance: { pose: "stand", lean: 2, feel: "calm" }, idle: ["count_beads"], actions: ["staff_walk"],
    voice: "deep_elder", ages: ["old", "adult"], weight: [-0.9, -0.2], respect: ["spiritual", "never_comic"], tags: ["spiritual", "village", "mazar"],
    says: "a patched robe, tasbih and staff; walks slowly, at peace (rule 47: a seeker, never a beggar or a con)" }),

  // ── v3 roles (MASTER §2.2) ──
  R({ id: "cpp_volunteer", name: { en: "cyclone volunteer", bn: "ঘূর্ণিঝড় স্বেচ্ছাসেবক" }, aliases: ["cpp", "volunteer", "স্বেচ্ছাসেবক"], v3: true, archetype: "hero",
    costume: { top: ["shirt_half"], bottom: ["trousers", "lungi_tied_up"], outer: ["vest_generic"], acc: ["armband"], feet: ["gumboots", "sandal"] },
    menu: { top: ["shirt"], bottom: ["pants", "lungi"], outer: ["#e86a1f"], topColor: FADED, bottomColor: ["#3b3f52", ...LUNGI] },
    holds: [{ prop: "mic", socket: "hand.r" }], stance: { pose: "stand", feel: "brisk" }, idle: ["look_around"], actions: ["megaphone_call", "point_direct"],
    voice: "megaphone", genders: ["male", "female"], ages: ["young", "adult"], respect: ["no_insignia", "adult_only"], tags: ["disaster", "coast", "village"], says: "a generic bright vest with no real logo, calls people to the shelter" }),
  R({ id: "fire_warden", name: { en: "fire warden", bn: "ফায়ার ওয়ার্ডেন" }, aliases: ["warden", "fire marshal"], v3: true, archetype: "boss_lite",
    costume: { top: ["shirt_full"], bottom: ["trousers"], acc: ["armband", "whistle_lanyard"], feet: ["shoes"] },
    menu: { top: ["shirt"], bottom: ["pants"], topColor: ["#d9d3c0", "#9fb4c8"], bottomColor: DARK },
    holds: [{ prop: "whistle", socket: "hand.r" }], stance: { pose: "stand", feel: "brisk" }, idle: ["look_around"], actions: ["whistle_blow", "point_direct"],
    voice: "clear_adult", genders: ["male", "female"], respect: ["no_insignia", "adult_only"], tags: ["factory", "office", "safety"], says: "armband and whistle, points the way out" }),
  R({ id: "garden_babu", name: { en: "tea-garden babu", bn: "বাগানের বাবু" }, aliases: ["babu", "garden supervisor"], v3: true, archetype: "boss_lite",
    costume: { top: ["shirt_full"], bottom: ["trousers"], head: ["sola_hat", "none"], acc: ["watch"], feet: ["shoes"] },
    menu: { top: ["shirt"], bottom: ["pants"], extras: ["moustache", "watch"], topColor: ["#efeee8", "#d9d3c0"], bottomColor: ["#8c7f52", "#5b5348"] },
    holds: [{ prop: "umbrella", socket: "hand.r" }, { prop: "register", socket: "hand.l" }], stance: { pose: "stand", lean: -3, feel: "proud" }, idle: ["breathe"], actions: ["umbrella_walk"],
    voice: "clear_adult", ages: ["adult", "old"], respect: ["community_pack", "review"], tags: ["tea_garden"], says: "the garden supervisor under an umbrella; tea-garden reels need a reviewed community pack (rule 49)" }),
  R({ id: "jatra_king", name: { en: "jatra king", bn: "যাত্রার রাজা" }, aliases: ["raja", "রাজা", "king"], v3: true, archetype: "hero",
    costume: { full: ["royal_robe"], head: ["crown_tin"], acc: ["necklace_big", "sword_prop"], feet: ["nagra"] },
    menu: { top: ["panjabi"], bottom: ["salwar"], extras: ["moustache"], topColor: ["#8c1d3a", "#5a2a8c", "#b3122f"], bottomColor: ["#f2c94c", "#efeee8"] },
    holds: [], stance: { pose: "stand", lean: -6, head: -6, feel: "proud" }, idle: ["breathe"], actions: ["declaim"],
    voice: "stage_declaim", ages: ["adult", "old"], weight: [0, 1], tags: ["jatra", "stage", "folk"], says: "a tin crown and velvet robe, declaims with arms wide" }),
  R({ id: "jatra_villain", name: { en: "jatra villain", bn: "যাত্রার ভিলেন" }, aliases: ["villain", "khol nayok", "খলনায়ক"], v3: true, archetype: "villain",
    costume: { full: ["dark_robe"], head: ["wig_detachable"], acc: ["moustache_big"], feet: ["nagra"] },
    menu: { top: ["panjabi"], bottom: ["salwar"], extras: ["moustache"], keep: ["moustache"], topColor: ["#1f1f26", "#4a1d2a"], bottomColor: ["#2b2d3a"] },
    holds: [], stance: { pose: "armsCrossed", lean: -4, feel: "proud" }, idle: ["stroke_moustache"], actions: ["declaim"],
    voice: "villain_low", ages: ["adult"], tags: ["jatra", "stage", "folk"], says: "a big moustache and a wig that can fall off; a villain by his deeds, never by religion or skin (rule 8, 9)" }),
  R({ id: "bibek", name: { en: "bibek (conscience)", bn: "বিবেক" }, aliases: ["conscience"], v3: true, archetype: "elder",
    costume: { full: ["white_robe"], wrap: ["uttariya"], feet: ["barefoot"] },
    menu: { top: ["kurta"], bottom: ["salwar"], hair: ["long", "grey"], extras: ["beard"], topColor: WHITE, bottomColor: WHITE },
    holds: [], stance: { pose: "stand", feel: "calm" }, idle: ["sway"], actions: ["heart_sing"], voice: "baul_singer", ages: ["adult", "old"], respect: ["never_comic"], tags: ["jatra", "stage", "folk", "winter"],
    says: "the jatra's conscience in white, a hand on the heart, sings the moral" }),

  // ── the Bangla role table (11 §8.7) ──
  R({ id: "judge", name: { en: "judge", bn: "বিচারক" }, aliases: ["bicharok", "justice"], archetype: "strict_father", costume: { full: ["black_gown"], acc: ["white_bands", "glasses"] },
    menu: { top: ["suit"], bottom: ["pants"], extras: ["glasses"], topColor: DARK, bottomColor: DARK }, holds: [{ prop: "gavel", socket: "hand.r" }], stance: { pose: "stand", feel: "stiff" },
    idle: ["breathe"], actions: ["gavel_bang"], voice: "deep_elder", genders: ["male", "female"], ages: ["adult", "old"], respect: ["fictional_office", "adult_only"], tags: ["court", "law"], says: "black gown and bands; order, order!" }),
  R({ id: "lawyer", name: { en: "lawyer", bn: "উকিল" }, aliases: ["ukil", "advocate", "আইনজীবী"], archetype: "urban", costume: { top: ["shirt_full"], outer: ["black_coat"], acc: ["white_bands"] },
    menu: { top: ["shirt"], bottom: ["pants"], outer: ["#1f1f26"], topColor: WHITE, bottomColor: DARK }, holds: [{ prop: "file", socket: "hand.l" }], stance: { pose: "stand", feel: "upright" },
    idle: ["breathe"], actions: ["point_direct", "declaim"], voice: "clear_adult", genders: ["male", "female"], respect: ["adult_only"], tags: ["court", "law"], says: "black coat and bands, a file under the arm, rises to object" }),
  R({ id: "piyon", name: { en: "office peon", bn: "পিয়ন" }, aliases: ["peon", "office boy", "অফিস সহকারী"], priority: "P0", archetype: "lazy_employee", costume: { top: ["shirt_faded"], bottom: ["trousers"], feet: ["sandal"] },
    menu: { top: ["shirt"], bottom: ["pants"], topColor: FADED, bottomColor: ["#5b5348", "#4a4a52"] }, holds: [{ prop: "tray", socket: "hand.r" }], alt: [[{ prop: "file", socket: "hand.r" }]], stance: { pose: "stand", lean: 6, feel: "slouch" },
    idle: ["shift_weight"], actions: ["whisper"], voice: "sly_adult", respect: ["adult_only"], tags: ["office"], says: "tea tray and files, whispers about 'cha-pani'" }),
  R({ id: "invigilator", name: { en: "invigilator", bn: "পরিদর্শক" }, aliases: ["exam guard", "গার্ড"], priority: "P0", archetype: "teacher", costume: { top: ["panjabi", "shirt_full"], full: ["taant_saree"], acc: ["glasses"] },
    menu: { top: ["panjabi", "saree"], bottom: ["pants"], extras: ["glasses"], topColor: ["#d9d3c0", ...SAREE], bottomColor: ["#4a4a52"] }, holds: [{ prop: "register", socket: "hand.l" }], alt: [[{ prop: "hand_bell", socket: "hand.r" }]], stance: { pose: "stand", feel: "stiff" },
    idle: ["hands_behind"], actions: ["stern_walk"], voice: "clear_adult", genders: ["male", "female"], ages: ["adult", "old"], tags: ["school", "exam"], says: "paces between the rows, eyes everywhere" }),
  R({ id: "oc", name: { en: "officer in charge", bn: "ওসি" }, aliases: ["oc", "daroga", "দারোগা", "police officer"], archetype: "police", costume: { top: ["uniform_shirt"], bottom: ["uniform_trousers"], head: ["peaked_cap"], acc: ["belt"] },
    menu: { top: ["uniform"], bottom: ["pants"], hair: ["cap"], extras: ["moustache"], topColor: KHAKI, bottomColor: KHAKI }, holds: [{ prop: "baton", socket: "hand.r" }, { prop: "register", socket: "hand.l" }], stance: { pose: "handsHips", feel: "heavy" },
    idle: ["breathe"], actions: ["point_direct", "clipboard_shout"], voice: "gruff_adult", weight: [0.3, 1], respect: ["no_insignia", "fictional_office", "adult_only"], tags: ["law", "thana"], says: "cap, belly, baton and register; no real insignia" }),
  R({ id: "porter", name: { en: "porter", bn: "কুলি" }, aliases: ["kuli", "coolie"], archetype: "poor_man", costume: { top: ["shirt_red"], bottom: ["lungi_tied_up"], wrap: ["gamchha_head"], acc: ["brass_badge_blank"] },
    menu: { top: ["shirt"], bottom: ["lungi"], topColor: ["#b3122f", "#a8322a"], bottomColor: LUNGI }, holds: [{ prop: "trunk", socket: "head-carry" }], stance: { pose: "stand", lean: 4, feel: "wiry" },
    idle: ["steady_load"], actions: ["carry_trunk"], voice: "rough_adult_male", weight: [-0.6, 0.4], tags: ["station", "launch_ghat"], says: "red shirt, a blank brass badge, a trunk on the head" }),
  R({ id: "dhaki", name: { en: "dhaki drummer", bn: "ঢাকি" }, aliases: ["dhak player", "drummer"], archetype: "vendor", costume: { bottom: ["dhoti"], top: ["genji"], acc: ["feather_dhak"] },
    menu: { top: ["kurta"], bottom: ["salwar"], topColor: VEST, bottomColor: WHITE }, holds: [{ prop: "dhak", socket: "shoulder" }, { prop: "drum_stick", socket: "hand.r" }], stance: { pose: "stand", feel: "brisk" },
    idle: ["shift_weight"], actions: ["drum_dance"], voice: "rough_adult_male", respect: ["review"], tags: ["puja", "festival", "music"], says: "the dhak with its white feathers, beaten as he dances (Puja reels follow the sacred rules)" }),
  R({ id: "nurse", name: { en: "nurse", bn: "নার্স" }, aliases: ["sister", "সিস্টার"], priority: "P0", archetype: "doctor", costume: { full: ["white_saree_uniform", "scrubs"], acc: ["stethoscope", "watch"] },
    menu: { top: ["saree", "uniform"], bottom: ["pants"], topColor: ["#f6f6f2", "#8fc3d6", "#9fc8a8"], bottomColor: ["#f6f6f2", "#8fc3d6"] }, holds: [{ prop: "clipboard", socket: "hand.l" }], stance: { pose: "stand", feel: "calm" },
    idle: ["read_chart"], actions: ["check_pulse"], voice: "calm_adult", genders: ["female", "male"], ages: ["young", "adult"], respect: ["adult_only"], tags: ["hospital", "health"], says: "white sari-uniform or scrubs, checks the pulse against her watch" }),
  R({ id: "boatman", name: { en: "boatman", bn: "মাঝি" }, aliases: ["majhi", "mallah"], priority: "P0", archetype: "farmer", costume: { bottom: ["lungi_tied_up"], top: ["genji"], wrap: ["gamchha_head"] },
    menu: { top: ["tshirt"], bottom: ["lungi"], topColor: VEST, bottomColor: LUNGI }, holds: [{ prop: "oar", socket: "both" }], alt: [[{ prop: "pole", socket: "both" }]], stance: { pose: "stand", feel: "wiry" },
    idle: ["breathe"], actions: ["row"], voice: "baul_singer", ages: ["adult", "old"], weight: [-0.8, 0], tags: ["river", "boat", "village"], says: "rows and sings bhatiyali, gamchha round the head" }),
  R({ id: "muezzin", name: { en: "muezzin", bn: "মুয়াজ্জিন" }, aliases: ["moazzin"], archetype: "imam", costume: { full: ["long_panjabi"], head: ["tupi"], acc: ["beard"] },
    menu: { top: ["panjabi"], bottom: ["salwar"], hair: ["cap"], extras: ["beard"], topColor: WHITE, bottomColor: WHITE }, holds: [], stance: { pose: "stand", feel: "calm" },
    idle: ["breathe"], actions: ["hand_to_ear"], voice: "calm_adult", ages: ["adult", "old"], respect: ["religious", "never_comic", "wide_ritual", "adult_only"], tags: ["mosque", "religious"],
    says: "shown wide and far, a hand by the ear; the azan itself is low and never cut for a joke (rule 5)" }),
  R({ id: "purohit", name: { en: "purohit", bn: "পুরোহিত" }, aliases: ["priest", "thakurmoshai", "ঠাকুরমশাই"], archetype: "elder", costume: { bottom: ["dhoti"], wrap: ["uttariya"], acc: ["paita"] },
    menu: { top: ["kurta"], bottom: ["salwar"], hair: ["bald"], topColor: WHITE, bottomColor: WHITE }, holds: [], stance: { pose: "stand", feel: "calm" },
    idle: ["breathe"], actions: ["aarti", "namaste_greet"], voice: "deep_elder", ages: ["adult", "old"], respect: ["religious", "never_comic", "wide_ritual", "adult_only"], tags: ["puja", "religious"], says: "dhoti, uttariya and sacred thread; the aarti is shown wide (rule 2)" }),
  R({ id: "chairman", name: { en: "union chairman", bn: "চেয়ারম্যান" }, aliases: ["matbor", "মাতবর", "member", "মেম্বার", "neta", "নেতা"], priority: "P0", archetype: "politician",
    costume: { top: ["panjabi"], outer: ["waistcoat_generic"], wrap: ["shawl"], feet: ["nagra"] },
    menu: { top: ["panjabi"], bottom: ["salwar"], extras: ["moustache"], outer: ["#3a3a44", "#5a4632"], topColor: WHITE, bottomColor: WHITE }, holds: [], stance: { pose: "handsHips", lean: -6, feel: "proud" },
    idle: ["breathe"], actions: ["chest_out_walk", "declaim"], voice: "gruff_adult", ages: ["adult", "old"], weight: [0.3, 1], respect: ["fictional_office", "adult_only"], tags: ["village", "politics"],
    says: "a fictional local big man in panjabi and waistcoat; no real party, person or symbol (rules 12, 26)" }),
  R({ id: "kazi", name: { en: "kazi", bn: "কাজী" }, aliases: ["qazi", "marriage registrar"], archetype: "imam", costume: { full: ["long_panjabi"], head: ["tupi"], acc: ["beard", "glasses"] },
    menu: { top: ["panjabi"], bottom: ["salwar"], hair: ["cap"], extras: ["beard", "glasses"], topColor: WHITE, bottomColor: WHITE }, holds: [{ prop: "pen", socket: "hand.r" }, { prop: "register", socket: "hand.l" }], stance: { pose: "sit", feel: "calm" },
    idle: ["breathe"], actions: ["write_recite"], voice: "calm_adult", ages: ["adult", "old"], respect: ["religious", "never_comic", "adult_only"], tags: ["wedding"], says: "writes the marriage in his register, reciting" }),
  R({ id: "ghotok", name: { en: "matchmaker", bn: "ঘটক" }, aliases: ["ghotok", "ghatak"], archetype: "sidekick", costume: { top: ["panjabi"], acc: ["umbrella", "bag_side"] },
    menu: { top: ["panjabi"], bottom: ["pants"], extras: ["glasses", "moustache"], topColor: ["#e8d9a8", "#c8d6e8"], bottomColor: ["#4a4a52"] }, holds: [{ prop: "umbrella", socket: "hand.r" }, { prop: "book", socket: "hand.l" }], stance: { pose: "leanIn", feel: "brisk" },
    idle: ["look_around"], actions: ["whisper"], voice: "sly_adult", genders: ["male", "female"], ages: ["adult", "old"], tags: ["wedding", "family"], says: "an umbrella, a photo album and a sly whisper" }),
  R({ id: "darwan", name: { en: "security guard", bn: "দারোয়ান" }, aliases: ["guard", "hawaldar", "security", "গার্ড"], archetype: "police", costume: { top: ["uniform_shirt"], head: ["peaked_cap"] },
    menu: { top: ["uniform"], bottom: ["pants"], hair: ["cap"], extras: ["moustache"], topColor: ["#3c4a6b", "#8c7f52"], bottomColor: ["#2b2d3a"] }, holds: [{ prop: "lathi", socket: "hand.r" }], stance: { pose: "stand", feel: "stiff" },
    idle: ["rock_heels"], actions: ["salute", "whistle_blow"], voice: "gruff_adult", ages: ["adult", "old"], respect: ["no_insignia", "adult_only"], tags: ["building", "gate"], says: "salutes and blocks the gate, stick in hand" }),
  R({ id: "cng_driver", name: { en: "CNG driver", bn: "সিএনজি চালক" }, aliases: ["cng", "auto driver", "autorickshaw driver"], priority: "P0", archetype: "poor_man", costume: { top: ["shirt_half"], bottom: ["trousers", "lungi_check"], wrap: ["gamchha_shoulder"] },
    menu: { top: ["shirt"], bottom: ["pants", "lungi"], topColor: FADED, bottomColor: LUNGI }, holds: [], stance: { pose: "sit", feel: "relaxed" },
    idle: ["breathe"], actions: ["point_direct"], voice: "rough_adult_male", tags: ["street", "transport", "city"], years: { from: 2002, to: null }, says: "argues the fare, points the way" }),
  R({ id: "bus_helper", name: { en: "bus helper", bn: "বাসের হেল্পার" }, aliases: ["helper", "conductor", "কন্ডাক্টর"], priority: "P0", archetype: "poor_man", costume: { top: ["shirt_half"], wrap: ["towel_shoulder"] },
    menu: { top: ["shirt"], bottom: ["pants"], topColor: FADED, bottomColor: ["#3b3f52"] }, holds: [{ prop: "ticket_notes", socket: "hand.r" }], stance: { pose: "stand", feel: "wiry" },
    idle: ["look_around"], actions: ["hang_shout"], voice: "rough_young_male", ages: ["young", "adult"], respect: ["adult_only"], tags: ["street", "transport", "bus"], says: "hangs off the door shouting the route, notes folded in his fingers" }),
  R({ id: "sweeper", name: { en: "sweeper", bn: "ঝাড়ুদার" }, aliases: ["cleaner", "bua", "maid", "বুয়া"], priority: "P2", archetype: "poor_man", costume: { top: ["shirt_faded"], full: ["cotton_saree_tucked"] },
    menu: { top: ["shirt", "saree"], bottom: ["pants"], topColor: FADED, bottomColor: ["#5b5348"] }, holds: [{ prop: "broom", socket: "hand.r" }], stance: { pose: "stand", feel: "relaxed" },
    idle: ["breathe"], actions: ["sweep"], voice: "warm_adult", genders: ["male", "female"], ages: ["adult", "old"], respect: ["adult_only"], tags: ["street", "home"], says: "sweeps with short strokes; an everyday worker drawn with dignity (rule 9)" }),
  R({ id: "garments_supervisor", name: { en: "garments supervisor", bn: "গার্মেন্টস সুপারভাইজার" }, aliases: ["supervisor"], archetype: "boss_lite", costume: { top: ["shirt_full"], acc: ["id_lanyard"] },
    menu: { top: ["shirt"], bottom: ["pants"], topColor: ["#9fb4c8", "#d9d3c0"], bottomColor: DARK }, holds: [{ prop: "clipboard", socket: "hand.l" }], stance: { pose: "stand", feel: "brisk" },
    idle: ["look_around"], actions: ["clipboard_shout"], voice: "gruff_adult", genders: ["male", "female"], respect: ["adult_only"], tags: ["factory"], says: "ID card on a lanyard, barks orders off a clipboard" }),
  R({ id: "band_party", name: { en: "wedding band player", bn: "ব্যান্ড পার্টি" }, aliases: ["band", "bend party", "trumpeter"], archetype: "musician", costume: { top: ["band_jacket_braid"], head: ["band_cap"] },
    menu: { top: ["suit"], bottom: ["pants"], hair: ["cap"], topColor: ["#b3122f", "#8c1d3a"], bottomColor: ["#f2efe6"] }, holds: [{ prop: "trumpet", socket: "hand.r" }], stance: { pose: "stand", feel: "brisk" },
    idle: ["shift_weight"], actions: ["band_play"], voice: "rough_adult_male", tags: ["wedding", "music", "street"], says: "a red braided jacket and cap, marches and blows" }),
  R({ id: "bawarchi", name: { en: "wedding cook", bn: "বাবুর্চি" }, aliases: ["bawarchi", "baburchi", "cook"], archetype: "shopkeeper", costume: { top: ["genji"], bottom: ["lungi_tied_up"], wrap: ["gamchha_head"] },
    menu: { top: ["kurta"], bottom: ["lungi"], extras: ["moustache"], topColor: VEST, bottomColor: LUNGI }, holds: [{ prop: "pole", socket: "both" }], stance: { pose: "stand", lean: 6, feel: "heavy" },
    idle: ["fan_self"], actions: ["stir_deg"], voice: "gruff_adult", weight: [0.2, 1], tags: ["wedding", "food", "kitchen"], says: "stirs the giant deg with a paddle, sweating" }),
  R({ id: "imam", name: { en: "imam", bn: "ইমাম" }, aliases: ["hujur", "হুজুর", "moulvi"], archetype: "imam", costume: { full: ["long_panjabi"], head: ["tupi"], wrap: ["rumal"], acc: ["beard"] },
    menu: { top: ["panjabi"], bottom: ["salwar"], hair: ["cap"], extras: ["beard"], topColor: WHITE, bottomColor: WHITE }, holds: [{ prop: "tasbih", socket: "hand.l" }], stance: { pose: "stand", feel: "calm" },
    idle: ["count_beads"], actions: ["salam_greet"], voice: "calm_adult", ages: ["adult", "old"], respect: ["religious", "never_comic", "adult_only"], tags: ["village", "religious"], says: "calm and kind in white panjabi and tupi; never a villain marker (rule 8)" }),
  R({ id: "student", name: { en: "school student", bn: "ছাত্র/ছাত্রী" }, aliases: ["chhatro", "chhatri", "ছাত্র", "ছাত্রী", "pupil", "schoolboy", "schoolgirl"], priority: "P0", archetype: "good_student",
    costume: { top: ["school_shirt", "school_kameez"], bottom: ["school_trousers", "school_skirt", "salwar"], acc: ["cross_belt", "tie"], feet: ["shoes"] },
    menu: { top: ["uniform", "kameez"], bottom: ["pants", "salwar", "skirt"], extras: ["bag"], topColor: ["#f4f2ec", "#bcd6ec"], bottomColor: ["#25466e", "#1f2f4a", "#7a3b2e"] },
    holds: [{ prop: "school_bag", socket: "shoulder" }], stance: { pose: "stand", feel: "upright" }, idle: ["shift_weight"], actions: ["raise_hand"], voice: "child", genders: ["male", "female"], ages: ["young"], minorOk: true,
    tags: ["school", "study", "child"], says: "school uniform and bag; raises a hand to answer (a minor: rule 22 applies)" }),
  R({ id: "soldier", name: { en: "soldier", bn: "সৈনিক" }, aliases: ["army", "sena", "সেনা", "jawan"], archetype: "police", costume: { top: ["camo_generic"], bottom: ["camo_generic"], head: ["beret_plain", "helmet"], feet: ["boots"] },
    menu: { top: ["uniform"], bottom: ["pants"], hair: ["cap"], topColor: ["#5a6b45", "#4f5a3a"], bottomColor: ["#5a6b45"] }, holds: [], stance: { pose: "stand", lean: -2, feel: "stiff" },
    idle: ["hands_behind"], actions: ["salute", "march"], voice: "gruff_adult", genders: ["male", "female"], respect: ["no_insignia", "adult_only"], tags: ["army", "uniform"], says: "generic camouflage, no real insignia, flag or unit; salutes and marches" }),
  R({ id: "freedom_fighter", name: { en: "freedom fighter (1971)", bn: "মুক্তিযোদ্ধা" }, aliases: ["muktijoddha"], archetype: "hero", costume: { bottom: ["lungi", "trousers"], top: ["genji", "shirt_half"], wrap: ["gamchha_head"] },
    menu: { top: ["tshirt", "shirt"], bottom: ["lungi", "pants"], topColor: VEST, bottomColor: LUNGI }, holds: [], stance: { pose: "stand", lean: 4, feel: "brisk" },
    idle: ["look_around"], actions: ["march", "salute"], voice: "clear_adult", ages: ["young", "adult"], respect: ["era_locked", "review", "adult_only", "never_comic"], tags: ["1971", "history"], years: { from: 1971, to: 1971 },
    says: "lungi and gamchha, heroic and never comic; 1971 reels are review-gated, silhouettes, no gore (rule 11)" }),

  // ── world professions (11 §4) ──
  R({ id: "chef", name: { en: "chef", bn: "শেফ" }, group: "world", archetype: "shopkeeper", costume: { head: ["toque"], top: ["chef_jacket"], outer: ["apron"], wrap: ["neckerchief"] },
    menu: { top: ["shirt"], bottom: ["pants"], outer: ["#f6f6f2"], topColor: WHITE, bottomColor: DARK }, holds: [{ prop: "ladle", socket: "hand.r" }], stance: { pose: "stand", feel: "proud" },
    idle: ["breathe"], actions: ["stir_deg", "reveal"], voice: "clear_adult", genders: ["male", "female"], tags: ["kitchen", "food"], says: "toque and white jacket, ladle in hand" }),
  R({ id: "referee", name: { en: "referee", bn: "রেফারি" }, group: "world", archetype: "boss_lite", costume: { top: ["jersey_black"], bottom: ["shorts"], acc: ["whistle_lanyard"] },
    menu: { top: ["tshirt"], bottom: ["shorts"], topColor: ["#1f1f26", "#d6f03a"], bottomColor: DARK }, holds: [{ prop: "whistle", socket: "hand.r" }], alt: [[{ prop: "card", socket: "hand.r" }]], stance: { pose: "stand", feel: "brisk" },
    idle: ["look_around"], actions: ["card_raise", "whistle_blow"], voice: "clear_adult", genders: ["male", "female"], tags: ["sport", "football"], says: "raises the card, blows the whistle" }),
  R({ id: "umpire", name: { en: "cricket umpire", bn: "আম্পায়ার" }, group: "world", priority: "P0", archetype: "elder", costume: { head: ["wide_hat"], outer: ["white_coat"] },
    menu: { top: ["shirt"], bottom: ["pants"], outer: ["#f6f6f2"], topColor: WHITE, bottomColor: DARK }, holds: [], stance: { pose: "stand", feel: "stiff" },
    idle: ["hands_behind"], actions: ["signal_out"], voice: "calm_adult", ages: ["adult", "old"], tags: ["sport", "cricket"], says: "white coat and wide hat; the finger goes up: out!" }),
  R({ id: "scientist", name: { en: "scientist", bn: "বিজ্ঞানী" }, group: "world", archetype: "scientist", costume: { outer: ["lab_coat"], acc: ["goggles", "gloves"] },
    menu: { top: ["shirt"], bottom: ["pants"], extras: ["glasses"], outer: ["#f6f6f2"], topColor: ["#9fb4c8"], bottomColor: DARK }, holds: [{ prop: "flask", socket: "hand.r" }], stance: { pose: "stand", feel: "brisk" },
    idle: ["breathe"], actions: ["eureka"], voice: "clear_adult", genders: ["male", "female"], tags: ["science", "lab"], says: "lab coat and goggles, holds the flask up: eureka" }),
  R({ id: "firefighter", name: { en: "firefighter", bn: "দমকলকর্মী" }, aliases: ["fireman", "fire service"], group: "world", archetype: "hero", costume: { head: ["helmet"], outer: ["turnout_coat"], acc: ["gloves"], feet: ["boots"] },
    menu: { top: ["uniform"], bottom: ["pants"], hair: ["cap"], topColor: ["#3a3a44", "#d9a400"], bottomColor: ["#3a3a44"] }, holds: [{ prop: "pole", socket: "both" }], stance: { pose: "stand", feel: "brisk" },
    idle: ["look_around"], actions: ["spray_hose"], voice: "gruff_adult", genders: ["male", "female"], respect: ["no_insignia", "adult_only"], tags: ["fire", "rescue"], says: "helmet and reflective coat, braces and sprays" }),
  R({ id: "journalist", name: { en: "journalist", bn: "সাংবাদিক" }, aliases: ["reporter", "press"], group: "world", archetype: "journalist", costume: { outer: ["press_vest_fictional"], acc: ["id_lanyard"] },
    menu: { top: ["shirt"], bottom: ["jeans"], outer: ["#2f5d8a"], topColor: ["#efeee8"], bottomColor: ["#2b4a6b"] }, holds: [{ prop: "mic", socket: "hand.r" }], stance: { pose: "leanIn", feel: "brisk" },
    idle: ["look_around"], actions: ["thrust_mic"], voice: "clear_adult", genders: ["male", "female"], tags: ["news", "city"], says: "a fictional press vest, thrusts the mic forward" }),
  R({ id: "photographer", name: { en: "photographer", bn: "ফটোগ্রাফার" }, group: "world", archetype: "journalist", costume: { outer: ["pocket_vest"], acc: ["camera_strap"] },
    menu: { top: ["tshirt"], bottom: ["jeans"], outer: ["#7a6b4a"], topColor: ["#3a3a44"], bottomColor: ["#2b4a6b"] }, holds: [{ prop: "camera", socket: "both" }], stance: { pose: "stand", feel: "brisk" },
    idle: ["look_around"], actions: ["shoot_photo"], voice: "clear_adult", genders: ["male", "female"], tags: ["wedding", "news"], says: "crouches and shoots: flash" }),
  R({ id: "youtuber", name: { en: "YouTuber", bn: "ইউটিউবার" }, aliases: ["influencer", "streamer", "vlogger"], group: "world", priority: "P0", archetype: "influencer", costume: { top: ["hoodie"], acc: ["headset"] },
    menu: { top: ["hoodie", "tshirt"], bottom: ["jeans"], topColor: ["#ff5fa2", "#6be3d6", "#b38cff"], bottomColor: ["#2b4a6b"] }, holds: [{ prop: "phone", socket: "hand.l" }], stance: { pose: "stand", feel: "brisk" },
    idle: ["shift_weight"], actions: ["selfie_point"], voice: "bright_young", genders: ["male", "female"], ages: ["young"], tags: ["internet", "city"], years: { from: 2010, to: null }, says: "phone at arm's length, points: subscribe!" }),
  R({ id: "delivery_rider", name: { en: "delivery rider", bn: "ডেলিভারি রাইডার" }, aliases: ["rider", "delivery"], group: "world", priority: "P0", archetype: "hero", costume: { head: ["helmet"], top: ["jacket_generic"], acc: ["delivery_box"] },
    menu: { top: ["hoodie"], bottom: ["jeans"], hair: ["cap"], topColor: ["#e8417a", "#f08a1a"], bottomColor: ["#2b4a6b"] }, holds: [], stance: { pose: "stand", feel: "brisk" },
    idle: ["look_around"], actions: ["knock_give"], voice: "bright_young", ages: ["young", "adult"], respect: ["no_insignia"], tags: ["city", "food"], years: { from: 2015, to: null }, says: "a generic bright jacket, no brand; knocks and hands over" }),
  R({ id: "graduate", name: { en: "graduate", bn: "গ্র্যাজুয়েট" }, group: "world", archetype: "hero", costume: { full: ["convocation_gown"], head: ["mortarboard"] },
    menu: { top: ["suit"], bottom: ["pants"], hair: ["cap"], topColor: ["#1f1f26", "#25466e"], bottomColor: DARK }, holds: [{ prop: "letters", socket: "hand.r" }], stance: { pose: "stand", feel: "proud" },
    idle: ["breathe"], actions: ["cap_throw"], voice: "bright_young", genders: ["male", "female"], ages: ["young"], tags: ["university"], says: "gown and mortarboard, throws the cap" }),
  R({ id: "construction_worker", name: { en: "construction worker", bn: "নির্মাণ শ্রমিক" }, aliases: ["builder", "labourer", "mason", "রাজমিস্ত্রি"], group: "world", archetype: "poor_man", costume: { head: ["hard_hat", "gamchha_head"], outer: ["hivis_vest"], feet: ["boots", "sandal"] },
    menu: { top: ["tshirt"], bottom: ["pants", "lungi"], hair: ["cap"], outer: ["#d6f03a", "#f08a1a"], topColor: FADED, bottomColor: ["#5b5348", ...LUNGI] }, holds: [{ prop: "wrench", socket: "hand.r" }], alt: [[{ prop: "basket", socket: "head-carry" }]], stance: { pose: "stand", feel: "wiry" },
    idle: ["wipe_brow"], actions: ["hammer", "carry_head_walk"], voice: "rough_adult_male", genders: ["male", "female"], respect: ["adult_only"], tags: ["city", "building"], says: "hard hat or gamchha, bricks in a basket on the head" }),
  R({ id: "barber", name: { en: "barber", bn: "নাপিত" }, aliases: ["napit", "hair cutter"], group: "world", archetype: "shopkeeper", costume: { outer: ["apron"], acc: ["comb_pocket"] },
    menu: { top: ["shirt"], bottom: ["pants"], extras: ["moustache"], outer: ["#e9e4d8"], topColor: FADED, bottomColor: ["#3b3f52"] }, holds: [{ prop: "scissors", socket: "hand.r" }], stance: { pose: "stand", feel: "brisk" },
    idle: ["breathe"], actions: ["snip"], voice: "sly_adult", tags: ["shop", "street"], says: "snip-snip in the air, comb in the pocket" }),
  R({ id: "tailor", name: { en: "tailor", bn: "দর্জি" }, aliases: ["dorji", "darzi"], group: "world", archetype: "shopkeeper", costume: { acc: ["tape_neck", "glasses"] },
    menu: { top: ["panjabi", "shirt"], bottom: ["pants"], extras: ["glasses"], topColor: ["#d9d3c0", "#c8d6e8"], bottomColor: ["#4a4a52"] }, holds: [{ prop: "tape", socket: "shoulder" }], stance: { pose: "stand", feel: "calm" },
    idle: ["breathe"], actions: ["measure"], voice: "warm_elder_male", genders: ["male", "female"], ages: ["adult", "old"], tags: ["shop", "eid"], says: "tape round the neck, measures an arm" }),
  R({ id: "mechanic", name: { en: "mechanic", bn: "মেকানিক" }, aliases: ["mistri", "মিস্ত্রি"], group: "world", archetype: "poor_man", costume: { full: ["coverall_greasy"] },
    menu: { top: ["uniform"], bottom: ["pants"], topColor: ["#3c4a6b", "#5a4632"], bottomColor: ["#3c4a6b"] }, holds: [{ prop: "wrench", socket: "hand.r" }], stance: { pose: "stand", feel: "relaxed" },
    idle: ["wipe_brow"], actions: ["hammer"], voice: "rough_adult_male", genders: ["male", "female"], tags: ["garage", "city"], says: "greasy coverall, wrench in hand" }),
  R({ id: "postman", name: { en: "postman", bn: "ডাকপিয়ন" }, aliases: ["dakpiyon", "mailman", "পোস্টম্যান"], group: "world", archetype: "elder", costume: { top: ["khaki_uniform"], acc: ["mail_bag"] },
    menu: { top: ["uniform"], bottom: ["pants"], extras: ["bag", "moustache"], topColor: ["#a08f5a"], bottomColor: ["#8c7f52"] }, holds: [{ prop: "letters", socket: "hand.r" }], stance: { pose: "stand", feel: "brisk" },
    idle: ["breathe"], actions: ["ring_deliver"], voice: "warm_elder_male", ages: ["adult", "old"], respect: ["no_insignia"], tags: ["village", "nostalgia"], says: "khaki and a mail bag, rings his bell and holds out the letter" }),
  R({ id: "magician", name: { en: "magician", bn: "জাদুকর" }, aliases: ["jadukor", "jadukar"], group: "world", archetype: "artist", costume: { head: ["top_hat"], outer: ["cape"] },
    menu: { top: ["suit"], bottom: ["pants"], extras: ["moustache"], topColor: DARK, bottomColor: DARK }, holds: [{ prop: "baton", socket: "hand.r" }], stance: { pose: "stand", lean: -4, feel: "proud" },
    idle: ["breathe"], actions: ["reveal"], voice: "stage_declaim", genders: ["male", "female"], tags: ["show", "fair"], says: "top hat and cape, a flourish: ta-da!" }),
  R({ id: "waiter", name: { en: "waiter", bn: "ওয়েটার" }, aliases: ["waitress", "barista"], group: "world", archetype: "shopkeeper", costume: { top: ["shirt_half"], outer: ["apron"] },
    menu: { top: ["shirt"], bottom: ["pants"], outer: ["#2b2d3a"], topColor: WHITE, bottomColor: DARK }, holds: [], stance: { pose: "stand", lean: 2, feel: "upright" },
    idle: ["hands_behind"], actions: ["reveal"], voice: "clear_adult", genders: ["male", "female"], ages: ["young", "adult"], tags: ["food", "city"], says: "waistcoat over a white shirt, straight back, sets the plate down with a flourish" }),
  R({ id: "pilot", name: { en: "pilot", bn: "পাইলট" }, aliases: ["co-pilot", "flight captain", "বৈমানিক"], group: "world", archetype: "boss_lite", costume: { top: ["shirt_half"], bottom: ["trousers"] },
    menu: { top: ["uniform"], bottom: ["pants"], hair: ["cap"], topColor: ["#26304c"], bottomColor: ["#26304c"] }, holds: [], stance: { pose: "stand", feel: "proud" },
    idle: ["look_around"], actions: ["salute"], voice: "calm_adult", genders: ["male", "female"], respect: ["no_insignia"], tags: ["travel", "uniform"], says: "dark jacket with gold cuffs and a peaked cap, no badge" }),
  R({ id: "climber", name: { en: "climber", bn: "পর্বতারোহী" }, aliases: ["rock climber", "mountaineer", "alpinist"], group: "world", archetype: "hero", costume: { head: ["helmet"], feet: ["boots"] },
    menu: { top: ["hoodie"], bottom: ["pants"], topColor: ["#d8743a", "#2f7f8f"], bottomColor: ["#6d6a52"] }, holds: [], stance: { pose: "stand", feel: "wiry" },
    idle: ["look_around"], actions: ["wipe_brow"], voice: "clear_adult", genders: ["male", "female"], ages: ["young", "adult"], respect: ["adult_only"], tags: ["mountain", "sport"], says: "helmet, harness and boots, looks up at the wall" }),
  R({ id: "diver", name: { en: "diver", bn: "ডুবুরি" }, aliases: ["scuba diver", "deep sea diver"], group: "world", archetype: "hero", costume: { acc: ["goggles"] },
    menu: { top: ["uniform"], bottom: ["pants"], topColor: ["#23303f"], bottomColor: ["#23303f"] }, holds: [], stance: { pose: "stand", feel: "relaxed" },
    idle: ["breathe"], actions: ["look_around"], voice: "clear_adult", genders: ["male", "female"], ages: ["young", "adult"], respect: ["adult_only"], tags: ["sea", "sport"], says: "a dark wetsuit; mask and tank go on under water" }),
  R({ id: "astronaut", name: { en: "astronaut", bn: "নভোচারী" }, aliases: ["cosmonaut", "মহাকাশচারী"], group: "world", archetype: "hero", costume: { head: ["helmet"], feet: ["boots"], acc: ["gloves"] },
    menu: { top: ["uniform"], bottom: ["pants"], topColor: ["#eef0ee"], bottomColor: ["#eef0ee"] }, holds: [], stance: { pose: "stand", feel: "calm" },
    idle: ["look_around"], actions: ["salute"], voice: "calm_adult", genders: ["male", "female"], respect: ["no_insignia", "adult_only"], tags: ["space"], says: "a white suit with no flag; the glass helmet goes on where there is no air" }),
];

export const ROLE_IDS = ROLES.map((r) => r.id);
export const ROLE_BY_ID: Record<string, Role> = Object.fromEntries(ROLES.map((r) => [r.id, r]));
