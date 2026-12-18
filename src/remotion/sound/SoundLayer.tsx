import React, { useMemo } from "react";
import { Audio, Sequence } from "remotion";
import type { SceneTimeline } from "../schema";
import { contactsFor } from "../stage/contact";
import type { Staging } from "../stage/types";
import { computeTimelineMeta } from "../meta";
import { LEVELS, bankUrl, contactRef, dbToGain, duckGain, mergeSpans, readMix, type SoundContact, type SoundMix, type Span } from "./mix";

/**
 * The sound layer (MASTER §1.7.10, item 11): plays a reel's planned sound under the picture. Mount it once, at the
 * top of the composition (not inside a scene's Sequence), with the mix the server planned and rendered
 * (src/lib/sound: planReelSound + withSoundBank).
 *
 *  - beds: one loop per run of shots in the same place, crossfaded at the joins, dipping a little under speech;
 *  - music: one track on its song form, ducked -12 dB while anyone speaks;
 *  - contacts: every frame something lands (src/remotion/stage/contact.ts, the same frames the picture uses) plays
 *    its effect from the mix's bank, at its strength; or pass `contacts` to supply them yourself;
 *  - planned hits (stings, cues) on their frames.
 *
 * A disabled or broken mix renders nothing; a sound with no file is skipped; nothing here throws. The old per-scene
 * `scene.sounds` cues keep playing where they always did (MainVideo). Where one of those designed cues lands on a
 * written sound word ("ছ্যাঁক!"), the cue is the better sound, so the word's generic contact effect is left out here;
 * MainVideo in turn drops a cue that lands on an acted hit, fall or slam, so nothing sounds twice.
 */
export type SoundLayerProps = {
  mix: SoundMix | null | undefined;
  /** the reel, so the layer can read its contact bus (contactsFor) */
  timeline?: SceneTimeline;
  /** contacts to sound instead of the reel's own contact bus */
  contacts?: readonly SoundContact[];
  /** speech spans (frames) to duck under, replacing the mix's own */
  speech?: readonly Span[];
  /** a master gain 0..1 (a preview's mute, a draft) */
  volume?: number;
};

const fin = (v: unknown, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const clamp01 = (v: number) => Math.min(1, Math.max(0, fin(v, 0)));

export const SoundLayer: React.FC<SoundLayerProps> = ({ mix: mixIn, timeline, contacts, speech: speechIn, volume = 1 }) => {
  const mix = useMemo(() => readMix(mixIn), [mixIn]);
  const master = clamp01(volume);
  const speech = useMemo(() => (speechIn ? mergeSpans(speechIn) : mix.speech), [speechIn, mix.speech]);

  // contacts: given, or read off the reel's own contact bus at the mix's frame rate
  const shots = useMemo(() => {
    if (!mix.enabled) return [];
    let list: readonly SoundContact[] = contacts ?? [];
    if (!contacts && timeline) {
      try { list = contactsFor((timeline.staging as Staging | undefined) ?? null, timeline, mix.fps); } catch { list = []; }
    }
    // the reel-frame of every designed scene cue (scene.sounds with a file), for the sound-word check below
    const cueFrames: number[] = [];
    if (timeline && Array.isArray(timeline.scenes)) {
      try {
        const meta = computeTimelineMeta(timeline, null);
        let start = 0;
        timeline.scenes.forEach((sc, i) => {
          const len = meta.sceneFrames[i] ?? 0;
          for (const cue of sc?.sounds ?? []) if (cue?.url) cueFrames.push(start + Math.round(fin(cue.at, 0.2) * len));
          start += len;
        });
      } catch { /* no cue frames: every contact sounds */ }
    }
    const near = Math.max(2, Math.round(mix.fps * 0.35));
    const out: { frame: number; url: string; gain: number }[] = [];
    const lastWalk = new Map<string, number>();
    let take = 0, lastFrame = -999;
    for (const c of list) {
      if (!c || !Number.isFinite(c.f) || c.f < 0 || c.f >= mix.totalFrames) continue;
      // two contacts on the same frame are one sound (the louder, which the bus sorts first)
      if (c.f === lastFrame) continue;
      // a sound word with a designed cue on it: the cue (MainVideo) is that sound
      if (c.source === "fx" && cueFrames.some((q) => Math.abs(q - c.f) <= near)) continue;
      // one walker's overlapping walk keys can put two footfalls a frame or two apart: that is one footfall
      const who = (c as { by?: unknown }).by;
      if (c.source === "walk" && typeof who === "string") {
        const prev = lastWalk.get(who);
        if (prev !== undefined && c.f - prev < Math.max(3, Math.round(mix.fps * 0.12))) continue;
        lastWalk.set(who, c.f);
      }
      lastFrame = c.f;
      const shot = Math.max(0, Math.round(fin(c.shot, 0)));
      const ref = contactRef(c, mix.surfaces[shot] ?? "dirt", mix.registers[shot] ?? "comic", take++);
      const url = bankUrl(mix.bank, ref);
      if (!url) continue;
      // footsteps sit low; foley-first reels bring every contact forward
      const base = mix.mix === "foley_first" ? LEVELS.foleyHitDb : LEVELS.hitDb;
      // footsteps sit under everything; an angry walk's stomps are heavier, but still a walk, not a blow
      const stepDb = c.kind === "step" ? -8 : c.source === "walk" ? -5 : 0;
      out.push({ frame: Math.round(c.f), url, gain: Math.min(1, dbToGain(base + stepDb)) });
    }
    return out.slice(0, 400);
  }, [mix, contacts, timeline]);

  if (!mix.enabled || master <= 0) return null;
  const fps = mix.fps;
  const fade = Math.max(1, Math.round(LEVELS.bedFadeSec * fps));
  const bedDb = mix.mix === "foley_first" ? LEVELS.foleyBedDb : LEVELS.bedDb;

  return (
    <>
      {mix.beds.filter((b) => b.url).map((b, i) => {
        // each bed starts half a fade early and ends half a fade late, so neighbours overlap by one fade
        const from = Math.max(0, b.from - (i > 0 ? Math.round(fade / 2) : 0));
        const to = Math.min(mix.totalFrames, b.to + Math.round(fade / 2));
        const dur = Math.max(1, to - from);
        const g = dbToGain(bedDb + fin(b.gainDb)) * master;
        return (
          <Sequence key={`bed${i}`} from={from} durationInFrames={dur} name={`Bed: ${b.ref.id}`} layout="none">
            <Audio
              src={b.url!}
              loop
              volume={(f) => {
                const abs = from + f;
                const fadeIn = i > 0 ? Math.min(1, f / fade) : Math.min(1, f / Math.max(1, Math.round(fps * 0.3)));
                const fout = Math.min(1, (dur - f) / fade);
                return clamp01(g * Math.min(fadeIn, fout) * duckGain(abs, speech, LEVELS.bedDuckDb, fps));
              }}
            />
          </Sequence>
        );
      })}
      {mix.music?.url ? (
        <Sequence from={Math.max(0, Math.round(fin(mix.music.from)))} durationInFrames={Math.max(1, mix.totalFrames - Math.max(0, Math.round(fin(mix.music.from))))} name={`Music: ${mix.music.ref.mood}`} layout="none">
          <Audio
            src={mix.music.url}
            volume={(f) => {
              const m = mix.music!;
              const abs = Math.round(fin(m.from)) + f;
              const fadeIn = Math.min(1, f / Math.max(1, Math.round(LEVELS.musicFadeInSec * fps)));
              const tail = Math.min(1, (mix.totalFrames - abs) / Math.max(1, Math.round(0.5 * fps)));
              return clamp01(dbToGain(LEVELS.musicDb + fin(m.gainDb)) * master * fadeIn * tail * duckGain(abs, speech, LEVELS.musicDuckDb, fps));
            }}
          />
        </Sequence>
      ) : null}
      {mix.hits.filter((h) => h.url && h.frame >= 0 && h.frame < mix.totalFrames).map((h, i) => (
        <Sequence key={`hit${i}`} from={Math.round(h.frame)} durationInFrames={Math.max(1, mix.totalFrames - Math.round(h.frame))} name={`Sound: ${h.ref.id}`} layout="none">
          <Audio src={h.url!} volume={clamp01(dbToGain(LEVELS.hitDb + fin(h.gainDb)) * master)} />
        </Sequence>
      ))}
      {shots.map((s, i) => (
        <Sequence key={`c${i}`} from={s.frame} durationInFrames={Math.max(1, Math.min(mix.totalFrames - s.frame, fps * 6))} name="Contact" layout="none">
          <Audio src={s.url} volume={clamp01(s.gain * master)} />
        </Sequence>
      ))}
    </>
  );
};
