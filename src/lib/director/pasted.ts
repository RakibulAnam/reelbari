/**
 * A pasted script inside the timed script format. The model stages it (sections, what is seen, what is done, sounds,
 * how a line is said); the words, their order and who says them come from the user, put in here by code. Whatever a
 * model returns, the reel says exactly what the user wrote.
 */
import type { DocItem, DocSection, ScriptDoc } from "@/remotion/schema";
import { countWords, wpsOf, type ScriptLine } from "./plan";
import { headingOf } from "./spoken";
import { retime, saidAloud, slugId, type CastRef } from "./scriptdoc";

const toks = (t: string) => new Set(t.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean));
/** How alike two lines are, 0..1 (shared words over the shorter line, so a line the model split still matches). */
function alike(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let n = 0;
  for (const w of a) if (b.has(w)) n++;
  return n / Math.min(a.size, b.size) * (0.6 + 0.4 * (n / Math.max(a.size, b.size)));
}

/**
 * For each of the user's lines, the model's line that stands where it belongs. Matches never cross, so the user's
 * order holds. `sure`: the line itself was found there, not only its place. When the model's lines are other words altogether (it translated them), they are paired by position.
 */
function homes(theirs: string[], models: string[]): { home: number[]; sure: boolean[] } {
  const n = theirs.length, m = models.length;
  if (!m) return { home: theirs.map(() => -1), sure: theirs.map(() => false) };
  const A = theirs.map(toks), B = models.map(toks);
  const best = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  const score = (i: number, j: number) => { const v = alike(A[i], B[j]); return v >= 0.35 ? v : -1; };
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
    const s = score(i, j);
    best[i][j] = Math.max(best[i + 1][j], best[i][j + 1], s > 0 ? s + best[i + 1][j + 1] : 0);
  }
  const home = new Array<number>(n).fill(-1);
  for (let i = 0, j = 0; i < n && j < m;) {
    const s = score(i, j);
    if (s > 0 && best[i][j] === s + best[i + 1][j + 1]) { home[i] = j; i++; j++; } else if (best[i][j] === best[i + 1][j]) i++; else j++;
  }
  const sure = home.map((h) => h >= 0);
  if (sure.filter(Boolean).length < n * 0.3) return { home: theirs.map((_, i) => Math.min(m - 1, Math.floor((i * m) / n))), sure: theirs.map(() => false) };
  // a line the model lost goes right after the user's line before it (or before the first one it kept)
  let last = home.find((h) => h >= 0) ?? 0;
  return { home: home.map((h) => (last = h >= 0 ? h : last)), sure };
}

const key = (v: string) => v.trim().toLowerCase().replace(/\s+/g, " ");
/**
 * The cast id of every speaker label, one person per label: the person of that very name first, then whoever the
 * model gave most of the label's lines to, then a close name, then a new person of that name. Two labels never
 * share one person ("মা" is not "মামা").
 */
export function speakersOf(lines: ScriptLine[], cast: CastRef[], votes: Map<string, string[]> = new Map()): { idOf: (label: string) => string; added: { id: string; name: string }[] } {
  const labels = [...new Map(lines.filter((l) => l.label).map((l) => [key(l.label), l.label])).entries()];
  const ids = new Map<string, string>(), taken = new Set<string>();
  const take = (label: string, id: string | undefined) => { if (id && !taken.has(id) && !ids.has(label)) { ids.set(label, id); taken.add(id); } };
  for (const [l] of labels) take(l, cast.find((c) => key(c.id) === l || (c.name && key(c.name) === l))?.id);
  for (const [l] of labels) {
    const n = new Map<string, number>();
    for (const v of votes.get(l) ?? []) if (cast.some((c) => c.id === v)) n.set(v, (n.get(v) ?? 0) + 1);
    take(l, [...n].filter(([id]) => !taken.has(id)).sort((a, b) => b[1] - a[1])[0]?.[0]);
  }
  for (const [l] of labels) take(l, cast.find((c) => !taken.has(c.id) && c.name && (key(c.name).startsWith(`${l} `) || l.startsWith(`${key(c.name)} `)))?.id);
  const added: { id: string; name: string }[] = [];
  for (const [l, label] of labels) {
    if (ids.has(l)) continue;
    let id = slugId(label) || `person${added.length + 1}`;
    while (cast.some((c) => c.id === id) || added.some((a) => a.id === id)) id += "2";
    added.push({ id, name: label.slice(0, 24) });
    ids.set(l, id);
  }
  return { idOf: (label) => ids.get(key(label)) ?? "narrator", added };
}

const lineItem = (l: ScriptLine, who: string, how = "", mood?: string): DocItem => ({ kind: "line", who, how, text: l.text, sound: "", ...(mood ? { mood } : {}) });
/** the most items the format keeps in one section (schema.ts DocSectionSchema): more would be cut off without a word */
const SECTION_ITEMS = 16;

/** The model's staging with the user's own lines in it: exactly theirs, in their order, said by their people. */
export function putLinesBack(doc: ScriptDoc, lines: ScriptLine[], cast: CastRef[], seconds: number): { doc: ScriptDoc; added: { id: string; name: string }[] } {
  const said = doc.sections.flatMap((s) => s.items.filter((i) => i.kind === "line"));
  const { home, sure } = homes(lines.map((l) => l.text), said.map((i) => i.text));
  const votes = new Map<string, string[]>();
  lines.forEach((l, i) => { const who = said[home[i]]?.who; if (sure[i] && l.label && who && who !== "narrator") votes.set(key(l.label), [...(votes.get(key(l.label)) ?? []), who]); });
  const { idOf, added } = speakersOf(lines, cast, votes);
  const used = new Set<number>(), whole = lines.map((l) => l.text).join(" ");
  const make = (i: number): DocItem => {
    const l = lines[i], there = said[home[i]];
    // the direction ("whispering") belongs to the first of the lines that stand here
    const how = there && !used.has(home[i]) ? there.how ?? "" : "";
    const mood = there && !used.has(home[i]) ? there.mood : undefined;
    used.add(home[i]);
    // no label in the script: told by the narrator, unless it is said TO somebody; then the model's reading of who says it
    return lineItem(l, l.narration ? "narrator" : l.label ? idOf(l.label) : (saidAloud(l.text, whole, cast.map((c) => c.name)) && there?.who) || "narrator", how, mood);
  };
  let k = -1;
  let sections: DocSection[] = doc.sections.map((s, si) => {
    const items = s.items.flatMap((it) => {
      if (it.kind !== "line") return [it];
      k++;
      return lines.flatMap((_, i) => (home[i] === k ? [make(i)] : []));
    });
    // the model wrote no lines at all: the user's are shared out over its sections, in order
    if (!said.length) items.push(...lines.flatMap((_, i) => (Math.min(doc.sections.length - 1, Math.floor((i * doc.sections.length) / lines.length)) === si ? [make(i)] : [])));
    return { ...s, items };
  }).filter((s) => s.items.length);
  sections = sections.flatMap((s) => {
    const items = s.items.slice();
    // too full: the staging gives way, never a line (the section's first picture stays)
    for (let i = items.length - 1; i > 0 && items.length > SECTION_ITEMS; i--) if (items[i].kind !== "line") items.splice(i, 1);
    if (items.length <= SECTION_ITEMS) return [{ ...s, items }];
    const mid = Math.ceil(items.length / 2), t = (s.start + s.end) / 2;
    return [{ ...s, end: t, items: items.slice(0, mid) }, { ...s, start: t, items: items.slice(mid) }];
  });
  return { doc: { ...doc, sections: retime(sections, seconds) }, added };
}

/** The user's lines alone in the format, for when a model's staging cannot hold them. */
export function docFromLines(lines: ScriptLine[], title: string, cast: CastRef[], seconds: number): { doc: ScriptDoc; added: { id: string; name: string }[] } {
  const { idOf, added } = speakersOf(lines, cast);
  const per = Math.max(3, Math.ceil(lines.length / 5)), scenes = lines.some((l) => l.before?.some((b) => b.scene)), wps = wpsOf(lines.map((l) => l.text).join(" "));
  // their own headings and directions are the staging: a heading opens a section, a direction is something that is done
  const labels = [...new Set(lines.map((l) => l.label).filter(Boolean))], doer = (t: string) => labels.map((l) => ({ l, at: t.toLowerCase().indexOf(l.toLowerCase().split(/\s+/)[0]) })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at)[0]?.l;
  const sections: DocSection[] = []; let cur: DocSection | undefined, n = 0;
  lines.forEach((l) => {
    const open = (name = "") => { cur = { start: sections.length, end: sections.length + 1, name, items: [] }; sections.push(cur); n = 0; };
    if (!cur || (!scenes && n >= per)) open();
    const stage = (l0: ScriptLine["before"]) => { for (const b of l0 ?? []) {
      if (b.scene) { if (cur!.items.length || !sections.length) open(); const place = headingOf(b.text)?.rest || b.text; cur!.items.push({ kind: "visual", who: "", how: "", text: place, sound: "" }); continue; }
      const who = doer(b.text); cur!.items.push(who && cur!.items.length ? { kind: "action", who: idOf(who), how: "", text: b.text, sound: "", do: "other" } : { kind: "visual", who: "", how: "", text: b.text, sound: "" });
    } };
    stage(l.before);
    if (cur!.items.length >= SECTION_ITEMS - 1) open();
    cur!.items.push(lineItem(l, l.label ? idOf(l.label) : "narrator")); n++; stage(l.after); cur!.end = cur!.start + cur!.items.reduce((k, x) => k + (x.kind === "line" ? countWords(x.text) / wps + 0.5 : 1), 0);
  });
  let at = 0; for (const q of sections) { const d = q.end - q.start; q.start = at; q.end = at += d; }
  return { doc: { title, format: `${seconds}-second vertical reel (9:16)`, sections: retime(sections, seconds), notes: [] }, added };
}
