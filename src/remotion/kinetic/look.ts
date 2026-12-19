/**
 * How a kinetic word (or letter) looks at one moment (MASTER §1.9.5): entrance, emphasis and exit as numbers. No
 * React here; KineticType.tsx draws what this returns.
 *
 *   entrance  pop      scale pop with a small overshoot
 *             fly_in   slides in from the side (alternating sides), a little turn ("slide" reads as fly_in)
 *             type_on  letters appear one grapheme cluster at a time (a conjunct appears whole)
 *             drop     falls from above and bounces once
 *   emphasis  stress   stressed words bigger and in the accent colour, with a punch as they land
 *             beat     every word on screen pulses on the song's beats
 *   exit      fade     fades out
 *             fall     drops away under gravity, turning
 *             particles letters lift off as particles (text/LetterParticles' flight paths)
 * Flash rule (23): no look flashes; opacity only ever ramps.
 */
import { ENTER_SEC, EXIT_SEC } from "./timing";

export const KINETIC_ENTRANCES = ["pop", "fly_in", "type_on", "drop"] as const;
export const KINETIC_EXITS = ["particles", "fall", "fade"] as const;
export type KEntrance = (typeof KINETIC_ENTRANCES)[number];
export type KExit = (typeof KINETIC_EXITS)[number];

export const readEntrance = (v: unknown): KEntrance => (v === "slide" || v === "slide_in" ? "fly_in" : (KINETIC_ENTRANCES as readonly unknown[]).includes(v) ? (v as KEntrance) : "pop");
export const readExit = (v: unknown): KExit => ((KINETIC_EXITS as readonly unknown[]).includes(v) ? (v as KExit) : "fade");

export type UnitLook = {
  opacity: number;
  /** offset in px */
  dx: number;
  dy: number;
  rot: number;
  scale: number;
  /** clusters shown (type_on); Infinity: all */
  reveal: number;
  /** 0..1 through a particle exit (letters drawn apart), undefined otherwise */
  flight?: number;
  /** draw in the accent colour */
  accent: boolean;
  /** 0..1 of the word filled (karaoke) */
  fill: number;
};

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOut = (v: number) => 1 - Math.pow(1 - clamp01(v), 3);
const easeOutBack = (v: number) => { const x = clamp01(v) - 1; return 1 + 2.4 * x * x * x + 1.4 * x * x; };
const bounce = (v: number) => {
  const x = clamp01(v);
  if (x < 0.7) return (x / 0.7) ** 2;
  const k = (x - 0.85) / 0.15;
  return 1 - 0.12 * (1 - k * k);
};

/** type-on speed: a cluster every 45 ms, but the whole word within its spoken time */
export const TYPE_SEC_PER_CLUSTER = 0.045;

export function unitLook(
  u: { t0: number; t1: number; stress: boolean; clusters: string[]; i: number },
  page: { t1: number },
  sec: number,
  o: { entrance: KEntrance; exit: KExit; emphasis?: "stress" | "beat"; size: number; beats?: number[]; karaoke?: boolean; allAtOnce?: boolean },
): UnitLook {
  const look: UnitLook = { opacity: 1, dx: 0, dy: 0, rot: 0, scale: 1, reveal: Infinity, accent: false, fill: 0 };
  const size = o.size;
  const side = u.i % 2 === 0 ? -1 : 1;
  // karaoke: every word is up from the page's start; the fill follows the voice
  const appear = o.allAtOnce ? -Infinity : u.t0;
  if (o.karaoke) look.fill = clamp01((sec - u.t0) / Math.max(0.05, u.t1 - u.t0));

  // entrance
  if (sec < appear) return { ...look, opacity: 0 };
  const pIn = o.allAtOnce ? 1 : (sec - u.t0) / ENTER_SEC;
  if (pIn < 1) {
    switch (o.entrance) {
      case "pop": look.scale = 0.2 + 0.8 * easeOutBack(pIn); look.opacity = clamp01(pIn * 3); break;
      case "fly_in": look.dx = (1 - easeOut(pIn)) * side * size * 4; look.dy = (1 - easeOut(pIn)) * size * 0.6; look.rot = (1 - easeOut(pIn)) * side * -12; look.opacity = clamp01(pIn * 2.5); break;
      case "drop": look.dy = -(1 - bounce(pIn)) * size * 3; look.opacity = clamp01(pIn * 4); break;
      // the first letter fades up over ~70 ms: a letter arriving, never a flash
      case "type_on": look.opacity = clamp01(pIn * 4); break;
    }
  }
  if (o.entrance === "type_on" && !o.allAtOnce) {
    const n = Math.max(1, u.clusters.length);
    const d = Math.min(Math.max(0.12, n * TYPE_SEC_PER_CLUSTER), Math.max(0.12, u.t1 - u.t0));
    look.reveal = Math.min(n, Math.floor(((sec - u.t0) / d) * n) + 1);
    if (look.reveal >= n) look.reveal = Infinity;
  }

  // emphasis
  if (o.emphasis === "stress" && u.stress) {
    look.accent = true;
    // a punch as the stressed word lands
    if (pIn >= 0 && pIn < 1.6) look.scale *= 1 + 0.12 * Math.sin(Math.PI * clamp01(pIn / 1.6));
  }
  if (o.emphasis === "beat" && o.beats?.length) {
    let last = -Infinity;
    for (const b of o.beats) { if (b <= sec) last = b; else break; }
    const since = sec - last;
    if (since >= 0 && since < 0.4) look.scale *= 1 + 0.09 * Math.exp(-since * 9);
    if (u.stress) look.accent = true;
  }

  // exit
  if (sec >= page.t1) {
    const p = clamp01((sec - page.t1) / EXIT_SEC);
    switch (o.exit) {
      case "fade": look.opacity *= 1 - p; break;
      case "fall": look.dy += p * p * size * 7; look.rot += side * p * 28; look.opacity *= 1 - p * p * p; break;
      case "particles": look.flight = p; look.reveal = Infinity; break;
    }
  }
  return look;
}
