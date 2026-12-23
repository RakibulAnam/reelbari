import type { StyleLook } from "./types";

/**
 * How Rubber Hose looks and is introduced.
 * Drawn in src/remotion/stage/styles/rubberHose.tsx; its words for the writers and directors: src/lib/looks/rubberHose.ts.
 */
export const rubberHose: StyleLook = {
  id: "rubberHose",
  threeD: false,
  hand: "flat",
  ownPaint: true,
  sampleOf: "rubberHose",
  info: {
    name: "Rubber Hose",
    nameBn: "রাবার হোস",
    description: "The bouncing cartoons of the 1930s: arms and legs like garden hoses, big eyes with a slice cut out, everybody bobbing to the beat before a painted watercolour world, on film that has seen a few shows.",
    bestFor: "Slapstick, animals, music, spooky fun",
  },
  shelf: { color: "#c4432f", tags: ["1930s", "Bouncy", "Old film"] },
  suits: { story: 2, myth: 3 },
  starters: [
    { bn: "অফিসের চেয়ারগুলো রাতে নাচে", en: "The office chairs that dance at night" },
    { bn: "বিড়াল, মাছ আর এক বেসুরো ব্যান্ড", en: "A cat, a fish and a band that cannot keep time" },
    { bn: "ভূতের বাড়িতে প্রথম রাতের পাহারা", en: "First night guarding the haunted house" },
  ],
  edit: { ink: "#211712", paper: "#f6e8c9", accent: "#c4432f", stroke: 6, radius: 44, wobble: 0, shade: "#2a170c" },
  visual: { ink: "#211712", paper: "#f6e8c9", line: 7 },
  title: { fill: "#f6e8c9", stroke: "#211712", box: { background: "#a83a28", border: "8px solid #211712", borderRadius: 70, padding: "16px 52px 24px" }, rotate: -3 },
  overlay: { ink: "#211712", paper: "#f6e8c9", card: "#fbf2dc", cardInk: "#211712", accent: "#c4432f", accent2: "#4f8f88", up: "#5f7d58", down: "#c4432f", muted: "#a89a86", land: "#d8bf8a", water: "#8fa9a0", line: 6 },
  screen: { style: "flat", ink: "#211712", line: 9, paper: "#f6e8c9", light: "#fbf2dc", dark: "#33261d" },
  comicPage: "#f6e8c9",
  fp: { ink: "#211712", ow: 7, paper: "#f6e8c9", ground: "#a3a45c", wall: "#d9c08c" },
};
