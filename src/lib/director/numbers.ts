/**
 * Narration is read by a TTS voice, so numbers are written as words ("১৯৭১" → "উনিশশো একাত্তর").
 * Headlines keep their digits; only the spoken text changes.
 */

const BN_0_99 =
  "শূন্য এক দুই তিন চার পাঁচ ছয় সাত আট নয় দশ এগারো বারো তেরো চৌদ্দ পনেরো ষোলো সতেরো আঠারো উনিশ বিশ একুশ বাইশ তেইশ চব্বিশ পঁচিশ ছাব্বিশ সাতাশ আটাশ উনত্রিশ ত্রিশ একত্রিশ বত্রিশ তেত্রিশ চৌত্রিশ পঁয়ত্রিশ ছত্রিশ সাঁইত্রিশ আটত্রিশ উনচল্লিশ চল্লিশ একচল্লিশ বিয়াল্লিশ তেতাল্লিশ চুয়াল্লিশ পঁয়তাল্লিশ ছেচল্লিশ সাতচল্লিশ আটচল্লিশ উনপঞ্চাশ পঞ্চাশ একান্ন বাহান্ন তিপ্পান্ন চুয়ান্ন পঞ্চান্ন ছাপ্পান্ন সাতান্ন আটান্ন উনষাট ষাট একষট্টি বাষট্টি তেষট্টি চৌষট্টি পঁয়ষট্টি ছেষট্টি সাতষট্টি আটষট্টি উনসত্তর সত্তর একাত্তর বাহাত্তর তিয়াত্তর চুয়াত্তর পঁচাত্তর ছিয়াত্তর সাতাত্তর আটাত্তর উনআশি আশি একাশি বিরাশি তিরাশি চুরাশি পঁচাশি ছিয়াশি সাতাশি আটাশি উননব্বই নব্বই একানব্বই বিরানব্বই তিরানব্বই চুরানব্বই পঁচানব্বই ছিয়ানব্বই সাতানব্বই আটানব্বই নিরানব্বই".split(
    " ",
  );

/** Bangla words for a whole number, using the South Asian system (হাজার, লাখ, কোটি). */
export function bnNumberWords(n: number): string {
  if (!Number.isFinite(n)) return String(n);
  if (n < 0) return `মাইনাস ${bnNumberWords(-n)}`;
  n = Math.floor(n);
  if (n < 100) return BN_0_99[n];
  const parts: string[] = [];
  const crore = Math.floor(n / 10_000_000);
  if (crore) parts.push(`${bnNumberWords(crore)} কোটি`);
  n %= 10_000_000;
  const lakh = Math.floor(n / 100_000);
  if (lakh) parts.push(`${BN_0_99[lakh]} লাখ`);
  n %= 100_000;
  const thousand = Math.floor(n / 1000);
  if (thousand) parts.push(`${BN_0_99[thousand]} হাজার`);
  n %= 1000;
  const hundred = Math.floor(n / 100);
  if (hundred) parts.push(`${BN_0_99[hundred]}শো`);
  n %= 100;
  if (n) parts.push(BN_0_99[n]);
  return parts.join(" ");
}

/** Years are said in two halves below 2000: ১৯৭১ → উনিশশো একাত্তর. */
function bnYear(n: number) {
  if (n >= 1100 && n < 2000) {
    const rest = n % 100;
    return `${BN_0_99[Math.floor(n / 100)]}শো${rest ? ` ${BN_0_99[rest]}` : ""}`;
  }
  return bnNumberWords(n);
}

const EN_0_19 = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const EN_TENS = "  twenty thirty forty fifty sixty seventy eighty ninety".split(" ");

export function enNumberWords(n: number): string {
  if (n < 0) return `minus ${enNumberWords(-n)}`;
  n = Math.floor(n);
  if (n < 20) return EN_0_19[n];
  if (n < 100) return `${EN_TENS[Math.floor(n / 10)]}${n % 10 ? `-${EN_0_19[n % 10]}` : ""}`;
  if (n < 1000) return `${EN_0_19[Math.floor(n / 100)]} hundred${n % 100 ? ` ${enNumberWords(n % 100)}` : ""}`;
  for (const [size, word] of [
    [1_000_000_000, "billion"],
    [1_000_000, "million"],
    [1000, "thousand"],
  ] as const) {
    if (n >= size) return `${enNumberWords(Math.floor(n / size))} ${word}${n % size ? ` ${enNumberWords(n % size)}` : ""}`;
  }
  return String(n);
}

function enYear(n: number) {
  if (n >= 1100 && n < 2000) return `${enNumberWords(Math.floor(n / 100))} ${n % 100 === 0 ? "hundred" : n % 100 < 10 ? `oh ${enNumberWords(n % 100)}` : enNumberWords(n % 100)}`;
  return enNumberWords(n);
}

const BN_DIGIT = /[০-৯]/g;
const toAscii = (s: string) => s.replace(BN_DIGIT, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)));

/** Replaces every number in spoken text with words, with % and ৳ said out loud. */
export function speakNumbers(text: string, language: "bn" | "en"): string {
  const bn = language === "bn";
  return text.replace(/(?:([৳$])\s?)?([0-9০-৯][0-9০-৯,]*(?:\.[0-9০-৯]+)?)\s?(%|৳|টাকা)?/g, (match, pre: string | undefined, num: string, post: string | undefined) => {
    const ascii = toAscii(num).replace(/,/g, "");
    const value = Number(ascii);
    if (!Number.isFinite(value)) return match;
    const [whole, frac] = ascii.split(".");
    const int = Number(whole);
    const isYear = !frac && whole.length === 4 && int >= 1100 && int <= 2099 && !pre && !post;
    let words = bn ? (isYear ? bnYear(int) : bnNumberWords(int)) : isYear ? enYear(int) : enNumberWords(int);
    if (frac) {
      const digits = frac.split("").map((d) => (bn ? BN_0_99[Number(d)] : EN_0_19[Number(d)]));
      words += bn ? ` দশমিক ${digits.join(" ")}` : ` point ${digits.join(" ")}`;
    }
    const money = pre === "৳" || post === "৳" || post === "টাকা";
    if (money) words += bn ? " টাকা" : " taka";
    else if (pre === "$") words += bn ? " ডলার" : " dollars";
    if (post === "%") words += bn ? " শতাংশ" : " percent";
    const trailing = match.endsWith(" ") ? " " : "";
    return words + trailing;
  });
}
