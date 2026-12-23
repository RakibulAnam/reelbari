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
    description: "Drawn in the back of an exercise book by somebody who draws well: bold ballpoint characters, each with a shape of their own, a few marker colours that never quite stay inside the lines, hatching for shade and night, and the ruled page as the world.",
    bestFor: "Funny and warm stories, explainers, study tips"
  },
  shelf: { color: "#3aa7ff", tags: ["Ballpoint", "Highlighter", "Paper"] },
  suits: { explainer: 1, process: 1, data: 1, fact: 1, ranking: 1, comparison: 1, timeline: 1, map: 1, myth: 1 },
  starters: [
    { bn: "টিফিনের শেষ শিঙাড়াটা কে খেল, তা নিয়ে তিন বন্ধুর তদন্ত", en: "Three friends investigate who ate the last shingara at tiffin" },
    { bn: "পড়া মনে রাখার ৩টি সহজ কৌশল", en: "Three easy ways to remember what you study" },
    { bn: "একটা ছোট্ট বীজ কীভাবে বড় গাছ হলো", en: "How a tiny seed became a big tree" },
    { bn: "টাকা জমানোর ৫০-৩০-২০ নিয়ম", en: "The 50-30-20 rule for saving money" },
  ],
  edit: { ink: "#20307c", paper: "#fbf5e4", accent: "#d23a3a", stroke: 4, radius: 10, wobble: 1, shade: "#1d2a4d" },
  visual: { ink: "#20307c", paper: "#fbf5e4", line: 5, text: "#20307c" },
  title: { fill: "#20307c", under: "#ffdf57", rotate: -2.5 },
  overlay: { ink: "#20307c", card: "#fdf9ec", cardInk: "#20307c", accent: "#d2433a", accent2: "#3f74cf", up: "#3f7f57", down: "#d2433a", land: "#fdf9ec", water: "#d3def7", line: 4, doodle: true, titleFont: "baloo" },
  screen: { style: "ink", ink: "#20307c", line: 4.5, paper: "#fbf5e4", light: "#fbf5e4", dark: "#2b3b86" },
  comicPage: "#fbf5e4",
};
