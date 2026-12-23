// STUB: an even beat that ignores the reel; `proposals` takes it from the song and the final lengths

/** One tempo for a whole reel, in whole frames, so that a bob, a step and a cut meet the music: { T: 15, perBar: 4 } */
export type BeatMap = { /** frames per beat at 30 fps */ T: 10 | 15 | 18 | 24; perBar: number };
export function beatMap(_t: { scenes: readonly { durationSec: number }[] }): BeatMap { return { T: 15, perBar: 4 }; }
/** the beat at a frame of the whole reel: its number, how far through it (0..1), and the bar */
export function beatAt(m: BeatMap, frame: number): { beat: number; u: number; bar: number } { const b = frame / m.T, beat = Math.floor(b); return { beat, u: b - beat, bar: Math.floor(beat / m.perBar) }; }
