import React from "react";
import { Composition, type CalculateMetadataFunction } from "remotion";
import "./stage/styles"; // every art style is in the server's bundle
import { MainVideo } from "./MainVideo";
import { SAMPLE_TIMELINES } from "./samples";
import { TEMPLATE_IDS, type VideoProps } from "./schema";
import { computeTimelineMeta } from "./utils";
import { PropSheet, sheetSize, type PropSheetProps } from "./stage2d/PropSheet";

const calculateMetadata: CalculateMetadataFunction<VideoProps> = ({ props }) => {
  const meta = computeTimelineMeta(props.timeline, props.maxDurationSec);
  return { width: meta.width, height: meta.height, fps: meta.fps, durationInFrames: meta.durationInFrames };
};

/** One composition per template (ids = template ids). Dimensions & length come from the timeline. */
export const RemotionRoot: React.FC = () => (
  <>
    {TEMPLATE_IDS.map((id) => (
      <Composition
        key={id}
        id={id}
        component={MainVideo}
        width={1080}
        height={1920}
        fps={30}
        durationInFrames={300}
        defaultProps={{ timeline: SAMPLE_TIMELINES[id], watermark: true, appName: "Reelbari", maxDurationSec: null }}
        calculateMetadata={calculateMetadata}
      />
    ))}
    {/* a contact sheet of designed props in one art style (scripts/prop-sheet.ts); not a reel */}
    <Composition id="propSheet" component={PropSheet} width={2280} height={1830} fps={30} durationInFrames={1} defaultProps={{ things: [], style: "flatCartoon" } as PropSheetProps}
      calculateMetadata={({ props }) => sheetSize(props.things.length)} />
  </>
);
