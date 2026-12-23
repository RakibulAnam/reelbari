"use client";
import { Player, type PlayerRef } from "@remotion/player";
import { forwardRef, useMemo } from "react";
import { MainVideo } from "@/remotion/MainVideo";
import type { SceneTimeline, VideoProps } from "@/remotion/schema";
import { computeTimelineMeta } from "@/remotion/utils";

type Props = { timeline: SceneTimeline; watermark: boolean; appName: string; maxDurationSec?: number | null; className?: string; autoPlay?: boolean };

/** Live, interactive Three.js preview — identical code path to the server MP4 render. */
export const VideoPreview = forwardRef<PlayerRef, Props>(function VideoPreview(
  { timeline, watermark, appName, maxDurationSec = null, className, autoPlay },
  ref,
) {
  const meta = useMemo(() => computeTimelineMeta(timeline, maxDurationSec), [timeline, maxDurationSec]);
  const inputProps: VideoProps = useMemo(() => ({ timeline, watermark, appName, maxDurationSec }), [timeline, watermark, appName, maxDurationSec]);
  const vertical = meta.height > meta.width;
  return (
    <div className={className} style={{ aspectRatio: `${meta.width} / ${meta.height}`, maxHeight: vertical ? "72vh" : undefined, margin: "0 auto" }}>
      <Player
        ref={ref}
        component={MainVideo}
        inputProps={inputProps}
        durationInFrames={meta.durationInFrames}
        compositionWidth={meta.width}
        compositionHeight={meta.height}
        fps={meta.fps}
        controls
        acknowledgeRemotionLicense
        loop
        autoPlay={autoPlay}
        style={{ width: "100%", height: "100%", borderRadius: 16, overflow: "hidden", background: timeline.theme.background }}
      />
    </div>
  );
});
