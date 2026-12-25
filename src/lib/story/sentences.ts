import type { SceneTimeline } from "../../remotion/schema";
import type { Sentence } from "./types";

/**
 * The user's own words, cut into numbered sentences. Nothing here changes a word: a sentence only knows which scene says it and
 * which of that scene's words are its own. What the script says and nobody reads aloud (a direction, a scene heading) is a
 * `picture`: the film shows it. A turn somebody speaks is one sentence, however many stops it has.
 */
const N = (s: string) => s.normalize("NFC");
const HEAD = new RegExp(N("^(?:#+\\s*)?(?:SCENE|দৃশ্য|সিন)\\s*[\\d০-৯]*\\s*[:：.\\-–]?\\s*(.*)$"), "i"), LINE = /^\**((?:Mrs\.|Mr\.|Dr\.|Ms\.)?[^:：.!?।"“]{1,28}?)\**\s*[:：]\**\s*(.+)$/, TELLER = new RegExp(N("^(?:narrator|narration|voice ?-?over|v\\.?o\\.?|বর্ণনাকারী|বর্ণনা|কথক)$"), "i");
const LATIN: Record<string, string> = Object.fromEntries("ক খ গ ঘ ঙ চ ছ জ ঝ ট ঠ ড ঢ ণ ত থ দ ধ ন প ফ ব ভ ম য র ল শ ষ স হ ং ৎ".split(" ").map((c, i) => [c, "k k g g n s s j j t t d d n t t d d n p p b b m j r l s s s h n t".split(" ")[i]]));
/** a name by its consonants, in whichever letters it is written: "গুল্টু" and "gultu" are the same person */
export const soundOf = (name: string): string => (/[\u0980-\u09ff]/.test(name) ? [...name.normalize("NFD")].map((c) => LATIN[c] ?? "").join("") : name.toLowerCase().replace(/ph/g, "p").replace(/bh|v|w(?=[aeiou])/g, "b").replace(/ch|c(?=[eih])/g, "s").replace(/([kgtdsj])h/g, "$1").replace(/z/g, "j").replace(/[cq]/g, "k").replace(/f/g, "p").replace(/[^bdghjklmnprst]/g, "")).replace(/(.)\1+/g, "$1");
export const wordsOf = (s: string): string[] => N(s).split(/\s+/).filter(Boolean);
const bare = (w: string) => N(w).toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "");
/** at every full stop; "Mrs.", "3.5", "a.m." and "J. K." are none */
export function stops(text: string): string[] {
  return (N(text).replace(/\b(Mrs|Mr|Dr|Ms|St|Prof|vs|etc(?=\.,))\./g, "$1\u0001").replace(/\b([apAP])\.\s?[mM]\.(?=\s+\p{Ll}|,|;)/gu, "$1\u0001m\u0001").replace(/\b([ap])\.(?=m\b)/gi, "$1\u0001").replace(/\b\p{Lu}(?:\.\s?\p{Lu})+\.(?=\s\p{Lu})/gu, (m) => m.replace(/\./g, "\u0001")).match(/(?:[^।.!?]|\.(?=\d))+[।.!?…]*["”’)]*|[।.!?]+/g) ?? []).map((x) => x.replace(/\u0001/g, ".").trim()).filter((x) => /[\p{L}\p{N}]/u.test(x));
}
type Unit = { text: string; label?: string; picture?: true; /** a line of a play with no name before it: told or only shown, the reel says which */ open?: true };
/** the script as it was typed: who says what, and what is only to be seen */
export function unitsOf(source: string): Unit[] {
  const out: Unit[] = [], play = source.split("\n").some((l) => LINE.test(l.trim()));
  for (const raw of source.split("\n")) {
    const l = raw.trim(); if (!l) continue;
    const h = HEAD.exec(l); if (h && /^(?:#|scene|সিন|দৃশ্য)/i.test(N(l))) { out.push(...stops(h[1]).map((text) => ({ text, picture: true as const }))); continue; }
    if (/^[([].*[)\]]$/.test(l)) { out.push(...stops(l.slice(1, -1)).map((text) => ({ text, picture: true as const }))); continue; }
    const m = LINE.exec(l);
    if (!m) { out.push(...stops(l).map((text): Unit => ({ text, ...(play ? { open: true } : {}) }))); continue; }
    // a direction inside a line ("(crying) Help!") is not read aloud
    const said = m[2].replace(/\s*[([][^)\]]{1,60}[)\]]\s*/g, " ").trim(), label = m[1].trim(); if (!said) continue;
    if (TELLER.test(N(label))) out.push(...stops(said).map((text) => ({ text }))); else out.push({ text: said, label });
  }
  return out;
}
/** the longest run of equal words of a and b in order, as pairs of places */
function pairs(a: string[], b: string[]): Map<number, number> {
  const W = b.length + 1, L = new Uint16Array((a.length + 1) * W), out = new Map<number, number>();
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i * W + j] = a[i] && a[i] === b[j] ? L[(i + 1) * W + j + 1] + 1 : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]);
  for (let i = 0, j = 0; i < a.length && j < b.length;) if (a[i] && a[i] === b[j]) { out.set(i, j); i++; j++; } else if (L[(i + 1) * W + j] >= L[i * W + j + 1]) i++; else j++;
  return out;
}
/** who says a scene's line, when nobody tells it */
export function speakerOf(t: SceneTimeline, n: number): string | undefined { const s = t.scenes[n]; return s?.speaker && s.narrated !== true && [...(t.characters ?? []), ...(t.things ?? [])].some((c) => c.id === s.speaker) ? s.speaker : undefined; }
export function sentencesOf(t: SceneTimeline, source?: string): Sentence[] {
  const said = t.scenes.map((s) => wordsOf(s.voiceover ?? "")), flat = said.flatMap((w, scene) => w.map((x, k) => ({ w: bare(x), scene, k })));
  const speaker = (n: number) => speakerOf(t, n);
  const units = source?.trim() ? unitsOf(source) : [], a = units.flatMap((u, n) => (u.picture ? [] : wordsOf(u.text).map((w) => ({ w: bare(w), n })))), hit = pairs(a.map((x) => x.w), flat.map((x) => x.w));
  const real = flat.filter((x) => x.w).length;
  // in a script with names before the lines, what has none is a direction, unless the reel reads it aloud
  units.forEach((u, i) => { if (!u.open) return; const l = a.flatMap((x, k) => (x.n === i && x.w ? [hit.has(k)] : [])); if (l.filter(Boolean).length < 0.6 * l.length) { u.picture = true; a.forEach((x, k) => { if (x.n === i) hit.delete(k); }); } });
  if (units.length && real && hit.size >= 0.7 * real) {
    let at = 0; const out: Sentence[] = [];
    units.forEach((u, i) => {
      const mine = u.picture ? [] : a.map((x, k) => (x.n === i ? hit.get(k) : undefined)).filter((k): k is number => k !== undefined).map((k) => flat[k]), n = out.length + 1;
      // a line the reel left out: nobody hears it, so nothing is shown for it either
      if (!u.picture && !mine.length) { if (wordsOf(u.text).length > 2 && !u.label) out.push({ n, text: u.text, picture: true, scene: at, from: -1, to: -1 }); return; }
      if (u.picture) { out.push({ n, text: u.text, picture: true, scene: at, from: -1, to: -1 }); return; }
      // (one sentence read over two scenes belongs to the one with most of it)
      const count = new Map<number, number>(); for (const m of mine) count.set(m.scene, (count.get(m.scene) ?? 0) + 1);
      const scene = [...count].sort((x, y) => y[1] - x[1] || x[0] - y[0])[0][0], ks = mine.filter((m) => m.scene === scene).map((m) => m.k); at = scene;
      const who = u.label ? speaker(scene) ?? named(t, u.label) : undefined;
      out.push({ n, text: u.text, ...(who ? { says: who } : {}), scene, from: Math.min(...ks), to: Math.max(...ks) });
    });
    // no word of a scene belongs to nobody: between two sentences the first one goes on
    for (const s of out) if (s.from >= 0) { const next = out.find((q) => q.n > s.n && q.scene === s.scene && q.from >= 0), first = !out.some((q) => q.n < s.n && q.scene === s.scene && q.from >= 0); if (first) s.from = 0; s.to = next ? Math.max(s.from, next.from - 1) : said[s.scene].length - 1; }
    // …and a scene nobody has a sentence for is told by its own words
    t.scenes.forEach((_, i) => { if (said[i].length && !out.some((s) => s.scene === i && s.from >= 0)) { const after = out.findIndex((s) => s.scene > i); out.splice(after < 0 ? out.length : after, 0, ...own(t, i, said[i], speaker(i))); } });
    return out.map((s, k) => ({ ...s, n: k + 1 }));
  }
  const out: Sentence[] = [];
  t.scenes.forEach((s, i) => {
    if (said[i].length) {
      // (no script was pasted: what happens stands in the scene's shot text, and over a spoken line nowhere else)
      const mine = own(t, i, said[i], speaker(i)), shot = (s.shot ?? "").trim(), words = wordsOf(shot).map(bare).filter((w) => w.length > 3), heard = new Set(said[i].map(bare)); if (mine.length && words.length > 1 && words.filter((w) => heard.has(w)).length < 0.6 * words.length) mine[0] = { ...mine[0], seen: shot.slice(0, 400) };
      out.push(...mine); return;
    }
    // a silent scene tells what its neighbours do not
    const text = (s.shot ?? "").trim(), near = new Set([t.scenes[i - 1], t.scenes[i + 1]].flatMap((q) => wordsOf(`${q?.voiceover ?? ""} ${q?.shot ?? ""}`)).map(bare).filter((w) => w.length > 3)), mine = wordsOf(text).map(bare).filter((w) => w.length > 3);
    if (mine.length && mine.filter((w) => near.has(w)).length < 0.5 * mine.length) out.push(...stops(text).slice(0, 3).map((x): Sentence => ({ n: 0, text: x, picture: true, scene: i, from: -1, to: -1 })));
  });
  return out.map((s, k) => ({ ...s, n: k + 1 }));
}
/** a scene's own words as sentences */
export function own(t: SceneTimeline, scene: number, words: string[], says?: string): Sentence[] {
  if (says) return [{ n: 0, text: t.scenes[scene].voiceover, says, scene, from: 0, to: words.length - 1 }];
  let k = 0; return stops(t.scenes[scene].voiceover).map((text) => { const n = wordsOf(text).length, from = Math.min(k, words.length - 1); k += n; return { n: 0, text, scene, from, to: Math.min(words.length - 1, k - 1) }; });
}
/** the person a label in the script names */
export function named(t: SceneTimeline, label: string): string | undefined {
  const l = N(label).toLowerCase(), w = wordsOf(l).map(bare).filter((x) => x.length > 1);
  return [...(t.characters ?? []).map((c) => ({ id: c.id, name: c.name ?? "" })), ...(t.things ?? []).map((x) => ({ id: x.id, name: x.what ?? "" }))].map((c) => ({ id: c.id, k: wordsOf(`${c.id.replace(/[-_]/g, " ")} ${c.name}`).map(bare).filter((x) => w.includes(x)).length })).filter((x) => x.k).sort((x, y) => y.k - x.k)[0]?.id;
}
