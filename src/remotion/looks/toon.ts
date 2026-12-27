import type { StyleLook } from "./types";

/**
 * How Toon looks and is introduced. It has an engine of its own (src/remotion/toon): a director's plan drawn whole on one canvas;
 * nothing of the stage, its kits or its cameras. Its words for the script's writer: src/lib/looks/toon.ts; its director: src/lib/toon.
 */
export const toon: StyleLook = {
  id: "toon",
  threeD: false,
  hand: "flat",
  ownPaint: false,
  info: {
    name: "Toon",
    nameBn: "কার্টুন",
    description: "A bright 2D cartoon: people and animals drawn from your story, big eyes, funny faces, and a new picture for every line.",
    bestFor: "Funny stories, village tales, lessons, stories for children",
  },
  shelf: { color: "#f2913a", tags: ["2D", "Funny", "Bright"] },
  suits: { story: 1, myth: 1, fact: 3 },
  starters: [
    { bn: "কিপটে চাচার ঘরে চোর ঢুকলো, আর চোরই লজ্জা পেলো", en: "A thief breaks into the house of the stingiest man in the village" },
    { bn: "ছোট্ট মেয়ে আর ডানা ভাঙা কাক", en: "A little girl and a crow with a broken wing" },
    { bn: "বৃষ্টির রাতে রিকশাওয়ালা আর এক বুড়ো যাত্রী", en: "A rickshaw driver and an old man on a rainy night" },
  ],
  edit: { ink: "#2b1826", paper: "#fff4d6", accent: "#e0302c", stroke: 6, radius: 24, wobble: 0, shade: "#22112a" },
  visual: { ink: "#2b1826", paper: "#fff4d6", line: 6 },
  title: { fill: "#fff4d6", stroke: "#22112a", rotate: -3 },
  overlay: { ink: "#2b1826", paper: "#fff4d6" },
  screen: { style: "toon", ink: "#2b1826", line: 8, paper: "#fff4d6", light: "#ffffff", dark: "#2b1826" },
  comicPage: "#fff4d6",
};
