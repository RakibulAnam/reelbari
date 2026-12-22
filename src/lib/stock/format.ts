import { countWords, lengthBudget } from "../director/plan";
import { DOC_MOODS, docProblems, repairDoc } from "../director/scriptdoc";
import { FIXED_SOUNDS } from "../director/soundwords";
import { GENRES, type Genre } from "../director/craft";
import { DOC_DOS, DOC_REACTS } from "../../remotion/schema";
import { BOTTOMS, EXTRAS, HAIRS, TOPS } from "../../remotion/vocab";
import { PLACE_KINDS } from "../studio/palettes";

/**
 * One ready script of the stock (the format of docs/script-stock/PROMPT.md) and the check every one passes before it
 * is stored. The rules are those of docs/script-stock/check.ts, which sorts a batch for its writer; this one guards the
 * door of the table. Pure.
 */
export type StockItem = { kind: "visual" | "action" | "line" | "react" | "sfx" | "text"; text?: string; who?: string; do?: string; thing?: string; to?: string; mood?: string; how?: string; present?: string[] };
export type StockCharacter = { id: string; name: string; kind: "human" | "creature"; gender: "male" | "female"; age: "child" | "young" | "adult" | "old"; trait?: string; voice?: string; hair?: string; top?: string; bottom?: string; extras?: string[]; look?: string };
export type StockScript = {
  id: string; seconds: 30 | 70; genres: Genre[]; mode: "dialogue-sketch" | "narrated-story" | "monologue"; title: string; logline: string; music: string;
  characters: StockCharacter[]; props?: { id: string; what: string }[]; places: { id: string; kind: string; time: "day" | "evening" | "night"; detail?: string }[];
  sections: { start: number; end: number; name: string; place: string; items: StockItem[] }[];
};

const OK = {
  genres: GENRES as readonly string[], mode: ["dialogue-sketch", "narrated-story", "monologue"], music: ["comic", "tense", "sad", "warm", "heroic", "spooky", "romantic", "cinematic"],
  age: ["child", "young", "adult", "old"], place: PLACE_KINDS as readonly string[], time: ["day", "evening", "night"], kind: ["visual", "action", "line", "react", "sfx", "text"],
};
const LIMIT = {
  30: { words: [38, 62], lines: [5, 8], sections: [4, 5], line: 15, speakers: 3, actions: 2 },
  70: { words: [98, 151], lines: [9, 12], sections: [5, 6], line: 18, speakers: 4, actions: 4 },
} as const;
const list = <T>(v: T[] | undefined | null): T[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);

/** Small slips the app can put right by itself: a cap among the extras is a hair value, an unknown extra goes, an unknown action is "other". */
export function tidyStock(s: StockScript): StockScript {
  return {
    ...s,
    characters: list(s.characters).map((c) => (Array.isArray(c.extras) ? { ...c, hair: c.kind !== "creature" && c.extras.includes("cap") ? "cap" : c.hair, extras: c.extras.filter((x) => (EXTRAS as readonly string[]).includes(x)) } : c)),
    sections: list(s.sections).map((x) => ({ ...x, items: list(x.items).map((i) => (i.kind === "action" && !(DOC_DOS as readonly string[]).includes(i.do ?? "") ? { ...i, do: "other" } : i)) })),
  };
}

/** Everything wrong with one script (empty: it may be stored). */
export function stockProblems(raw: unknown): string[] {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return ["not a script"];
  const s = tidyStock(raw as StockScript), why: string[] = [], lim = LIMIT[s.seconds];
  if (!lim || !new RegExp(`^S${s.seconds}-\\d{3,5}$`).test(String(s.id ?? ""))) return ["bad id or seconds"];
  const one = (all: readonly string[], v: unknown, what: string) => { if (!all.includes(String(v))) why.push(`${what} "${v}" is not in the list`); };
  if (!Array.isArray(s.genres) || !s.genres.length) why.push("no genre"); else s.genres.forEach((g) => one(OK.genres, g, "genre"));
  one(OK.mode, s.mode, "mode"); one(OK.music, s.music, "music");
  for (const k of ["title", "logline"] as const) if (typeof s[k] !== "string" || !/[ঀ-৿]/.test(s[k])) why.push(`no Bangla ${k}`);
  const cast = new Set(s.characters.map((c) => c.id)), props = new Set(list(s.props).map((p) => p.id)), places = new Set(list(s.places).map((p) => p.id));
  if (!cast.size || cast.size > 6) why.push(`${cast.size} characters (1 to 6)`);
  if (cast.size !== s.characters.length) why.push("two characters with one id");
  for (const c of s.characters) {
    if (!/^[a-z][a-z0-9_-]{0,23}$/.test(String(c.id ?? ""))) why.push(`bad character id "${c.id}"`);
    one(OK.age, c.age, "age");
    if (c.kind === "creature") { if (!c.look) why.push(`${c.id} has no look`); } else { one(HAIRS, c.hair, "hair"); one(TOPS, c.top, "top"); one(BOTTOMS, c.bottom, "bottom"); }
    if (!/[ঀ-৿]/.test(c.name ?? "")) why.push(`the name of ${c.id} is not Bangla`);
  }
  for (const p of list(s.places)) { one(OK.place, p.kind, "place"); one(OK.time, p.time, "time"); }
  const secs = s.sections, items = secs.flatMap((x) => x.items), lines = items.filter((i) => i.kind === "line");
  secs.forEach((x, i) => { if (x.start !== (i ? secs[i - 1].end : 0) || !(x.end > x.start)) why.push(`the times of section ${i + 1} do not follow on`); if (!places.has(x.place)) why.push(`section ${i + 1} has an unknown place`); });
  if (secs.at(-1)?.end !== s.seconds) why.push("does not end on time");
  for (const i of items) {
    one(OK.kind, i.kind, "item");
    if (i.kind === "line") {
      if (i.who !== "narrator" && !cast.has(i.who ?? "")) why.push(`unknown speaker ${i.who}`);
      one(DOC_MOODS, i.mood, "mood");
      if (/[A-Za-z0-9০-৯]/.test(i.text ?? "")) why.push(`English letters or digits in: ${i.text}`);
      if (countWords(i.text ?? "") > lim.line) why.push(`line too long (${countWords(i.text ?? "")} words): ${i.text}`);
    } else if (i.kind === "action") {
      if (!cast.has(i.who ?? "")) why.push(`action by unknown ${i.who}`);
      if (i.thing && !props.has(i.thing) && !cast.has(i.thing)) why.push(`unknown thing ${i.thing}`);
      if (i.to && !cast.has(i.to) && !props.has(i.to) && !places.has(i.to)) why.push(`unknown target ${i.to}`);
    } else if (i.kind === "react") { one(DOC_REACTS, i.do, "react"); if (!cast.has(i.who ?? "")) why.push(`react by unknown ${i.who}`); }
    else if (i.kind === "sfx") one(Object.keys(FIXED_SOUNDS), i.text, "sound");
    else if (i.kind === "visual") { const p = i.present ?? []; if (p.length > 3) why.push("more than 3 people in a picture"); p.forEach((w) => { if (!cast.has(w)) why.push(`unknown ${w} in a picture`); }); }
  }
  const between = (n: number, [a, b]: readonly [number, number], what: string) => { if (n < a || n > b) why.push(`${n} ${what} (wanted ${a} to ${b})`); };
  between(lines.reduce((n, l) => n + countWords(l.text ?? ""), 0), lim.words, "spoken words"); between(lines.length, lim.lines, "lines"); between(secs.length, lim.sections, "sections");
  const voices = new Set(lines.map((l) => l.who)), acts = items.filter((i) => i.kind === "action").length, told = lines.filter((l) => l.who === "narrator").length;
  if ([...voices].filter((w) => w !== "narrator").length > lim.speakers) why.push("too many speakers");
  if (acts < lim.actions) why.push(`only ${acts} actions (wanted ${lim.actions} or more)`);
  if (s.mode === "narrated-story" && told < 2) why.push("a narrated story with no narrator");
  if (s.mode === "dialogue-sketch" && told > 1) why.push("a dialogue sketch with a narrator");
  if (s.mode === "monologue" && voices.size > 1) why.push("a monologue with more than one speaker");
  if (countWords(lines.at(-1)?.text ?? "") > 13) why.push("last line too long");
  if (/(?:^|[^\p{L}\p{M}])(জল|স্নান|জলখাবার|অতঃপর|তথাপি|যাহা|তাহা)(?=[^\p{L}\p{M}]|$)/u.test(lines.map((l) => l.text).join(" "))) why.push("Kolkata or book words");
  // the app's own reader, and its own list of problems
  try {
    const read = repairDoc(stockDocRaw(s), s.seconds, s.characters.map((c) => ({ id: c.id, name: c.name })));
    if (read.added.length) why.push(`speakers the app does not know: ${read.added.map((x) => x.name).join(", ")}`);
    why.push(...docProblems(read.doc, lengthBudget(s.seconds), "bn", false));
  } catch (e) { why.push(`the app cannot read it: ${e instanceof Error ? e.message.slice(0, 120) : e}`); }
  return [...new Set(why)];
}

/** The script in the app's own script format: the sounds under their Bangla names, everything else as written. */
export const stockDocRaw = (s: StockScript) => ({
  title: s.title, format: `${s.seconds}-second vertical reel (9:16)`, notes: [], music: s.music, genres: s.genres, mode: s.mode,
  props: list(s.props).map((p) => ({ id: p.id, name: p.what })), places: s.places.map((p) => ({ id: p.id, name: p.kind, look: `${p.detail ?? ""} (${p.time})`.trim() })),
  sections: s.sections.map((x) => ({ ...x, items: x.items.map((i) => (i.kind === "sfx" ? { kind: "sfx", sound: i.text, text: FIXED_SOUNDS[i.text as keyof typeof FIXED_SOUNDS] ?? i.text } : i)) })),
});

/** Every top-level { … } in a text, whatever is around it: JSONL, an array, code fences, a chat. */
export function stockObjects(t: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < t.length; i++) {
    if (t[i] !== "{") continue;
    let depth = 0, str = false, j = i;
    for (; j < t.length; j++) {
      const c = t[j];
      if (str) { if (c === "\\") j++; else if (c === '"') str = false; continue; }
      if (c === '"') str = true; else if (c === "{") depth++; else if (c === "}" && --depth === 0) break;
    }
    if (depth) { const next = t.indexOf('\n{"id"', i + 1); if (next < 0) { out.push(t.slice(i)); break; } out.push(t.slice(i, next)); i = next; continue; }
    out.push(t.slice(i, j + 1)); i = j;
  }
  return out;
}
const norm = (t: string) => t.replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
const grams = (t: string) => { const w = norm(t).split(" "); return new Set(w.slice(2).map((_, i) => w.slice(i, i + 3).join(" "))); };
/** A set of files' texts read into good scripts and the reasons the others are left out, twins included. */
export function readStock(texts: string[]): { good: StockScript[]; bad: { id: string; why: string[] }[] } {
  const good: StockScript[] = [], bad: { id: string; why: string[] }[] = [], ids = new Set<string>(), titles = new Map<string, string>(), ends = new Map<string, string>(), seen: { id: string; g: Set<string> }[] = [];
  for (const src of texts.flatMap(stockObjects)) {
    let raw: StockScript;
    try { raw = JSON.parse(src) as StockScript; } catch { bad.push({ id: src.match(/"id"\s*:\s*"(S\d+-\d+)"/)?.[1] ?? "?", why: ["not valid JSON (cut off?)"] }); continue; }
    const why = stockProblems(raw), id = String(raw?.id ?? "?");
    if (ids.has(id)) why.push("this id came twice; the first one is kept");
    if (why.length) { bad.push({ id, why }); continue; }
    const s = tidyStock(raw), said = s.sections.flatMap((x) => x.items).filter((i) => i.kind === "line").map((i) => i.text ?? ""), last = norm(said.at(-1) ?? ""), g = grams(said.join(" "));
    const twin = seen.find((x) => { let n = 0; for (const k of g) if (x.g.has(k)) n++; return n / Math.max(1, Math.min(g.size, x.g.size)) > 0.3; });
    if (twin) why.push(`too like ${twin.id}`);
    if (titles.has(norm(s.title))) why.push(`same title as ${titles.get(norm(s.title))}`);
    if (ends.has(last)) why.push(`same last line as ${ends.get(last)}`);
    if (why.length) { bad.push({ id, why }); continue; }
    ids.add(id); titles.set(norm(s.title), id); ends.set(last, id); seen.push({ id, g }); good.push(s);
  }
  return { good, bad };
}
