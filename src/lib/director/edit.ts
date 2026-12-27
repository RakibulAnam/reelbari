import { LAUNCH_TEMPLATES, SceneTimelineSchema, type SceneTimeline } from "../../remotion/schema";
import { cleanSpoken } from "./direct";
import { speakNumbers } from "./numbers";
import { repair } from "./repair";
import { cleanStagingV1 } from "../../remotion/stage/v1clean";
import { cleanStaging } from "../../remotion/stage/contract";
import type { Staging } from "../../remotion/stage/types";
import { worldIn } from "../../remotion/world/read";

export type CheckedEdit = { ok: true; timeline: SceneTimeline; open: string[] } | { ok: false; error: string };

/**
 * A script the user edited by hand goes through the same checks as one the AI wrote, so a saved edit
 * can never leave the renderer something it cannot draw (someone speaking who is not on screen, an
 * undesigned character, a prop held by nobody). Moods, poses and scene lengths the user chose are kept:
 * only the structural repair runs, plus clean narration on the lines they changed.
 * Audio is server-owned: it is carried over from the stored script, never taken from the request.
 */
export function checkEdit(prev: SceneTimeline | null, incoming: SceneTimeline): CheckedEdit {
  const launch = (LAUNCH_TEMPLATES as readonly string[]).includes(incoming.template);
  if (!launch && incoming.template !== prev?.template) return { ok: false, error: "That art style is not available." };

  const prevScenes = new Map((prev?.scenes ?? []).map((s) => [s.id, s]));
  const voiceChanged = !prev || prev.voice.voiceId !== incoming.voice.voiceId || prev.voice.provider !== incoming.voice.provider;

  const spoken: SceneTimeline = {
    ...incoming,
    writer: prev?.writer, // who wrote the draft is not the client's to say
    scenes: incoming.scenes.map((s) => {
      const old = prevScenes.get(s.id);
      const voiceover = old && old.voiceover === s.voiceover ? s.voiceover : speakNumbers(cleanSpoken(s.voiceover), incoming.language);
      return { ...s, voiceover };
    }),
  };
  const { timeline, problems } = repair(SceneTimelineSchema.parse(spoken));

  const scenes = timeline.scenes.map((s) => {
    const old = prevScenes.get(s.id);
    // scene code is server-owned like audio: it comes from the stored scene, never from the request
    const code = { codeSrc: old?.codeSrc, code: old?.code };
    // a sound cue's file is server-owned too: the stored cue of the same name keeps its file, any other is made again
    const oldCues = new Map((old?.sounds ?? []).map((c) => [c.name, c.url ?? null]));
    const sounds = s.sounds?.map((c) => ({ ...c, url: oldCues.get(c.name) ?? null }));
    if (voiceChanged || !old || old.voiceover !== s.voiceover) return { ...s, ...code, ...(sounds ? { sounds } : {}), audioUrl: null, audioDurationSec: null, words: null };
    return { ...s, ...code, ...(sounds ? { sounds } : {}), audioUrl: old.audioUrl, audioDurationSec: old.audioDurationSec, words: old.words };
  });
  // the sound layer (file URLs included) is planned by the server when the lines are voiced, never sent by the client
  const soundMix = (prev as { soundMix?: unknown } | null)?.soundMix;
  // which directors made it is the server's to say, like the writer; without a staging there is nothing they made
  const gen = timeline.staging === undefined ? undefined : prev ? prev.gen : incoming.gen;
  // a staging sent with the edit is held to the stage contract before it is saved (it is played on every render)
  let staging = timeline.staging === undefined ? undefined : cleanStagingV1<Staging>(timeline.staging);
  if (staging) {
    staging = cleanStaging(staging, timeline.characters).staging;
    // the contract looks at the world block from outside only; what is stored is read right through
    staging = { ...staging, shots: staging.shots.map((s) => { if (!s.world) return s; const { world: _raw, ...rest } = s, world = worldIn(s); return world ? { ...rest, world } : rest; }) };
  }
  return {
    ok: true,
    timeline: SceneTimelineSchema.parse({ ...timeline, scenes, soundMix, staging, gen: staging && gen, /* the film's plan is the server's, like the voices */ toon: incoming.template === prev?.template ? prev?.toon : undefined }),
    open: problems.filter((p) => !p.fixed).map((p) => p.text),
  };
}
