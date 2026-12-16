/**
 * Six characters written by hand in the free design (src/remotion/stage/design.ts → LookSchema), none of which
 * the old fixed menu could express. Used by scripts/look-demo.ts (stills in every art style) and check-stage.ts.
 * Marks are in head units: (0,0) is the middle of the head, x is the way they face, y is down; the eyes are at
 * about (0.12, -0.1) and (0.62, -0.1), the mouth at (0.38, 0.5), the crown at y -1, the chin at y 1.
 */
export const DEMO_LOOKS: Record<string, unknown> = {
  imam: {
    says: "An old imam: white beard, white tupi, long white panjabi, prayer beads in his hand.",
    height: 1, weight: 0.15, skin: "#b98a5e",
    hair: [{ shape: "blob", at: [-0.42, -0.05], size: [1.0, 1.35], color: "#e4e0d8" }],
    face: [
      { shape: "rect", at: [-0.05, -0.93], size: [1.55, 0.5], color: "#f7f4ec" },
      { shape: "blob", at: [0.36, 0.86], size: [1.2, 1.05], color: "#f1eee6" },
      { shape: "line", at: [0.4, 0.33], size: [0.62, 0.11], color: "#e4e0d8" },
    ],
    top: { color: "#f4f0e4", pattern: "plain", length: "knee", sleeves: "long", cut: "straight" },
    bottom: { color: "#dcd6c6", pattern: "plain", length: "ankle", cut: "fitted" },
    shoes: "#5a3b2a",
    extras: [{ on: "handNear", what: "tasbih (prayer beads)", marks: [{ shape: "ring", at: [0, 0.42], size: [0.34, 0.66], color: "#7a4a2a" }] }],
  },
  schoolgirl: {
    says: "A schoolgirl: two braids with red ribbons, white shirt, navy skirt and a navy tie.",
    height: 0.74, weight: -0.2, skin: "#c99368",
    hair: [
      { shape: "blob", at: [0.85, 0.95], size: [0.34, 1.4], color: "#1c1410", behind: true },
      { shape: "blob", at: [-0.1, -0.5], size: [2.1, 1.4], color: "#1c1410" },
      { shape: "blob", at: [-0.72, 1.0], size: [0.36, 1.5], color: "#1c1410" },
    ],
    face: [],
    top: { color: "#ffffff", pattern: "plain", length: "waist", sleeves: "short", cut: "fitted" },
    bottom: { color: "#1f3a8a", pattern: "plain", length: "knee", cut: "flared" },
    shoes: "#1a1a1a",
    extras: [
      { on: "head", what: "red ribbons on the braids", marks: [{ shape: "blob", at: [-0.72, 0.36], size: [0.5, 0.3], color: "#e23b3b" }, { shape: "blob", at: [0.88, 0.36], size: [0.4, 0.26], color: "#e23b3b", behind: true }] },
      { on: "neck", what: "school tie", marks: [{ shape: "rect", at: [0.3, 0.62], size: [0.2, 0.9], color: "#1f3a8a" }, { shape: "blob", at: [0.3, 0.16], size: [0.28, 0.22], color: "#1f3a8a" }] },
    ],
  },
  cricketer: {
    says: "A cricketer: green cap with a peak, green jersey, white pads on the shins, a bat in his hand.",
    height: 1.05, weight: 0, skin: "#a9744f",
    hair: [{ shape: "blob", at: [-0.4, -0.05], size: [1.15, 1.35], color: "#17110d" }],
    face: [
      { shape: "blob", at: [0, -0.72], size: [2.0, 0.95], color: "#0b6b3a" },
      { shape: "rect", at: [0.98, -0.42], size: [0.95, 0.17], color: "#0b6b3a" },
    ],
    top: { color: "#0b6b3a", color2: "#d62828", pattern: "border", length: "waist", sleeves: "short", cut: "straight" },
    bottom: { color: "#0b6b3a", pattern: "plain", length: "ankle", cut: "straight" },
    shoes: "#f4f4f0",
    extras: [
      { on: "feet", what: "batting pads", marks: [{ shape: "rect", at: [-0.16, -1.2], size: [0.5, 1.9], color: "#f4f4f0" }, { shape: "rect", at: [0.2, -1.2], size: [0.5, 1.9], color: "#f4f4f0" }, { shape: "line", at: [0.02, -1.55], size: [0.86, 0.05], color: "#9aa0a6" }] },
      { on: "handNear", what: "cricket bat", marks: [{ shape: "rect", at: [0, 0.1], size: [0.13, 0.7], color: "#30333b" }, { shape: "rect", at: [0, 1.35], size: [0.36, 1.85], color: "#e0b872" }] },
    ],
  },
  puller: {
    says: "A thin rickshaw puller: sleeveless vest, checked lungi, a red gamcha over his neck, moustache.",
    height: 0.97, weight: -0.6, skin: "#8a5a3a",
    hair: [{ shape: "blob", at: [-0.15, -0.58], size: [1.9, 1.05], color: "#1a1410" }],
    face: [{ shape: "line", at: [0.45, 0.33], size: [0.6, 0.12], color: "#1a1410" }],
    top: { color: "#ecebe4", pattern: "plain", length: "waist", sleeves: "none", cut: "fitted" },
    bottom: { color: "#2f6f9f", color2: "#e8eef5", pattern: "checks", length: "ankle", cut: "draped" },
    shoes: "#5b4636",
    extras: [{ on: "neck", what: "gamcha", marks: [{ shape: "rect", at: [0, 0.14], size: [1.3, 0.3], color: "#d23b2e" }, { shape: "rect", at: [0.4, 0.78], size: [0.32, 1.15], color: "#d23b2e", turn: -6 }, { shape: "line", at: [0.4, 1.2], size: [0.3, 0.06], color: "#f6e7c8", turn: -6 }] }],
  },
  doctor: {
    says: "A woman doctor: hair in a bun, glasses, long white coat over teal, a stethoscope round her neck.",
    height: 0.98, weight: 0, skin: "#d2a47c",
    hair: [
      { shape: "blob", at: [-0.9, -0.5], size: [0.72, 0.72], color: "#2a1a12", behind: true },
      { shape: "blob", at: [-0.1, -0.5], size: [2.05, 1.3], color: "#2a1a12" },
    ],
    face: [
      { shape: "ring", at: [0.12, -0.1], size: [0.48, 0.48], color: "#2b2d3a" },
      { shape: "ring", at: [0.62, -0.1], size: [0.46, 0.46], color: "#2b2d3a" },
    ],
    top: { color: "#ffffff", pattern: "plain", length: "knee", sleeves: "long", cut: "straight" },
    bottom: { color: "#2a8c82", pattern: "plain", length: "ankle", cut: "straight" },
    shoes: "#3b2a22",
    extras: [
      { on: "neck", what: "teal dress showing at the collar", marks: [{ shape: "tri", at: [0.04, 0.32], size: [0.42, 0.5], color: "#2a8c82", turn: 180 }] },
      { on: "neck", what: "stethoscope", marks: [{ shape: "ring", at: [0.04, 0.6], size: [0.72, 1.05], color: "#3a3d47" }, { shape: "blob", at: [0.22, 1.16], size: [0.24, 0.24], color: "#b9c0c9" }] },
    ],
  },
  boy: {
    says: "A small heavy boy: spiky hair, striped orange T-shirt, shorts, a pink backpack.",
    height: 0.6, weight: 0.9, skin: "#c08a5e",
    hair: [
      { shape: "blob", at: [-0.1, -0.62], size: [1.9, 0.9], color: "#15100c" },
      { shape: "tri", at: [-0.62, -1.0], size: [0.5, 0.62], color: "#15100c", turn: -28 },
      { shape: "tri", at: [-0.18, -1.14], size: [0.5, 0.66], color: "#15100c", turn: -6 },
      { shape: "tri", at: [0.3, -1.1], size: [0.5, 0.62], color: "#15100c", turn: 16 },
      { shape: "tri", at: [0.7, -0.9], size: [0.46, 0.56], color: "#15100c", turn: 40 },
    ],
    face: [],
    top: { color: "#f28c28", color2: "#ffffff", pattern: "stripes", length: "waist", sleeves: "short", cut: "straight" },
    bottom: { color: "#2e4a7d", pattern: "plain", length: "knee", cut: "straight" },
    shoes: "#e23b3b",
    extras: [
      { on: "back", what: "backpack", marks: [{ shape: "rect", at: [-0.3, 0.15], size: [0.95, 1.45], color: "#d6336c" }] },
      { on: "chest", what: "backpack strap", marks: [{ shape: "line", at: [-0.28, -0.1], size: [1.2, 0.12], color: "#a61e4d", turn: 78 }] },
    ],
  },
};
/** three more everyday looks, to prove the recipes the character designer is told about: a sari with its anchal, a hijab, a field worker */
export const EXTRA_LOOKS: Record<string, unknown> = {
  ma: {
    says: "A mother in a magenta sari with a gold border, the anchal over her shoulder, hair in a bun, a red tip.",
    height: 0.95, weight: 0.25, skin: "#c4915f",
    hair: [{ shape: "blob", at: [-0.88, -0.15], size: [0.7, 0.7], color: "#1c1410", behind: true }, { shape: "blob", at: [-0.1, -0.52], size: [2.05, 1.3], color: "#1c1410" }],
    face: [{ shape: "blob", at: [0.37, -0.38], size: [0.14, 0.14], color: "#c81e4a" }, { shape: "blob", at: [-0.5, 0.4], size: [0.16, 0.16], color: "#f2c94c" }],
    top: { color: "#8e1b3a", pattern: "plain", length: "chest", sleeves: "short", cut: "fitted" },
    bottom: { color: "#d81b60", color2: "#f2c94c", pattern: "border", length: "ankle", cut: "draped" },
    shoes: "#7a4a2a",
    extras: [
      { on: "back", what: "the anchal hanging down her back", marks: [{ shape: "rect", at: [-0.05, 0.55], size: [0.5, 1.7], color: "#d81b60" }, { shape: "line", at: [-0.05, 1.3], size: [0.5, 0.1], color: "#f2c94c" }] },
      { on: "chest", what: "the anchal across the chest", marks: [{ shape: "rect", at: [0.0, 0.1], size: [0.52, 2.0], color: "#d81b60", turn: -34 }, { shape: "line", at: [0.2, 0.2], size: [1.9, 0.08], color: "#f2c94c", turn: 56 }] },
    ],
  },
  apa: {
    says: "A young woman in a teal hijab and a long flowered kameez over a pale salwar.",
    height: 0.96, weight: -0.1, skin: "#d7a77a",
    hair: [],
    face: [{ shape: "blob", at: [0, 0], size: [2.3, 2.36], color: "#2a7f86" }],
    top: { color: "#7e57c2", color2: "#f3e5f5", pattern: "floral", length: "knee", sleeves: "long", cut: "flared" },
    bottom: { color: "#ede7f6", pattern: "plain", length: "ankle", cut: "straight" },
    shoes: "#3b2a22",
    extras: [{ on: "neck", what: "the hijab falling over the shoulders", marks: [{ shape: "blob", at: [0.05, 0.22], size: [1.5, 0.95], color: "#2a7f86" }] }],
  },
  chashi: {
    says: "A farmer: red gamcha tied round his head, black beard, vest, green checked lungi to the knee, a stick.",
    height: 1.02, weight: 0.1, skin: "#7d4f30",
    hair: [{ shape: "blob", at: [-0.2, -0.5], size: [1.8, 1.1], color: "#15100c" }],
    face: [
      { shape: "rect", at: [0, -0.74], size: [2.05, 0.34], color: "#d23b2e" },
      { shape: "blob", at: [0.36, 0.74], size: [1.15, 0.8], color: "#15100c" },
    ],
    top: { color: "#f1efe6", pattern: "plain", length: "waist", sleeves: "none", cut: "straight" },
    bottom: { color: "#2e7d4f", color2: "#f6e7c8", pattern: "checks", length: "knee", cut: "draped" },
    extras: [{ on: "handNear", what: "a bamboo stick", marks: [{ shape: "line", at: [0, 0.4], size: [3.2, 0.12], color: "#b98a4a", turn: 90 }] }],
  },
};
/** what a cheap model might send on a bad day: it must be read, clamped and drawn, never thrown */
export const GARBAGE_LOOK: unknown = {
  says: "x".repeat(900), height: 170, weight: "heavy", skin: "brown",
  hair: [...Array(50)].map((_, i) => ({ shape: i % 2 ? "blob" : "star", at: [i * 3 - 40, "up"], size: [99, 99], color: "black" })),
  face: [{ shape: "blob", at: [0.3, 0], size: [5, 5], color: "#111111" }, { shape: "rect", at: [0.4, -0.1], size: [1.2, 0.5], color: "#000000" }, null, 7, { size: 3 }],
  top: { color: "#12", pattern: "paisley", length: "floor", sleeves: 3, cut: null },
  bottom: "lungi",
  shoes: 12,
  extras: [...Array(20)].map(() => ({ on: "tail", what: 5, marks: [...Array(30)].map(() => ({ shape: "blob", at: [900, -900], size: [-4, 1e9], color: "#ff00ff" })) })),
};
