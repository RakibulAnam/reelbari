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
  const rest = n % 100;
  if (n >= 2000 && n < 2010) return enNumberWords(n);
  if (n >= 1100 && n < 2100) return `${enNumberWords(Math.floor(n / 100))} ${rest === 0 ? "hundred" : rest < 10 ? `oh ${enNumberWords(rest)}` : enNumberWords(rest)}`;
  return enNumberWords(n);
}

const BN_DIGIT = /[০-৯]/g;
const toAscii = (s: string) => s.replace(BN_DIGIT, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)));

// ───────────── English: figures the way a person says them ─────────────

const EN_ORDINAL: Record<string, string> = { one: "first", two: "second", three: "third", five: "fifth", eight: "eighth", nine: "ninth", twelve: "twelfth" };
/** 42 → "forty-second" */
export function enOrdinal(n: number): string {
  return enNumberWords(n).replace(/[a-z]+$/, (w) => EN_ORDINAL[w] ?? (w.endsWith("y") ? `${w.slice(0, -1)}ieth` : `${w}th`));
}
const digitByDigit = (d: string) => d.replace(/\D/g, "").split("").map((x) => EN_0_19[Number(x)]).join(" ");
const asInt = (d: string) => Number(d.replace(/,/g, ""));
/** a plain figure: 1,500 or 3.5 */
const figure = (d: string) => { const [w, f] = d.replace(/,/g, "").split("."); return `${enNumberWords(Number(w || 0))}${f ? ` point ${digitByDigit(f)}` : ""}`; };
/** a number that is a name (a room, a bus, a flight): 101 "one oh one", 212 "two twelve", 1408 "fourteen oh eight" */
function enLabel(d: string): string {
  if (d.length < 3 || d.length > 4 || /^0|00$/.test(d)) return /^0/.test(d) ? digitByDigit(d) : enNumberWords(Number(d));
  const rest = Number(d.slice(-2));
  return `${enNumberWords(Number(d.slice(0, -2)))} ${rest < 10 ? `oh ${EN_0_19[rest]}` : enNumberWords(rest)}`;
}
const decade = (n: number) => enNumberWords(n).replace(/y$/, "ies").replace(/ten$/, "tens");
const MONTHS = "January February March April May June July August September October November December".split(" ");
const MONTH = `(?:${MONTHS.join("|")}|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)`;
/** sign → one, many, the small coin */
const EN_MONEY: Record<string, [string, string, string, string]> = { $: ["dollar", "dollars", "cent", "cents"], "£": ["pound", "pounds", "penny", "pence"], "€": ["euro", "euros", "cent", "cents"], "৳": ["taka", "taka", "poisha", "poisha"], "₦": ["naira", "naira", "kobo", "kobo"], "₹": ["rupee", "rupees", "paisa", "paise"], "¥": ["yen", "yen", "sen", "sen"] };
const SIZES: Record<string, string> = { k: "thousand", m: "million", mn: "million", b: "billion", bn: "billion", thousand: "thousand", million: "million", billion: "billion", trillion: "trillion", hundred: "hundred" };
const EN_UNITS: Record<string, [string, string]> = { km: ["kilometre", "kilometres"], kg: ["kilo", "kilos"], g: ["gram", "grams"], cm: ["centimetre", "centimetres"], mm: ["millimetre", "millimetres"], ml: ["millilitre", "millilitres"], ft: ["foot", "feet"], lb: ["pound", "pounds"], lbs: ["pound", "pounds"], oz: ["ounce", "ounces"], mph: ["mile an hour", "miles an hour"], "km/h": ["kilometre an hour", "kilometres an hour"], kph: ["kilometre an hour", "kilometres an hour"], gb: ["gigabyte", "gigabytes"], mb: ["megabyte", "megabytes"], hrs: ["hour", "hours"], mins: ["minute", "minutes"], secs: ["second", "seconds"] };
const NUM = "\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?";
const rx = (source: string, flags = "g") => new RegExp(source, flags);
/** things are counted here ("2050 people"), so it is no year */
const COUNTED = "(?=\\s(?:[a-z]+s|people|men|women|children)\\b)";

function enMoney(sign: string, num: string, size: string | undefined): string {
  const [one, many, coin, coins] = EN_MONEY[sign], [w, f] = num.replace(/,/g, "").split("."), whole = Number(w);
  if (size) return `${figure(num)} ${SIZES[size.toLowerCase()]} ${many}`;
  if (f?.length !== 2) return f ? `${figure(num)} ${many}` : `${enNumberWords(whole)} ${whole === 1 ? one : many}`;
  const small = Number(f), tail = small < 10 ? `and ${enNumberWords(small)} ${small === 1 ? coin : coins}` : enNumberWords(small);
  if (!whole) return `${enNumberWords(small)} ${small === 1 ? coin : coins}`;
  return `${enNumberWords(whole)} ${whole === 1 ? one : many}${small ? ` ${tail}` : ""}`;
}

/** The order matters: the most particular way of writing a number is read first, what is left is a plain figure. */
const EN_RULES: [RegExp, (...m: string[]) => string][] = [
  // money: "$20-30", "$1.5 million", "a $5 bill", "£3.50"
  [rx(`([$£€৳₦₹¥])\\s?(${NUM})\\s?[-–—]\\s?[$£€৳₦₹¥]?(${NUM})(?![\\d,]*\\d)`), (_, s, a, b) => `${figure(a)} to ${figure(b)} ${EN_MONEY[s][1]}`],
  [rx(`([$£€৳₦₹¥])\\s?(${NUM})(?=[\\s-](?:bill|note|coin)\\b)`), (_, s, a) => `${figure(a)} ${EN_MONEY[s][0]}`],
  [rx(`([$£€৳₦₹¥])\\s?(${NUM})(?:\\s?(k|m|mn|bn|b|thousand|million|billion|trillion|hundred)\\b)?`, "gi"), (_, s, a, z) => enMoney(s, a, z)],
  [rx(`(${NUM})\\s?([£€৳₦₹])`), (_, a, s) => enMoney(s, a, undefined)],
  // telephone numbers, one figure at a time
  [/\+?\d{1,4}(?:[-. ]\d{2,4}){2,}(?!\d)|\b\d{3}-\d{4}\b/g, (m) => digitByDigit(m)],
  [/\b(call|calls|called|calling|dial|dials|dialled|dialed|dialling|dialing|ring|rang|phone|phoned)(\s+)(\d{3,})\b/gi, (_, v, gap, d) => `${v}${gap}${digitByDigit(d)}`],
  [rx("\\b911\\b(?!\\s[a-z]+s\\b)"), () => "nine one one"],
  // five foot ten
  [/\b(\d)['’′]\s?(\d{1,2})(?:["”″]|['’′]{2})?(?!\d)/g, (_, a, b) => `${EN_0_19[Number(a)]} foot${Number(b) ? ` ${enNumberWords(Number(b))}` : ""}`],
  // the clock
  [/\b(\d{1,2}):([0-5]\d)(?!\d)(\s?[ap]\.?m\b)?/gi, (_, h, m, half) => `${enNumberWords(Number(h))}${m === "00" ? (half || Number(h) > 12 || Number(h) === 0 ? (half ? "" : " hundred") : " o'clock") : Number(m) < 10 ? ` oh ${EN_0_19[Number(m)]}` : ` ${enNumberWords(Number(m))}`}${half ? ` ${half.trim()}` : ""}`],
  [/\b(\d{1,2})\s?([ap]\.?m)\b/gi, (_, h, half) => `${enNumberWords(Number(h))} ${half}`],
  // dates
  [/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g, (_, a, b, y) => { const x = Number(a), z = Number(b), year = enYear(Number(y)); return x > 12 && z >= 1 && z <= 12 ? `the ${enOrdinal(x)} of ${MONTHS[z - 1]} ${year}` : z > 12 && x >= 1 && x <= 12 ? `${MONTHS[x - 1]} ${enOrdinal(z)} ${year}` : `${enNumberWords(x)} ${enNumberWords(z)} ${year}`; }],
  [rx(`\\b(${MONTH}\\.?\\s)(\\d{1,2})(?![\\d:]|st\\b|nd\\b|rd\\b|th\\b|\\s[a-z]+s\\b)`), (_, m, d) => `${m}${enOrdinal(Number(d))}`],
  [rx(`(\\bthe\\s)?\\b(\\d{1,2})(?=\\s${MONTH}\\b)`, "gi"), (_, the, d) => `${the ?? "the "}${enOrdinal(Number(d))} of`],
  [/\b(\d{1,3}(?:,\d{3})+|\d+)(?:st|nd|rd|th)\b/gi, (_, d) => enOrdinal(asInt(d))],
  // the nineteen nineties, the eighties
  [/\b(1[1-9]|20)(\d)0['’]?s\b/g, (_, c, d) => (c === "20" && d === "0" ? "two thousands" : `${enNumberWords(Number(c))} ${d === "0" ? "hundreds" : d === "1" ? "tens" : decade(Number(d) * 10)}`)],
  [/['’]?\b([2-9])0['’]?s\b/g, (_, d) => decade(Number(d) * 10)],
  [/\b(100|1000)s\b/g, (_, n) => (n === "100" ? "hundreds" : "thousands")],
  // a room, a bus, a flight
  [/\b(rooms?|flat|apartment|apt\.?|suite|unit|bus|route|flight|gate|highway|interstate|cell|ward|locker|boeing|area code|extension)(\s+)(\d{3,4})\b/gi, (_, w, gap, d) => `${w}${gap}${enLabel(d)}`],
  [/(^|[^\w&])#\s?(\d+)/g, (_, a, d) => `${a}number ${enNumberWords(Number(d))}`],
  [/\bNo\.\s?(\d+)(?!\s[a-z]+s\b)/g, (_, d) => `number ${enNumberWords(Number(d))}`],
  // parts and odds
  [/\b24\/7\b/g, () => "twenty-four seven"], [/\b50[/-]50\b/g, () => "fifty-fifty"], [/\b9\/11\b/g, () => "nine eleven"],
  [/\b(\d+)\/(\d+)\b/g, (_, a, b) => { const x = Number(a), y = Number(b), many = x === 1 ? "" : "s"; return y === 2 ? (x === 1 ? "one half" : `${enNumberWords(x)} halves`) : y === 4 ? `${enNumberWords(x)} quarter${many}` : x < y && y < 10 ? `${enNumberWords(x)} ${enOrdinal(y)}${many}` : `${enNumberWords(x)} out of ${enNumberWords(y)}`; }],
  [/(\d+)?\s?([½¼¾])/g, (_, w, f) => { const part = { "½": "a half", "¼": "a quarter", "¾": "three quarters" }[f]!; return w ? `${enNumberWords(Number(w))} and ${part}` : part; }],
  // a score, then a range
  [/\b(won|win|wins|lost|lose|beat(?: \w+)?|scored?(?: is| was)?|led|leading|lead|drew|finished|tied|final)(\s+)(\d{1,3})\s?[-–]\s?(\d{1,3})\b/gi, (_, v, gap, a, b) => `${v}${gap}${enNumberWords(Number(a))} ${enNumberWords(Number(b))}`],
  [rx(`(?<![\\d-])\\b(1[1-9]\\d\\d|20\\d\\d)\\s?[-–—]\\s?(1[1-9]\\d\\d|20\\d\\d)\\b(?!-)`), (_, a, b) => `${enYear(Number(a))} to ${enYear(Number(b))}`],
  [rx(`(?<![\\d-])\\b(${NUM})\\s?[-–—]\\s?(${NUM})(?![\\d-])`), (_, a, b) => `${figure(a)} to ${figure(b)}`],
  // measures and sizes
  [rx(`(${NUM})\\s?°\\s?([CF])?\\b`), (_, a, u) => `${figure(a)} ${a === "1" ? "degree" : "degrees"}${u ? (u === "C" ? " Celsius" : " Fahrenheit") : ""}`], [rx(`(${NUM})\\s?°`), (_, a) => `${figure(a)} degrees`],
  [rx(`(${NUM})\\s?%`), (_, a) => `${figure(a)} percent`],
  [rx(`\\b(${NUM})\\s?(km\\/h|kph|km|kg|g|cm|mm|ml|ft|lbs?|oz|mph|GB|MB|hrs|mins|secs)\\b`), (_, a, u) => `${figure(a)} ${EN_UNITS[u.toLowerCase()][a === "1" ? 0 : 1]}`],
  [/\b([48])K\b(?=\s(?:video|tv|screen|camera|display|resolution|monitor)\b)|(?<=\bin )([48])K\b/gi, (_, a, b) => `${EN_0_19[Number(a ?? b)]} K`],
  [/\b(\d+)K\b(?=\s(?:run|race|walk)\b)/g, (_, a) => `${enNumberWords(Number(a))} K`],
  [rx(`\\b(${NUM})(k|M|K|bn)\\b`), (_, a, z) => `${figure(a)} ${SIZES[z.toLowerCase()]}`],
  [rx(`(^|\\s)[-−](${NUM})\\b`), (_, a, b) => `${a}minus ${figure(b)}`],
  // a year, unless things are counted; a figure written with a nought in front, or far too long, is a number that is read out
  [rx(`(?<![\\d.,])(\\b(?:in|since|by|until|from|the|year|of|before|after|during)\\s)(1[1-9]\\d\\d|20\\d\\d)\\b(?![.,]\\d)`, "gi"), (_, w, y) => `${w}${enYear(Number(y))}`],
  [rx(`(?<![\\d.,])\\b(1[1-9]\\d\\d|20\\d\\d)\\b(?![.,]\\d)${COUNTED}`), (_, y) => enNumberWords(Number(y))],
  [rx("(?<![\\d.,])\\b(1[1-9]\\d\\d|20\\d\\d)\\b(?![.,]\\d)"), (_, y) => enYear(Number(y))],
  [/(?<![\d.,])0\d+(?![\d.,]*\d)|(?<![\d.,])\d{7,}(?<!000)(?![\d.,]*\d)/g, (m) => digitByDigit(m)],
  [rx(NUM), (m) => figure(m)],
];

/**
 * English figures as they are said: "$3.50" three dollars fifty, "3:45" three forty-five, "42nd" forty-second. Only the
 * voice gets these words; a caption keeps what the customer wrote.
 */
function speakEnglish(text: string): string {
  let t = toAscii(text);
  if (!/[\d½¼¾]/.test(t)) return text;
  // a figure inside a word ("MP3", "B2B") is said apart from its letters
  t = t.replace(/(?<=\p{L})(?=\d)|(?<=\p{L}\d+)(?=\p{L})|(?<=\d)(?=(?!(?:st|nd|rd|th|s|k|m|mn|bn|b|am|pm|a\.m|p\.m|km|kph|kg|g|cm|mm|ml|ft|lbs?|oz|mph|gb|mb|hrs|mins|secs)\b)\p{L})/giu, " ");
  for (const [re, say] of EN_RULES) t = t.replace(re, (...m) => say(...(m as string[])));
  return t;
}

/** Replaces every number in spoken text with words, with % and ৳ said out loud. */
export function speakNumbers(text: string, language: "bn" | "en"): string {
  if (language === "en") return speakEnglish(text);
  return text.replace(/(?:([৳$])\s?)?([0-9০-৯][0-9০-৯,]*(?:\.[0-9০-৯]+)?)\s?(%|৳|টাকা)?/g, (match, pre: string | undefined, num: string, post: string | undefined) => {
    const ascii = toAscii(num).replace(/,/g, "");
    const value = Number(ascii);
    if (!Number.isFinite(value)) return match;
    const [whole, frac] = ascii.split(".");
    const int = Number(whole);
    const isYear = !frac && whole.length === 4 && int >= 1100 && int <= 2099 && !pre && !post;
    let words = isYear ? bnYear(int) : bnNumberWords(int);
    if (frac) {
      words += ` দশমিক ${frac.split("").map((d) => BN_0_99[Number(d)]).join(" ")}`;
    }
    const money = pre === "৳" || post === "৳" || post === "টাকা";
    if (money) words += " টাকা";
    else if (pre === "$") words += " ডলার";
    if (post === "%") words += " শতাংশ";
    const trailing = match.endsWith(" ") ? " " : "";
    return words + trailing;
  });
}
