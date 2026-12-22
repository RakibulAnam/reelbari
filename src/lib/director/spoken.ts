/**
 * What of a pasted row is said out loud. The user was promised that their words are used exactly, so nothing is ever
 * left out by guesswork alone: only what is written the way stage directions are written is not spoken, and every
 * such piece is handed back (`left`), so the page can show it. A word is either said or shown as not said.
 * Pure: shared by ./plan.ts and ./storyboard.ts.
 */

const isWord = (w: string) => /[\p{L}\p{N}]/u.test(w);
const wordCount = (s: string) => s.split(/\s+/).filter(isWord).length;
const words = (s: string) => new RegExp(`^(?:${s.trim().split(/\s*\n\s*/).join("|")})[\\s।.!,…]*$`, "iu");

/** Directions so plain that they are never part of a sentence, wherever they stand. */
const CUE = words(`
  হেসে|হাসে|হাসি|হাসতে হাসতে|হাসছে|মুচকি হেসে|মুচকি হাসি|অট্টহাসি
  থেমে|একটু থেমে|থেমে থেমে|বিরতি|নীরবতা|চুপ|চুপ করে|চুপচাপ
  রেগে|রেগে গিয়ে|রাগে|রাগ করে|কেঁদে|কাঁদে|কাঁদতে কাঁদতে|কান্না|কান্না করে
  চিৎকার করে|চিৎকার|চেঁচিয়ে|ফিসফিস করে|ফিসফিস|ফিসফিসিয়ে|আস্তে করে|আস্তে আস্তে|দীর্ঘশ্বাস|দীর্ঘশ্বাস ফেলে
  ভয়ে ভয়ে|অবাক হয়ে|মাথা নেড়ে|মাথা নাড়ে
  (?:she |he |they )?(?:laughs?|laughing|sighs?|sighing|cries|crying|sobs?|sobbing|whispers?|whispering|shouts?|shouting|screams?|screaming|smiles?|smiling|gasps?|gasping|pauses?|beat|silence|chuckles?|giggles?|nods?|nodding|coughs?|angrily|softly|quietly|nervously|sarcastically)
`);
/** How a line is said, by its last word: a direction when it stands on its own ("(নরম গলায়) এসো"). */
const MANNER = /(?:^|\s)(?:করে|হয়ে|গলায়|স্বরে|সুরে|কণ্ঠে|চোখে|মুখে|ভঙ্গিতে|তাকিয়ে|নেড়ে|দাঁড়িয়ে|বসে|voice|tone|\w+ly)$/iu;
const CLOSED = /[।!?.…:：]["”’»')\]*]*$/u, STARTS_CLOSED = /^\s*(?:$|[।!?.…]*\s*$)/u;

/**
 * Whether a bracketed (or *starred*) piece is a direction.
 * [square brackets] are only ever used for directions. (Round ones) are directions when they stand between
 * sentences: always in a line somebody is named for ("বস: (জানালার দিকে গিয়ে) …"), else when they say how something is
 * said. Inside a sentence they are the user's words ("৫০০ টাকা (মানে পুরো বেতন)।"). *Stars* are emphasis unless
 * they hold a plain cue on its own ("*হাসে*").
 */
function isDirection(mark: string, inner: string, before: string, after: string, named: boolean): boolean {
  const alone = !before.trim() && STARTS_CLOSED.test(after);
  const standing = !before.trim() || CLOSED.test(before.trim());
  if (mark === "*") return standing && CUE.test(inner);
  if (mark === "[" || CUE.test(inner) || alone) return true;
  if (!standing) return false;
  // a whole sentence in brackets between the sentences of a narration is the narrator's own aside
  return named || (wordCount(inner) <= 4 && MANNER.test(inner.trim()));
}

const DOUBLE = /["“”«»„]/gu;
/** Quote marks around the WHOLE line go (they say "this is spoken"); marks inside it belong to it. */
export function unquote(t: string): string {
  const s = t.trim(), marks = s.match(DOUBLE)?.length ?? 0;
  if (marks === 2) return s.replace(/^["“”«»„]\s*([^"“”«»„]*?)\s*["“”«»„]([।!?.…]*)$/u, "$1$2").trim();
  // one mark alone, at an end: the other half is on another row
  if (marks === 1) return s.replace(/^["“”«»„]\s*|\s*["“”«»„]$/gu, "").trim();
  if (!marks) return s.replace(/^['‘]([^'‘’]*(?:\p{L}['’]\p{L}[^'‘’]*)*)['’]([।!?.…]*)$/u, "$1$2").trim();
  return s;
}

/** The words of a row that are said, and the pieces that are not. `named`: the row had a speaker's label. */
export function spokenOf(row: string, named = false): { said: string; left: string[] } {
  const left: string[] = [];
  const t = row.replace(/\(([^()]*)\)|\[([^[\]]*)\]|(\*{1,3})(?=\S)([^*]*[^*\s])\3/gu, (all: string, round: string | undefined, square: string | undefined, stars: string | undefined, starred: string | undefined, at: number) => {
    const mark = stars ? "*" : square !== undefined ? "[" : "(", inner = (round ?? square ?? starred ?? "").trim();
    // what an earlier piece on this row was (a direction or not) does not change what this one stands between
    const before = row.slice(0, at).replace(/^(?:\s*(?:\([^()]*\)|\[[^[\]]*\]))+\s*$/u, ""), after = row.slice(at + all.length);
    if (!isWord(inner)) return " ";
    if (!isDirection(mark, inner, before, after, named)) return mark === "*" ? inner : all;
    left.push(inner);
    return "\u0000";
  });
  // the gap a direction leaves closes up, also before the sentence's own end mark
  const said = unquote(t.replace(/\s*\u0000(?:\s*\u0000)*\s*(?=[।!?,;])/gu, "").replace(/\u0000/g, " ").replace(/\s+/g, " "));
  return { said: isWord(said) ? said : "", left };
}

const WORD_END = "(?![\\p{L}\\p{M}\\p{N}])";
const NUMBER = "(?:[0-9]{1,2}|[০-৯]{1,2}|এক|দুই|তিন|চার|পাঁচ|ছয়|সাত|আট|নয়|দশ|one|two|three|four|five|six|seven|eight|nine|ten)";
const HEAD = new RegExp(`^(?:scene|shot|দৃশ্য|সিন|শট)(?:\\s*[-#]?\\s*(${NUMBER})${WORD_END}|${WORD_END})\\s*(.*)$`, "iu");
/**
 * A scene heading ("Scene 1", "দৃশ্য ২: অফিস, সকাল", "শট ৩ - বাজার", "দৃশ্য: অফিস") and what stands after it, or null.
 * A sentence that only begins with one of these words ("শটটা দারুণ ছিল", "Shots were fired") is the user's line.
 */
export function headingOf(row: string): { rest: string } | null {
  const m = row.match(HEAD);
  if (!m) return null;
  const after = m[2].trim(), marked = after.match(/^([:：.)|\-–—]+)\s*(.*)$/u), rest = (marked ? marked[2] : after).trim();
  if (!rest) return { rest: "" };
  if (marked && (m[1] || /^[:：]/.test(marked[1]))) return { rest };
  // no mark after the number, or no number: a heading only when it reads as a place, not as a sentence
  return (m[1] || marked) && wordCount(rest) <= 4 && !/[।!?.…]["”’]?$/u.test(rest) ? { rest } : null;
}

/** openings of a sentence that end in a colon and name nobody ("মনে রাখবেন: পানিই জীবন।") */
const NOT_A_NAME = /(?:^|\s)(?:কথা|কথাটা|মনে রাখবেন|মনে রাখুন|মনে রেখো|মনে রাখো|কারণ|যেমন|উদাহরণ|অর্থাৎ|মানে|উত্তর|প্রশ্ন|সমাধান|ফলাফল|ফল|টিপস|নিয়ম|উপায়|ধাপ|সময়|দাম|তারিখ|সাবধান|বিঃ? ?দ্রঃ?|https?|remember|note|answer|question|because|example|reason|result|solution|tip|tips|rule|step|lesson|moral|fact|warning|thing|truth|time|price)(?:\s+[0-9০-৯]{1,2})?$/iu;
const LABEL = /^([\p{L}\p{M}][\p{L}\p{M}\p{N}.'’ \-]{0,28}?)\s*(\([^)]{0,40}\))?\s*[:：](?!\/\/)\s*(\S.*)$/u;
const DASH_LABEL = /^([\p{L}\p{M}]{1,16}(?: [\p{L}\p{M}]{1,16})?)()\s+[-–—]\s+(\S.*)$/u;
/** "বস (রেগে): কাল ছুটি নাই" → who says it, how, and the line. Null for a time ("এখন ১০:৩০ বাজে") or a phrase that names nobody. */
export function labelOf(row: string, dash = false): { label: string; how: string; rest: string } | null {
  const m = row.match(LABEL) ?? (dash ? row.match(DASH_LABEL) : null);
  if (!m || wordCount(m[1]) > 3) return null;
  // digits on both sides of the colon: a time, a score or a ratio
  if (/[0-9০-৯]$/u.test(m[1]) && /^[0-9০-৯]/u.test(m[3]) && !/[:：]\s/u.test(row.slice(m[1].length, m[1].length + 2))) return null;
  if (NOT_A_NAME.test(m[1].trim())) return null;
  return { label: m[1].trim(), how: (m[2] ?? "").replace(/^\(|\)$/g, "").trim(), rest: m[3] };
}

const NUMBERED = /^\(?([0-9]{1,2}|[০-৯]{1,2})[.)।]\s+/u;
const toNumber = (d: string) => Number(d.replace(/[০-৯]/g, (x) => String("০১২৩৪৫৬৭৮৯".indexOf(x))));
/** The rows without their list marks. A number is a list mark only when the rows really count 1, 2, 3: "১০। টাকা দিয়ে শুরু" keeps its ten. */
export function listRows(text: string): { row: string; dash: boolean }[] {
  const rows = text.replace(/\r/g, "").split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const nums = rows.map((r) => r.match(NUMBERED)?.[1]).filter((n): n is string => !!n).map(toNumber);
  const list = nums.length >= 2 && nums.every((n, i) => n === i + 1);
  return rows.map((r) => { const row = r.replace(/^[-–—•*]+\s+/u, ""); return { row: list ? row.replace(NUMBERED, "") : row, dash: /^[-–—]\s+/.test(r) }; });
}
