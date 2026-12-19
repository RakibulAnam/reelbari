import { FORMATS, FORMAT_LIST } from "./records";
import { FORMAT_IDS, type FormatId, type FormatRecord } from "./types";

/**
 * Picks a format from an idea (MASTER §2.5): pure, instant, no AI call. The Director may still overrule it; this is
 * what the reel starts from when nobody says otherwise, and what the studio falls back to when the AI is down.
 *
 * Each format lists cue words in English and Bangla with a weight. Every cue that matches the idea adds its weight
 * (a cue that matches several times adds a little more, capped). The best score wins if it is at least 2; otherwise
 * the reel is a plain story, the default. Ties go to the more specific format: "how to cook biryani" is a recipe
 * before it is a tutorial, "a ghost in a music video" is a music video before it is horror.
 */

/** most specific first: on a tie the earlier format wins */
const SPECIFIC: FormatId[] = ["kobita", "recipe", "asmr", "trailer", "music_video", "heist", "news_report", "documentary", "horror_short", "tutorial", "explainer", "motivational", "comedy_sketch", "story"];
const MIN_SCORE = 2;
const MAX_IDEA = 4000;

export type FormatPick = {
  id: FormatId;
  format: FormatRecord;
  score: number;
  /** the words in the idea that pointed at it */
  why: string[];
  /** every format with a score above zero, best first */
  scores: { id: FormatId; score: number }[];
  /** the language the reel is in (given, or read from the idea's script) */
  lang: "bn" | "en";
};

function countMatches(re: RegExp, text: string): { n: number; first?: string } {
  try {
    const g = new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`);
    const all = text.match(g) ?? [];
    return { n: all.length, first: all[0] };
  } catch {
    return { n: 0 };
  }
}

/**
 * The format for an idea, in the reel's language. Never throws: anything that is not text, or text that names no
 * format, gives the story format.
 */
export function formatFor(idea: unknown, opts: { lang?: unknown } = {}): FormatPick {
  const text = typeof idea === "string" ? idea.slice(0, MAX_IDEA) : "";
  const lang: "bn" | "en" = opts?.lang === "en" ? "en" : opts?.lang === "bn" ? "bn" : /[ঀ-৿]/u.test(text) ? "bn" : "en";
  const scores: { id: FormatId; score: number; why: string[] }[] = [];
  for (const f of FORMAT_LIST) {
    let score = 0;
    const why: string[] = [];
    for (const [re, weight] of [...f.cues.en, ...f.cues.bn]) {
      const m = countMatches(re, text);
      if (!m.n) continue;
      // a second and third hit of the same cue add half a weight each: "ghost ... ghost ... haunted" is surer than "ghost"
      score += weight + Math.min(2, m.n - 1) * weight * 0.5;
      if (m.first) why.push(m.first.trim());
    }
    if (score > 0) scores.push({ id: f.id, score, why });
  }
  scores.sort((a, b) => b.score - a.score || SPECIFIC.indexOf(a.id) - SPECIFIC.indexOf(b.id));
  const best = scores.find((s) => s.id !== "story" && s.score >= MIN_SCORE);
  const id: FormatId = best ? best.id : "story";
  return {
    id,
    format: FORMATS[id],
    score: best?.score ?? scores.find((s) => s.id === "story")?.score ?? 0,
    why: best?.why ?? [],
    scores: scores.map(({ id: i, score }) => ({ id: i, score })),
    lang,
  };
}

/** Reads a format id the way a person or the Director may write it ("Music Video", "news", "কবিতা"); unknown: undefined. */
export function readFormatId(v: unknown): FormatId | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if ((FORMAT_IDS as readonly string[]).includes(s)) return s as FormatId;
  const ALIAS: Record<string, FormatId> = {
    music: "music_video", song: "music_video", mv: "music_video", satisfying: "asmr", news: "news_report", doc: "documentary",
    docu: "documentary", sketch: "comedy_sketch", skit: "comedy_sketch", comedy: "comedy_sketch", horror: "horror_short",
    poem: "kobita", poetry: "kobita", recitation: "kobita", kabita: "kobita", howto: "tutorial", how_to: "tutorial",
    cooking: "recipe", teaser: "trailer", motivation: "motivational", explain: "explainer",
  };
  if (ALIAS[s]) return ALIAS[s];
  // a Bangla name: the format whose name matches
  return (FORMAT_LIST.find((f) => f.name.bn === v.trim()) ?? undefined)?.id;
}
