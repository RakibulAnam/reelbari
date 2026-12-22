/**
 * The retelling: a story written in English by the cheap story model, told again in spoken Bangladeshi Bangla by a
 * better one. Retold, never translated. This file is the pure part: what is sent, how the answer is judged, and how
 * it is put back. The prompt is the one the owner's ten-story test used (docs/RENDERING_AND_LAUNCH.md 5e), with the
 * pictures added, since the user reads them on the script page.
 */
import type { ScriptDoc } from "@/remotion/schema";
import { countWords } from "./plan";
import { FORMAT_RESIDUE } from "./scriptdoc";

/** One piece of text the viewer or the user will read or hear, and where its retelling goes. */
export type Slot = { kind: "line" | "see" | "how" | "sound" | "screen" | "name"; who?: string; text: string; set: (t: string) => void };
export type Person = { id: string; name?: string; gender?: string; age?: string; role?: string };

export const RETELL_SYSTEM = `You write the spoken lines of short animated reels for viewers in Bangladesh. You get a finished story in English and tell it again in Bangla.
RETELL, never translate word for word. For every line ask: what would this person really say in Bangladesh, out loud, in this moment?
- Natural spoken Bangladeshi Bangla (চলিত, as people talk in Dhaka or a village), not book Bangla and not Kolkata Bangla (পানি, not জল; গোসল, not স্নান).
- Choose তুই / তুমি / আপনি from the relationship and keep it the same all through.
- Keep the story, the order, who speaks, and its feeling (genre says which: a horror stays quiet and cold, a romance never says "ভালোবাসি", a comedy keeps its joke). If a joke or idiom does not work in Bangla, use one that does and lands the same point.
- The last line carries the surprise: make it the sharpest line, the surprise in its last words.
- Everyday English words Bangladeshis use (অফিস, মোবাইল, বস) are fine, in Bangla letters. Numbers as words.
- Each line must be sayable in the same time as the English one: at most as many words as the English line, never more than 14.
The items, in the order they happen, by kind:
- line: spoken by "who". Only the words the person says: no name, no number, no quotation marks.
- see: what we see. Plain Bangla, every person, object, place, time and weather kept, at most 25 words.
- how: how the next line is said, at most 5 words. sound: a sound we hear, at most 6 words. screen: words shown on screen. name: the name of a part of the story, at most 4 words.
Return ONLY minified JSON: {"title":"…","names":{"<person id>":"name in Bangla"},"items":[{"i":0,"text":"…"}]} with every item, in order, by its number i.`;

export const retellUser = (title: string, story: { premise?: string; twist?: string; genre?: string[] }, people: Person[], slots: Slot[]) =>
  JSON.stringify({ title, premise: story.premise, twist: story.twist, ...(story.genre?.length ? { genre: story.genre } : {}), people, items: slots.map((s, i) => ({ i, kind: s.kind, ...(s.who ? { who: s.who } : {}), text: s.text })) });

export type Retold = { title: string; names: Record<string, string>; items: string[] };
const bangla = (t: string) => { const b = (t.match(/[\u0980-\u09FF]/g) ?? []).length, a = (t.match(/[A-Za-z]/g) ?? []).length; return b > a; };
const plain = (t: string) => t.replace(/^[\s"“”'‘’«»]+|[\s"“”'‘’«»]+$/g, "").replace(/\s+/g, " ").trim();

/** The answer, or what is wrong with it in words for the model. Every item must be there, in Bangla; a line must be only words to say. */
export function readRetold(raw: unknown, slots: Slot[]): { ok: Retold } | { problems: string[] } {
  const o = (raw && typeof raw === "object" ? raw : {}) as { title?: unknown; names?: unknown; items?: unknown };
  const got = new Map<number, string>();
  if (Array.isArray(o.items)) for (const it of o.items as { i?: unknown; text?: unknown }[]) if (it && typeof it.text === "string" && Number.isInteger(Number(it.i))) got.set(Number(it.i), plain(it.text));
  const problems: string[] = [];
  const missing = slots.map((_, i) => i).filter((i) => !got.get(i));
  if (missing.length) problems.push(`Items missing or empty: ${missing.slice(0, 12).join(", ")}. Return every item from 0 to ${slots.length - 1}.`);
  slots.forEach((s, i) => {
    const t = got.get(i);
    if (!t) return;
    if (!bangla(t)) problems.push(`Item ${i} is not in Bangla script.`);
    else if (s.kind === "line" && FORMAT_RESIDUE.test(t)) problems.push(`Item ${i} has formatting text in it: only the words the person says.`);
    else if (s.kind === "line" && countWords(t) > Math.max(16, countWords(s.text) + 4)) problems.push(`Item ${i} is ${countWords(t)} words; say it in at most ${Math.min(14, Math.max(4, countWords(s.text)))}.`);
  });
  if (problems.length) return { problems: problems.slice(0, 12) };
  const names = Object.fromEntries(Object.entries(o.names && typeof o.names === "object" ? (o.names as Record<string, unknown>) : {}).filter((e): e is [string, string] => typeof e[1] === "string" && bangla(e[1])).map(([k, v]) => [k, plain(v).slice(0, 24)]));
  const title = typeof o.title === "string" && bangla(o.title) ? plain(o.title).slice(0, 100) : "";
  return { ok: { title, names, items: slots.map((_, i) => got.get(i)!) } };
}

/** Every text of a timed script the user reads or the viewer hears. */
export function docSlots(doc: ScriptDoc): Slot[] {
  const out: Slot[] = [];
  for (const s of doc.sections) {
    if (s.name) out.push({ kind: "name", text: s.name, set: (t) => { s.name = t; } });
    for (const it of s.items) {
      if (it.kind === "line" && it.how) out.push({ kind: "how", text: it.how, set: (t) => { it.how = t.slice(0, 60); } });
      out.push({ kind: it.kind === "line" ? "line" : it.kind === "sfx" ? "sound" : it.kind === "text" ? "screen" : "see", ...(it.kind === "line" ? { who: it.who || "narrator" } : {}), text: it.text, set: (t) => { it.text = t; } });
    }
  }
  return out;
}

/** The same for an explainer's raw scenes: the lines, the headlines, and every word on its charts. */
export function sceneSlots(scenes: Record<string, unknown>[]): Slot[] {
  const out: Slot[] = [];
  const put = (o: Record<string, unknown>, k: string, kind: Slot["kind"], who?: string) => {
    const v = o[k];
    // a bare number or symbol needs no telling
    if (typeof v === "string" && /[A-Za-z]{2}/.test(v)) out.push({ kind, text: v, ...(who ? { who } : {}), set: (t) => { o[k] = t; } });
  };
  const each = (v: unknown, fn: (o: Record<string, unknown>) => void) => { if (Array.isArray(v)) for (const x of v) if (x && typeof x === "object") fn(x as Record<string, unknown>); };
  for (const sc of scenes) {
    put(sc, "headline", "screen"); put(sc, "subtext", "see"); put(sc, "voiceover", "line", typeof sc.speaker === "string" && sc.speaker && sc.narrated !== true ? sc.speaker : "narrator");
    // the highlighted words were words of the English headline
    delete sc.emphasis;
    const v = sc.visual as Record<string, unknown> | undefined;
    if (v && typeof v === "object") {
      for (const k of ["title", "unit", "left", "right"]) put(v, k, "screen");
      each(v.items, (it) => { put(it, "label", "screen"); put(it, "note", "screen"); });
      each(v.points, (it) => put(it, "x", "screen"));
      each(v.rounds, (it) => { put(it, "label", "screen"); put(it, "unit", "screen"); });
    }
    each(sc.cards, (c) => put(c, "text", "screen"));
    const chat = sc.chat as Record<string, unknown> | undefined;
    if (chat && typeof chat === "object") { put(chat, "contact", "screen"); each(chat.messages, (m) => put(m, "text", "screen")); }
  }
  return out;
}
