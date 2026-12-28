import { sceneDurationInFrames } from "../meta";
import type { SceneTimeline } from "../schema";

/**
 * The plan of a toon reel, as it is stored on the timeline (`timeline.toon`). An AI wrote it (src/lib/toon), the pen draws it
 * (engine.ts). One shot tells one line: a sentence, or a part of a long one. A shot knows its scene and which of the scene's
 * words it tells, never a time, so the same plan fits before and after the voices are recorded and when a line is edited.
 * In a scene where nobody speaks `from`, `to` and `of` are shares of its time.
 * What is inside a shot, a person or a place is the pen's own language (src/lib/toon/guide.ts), read leniently by the pen.
 */
export type ToonShot = { scene: string; /** its first word and the one after its last, of the scene's `of` words */ from: number; to: number; of: number; place?: string; time?: string; sound?: string; who?: unknown[]; things?: unknown[]; [k: string]: unknown };
export type ToonPlan = { v: 1; mood?: string; cast: { id: string; [k: string]: unknown }[]; places: Record<string, { backdrop?: string; [k: string]: unknown }>; draw?: Record<string, unknown>; shots: ToonShot[] };

/** how long after its last word a line gives way to the next: a breath; at the end the last picture is held */
export const quickCuts = (t: SceneTimeline): SceneTimeline => ({ ...t, scenes: t.scenes.map((s, i) => (s.audioUrl && s.audioDurationSec ? { ...s, exactSec: Math.round(((s.words?.length ? Math.min(s.audioDurationSec, s.words[s.words.length - 1].end) : s.audioDurationSec) + (i === t.scenes.length - 1 ? 1.1 : 0.26)) * 100) / 100 } : s)) });
export const readToon = (v: unknown): ToonPlan | null => { const p = v as Partial<ToonPlan> | null | undefined; return p && typeof p === "object" && p.v === 1 && Array.isArray(p.shots) && p.shots.length && Array.isArray(p.cast) && p.places && typeof p.places === "object" ? (p as ToonPlan) : null; };
export const wordsOf = (s: string): string[] => s.trim().split(/\s+/).filter(Boolean);
const quotes = /["“”]/g;

/** a shot with its place in the film: `at` and `frames` in reel frames; `shot` is what the pen is given */
export type TimedShot = { at: number; frames: number; shot: ToonShot & { text: string; dur: number; say: number; speaker?: string; /** words that are read on the screen, never spoken */ card?: string; at: number[] } };
/** The shots on the film. Every scene is filled from its first frame to its last; a cut falls a breath before the word it tells. */
export function timedShots(t: SceneTimeline, plan: ToonPlan): TimedShot[] {
  const fps = t.fps || 30, out: TimedShot[] = []; let start = 0, last: ToonShot | undefined;
  for (const s of t.scenes) {
    const frames = sceneDurationInFrames(s, fps), words = wordsOf(s.voiceover), n = words.length, sec = frames / fps, spoken = s.audioDurationSec ?? Math.max(0.5, sec - 0.5);
    const weight = words.reduce((a, w) => a + w.length + 1, 0) || 1; let sum = 0;
    // the voice's own word times, when it has as many words as the line (a number is read as several)
    const heard = s.words?.length ? s.words : null, starts = words.map((w, i) => { const share = sum / weight; sum += w.length + 1; return heard ? heard.length === n ? heard[i].start : heard[Math.min(heard.length - 1, Math.floor((i / n) * heard.length))].start : share * spoken; });
    let mine = plan.shots.filter((q) => q.scene === s.id); if (!mine.length && last) mine = [{ ...last, scene: s.id, from: 0, to: 1, of: 1 }]; if (!mine.length && plan.shots[0]) mine = [{ ...plan.shots[0], scene: s.id, from: 0, to: 1, of: 1 }];
    const word = (q: ToonShot, k: number) => Math.max(0, Math.min(n, q.of === n ? k : Math.round((k / Math.max(1, q.of)) * n)));
    /* nobody speaks: the scene's pictures share its time */ const share = (q: ToonShot) => Math.round((q.from / Math.max(1, q.of)) * frames);
    const cuts = mine.map((q, i) => (i && !n ? share(q) : i ? Math.max(0, Math.round(((starts[word(q, q.from)] ?? spoken) - 0.08) * fps)) : 0));
    mine.forEach((q, i) => {
      const from = cuts[i], to = i + 1 < mine.length ? Math.max(from, Math.min(frames, cuts[i + 1])) : frames; last = q; if (to - from < 2) return;
      const a = word(q, q.from), b = i + 1 < mine.length ? word(mine[i + 1], mine[i + 1].from) : n, t0 = from / fps, end = b < n ? starts[b] : spoken;
      out.push({ at: start + from, frames: to - from, shot: { ...q, text: words.slice(a, b).join(" ").replace(quotes, ""), dur: (to - from) / fps, say: Math.max(0.3, Math.min(sec, end) - t0), at: starts.slice(a, b).map((x) => Math.max(0, x - t0)), ...(s.speaker && !s.narrated ? { speaker: s.speaker } : {}), ...(s.onscreen && i === mine.length - 1 ? { card: s.onscreen } : {}) } });
    });
    start += frames;
  }
  return out;
}
/** what the pen is set up with */
export const reelOf = (plan: ToonPlan, shots: TimedShot[]) => ({ cast: plan.cast, places: plan.places, draw: plan.draw ?? {}, shots: shots.map((s) => s.shot) });

/** On a weak phone a picture stands for some frames; every shot begins one of its own. The frame that is drawn for each frame of the reel. */
export function toonHeld(shots: readonly TimedShot[], total: number, hold: number): number[] {
  const all = Array.from({ length: total }, (_, f) => f); if (hold < 2) return all;
  for (const s of shots) for (let f = 0; f < s.frames && s.at + f < total; f++) all[s.at + f] = s.at + Math.floor(f / hold) * hold; return all;
}
