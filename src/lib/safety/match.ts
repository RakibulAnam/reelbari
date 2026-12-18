/**
 * Finding listed words in Bangla and English text without false alarms inside longer words.
 *
 * `\b` does not work for Bangla (its vowel signs and virama are marks, not letters, to the regex engine), so a
 * term only matches where the characters on both sides are not letters, marks or digits. A Bangla term may carry a
 * case ending ("পেপসির", "পেপসিতে"): the ending is kept when the term is swapped. Latin terms match with or without
 * their spaces, hyphens, dots and apostrophes ("Coca-Cola", "coca cola", "cocacola", "McDonalds").
 */
const EDGE = "[\\p{L}\\p{M}\\p{N}]";
/** Bangla case endings and classifiers a name may carry */
const BN_TAIL = "(?:এর|য়ের|ের|র|কে|তে|তেই|য়|ে|টা|টি|দের|রা|ও|ই)?";
const isBangla = (s: string) => /[ঀ-৿]/.test(s);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function termSource(term: string): string {
  const t = term.normalize("NFC").toLowerCase().trim();
  if (isBangla(t)) return esc(t).replace(/(?:\\-|\s)+/g, "[\\s\\-‌]*");
  // latin: every space, hyphen or dot may be present or not; an apostrophe may be missing
  return t.split("").map((ch) => (/[\s\-.]/.test(ch) ? "[\\s\\-.]*" : ch === "'" || ch === "’" ? "['’]?" : esc(ch))).join("").replace(/(?:\[\\s\\-\.\]\*)+/g, "[\\s\\-.]*");
}

export type Matcher = { re: RegExp; terms: string[] };

/** One regex for a list of terms; the longest terms are tried first so "coca cola zero" beats "coca cola". */
export function matcher(terms: readonly string[]): Matcher {
  const list = [...new Set(terms.map((t) => t.normalize("NFC").toLowerCase().trim()).filter(Boolean))].sort((a, b) => b.length - a.length);
  const bn = list.filter(isBangla).map(termSource), en = list.filter((t) => !isBangla(t)).map(termSource);
  const parts: string[] = [];
  if (bn.length) parts.push(`(?<!${EDGE})(?<bn>${bn.join("|")})(?<tail>${BN_TAIL})(?!${EDGE})`);
  if (en.length) parts.push(`(?<!${EDGE})(?<en>${en.join("|")})(?!${EDGE})`);
  // a regex that can never match when the list is empty
  return { re: new RegExp(parts.length ? parts.join("|") : "(?!)", "giu"), terms: list };
}

export type Hit = { text: string; index: number; tail: string };

/** every listed term found in `s` (case and Unicode form ignored) */
export function findAll(m: Matcher, s: string): Hit[] {
  if (!s) return [];
  const src = s.normalize("NFC");
  const out: Hit[] = [];
  m.re.lastIndex = 0;
  for (const x of src.matchAll(m.re)) {
    const g = x.groups ?? {};
    out.push({ text: g.bn ?? g.en ?? x[0], index: x.index ?? 0, tail: g.tail ?? "" });
  }
  return out;
}

export const has = (m: Matcher, s: string) => findAll(m, s).length > 0;

/** replaces every listed term in `s`; `to` gets the term as written, its case ending is kept after the swap */
export function replaceAll(m: Matcher, s: string, to: (found: string) => string): string {
  if (!s) return s;
  m.re.lastIndex = 0;
  return s.normalize("NFC").replace(m.re, (...args) => {
    const g = (args[args.length - 1] ?? {}) as Record<string, string | undefined>;
    const found = g.bn ?? g.en ?? String(args[0]);
    return to(found) + (g.tail ?? "");
  });
}

/** FNV-1a: a stable small hash, so the same brand always becomes the same made-up name */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

const EN_A = ["Ru", "Mo", "Ka", "Li", "Zo", "Pa", "Tri", "Ne", "Vo", "Sa", "Be", "Do", "Ki", "Lu", "Fa", "Ji"];
const EN_B = ["mo", "lin", "ra", "vex", "tu", "no", "ka", "si", "dor", "pi", "la", "zen"];
const EN_C = ["", "o", "a", "ix", "ly"];
const BN_A = ["রু", "মো", "কা", "লি", "জো", "পা", "নি", "বো", "সা", "বে", "দো", "তি", "কি", "লু", "ফা", "ঝি"];
const BN_B = ["মো", "লিন", "রা", "তু", "নো", "কা", "সি", "দোর", "পি", "লা", "জেন", "বু"];

/**
 * A made-up name for a real one, in the same script: deterministic (the same brand gives the same name in every
 * reel and on every render), never the real name, and never a known listed term.
 */
export function fictional(real: string, avoid?: Matcher): string {
  const bn = isBangla(real);
  for (let salt = 0; salt < 8; salt++) {
    const h = hash(`${real.toLowerCase()}#${salt}`);
    const name = bn ? BN_A[h % BN_A.length] + BN_B[(h >>> 4) % BN_B.length] : EN_A[h % EN_A.length] + EN_B[(h >>> 4) % EN_B.length] + EN_C[(h >>> 8) % EN_C.length];
    if (name.toLowerCase() !== real.toLowerCase() && !(avoid && has(avoid, name))) return name;
  }
  return bn ? "নামহীন" : "Nameless";
}
