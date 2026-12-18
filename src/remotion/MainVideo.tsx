import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, Freeze, Sequence, continueRender, delayRender } from "remotion";
import { Watermark } from "./components/Overlays";
import { waitForFonts } from "./fonts";
import type { TemplateId, VideoProps } from "./schema";
import { ensureStaging } from "./stage/direct";
import { StageScene } from "./stage/Stage";
import { Stage3DScene } from "./stage3d/Stage3D";
import { ScreenLayer } from "./screen/ScreenLayer";
import { VisualLayer } from "./visual/VisualLayer";
import { computeTimelineMeta } from "./utils";
import { shotSeed } from "./stage/seed";
import type { Staging } from "./stage/types";
import { CamPost, SceneFx, TransitionOverlap, transitionInto } from "./transitions";
import { SoundLayer, readMix } from "./sound";
import { contactsFor } from "./stage/contact";

/** The art styles that play on the 3D stage; the others play on the 2D stage. */
const THREE_D: ReadonlySet<TemplateId> = new Set(["toonWorld"]);

/**
 * Renders a timeline as a video: every scene on the stage engine (src/remotion/stage, src/remotion/stage3d)
 * in the timeline's art style, with its voice, its sounds, any explainer visual over the top, and the
 * watermark. A timeline that was never directed gets a plain staging, so there is one way a video is made.
 */
export const MainVideo: React.FC<VideoProps> = ({ timeline: timelineIn, watermark, appName, maxDurationSec }) => {
  const [fontsReady, setFontsReady] = useState(false);
  const [handle] = useState(() => delayRender("Loading Bangla fonts"));

  useEffect(() => {
    let cancelled = false;
    waitForFonts().then(() => {
      if (!cancelled) setFontsReady(true);
      continueRender(handle);
    });
    return () => {
      cancelled = true;
    };
  }, [handle]);

  const timeline = useMemo(() => ensureStaging(timelineIn), [timelineIn]);
  const meta = computeTimelineMeta(timeline, maxDurationSec);
  const Scene = THREE_D.has(timeline.template) ? Stage3DScene : StageScene;
  const staging = timeline.staging as Staging | undefined;
  // the transition INTO each shot (null: a hard cut, as every reel before transitions); it never moves a frame
  const plans = timeline.scenes.map((_, i) => transitionInto(staging, i, timeline.fps, meta.sceneFrames));
  // the reel's sound layer (beds, music, contact sounds), planned when the voices were made. It is only played
  // while it still fits the reel: a mix planned for other line lengths would duck the music in the wrong places.
  const mix = useMemo(() => {
    const m = readMix((timeline as { soundMix?: unknown }).soundMix);
    if (!m.enabled) return null;
    const full = computeTimelineMeta(timeline, null).durationInFrames;
    return Math.abs(m.totalFrames - full) <= 1 && m.fps === timeline.fps ? m : null;
  }, [timeline]);
  // With the sound layer playing, the contact bus already sounds every acted hit, fall and slam. An old AI cue
  // (scene.sounds) that lands within a few frames of such a contact in the same shot would make the hit sound twice, so
  // it is skipped. (A cue on a written sound word is kept: SoundLayer leaves that word's generic effect out instead.)
  // Reels without a mix keep every cue, exactly as before.
  const contactFrames = useMemo(() => {
    if (!mix) return null;
    try {
      return contactsFor(staging ?? null, timeline, timeline.fps).filter((c) => c.source === "action" || c.source === "set" || c.source === "shake").map((c) => ({ shot: c.shot, at: c.at }));
    } catch { return null; }
  }, [mix, staging, timeline]);
  const doubled = (shot: number, at: number) => !!contactFrames?.some((c) => c.shot === shot && Math.abs(c.at - at) <= Math.round(timeline.fps * 0.35));
  const starts: number[] = [];
  timeline.scenes.reduce((acc, _, i) => { starts[i] = acc; return acc + (meta.sceneFrames[i] ?? 0); }, 0);

  /** one shot's picture (the stage under its camera post move, any screen close-up and explainer visual), no sound */
  const picture = (index: number) => {
    const scene = timeline.scenes[index], duration = meta.sceneFrames[index];
    return (
      <>
        <CamPost shot={staging?.shots?.[index]} seed={shotSeed(staging, index)} fps={timeline.fps} durationInFrames={duration} uid={`cp${index}`}>
          <Scene scene={scene} index={index} timeline={timeline} durationInFrames={duration} from={starts[index]} totalFrames={meta.durationInFrames} />
        </CamPost>
        {/* a close-up of a phone / laptop / TV screen the story cuts to */}
        <ScreenLayer scene={scene} timeline={timeline} durationInFrames={duration} />
        {/* explainer visuals (numbers, charts, timelines…) sit over the stage */}
        <VisualLayer scene={scene} timeline={timeline} durationInFrames={duration} />
      </>
    );
  };

  return (
    <AbsoluteFill style={{ backgroundColor: timeline.theme.background }}>
      {fontsReady
        ? timeline.scenes.map((scene, index) => {
            const from = starts[index];
            const duration = meta.sceneFrames[index];
            if (from >= meta.durationInFrames) return null;
            const into = plans[index], out = plans[index + 1] ?? null;
            return (
              <Sequence key={scene.id} from={from} durationInFrames={duration} name={`Scene ${index + 1}`}>
                <SceneFx into={into} out={out} durationInFrames={duration} uid={`tx${index}`}>
                  {picture(index)}
                </SceneFx>
                {/* a dissolve, match cut or page turn: the last shot's final frame, held, goes away over this one's start */}
                {into?.overlap && index > 0 ? (
                  <TransitionOverlap plan={into}>
                    <Freeze frame={Math.max(0, meta.sceneFrames[index - 1] - 1)}>{picture(index - 1)}</Freeze>
                  </TransitionOverlap>
                ) : null}
                {scene.audioUrl ? <Audio src={scene.audioUrl} /> : null}
                {/* the story's own sound effects, designed by the analysis and synthesised on the server */}
                {(scene.sounds ?? []).filter((c) => c.url && !doubled(index, Math.round((c.at ?? 0.2) * duration))).map((c, k) => (
                  <Sequence key={`sfx${k}`} from={Math.round((c.at ?? 0.2) * duration)} name={c.name}>
                    <Audio src={c.url!} volume={0.8} />
                  </Sequence>
                ))}
              </Sequence>
            );
          })
        : null}
      {fontsReady && mix ? <SoundLayer mix={mix} timeline={timeline} /> : null}
      {watermark ? <Watermark appName={appName} /> : null}
    </AbsoluteFill>
  );
};
