import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, Sequence, continueRender, delayRender } from "remotion";
import { Watermark } from "./components/Overlays";
import { waitForFonts } from "./fonts";
import type { TemplateId, VideoProps } from "./schema";
import { ensureStaging } from "./stage/direct";
import { StageScene } from "./stage/Stage";
import { Stage3DScene } from "./stage3d/Stage3D";
import { ScreenLayer } from "./screen/ScreenLayer";
import { VisualLayer } from "./visual/VisualLayer";
import { computeTimelineMeta } from "./utils";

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
  let cursor = 0;

  return (
    <AbsoluteFill style={{ backgroundColor: timeline.theme.background }}>
      {fontsReady
        ? timeline.scenes.map((scene, index) => {
            const from = cursor;
            const duration = meta.sceneFrames[index];
            cursor += duration;
            if (from >= meta.durationInFrames) return null;
            return (
              <Sequence key={scene.id} from={from} durationInFrames={duration} name={`Scene ${index + 1}`}>
                <Scene scene={scene} index={index} timeline={timeline} durationInFrames={duration} from={from} totalFrames={meta.durationInFrames} />
                {/* a close-up of a phone / laptop / TV screen the story cuts to */}
                <ScreenLayer scene={scene} timeline={timeline} durationInFrames={duration} />
                {/* explainer visuals (numbers, charts, timelines…) sit over the stage */}
                <VisualLayer scene={scene} timeline={timeline} durationInFrames={duration} />
                {scene.audioUrl ? <Audio src={scene.audioUrl} /> : null}
                {/* the story's own sound effects, designed by the analysis and synthesised on the server */}
                {(scene.sounds ?? []).filter((c) => c.url).map((c, k) => (
                  <Sequence key={`sfx${k}`} from={Math.round((c.at ?? 0.2) * duration)} name={c.name}>
                    <Audio src={c.url!} volume={0.8} />
                  </Sequence>
                ))}
              </Sequence>
            );
          })
        : null}
      {watermark ? <Watermark appName={appName} /> : null}
    </AbsoluteFill>
  );
};
