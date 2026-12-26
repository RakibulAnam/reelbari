import { MAX_REEL_SEC } from "../../remotion/meta";
import { groupIntoScenes, splitSentences } from "./brief";

/**
 * The plan of a script, in numbers and in kind. Two things here are decided by code and never by a model:
 *  - how much fits in the chosen length (the budget: scenes, spoken words, speaking characters, shown events);
 *  - whether the user pasted a script with speaker labels (then its words are kept exactly).
 * Pure (no server imports): the analysis, the writer, the repair pass, the script page and the checks share it.
 * The research behind the numbers is in docs/SCRIPT_ENGINE.md.
 */

/**
 * Bangla words per second of our voices, measured on the recorded scenes of test-videos/round-17 and round-18
 * (11 reels, 66 scenes: 528 words in 233.6 s = 2.26; per-scene median 2.36).
 */
export const SPOKEN_WPS = 2.3;
/** English words a second of the same voices: English words are shorter, a 30-second reel holds about 75. */
export const SPOKEN_WPS_EN = 2.9;
/** The speed of a text, by the letters it is written in. */
export const wpsOf = (text: string): number => (/[\u0980-\u09ff]/u.test(text) || !/[a-z]/i.test(text) ? SPOKEN_WPS : SPOKEN_WPS_EN);
export const wpsFor = (lang: "bn" | "en" | undefined): number => (lang === "en" ? SPOKEN_WPS_EN : SPOKEN_WPS);
/** The breath the player leaves after every line (src/remotion/meta.ts adds 0.5 s to each scene's audio). */
export const SCENE_GAP = 0.5;
/** No scene is on screen for less than this (a picture needs time to be read). */
export const MIN_SCENE_SEC = 2.5;

/** How a video is told. The analysis picks one; everything after it follows that choice. */
export const MODES = ["narrated-story", "dialogue-sketch", "explainer", "monologue", "pasted-script"] as const;
export type Mode = (typeof MODES)[number];

const isWord = (w: string) => /[\p{L}\p{N}]/u.test(w);
/** Spoken words: tokens that hold a letter or a digit (a lone "…" or "-" is a pause, not a word). */
export const countWords = (s: string) => s.split(/\s+/).filter(isWord).length;

/** Seconds a list of lines takes on screen: the words at the measured speed, a breath after each, no scene under 2.5 s. */
export const spokenSeconds = (lines: string[], wps = wpsOf(lines.join(" "))) => lines.reduce((sum, l) => sum + Math.max(MIN_SCENE_SEC, countWords(l) / wps + SCENE_GAP), 0);

export type Budget = {
  seconds: number;
  /** fewest, intended and most scenes */
  scenes: [number, number, number];
  /** the most spoken words in the whole script (hard: the code cuts what is over) */
  words: number;
  /** what the writer aims for (a tenth under the ceiling) */
  aimWords: number;
  /** fewer words than this and the reel is noticeably shorter than the length the user chose */
  minWords: number;
  /** the longest one line may be */
  lineWords: number;
  /** how many characters may have lines */
  speakers: number;
  /** how many separate events can be SHOWN (a kick and its reaction needs about 3 s on screen) */
  events: number;
  /** set for an English reel only: words a second */
  wps?: number;
};

/**
 * What fits in a reel of this length. 15 s → 3 scenes, 31 words, 2 voices, 2 shown events;
 * 30 s → 6 scenes, 62 words, 3 voices, 4 events; 60 s → 8 scenes, 128 words, 4 voices, 6 events.
 * (A timeline holds at most 8 scenes, so past 40 s the lines get longer rather than more.)
 */
export function lengthBudget(targetSeconds: number, styleMaxWords = 22, lang?: "bn" | "en"): Budget {
  const T = Math.min(MAX_REEL_SEC, Math.max(10, Math.round(Number(targetSeconds) || 30)));
  const aim = Math.min(8, Math.max(3, Math.round(T / 5)));
  const min = T <= 20 ? aim : aim - 1;
  const max = Math.min(8, aim + 1);
  const words = Math.floor((T - SCENE_GAP * aim) * wpsFor(lang));
  return {
    seconds: T,
    scenes: [min, aim, max],
    words,
    aimWords: Math.round(words * 0.9),
    minWords: Math.round(words * 0.72),
    lineWords: Math.min(styleMaxWords, Math.max(12, Math.ceil((words / aim) * 1.4))),
    speakers: T <= 20 ? 2 : T <= 45 ? 3 : 4,
    events: T <= 20 ? 2 : T <= 45 ? 4 : 6,
    ...(lang === "en" ? { wps: SPOKEN_WPS_EN } : {}),
  };
}

/** What a reel of this length can be, said to a model in one paragraph. */
export function shapeFor(b: Budget): string {
  if (b.seconds <= 20) return `A ${b.seconds}-second reel is ONE situation and ONE turn, complete in itself: scene 1 hooks and says who and where in the same breath, scene 2 pushes it one step, the last scene is the turn. No backstory, no second place, no subplot. It is a whole tiny story, never the first part of a longer one.`;
  if (b.seconds <= 45) return `A ${b.seconds}-second reel is a set-up, two steps that make it worse, the turn and the payoff: the first one or two scenes say who, where and what is at stake; every scene after them moves the story.`;
  return `A ${b.seconds}-second reel is a full small arc: hook, set-up (who, where, what is at stake), three steps each bigger than the last, the turn, the payoff. With ${b.scenes[2]} scenes at most, a narrated scene may hold two short sentences.`;
}

/** The budget as an instruction. */
export function budgetBrief(b: Budget): string {
  return `LENGTH BUDGET for ${b.seconds} seconds (measured: our voices speak ${b.wps ? `${b.wps} English` : `${SPOKEN_WPS} Bangla`} words a second and every scene adds a ${SCENE_GAP} s breath; the code cuts whatever is over, so write to it): ${b.scenes[0] === b.scenes[2] ? b.scenes[0] : `${b.scenes[0]}-${b.scenes[2]}`} scenes (aim ${b.scenes[1]}); at most ${b.words} spoken words in the WHOLE script, at least ${b.minWords} (aim ${b.aimWords}: the user chose ${b.seconds} seconds, so fill them; about ${Math.round(b.aimWords / b.scenes[1])} words a scene); at most ${b.lineWords} words in one line; at most ${b.speakers} characters have lines (others may be seen); at most ${b.events} separate events are shown. ${shapeFor(b)}`;
}

// ───────────── fitting a written script to the budget ─────────────

type Line = { voiceover?: unknown; spare?: unknown };
const lineOf = (s: Line) => (typeof s.voiceover === "string" ? s.voiceover : "");
export const totalWords = (scenes: Line[]) => scenes.reduce((n, s) => n + countWords(lineOf(s)), 0);

/**
 * Cuts a script down to its budget by dropping whole scenes: first the ones the writer marked `spare`, then
 * middle scenes. Never the first scene (the hook and set-up) and never the last two (the set-up line and the
 * payoff). It stops at the fewest scenes the length allows; what is still over is left for the writer.
 */
export function fitScenes<T extends Line>(scenes: T[], b: Budget): { scenes: T[]; dropped: number[] } {
  const kept = scenes.map((s, i) => ({ s, i }));
  const dropped: number[] = [];
  const total = () => kept.reduce((n, x) => n + countWords(lineOf(x.s)), 0);
  while ((kept.length > b.scenes[2] || total() > b.words) && kept.length > Math.max(3, b.scenes[0])) {
    const over = total() - b.words;
    const middle = kept.slice(1, -2);
    if (!middle.length) break;
    const spare = middle.filter((x) => x.s.spare === true);
    const pool = spare.length ? spare : middle;
    // the smallest scene whose removal is enough; if none is, the largest
    const size = (x: (typeof kept)[number]) => countWords(lineOf(x.s));
    const enough = pool.filter((x) => size(x) >= over).sort((a, c) => size(a) - size(c) || c.i - a.i)[0];
    const pick = enough ?? pool.slice().sort((a, c) => size(c) - size(a) || c.i - a.i)[0];
    kept.splice(kept.indexOf(pick), 1);
    dropped.push(pick.i + 1);
  }
  return { scenes: kept.map((x) => x.s), dropped: dropped.sort((a, c) => a - c) };
}

// ───────────── reading what the user pasted ─────────────

import { aboutScript, CAMERA, cuesToLabels, deedOf, headingOf, labelOf, listRows, partLabel, partOf, sluglineOf, spokenOf, timedPart, TITLE_DOT } from "./spoken";
import { beatScenes, fieldsOf, readStoryboard, type Storyboard } from "./storyboard";

export type ScriptLine = { n: number; label: string; narration: boolean; text: string; /** the headings and directions that stand before it, for staging it when no model does; `scene`: a heading */ before?: { text: string; scene?: boolean }[]; /** the same after the very last line */ after?: { text: string; scene?: boolean }[] };
export type Reading = {
  /** script: lines written to be spoken (speaker labels, scene headings, quoted lines). prose: an idea, an outline or unlabelled writing; the analysis decides which */
  kind: "script" | "prose";
  /** how many lines carry a speaker label */
  labelled: number;
  lines: ScriptLine[];
  words: number;
  /** the text talks ABOUT a video ("there should be 5 characters", "ভিডিও বানাও"): a brief, never a script */
  brief: boolean;
  why: string;
  /** what of a script will NOT be said: stage directions and scene headings, in the user's words. Shown to them, so no word goes missing unseen */
  unsaid: string[];
  /** a script written shot by shot (timecodes, "Visual:", "SFX:"): its beats are the scenes (./storyboard.ts) */
  storyboard?: Storyboard;
};

const NARRATOR_LABEL = /^(narrator|narration|v\.?o\.?|voice\s?over|ন্যারেটর|ন্যারেশন|বর্ণনা|বর্ণনাকারী|কথক|ভয়েস\s?ওভার|নেপথ্য|নেপথ্যে|নেপথ্য কণ্ঠ)$/iu;
const BRIEF_WORDS = /\b(should|there (?:should|must|will) be|make (?:a|me)|create a|video (?:about|on|of)|characters?|at ?least)\b|ভিডিও (?:বানা|চাই|দাও|কর|তৈরি)|বানিয়ে দা|গল্প (?:চাই|বানা|লিখ|দাও)|নিয়ে (?:একটা |একটি )?(?:ভিডিও|গল্প|রিল)|চরিত্র থাকবে|ক্যারেক্টার|মজার ভিডিও|থাকতে হবে/iu;

/** English that talks ABOUT a video. (In a story "you should go" and "the main characters" are only words.) */
const BRIEF_EN = /\bthere (?:should|must|will) be\b|\b(?:make|create|write|generate|give|show) (?:me )?(?:a|an|the|some)\b[^.!?]{0,40}\b(?:video|reel|short|clip|story|skit|sketch|script|animation|cartoon)\b|\b(?:video|reel|short|clip|story|skit|sketch|animation|cartoon) (?:about|on|of|where|in which|for (?:kids|children|my))\b|\b(?:\d+|two|three|four|five) characters\b|\bmain characters?\b|\bat least (?:\d|two|three|four|five)/iu;
/**
 * A paragraph that tells a story from outside, in the present, about people it introduces ("Two roommates in a Chicago
 * apartment argue about pizza. The landlord did it."): an idea to be written, not words to be read aloud. What an "I"
 * tells, what is told to a "you" and what is told in the past is a script.
 */
const OUTLINE_EN = /^(?:(?:horror|comedy|drama|romance|thriller|sci-?fi|funny|scary|sad|a funny story|short story)\s*[.:,-]\s*)?(?:an?|two|three|four|five|some|a (?:group|couple|pair) of|when an?|what if)\s/iu;
/** the verbs a told story opens with; one inside "who ate…", "that fell…" says nothing about how the text is told */
const TOLD_EN = /\b(?:was|were|had|did|went|said|came|took|told|got|left|ran|caught|found|saw|gave|bought|sold|lost|won|fell|stood|sat|woke|rose|broke|wrote|sent|built|brought|thought|knew|met|kept|held|heard|felt|flew|swam|drove|rode|stole|ate|drank|sang|spoke|threw|grew|drew|fought|taught|led|paid|slept|wept|began|became|chose|hid|froze|shook|swore|wore|spent|dug|made|\w{3,}ed)\b/iu;
const outlineEn = (t: string): boolean => {
  const bare = t.replace(/["“][^"”]*["”]/gu, " "), said = bare.split(/[.!?]+/u).filter((x) => countWords(x) >= 3);
  // four whole sentences are a story somebody wrote out, whatever its tense
  return OUTLINE_EN.test(t) && countWords(t) <= 70 && said.length < 4 && !/(?<![\p{L}'’])(?:I|I'm|I’m|me|my|we|our|us|you|your)(?![\p{L}])/iu.test(bare) && !TOLD_EN.test((bare.split(/[.!?]+/u)[0] ?? "").replace(/\b(?:who|that|which|whose|about)\b.*$/isu, ""));
};

/** A label that names a part of the production, not a person: "স্ক্রিনে লেখা:", "SFX:", "Visual:". ("ছবি" is also a girl's name: she keeps it.) */
const fieldOf = (label: string) => (/^ছবি$/u.test(label.trim()) || NARRATOR_LABEL.test(label) ? null : fieldsOf(label)?.[0] ?? null);

/** production words that are never a person's name, whatever else is on the page */
const SILENT_EN = /^(?:sfx|sound effects?|bgm|music|visuals?|camera|b-?roll|on[- ]?screen(?: text)?|text on screen|caption|title card|lower third)$/iu;
type Rows = { lines: ScriptLine[]; unsaid: string[]; headings: number; labelled: number; quoted: number };
/** Every row of the text as a line that is said, a heading or a direction. The one reader of rows: a word of the user's is in `lines` or in `unsaid`. */
function readRows(text: string, dashes: boolean): Rows {
  const en = !/[\u0980-\u09ff]/u.test(text); if (en) text = cuesToLabels(text.split("\n").map((r) => timedPart(r.trim())).join("\n"));
  // labels that follow each other on one line ("বস: … রাফি: …") are put on lines of their own
  const split = text.replace(/([।!?.…”"])\s+(?=[\p{L}\p{M}]{1,16}(?: [\p{L}\p{M}]{1,16})?\s*[:：]\s*\S)/gu, (all: string, mark: string, at: number) => (!(en && TITLE_DOT.test(text.slice(0, at + 1))) && labelOf(text.slice(at + all.length).split("\n")[0]) ? `${mark}\n` : all));
  const rows = listRows(split).map(({ row, dash }) => {
    const h = headingOf(row);
    // "INT. DINER - NIGHT. Rain on the windows.": the place, and what is seen there; nobody says either
    if (h?.slug) return { row: "", head: row, rest: "", heading: true, slug: sluglineOf(row)!, dash };
    // "Scene 1: অফিস, সকাল" names a place; "Scene 1: বস: কাল ছুটি নাই" still holds a line
    return { row: h ? (labelOf(h.rest) ? h.rest : "") : row, head: h && !labelOf(h.rest) ? row : "", rest: h?.rest ?? "", heading: !!h, slug: null, dash };
  });
  const headings = rows.filter((r) => r.heading).length;
  // a script told in its headings ("Scene 1: আমি তখন ছোট।" and nothing under them): what stands after them is what is said
  if (headings >= 2 && !rows.some((r) => r.row)) for (const r of rows) if (!r.slug) { r.row = r.rest; r.head = r.rest ? "" : r.head; }
  const out: Rows = { lines: [], unsaid: [], headings, labelled: 0, quoted: 0 };
  const names = [...new Set(rows.flatMap((r) => { const m = r.row ? labelOf(r.row, dashes) : null; return m && !aboutScript(m.label) && !fieldOf(m.label) && !partLabel(m.label) && !NARRATOR_LABEL.test(m.label) ? [m.label] : []; }))], told = rows.some((r) => { const m = r.row ? labelOf(r.row, dashes) : null; return m && NARRATOR_LABEL.test(m.label); }), scripted = (names.length > 0 || told) && rows.filter((r) => { const m = r.row ? labelOf(r.row, dashes) : null; return m && !aboutScript(m.label) && !fieldOf(m.label); }).length >= 2;
  // HOOK / BODY / CTA alone on their rows, with no speakers on the page
  const parted = en && rows.filter((r) => r.row && !/[0-9]/.test(r.row) && partOf(r.row)).length >= 2;
  // A told story with a line of speech here and there, or a play? One answer for the whole script: when the narrator reads some of the rows without a
  // name, he reads all of them, or the hook and the ending of the user's own words would be missing. In a play every such row says what is seen; a page with a title, a cast list or scene headings is one, and is read row by row.
  const bare = rows.filter((r) => r.row && !r.slug && !r.dash && !labelOf(r.row, dashes) && !partOf(r.row) && spokenOf(r.row).said && !CAMERA.test(r.row)), page = rows.some((r) => r.heading || r.slug || (!!r.row && (!!partOf(r.row) || !!fieldOf(labelOf(r.row, dashes)?.label ?? "")))), tale = scripted && !page && bare.length > 1 && bare.some((r) => deedOf(spokenOf(r.row).said, names, false) !== "now");
  let opens = true; // nobody has spoken yet in this part
  let before: NonNullable<ScriptLine["before"]> = []; const leave = (text: string, scene = false) => { out.unsaid.push(text); before.push({ text: text.replace(/[([]\s*([^()[\]]*?)\s*[)\]]\s*$/u, "$1"), ...(scene ? { scene } : {}) }); };
  for (const r of rows) {
    if (r.slug) { const { then } = r.slug; leave(then ? r.head.slice(0, r.head.length - then.length).trim() : r.head, true); if (then) leave(then); opens = true; continue; }
    if (r.head) { leave(r.head, true); opens = true; }
    if (!r.row) continue;
    if (!r.dash && partOf(r.row) && (scripted || parted || /[0-9০-৯]/u.test(r.row))) { if (en) out.headings++; leave(r.row, true); opens = true; continue; }
    let m = labelOf(r.row, dashes);
    // "HOOK (0-3s): Your phone is lying to you.": the part's name is a heading, what stands behind it is said
    if (m && partLabel(m.label)) { leave(m.how ? `${m.label} (${m.how})` : m.label, true); opens = true; out.headings++; r.row = m.rest; m = labelOf(r.row, dashes); }
    // the title and the cast list are nobody's words
    if (m && aboutScript(m.label)) { out.unsaid.push(r.row); continue; }
    // what is seen, heard or written on the screen is not said, and is nobody's name
    const field = m && (scripted || (en && SILENT_EN.test(m.label))) ? fieldOf(m.label) : null;
    if (m && field && field !== "dialogue" && field !== "vo") { if (field === "visual") leave(m.rest); else out.unsaid.push(r.row); continue; }
    const deed = !m && scripted && !r.dash ? deedOf(spokenOf(r.row).said, names, opens) : null; if (deed === "now" && !(tale && !CAMERA.test(r.row))) { leave(r.row); continue; }
    const { said, left } = spokenOf(m ? m.rest : r.row, !!m);
    if (m?.how) out.unsaid.push(m.how);
    left.forEach((x) => leave(x));
    if (!said) continue; // a line that is only a stage direction
    opens = false;
    if (m) out.labelled++;
    if (r.dash || /^["“«]/.test(r.row)) out.quoted++;
    const narration = m ? NARRATOR_LABEL.test(m.label) : deed === "then";
    out.lines.push({ n: out.lines.length + 1, label: narration || !m ? "" : m.label, narration, text: said, ...(before.length ? { before } : {}) }); before = [];
  }
  if (before.length && out.lines.length) out.lines[out.lines.length - 1].after = before;
  return out;
}

/**
 * Reads the user's text for the shape of a script. Speaker labels ("বস: …", "মা - …", "Narrator: …"), scene
 * headings ("Scene 1", "দৃশ্য ২") and lines of quoted speech are things only a script has; they are found here,
 * in code, so a labelled script is recognised every time, whatever a model thinks.
 */
export function readPasted(input: string): Reading {
  // a storyboard first: its "Visual:" and "SFX:" lines are direction, never words to be spoken
  const sb = readStoryboard(input);
  // (timed parts whose words stand in the heading, "HOOK (0-3s): Stop scrolling.", hold a script and no pictures)
  const partsSaid = sb && !/[\u0980-\u09ff]/u.test(input) && !sb.beats.some((b) => b.lines.length) && input.split("\n").filter((r) => { const m = labelOf(timedPart(r.trim())); return m && partLabel(m.label); }).length >= 2;
  if (sb && !partsSaid) {
    const lines = sb.beats.flatMap((b) => b.lines.filter((l) => l.text)).map((l, i) => ({ n: i + 1, label: l.narration ? "" : l.label, narration: l.narration, text: l.text }));
    return { kind: "script", labelled: lines.filter((l) => l.label).length, lines, words: lines.reduce((n, l) => n + countWords(l.text), 0), brief: false, unsaid: [], why: `a storyboard: ${sb.why}`, storyboard: sb };
  }
  const text = input.replace(/\r/g, "").trim(), en = !/[\u0980-\u09ff]/u.test(text);
  const { lines, unsaid, headings, labelled, quoted } = readRows(text, true);
  const words = lines.reduce((n, l) => n + countWords(l.text), 0);
  const brief = en ? BRIEF_EN.test(text) || outlineEn(text) : BRIEF_WORDS.test(text);
  const base = { labelled, lines, words, brief, unsaid };
  if (labelled >= 2 && labelled >= lines.length / 2) return { ...base, kind: "script", why: `${labelled} of ${lines.length} lines start with a speaker label` };
  if (en && headings && labelled && text.split("\n").some((r) => headingOf(r.trim())?.slug)) return { ...base, kind: "script", why: "written like a screenplay" };
  if (headings >= 2 && lines.length >= 2) return { ...base, kind: "script", why: `${headings} scene headings` };
  if (quoted >= 3 && quoted >= lines.length * 0.6) return { ...base, kind: "script", why: `${quoted} lines of quoted speech` };
  // prose: the sentences, in case the analysis reads it as an unlabelled script
  const sentences = splitSentences(text).map((s, i) => ({ n: i + 1, label: "", narration: false, text: spokenOf(s).said })).filter((s) => s.text);
  return { kind: "prose", labelled, lines: sentences, words: countWords(text), brief, unsaid, why: brief ? "it describes the video that is wanted" : "no speaker labels, scene headings or quoted lines" };
}

/** What the user says their text is (the switch under the box): their own script, or an idea to be written. */
export type InputAs = "script" | "idea";

/**
 * The reading the app acts on, the same in the browser (shown under the box) and on the server. What the user chose
 * with the switch wins. Without a choice a labelled script is a script, and so is text long enough to be read aloud
 * as it is (three lines, three full sentences, or 45 words) that does not talk ABOUT a video; the rest is an idea.
 * No model decides this: the user has seen the answer before anything is written.
 */
export function readInput(input: string, as?: InputAs): Reading {
  const r = readPasted(input.slice(0, 4000));
  // plain lines: every row is a line of theirs, nothing re-cut (a single paragraph is cut at its sentences by scriptFit)
  const plain = readRows(input.slice(0, 4000).trim(), false), rows = plain.lines;
  const script = as ? as === "script" : r.kind === "script" || (!r.brief && ((rows.length >= 3 && r.words >= 12) || (r.lines.length >= 3 && r.words >= 20) || r.words >= 45));
  if (!script) return r.kind === "prose" ? r : { ...r, kind: "prose", storyboard: undefined, labelled: 0, brief: true, why: "the user said it is an idea, not a script" };
  if (r.kind === "script") return { ...r, lines: r.lines.filter((l) => countWords(l.text) > 0).map((l, i) => ({ ...l, n: i + 1 })) };
  const lines = plain.lines;
  return { kind: "script", labelled: lines.filter((l) => l.label).length, lines, words: lines.reduce((n, l) => n + countWords(l.text), 0), brief: false, unsaid: plain.unsaid, why: as ? "the user said it is their script" : "plain lines long enough to be read aloud as they are" };
}

/** The most words one shot carries (about 12 s of speech; a shot holds at most 15 s), and the most shots with a line. */
const PIECE_WORDS = 28;
export const MAX_SCRIPT_LINES = 20;
/** A reel has at most this many people. */
export const MAX_SPEAKERS = 6;

/** A long line in pieces that joined with a space are the line again, mark for mark: at sentence ends, then commas, then words. */
export function exactPieces(text: string, max = PIECE_WORDS): string[] {
  if (countWords(text) <= max) return [text];
  const pack = (parts: string[]) => parts.reduce<string[]>((a, p) => { const l = a.length - 1; if (l >= 0 && countWords(a[l]) + countWords(p) <= max) a[l] = `${a[l]} ${p}`; else a.push(p); return a; }, []);
  const by = (t: string, re: RegExp) => t.split(re).filter(Boolean); /* ("Mrs." and "Dr." end no sentence) */ const whole = (l: string[]) => l.reduce<string[]>((o, x) => (o.length && TITLE_DOT.test(o[o.length - 1]) ? [...o.slice(0, -1), `${o[o.length - 1]} ${x}`] : [...o, x]), []);
  return pack(whole(by(text, /(?<=[।!?.…]["”’']?)\s+/u)).flatMap((s) => (countWords(s) <= max ? [s] : pack(by(s, /(?<=[,;:،—–])\s+/u).flatMap((c) => (countWords(c) <= max ? [c] : pack(c.split(/\s+/))))))));
}

export type ScriptFit = {
  /** the lines the reel will say, in the user's order and exact words (a long line in pieces) */
  lines: ScriptLine[];
  /** the user's lines that do not fit, whole */
  dropped: ScriptLine[];
  /** how long the lines above take to say, and how long the whole script takes */
  seconds: number; fullSeconds: number;
  /** the whole script fits as it is */
  fits: boolean;
  /** it can be made to fit by leaving out whole lines (else the user has to shorten it) */
  canCut: boolean;
  /** more people speak than a reel can hold: nothing here can fix that */
  tooManyPeople: boolean;
};

/**
 * A script against the longest reel this user can have. Nothing is ever cut inside a line, and nothing is cut without
 * being asked: the form shows `dropped`, and the server refuses a script that does not fit until the user agrees.
 * Whole middle lines go, the smallest one that is enough first; never the first line and never the last. Pure, so
 * what the user agreed to in the browser is exactly what the server does.
 */
export function scriptFit(reading: Reading, limit: number): ScriptFit {
  type Item = { line: ScriptLine; pieces: ScriptLine[] };
  const items: Item[] = reading.lines.map((line) => ({ line, pieces: exactPieces(line.text).map((text, i, all) => ({ ...line, text, ...(i ? { before: undefined } : {}), ...(line.after && i < all.length - 1 ? { after: undefined } : {}) })) }));
  // (what is done without a word takes about a second each, as pasted.ts gives it)
  const quiet = (p: ScriptLine) => [...(p.before ?? []), ...(p.after ?? [])].filter((b) => !b.scene).length, wps = wpsOf(reading.lines.map((l) => l.text).join(" ")), secs = (l: Item[]) => Math.round((spokenSeconds(l.flatMap((x) => x.pieces.map((p) => p.text)), wps) + l.reduce((n, x) => n + x.pieces.reduce((k, p) => k + quiet(p), 0), 0)) * 10) / 10;
  const count = (l: Item[]) => l.reduce((n, x) => n + x.pieces.length, 0);
  const over = (l: Item[]) => secs(l) > limit || count(l) > MAX_SCRIPT_LINES;
  const fullSeconds = secs(items), fits = !over(items);
  const kept = items.slice(), dropped: Item[] = [];
  while (over(kept) && kept.length > 2) {
    const need = secs(kept) - limit, middle = kept.slice(1, -1);
    const size = (x: Item) => secs([x]);
    const pick = (need > 0 ? middle.filter((x) => size(x) >= need).sort((a, c) => size(a) - size(c) || c.line.n - a.line.n)[0] : middle.slice().sort((a, c) => size(a) - size(c) || c.line.n - a.line.n)[0])
      ?? middle.slice().sort((a, c) => size(c) - size(a) || c.line.n - a.line.n)[0];
    kept.splice(kept.indexOf(pick), 1);
    dropped.push(pick);
  }
  return {
    lines: kept.flatMap((x) => x.pieces), dropped: dropped.map((x) => x.line).sort((a, c) => a.n - c.n), seconds: secs(kept), fullSeconds, fits,
    canCut: !fits && !over(kept), tooManyPeople: new Set(reading.lines.filter((l) => l.label).map((l) => l.label.toLowerCase())).size > MAX_SPEAKERS,
  };
}

/** The reel's length for a script: its own (or its storyboard's timings), never the slider's, which is for ideas. */
export const scriptSeconds = (reading: Reading, fit: ScriptFit, limit: number) =>
  Math.min(limit, Math.max(10, Math.ceil(fit.seconds), ...(reading.storyboard?.beats.map((b) => Math.round(b.end ?? 0)) ?? [])));

const flat = (t: string) => t.replace(/\s+/g, " ").trim();
/** Whether the scenes say exactly these lines, in this order, and nothing else. */
export const saysExactly = (scenes: { voiceover: string }[], lines: { text: string }[]) => flat(scenes.map((s) => s.voiceover).join(" ")) === flat(lines.map((l) => l.text).join(" "));

export type Unit = {
  line: number; label: string; narration: boolean; text: string;
  /** from a storyboard: the scene's seconds, its beat's name, what is seen and heard, words shown on screen */
  sec?: number; title?: string; shot?: string; sfx?: string[]; onscreen?: string;
};
export type Layout = { units: Unit[]; dropped: ScriptLine[]; seconds: number; fullSeconds: number; fits: boolean };

/**
 * A pasted script laid out for a length WITHOUT changing a word: one scene per line (a long line is split at a
 * sentence end), and when it runs longer than the reel, whole lines are left out, the ones named in `cutFirst`
 * first (the analysis' reading of which matter least), never the first line and never the last.
 */
export function layoutPasted(reading: Reading, b: Budget, cutFirst: number[] = []): Layout {
  // a storyboard is laid out by its own beats and timings: nothing is left out, a silent beat is a silent scene
  if (reading.storyboard) {
    const units: Unit[] = beatScenes(reading.storyboard, b.seconds, MAX_SCRIPT_LINES).map((s, i) => ({ line: i + 1, label: s.line && !s.line.narration ? s.line.label : "", narration: s.line ? s.line.narration : false, text: s.line?.text ?? "", sec: s.sec, title: s.title, shot: s.shot, sfx: s.sfx, onscreen: s.onscreen }));
    const sec = units.reduce((n, u) => n + (u.sec ?? 0), 0);
    return { units, dropped: [], seconds: sec, fullSeconds: sec, fits: true };
  }
  const all: Unit[] = reading.lines.flatMap((l) => {
    const parts = countWords(l.text) > b.lineWords ? groupIntoScenes(splitSentences(l.text), 8, b.lineWords) : [l.text];
    return parts.map((text) => ({ line: l.n, label: l.label, narration: l.narration, text }));
  });
  // unlabelled prose: sentences that belong together share a scene
  const units = reading.kind === "prose"
    ? groupIntoScenes(all.map((u) => u.text), 8, b.lineWords).map((text, i) => ({ line: i + 1, label: "", narration: false, text }))
    : all;
  const limit = b.seconds * 1.05;
  const wps = wpsOf(units.map((u) => u.text).join(" ")), secs = () => spokenSeconds(units.map((u) => u.text), wps);
  const fullSeconds = secs();
  const gone = new Set<number>();
  const order = cutFirst.filter((n) => Number.isInteger(n));
  while ((secs() > limit || units.length > 8) && units.length > 2) {
    const middle = units.slice(1, -1);
    const over = secs() - limit;
    const cost = (u: Unit) => Math.max(MIN_SCENE_SEC, countWords(u.text) / wps + SCENE_GAP);
    // the analysis may name any line but the last (a narrator's scene-setting opening can go); code alone keeps the first too
    const named = order.map((n) => units.slice(0, -1).find((u) => u.line === n)).find(Boolean);
    // else the smallest line whose loss is enough, else the largest; of equals, the later one (set-ups come early)
    const pick = named ?? middle.filter((u) => cost(u) >= over).sort((a, c) => cost(a) - cost(c) || c.line - a.line)[0] ?? middle.slice().sort((a, c) => cost(c) - cost(a) || c.line - a.line)[0];
    units.splice(units.indexOf(pick), 1);
    gone.add(pick.line);
  }
  const still = new Set(units.map((u) => u.line));
  const source = reading.kind === "prose" ? [] : reading.lines;
  return { units, dropped: source.filter((l) => gone.has(l.n) && !still.has(l.n)), seconds: secs(), fullSeconds, fits: secs() <= limit };
}

const norm = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w && !/[0-9০-৯]/.test(w));

/**
 * The honest note for the script page when the user pasted a script and not all of it is in the reel: which of
 * their lines were left out to fit the length. Worked out from the prompt and the script, so it is always true
 * of what is on the page. Null when everything they wrote is there (or they did not paste a script).
 */
export function leftOut(prompt: string, timeline: { scenes: { voiceover: string }[]; production?: { input?: string; keepWords?: boolean } | null; script?: unknown }): { full: number; now: number; exact: boolean; lines: string[] } | null {
  const input = timeline.production?.input;
  const reading = readInput(prompt, input === "script" ? "script" : input ? "idea" : undefined);
  if (reading.kind !== "script" || !reading.lines.length) return null;
  if (timeline.script) {
    // every line said is one of theirs (a script the user had rewritten is no longer their words: no note)
    const theirs = flat(reading.lines.map((l) => l.text).join(" ")), said = timeline.scenes.map((s) => flat(s.voiceover)).filter(Boolean);
    if (!said.every((x) => theirs.includes(x))) return null;
  }
  const said = new Set(timeline.scenes.flatMap((s) => norm(s.voiceover)));
  const missing = reading.lines.filter((l) => { const w = norm(l.text); return w.length > 0 && w.filter((x) => said.has(x)).length / w.length < 0.7; });
  if (!missing.length) return null;
  const full = Math.round(spokenSeconds(reading.lines.map((l) => l.text)));
  const now = Math.round(spokenSeconds(timeline.scenes.map((s) => s.voiceover)));
  return { full, now, exact: timeline.production?.keepWords !== false, lines: missing.map((l) => l.text) };
}
export function lengthNote(prompt: string, timeline: Parameters<typeof leftOut>[1]): string | null {
  const cut = leftOut(prompt, timeline);
  if (!cut) return null;
  const { full, now, lines } = cut;
  if (!cut.exact) return `Your script would run about ${full} seconds spoken, far more than this reel's ${now}. It was shortened to fit: the story and the ending are yours, but not every line.`;
  const quote = (t: string) => `"${t.length > 60 ? `${t.slice(0, 57)}…` : t}"`;
  return `Your script would run about ${full} seconds spoken; this reel is about ${now}. Your words are kept exactly as you wrote them, and ${lines.length === 1 ? "one line was" : `${lines.length} lines were`} left out to fit: ${lines.slice(0, 4).map(quote).join(", ")}${lines.length > 4 ? "…" : ""}.`;
}

/** Offline, with no analysis: the mode guessed from the words alone. */
export function guessMode(text: string): Mode {
  const r = readPasted(text);
  if (r.kind === "script") return "pasted-script";
  if (/কেন|কীভাবে|কিভাবে|কী করে|কি করে|উপায়|টিপস|রহস্য|ইতিহাস|তথ্য|\b(why|how|what is|tips|facts?|history|top \d+)\b/iu.test(text)) return "explainer";
  if (/গল্প|একদিন|এক দিন|একবার|রূপকথা|কাহিনি|কাহিনী|ঘটনা|\b(story|tale|fable|once)\b/iu.test(text) || r.words >= 40) return "narrated-story";
  return "dialogue-sketch";
}

/**
 * Why a draft may not be made into a reel yet, or null. A starter draft the offline writer made after the AI writer
 * failed is the style's sample story, not the user's topic: charging a credit for it would sell a reel nobody asked
 * for, so it must be rewritten first (a rewrite of it is free). Pasted lines staged by the offline writer are the
 * user's own words and may be made.
 */
export function approvalBlock(t: { writer?: string; production?: { input?: string } }, topic: string): string | null {
  if (t.writer !== "fallback") return null;
  // what the draft was made as is on the draft; an older one without it is read from its text
  if (t.production?.input ? t.production.input === "script" : readPasted(topic).kind === "script") return null;
  return "This is a starter draft (the AI writer did not answer). Rewrite the script to get one about your topic before making the reel. The rewrite is free.";
}
