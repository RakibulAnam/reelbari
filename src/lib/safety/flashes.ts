/**
 * The flash analyser behind scripts/lint-flashes.ts (MASTER rules 23–25; 09 §5.3). Pure: it reads frames as RGB
 * bytes (any small size; the linter scales the video down first) and needs no Harding licence.
 *
 * The method follows WCAG 2.3.1 and ITU-R BT.1702:
 *  - each pixel's relative luminance L (sRGB, linearised) is followed over time. A TRANSITION is a change of at
 *    least 0.1 in L against the last extreme, in the opposite direction to the pixel's last transition, where the
 *    darker side is below 0.8. A slow fade is one transition, not many;
 *  - a frame is a general-flash transition when more than 25% of the frame transitions on it at once;
 *  - a FLASH is a pair of opposing transitions, so more than 6 transitions (3 flashes) in any one second fails.
 *    Our own margin (rule 23: at most 2 a second) warns from 5 transitions;
 *  - a saturated red pixel has R/(R+G+B) ≥ 0.8; its red value is (R − G − B) × 320 on linear values, and a red
 *    transition is a change of more than 20 in it. Any red flash over 25% of the frame fails (rule 23: no
 *    full-screen red flashes); a single red transition over 25% warns.
 * Spatial patterns (stripes, checkers) are not analysed yet.
 */
export type FlashVerdict = "pass" | "warn" | "fail";
export type FlashReport = {
  verdict: FlashVerdict;
  frames: number; fps: number;
  /** the most general-flash transitions, and red transitions, in any one-second window */
  maxTransitionsPerSec: number; maxRedTransitionsPerSec: number;
  /** flashes per second at the worst second (transitions / 2) */
  worstFlashesPerSec: number;
  /** the seconds (start times) that broke a rule, with why */
  problems: { at: number; kind: "general" | "red"; transitions: number; verdict: FlashVerdict }[];
};

export const FLASH_LIMITS = { lum: 0.1, dark: 0.8, red: 20, area: 0.25, failTransitions: 7, warnTransitions: 5, redFailTransitions: 2, redWarnTransitions: 1 } as const;

const LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }

/** a per-pixel transition tracker: remembers the last extreme and the direction of the last transition */
class Tracker {
  ref: Float32Array; dir: Int8Array;
  constructor(n: number) { this.ref = new Float32Array(n); this.dir = new Int8Array(n); }
  /** +1 or -1 when pixel p makes a transition up or down with value v, else 0 */
  step(p: number, v: number, th: number, darkLimit: number | null): number {
    const ref = this.ref[p], dir = this.dir[p];
    const dark = (a: number, b: number) => darkLimit === null || Math.min(a, b) < darkLimit;
    // still going the same way as the last transition: the extreme moves on, no new transition
    if ((dir === 1 && v > ref) || (dir === -1 && v < ref)) { this.ref[p] = v; return 0; }
    if (v - ref >= th && dir !== 1 && dark(v, ref)) { this.ref[p] = v; this.dir[p] = 1; return 1; }
    if (ref - v >= th && dir !== -1 && dark(v, ref)) { this.ref[p] = v; this.dir[p] = -1; return -1; }
    return 0;
  }
}

/**
 * Turns per-pixel transitions into frame events. A frame is an event when more than 25% of the frame transitions
 * the SAME way and that way clearly dominates (twice the other): a fast camera move across stripes lightens as
 * much as it darkens and is not a flash. Events only count when they turn direction, as a flash does.
 */
class Events {
  list: number[] = []; private last = 0;
  push(up: number, down: number, n: number) {
    const u = up / n, dn = down / n;
    const dir = u > FLASH_LIMITS.area && u >= 2 * dn ? 1 : dn > FLASH_LIMITS.area && dn >= 2 * u ? -1 : 0;
    const counts = dir !== 0 && dir !== this.last;
    if (counts) this.last = dir;
    this.list.push(counts ? 1 : 0);
  }
}

export class FlashAnalyser {
  private n: number; private lum: Tracker; private red: Tracker; private first = true;
  private gen = new Events(); private reds = new Events();
  constructor(readonly width: number, readonly height: number, readonly fps: number) {
    this.n = width * height; this.lum = new Tracker(this.n); this.red = new Tracker(this.n);
  }
  /** one frame of RGB24 bytes (width × height × 3) */
  push(rgb: Uint8Array) {
    const n = this.n;
    if (rgb.length < n * 3) return;
    let gu = 0, gd = 0, ru = 0, rd = 0;
    for (let p = 0, o = 0; p < n; p++, o += 3) {
      const r = LIN[rgb[o]], g = LIN[rgb[o + 1]], b = LIN[rgb[o + 2]];
      const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const sum = r + g + b;
      const redV = sum > 0 && r / sum >= 0.8 ? Math.max(0, (r - g - b) * 320) : 0;
      if (this.first) { this.lum.ref[p] = L; this.red.ref[p] = redV; continue; }
      const tg = this.lum.step(p, L, FLASH_LIMITS.lum, FLASH_LIMITS.dark);
      if (tg > 0) gu++; else if (tg < 0) gd++;
      const tr = this.red.step(p, redV, FLASH_LIMITS.red, null);
      if (tr > 0) ru++; else if (tr < 0) rd++;
    }
    if (this.first) { this.first = false; return; }
    this.gen.push(gu, gd, n);
    this.reds.push(ru, rd, n);
  }
  report(): FlashReport {
    const w = Math.max(1, Math.round(this.fps));
    const problems: FlashReport["problems"] = [];
    let maxG = 0, maxR = 0, worstVerdict: FlashVerdict = "pass";
    const rank = (v: FlashVerdict) => (v === "fail" ? 2 : v === "warn" ? 1 : 0);
    const scan = (list: number[], kind: "general" | "red", failAt: number, warnAt: number) => {
      let sum = 0, best = 0, lastFlag = -Infinity;
      for (let i = 0; i < list.length; i++) {
        sum += list[i];
        if (i >= w) sum -= list[i - w];
        best = Math.max(best, sum);
        const v: FlashVerdict = sum >= failAt ? "fail" : sum >= warnAt ? "warn" : "pass";
        // one problem per second of video, at most
        if (v !== "pass" && i - lastFlag >= w) { problems.push({ at: Math.max(0, (i - w + 1) / this.fps), kind, transitions: sum, verdict: v }); lastFlag = i; }
        if (rank(v) > rank(worstVerdict)) worstVerdict = v;
      }
      return best;
    };
    maxG = scan(this.gen.list, "general", FLASH_LIMITS.failTransitions, FLASH_LIMITS.warnTransitions);
    maxR = scan(this.reds.list, "red", FLASH_LIMITS.redFailTransitions, FLASH_LIMITS.redWarnTransitions);
    return { verdict: worstVerdict, frames: this.gen.list.length + (this.first ? 0 : 1), fps: this.fps, maxTransitionsPerSec: maxG, maxRedTransitionsPerSec: maxR, worstFlashesPerSec: maxG / 2, problems };
  }
}

/** analyses a list of RGB24 frames in one go */
export function analyseFrames(frames: Uint8Array[], width: number, height: number, fps: number): FlashReport {
  const a = new FlashAnalyser(width, height, fps);
  for (const f of frames) a.push(f);
  return a.report();
}
