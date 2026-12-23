import type { StyleLook } from "./types";
import { KANTHA_SAMPLE } from "./nakshiKantha.sample";

/**
 * How Nakshi Kantha looks and is introduced. Drawn in src/remotion/stage/styles/nakshiKantha.tsx; its words for the
 * writers and directors: src/lib/looks/nakshiKantha.ts.
 */
const INK = "#33203a", CLOTH = "#fbf3e0", RED = "#b3262e", INDIGO = "#2f4a86";
export const nakshiKantha: StyleLook = {
  id: "nakshiKantha",
  threeD: false,
  hand: "flat",
  ownPaint: true,
  sampleOf: "nakshiKantha",
  sample: KANTHA_SAMPLE,
  info: {
    name: "Nakshi Kantha",
    nameBn: "নকশি কাঁথা",
    description: "The whole picture is embroidered: running stitch, filled threads and folk borders on quilted cloth, with people and places sewn like an old family kantha.",
    bestFor: "Folk tales, love, village life, festivals",
  },
  shelf: { color: RED, tags: ["Embroidery", "Folk art", "Cloth"] },
  suits: { story: 3, myth: 2, timeline: 3 },
  starters: [
    { bn: "দাদির কাঁথায় সেলাই করা এক গ্রামের গল্প", en: "The village story grandma sewed into her quilt" },
    { bn: "পহেলা বৈশাখের মেলায় হারিয়ে যাওয়া নূপুর", en: "The anklet lost at the Boishakh fair" },
    { bn: "মাঝি আর নদীর প্রেমের গল্প", en: "The boatman who fell in love with the river" },
    { bn: "যে মাছ নকশা হয়ে কাঁথায় উঠে এল", en: "The fish that swam into the quilt" },
  ],
  edit: { ink: INK, paper: "#f7ecd8", accent: RED, stroke: 5, radius: 14, wobble: 0, shade: "#3a1a28" },
  visual: { ink: INK, paper: CLOTH, line: 5, text: "#7a1f26" },
  title: { fill: RED, box: { background: CLOTH, border: `6px dashed ${RED}`, borderRadius: 20, padding: "18px 40px 24px", boxShadow: `0 0 0 8px ${CLOTH}, 4px 12px 0 6px rgba(58,26,40,.35)` }, rotate: 0 },
  overlay: { ink: INK, card: CLOTH, cardInk: INK, accent: RED, accent2: INDIGO, up: "#2f7d5b", down: RED, land: "#ead7ae", water: "#b9cfd6", line: 5, titleFont: "baloo" },
  screen: { style: "flat", ink: INK, line: 6, paper: "#f1e5cb", light: CLOTH, dark: INK },
  comicPage: "#f7ecd8",
  fp: { ink: INK, ow: 5, paper: CLOTH, ground: "#b98a56", wall: "#e9cf9c", own: true },
};
