/**
 * The blind picture test (STORY.md 9): a reel as a stranger without sound sees it, two pictures a second on a numbered
 * sheet, no captions and no words in the bubbles. A fresh reader who knows nothing writes down what happens; a second one,
 * given the facts, marks which of them the description contains. Also single pictures of a second, for looking at a verdict.
 *   npx tsx scripts/bench-pictures.ts sheet  <timeline.json> <out prefix> [engine root]        <prefix>-01.jpg, 24 pictures each (12 s)
 *   npx tsx scripts/bench-pictures.ts stills <list.json> <out folder> [engine root]            list: [{ tl, sec, name }]
 * One at a time, through the render lock. The bundle is kept in BENCH_BUNDLE (a scratch folder) while set.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { engineAt, safeEnv, type Any } from "./fixtures/story/run";

const [mode, input, out, root = process.cwd()] = process.argv.slice(2);
/** who talks is seen (a bubble with dots), what they say is not; nothing the narrator says is on the picture */
export function wordless(t: Any): Any {
  return { ...t, scenes: t.scenes.map((s: Any) => {
    const v = s.voiceover?.trim(), len = Math.max(s.durationSec, (s.audioDurationSec ?? 0) + 0.5), bare = { ...s, headline: "", subtext: "", durationSec: len };
    if (!v || s.narrated || !s.speaker) return { ...bare, voiceover: "", words: null, audioDurationSec: null };
    const a = s.words?.[0]?.start ?? 0, b = s.words?.at(-1)?.end ?? s.audioDurationSec ?? len; return { ...bare, voiceover: ". . .", words: [0, 1, 2].map((k) => ({ text: ".", start: a + ((b - a) * k) / 3, end: a + ((b - a) * (k + 1)) / 3 })) };
  }) };
}
(async () => {
  safeEnv("pictures"); const base = path.resolve(root), engine = engineAt(base), { SceneTimelineSchema } = await engine<Any>("remotion/schema.ts");
  const { bundle } = await import("@remotion/bundler"), { openBrowser, renderFrames, renderStill, selectComposition } = await import("@remotion/renderer");
  const dir = process.env.BENCH_BUNDLE ?? fs.mkdtempSync(path.join(os.tmpdir(), "bench-bundle-")), serveUrl = path.join(dir, "site"), chromiumOptions = { gl: "angle" as const };
  if (!fs.existsSync(path.join(serveUrl, "index.html"))) { const pub = path.join(dir, "pub"); fs.mkdirSync(pub, { recursive: true }); for (const x of ["fonts", "models"]) if (fs.existsSync(path.join(base, "public", x))) fs.cpSync(path.join(base, "public", x), path.join(pub, x), { recursive: true }); await bundle({ entryPoint: path.join(base, "src/remotion/index.ts"), outDir: serveUrl, publicDir: pub, enableCaching: false, onProgress: () => undefined }); console.log("bundled"); }
  const b = await openBrowser("chrome", { chromiumOptions }), props = (timeline: Any) => ({ timeline, watermark: false, appName: "Reelbari", maxDurationSec: null });
  const read = (f: string): Any => SceneTimelineSchema.parse(JSON.parse(fs.readFileSync(f, "utf8")));
  if (mode === "stills") {
    fs.mkdirSync(out, { recursive: true }); const list = JSON.parse(fs.readFileSync(input, "utf8")) as { tl: string; sec: number; name: string }[]; let last = "", composition: Any, inputProps: Any;
    for (const x of list) {
      if (x.tl !== last) { inputProps = props(read(x.tl)); composition = await selectComposition({ serveUrl, id: inputProps.timeline.template, inputProps, chromiumOptions, puppeteerInstance: b, timeoutInMilliseconds: 120000 }); last = x.tl; }
      await renderStill({ composition, serveUrl, frame: Math.max(0, Math.min(composition.durationInFrames - 1, Math.round(x.sec * composition.fps))), scale: Number(process.env.SCALE) || 0.35, inputProps, chromiumOptions, puppeteerInstance: b, imageFormat: "jpeg", jpegQuality: 80, output: path.join(out, `${x.name}.jpg`), timeoutInMilliseconds: 120000 });
    }
    console.log(list.length, "stills");
  } else {
    const inputProps = props(wordless(read(input))), composition = await selectComposition({ serveUrl, id: inputProps.timeline.template, inputProps, chromiumOptions, puppeteerInstance: b, timeoutInMilliseconds: 120000 }), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bench-frames-")), every = Math.round(composition.fps / 2);
    await renderFrames({ composition, serveUrl, inputProps, everyNthFrame: every, scale: 0.25, imageFormat: "jpeg", jpegQuality: 80, outputDir: tmp, chromiumOptions, puppeteerInstance: b, concurrency: 2, onStart: () => undefined, onFrameUpdate: () => undefined, timeoutInMilliseconds: 120000 } as Any);
    const files = fs.readdirSync(tmp).filter((f) => f.endsWith(".jpeg") || f.endsWith(".jpg")).sort((p, q) => Number(/(\d+)\.\w+$/.exec(p)![1]) - Number(/(\d+)\.\w+$/.exec(q)![1])); fs.mkdirSync(path.dirname(out), { recursive: true });
    for (let k = 0; k * 24 < files.length; k++) {
      const part = files.slice(k * 24, k * 24 + 24), list = path.join(tmp, "list.txt"); fs.writeFileSync(list, part.map((f) => `file '${path.join(tmp, f)}'\nduration 1`).join("\n"));
      execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-vf", "tile=8x3:padding=6:color=white", "-frames:v", "1", "-q:v", "3", `${out}-${String(k + 1).padStart(2, "0")}.jpg`]);
    }
    fs.rmSync(tmp, { recursive: true, force: true }); console.log(files.length, "pictures, two a second, 8 a row, 24 a sheet");
  }
  await b.close({ silent: true }).catch(() => undefined); if (!process.env.BENCH_BUNDLE) fs.rmSync(dir, { recursive: true, force: true }); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
