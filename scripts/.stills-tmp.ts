/** temp: render stills of a saved timeline at given seconds and tile them:  tsx stills.ts <tl.json> <out.png> <sec,sec,...> [style] */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { getServeUrl } from "../src/lib/render/remotion";
import { SceneTimelineSchema } from "../src/remotion/schema";
const [tl, out, secs, style] = process.argv.slice(2);
(async () => {
  const { renderStill, selectComposition } = await import("@remotion/renderer");
  const serveUrl = await getServeUrl();
  const raw = JSON.parse(fs.readFileSync(tl, "utf8"));
  const timeline = SceneTimelineSchema.parse({ ...raw, ...(style ? { template: style } : {}) });
  const inputProps = { timeline, watermark: false, appName: "Reelbari", maxDurationSec: null };
  const chromiumOptions = { gl: "angle" as const };
  const composition = await selectComposition({ serveUrl, id: timeline.template, inputProps, chromiumOptions, timeoutInMilliseconds: 120_000 });
  const tmp = fs.mkdtempSync(path.join(path.dirname(out), "st-"));
  const files: string[] = [];
  for (const [i, s] of secs.split(",").map(Number).entries()) {
    const f = path.join(tmp, `${String(i).padStart(2, "0")}.png`);
    await renderStill({ composition, serveUrl, inputProps, frame: Math.min(composition.durationInFrames - 1, Math.round(s * timeline.fps)), output: f, scale: 0.3, chromiumOptions, timeoutInMilliseconds: 120_000 });
    files.push(f);
  }
  const n = files.length, cols = Math.min(6, n), rows = Math.ceil(n / cols);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", "1", "-i", path.join(tmp, "%02d.png"), "-vf", `tile=${cols}x${rows}`, "-frames:v", "1", out]);
  for (const f of files) fs.unlinkSync(f); fs.rmdirSync(tmp);
  console.log("sheet", out);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
