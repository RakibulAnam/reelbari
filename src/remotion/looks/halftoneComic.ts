import type { StyleLook } from "./types";

/** How Halftone Comic looks and is introduced. Its words for the writers and directors: src/lib/looks/halftoneComic.ts. */
export const halftoneComic: StyleLook = {
  id: "halftoneComic",
  threeD: false,
  hand: "flat",
  ownPaint: true,
  sampleOf: "halftoneComic",
  info: {
    name: "Halftone Comic",
    nameBn: "হাফটোন কমিক",
    description: "A printed comic come alive: heavy brush ink, hard shadows that break into dots, a few loud colours, panels, speed lines and lettered sound words.",
    bestFor: "Action, crime, sci-fi, facts",
  },
  shelf: { color: "#e4002b", tags: ["Comic book", "Bold ink", "Action"] },
  suits: { story: 5, fact: 3, ranking: 3, comparison: 3, data: 3 },
  starters: [
    { bn: "চোর যে শুধু ঘড়ি চুরি করত", en: "The thief who only stole clocks" },
    { bn: "২১০০ সালের ঢাকায় এক রিকশা ধাওয়া", en: "A rickshaw chase in the Dhaka of 2100" },
    { bn: "মহাকাশ নিয়ে ৫টি অবিশ্বাস্য সত্য", en: "Five unbelievable facts about space" },
  ],
  edit: { ink: "#15101c", paper: "#ffe11a", accent: "#e4002b", stroke: 6, radius: 0, wobble: 0, shade: "#15101c" },
  visual: { ink: "#15101c", paper: "#fff8e4", line: 7 },
  title: { fill: "#ffe11a", stroke: "#15101c", box: { background: "#e4002b", border: "9px solid #15101c", borderRadius: 0, boxShadow: "14px 14px 0 #15101c", padding: "14px 40px 20px" }, rotate: -4 },
  overlay: { ink: "#15101c", card: "#fff8e4", cardInk: "#15101c", accent: "#e4002b", accent2: "#0a6fd6", land: "#ffd23f", water: "#8fe3f5", line: 6 },
  screen: { style: "flat", ink: "#15101c", line: 9, paper: "#fff8e4", light: "#ffffff", dark: "#1f0f4c" },
  comicPage: "#fff8e4",
};
