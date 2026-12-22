import { flatCartoon } from "./flatCartoon";
import type { StyleLook } from "./types";

/**
 * How Nakshi Kantha looks and is introduced. Everything not written here is still flatCartoon's.
 * Drawn in src/remotion/stage/styles/nakshiKantha.tsx; its words for the writers and directors: src/lib/looks/nakshiKantha.ts.
 */
export const nakshiKantha: StyleLook = {
  ...flatCartoon,
  id: "nakshiKantha",
  info: {
    name: "Nakshi Kantha",
    nameBn: "নকশি কাঁথা",
    description: "The whole picture is embroidered: running stitch, filled threads and folk borders on quilted cloth, with people and places sewn like an old family kantha.",
    bestFor: "Folk tales, love, village life, festivals",
  },
  shelf: { color: "#b3262e", tags: ["Embroidery", "Folk art", "Cloth"] },
  suits: { story: 3, myth: 2, timeline: 3 },
  starters: [
    { bn: "দাদির কাঁথায় সেলাই করা এক গ্রামের গল্প", en: "The village story grandma sewed into her quilt" },
    { bn: "পহেলা বৈশাখের মেলায় হারিয়ে যাওয়া নূপুর", en: "The anklet lost at the Boishakh fair" },
    { bn: "মাঝি আর নদীর প্রেমের গল্প", en: "The boatman who fell in love with the river" },
  ],
  edit: { ...flatCartoon.edit, ink: "#7a1f26", paper: "#f7ecd8", accent: "#b3262e", shade: "#3a1418" },
  visual: { ink: "#7a1f26", paper: "#f7ecd8", line: 5 },
  title: { fill: "#b3262e", box: { background: "#f7ecd8", border: "6px dashed #b3262e", borderRadius: 10, padding: "16px 38px 22px" }, rotate: 0 },
  overlay: { ink: "#7a1f26", card: "#f7ecd8", cardInk: "#7a1f26", accent: "#b3262e", accent2: "#1f4f7a", land: "#ead7ae", water: "#b9cfd6" },
  comicPage: "#f7ecd8",
};
