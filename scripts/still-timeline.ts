/**
 * Stills of a saved, staged timeline: one picture per scene (or of the scenes listed), taken a given way into
 * the scene, to look at what the studio staged without rendering the whole reel.
 *   npx tsx scripts/still-timeline.ts <timeline.json> <out-prefix> [scene numbers, e.g. 1,3,5] [0..1 into the scene, default 0.3]
 * Writes <out-prefix>-s<N>.png at half size (FULL=1 for full size).
 */
import fs from "node:fs";
import { getServeUrl } from "../src/lib/render/remotion";
import { computeTimelineMeta } from "../src/remotion/meta";
import { SceneTimelineSchema, type VideoProps } from "../src/remotion/schema";

const [file, prefix, list, at] = process.argv.slice(2);
(async () => {
  const timeline = SceneTimelineSchema.parse(JSON.parse(fs.readFileSync(file, "utf8")));
  const only = (list ?? "").split(",").map(Number).filter((n) => n > 0);
  const into = Math.max(0, Math.min(0.98, Number(at ?? 0.3)));
  const { renderStill, selectComposition } = await import("@remotion/renderer");
  const serveUrl = await getServeUrl();
  const inputProps: VideoProps = { timeline, watermark: false, appName: "Reelbari", maxDurationSec: null };
  const chromiumOptions = { gl: "angle" as const };
  const composition = await selectComposition({ serveUrl, id: timeline.template, inputProps, chromiumOptions, timeoutInMilliseconds: 120_000 });
  const frames = computeTimelineMeta(timeline, null).sceneFrames;
  let start = 0;
  for (let i = 0; i < frames.length; i++) {
    const frame = Math.min(composition.durationInFrames - 1, start + Math.round(frames[i] * into));
    start += frames[i];
    if (only.length && !only.includes(i + 1)) continue;
    const output = `${prefix}-s${i + 1}.png`;
    await renderStill({ composition, serveUrl, inputProps, frame, output, chromiumOptions, scale: process.env.FULL ? 1 : 0.5, timeoutInMilliseconds: 120_000 });
    console.log("still", output);
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
