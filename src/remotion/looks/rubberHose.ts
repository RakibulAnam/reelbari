import { flatCartoon } from "./flatCartoon";
import type { StyleLook } from "./types";

/**
 * How Rubber Hose looks and is introduced. Everything not written here is still flatCartoon's.
 * Drawn in src/remotion/stage/styles/rubberHose.tsx; its words for the writers and directors: src/lib/looks/rubberHose.ts.
 */
export const rubberHose: StyleLook = {
  ...flatCartoon,
  id: "rubberHose",
  info: {
    name: "Rubber Hose",
    nameBn: "রাবার হোস",
    description: "The bouncy black-and-white cartoons of the 1930s: noodle arms, pie-cut eyes, everything dancing to the beat on old film with grain and flicker.",
    bestFor: "Slapstick, animals, music, spooky fun",
  },
  shelf: { color: "#2b2723", tags: ["1930s", "Bouncy", "Old film"] },
  suits: { story: 4 },
  starters: [
    { bn: "অফিসের চেয়ারগুলো রাতে নাচে", en: "The office chairs that dance at night" },
    { bn: "বিড়াল, মাছ আর এক বেসুরো ব্যান্ড", en: "A cat, a fish and a band that cannot keep time" },
    { bn: "ভূতের বাড়িতে প্রথম রাতের পাহারা", en: "First night guarding the haunted house" },
  ],
  edit: { ...flatCartoon.edit, ink: "#1b1815", paper: "#efe6d2", accent: "#1b1815", stroke: 5, shade: "#14110f" },
  visual: { ink: "#1b1815", paper: "#efe6d2", line: 6 },
  title: { fill: "#efe6d2", stroke: "#1b1815", box: { background: "#1b1815", borderRadius: 60, padding: "16px 48px 24px" }, rotate: -3 },
  overlay: { ink: "#1b1815", card: "#efe6d2", cardInk: "#1b1815", accent: "#5a5148", accent2: "#8c8172", up: "#5a5148", down: "#1b1815", muted: "#a79c8a", land: "#d8cdb6", water: "#bdb3a0" },
  comicPage: "#efe6d2",
};
