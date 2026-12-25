import type { Sentence } from "./types";

/**
 * AN ANSWER THAT IS STILL BEING WRITTEN. The record comes sentence by sentence, so whatever has arrived whole can be used: an answer
 * that is cut off, late or broken in one place is worth every sentence that is complete. This file reads such a text and reckons,
 * while it comes, how far it will get.
 */
export type Raw = Record<string, unknown>;
export type Arrived = { /** places, people, start and things; null while they are not written whole */ head: Raw | null; /** the head as it was written */ headText: string; beats: Raw[] };
/** from the bracket at `at` to the one that closes it; null when it never closes */
function whole(text: string, at: number): string | null {
  let depth = 0, quoted = false; for (let i = at; i < text.length; i++) { const c = text[i]; if (quoted) { if (c === "\\") i++; else if (c === '"') quoted = false; } else if (c === '"') quoted = true; else if (c === "{" || c === "[") depth++; else if ((c === "}" || c === "]") && --depth === 0) return text.slice(at, i + 1); }
  return null;
}
const parsed = (text: string | null): Raw | null => { if (!text) return null; try { const v = JSON.parse(text); return v && typeof v === "object" && !Array.isArray(v) ? v : null; } catch { return null; } };
export function arrived(text: string): Arrived {
  const open = text.indexOf("{"), m = /"beats"\s*:/.exec(text), headText = open >= 0 && m && m.index > open ? text.slice(open, m.index).replace(/[\s,]+$/, "") : "", beats: Raw[] = [];
  // (each sentence is read by itself: one that is broken takes no other with it)
  if (m) for (const b of text.slice(m.index).matchAll(/\{\s*"s"\s*:\s*"?\d/g)) { const v = parsed(whole(text, m.index + b.index)); if (v) beats.push(v); }
  return { head: headText ? parsed(`${headText}}`) ?? {} : null, headText, beats };
}
/** when no more will come: the sentence that was being written, if all its deeds are there and only what follows from them is not */
export function almost(text: string): Raw | null {
  const all = [...text.matchAll(/\{\s*"s"\s*:\s*"?\d/g)], at = all.at(-1)?.index; if (at === undefined || whole(text, at)) return null;
  const d = /"deeds"\s*:\s*(?=\[)/.exec(text.slice(at)), from = d ? at + d.index + d[0].length : 0, deeds = d ? whole(text, from) : null; return deeds ? parsed(`${text.slice(at, from)}${deeds}}`) : null;
}
/** about how long the record of a sentence is, in letters: measured on 24 stories, right within a quarter */
export const letters = (s: Sentence): number => 230 + 10 * s.text.trim().split(/\s+/).length;
/** the sentences one answer can write within `ms` at `pace` letters a millisecond, and the rest in at most `most` groups for others to write beside it */
export function share(todo: Sentence[], pace: number, ms: number, wait: number, most: number): { own: Sentence[]; rest: Sentence[][] } {
  let left = pace * ms, k = 0; while (k < todo.length && (left -= letters(todo[k])) >= 0) k++;
  const own = todo.slice(0, k), rest = todo.slice(k); if (!rest.length) return { own, rest: [] };
  const all = rest.reduce((n, s) => n + letters(s), 0), room = Math.max(1, pace * Math.max(0, ms - wait)), n = Math.min(most, rest.length, Math.ceil(all / room)), out: Sentence[][] = Array.from({ length: n }, () => []);
  let sum = 0; for (const s of rest) { out[Math.min(n - 1, Math.floor((sum + letters(s) / 2) / all * n))].push(s); sum += letters(s); }
  return { own, rest: out.filter((g) => g.length) };
}
