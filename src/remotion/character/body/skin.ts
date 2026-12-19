/**
 * Skin tones (03 §1.4): a named, realistic ramp. Rules this file keeps:
 *  - a tone never says anything about who is good or bad; nothing in the engine reads it except the painter;
 *  - lighter or darker comes from the scene's light, never from changing the person;
 *  - the default pick for a Bangla reel centres on the medium browns, not the pale end;
 *  - no grey, green or blue people: those are creatures (casting.ts naturalSkin turns them back into people).
 */
export type SkinTone = { name: string; base: string; shadow: string };
export const SKIN_RAMP: readonly SkinTone[] = [
  { name: "very light", base: "#f6d7c3", shadow: "#e3b59c" },
  { name: "light", base: "#ebc09f", shadow: "#d29e7c" },
  { name: "wheatish", base: "#d9a57b", shadow: "#bb835c" },
  { name: "medium", base: "#c68a5e", shadow: "#a56c44" },
  { name: "medium brown", base: "#a86f45", shadow: "#875433" },
  { name: "brown", base: "#8a5634", shadow: "#6b3f24" },
  { name: "dark brown", base: "#683e25", shadow: "#4e2c19" },
  { name: "deep", base: "#4a2b1a", shadow: "#331c10" },
];
/** how often each tone is picked when nobody chose: Bangla reels centre on wheatish to brown; world reels spread wide */
const WEIGHTS = { bd: [0.2, 0.9, 2, 2.4, 2.2, 1.4, 0.7, 0.3], world: [1, 1.2, 1.2, 1.2, 1.2, 1.2, 1, 1] } as const;

/** a tone from a seeded unit number u (0..1), for a region */
export function pickSkin(u: number, region: "bd" | "world" = "bd"): SkinTone {
  const w = WEIGHTS[region], total = w.reduce((a, b) => a + b, 0);
  let x = Math.max(0, Math.min(0.999999, Number.isFinite(u) ? u : 0.5)) * total;
  for (let i = 0; i < w.length; i++) { x -= w[i]; if (x < 0) return SKIN_RAMP[i]; }
  return SKIN_RAMP[3];
}
/** a tone by its name or its index on the ramp; anything else is the ramp's middle */
export function skinNamed(v: string | number | null | undefined): SkinTone {
  if (typeof v === "number" && Number.isFinite(v)) return SKIN_RAMP[Math.max(0, Math.min(SKIN_RAMP.length - 1, Math.round(v)))];
  const s = String(v ?? "").trim().toLowerCase();
  return SKIN_RAMP.find((t) => t.name === s || t.base === s) ?? SKIN_RAMP[3];
}
/** a colour `k` of the way from a to b (hex in, hex out; anything unreadable counts as mid grey) */
export function mixHex(a: string, b: string, k: number): string {
  const p = (h: string) => { const n = /^#[0-9a-f]{6}$/i.test(h) ? parseInt(h.slice(1), 16) : 0x888888; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const A = p(a), B = p(b), t = Math.max(0, Math.min(1, k));
  return `#${A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}
/** the shadow side of any skin (the far arm and leg): the ramp's own shadow when it is a ramp tone, else a darker mix */
export const skinShadow = (hex: string) => SKIN_RAMP.find((t) => t.base === hex.toLowerCase())?.shadow ?? mixHex(hex, "#2a160c", 0.16);
/** lips and cheeks get a warm offset from the base (03 §1.4) */
export const skinWarm = (hex: string) => mixHex(hex, "#c0504a", 0.22);
