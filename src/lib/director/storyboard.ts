/**
 * Reading a storyboard: a script written shot by shot, the way people paste one from ChatGPT or a planning doc.
 *
 *   0:00 – 0:03 | The Hook
 *   * Visual: Close-up on a tiny glowing Wi-Fi icon on a dark phone screen…
 *   * SFX: Low, dramatic heartbeat thump.
 *   0:03 – 0:07 | The Struggle
 *   * Voiceover / Text on Screen: "When you're at 99% upload..."
 *
 * Its beats are the user's scenes: how many there are, how long each lasts, what is SEEN, what is HEARD and what is
 * SAID. None of that is the writer's to change. Only the spoken lines are spoken: a "Visual:" or "SFX:" line is
 * never read out, and a beat with no words is a silent scene, not a missing one. Found in code, so a storyboard is
 * recognised every time, whatever a model thinks.
 */

import { deedOf, labelOf, partOf, unquote } from "./spoken";

export type BeatLine = { label: string; narration: boolean; text: string };
export type Beat = {
  n: number;
  /** seconds from the start, when the storyboard gives them */
  start: number | null;
  end: number | null;
  title: string;
  /** what is seen, in the user's words */
  visual: string;
  /** sound effects and music cues, in the user's words */
  sfx: string[];
  /** what is said, in order */
  lines: BeatLine[];
  /** words shown on screen that are not spoken */
  onscreen: string;
};
export type Storyboard = { title: string; beats: Beat[]; notes: string; why: string };

type Field = "visual" | "sfx" | "vo" | "text" | "dialogue" | "note" | "title" | "skip";
const FIELDS: [RegExp, Field][] = [
  [/^(?:visuals?|image|picture|shot|camera|action|framing|setting|scene description|on[- ]?screen action|দৃশ্যপট|ভিজ্যুয়াল|ছবি|ক্যামেরা|অ্যাকশন)$/iu, "visual"],
  [/^(?:sfx|fx|sounds?|sound effects?|audio|music|bgm|soundtrack|শব্দ|সাউন্ড|আওয়াজ|মিউজিক|গান)$/iu, "sfx"],
  [/^(?:vo|v\.o\.?|voice ?over|voice-over|narration|narrator|ন্যারেশন|ন্যারেটর|ভয়েস ?ওভার|বর্ণনা|কথক)$/iu, "vo"],
  [/^(?:text|text on screen|on[- ]?screen text|onscreen|on[- ]?screen|caption|captions|title card|lower third|super|লেখা|ক্যাপশন|স্ক্রিনে লেখা)$/iu, "text"],
  [/^(?:dialogue|dialog|lines?|সংলাপ|ডায়লগ)$/iu, "dialogue"],
  [/^(?:notes?|direction|animation tips?|tips?|style|mood|tone|look|duration|time|timing)$/iu, "note"],
  [/^(?:title|name|working title|শিরোনাম)$/iu, "title"],
];
/** "Voiceover / Text on Screen", "SFX & Music" → each part's kind; null when the label is not a storyboard field */
export function fieldsOf(label: string): Field[] | null {
  const parts = label.split(/\s*(?:\/|&|\+|,|\band\b)\s*/i).map((p) => p.trim()).filter(Boolean);
  const kinds = parts.map((p) => FIELDS.find(([re]) => re.test(p))?.[1]);
  return kinds.length && kinds.every(Boolean) ? (kinds as Field[]) : null;
}

const TIME = String.raw`(?:\d{1,2}:\d{2}(?:\.\d+)?|\d{1,3}(?:\.\d+)?\s*(?:s|sec|secs|seconds|সেকেন্ড)?)`;
const RANGE = new RegExp(String.raw`(${TIME})\s*(?:[-–—~]|to|থেকে)\s*(${TIME})`, "iu");
const START = new RegExp(String.raw`^\[?\(?\s*(\d{1,2}:\d{2})\s*\]?\)?`, "u");
const SHOT_HEAD = /^(?:scene|shot|beat|part|panel|দৃশ্য|সিন|শট)\s*[-#]?\s*([0-9০-৯]{1,2})\b\s*[:：.)\-–—|]*\s*(.*)$/iu;

const seconds = (t: string): number => {
  const s = t.trim().toLowerCase().replace(/[a-zা-৿\s]+$/u, "");
  if (s.includes(":")) { const [m, x] = s.split(":"); return Number(m) * 60 + Number(x); }
  return Number(s);
};
const clean = (t: string) => t.replace(/\*\*|__|`/g, "").replace(/^#+\s*/, "").trim();
const join = (a: string, b: string) => (a ? `${a} ${b}` : b).replace(/\s+/g, " ").trim();
/** "Dev: Come on!", "DEV (whispering): Come on" → a line said by someone, when the label is short and not a field */
const sayer = (t: string) => { const m = labelOf(t); return m && !fieldsOf(m.label) ? { label: m.label, narration: false, text: unquote(m.rest) } : null; };

/**
 * The storyboard in the user's text, or null when it is not one. A storyboard has at least two beats (timecoded
 * rows, or "Scene 1 / Shot 2" headings) and says what is seen in them ("Visual:", "Camera:"), or times every beat.
 */
export function readStoryboard(input: string): Storyboard | null {
  const rows = input.replace(/\r/g, "").split("\n").map((r) => r.replace(/^\s*(?:[-–—•*>]+|\d{1,2}[.)])\s+/, "").trim());
  const beats: Beat[] = [];
  let title = "", notes = "", timed = 0, seen = 0, fields = 0;
  let cur: Beat | null = null;
  let field: Field | null = null;
  let inNotes = false;
  const open = (start: number | null, end: number | null, name: string) => {
    cur = { n: beats.length + 1, start, end, title: unquote(name.replace(/^[|:：\-–—.\s]+/, "")).slice(0, 80), visual: "", sfx: [], lines: [], onscreen: "" };
    beats.push(cur);
    field = null; inNotes = false;
  };
  for (const raw of rows) {
    const row = clean(raw);
    if (!row) continue;
    // a beat heading: a time range, a leading timecode, or "Scene 2 (0:03-0:07): The Struggle"
    const range = row.match(RANGE);
    const head = row.match(SHOT_HEAD);
    const lead = row.match(START);
    const isHead = (range && (range.index ?? 99) <= 12 && !/^(?:visual|sfx|vo|voice|text|dialog)/i.test(row)) || head || (lead && /^\[?\(?\s*\d{1,2}:\d{2}\s*\]?\)?\s*(?:[|:：\-–—]|$)/u.test(row));
    if (isHead) {
      let start: number | null = null, end: number | null = null;
      if (range) { start = seconds(range[1]); end = seconds(range[2]); timed++; }
      else if (lead) { start = seconds(lead[1]); timed++; }
      let name = row;
      if (range) name = row.slice((range.index ?? 0) + range[0].length);
      else if (head) name = head[2];
      else if (lead) name = row.slice(lead[0].length);
      name = name.replace(/^\s*(?:sec(?:onds)?|s)\b/i, "").replace(/[()[\]]/g, " ");
      // "Scene 1 — 0:00–0:03 | The Hook": the heading's own time range was already read
      open(Number.isFinite(start as number) ? start : null, Number.isFinite(end as number) ? end : null, name.replace(RANGE, "").trim());
      continue;
    }
    // "Field: text"
    const m = row.match(/^([^:：]{1,40}?)\s*[:：]\s*(.*)$/u);
    const kinds = m ? fieldsOf(m[1].trim()) : null;
    if (m && kinds) {
      fields++;
      const body = m[2].trim();
      if (kinds.includes("title") && !cur) { title = unquote(body).slice(0, 80); continue; }
      if (kinds.includes("note")) { inNotes = true; field = "note"; notes = join(notes, body); continue; }
      if (!cur) { field = kinds[0]; continue; }
      inNotes = false;
      field = kinds.includes("vo") ? "vo" : kinds[0];
      if (body) add(cur, kinds, body);
      continue;
    }
    // "Animation Tips:" and the like close the beats: what follows is direction for the whole video
    if (/[:：]$/.test(row) && beats.length && !labelOf(row)) { inNotes = true; field = "note"; continue; }
    if (inNotes || !cur) { if (beats.length) notes = join(notes, row); continue; }
    // a line said by a character inside a beat
    const said = sayer(row);
    if (said) { (cur as Beat).lines.push(said); field = "dialogue"; continue; }
    // under a line somebody says: a part's heading starts a beat, and what people DO is seen, never said
    if (field === "dialogue") {
      if (partOf(row)) { open(null, null, row); continue; }
      if (deedOf(row, beats.flatMap((b) => b.lines.map((l) => l.label)).filter(Boolean), false) === "now") { (cur as Beat).visual = join((cur as Beat).visual, row); continue; }
    }
    // a continuation of the field above
    if (field) add(cur, [field], row);
    else (cur as Beat).visual = join((cur as Beat).visual, row);
  }
  // "[0-3s] wide shot of a market": a heading that is a description is what is seen
  for (const b of beats) if (!b.visual && b.title.split(/\s+/).length >= 4) b.visual = b.title;
  for (const b of beats) if (b.visual) seen++;
  // "Scene 1" and plain sentences under it, no field, no time, nobody named: those sentences are the words of the reel, not its pictures
  if (!fields && timed < 2 && !beats.some((b) => b.lines.length)) return null;
  if (beats.length < 2 || (!seen && timed < 2)) return null;
  // missing ends: up to the next beat's start
  beats.forEach((b, i) => { if (b.start != null && b.end == null && beats[i + 1]?.start != null) b.end = beats[i + 1].start; });
  return { title, beats, notes: notes.slice(0, 600), why: `${beats.length} ${timed >= 2 ? "timed " : ""}beats with ${seen ? "what is seen" : "timings"} written out` };

  function add(b: Beat, kinds: Field[], body: string) {
    for (const k of kinds) {
      if (k === "visual") b.visual = join(b.visual, body);
      else if (k === "sfx") b.sfx.push(body);
      else if (k === "text" && !kinds.includes("vo")) b.onscreen = join(b.onscreen, unquote(body));
      else if (k === "vo") {
        const said = sayer(body);
        if (said) b.lines.push(said);
        else { const last = b.lines[b.lines.length - 1]; if (last && last.narration && field === "vo" && kinds.length === 1 && !body.startsWith('"')) last.text = join(last.text, unquote(body)); else b.lines.push({ label: "", narration: true, text: unquote(body) }); }
      } else if (k === "dialogue") {
        b.lines.push(sayer(body) ?? { label: "", narration: false, text: unquote(body) });
      }
    }
  }
}

/** One scene of the reel made from a beat: its share of the time, and who says what. */
export type BeatScene = { beat: number; sec: number; title: string; shot: string; sfx: string[]; onscreen: string; line: BeatLine | null };

/**
 * The storyboard as scenes for a reel of `target` seconds. Every beat is a scene (a beat where two people speak
 * is two). The storyboard's own timing is kept; when it is longer than the reel, every beat is shortened by the
 * same share, and beats are joined only past the most a reel can hold.
 */
export function beatScenes(sb: Storyboard, target: number, maxScenes = 8): BeatScene[] {
  const known = sb.beats.map((b) => (b.start != null && b.end != null && b.end > b.start ? b.end - b.start : null));
  const given = known.reduce<number>((s, v) => s + (v ?? 0), 0);
  const missing = known.filter((v) => v == null).length;
  const share = missing ? Math.max(2, (Math.max(target, given) - given) / missing) : 0;
  let secs = known.map((v) => v ?? share);
  const total = secs.reduce((s, v) => s + v, 0);
  if (total > target * 1.1) secs = secs.map((v) => (v * target) / total);
  let out: BeatScene[] = sb.beats.flatMap((b, i) => {
    const said = b.lines.filter((l) => l.text);
    const parts = said.length ? said : [null];
    return parts.map((line) => ({ beat: b.n, sec: secs[i] / parts.length, title: b.title, shot: b.visual, sfx: line === parts[0] ? b.sfx : [], onscreen: b.onscreen, line }));
  });
  // more scenes than a reel holds: the two shortest neighbours that are both silent (or the shortest pair) share one
  while (out.length > maxScenes) {
    let best = 0, cost = Infinity;
    for (let i = 0; i < out.length - 1; i++) {
      const c = out[i].sec + out[i + 1].sec + (out[i].line && out[i + 1].line ? 100 : 0);
      if (c < cost) { cost = c; best = i; }
    }
    const a = out[best], b = out[best + 1];
    out.splice(best, 2, { beat: a.beat, sec: a.sec + b.sec, title: a.title, shot: join(a.shot, b.shot), sfx: [...a.sfx, ...b.sfx], onscreen: join(a.onscreen, b.onscreen), line: a.line && b.line ? { ...a.line, text: join(a.line.text, b.line.text) } : a.line ?? b.line });
  }
  // a scene is at least two seconds
  out = out.map((s) => ({ ...s, sec: Math.max(2, Math.round(s.sec * 10) / 10) }));
  return out;
}
