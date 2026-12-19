/**
 * MOUTHS for talking creatures (MASTER §2.8 "mouths"; 09 §1 speech modes): lip-sync from the words themselves, with
 * no audio analysis, so it is deterministic and free. A line is split into syllables (kinetic/flow.ts: Bangla by
 * grapheme clusters, English by vowel groups), laid evenly over the line's time, and each syllable opens the mouth
 * and closes it again. The vowel picks the shape: a wide A (আ, a), a narrow E (ই, এ, i, e), a round O (ও, উ, o, u),
 * a closed M between words. A jaw, a beak, a ghost's hole and a robot's light bar all read the same two numbers.
 */
import { NATURAL_SYL_SEC, syllablesOf } from "../kinetic/flow";

export type MouthShape = "A" | "E" | "O" | "M";
export type MouthNow = { open: number; shape: MouthShape };

const SHUT: MouthNow = { open: 0, shape: "M" };
/** the shape a syllable's vowel makes */
export function vowelShape(syl: string): MouthShape {
  if (/[িীেৈ]/.test(syl)) return "E";
  if (/[োৌুূ]/.test(syl) || /[ওঔউঊ]/.test(syl)) return "O";
  if (/[ইঈএঐ]/.test(syl)) return "E";
  if (/[ঀ-৿]/.test(syl)) return "A"; // আ, া and the inherent vowel
  const v = syl.toLowerCase().match(/[aeiouy]/)?.[0];
  return v === "o" || v === "u" ? "O" : v === "e" || v === "i" || v === "y" ? "E" : v === "a" ? "A" : "M";
}
const WIDTH: Record<MouthShape, number> = { A: 1, O: 0.8, E: 0.6, M: 0.15 };

type Unit = { shape: MouthShape; pause: boolean };
const cache = new Map<string, Unit[]>();
function units(text: string): Unit[] {
  const hit = cache.get(text);
  if (hit) return hit;
  const out: Unit[] = [];
  const words = text.split(/[\s,.;:!?।—–-]+/u).filter(Boolean);
  words.forEach((w, i) => {
    for (const s of syllablesOf(w)) out.push({ shape: vowelShape(s), pause: false });
    if (i < words.length - 1) out.push({ shape: "M", pause: true });
  });
  if (cache.size > 200) cache.clear();
  cache.set(text, out);
  return out;
}

/**
 * How open the mouth is `t` seconds into a line, and its shape. `dur` is how long the line lasts (its audio); without
 * it each syllable takes the natural pace. Silence before, after and between words closes the mouth. Never throws.
 */
export function mouthAt(text: unknown, t: number, dur?: number): MouthNow {
  if (typeof text !== "string" || !text.trim() || !Number.isFinite(t) || t < 0) return SHUT;
  const us = units(text);
  if (!us.length) return SHUT;
  const weight = us.reduce((a, u) => a + (u.pause ? 0.5 : 1), 0);
  const total = typeof dur === "number" && Number.isFinite(dur) && dur > 0 ? dur : weight * NATURAL_SYL_SEC;
  if (t >= total) return SHUT;
  const per = total / weight;
  let at = 0;
  for (const u of us) {
    const len = per * (u.pause ? 0.5 : 1);
    if (t < at + len) {
      if (u.pause) return SHUT;
      const k = (t - at) / len;
      return { open: Math.pow(Math.sin(Math.PI * k), 0.8) * WIDTH[u.shape], shape: u.shape };
    }
    at += len;
  }
  return SHUT;
}

/** the same by frames: a line starting at `start` and (optionally) ending at `end`, at `fps` */
export function mouthAtFrame(text: unknown, frame: number, start = 0, end?: number, fps = 30): MouthNow {
  const f = Number.isFinite(fps) && fps > 0 ? fps : 30;
  const dur = typeof end === "number" && Number.isFinite(end) && end > start ? (end - start) / f : undefined;
  return mouthAt(text, (frame - start) / f, dur);
}
