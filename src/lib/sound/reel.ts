import "server-only";
import type { SceneTimeline } from "../../remotion/schema";
import { withSoundBank } from "./bank";

/** how long the sound step may take before the reel goes on without its new sound layer */
const SOUND_MS = 60_000;

/**
 * The voice step's last job (MASTER item 11): plan and render the reel's sound layer now that every line has its
 * length, and keep it on the timeline as `soundMix` for MainVideo's SoundLayer. A reel whose staging asks for no
 * sound gets none, and any mix it carried from before is dropped. Never throws
 * and never holds the reel: a slow or failed bank leaves the reel playing with its voices and old cues.
 */
export async function withReelSound(timeline: SceneTimeline, userId: string, heard: readonly string[] = []): Promise<SceneTimeline> {
  const { soundMix: _old, ...rest } = timeline as SceneTimeline & { soundMix?: unknown };
  void _old;
  try {
    const mix = await Promise.race([
      withSoundBank(timeline, userId, { heard }),
      new Promise<null>((res) => setTimeout(() => res(null), SOUND_MS)),
    ]);
    if (!mix) { console.warn("[sound] the sound layer took too long; the reel plays without it"); return rest as SceneTimeline; }
    if (!mix.enabled) return rest as SceneTimeline;
    if (mix.flags.length) console.info(`[sound] ${mix.flags.slice(0, 5).join("; ")}`);
    return { ...rest, soundMix: mix } as SceneTimeline;
  } catch (e) {
    console.error("[sound] the sound layer failed:", e instanceof Error ? e.message : e);
    return rest as SceneTimeline;
  }
}
