import { flatCartoon } from "./flatCartoon";
import type { StyleLook } from "./types";

/**
 * How Halftone Comic looks and is introduced. Everything not written here is still flatCartoon's.
 * Drawn in src/remotion/stage/styles/halftoneComic.tsx; its words for the writers and directors: src/lib/looks/halftoneComic.ts.
 */
export const halftoneComic: StyleLook = {
  ...flatCartoon,
  id: "halftoneComic",
  info: {
    name: "Halftone Comic",
    nameBn: "হাফটোন কমিক",
    description: "A printed comic come alive: heavy brush ink, hard shadows, a few loud colours in halftone dots, panels, speed lines and sound words.",
    bestFor: "Action, crime, sci-fi, facts",
  },
  shelf: { color: "#e4002b", tags: ["Comic book", "Bold ink", "Action"] },
  suits: { story: 5, fact: 3, ranking: 3, comparison: 3, data: 3 },
  starters: [
    { bn: "চোর যে শুধু ঘড়ি চুরি করত", en: "The thief who only stole clocks" },
    { bn: "২১০০ সালের ঢাকায় এক রিকশা ধাওয়া", en: "A rickshaw chase in the Dhaka of 2100" },
    { bn: "মহাকাশ নিয়ে ৫টি অবিশ্বাস্য সত্য", en: "Five unbelievable facts about space" },
  ],
  edit: { ...flatCartoon.edit, ink: "#0d0d12", paper: "#ffe600", accent: "#e4002b", stroke: 6, radius: 0, shade: "#0d0d12" },
  visual: { ink: "#0d0d12", paper: "#fff7dc", line: 7 },
  title: { fill: "#ffe600", stroke: "#0d0d12", box: { background: "#e4002b", border: "9px solid #0d0d12", borderRadius: 0, boxShadow: "14px 14px 0 #0d0d12", padding: "14px 40px 20px" }, rotate: -4 },
  overlay: { ink: "#0d0d12", card: "#fff7dc", cardInk: "#0d0d12", accent: "#e4002b", accent2: "#0a6fd6", land: "#ffe27a", water: "#7cc7f2", line: 6 },
  comicPage: "#fff7dc",
};
