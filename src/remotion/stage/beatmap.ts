/**
 * One tempo for a whole reel, in whole frames, so that a bob, a step and a cut meet the music. Pure: the studio and the
 * customer's device work it out from the same timeline and get the same beat.
 *   beatMap(t) → { T: 15, perBar: 4 }, 120 beats a minute; beatAt(m, 100) → { beat: 6, u: 0.67, bar: 1 }
 *
 * The band must play at `bpmOf(m)`: then a beat of the song is exactly T frames and nothing drifts, however long the reel.
 * T depends on what the story is, never on its length, so recording the voices does not change it.
 */
export type BeatMap = { /** frames per beat at 30 fps */ T: 10 | 15 | 18 | 24; perBar: number };
type Reel = { scenes: readonly { durationSec: number; acts?: readonly { do?: string }[] | null }[]; brief?: { scenes?: readonly { emotion?: string }[] } | null; staging?: unknown };
type Loose = { tone?: { register?: string }; shots?: { combat?: unknown; travel?: { stands?: boolean; with?: unknown[] } }[] };
const FAST = 10, JOKE = 15, STROLL = 18, SWAY = 24;
export function beatMap(t: Reel): BeatMap {
  const st = (t.staging ?? {}) as Loose, n = Math.max(1, t.scenes.length), shots = Array.isArray(st.shots) ? st.shots : [], moods = (t.brief?.scenes ?? []).map((s) => s?.emotion ?? "");
  const share = (l: readonly boolean[]) => l.filter(Boolean).length / n;
  // a third of the story runs or fights: the whole band runs
  const hot = share(t.scenes.map((s, i) => !!shots[i]?.combat || !!shots[i]?.travel && !shots[i].travel!.stands && !!shots[i].travel!.with?.length || !!s.acts?.some((a) => a?.do === "run" || a?.do === "hit" || a?.do === "kick")));
  const soft = share(moods.map((m) => m === "sad" || m === "tender")), dry = share(moods.map((m) => m === "deadpan" || m === "stern" || m === "neutral"));
  const T = hot >= 0.34 ? FAST : st.tone?.register === "grave" || soft >= 0.5 ? SWAY : dry >= 0.5 ? STROLL : JOKE;
  return { T, perBar: 4 };
}
/** what the band plays, beats a minute: whole-frame beats at 30 fps */
export const bpmOf = (m: BeatMap): number => 1800 / m.T;
/** the beat at a frame of the whole reel: its number, how far through it (0..1), and the bar */
export function beatAt(m: BeatMap, frame: number): { beat: number; u: number; bar: number } { const b = frame / m.T, beat = Math.floor(b); return { beat, u: b - beat, bar: Math.floor(beat / m.perBar) }; }
/** the reel's beats inside a stretch of it, as frames counted from the start of that stretch */
export function beatsIn(m: BeatMap, first: number, frames: number): { at: number; bar: boolean }[] {
  const out: { at: number; bar: boolean }[] = []; for (let b = Math.ceil(first / m.T); b * m.T < first + frames; b++) out.push({ at: b * m.T - first, bar: b % m.perBar === 0 }); return out;
}
/** the first beat that falls inside a stretch starting at this frame of the reel, and the frames until it */
export function beatIn(m: BeatMap, first: number): { from: number; lead: number } { const from = Math.ceil(first / m.T); return { from, lead: from * m.T - first }; }
