/**
 * Grapheme clusters: the smallest pieces of text a viewer sees as one "letter".
 *
 * Bangla must never be cut inside a cluster. A conjunct such as ক্ষ is three code points (ক, hasanta, ষ); a pre-base
 * vowel sign such as ি in কি is typed after the consonant but drawn before it; a reph (র্ before a consonant) is drawn
 * above the next consonant. Cutting any of these shows broken glyphs or dotted circles. Every text animation in the
 * engine (type-on, per-letter pop, write-on masks, caption wrapping) works on the clusters this file returns.
 *
 * Intl.Segmenter does the work. ICU 74+ (Unicode 15.1, rule GB9c) already keeps Bangla conjuncts together; older
 * engines split them after the hasanta, so a small repair pass glues those back. With no Intl.Segmenter at all, a
 * hand-written Bangla-aware splitter takes over. All three paths give the same clusters for Bangla.
 */

const HASANTA = "্";
const ZWJ = "‍";
const ZWNJ = "‌";

/** A Bangla consonant, including the nukta forms and khanda ta. */
function isBnConsonant(ch: string): boolean {
  const c = ch.codePointAt(0) ?? 0;
  return (c >= 0x0995 && c <= 0x09b9) || c === 0x09ce || c === 0x09dc || c === 0x09dd || c === 0x09df || c === 0x09f0 || c === 0x09f1;
}

/** Marks that always attach to the cluster before them: signs, nukta, hasanta, au length mark, joiners, Latin combining marks. */
function isJoiningMark(ch: string): boolean {
  const c = ch.codePointAt(0) ?? 0;
  return (
    (c >= 0x0981 && c <= 0x0983) ||
    c === 0x09bc ||
    (c >= 0x09be && c <= 0x09cd) ||
    c === 0x09d7 ||
    c === 0x09fe ||
    c === 0x200c ||
    c === 0x200d ||
    (c >= 0x0300 && c <= 0x036f) ||
    (c >= 0xfe00 && c <= 0xfe0f)
  );
}

type SegmenterLike = { segment(s: string): Iterable<{ segment: string }> };
let cached: SegmenterLike | null | undefined;

function segmenter(): SegmenterLike | null {
  if (cached !== undefined) return cached;
  try {
    const Ctor = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: string }) => SegmenterLike }).Segmenter;
    cached = Ctor ? new Ctor("bn", { granularity: "grapheme" }) : null;
  } catch {
    cached = null;
  }
  return cached;
}

/** Fallback splitter for engines with no Intl.Segmenter: Bangla-aware, code-point safe for everything else. */
function splitByHand(s: string): string[] {
  const out: string[] = [];
  const cps = Array.from(s);
  for (let i = 0; i < cps.length; i++) {
    const ch = cps[i];
    const prev = out.length ? out[out.length - 1] : "";
    // A mark joins the cluster before it. A consonant after a hasanta (or hasanta + ZWJ) joins it too: that is a
    // conjunct. A ZWNJ after the hasanta asks for a visible hasanta, so the next consonant starts a new cluster.
    const glue =
      prev !== "" &&
      (isJoiningMark(ch) || (isBnConsonant(ch) && (prev.endsWith(HASANTA) || prev.endsWith(HASANTA + ZWJ))));
    if (glue) out[out.length - 1] = prev + ch;
    else out.push(ch);
  }
  return out;
}

/** Repairs an older ICU split: a cluster ending in hasanta (or hasanta + ZWJ) followed by a consonant is one conjunct. */
function repair(parts: string[]): string[] {
  const out: string[] = [];
  for (const p of parts) {
    const prev = out.length ? out[out.length - 1] : "";
    const first = Array.from(p)[0] ?? "";
    if (prev && !prev.endsWith(ZWNJ) && (prev.endsWith(HASANTA) || prev.endsWith(HASANTA + ZWJ)) && isBnConsonant(first)) {
      out[out.length - 1] = prev + p;
    } else out.push(p);
  }
  return out;
}

/** Splits text into grapheme clusters; never breaks a Bangla conjunct, reph or vowel sign. Never throws. */
export function graphemes(text: unknown): string[] {
  if (typeof text !== "string" || text.length === 0) return [];
  const seg = segmenter();
  if (!seg) return splitByHand(text);
  try {
    return repair(Array.from(seg.segment(text), (x) => x.segment));
  } catch {
    return splitByHand(text);
  }
}

/** Number of visible letters (clusters): the unit for "characters per line" and write budgets. */
export function clusterCount(text: unknown): number {
  return graphemes(text).length;
}

/** The first `n` clusters as a string: a type-on prefix that never ends half way through a conjunct. */
export function clusterPrefix(text: unknown, n: number): string {
  const g = graphemes(text);
  const k = Math.max(0, Math.min(g.length, Math.floor(Number.isFinite(n) ? n : 0)));
  return g.slice(0, k).join("");
}

/** True for any Bangla letter, sign or digit in the text. */
export function hasBangla(text: unknown): boolean {
  return typeof text === "string" && /[ঀ-৿]/u.test(text);
}

/** Words split on white space (the caption unit). Bangla has no hyphenation, so a line only breaks between words. */
export function wordsOf(text: unknown): string[] {
  return typeof text === "string" ? text.split(/\s+/u).filter(Boolean) : [];
}

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

/** Latin digits to Bangla digits (prices, dates, clocks in Bangla reels). Other characters pass through. */
export function toBanglaDigits(text: unknown): string {
  return typeof text === "string" ? text.replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]) : "";
}

/** Bangla digits to Latin digits (phone UIs, number plates, jerseys show Latin in real life). */
export function toLatinDigits(text: unknown): string {
  return typeof text === "string" ? text.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d))) : "";
}

/** Exposed for the check script: the repair pass and the no-Segmenter path must agree with ICU on Bangla. */
export const __test = { splitByHand, repair };
