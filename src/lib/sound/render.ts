import { soundKey, type SoundRef } from "../../remotion/sound/mix";
import { RATE, bufOf, fin, lufs, peakOf, type Buf } from "./dsp";
import { renderBed } from "./beds";
import { atTempo, isMood, renderMusic, type SongForm } from "./music";
import { asSongForm, isModernMood, renderMusic2 } from "./moods2";
import { renderSfx } from "./sfx";
import { styleMood } from "./styles";

/**
 * One entry point for every procedural sound: a ref (src/remotion/sound/mix.ts) in, samples out, with the numbers
 * a check or a manifest wants (length, peak, loudness). Deterministic: the same ref gives the same samples and the
 * same key on every machine. Never throws: a broken ref, or an effect nobody has, is a short silence with `ok: false`.
 */
export type Rendered = { key: string; samples: Buf; rate: number; seconds: number; peak: number; lufs: number; ok: boolean; form?: SongForm };

export function renderRef(ref: SoundRef): Rendered {
  const key = soundKey(ref);
  try {
    let samples: Buf, form: SongForm | undefined, ok = true;
    if (ref.kind === "bed") samples = renderBed(ref.id, fin(ref.seconds, 30), fin(ref.seed, 1)).samples;
    else if (ref.kind === "music" && !isMood(ref.mood) && isModernMood(ref.mood)) {
      // a modern mood (moods2.ts); lofi brings its own soft rain
      const m = renderMusic2(ref.mood, { seconds: ref.seconds, seed: ref.seed, loop: ref.loop }); samples = m.samples; form = asSongForm(m.form);
    }
    else if (ref.kind === "music") { const m = renderMusic(ref.mood, { seconds: ref.seconds, seed: ref.seed, loop: ref.loop, own: atTempo(ref.mood, ref.bpm, styleMood(ref.mood)) }); samples = m.samples; form = m.form; }
    else { const s = renderSfx(ref.id, { seed: ref.seed, strength: ref.strength, variant: ref.variant, seconds: ref.seconds }); samples = s.samples; ok = s.known; }
    return { key, samples, rate: RATE, seconds: samples.length / RATE, peak: peakOf(samples), lufs: lufs(samples), ok, ...(form ? { form } : {}) };
  } catch {
    const samples = bufOf(0.1);
    return { key, samples, rate: RATE, seconds: 0.1, peak: 0, lufs: -70, ok: false };
  }
}
