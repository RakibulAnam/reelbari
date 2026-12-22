import React, { useMemo } from "react";
import { Audio, Sequence } from "remotion";
import type { SceneTimeline } from "../schema";
import { layerClips } from "./clips";
import { readMix, type SoundContact, type SoundMix, type Span } from "./mix";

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

export const SoundLayer: React.FC<SoundLayerProps> = ({ mix: mixIn, timeline, contacts, speech, volume = 1 }) => {
  const mix = useMemo(() => readMix(mixIn), [mixIn]);
  // which sound, when and how loud is decided in clips.ts, which the server's audio file is mixed from too
  const clips = useMemo(() => layerClips(mix, { timeline, contacts, speech, volume }), [mix, timeline, contacts, speech, volume]);
  return (
    <>
      {clips.map((c) => (
        <Sequence key={c.key} from={c.from} durationInFrames={c.frames} name={c.name} layout="none">
          <Audio src={c.url} loop={c.loop} volume={c.gain} />
        </Sequence>
      ))}
    </>
  );
};
