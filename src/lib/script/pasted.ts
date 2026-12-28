import "server-only";
import { createHash } from "node:crypto";
import { chat, isRefusal, RefusalError } from "../llm";
import { SAMPLE_TIMELINES } from "../../remotion/samples";
import type { Language, SceneTimeline } from "../../remotion/schema";
import { countWords } from "../director/plan";
import { filmTimeline, fitFilm, type Film } from "./film";
import { readText } from "./read";
import { changeFilm, Refused, shortenFilm, timelineFilm, writeIdea, type WriteResult, type WriterCall } from "./write";
import { env } from "../env";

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
    production: { understood: film.title, input: film.kind === "idea" ? "idea" : "script", keepWords: (film.words ?? "theirs") === "theirs", genre: film.mood?.genre ? [film.mood.genre] : [], tone: film.mood?.tone ?? "", format: "story", people: film.cast.length ? "cast" : "none", narrator: film.beats.some((b) => b.say && !b.who) ? n : null } as SceneTimeline["production"],
  } as Partial<SceneTimeline>);
}

/** The writer (write.ts) in the app: an idea goes to the story model and the reteller, everything else to the model that reads. */
const writer: WriterCall = async (role, q) => {
  const model = ({ story: "storyWriter", retell: "retell", main: "writer", edit: "characters" } as const)[role], story = role === "story" || role === "retell";
  const res = await chat(model, { messages: q.messages, temperature: role === "edit" ? 0.5 : 0.8, max_tokens: 16_000, ...(q.json ? { response_format: { type: "json_object" as const } } : {}) }, { timeoutMs: story ? Math.max(60_000, env.llm().storyTimeoutMs) : 110_000, plain: q.light ? /* (thinking, it adds up seconds for 20,000 tokens; without, the short film is as good) */ true : role === "retell" ? "low" : "medium" }), a = res.choices[0]?.message?.content ?? "";
  if (isRefusal(a, res.choices[0]?.finish_reason)) throw new RefusalError(); if (!a.trim()) throw new Error("the writer's answer is empty"); return a;
};
const told = async (what: string, r: Promise<WriteResult>): Promise<WriteResult> => {
  const t = Date.now(), x = await r.catch((e: unknown) => { throw e instanceof Refused ? new RefusalError() : e; });
  console.info(`[writer] ${what}: ${((Date.now() - t) / 1000).toFixed(0)} s, ${x.answers.length} answer(s)${x.faults.length ? `, still doubtful: ${x.faults.join(" | ").slice(0, 300)}` : ""}`); return x;
};
/** a writer aims a little below the longest reel, so that voices and a word too many still fit */
const aim = (limit: number) => Math.max(12, limit - (limit > 40 ? 3 : 2));
/** nothing written here is ever longer than the reel: silences go first, then the smallest beat that is enough */
const held = (f: Film, limit: number): Film => { const x = fitFilm(f, limit); return { ...x.film, left: f.left ?? [] }; };

/** The film of an idea, in the language and about the length its owner chose. */
export async function ideaFilm(topic: string, language: Language, seconds: number, limit: number): Promise<Film> {
  const { film } = await told("a story from an idea", writeIdea(topic, language, Math.min(seconds, aim(limit)), writer, (e) => e instanceof RefusalError)); return { ...held(film, limit), kind: "idea", words: "ours" };
}
const SHORT = new Map<string, Film>();
/** The film of a pasted text made to fit its reel; made once, however often its owner presses. */
export async function shorterFilm(topic: string, film: Film, limit: number): Promise<Film> {
  const at = `${limit} ${keyOf(topic)}`, known = SHORT.get(at); if (known) return known;
  const short: Film = { ...held((await told("a film made shorter", shortenFilm(film, aim(limit), writer))).film, limit), words: "shortened" };
  if (SHORT.size >= KEEP) SHORT.delete(SHORT.keys().next().value!); SHORT.set(at, short); return short;
}
/** A draft (or a reel) that was made as a film, with the change its owner asks for. Null when the writer changed nothing. */
export async function changedDraft(prev: SceneTimeline, ask: string, limit: number, voices: Record<Language, Record<"male" | "female", string>>, from: string): Promise<SceneTimeline | null> {
  const was = timelineFilm(prev), { film, faults } = await told("a change", changeFilm(was, ask, Math.max(aim(limit), Math.min(limit, Math.round(prev.scenes.reduce((n, s) => n + s.durationSec, 0)))), writer, from));
  if (faults.some((f) => /^Nothing has changed/.test(f))) return null;
  const now = held(film, limit), said = (f: Film) => f.beats.map((b) => b.say ?? "").filter(Boolean).join("|"), theirs = !!prev.production?.keepWords && said(now) === said(was);
  return filmDraft({ ...now, words: theirs ? "theirs" : prev.production?.input === "idea" ? "ours" : "shortened" }, voices);
}
