import type { SceneTimeline } from "@/remotion/schema";

/**
 * A reel staged by the first drawing engine. This engine plays only what it staged itself, and every staging it makes is
 * stored with `gen: 2` beside it; one without the mark would be a broken picture, so it is not played: the reader is told
 * instead (MADE_BEFORE). The project, its script and its videos stay stored exactly as they are. A timeline without any
 * staging (a script, a sample) is staged on the spot and always opens.
 */
export const madeBefore = (t: unknown): boolean => { const q = t as Partial<Pick<SceneTimeline, "staging" | "gen">> | null | undefined; return !!q && typeof q === "object" && !!q.staging && q.gen !== 2; };
/** the same words for a page and for an answer of the server (Bangla: lib/ui/errors.ts) */
export const MADE_BEFORE = "This reel was made with an earlier version of Reelbari and cannot be opened here any more. Your story is safe: make a new reel from it.";
