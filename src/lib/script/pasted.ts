import "server-only";
import { createHash } from "node:crypto";
import { chat, isRefusal, RefusalError } from "../llm";
import { SAMPLE_TIMELINES } from "../../remotion/samples";
import type { Language, SceneTimeline } from "../../remotion/schema";
import { countWords } from "../director/plan";
import { filmTimeline, type Film } from "./film";
import { readText } from "./read";

/** The reader (read.ts) in the app: the model it asks, what it has read already, and its film as a draft. */
const READ = new Map<string, Film | null>(), KEEP = 200;
const keyOf = (topic: string) => createHash("sha256").update(topic).digest("hex");
/** A text read a moment ago (its owner agreed to the shorter film, or pressed again) is not read twice. */
export const alreadyRead = (topic: string): Film | null | undefined => READ.get(keyOf(topic));
/** A text of so many words is minutes of film whatever it holds: its owner is told so before anything is asked or counted. */
export const MOST_WORDS = 1200;
export const tooManyWords = (topic: string): number => { const n = countWords(topic); return n > MOST_WORDS ? n : 0; };

/** The film in a pasted text; null when the text must not be filmed. Throws when no model answers: there is no second reader that guesses. */
export async function readPastedText(topic: string, language: Language): Promise<Film | null> {
  const known = alreadyRead(topic); if (known !== undefined) return known;
  const { film, doubts } = await readText(topic, async (q) => {
    const res = await chat("characters", { messages: q.messages, temperature: 0.2, max_tokens: 16_000 }, { timeoutMs: q.timeoutMs, step: q.step, plain: "medium" }), a = res.choices[0]?.message?.content ?? "";
    if (isRefusal(a, res.choices[0]?.finish_reason)) throw new RefusalError(); if (!a.trim()) throw new Error("the reader's answer is empty"); return a;
  }, { fallback: language, until: Date.now() + 150_000, final: (e) => e instanceof RefusalError });
  if (doubts.length) console.warn(`[reader] still doubtful: ${doubts.join(" | ").slice(0, 300)}`);
  if (READ.size >= KEEP) READ.delete(READ.keys().next().value!); READ.set(keyOf(topic), film); return film;
}

/** The film as the draft its owner reads and then has made. */
export function filmDraft(film: Film, voices: Record<Language, Record<"male" | "female", string>>): SceneTimeline {
  const n = film.narrator ?? { gender: "female" as const, voice: "" };
  return filmTimeline(film, {
    version: 1, fps: 30, theme: SAMPLE_TIMELINES.toon.theme, voice: { provider: "edge", voiceId: voices[film.lang][n.gender] }, writer: "ai",
    production: { understood: film.title, input: "script", keepWords: true, genre: film.mood?.genre ? [film.mood.genre] : [], tone: film.mood?.tone ?? "", format: "story", people: film.cast.length ? "cast" : "none", narrator: film.beats.some((b) => b.say && !b.who) ? n : null } as SceneTimeline["production"],
  } as Partial<SceneTimeline>);
}
