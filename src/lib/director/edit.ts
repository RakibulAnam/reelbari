import { LAUNCH_TEMPLATES, SceneTimelineSchema, type SceneTimeline } from "../../remotion/schema";
import { cleanSpoken } from "./direct";
import { speakNumbers } from "./numbers";
import { repair } from "./repair";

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
    if (voiceChanged || !old || old.voiceover !== s.voiceover) return { ...s, ...code, audioUrl: null, audioDurationSec: null, words: null };
    return { ...s, ...code, audioUrl: old.audioUrl, audioDurationSec: old.audioDurationSec, words: old.words };
  });
  return {
    ok: true,
    timeline: SceneTimelineSchema.parse({ ...timeline, scenes }),
    open: problems.filter((p) => !p.fixed).map((p) => p.text),
  };
}
