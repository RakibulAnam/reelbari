import type { Hue } from "./types";

/**
 * Colours for the look kit: palette families by meaning (03 §5.1 lever 3), natural skin tones, hair tones, and
 * the hue reader the distinctness rule uses. Skin never depends on the archetype (rule 9: skin never encodes good
 * or bad); it is drawn from the person's own seed.
 */
export const HAIR = { black: "#1f1612", darkBrown: "#3b2618", brown: "#6b4226", henna: "#a5501e", grey: "#9a9a9a", white: "#ecebe6", blonde: "#c8a25a", auburn: "#7a3420" } as const;

/** the studio's five tones first (so a kit look sits beside a designed one), then a lighter and a deeper one */
export const SKIN_BD = ["#e8b98f", "#d9a77e", "#c98f62", "#b97a50", "#a86f45", "#8a5a3a"];
export const SKIN_WORLD = [...SKIN_BD, "#f1c9a5", "#f5d6bc", "#7a4b32"];

/** palette families, each a few colours nobody confuses (index order is the seeded pick order) */
export const FAMILIES: Record<string, string[]> = {
  /** heroes: warm, saturated (blue, green, yellow, red) */
  warm: ["#2f7fbf", "#2e9e6b", "#f2c81e", "#d64545", "#ef7d22", "#19a0c8"],
  /** heroines and the tender set (rule 37): reds, pinks, marigold */
  tender: ["#d64545", "#e8488a", "#f2a516", "#b0306a", "#ef6f6c", "#8455c7"],
  /** villains: dark with one sharp accent (the accent is chosen apart) */
  dark: ["#23212c", "#3a1f2b", "#2b2d3a", "#4a1d1d", "#1f2a2a"],
  /** the poor and the labouring: faded, dusty */
  faded: ["#8d8577", "#a49a85", "#7f8c8d", "#9b8a6e", "#6f7d6a", "#b0a48f", "#7d6f8a"],
  /** the rich: deep jewel tones, gold beside */
  jewel: ["#7d2b33", "#1f5f4a", "#2c3e8c", "#6b2d6b", "#8a5a00", "#0f5c6e"],
  /** elders: white and cream */
  elder: ["#f4f0e4", "#e9e2cf", "#dcd6c6", "#ecebe6", "#cfc6b0"],
  /** modern youth: brights and denim */
  bright: ["#ff5fa2", "#19b5d8", "#8fd128", "#ffc928", "#9b5cff", "#ff5a36"],
  /** village and tradition: earth, taant, checks */
  earth: ["#b5483a", "#3b6ea5", "#d4a12a", "#4f8f5b", "#7a5aa6", "#c2577f", "#8a6a3a"],
  /** offices and teachers: muted */
  muted: ["#6f8fae", "#8a9a6e", "#a3907a", "#8b7d9b", "#5f7f8f", "#b07a6a"],
  /** soft family colours: mothers, grandmothers at home */
  soft: ["#d98c86", "#7fa8d1", "#8cbf7f", "#e8b46a", "#b98fc4", "#6fb3b0"],
  /** fantasy and the stage: kings, fairies, wizards */
  fable: ["#6a2c91", "#b8860b", "#1f4fa0", "#a1222f", "#127a5e", "#d4a12a"],
};
export type Family = keyof typeof FAMILIES;
/** colours a uniform may be in (generic: no real force's colours are claimed; the colour is a parameter) */
export const UNIFORM = {
  police: ["#2f3e5c", "#6b7a4f", "#b59f6b", "#3b5d7a"],
  army: ["#556b2f", "#4b5320", "#6b6b3a"],
  school: ["#1f3a8a", "#1f6b3a", "#7d2b33", "#3b7dbf", "#4a4a4a"],
  scrubs: ["#7fc8c8", "#8fb5e0", "#7fbf9a"],
  guard: ["#b59f6b", "#3b5d7a"],
} as const;
export const NEUTRAL = { white: "#f7f5ef", cream: "#e9e2cf", black: "#1d1b22", charcoal: "#3b3f52", brownTrouser: "#5a4a3f", denim: "#3b5a7d", khaki: "#b7a57a", gold: "#d4a12a", steel: "#9aa3ad", leather: "#5a3b2a", red: "#c9302c" } as const;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const rgbOf = (hex: string): [number, number, number] => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [128, 128, 128];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const hexOf = (r: number, g: number, b: number) => `#${[r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0")).join("")}`;
/** k < 0 darkens towards black, k > 0 lightens towards white */
export const shade = (hex: string, k: number) => { const [r, g, b] = rgbOf(hex); const f = (v: number) => (k < 0 ? v * (1 + k) : v + (255 - v) * k); return hexOf(f(r), f(g), f(b)); };
export const mix = (a: string, b: string, t: number) => { const x = rgbOf(a), y = rgbOf(b); return hexOf(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t); };
export const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v.trim());

/** The colour family a viewer reads (the distinctness lever): greys and creams by lightness, the rest by hue. */
export function hueOf(hex: string): Hue {
  const [r, g, b] = rgbOf(hex).map((v) => v / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (s < 0.2 || d < 0.1 || (l > 0.8 && d < 0.2)) return l > 0.6 ? "light" : "dark";
  if (l < 0.2) return "dark";
  const h = (mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  // browns are dark, low-saturation oranges and reds
  if (h < 45 && l < 0.42 && s < 0.6) return "brown";
  if (h < 15 || h >= 345) return "red";
  if (h < 40) return "orange";
  if (h < 68) return "yellow";
  if (h < 160) return "green";
  if (h < 195) return "teal";
  if (h < 255) return "blue";
  if (h < 290) return "purple";
  return "pink";
}
