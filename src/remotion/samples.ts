import type { SceneTimeline, TemplateId } from "./schema";
import { SceneTimelineSchema } from "./schema";
import { CLAY_SAMPLE } from "./looks/clay.sample";
import { KANTHA_SAMPLE } from "./looks/nakshiKantha.sample";
import { LIGHT_SHADOW_SAMPLE } from "./looks/lightShadow.sample";
import { HALFTONE_COMIC_SAMPLE } from "./looks/halftoneComic.sample";
import { RETRO_SAMPLE } from "./looks/retro3d.sample";
import { RUBBER_SAMPLE } from "./looks/rubberHose.sample";
import TOON_SAMPLE from "./looks/toon.sample.json";
import toon from "./looks/plans/toon.json";
import clay from "./looks/plans/clay.json";
import halftoneComic from "./looks/plans/halftoneComic.json";
import lightShadow from "./looks/plans/lightShadow.json";
import nakshiKantha from "./looks/plans/nakshiKantha.json";
import notebookDoodle from "./looks/plans/notebookDoodle.json";
import retro3d from "./looks/plans/retro3d.json";
import rubberHose from "./looks/plans/rubberHose.json";

const raw: Record<TemplateId, object> = {
  "notebookDoodle": {"title": "রোজ বিশ মিনিট", "language": "bn", "template": "notebookDoodle", "aspectRatio": "9:16", "theme": {"primary": "#2f5fc6", "secondary": "#e8434b", "accent": "#ffd23f", "background": "#fbf6ea"}, "voice": {"provider": "edge", "voiceId": "bn-BD-NabanitaNeural"}, "characters": [{"id": "mina", "name": "মিনা", "gender": "female", "age": "young", "skin": "#e8bf98", "hair": "long", "hairColor": "#3a2a20", "top": "kameez", "topColor": "#ff8a5a", "bottom": "salwar", "bottomColor": "#f2c230", "extras": ["bag"], "build": "slim", "voice": "calm, steady girl"}, {"id": "raju", "name": "রাজু", "gender": "male", "age": "young", "skin": "#c98a5e", "hair": "short", "hairColor": "#2a1a12", "top": "shirt", "topColor": "#5ac46a", "bottom": "pants", "bottomColor": "#5a7ad8", "extras": ["glasses"], "build": "average", "voice": "jokey boy who panics"}], "scenes": [{"headline": "এক মাস বাকি", "speaker": "raju", "emphasis": ["মাস"], "voiceover": "পরীক্ষার এখনো এক মাস বাকি, এখন কে পড়ে!", "place": {"kind": "park", "time": "day"}, "cast": [{"who": "raju", "mood": "laugh", "pose": "idle"}, {"who": "mina", "mood": "think", "pose": "hold"}], "props": [{"id": "ball", "kind": "ball", "at": "hand:raju"}, {"id": "bk", "kind": "book", "at": "hand:mina"}], "actions": [{"who": "raju", "do": "enter-left", "at": 0}, {"who": "raju", "do": "cheer", "at": 0.5}]}, {"headline": "রোজ বিশ মিনিট", "speaker": "mina", "emphasis": ["বিশ"], "voiceover": "আমি রোজ মাত্র বিশ মিনিট পড়ি, এর বেশি না।", "place": {"kind": "home", "time": "night"}, "cast": [{"who": "mina", "mood": "happy", "pose": "type"}], "props": [{"id": "desk", "kind": "desk", "at": "right"}, {"id": "clock", "kind": "clock", "at": "back"}], "cards": [{"kind": "number", "text": "২০ মিনিট", "who": "mina", "at": 0.5}]}, {"headline": "শেষ রাতের পড়া", "speaker": "raju", "emphasis": ["শেষ"], "voiceover": "পরীক্ষার আগের রাতে পুরো বই একসাথে? মাথা ঘুরছে!", "place": {"kind": "home", "time": "night"}, "cast": [{"who": "raju", "mood": "scared", "pose": "scared"}], "props": [{"id": "bks", "kind": "book", "at": "hand:raju", "size": 1.5}], "actions": [{"who": "raju", "do": "fall", "at": 0.55}]}, {"headline": "পরীক্ষার হল", "speaker": "mina", "emphasis": ["সহজ"], "voiceover": "প্রশ্ন দেখে মনে হলো, এ তো সহজ!", "place": {"kind": "classroom", "time": "day"}, "cast": [{"who": "mina", "mood": "excited", "pose": "idle"}, {"who": "raju", "mood": "worried", "pose": "think"}], "props": [{"id": "paper", "kind": "letter", "at": "hand:mina"}], "cards": [{"kind": "icon", "icon": "check", "who": "mina", "at": 0.45}, {"kind": "icon", "icon": "question", "who": "raju", "at": 0.6}]}, {"headline": "অল্প, কিন্তু রোজ", "subtext": "২০ মিনিট × ৩০ দিন = ১০ ঘণ্টা", "emphasis": ["রোজ"], "voiceover": "অল্প অল্প করে রোজ পড়লে, এক মাসে দশ ঘণ্টা হয়ে যায়।", "doodle": "clock"}]},
  clay: CLAY_SAMPLE,
  nakshiKantha: KANTHA_SAMPLE,
  lightShadow: LIGHT_SHADOW_SAMPLE,
  halftoneComic: HALFTONE_COMIC_SAMPLE,
  rubberHose: RUBBER_SAMPLE,
  retro3d: RETRO_SAMPLE,
  toon: TOON_SAMPLE,
};

const PLANS: Record<TemplateId, object> = { clay, halftoneComic, lightShadow, nakshiKantha, notebookDoodle, retro3d, rubberHose, toon };
const all = (plans?: Record<TemplateId, object>) => Object.fromEntries(Object.entries(raw).map(([id, t]) => [id, SceneTimelineSchema.parse({ ...t, ...plans?.[id as TemplateId], template: id })])) as Record<TemplateId, SceneTimeline>;
/** the stories alone, as they are written */
export const SAMPLE_STORIES = all();
/** the stories as the studio staged them (scripts/plan-showcase.ts makes the plans again) */
export const SAMPLE_TIMELINES = all(PLANS);

/**
 * The samples in English, string for string (titles, names, headlines, lines, emphasis words and card text), so an
 * English reel that falls back to its style's sample is spoken and captioned in English, not Bangla.
 */
const EN: Record<string, string> = {
  // the quilt
  "উড়ে যাওয়া পাখি": "The bird that flew away", "দাদি": "Grandma", "পুতুল": "Putul", "দাদির কাঁথা": "Grandma's quilt", "দাদি সারা শীত একটা কাঁথা সেলাই করলেন।": "Grandma stitched one quilt all winter.", "কাঁথা": "quilt", "পাখিটা কোথায়?": "Where is the bird?", "দাদি, কাঁথার লাল পাখিটা কোথায় গেল?": "Grandma, where did the red bird on the quilt go?", "পাখি": "bird", "ওই যে!": "There!", "ওই যে! শেষ ফোঁড়টা দিতে ভুলে গেছি।": "There it is! I forgot the last stitch.", "ওই": "There", "উড়তে দাও": "Let it fly", "থাক দাদি, ও উড়ুক।": "Leave it, Grandma. Let it fly.", "উড়তে": "fly",
  // twenty minutes a day
  "রোজ": "every", "রোজ বিশ মিনিট": "Twenty Minutes a Day", "মিনা": "Mina", "রাজু": "Raju",
  "এক মাস বাকি": "A month to go", "মাস": "month", "পরীক্ষার এখনো এক মাস বাকি, এখন কে পড়ে!": "The exam is a month away, who studies now!",
  "বিশ": "twenty", "আমি রোজ মাত্র বিশ মিনিট পড়ি, এর বেশি না।": "I study just twenty minutes every day, no more.", "২০ মিনিট": "20 minutes",
  "শেষ রাতের পড়া": "The night before", "শেষ": "whole", "পরীক্ষার আগের রাতে পুরো বই একসাথে? মাথা ঘুরছে!": "The whole book the night before the exam? My head is spinning!",
  "পরীক্ষার হল": "The exam hall", "সহজ": "easy", "প্রশ্ন দেখে মনে হলো, এ তো সহজ!": "One look at the questions: this is easy!",
  "অল্প, কিন্তু রোজ": "A little, every day", "২০ মিনিট × ৩০ দিন = ১০ ঘণ্টা": "20 min × 30 days = 10 hours",
  "অল্প অল্প করে রোজ পড়লে, এক মাসে দশ ঘণ্টা হয়ে যায়।": "A little every day adds up to ten hours in a month.",
  // the rice thief
  "ভাতচোর": "The Rice Thief", "রন্টু": "Rontu", "প্রতি রাতে ভাত কম": "Less rice every night", "ভাত": "rice", "প্রতি রাতে দাদির হাঁড়ি থেকে ভাত কমে যায়।": "Every night, rice goes missing from Grandma's pot.",
  "আজ ধরবই": "Tonight I'll catch them", "ধরবই": "catch", "আজ ভাতচোরকে আমি ধরবই!": "Tonight I will catch that rice thief!", "চোর কে?": "Who is the thief?", "চোর": "thief", "দাদি, আমি তো শুধু আওয়াজ শুনে আসলাম!": "Grandma, I only came because I heard a noise!",
  "একটু মাছ": "A little fish", "মাছ": "fish", "ভাতটা ভালোই, সাথে একটু মাছ হলে জমত।": "The rice is fine. A little fish with it would be better.",
  // the last ferry
  "শেষ খেয়া": "The Last Ferry", "মাঝি": "Boatman", "মেয়েটি": "The girl", "মাঝরাতের ঘাট": "The landing at midnight", "মাঝরাতের": "midnight", "মাঝরাতে ঘাটে এসে দাঁড়াল একটা মেয়ে।": "At midnight a girl came and stood at the landing.",
  "ওপারে যাব": "To the other side", "ওপারে": "side", "চাচা, আমাকে ওপারে নামিয়ে দেবেন?": "Uncle, will you take me to the other side?", "ছায়া কই?": "Where is your shadow?", "ছায়া": "shadow", "এ কী! তোমার তো ছায়াই পড়ে না!": "What is this! You have no shadow!",
  "আপনারও না": "Neither do you", "আপনারও": "Neither", "আপনারও তো পড়ে না, চাচা।": "Neither do you, uncle.",
  // the clock thief
  "ঘড়িচোর": "The Clock Thief", "টুনি": "Tuni", "গনি": "Goni", "রোজ একটা ঘড়ি": "A clock every night", "ঘড়ি": "clock", "রোজ রাতে এই পাড়া থেকে একটা করে ঘড়ি চুরি যায়।": "Every night, one clock is stolen from this neighbourhood.",
  "থামো!": "Stop!", "থামো": "Stop", "থামো! ঘড়িটা এখনই রাখো!": "Stop! Put that clock down right now!", "সাইকেলে পালানো": "Away by bicycle", "সাইকেল": "bicycle", "ধরতে পারলে ধরো! আমি চললাম!": "Catch me if you can! I'm off!",
  "আসল কারণ": "The real reason", "দেরি": "late", "আমার যে রোজ অফিসে দেরি হয়ে যায়!": "But I'm late for the office every single day!",
  // the last cup of tea
  "শেষ কাপ চা": "The Last Cup of Tea", "মোতালেব": "Motaleb", "রুমি": "Rumi", "মোতালেবের কেটলিতে আর এক কাপ চা আছে।": "There is one cup of tea left in Motaleb's kettle.", "ওটা আমার!": "That's mine!", "আমার": "mine", "শেষ কাপটা আমার! আমি আগে আসছি!": "The last cup is mine! I was here first!",
  "লাইন কোথায়?": "Where is the queue?", "লাইন": "queue", "লাইন তো ওই ছাগলটার পিছনে, আপা।": "The queue is behind that goat, ma'am.", "চিনি কম": "Less sugar", "চিনি": "sugar", "আমারটায় চিনি একটু কম দিবেন।": "A little less sugar in mine, please.",
  // level eight
  "আট নম্বর লেভেল": "Level Eight", "নানা": "Grandpa", "রাফি": "Rafi", "রাত তিনটা": "Three in the morning", "তিনটায়": "three", "রাত তিনটায় পুরনো গেমটা নিজে নিজেই চালু হলো।": "At three in the morning the old game switched itself on.",
  "এ তো আমাদের ঘর!": "That's our room!", "আমাদের": "our", "নানা! টিভির ভেতরে তো আমাদের এই ঘরটাই!": "Grandpa! That's our own room inside the TV!", "আট": "eight", "কতবার বলেছি, আট নম্বর লেভেলে যাবি না!": "How often have I told you, never go to level eight!",
  "হাত নাড়": "Wave", "খেলছে": "playing", "এখন কেউ আমাদের নিয়ে খেলছে। হাসিমুখে হাত নাড়।": "Now somebody is playing us. Smile and wave.",
};

const BANGLA = /[ঀ-৿]/;
function toEnglish(v: unknown): unknown {
  if (typeof v === "string") return BANGLA.test(v) ? (EN[v] ?? v) : v;
  if (Array.isArray(v)) return v.map(toEnglish);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "voiceId" ? x : toEnglish(x)]));
  return v;
}

/** The style's sample story in the reel's language, for a new reel to borrow from: never its staging (the English version uses an English voice). */
export function sampleFor(template: TemplateId, language: "bn" | "en"): SceneTimeline {
  if (language !== "en") return SAMPLE_STORIES[template];
  const t = toEnglish(SAMPLE_STORIES[template]) as SceneTimeline;
  return { ...t, language: "en", voice: { ...t.voice, voiceId: /Nabanita/.test(t.voice.voiceId) ? "en-US-AriaNeural" : "en-US-GuyNeural" } };
}
