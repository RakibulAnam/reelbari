import { Easing, interpolate, random } from "remotion";
import type { Language } from "./schema";

export { FPS, TRIAL_MAX_SEC, trialCapSec, computeTimelineMeta, getDimensions, sceneDurationInFrames } from "./meta";

const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

export function localizeDigits(input: string, language: Language): string {
  if (language !== "bn") return input;
  return input.replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
}

/** Compact number formatting (1.2K, 3.4M) with Bengali numerals when needed. */
export function formatNumber(value: number, language: Language, decimals?: number): string {
  const abs = Math.abs(value);
  let out: string;
  if (abs >= 1_000_000_000) out = `${(value / 1_000_000_000).toFixed(1)}B`;
  else if (abs >= 1_000_000) out = `${(value / 1_000_000).toFixed(1)}M`;
  else if (abs >= 10_000) out = `${(value / 1_000).toFixed(1)}K`;
  else {
    const d = decimals ?? (Number.isInteger(value) ? 0 : 1);
    out = value.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  return localizeDigits(out.replace(".0B", "B").replace(".0M", "M").replace(".0K", "K"), language);
}

export const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
export const easeInOut = Easing.bezier(0.65, 0, 0.35, 1);

export function progress(frame: number, start: number, end: number, easing = easeOut) {
  return interpolate(frame, [start, end], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing,
  });
}

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export function lerp3(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/** Deterministic pseudo random in [min, max) — identical in preview and render. */
export function rand(seed: string | number, min = 0, max = 1) {
  return min + random(seed) * (max - min);
}

export function hexToRgba(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Greedy word wrapping into at most `maxLines` lines of ~`maxChars` characters. */
export function wrapWords(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length > maxChars && current) {
      lines.push(current);
      current = w;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  if (lines.length <= maxLines) return lines;
  const head = lines.slice(0, maxLines - 1);
  head.push(lines.slice(maxLines - 1).join(" "));
  return head;
}

export function isEmphasized(word: string, emphasis: string[]) {
  const clean = word.replace(/[^\p{L}\p{M}\p{N}]/gu, "").toLowerCase();
  return (
    clean.length > 0 &&
    emphasis.some((e) => {
      const ce = e.replace(/[^\p{L}\p{M}\p{N}]/gu, "").toLowerCase();
      return ce.length > 0 && (ce.includes(clean) || clean.includes(ce));
    })
  );
}
