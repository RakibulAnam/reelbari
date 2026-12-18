/**
 * Text effects on grapheme clusters (MASTER §1.7.7, A5, T7): pure maths, no React. Given the effects on a piece of
 * text and the time, it says how each cluster looks: which glyph it shows, how far it moved, how big, how opaque.
 * Every effect works on whole clusters, so a conjunct is scrambled, shaken or dropped as one letter, never split.
 *
 * The contract's effects (TextFx in stage/types.ts): scramble, glitch, melt, shuffle, redact, counter, flicker.
 * Three more for titles and kinetic type that the director does not name yet: typewriter, bounce_in, shake.
 *
 * Timing follows the contract: `t` and `d` are shares of the shot (0..1), `rate` is per second. A glitch bursts at
 * most twice a second (the flash rule, linted in contract.ts as well); flicker never drops a letter below 25% so it
 * is a sputter, not a flash. Seeded draws only (seed.ts `rand`), so every render of a frame is the same.
 */
import { rand } from "../stage/seed";
import { TEXT_FX, type TextFx } from "../stage/types";
import type { ClusterBox } from "./measure";

export const KINETIC_FX = [...TEXT_FX, "typewriter", "bounce_in", "shake"] as const;
export type KineticFxKind = (typeof KINETIC_FX)[number];
/** A contract TextFx or one of the extra kinetic kinds; same shape. */
export type KineticFx = { t: number; kind: KineticFxKind; rate?: number; d?: number };

/** How one cluster looks at one moment. Offsets and the bar are in em (multiply by font size). */
export type ClusterLook = {
  glyph: string;
  dx: number;
  dy: number;
  rot: number;
  sx: number;
  sy: number;
  opacity: number;
  /** a redaction bar over the cluster, 0..1 of its width */
  bar: number;
  /** coloured offset copies (glitch), dx in em */
  ghosts: { dx: number; color: string }[];
  /** the cluster drifts to another slot (shuffle): its centre x in layout units, or undefined */
  toX?: number;
  /** a caret after this cluster (typewriter) */
  caret: boolean;
  /** darkening 0..1 (melt) */
  wet: number;
};

const REST: Omit<ClusterLook, "glyph"> = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, opacity: 1, bar: 0, ghosts: [], caret: false, wet: 0 };

/** Effects that hide the text before they start (they bring it on). */
const ENTRANCES = new Set<KineticFxKind>(["typewriter", "bounce_in"]);
const DEFAULT_RATE: Record<KineticFxKind, number> = { scramble: 14, glitch: 2, melt: 1, shuffle: 1, redact: 1, counter: 1, flicker: 7, typewriter: 1, bounce_in: 1, shake: 18 };
const MAX_RATE: Record<KineticFxKind, number> = { scramble: 30, glitch: 2, melt: 1, shuffle: 1, redact: 1, counter: 1, flicker: 10, typewriter: 1, bounce_in: 1, shake: 30 };

const BN_POOL = Array.from("অআইউএওকখগঘচছজঝটঠডঢণতথদধনপফবভমযরলশসহড়য়");
const UP_POOL = Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
const LO_POOL = Array.from("abcdefghijklmnopqrstuvwxyz");
const SIGN_POOL = Array.from("#%&*?!@$+=");
const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (v: number) => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};
const easeOutBack = (v: number) => {
  const x = clamp01(v) - 1;
  return 1 + 2.4 * x * x * x + 1.4 * x * x;
};

/** Reads a lenient list of effects (unknown kinds dropped, numbers clamped, sorted by start). Never throws. */
export function readKineticFx(v: unknown): KineticFx[] {
  if (!Array.isArray(v)) return [];
  const out: KineticFx[] = [];
  for (const f of v.slice(0, 4)) {
    if (!f || typeof f !== "object") continue;
    const r = f as Record<string, unknown>;
    const kind = (KINETIC_FX as readonly string[]).includes(String(r.kind)) ? (r.kind as KineticFxKind) : undefined;
    if (!kind) continue;
    const t = typeof r.t === "number" && Number.isFinite(r.t) ? clamp01(r.t) : 0;
    const fx: KineticFx = { t, kind };
    if (typeof r.rate === "number" && Number.isFinite(r.rate) && r.rate > 0) fx.rate = Math.min(MAX_RATE[kind], r.rate);
    if (typeof r.d === "number" && Number.isFinite(r.d) && r.d > 0) fx.d = Math.min(1, Math.max(0.01, r.d));
    out.push(fx);
  }
  return out.sort((a, b) => a.t - b.t);
}

/** When an effect runs, in seconds of the shot: start, length, and progress 0..1 at `sec` (negative before it). */
export function fxWindow(fx: KineticFx, sec: number, shotSec: number): { start: number; dur: number; p: number } {
  const S = shotSec > 0 && Number.isFinite(shotSec) ? shotSec : 4;
  const start = clamp01(fx.t) * S;
  const dur = Math.max(0.2, (fx.d ?? 0.3) * S);
  const p = Number.isFinite(sec) ? (sec - start) / dur : 1;
  return { start, dur, p };
}

/** A random cluster of the same kind (Bangla letter, upper, lower, digit in the same script, sign). */
function lookalike(g: string, seed: number, salt: string): string {
  const pick = (pool: string[]) => pool[Math.floor(rand(seed, salt) * pool.length) % pool.length];
  if (/[০-৯]/u.test(g)) return BN_DIGITS[Math.floor(rand(seed, salt) * 10) % 10];
  if (/[0-9]/.test(g)) return String(Math.floor(rand(seed, salt) * 10) % 10);
  if (/[ঀ-৿]/u.test(g)) return pick(BN_POOL);
  if (/[A-Z]/.test(g)) return pick(UP_POOL);
  if (/[a-z]/.test(g)) return pick(LO_POOL);
  return /\p{L}/u.test(g) ? pick(UP_POOL) : pick(SIGN_POOL);
}

const isDigit = (g: string) => /^[0-9০-৯]$/u.test(g);

/** Counter: digit runs count up from zero. Returns the glyph a digit cluster shows at progress p. */
function counterGlyph(clusters: ClusterBox[], i: number, p: number): string {
  let a = i;
  while (a > 0 && isDigit(clusters[a - 1].g)) a--;
  let b = i;
  while (b < clusters.length - 1 && isDigit(clusters[b + 1].g)) b++;
  const run = clusters.slice(a, b + 1).map((c) => c.g);
  const bn = run.some((g) => /[০-৯]/u.test(g));
  const target = Number(run.map((g) => (/[০-৯]/u.test(g) ? String(BN_DIGITS.indexOf(g)) : g)).join(""));
  if (!Number.isFinite(target)) return clusters[i].g;
  const value = Math.round(target * ease(p));
  // right-aligned in the run's own slots; empty leading slots show nothing until the number grows into them
  const s = String(value).padStart(run.length, " ");
  const ch = s[i - a] ?? " ";
  return ch === " " ? "" : bn ? BN_DIGITS[Number(ch)] : ch;
}

/** A fixed shuffle of the line's letters for `shuffle` (a derangement where it can be). */
function shuffleTarget(clusters: ClusterBox[], i: number, seed: number): number | undefined {
  const me = clusters[i];
  const mates = clusters.filter((c) => !c.space && c.line === me.line);
  if (mates.length < 2) return undefined;
  const order = mates.map((c, k) => ({ k, r: rand(seed, `shuf${c.i}`) })).sort((x, y) => x.r - y.r).map((o) => o.k);
  // rotate by one so no letter keeps its own slot
  const pos = mates.findIndex((c) => c.i === i);
  const slot = order[(order.indexOf(pos) + 1) % order.length];
  const to = mates[slot];
  return to.x + to.w / 2;
}

/**
 * The look of cluster `i` under all effects at `sec` seconds into a `shotSec`-long shot. Effects combine: offsets
 * add, scales and opacities multiply, the last glyph override wins.
 */
export function clusterLook(fxList: readonly KineticFx[], clusters: ClusterBox[], i: number, sec: number, shotSec: number, seed = 0): ClusterLook {
  const c = clusters[i];
  const look: ClusterLook = { glyph: c?.g ?? "", ...REST, ghosts: [] };
  if (!c || c.space) return look;
  const ink = clusters.filter((k) => !k.space);
  const n = ink.length || 1;
  const rank = Math.max(0, ink.findIndex((k) => k.i === i));

  fxList.forEach((fx, fi) => {
    const { start, dur, p } = fxWindow(fx, sec, shotSec);
    const rate = Math.min(MAX_RATE[fx.kind], fx.rate ?? DEFAULT_RATE[fx.kind]);
    const salt = `${fi}:${i}`;
    if (p < 0) {
      if (ENTRANCES.has(fx.kind)) look.opacity = 0;
      if (fx.kind === "counter" && isDigit(c.g)) look.glyph = counterGlyph(clusters, i, 0);
      return;
    }
    switch (fx.kind) {
      case "scramble": {
        // letters settle left to right; until then each shows a random look-alike that changes `rate` times a second
        const settle = 0.2 + 0.8 * ((rank + 1) / n);
        if (p < settle) look.glyph = lookalike(c.g, seed, `${salt}:${Math.floor(sec * rate)}`);
        break;
      }
      case "glitch": {
        if (p > 1) break;
        // short bursts, at most `rate` (≤ 2) a second, each 0.12 s, placed with a little seeded jitter
        const k = Math.floor((sec - start) * rate);
        const at = start + (k + 0.15 + rand(seed, `gl${fi}:${k}`) * 0.5) / rate;
        if (sec >= at && sec < at + 0.12) {
          const hit = rand(seed, `glh${fi}:${k}:${i}`);
          if (hit < 0.45) look.dx += (rand(seed, `gld${fi}:${k}:${i}`) - 0.5) * 0.3;
          if (hit < 0.12) look.glyph = lookalike(c.g, seed, `glg${fi}:${k}:${i}`);
          look.ghosts.push({ dx: -0.05, color: "#00e5ff" }, { dx: 0.05, color: "#ff2bd6" });
        }
        break;
      }
      case "melt": {
        const q = clamp01((p - rand(seed, `melt${i}`) * 0.35) / 0.65);
        const e = ease(q);
        look.sy *= 1 + e * 1.1;
        look.sx *= 1 - e * 0.15;
        look.dy += e * 0.55;
        look.rot += (rand(seed, `meltr${i}`) - 0.5) * 10 * e;
        look.opacity *= 1 - e * 0.9;
        look.wet = Math.max(look.wet, e);
        break;
      }
      case "shuffle": {
        if (p > 1) break;
        const to = shuffleTarget(clusters, i, seed);
        if (to === undefined) break;
        // out (0..0.35), hold, back home (0.65..1), lifting on an arc so letters pass over each other
        const s = p < 0.35 ? ease(p / 0.35) : p < 0.65 ? 1 : 1 - ease((p - 0.65) / 0.35);
        look.toX = c.x + c.w / 2 + (to - (c.x + c.w / 2)) * s;
        const arc = p < 0.35 ? p / 0.35 : p > 0.65 ? (p - 0.65) / 0.35 : 0;
        look.dy -= Math.sin(Math.PI * arc) * (rank % 2 ? 0.35 : -0.35);
        break;
      }
      case "redact": {
        // a marker bar runs across the words left to right and stays
        look.bar = Math.max(look.bar, clamp01(p * (n + 1.5) - rank));
        break;
      }
      case "counter": {
        if (isDigit(c.g)) look.glyph = counterGlyph(clusters, i, clamp01(p));
        break;
      }
      case "flicker": {
        if (p > 1) break;
        const step = Math.floor(sec * rate);
        const off = rand(seed, `fl${fi}:${step}:${c.word}`) < 0.4 * (1 - p);
        if (off) look.opacity *= 0.25;
        break;
      }
      case "typewriter": {
        const shown = Math.floor(clamp01(p) * n + 1e-6);
        if (rank >= shown) look.opacity = 0;
        // the caret sits after the last typed letter and blinks once the line is done
        const blink = p >= 1 ? Math.floor((sec - start - dur) * 2) % 2 === 0 : true;
        if (rank === Math.max(0, shown - 1) && blink && shown > 0 && p < 1.6) look.caret = true;
        break;
      }
      case "bounce_in": {
        const q = clamp01((p - (rank / n) * 0.6) / 0.4);
        if (q <= 0) {
          look.opacity = 0;
          break;
        }
        look.dy -= (1 - easeOutBack(q)) * 1.2;
        const pop = q < 1 ? 0.6 + 0.4 * easeOutBack(q) : 1;
        look.sx *= pop;
        look.sy *= pop;
        look.opacity *= clamp01(q * 3);
        break;
      }
      case "shake": {
        if (p > 1) break;
        const step = Math.floor(sec * rate);
        const amp = 0.07 * (1 - ease(Math.max(0, (p - 0.75) / 0.25)));
        look.dx += (rand(seed, `shx${step}:${i}`) - 0.5) * 2 * amp;
        look.dy += (rand(seed, `shy${step}:${i}`) - 0.5) * 2 * amp;
        look.rot += (rand(seed, `shr${step}:${i}`) - 0.5) * 8 * (amp / 0.07);
        break;
      }
    }
  });
  return look;
}

/** True while any effect is running or holding a changed state (the renderer then draws cluster by cluster). */
export function fxActive(fxList: readonly KineticFx[], sec: number, shotSec: number): boolean {
  return fxList.some((fx) => {
    const { p } = fxWindow(fx, sec, shotSec);
    if (p < 0) return ENTRANCES.has(fx.kind) || fx.kind === "counter";
    // these hold their end state; the others return to plain text when done
    if (fx.kind === "melt" || fx.kind === "redact") return true;
    if (fx.kind === "typewriter") return p < 1.6;
    return p <= 1;
  });
}

/** Contract effects only (for code that must hand a TextFx back to the stage). */
export function asTextFx(list: readonly KineticFx[]): TextFx[] {
  return list.filter((f): f is TextFx => (TEXT_FX as readonly string[]).includes(f.kind));
}
