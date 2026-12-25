/**
 * The preview's own step: what this device can PLAY, at thirty pictures a second, which is far less than what it can make (plan.ts takes a
 * step that needs four seconds for one). It begins in the middle, goes down as soon as it stutters, and up only when nobody is watching the
 * change: while it stands, or when the reel begins again. The first choice is made before anything is shown (components/video-preview.tsx draws a few frames unseen). A step that stuttered is not tried again. Pure: no browser in sight.
 */
export const middleOf = (worth: readonly number[]): number => worth[worth.length >> 1];
/** where to begin on a device that has not played this style yet */
export function firstRung(worth: readonly number[], d: { /** seconds it needs to make one second of video at full quality */ work?: number | null; cores?: number; memoryGb?: number }): number {
  const weak = (d.cores ?? 8) <= 4 || (d.memoryGb ?? 8) <= 3, w = d.work ?? null;
  return w === null ? (weak ? worth.at(-1)! : middleOf(worth)) : w < 0.7 ? worth[0] : w < 3 ? middleOf(worth) : worth.at(-1)!;
}
/** ms the page had no time for anything else, for each of a few frames drawn unseen: whether this step can be played, and whether there is room for the one above */
export function judge(ms: readonly number[], fps: number): "poor" | "good" | "room" { const /* (the mean: a held picture costs nothing every second time) */ mid = ms.reduce((a, b) => a + b, 0) / Math.max(1, ms.length), want = 1000 / fps; return mid > want * 0.75 ? "poor" : mid < want * 0.35 ? "room" : "good"; }
/** ms of one look, and how long after a start or a change nothing is judged: a set is being built */
const LOOK_MS = 700, SETTLE_MS = 500;
export type Pace = { rung: () => number; /** the picture starts, jumps or was away: what lies before says nothing */ restart: (now: number) => void; /** a new frame is on the screen; true: it went a step down */ frame: (now: number) => boolean; /** a moment in which a change is not seen; true: it went a step up */ rest: () => boolean };
export function paceOf(worth: readonly number[], start: number, fps: number, /** the highest step it may try: those above have stuttered */ highest = 0): Pace {
  let i = Math.max(0, worth.indexOf(start)), top = Math.max(0, worth.indexOf(highest)), quiet = -1, from = 0, last = 0, n = 0, longest = 0, poor = 0, good = 0;
  const look = (now: number) => { from = last = now; n = 0; longest = 0; };
  const restart = (now: number) => { quiet = now + SETTLE_MS; poor = good = 0; look(now); };
  return {
    rung: () => worth[i], restart,
    frame: (now) => {
      if (now < quiet || quiet < 0) { if (quiet < 0) restart(now); else look(now); return false; }
      const gap = now - last; n++; longest = Math.max(longest, gap); last = now; if (now - from < LOOK_MS) return false;
      // (one long wait in a look is a cut that builds its set: no step makes that much shorter. The rest of the look is what counts, and a wait in every look)
      const ms = now - from, want = 1000 / fps, all = (n * want) / ms, rest = n > 1 && ms - longest > 4 * want ? ((n - 1) * want) / (ms - longest) : all; look(now);
      if (rest > 0.92 && all > 0.85) { good++; poor = 0; return false; }
      good = 0; poor += rest < 0.6 ? 2 : rest < 0.85 || all < 0.6 ? 1 : 0; if (poor < 2) return false;
      poor = 0; if (i + 1 >= worth.length) return false; i++; top = i; restart(now); return true;
    },
    rest: () => { if (good < 4 || i <= top) return false; i--; good = 0; quiet = -1; return true; },
  };
}
