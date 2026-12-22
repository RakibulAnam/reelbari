import type { StyleLook } from "./types";

/** How Flat Cartoon looks and is introduced. Its words for the writers and directors: src/lib/looks/flatCartoon.ts. */
export const flatCartoon: StyleLook = {
  id: "flatCartoon",
  threeD: false,
  hand: "flat",
  ownPaint: false,
  sampleOf: "flatCartoon",
  info: {
    name: "Flat Cartoon",
    nameBn: "ফ্ল্যাট কার্টুন",
    description: "Clean TV-cartoon paint: solid colours and an even dark outline, people with big round eyes in a tidy tiled room or under a painted sky. The AI designs the cast, builds the set and directs every scene.",
    bestFor: "Stories, comedy, tips",
  },
  shelf: { color: "#ffb627", tags: ["2D cartoon", "Clean paint", "Skits"] },
  suits: { story: 2 },
  starters: [
    { bn: "মোবাইল ব্যাংকিংয়ে প্রতারণা থেকে বাঁচার উপায়, দুই বন্ধুর কথোপকথনে", en: "How to avoid mobile banking scams, as a chat between two friends" },
    { bn: "দাদির কাছে শোনা জিনের গল্প", en: "The jinn story grandma used to tell" },
    { bn: "চাকরির প্রথম ইন্টারভিউতে যা যা ভুল হলো", en: "Everything that went wrong at a first job interview" },
  ],
  edit: { ink: "#1f1b2e", paper: "#ffd84d", accent: "#e8433a", stroke: 0, radius: 22, wobble: 0, shade: "#231c2b" },
  visual: { ink: "#2a1d14", paper: "#f4ead8", line: 4 },
  title: { fill: "#ffffff", stroke: "#1c1020", box: { background: "#ff4f6d", border: "8px solid #1c1020", borderRadius: 30, boxShadow: "0 12px 0 rgba(28,16,32,.45)", padding: "18px 40px 24px" }, rotate: -2 },
  overlay: {},
  screen: { style: "flat", ink: "#2a1d14", line: 8, paper: "#f4ead8", light: "#ffffff", dark: "#1f1a2e" },
  comicPage: "#fff4dc",
};
