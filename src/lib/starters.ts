import type { LAUNCH_TEMPLATES } from "@/remotion/schema";

/**
 * Ready ideas per art style, for people who want a reel but have no idea yet. Picking one fills the
 * text box; the AI still analyses it like anything the user writes. Ideas only: no scripts, names or looks.
 */
type Style = (typeof LAUNCH_TEMPLATES)[number];
export type Starter = { bn: string; en: string };

export const STARTERS: Record<Style, Starter[]> = {
  toonWorld: [
    { bn: "রাখাল ছেলে আর বাঘের গল্প, শেষে একটা শিক্ষা", en: "The shepherd boy who cried wolf, with a lesson at the end" },
    { bn: "গ্রামের পুরোনো বটগাছের নিচে লুকানো রহস্য", en: "A secret hidden under the old banyan tree in the village" },
    { bn: "শহরে প্রথম দিন এক গ্রামের ছেলের মজার বিপদ", en: "A village boy's funny troubles on his first day in Dhaka" },
  ],
  stickman: [
    { bn: "রোজ এক টাকা জমিয়ে এক বছরে কী হয়, দুই বন্ধুর গল্পে", en: "What saving one taka a day does in a year, told by two friends" },
    { bn: "অলস লোকটা যেদিন অ্যালার্ম ছাড়াই উঠল", en: "The day the lazy man woke up without an alarm" },
    { bn: "রাতে একা বাড়ি ফেরার পথে অদ্ভুত আওয়াজ", en: "Strange sounds on the walk home alone at night" },
  ],
  flatCartoon: [
    { bn: "মোবাইল ব্যাংকিংয়ে প্রতারণা থেকে বাঁচার উপায়, দুই বন্ধুর কথোপকথনে", en: "How to avoid mobile banking scams, as a chat between two friends" },
    { bn: "দাদির কাছে শোনা জিনের গল্প", en: "The jinn story grandma used to tell" },
    { bn: "চাকরির প্রথম ইন্টারভিউতে যা যা ভুল হলো", en: "Everything that went wrong at a first job interview" },
  ],
  notebookDoodle: [
    { bn: "পড়া মনে রাখার ৩টি সহজ কৌশল", en: "Three easy ways to remember what you study" },
    { bn: "একটা ছোট্ট বীজ কীভাবে বড় গাছ হলো", en: "How a tiny seed became a big tree" },
    { bn: "টাকা জমানোর ৫০-৩০-২০ নিয়ম", en: "The 50-30-20 rule for saving money" },
  ],
};
