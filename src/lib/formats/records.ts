import type { AbilityId, BeatSlot, FormatId, FormatRecord, ShotSize, Words } from "./types";
import type { CamMoveKind } from "../../remotion/stage/camera2";
import type { TransitionKind } from "../../remotion/transitions/plan";

/**
 * The format records (MASTER §2.5 item 30; 06 §4, §6): fourteen formats a Bangla-first 9:16 reel can be made in.
 * Numbers follow 06 §4.1's short-form targets: a hook in the first 1–2 s, skit shots 1.5–3 s, narration 2.5–4 s with
 * a moving camera, montage 0.4–1 s on the beat, nothing held longer than ~4 s unless the format lives on stillness
 * (ASMR, a poem). Every format keeps captions burned in (rule 23–25); none uses a real brand, channel or person.
 */

const w = (bn: string, en: string): Words => ({ bn, en });
const slot = (role: string, share: number, label: Words, sizes: ShotSize[], moves: CamMoveKind[], transitionIn: TransitionKind, extra: Partial<BeatSlot> = {}): BeatSlot =>
  ({ role, share, label, sizes, moves, transitionIn, ...extra });

/** abilities every format may use: tone, voice, text in the world, recurring cast, alive layers */
const BASE: AbilityId[] = ["A4", "A5", "A14", "A15", "A16"];
const all = (...extra: AbilityId[]): AbilityId[] => [...new Set([...BASE, ...extra])];

/** rules that hold for every format (MASTER §3.3), repeated in each record's checklist where they bite */
const R_CAPTIONS = { n: "23–25", say: "captions burned in, readable for their read time; flashes at most 2 a second" };
const R_PEOPLE = { n: "26–27", say: "no living or real people, drawn or named" };
const R_BRANDS = { n: 12, say: "fictional channels, apps, brands and clubs only; our own invented UI" };

export const FORMATS: Record<FormatId, FormatRecord> = {
  story: {
    id: "story", pri: "P0",
    name: w("গল্প", "Story"),
    logline: w("একটা চরিত্র, একটা সমস্যা, একটা মোড়: নাটক বা বর্ণনায় বলা ছোট গল্প", "A character, a problem and a turn: a short tale told in scenes or by a narrator"),
    grammar: {
      sizes: ["medium", "wide", "close", "ots", "insert"], moves: ["creep", "push", "punch", "pan", "static"],
      transitions: ["cut", "match", "dissolve", "smash", "whip"], povs: ["third", "memory", "fp"],
      avoid: ["holding one framing longer than 4 s", "a montage with no story beat"],
    },
    pacing: { avgShot: [2, 3.5], hookSec: 2, maxHoldSec: 4, reelSec: [20, 40, 70], cutOn: "line" },
    sound: { music: "warm", mix: "normal", voice: "narrator", stings: ["chime", "dun_dun"], foley: ["footsteps", "doors", "room tone"] },
    captions: { style: "subtitle", also: ["title_card"], position: "lower", font: "hind" },
    abilities: { core: ["A4", "A14"], allowed: all("A1", "A2", "A3", "A6", "A7", "A8", "A9", "A10", "A11", "A12", "A13", "A17", "A19", "A-1", "A-2", "A-4") },
    screens: ["chat_app", "video_feed", "phone_camera"],
    tone: { register: "warm", intensityMax: 2 },
    beats: [
      slot("hook", 0.08, w("হুক", "hook"), ["close", "medium"], ["punch", "crash"], "cut"),
      slot("world", 0.14, w("জগৎ", "world"), ["wide", "medium"], ["creep", "pan"], "dissolve"),
      slot("conflict", 0.3, w("সমস্যা", "conflict"), ["medium", "ots", "close"], ["push", "static"], "cut", { repeat: true }),
      slot("turn", 0.2, w("মোড়", "turn"), ["close", "insert"], ["punch", "push"], "smash"),
      slot("resolution", 0.2, w("সমাধান", "resolution"), ["medium", "wide"], ["creep", "pull"], "cut"),
      slot("button", 0.08, w("শেষ টান", "button"), ["close", "medium"], ["static", "punch"], "cut"),
    ],
    rules: [R_CAPTIONS, R_PEOPLE, R_BRANDS, { n: 22, say: "children: never struck, never in peril in water" }],
    guide: w(
      "গল্প: প্রথম ২ সেকেন্ডে হুক (সবচেয়ে চমকের মুহূর্ত বা একটা প্রশ্ন)। তারপর জগৎ, সমস্যা, মোড়, সমাধান, আর শেষে এক লাইনের টান। প্রতিটি শট ২–৩.৫ সেকেন্ড, ক্যামেরা সবসময় একটু চলে। সংলাপ থাকলে শট-রিভার্স-শট।",
      "Story: hook in the first 2 s (the most striking moment, or a question). Then world, conflict, turn, resolution, and a one-line button. Shots of 2–3.5 s, the camera always drifting a little. Shot-reverse-shot for dialogue.",
    ),
    cues: { en: [[/\b(story|tale|once upon|kahini|drama|short film)\b/i, 1]], bn: [[/গল্প|কাহিনি|কাহিনী|একদিন|নাটক/, 1]] },
  },

  tutorial: {
    id: "tutorial", pri: "P1",
    name: w("শেখানো ভিডিও", "Tutorial"),
    logline: w("ধাপে ধাপে কীভাবে করতে হয়, নিজের হাতে, নিজের চোখে", "How to do it, step by step, through the maker's own hands"),
    grammar: {
      sizes: ["insert", "close", "medium"], moves: ["static", "push", "creep"],
      transitions: ["cut", "whip", "match"], povs: ["fp", "third"],
      avoid: ["a step with no hands on screen", "more than one new action per step"],
    },
    pacing: { avgShot: [2.5, 4], hookSec: 2, maxHoldSec: 5, reelSec: [20, 45, 70], cutOn: "step" },
    sound: { music: "comic", mood: "comic", mix: "normal", voice: "narrator", stings: ["chime"], foley: ["hands", "paper", "pouring", "taps"] },
    captions: { style: "step_strip", also: ["subtitle", "title_card"], position: "top", font: "anek" },
    abilities: { core: ["A13", "A19"], allowed: all("A3", "A7", "A11", "A-1", "A-3") },
    screens: ["step_card", "diagram_board"],
    tone: { register: "warm", intensityMax: 1 },
    beats: [
      slot("result_first", 0.1, w("আগে ফল", "result first"), ["medium", "close"], ["push"], "cut"),
      slot("tools", 0.1, w("যা লাগবে", "what you need"), ["insert", "medium"], ["static", "creep"], "whip", { screen: "step_card" }),
      slot("step", 0.62, w("ধাপ", "step"), ["insert", "close"], ["static", "push"], "cut", { repeat: true }),
      slot("result", 0.12, w("ফলাফল", "result"), ["medium", "close"], ["pull", "creep"], "match"),
      slot("button", 0.06, w("শেষ", "button"), ["close"], ["static"], "cut", { optional: true }),
    ],
    rules: [R_CAPTIONS, { n: 43, say: "no health, money or legal advice disguised as a how-to; no dangerous stunts to copy" }, { n: 22, say: "children never handle knives, fire or boiling water" }],
    guide: w(
      "টিউটোরিয়াল: শুরুতে শেষ ফলটা দেখাও, তারপর যা লাগবে, তারপর প্রতিটি ধাপ একটা করে (প্রথম-ব্যক্তির হাত, fp)। প্রতিটি ধাপে উপরে নম্বর দেওয়া স্ট্রিপ। একটা ধাপে একটাই নতুন কাজ। তৈরি টিউটোরিয়াল: fp.tutorial।",
      "Tutorial: show the finished result first, then what you need, then one step at a time (first-person hands, fp). A numbered step strip at the top of every step. One new action per step. Built-in tutorials: fp.tutorial.",
    ),
    cues: {
      en: [[/\b(how to|how-to|tutorial|step by step|steps to|learn to|diy|guide to|make your own)\b/i, 3], [/\b(fold|tie|wrap|origami|craft)\b/i, 1]],
      bn: [[/কীভাবে|কিভাবে|শিখুন|শিখে নিন|ধাপে ধাপে|টিউটোরিয়াল|বানানোর নিয়ম|বানাবেন/, 3]],
    },
  },

  music_video: {
    id: "music_video", pri: "P1",
    name: w("মিউজিক ভিডিও", "Music video"),
    logline: w("গানটাই গল্প: কাট পড়ে তালে, কথা ভাসে পর্দায়, শিল্পী সামনে", "The song is the story: cuts on the beat, lyrics on screen, performers up front"),
    grammar: {
      sizes: ["medium", "close", "wide", "insert"], moves: ["orbit", "crane", "push", "punch", "truck", "handheld"],
      transitions: ["cut", "whip", "smash", "match", "iris"], povs: ["third", "vlog"],
      avoid: ["a cut off the beat", "dialogue scenes", "lyrics from any real or famous song (rule 21)"],
    },
    pacing: { avgShot: [0.8, 2.2], hookSec: 1.5, maxHoldSec: 3, reelSec: [15, 30, 60], cutOn: "beat" },
    sound: { music: "song", mood: "comic", mix: "normal", voice: "lyrics", stings: ["riser"], foley: ["claps", "crowd"] },
    captions: { style: "karaoke", also: ["kinetic", "title_card"], position: "center", font: "baloo", type: { unit: "word", layout: "path:lyric", entrance: "pop", emphasis: "beat", exit: "fade" } },
    abilities: { core: ["A18", "A-5"], allowed: all("A1", "A3", "A9", "A10", "A12", "A17", "A-1", "A-2", "A-3", "A-4", "A-6", "A-7") },
    screens: ["lyric_sheet", "title_card", "video_feed"],
    tone: { register: "comic", intensityMax: 1 },
    beats: [
      slot("intro", 0.12, w("শুরু", "intro"), ["wide", "insert"], ["crane", "push"], "iris"),
      slot("verse", 0.3, w("অন্তরা", "verse"), ["medium", "close"], ["truck", "push", "orbit"], "cut", { repeat: true }),
      slot("chorus", 0.3, w("স্থায়ী (কোরাস)", "chorus"), ["wide", "medium"], ["orbit", "crane", "punch"], "smash", { repeat: true }),
      slot("bridge", 0.14, w("সেতু", "bridge"), ["close", "insert"], ["creep", "handheld"], "whip", { optional: true }),
      slot("outro", 0.14, w("শেষ", "outro"), ["wide"], ["pull", "crane"], "dip"),
    ],
    rules: [R_CAPTIONS, R_PEOPLE, { n: 21, say: "original music and words only: no festival, national, Nazrul or post-1966 songs" }, { n: "D1", say: "no synthetic singing of Bangla: instrumental with karaoke lyrics, or a chant on the beat grid (line.flow, gated)" }],
    guide: w(
      "মিউজিক ভিডিও: গানের কাঠামো (শুরু, অন্তরা, কোরাস, শেষ) ধরে কাট, প্রতিটি কাট বারের প্রথম তালে (song form markers)। কোরাসে নাচ বা দল (routine), অন্তরায় শিল্পীর ক্লোজ। কথাগুলো পর্দায় কারাওকে বা কাইনেটিক টাইপে (type track, path:lyric)। নিজের লেখা কথা ছাড়া কোনো গানের কথা নয়।",
      "Music video: cut on the song form (intro, verse, chorus, outro), every cut on a bar's downbeat (song form markers). Chorus: dance or group (routine); verse: performer close-ups. Lyrics on screen as karaoke or kinetic type (type track, path:lyric). Only our own lyrics, never a real song's words.",
    ),
    cues: {
      en: [[/\b(music video|song|sing|singer|singing|lyrics?|dance|dancing|band|rap|chorus|beat drop|jingle)\b/i, 2], [/\bmusic video\b/i, 3]],
      bn: [[/গান|গায়ক|গাইছে|নাচ|মিউজিক ভিডিও|কোরাস|র‍্যাপ|ব্যান্ড|সুর/, 2]],
    },
  },

  asmr: {
    id: "asmr", pri: "P1",
    name: w("এএসএমআর / প্রশান্তি", "ASMR / satisfying"),
    logline: w("কাছ থেকে, ধীরে, নরম শব্দে: চা ঢালা, কাগজ ভাঁজ, বৃষ্টি", "Close, slow and soft: tea poured, paper folded, rain on a tin roof"),
    grammar: {
      sizes: ["insert", "close"], moves: ["static", "creep", "rack"],
      transitions: ["dissolve", "match", "cut"], povs: ["fp", "third"],
      avoid: ["music", "fast cuts", "sudden loud sounds", "talking at normal volume", "camera shake"],
    },
    pacing: { avgShot: [3.5, 6], hookSec: 2, maxHoldSec: 7, reelSec: [20, 40, 70], cutOn: "action" },
    sound: { music: "none", mix: "foley_first", voice: "whisper", stings: [], foley: ["pouring", "paper", "rain", "chopping", "tapping", "fabric", "water"] },
    captions: { style: "soft", also: [], position: "lower", font: "hind" },
    abilities: { core: ["A13", "A19", "A6"], allowed: all("A7", "A12", "A-2") },
    screens: [],
    tone: { register: "warm", intensityMax: 0 },
    beats: [
      slot("settle", 0.15, w("থিতু হওয়া", "settle"), ["close", "insert"], ["creep"], "dissolve"),
      slot("texture", 0.65, w("টেক্সচার", "texture"), ["insert", "close"], ["static", "creep", "rack"], "match", { repeat: true }),
      slot("finish", 0.2, w("শেষ ছবি", "finished thing"), ["close"], ["creep"], "dissolve"),
    ],
    rules: [R_CAPTIONS, { n: 23, say: "no flashes, no sudden loud stings" }, { n: 22, say: "never a child in a sensory close-up" }],
    guide: w(
      "এএসএমআর: কোনো সংগীত নয় (sound.mix: foley_first)। খুব কাছের শট (insert, close), ক্যামেরা স্থির বা খুব ধীরে চলে, শট ৪–৬ সেকেন্ড। প্রতিটি শটে একটা নরম শব্দ: ঢালা, ভাঁজ, টোকা, বৃষ্টি। কথা থাকলে ফিসফিস। ছোট, নরম কিন্তু পড়া যায় এমন ক্যাপশন।",
      "ASMR: no music at all (sound.mix: foley_first). Very close shots (insert, close), the camera still or creeping, 4–6 s per shot. One soft sound per shot: pouring, folding, tapping, rain. Any voice is a whisper. Small, soft but readable captions.",
    ),
    cues: {
      en: [[/\b(asmr|satisfying|relaxing|calming|soothing|tingles|soft sounds?|oddly satisfying|slow and quiet)\b/i, 3]],
      bn: [[/এএসএমআর|আরামদায়ক|প্রশান্তি|শান্তির শব্দ|মন জুড়ানো|ঘুম পাড়ানো শব্দ/, 3]],
    },
  },

  heist: {
    id: "heist", pri: "P1",
    name: w("হাইস্ট / পরিকল্পনা", "Heist"),
    logline: w("একটা পরিকল্পনা, একটা দল, ঘড়ির কাঁটা: সব ঠিক যায়, তারপর যায় না", "A plan, a crew and a clock: it all goes right, until it doesn't"),
    grammar: {
      sizes: ["medium", "close", "insert", "wide"], moves: ["push", "truck", "whip", "punch", "static"],
      transitions: ["whip", "cut", "smash", "glitch"], povs: ["third", "cctv", "fp"],
      avoid: ["real banks, museums or police forces", "weapons shown in detail", "a how-to for a real crime"],
    },
    pacing: { avgShot: [1.2, 2.5], hookSec: 2, maxHoldSec: 3, reelSec: [25, 45, 70], cutOn: "action" },
    sound: { music: "tense", mood: "tense", mix: "normal", voice: "dialogue", stings: ["riser", "dun_dun"], foley: ["ticking", "footsteps", "locks", "whispers"] },
    captions: { style: "subtitle", also: ["lower_third", "title_card"], position: "lower", font: "anek" },
    abilities: { core: ["A3", "A11", "A-4"], allowed: all("A1", "A2", "A7", "A8", "A9", "A10", "A12", "A13", "A17", "A-1", "A-2", "A-3") },
    screens: ["plan_board", "countdown_clock", "map_board", "chat_app"],
    tone: { register: "tense", intensityMax: 1 },
    beats: [
      slot("hook", 0.08, w("হুক: শেষ থেকে", "hook: cold open"), ["close"], ["punch", "crash"], "smash"),
      slot("plan", 0.2, w("পরিকল্পনা বোর্ড", "plan board"), ["insert", "medium"], ["push", "truck"], "whip", { screen: "plan_board" }),
      slot("crew", 0.16, w("দল (স্প্লিট স্ক্রিন)", "crew in split screen"), ["medium", "close"], ["static", "push"], "cut", { panels: "grid3", repeat: true }),
      slot("execute", 0.3, w("কাজ শুরু, ঘড়ি চলছে", "execution against the clock"), ["medium", "close", "insert"], ["truck", "handheld", "whip"], "cut", { screen: "countdown_clock", repeat: true }),
      slot("twist", 0.14, w("গোলমাল", "the snag"), ["close"], ["crash", "punch"], "smash"),
      slot("payoff", 0.12, w("ফল", "payoff"), ["wide", "medium"], ["pull", "crane"], "cut"),
    ],
    rules: [R_CAPTIONS, R_PEOPLE, R_BRANDS, { n: "12–21", say: "weapon detail by intensity; no realistic blood; the 'heist' is a game, a prank between friends, or clearly fiction" }, { n: "D12", say: "no fake police, kidnap or emergency" }],
    guide: w(
      "হাইস্ট: শেষ মুহূর্ত দিয়ে শুরু, তারপর পরিকল্পনা বোর্ড (plan_board: নকশা, লাল সুতো, পথ), তারপর দলের প্রত্যেকে স্প্লিট স্ক্রিনে (panels grid3), কাজের সময় পর্দায় কাউন্টডাউন। কাট দ্রুত (১–২.৫ সে), টানটান সুর। শেষে মোড় আর ফল। আসল প্রতিষ্ঠান নয়, আসল অপরাধের কৌশল নয়: ঈদের সেমাই চুরি, পরীক্ষার আগের রাতে নোট উদ্ধার।",
      "Heist: open on the end, then the plan board (plan_board: blueprint, red string, the route), then each crew member in split screen (panels grid3), a countdown on screen during the job. Fast cuts (1–2.5 s), tense music. End on the snag and the payoff. No real institutions, no real crime methods: stealing the Eid semai, rescuing the notes the night before the exam.",
    ),
    cues: {
      en: [[/\b(heist|the plan|crew|steal|stealing|break in|vault|mission|caper|sneak (in|out)|operation)\b/i, 2], [/\bheist\b/i, 3]],
      bn: [[/হাইস্ট|চুরি|পরিকল্পনা|মিশন|অপারেশন|লুকিয়ে|দল বেঁধে/, 2]],
    },
  },

  trailer: {
    id: "trailer", pri: "P1",
    name: w("ট্রেলার", "Trailer"),
    logline: w("টাইটেল কার্ড, ঝলক, আর 'শীঘ্রই আসছে': একটা গল্পের আভাস", "Title cards, flashes and 'coming soon': a taste of a story"),
    grammar: {
      sizes: ["wide", "close", "medium", "insert"], moves: ["push", "crane", "creep", "crash", "pull"],
      transitions: ["dip", "smash", "cut", "glitch", "dissolve"], povs: ["third"],
      avoid: ["telling the ending", "a real studio's logo or a real film's title"],
    },
    pacing: { avgShot: [0.8, 2.5], hookSec: 2, maxHoldSec: 3, reelSec: [15, 30, 45], cutOn: "beat" },
    sound: { music: "song", mood: "heroic", mix: "normal", voice: "narrator", stings: ["brass_hit", "riser", "dun_dun"], foley: ["whoosh", "impact"] },
    captions: { style: "title_card", also: ["subtitle", "kinetic"], position: "center", font: "anek", type: { unit: "word", layout: "path:big_word", entrance: "drop", emphasis: "beat", exit: "fade" } },
    abilities: { core: ["A-1", "A-5"], allowed: all("A1", "A3", "A6", "A7", "A8", "A10", "A12", "A17", "A-2", "A-3", "A-4") },
    screens: ["title_card"],
    tone: { register: "heroic", intensityMax: 2 },
    beats: [
      slot("world", 0.15, w("জগৎ", "world"), ["wide"], ["crane", "creep"], "dip"),
      slot("title_1", 0.08, w("টাইটেল কার্ড ১", "title card 1"), ["wide"], ["static"], "dip", { screen: "title_card" }),
      slot("rising", 0.3, w("উত্তেজনা বাড়ে", "rising flashes"), ["close", "medium", "insert"], ["push", "crash"], "smash", { repeat: true }),
      slot("title_2", 0.08, w("টাইটেল কার্ড ২", "title card 2"), ["wide"], ["static"], "dip", { screen: "title_card" }),
      slot("montage", 0.2, w("দ্রুত ঝলক", "fast montage"), ["close", "insert"], ["punch", "whip"], "cut", { repeat: true }),
      slot("title", 0.11, w("নাম", "title"), ["wide"], ["push"], "smash", { screen: "title_card" }),
      slot("coming_soon", 0.08, w("শীঘ্রই আসছে", "coming soon"), ["wide"], ["static"], "dip", { screen: "title_card" }),
    ],
    rules: [R_CAPTIONS, R_PEOPLE, R_BRANDS, { n: 23, say: "stings and flashes kept under 2 a second" }],
    guide: w(
      "ট্রেলার: জগৎ, টাইটেল কার্ড, উত্তেজনা বাড়ে (ঝলক), আরেকটা কার্ড, দ্রুত মন্তাজ, নাম, আর 'শীঘ্রই আসছে'। টাইটেল কার্ড পড়ে গানের বার-মার্কারে (song form), প্রতিটির সঙ্গে একটা স্টিং। শেষটা বলবে না। কার্ডে কথা বড় করে এক এক শব্দে (type track, path:big_word)।",
      "Trailer: world, a title card, rising flashes, another card, a fast montage, the title, and 'coming soon'. Title cards land on the song's bar markers (song form), each with a sting. Never tell the ending. Card words big, one at a time (type track, path:big_word).",
    ),
    cues: {
      en: [[/\b(trailer|teaser|coming soon|this (summer|eid|winter)|in cinemas|promo|sneak peek)\b/i, 3]],
      bn: [[/ট্রেলার|টিজার|শীঘ্রই আসছে|আসছে এই|প্রোমো/, 3]],
    },
  },

  explainer: {
    id: "explainer", pri: "P1",
    name: w("ব্যাখ্যা", "Explainer"),
    logline: w("একটা প্রশ্ন, তিন ধাপে উত্তর, ছবি আর ডায়াগ্রামে", "A question answered in three steps, with pictures and diagrams"),
    grammar: {
      sizes: ["medium", "insert", "wide", "close"], moves: ["push", "pan", "creep", "static"],
      transitions: ["cut", "page", "whip", "match"], povs: ["third", "vlog"],
      avoid: ["a chart with made-up numbers", "personal money, health or legal advice"],
    },
    pacing: { avgShot: [2.5, 4], hookSec: 2, maxHoldSec: 5, reelSec: [25, 45, 70], cutOn: "line" },
    sound: { music: "warm", mood: "warm", mix: "normal", voice: "narrator", stings: ["chime"], foley: ["pen", "pop", "click"] },
    captions: { style: "subtitle", also: ["kinetic", "title_card"], position: "lower", font: "hind", type: { unit: "word", layout: "stack", entrance: "pop", emphasis: "stress", exit: "fade" } },
    abilities: { core: ["A11", "A5"], allowed: all("A3", "A7", "A12", "A13", "A-1", "A-5", "A-6") },
    screens: ["diagram_board", "map_board", "step_card"],
    tone: { register: "warm", intensityMax: 1 },
    beats: [
      slot("question", 0.12, w("প্রশ্ন", "question"), ["close", "medium"], ["punch"], "cut"),
      slot("why_care", 0.12, w("কেন জানা দরকার", "why it matters"), ["medium"], ["push"], "cut"),
      slot("step", 0.56, w("ধাপ (ডায়াগ্রাম)", "step with a diagram"), ["insert", "medium", "wide"], ["push", "pan"], "page", { screen: "diagram_board", repeat: true }),
      slot("summary", 0.14, w("সারকথা", "summary"), ["medium"], ["pull"], "cut"),
      slot("button", 0.06, w("শেষ", "button"), ["close"], ["static"], "cut", { optional: true }),
    ],
    rules: [R_CAPTIONS, R_BRANDS, { n: 33, say: "charts use script data with a source line, or are labelled illustrative" }, { n: 43, say: "finance, health and legal: no personal advice; a 'not advice' card for 2 s; health ends with 'see a doctor'" }, { n: 55, say: "clear fiction needs only a 'fictional technology' card" }, { n: 44, say: "real flags only drawn to spec, in factual formats" }],
    guide: w(
      "ব্যাখ্যা: একটা প্রশ্ন দিয়ে শুরু, কেন জানা দরকার, তারপর তিনটি ধাপ, প্রতিটিতে একটা ডায়াগ্রাম বা মানচিত্র (overlay: label, arrow, flow, chart)। একজন বর্ণনাকারী, মূল শব্দগুলো পর্দায় লাফিয়ে ওঠে (type track)। সংখ্যা শুধু স্ক্রিপ্ট থেকে, উৎসসহ।",
      "Explainer: open on a question, why it matters, then three steps, each with a diagram or a map (overlay: label, arrow, flow, chart). One narrator; key words pop on screen (type track). Numbers only from the script, with a source.",
    ),
    cues: {
      en: [[/\b(explain|explainer|why does|why do|what is|how does|how do .* work|the science|in 60 seconds|facts? about)\b/i, 2]],
      bn: [[/কেন হয়|কী কেন|ব্যাখ্যা|কীভাবে কাজ করে|কিভাবে কাজ করে|বিজ্ঞান|জানেন কি|আসলে কী/, 2]],
    },
  },

  news_report: {
    id: "news_report", pri: "P1",
    name: w("সংবাদ প্রতিবেদন", "News report"),
    logline: w("একটা বানানো চ্যানেলের সংবাদ: উপস্থাপক, মাঠের প্রতিবেদক, জনতার কথা", "News from an invented channel: an anchor, a field reporter, voices from the street"),
    grammar: {
      sizes: ["medium", "wide", "close", "insert"], moves: ["static", "push", "handheld", "pan"],
      transitions: ["cut", "whip", "glitch"], povs: ["third", "phone"],
      avoid: ["a real channel's name, logo or colours", "real politicians or parties", "presenting fiction as real breaking news"],
    },
    pacing: { avgShot: [2, 3.5], hookSec: 2, maxHoldSec: 4, reelSec: [20, 40, 70], cutOn: "line" },
    sound: { music: "tense", mood: "tense", mix: "normal", voice: "anchor", stings: ["brass_hit", "chime"], foley: ["street", "crowd", "wind on a microphone"] },
    captions: { style: "lower_third", also: ["ticker", "subtitle"], position: "lower", font: "anek" },
    abilities: { core: ["A3", "A11"], allowed: all("A1", "A6", "A7", "A10", "A12", "A-1", "A-3", "A-4") },
    screens: ["news_channel", "map_board", "video_feed"],
    tone: { register: "tense", intensityMax: 1 },
    beats: [
      slot("breaking", 0.1, w("সদ্য খবর", "breaking"), ["wide", "insert"], ["crash", "push"], "glitch", { screen: "news_channel" }),
      slot("anchor", 0.18, w("উপস্থাপক", "anchor"), ["medium"], ["static", "push"], "cut", { screen: "news_channel" }),
      slot("field", 0.3, w("মাঠ থেকে", "field reporter"), ["medium", "wide"], ["handheld", "pan"], "whip", { panels: "split_h" }),
      slot("vox_pop", 0.24, w("জনতার কথা", "vox pop"), ["close", "medium"], ["handheld", "punch"], "cut", { repeat: true }),
      slot("back_to_anchor", 0.18, w("আবার স্টুডিও", "back to the anchor"), ["medium"], ["static", "pull"], "cut", { screen: "news_channel" }),
    ],
    rules: [R_CAPTIONS, R_PEOPLE, R_BRANDS, { n: 57, say: "real place names as plain text only; agency marks generic" }, { n: 44, say: "real flags drawn to spec only, never altered" }, { n: 45, say: "crises: ordinary life and agency first, no pity framing" }],
    guide: w(
      "সংবাদ: একটা বানানো চ্যানেল (news_channel: নিজস্ব লোগো, নিচে লোয়ার থার্ড আর চলমান টিকার)। সদ্য খবরের কার্ড, উপস্থাপক, মাঠের প্রতিবেদক (স্প্লিট স্ক্রিনে স্টুডিও আর মাঠ), দুই-তিনজনের কথা, তারপর স্টুডিওতে ফেরা। মজার খবর হলে মুখ গম্ভীর, ঘটনা হাস্যকর। কোনো আসল চ্যানেল, দল বা নেতা নয়।",
      "News report: an invented channel (news_channel: its own logo, a lower third and a crawling ticker). A breaking card, the anchor, a field reporter (split screen: studio and field), two or three street voices, back to the anchor. For a comic report keep the faces straight and the event absurd. No real channel, party or leader.",
    ),
    cues: {
      // ("Good news. It was only ..." is something people say to each other)
      en: [[/\b((?<!\b(?:good|bad|great|happy|sad|big|any|no|what|your|my)\s)news|breaking|reporter|anchor|headline|bulletin|live from|press conference|newscast)\b/i, 2]],
      // ("ছেলের খবর জানে" is about somebody, not from a studio; "শিরোনাম: ..." on top of a pasted script is its title)
      bn: [[/সংবাদ|ব্রেকিং|প্রতিবেদক|উপস্থাপক|সরাসরি সম্প্রচার|শিরোনাম(?!\s*[::])|বুলেটিন|^\s*খবর|(?:টিভি|টেলিভিশন|চ্যানেল|সন্ধ্যা|রাত|সকাল|আজকে|আজ|দেশ|তাজা|সদ্য)(?:র|ের|য়)?\s+খবর|খবর\s+(?:পড়|পড়|পাঠ)|খবরের\s+(?:চ্যানেল|স্টুডিও|মতো)/, 2]],
    },
  },

  documentary: {
    id: "documentary", pri: "P1",
    name: w("প্রামাণ্যচিত্র", "Documentary"),
    logline: w("একজন বর্ণনাকারী, সাক্ষাৎকার, পুরনো ছবি: একটা মানুষ বা জায়গার কথা", "A narrator, interviews and archive frames: the story of a person or a place"),
    grammar: {
      sizes: ["wide", "medium", "close", "insert"], moves: ["creep", "pan", "push", "static"],
      transitions: ["dissolve", "cut", "dip", "match"], povs: ["third", "memory"],
      avoid: ["real living people", "invented facts presented as history", "comic tone for tragedy"],
    },
    pacing: { avgShot: [3, 5], hookSec: 2.5, maxHoldSec: 6, reelSec: [30, 60, 70], cutOn: "line" },
    sound: { music: "sad", mood: "warm", mix: "normal", voice: "narrator", stings: ["low_bell"], foley: ["ambience", "wind", "birds", "room tone"] },
    captions: { style: "subtitle", also: ["lower_third", "title_card"], position: "lower", font: "hind" },
    abilities: { core: ["A11", "A12", "A-4"], allowed: all("A1", "A3", "A6", "A7", "A10", "A13", "A-1", "A-2") },
    screens: ["archive_frame", "map_board"],
    tone: { register: "warm", intensityMax: 2 },
    beats: [
      slot("establish", 0.15, w("জায়গা", "establishing"), ["wide"], ["creep", "pan"], "dip"),
      slot("narration", 0.25, w("বর্ণনা", "narration"), ["wide", "medium"], ["creep"], "dissolve", { repeat: true }),
      slot("interview", 0.25, w("সাক্ষাৎকার", "interview"), ["medium", "close"], ["static", "creep"], "cut", { repeat: true }),
      slot("archive", 0.2, w("পুরনো ছবি", "archive"), ["insert", "medium"], ["creep", "push"], "dissolve", { screen: "archive_frame", panels: "split_v" }),
      slot("legacy", 0.15, w("আজ", "today"), ["wide"], ["pull", "crane"], "dissolve"),
    ],
    rules: [R_CAPTIONS, R_PEOPLE, { n: "26–27", say: "historical figures only reviewed, in history formats" }, { n: 11, say: "1971 and 1952: silhouettes, no gore, accurate symbols" }, { n: 38, say: "disasters at grave tone, drowning by absence" }, { n: 46, say: "communal violence never shown as action" }],
    guide: w(
      "প্রামাণ্যচিত্র: ধীর ক্যামেরা (creep), বর্ণনাকারীর কণ্ঠ, সাক্ষাৎকারে মানুষ একটু পাশে তাকিয়ে (লোয়ার থার্ডে নাম ও পরিচয়, বানানো চরিত্র), পুরনো ছবির ফ্রেম (archive_frame)। 'তখন আর এখন' স্প্লিট স্ক্রিনে, প্রতিটি প্যানেলে নিজের যুগের রং (panels, era per panel)। শট ৩–৫ সেকেন্ড।",
      "Documentary: a slow camera (creep), a narrator's voice, interviews with people looking just off lens (a lower third with an invented name and role), archive frames (archive_frame). 'Then and now' as a split screen, each panel in its own era's grade (panels, era per panel). Shots of 3–5 s.",
    ),
    cues: {
      en: [[/\b(documentary|history of|the life of|then and now|years ago|archive|biography|true story of|portrait of)\b/i, 2]],
      bn: [[/প্রামাণ্য|ডকুমেন্টারি|ইতিহাস|তখন আর এখন|বছর আগে|জীবনের গল্প|স্মৃতির/, 2]],
    },
  },

  comedy_sketch: {
    id: "comedy_sketch", pri: "P0",
    name: w("কমেডি স্কেচ", "Comedy sketch"),
    logline: w("একটা মজার পরিস্থিতি, দুবার বাড়ে, তারপর পাঞ্চলাইন", "A funny situation that escalates twice, then the punchline"),
    grammar: {
      sizes: ["medium", "close", "ots", "wide"], moves: ["static", "crash", "punch", "whip"],
      transitions: ["cut", "smash", "whip"], povs: ["third", "fp", "vlog"],
      avoid: ["jokes on dialect, skin, body, religion, caste or disability (rules 9, 28, 51)", "a joke on a minor"],
    },
    pacing: { avgShot: [1.5, 3], hookSec: 1.5, maxHoldSec: 4, reelSec: [15, 30, 60], cutOn: "line" },
    sound: { music: "comic", mood: "comic", mix: "normal", voice: "dialogue", stings: ["boing", "chime", "dun_dun"], foley: ["slap-stick", "falls", "doors"] },
    captions: { style: "subtitle", also: ["kinetic"], position: "lower", font: "baloo" },
    abilities: { core: ["A8", "A14"], allowed: all("A1", "A2", "A3", "A6", "A7", "A9", "A10", "A12", "A13", "A17", "A19", "A-1", "A-3", "A-6") },
    screens: ["chat_app", "video_feed"],
    tone: { register: "comic", intensityMax: 1 },
    beats: [
      slot("hook", 0.1, w("হুক", "hook"), ["close", "medium"], ["crash", "punch"], "cut"),
      slot("setup", 0.2, w("পরিস্থিতি", "setup"), ["medium", "wide"], ["static"], "cut"),
      slot("escalation", 0.42, w("বাড়ে, আরও বাড়ে", "escalation ×2"), ["medium", "ots", "close"], ["static", "punch"], "cut", { repeat: true }),
      slot("punchline", 0.18, w("পাঞ্চলাইন", "punchline"), ["close"], ["crash"], "smash"),
      slot("button", 0.1, w("শেষ টান", "button"), ["close", "medium"], ["static"], "cut"),
    ],
    rules: [R_CAPTIONS, R_PEOPLE, { n: "9, 28", say: "dialect never the joke; no skin, body, caste or religion jokes; social issues never punchlines" }, { n: 51, say: "roasts target skill, style and ideas only" }, { n: "D12", say: "pranks only between named consenting characters, with a reveal" }],
    guide: w(
      "কমেডি স্কেচ: হুক, পরিস্থিতি, দুবার বাড়ে, পাঞ্চলাইন, শেষ টান। সংলাপে শট-রিভার্স-শট; লাইনের পর ০.৩–০.৬ সেকেন্ড থেমে প্রতিক্রিয়ার ক্লোজ (crash zoom) আর একটা স্টিং। রিপ্লে চলতে পারে (replay)। হাসি পরিস্থিতিতে, মানুষের ভাষা বা শরীরে নয়।",
      "Comedy sketch: hook, setup, two escalations, punchline, button. Shot-reverse-shot for dialogue; after a line, a 0.3–0.6 s beat, then the reaction close-up (crash zoom) and a sting. A replay may run (replay). The joke is the situation, never a person's dialect or body.",
    ),
    cues: {
      en: [[/\b(funny|comedy|sketch|skit|prank|joke|hilarious|meme|when you|pov:|expectation vs reality|roast)\b/i, 2]],
      // "মিম" alone is a common girl's name and "ফান" starts ফানুস: only the meme and fun words themselves count
      bn: [[/মজার|হাসির|কমেডি|স্কেচ|ফানি|ফান ভিডিও|জোকস|কৌতুক|যখন তুমি|মিমস|মিম ভিডিও|মিম বানা/, 2]],
    },
  },

  horror_short: {
    id: "horror_short", pri: "P0",
    name: w("ভৌতিক ছোটগল্প", "Horror short"),
    logline: w("শান্ত শুরু, একটা নিয়ম, ধীরে ধীরে ভয়, একটা চমক", "A calm start, a rule, a slow creep, one scare"),
    grammar: {
      sizes: ["wide", "medium", "close", "insert"], moves: ["creep", "push", "dutch", "handheld", "static"],
      transitions: ["cut", "dip", "glitch", "smash"], povs: ["third", "cctv", "found", "fp"],
      avoid: ["gore or realistic blood", "possessed children or child victims", "horror in places of worship", "more than one jump scare"],
    },
    pacing: { avgShot: [2.5, 4.5], hookSec: 2, maxHoldSec: 5, reelSec: [20, 40, 70], cutOn: "breath" },
    sound: { music: "spooky", mood: "spooky", mix: "normal", voice: "narrator", stings: ["dun_dun", "low_bell", "riser"], foley: ["creaks", "wind", "drips", "breath"] },
    captions: { style: "subtitle", also: ["title_card"], position: "lower", font: "hind" },
    abilities: { core: ["A12", "A14", "A2"], allowed: all("A1", "A3", "A6", "A7", "A9", "A10", "A13", "A17", "A-1", "A-3", "A-9") },
    screens: ["chat_app", "phone_camera"],
    tone: { register: "tense", intensityMax: 2, horror: true },
    beats: [
      slot("calm", 0.16, w("শান্ত", "calm"), ["wide"], ["creep"], "dip"),
      slot("rule", 0.14, w("নিয়ম বা সতর্কতা", "the rule"), ["medium", "close"], ["push"], "cut"),
      slot("creep", 0.4, w("ধীরে ধীরে ভয়", "the creep"), ["medium", "close", "insert"], ["creep", "dutch", "handheld"], "cut", { repeat: true }),
      slot("scare", 0.12, w("চমক", "the scare"), ["close"], ["crash"], "smash"),
      slot("aftermath", 0.18, w("তারপর", "aftermath"), ["wide", "medium"], ["static", "pull"], "dip"),
    ],
    rules: [R_CAPTIONS, { n: "4–8", say: "no horror in places of worship; religious markers never mark villainy" }, { n: 22, say: "no child victims, no possessed children" }, { n: 29, say: "intensity lowered per shot, never raised past the reel's cap" }, { n: 23, say: "flicker and glitch at most 2 a second, no full-screen red" }],
    guide: w(
      "ভৌতিক: শান্ত শুরু (প্রশস্ত শট, ধীর ক্যামেরা), তারপর একটা নিয়ম বা সতর্কতা ('রাত বারোটার পর আয়নায় তাকাবে না'), তারপর ধীরে ধীরে ভয়: ছায়া, প্রতিফলন, শব্দ, একটু হেলানো ক্যামেরা। একটাই চমক, তারপর নীরবতা। রক্ত নয়, শিশু শিকার নয়, উপাসনালয়ে নয়।",
      "Horror short: a calm start (wide, slow camera), then a rule or warning ('never look in the mirror after midnight'), then the slow creep: shadows, reflections, sounds, a tilted camera. One scare only, then silence. No blood, no child victims, never in a place of worship.",
    ),
    cues: {
      en: [[/\b(horror|ghost|haunted|scary|creepy|spooky|bhoot|jinn|midnight|possessed|nightmare|curse[d]?)\b/i, 2]],
      bn: [[/ভূত|ভৌতিক|ভয়ের|ভয়ংকর|ভয়ঙ্কর|পেত্নী|জিন|অভিশপ্ত|মাঝরাতে|রাত বারোটা|শাকচুন্নি|ভুতুড়ে/, 2]],
    },
  },

  motivational: {
    id: "motivational", pri: "P1",
    name: w("অনুপ্রেরণা", "Motivational"),
    logline: w("সংগ্রামের মন্তাজ, একটা কথা পর্দায় লেখা হয়, তারপর জয়", "A struggle montage, one line typed on screen, then the rise"),
    grammar: {
      sizes: ["wide", "medium", "close", "insert"], moves: ["creep", "crane", "push", "truck"],
      transitions: ["cut", "dissolve", "match", "dip"], povs: ["third"],
      avoid: ["quotes from real famous people", "promises of money or cures (rule 43)"],
    },
    pacing: { avgShot: [1.5, 3], hookSec: 2, maxHoldSec: 4, reelSec: [15, 30, 60], cutOn: "beat" },
    sound: { music: "song", mood: "heroic", mix: "normal", voice: "narrator", stings: ["riser", "brass_hit"], foley: ["breath", "footsteps", "rain"] },
    captions: { style: "kinetic", also: ["quote"], position: "center", font: "anek", type: { unit: "word", layout: "stack", entrance: "type_on", emphasis: "stress", exit: "fade" } },
    abilities: { core: ["A-5", "A7"], allowed: all("A1", "A6", "A10", "A12", "A17", "A-1", "A-2", "A-4") },
    screens: ["quote_card"],
    tone: { register: "heroic", intensityMax: 1 },
    beats: [
      slot("struggle", 0.35, w("সংগ্রাম", "struggle montage"), ["medium", "close", "insert"], ["handheld", "creep"], "cut", { repeat: true }),
      slot("quote", 0.25, w("কথাটা", "the line typed out"), ["wide"], ["creep"], "dissolve", { screen: "quote_card" }),
      slot("rise", 0.3, w("উঠে দাঁড়ানো", "the rise"), ["wide", "medium"], ["crane", "push"], "match"),
      slot("button", 0.1, w("শেষ কথা", "last line"), ["wide"], ["static"], "dip"),
    ],
    rules: [R_CAPTIONS, R_PEOPLE, { n: 43, say: "no promised results, money or cures" }],
    guide: w(
      "অনুপ্রেরণা: সংগ্রামের মন্তাজ (তালে কাট), তারপর একটা কথা বড় করে পর্দায় লেখা হয় এক এক শব্দে (type track: type_on, stress), তারপর ভোরের আলোয় উঠে দাঁড়ানো (crane)। কথাটা আমাদের নিজের, কোনো বিখ্যাত মানুষের উদ্ধৃতি নয়।",
      "Motivational: a struggle montage (cut on the beat), then one line typed big on screen word by word (type track: type_on, stress), then the rise at dawn (crane). The line is our own, never a famous person's quote.",
    ),
    cues: {
      en: [[/\b(motivat\w*|inspir\w*|never give up|believe in yourself|success|hustle|dream big|keep going|you can do it)\b/i, 2]],
      bn: [[/অনুপ্রেরণা|হাল ছেড়ো না|হার মেনো না|স্বপ্ন দেখ|সফলতা|সাফল্য|পারবে|এগিয়ে যাও|জীবনের লড়াই/, 2]],
    },
  },

  recipe: {
    id: "recipe", pri: "P1",
    name: w("রান্নার রেসিপি", "Recipe"),
    logline: w("উপকরণ, ধাপ, শেষে ধোঁয়া ওঠা থালা", "Ingredients, steps and a steaming plate at the end"),
    grammar: {
      sizes: ["insert", "close", "medium"], moves: ["static", "push", "creep", "crane"],
      transitions: ["cut", "whip", "match"], povs: ["fp", "third"],
      avoid: ["health claims about a dish", "a child at the stove", "real brand packets"],
    },
    pacing: { avgShot: [1.5, 3], hookSec: 1.5, maxHoldSec: 4, reelSec: [20, 40, 70], cutOn: "step" },
    sound: { music: "warm", mood: "warm", mix: "foley_first", voice: "narrator", stings: ["chime"], foley: ["sizzle", "chopping", "pouring", "stirring", "boil"] },
    captions: { style: "step_strip", also: ["subtitle", "kinetic"], position: "top", font: "baloo" },
    abilities: { core: ["A13", "A7"], allowed: all("A3", "A6", "A11", "A19", "A-1", "A-3") },
    screens: ["recipe_card", "step_card"],
    tone: { register: "warm", intensityMax: 0 },
    beats: [
      slot("dish_first", 0.1, w("আগে থালা", "the dish first"), ["close"], ["push", "crane"], "cut"),
      slot("ingredients", 0.15, w("উপকরণ", "ingredients"), ["insert", "medium"], ["static", "pan"], "whip", { screen: "recipe_card" }),
      slot("step", 0.6, w("ধাপ", "step"), ["insert", "close"], ["static", "push"], "cut", { repeat: true }),
      slot("plate", 0.15, w("পরিবেশন", "plating"), ["close", "medium"], ["crane", "creep"], "match"),
    ],
    rules: [R_CAPTIONS, R_BRANDS, { n: 43, say: "no health claims about a dish" }, { n: 22, say: "children never at the stove or with knives" }],
    guide: w(
      "রেসিপি: আগে তৈরি থালাটা (ধোঁয়া উঠছে), তারপর উপকরণের কার্ড (recipe_card), তারপর প্রতিটি ধাপ হাতে (fp: কাটা, ঢালা, নাড়া), উপরে নম্বর দেওয়া স্ট্রিপ। রান্নার শব্দ সামনে (foley_first), সুর হালকা। শেষে পরিবেশন। প্যাকেটে আসল ব্র্যান্ড নয়।",
      "Recipe: the finished dish first (steaming), then an ingredients card (recipe_card), then each step in the hands (fp: cut, pour, stir) under a numbered strip. Cooking sounds in front (foley_first), a light tune under. End on plating. No real brands on packets.",
    ),
    cues: {
      // cooking is the cue; a dish named in passing ("I'm sending you pitha") only leans a little
      en: [[/\b(recipe|cook(ing)?|bake|baking|kitchen|ingredients)\b/i, 3], [/\b(dish|curry|biryani|pitha|halwa|chutney)\b/i, 1]],
      bn: [[/রেসিপি|রান্না|রাঁধ|উপকরণ|চুলায়|মসলা/, 3], [/পিঠা|বিরিয়ানি|ভর্তা|তরকারি|খিচুড়ি|হালুয়া/, 1]],
    },
  },

  kobita: {
    id: "kobita", pri: "P1",
    name: w("কবিতা আবৃত্তি", "Poem recitation"),
    logline: w("একজন আবৃত্তিকার, ধীর ছবি, শব্দগুলো পর্দায় ভেসে ওঠে", "One reciter, slow pictures, the words rising on screen"),
    grammar: {
      sizes: ["wide", "medium", "close", "insert"], moves: ["creep", "crane", "pan", "static"],
      transitions: ["dissolve", "dip", "match"], povs: ["third", "memory"],
      avoid: ["a poem we do not own (only original or public-domain verse, reviewed)", "sacred text as kinetic type (rule 31)", "fast cuts"],
    },
    pacing: { avgShot: [3.5, 6], hookSec: 3, maxHoldSec: 7, reelSec: [20, 45, 70], cutOn: "breath" },
    sound: { music: "sad", mood: "sad", mix: "normal", voice: "reciter", stings: [], foley: ["wind", "rain", "river", "birds"] },
    captions: { style: "kinetic", also: ["quote"], position: "center", font: "anek", type: { unit: "word", layout: "cascade", entrance: "type_on", emphasis: "stress", exit: "fade" } },
    abilities: { core: ["A-5", "A5"], allowed: all("A6", "A7", "A10", "A12", "A-2", "A-4") },
    screens: ["quote_card"],
    tone: { register: "warm", intensityMax: 1 },
    beats: [
      slot("image", 0.15, w("ছবি", "opening image"), ["wide"], ["creep", "crane"], "dip"),
      slot("stanza", 0.6, w("স্তবক", "stanza"), ["wide", "medium", "close"], ["creep", "pan"], "dissolve", { repeat: true }),
      slot("last_line", 0.15, w("শেষ লাইন", "the last line"), ["close", "wide"], ["static", "creep"], "dissolve", { screen: "quote_card" }),
      slot("silence", 0.1, w("নীরবতা", "silence"), ["wide"], ["static"], "dip"),
    ],
    rules: [R_CAPTIONS, { n: 31, say: "sacred text never as kinetic type, particles or effects" }, { n: 21, say: "only original verse or public-domain verse, reviewed; no Nazrul or post-1966 poets without a licence" }, { n: 34, say: "no cloned or famous reciter's voice" }],
    guide: w(
      "কবিতা আবৃত্তি: একটি কণ্ঠ, ধীর ছবি (creep, crane), প্রতিটি শট ৪–৬ সেকেন্ড, দ্রবীভূত কাট। শব্দগুলো আবৃত্তির সঙ্গে সঙ্গে পর্দায় সিঁড়ির মতো লেখা হয় (type track: cascade, type_on), জোর দেওয়া শব্দ বড়। যুক্তাক্ষর কখনো ভাঙে না। শেষ লাইন একা, তারপর নীরবতা। শুধু নিজের লেখা বা অনুমোদিত পুরনো কবিতা।",
      "Poem recitation: one voice, slow pictures (creep, crane), 4–6 s shots, dissolves. The words write themselves on screen as they are spoken, stepping down like stairs (type track: cascade, type_on), stressed words bigger. Conjuncts never split. The last line alone, then silence. Only our own verse or reviewed public-domain verse.",
    ),
    cues: {
      en: [[/\b(poem|poetry|recit\w*|verse|kobita|kabita|stanza|ode|haiku|spoken word)\b/i, 3]],
      bn: [[/কবিতা|আবৃত্তি|ছড়া|পদ্য|স্তবক|কাব্য/, 3]],
    },
  },
};

export const FORMAT_LIST: FormatRecord[] = Object.values(FORMATS);
