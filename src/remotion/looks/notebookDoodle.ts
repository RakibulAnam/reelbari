import type { StyleLook } from "./types";

/** How Notebook Doodle looks and is introduced. Its words for the writers and directors: src/lib/looks/notebookDoodle.ts. */
export const notebookDoodle: StyleLook = {
  id: "notebookDoodle",
  threeD: false,
  hand: "doodle",
  ownPaint: true,
  sampleOf: "notebookDoodle",
  info: {
    name: "Notebook Doodle",
    nameBn: "নোটবুক ডুডল",
    description: "Drawn in the back of an exercise book: blue ballpoint outlines, a swipe of highlighter that never quite stays inside the lines, pen hatching for shade, and the ruled page as the world.",
    bestFor: "Explainers, facts and data, study tips"
  },
  shelf: { color: "#3aa7ff", tags: ["Ballpoint", "Highlighter", "Paper"] },
  suits: { explainer: 1, process: 1, data: 1, fact: 1, ranking: 1, comparison: 1, timeline: 1, map: 1, myth: 1 },
  starters: [
    { bn: "পড়া মনে রাখার ৩টি সহজ কৌশল", en: "Three easy ways to remember what you study" },
    { bn: "একটা ছোট্ট বীজ কীভাবে বড় গাছ হলো", en: "How a tiny seed became a big tree" },
    { bn: "টাকা জমানোর ৫০-৩০-২০ নিয়ম", en: "The 50-30-20 rule for saving money" },
  ],
  edit: { ink: "#22408a", paper: "#fdf8e6", accent: "#d23a3a", stroke: 4, radius: 10, wobble: 1, shade: "#1d2a4d" },
  visual: { ink: "#2f5fc6", paper: "#fbf6ea", line: 5, text: "#1f2f5c" },
  title: { fill: "#23308f", under: "#ffe45c", rotate: -2.5 },
  overlay: { ink: "#23408e", card: "#fdfcf6", cardInk: "#23408e", accent: "#d2433a", accent2: "#23408e", up: "#23408e", down: "#d2433a", land: "#fdfcf6", water: "#e6eefb", line: 4, doodle: true, titleFont: "baloo" },
  screen: { style: "ink", ink: "#2f5fc6", line: 4.5, paper: "#fbf6ea", light: "#fbf6ea", dark: "#1f3f9a" },
  comicPage: "#fdf8e6",
};
