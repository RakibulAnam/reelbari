/**
 * Render benchmark (MASTER §6 item 9, §8.2): renders one fixed showcase timeline in every art style with the app's own
 * render function and measures, per render:
 *   - wall seconds per rendered second (bundle build excluded: it is timed once on its own),
 *   - peak memory of this process plus every child it spawns (headless Chrome, its GPU/renderer helpers, ffmpeg),
 *   - output file size.
 * The 3D styles (clay, retro3d) are rendered on both GL backends this Mac has ("angle" = GPU, "swangle" = SwiftShader
 * on CPU, which is what a GPU-less server or Lambda would use). 2D styles do not touch WebGL, so they run once on
 * the default backend unless --all-gl is given.
 *
 *   npx tsx scripts/bench-render.ts             # run and print a table
 *   npx tsx scripts/bench-render.ts --write     # also write docs/kit-research/BENCH.md
 *   options: --sec=10 (rendered length per reel, capped at 12), --all-gl, --only=retro3d,lightShadow
 *
 * On the customer's device: a 4 s video of the stored reels in fixtures/phone, on each step of the quality ladder, made by the product's own
 * code in a real Chrome whose processor is slowed 6 times (about a cheap phone; its graphics chip is NOT slowed). On a busy machine only the
 * ratios between the steps mean something, so the steps of one style are timed back to back, in rounds.
 *   npx tsx scripts/bench-render.ts --device    options: --rounds=2, --slow=6, --only=clay
 *   npx tsx scripts/bench-render.ts --device --seconds=30,60 --slow=4    whole reels of that length on the last step, --tale=crowd for another story
 *
 * No AI or paid calls: the timeline is a stored fixture. Exits 1 if any render fails, so it doubles as a check.
 */
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { getServeUrl, renderTimelineToFile } from "../src/lib/render/remotion";
import { isThreeD } from "../src/remotion/looks";
import { SceneTimelineSchema, TEMPLATE_IDS } from "../src/remotion/schema";

/** whole reels on the step weak phones take. The sum before and after says how busy this machine was */
async function whole(): Promise<void> {
  const { openLab } = await import("./fixtures/phone/lab"), { reelId } = await import("./fixtures/phone/make"), slow = Number(opt("slow")) || 6, lab = await openLab({ slow, limitMs: 3_000_000 });
  try {
    console.log(`the last step, processor ${slow}x slower; load: how much slower the machine itself was than when quiet\nstyle           video   ready in   work a second   drawn        pieces, s   load`);
    for (const s of STYLES.filter((q) => !only.length || only.includes(q))) for (const sec of opt("seconds")!.split(",").map(Number)) {
      const id = reelId(s, (opt("tale") ?? "street") as "street"), l = await lab.call("ladder", id); await lab.call("go", id, 0, [0, 3]);
      const a = await lab.call("sum"), w = await lab.call("whole", id, l.worth.at(-1)!, sec), b = await lab.call("sum");
      console.log(`${s.padEnd(15)}${`${sec} s`.padStart(6)}${`${Math.round(w.ms / 1000)} s`.padStart(11)}${(w.ms / 1000 / sec).toFixed(1).padStart(16)}${`${w.drawn}/${w.frames}`.padStart(12)}   ${w.pieces.map((q) => Math.round(q / 1000)).join(" ")}   ${((a + b) / 2 / slow).toFixed(2)}`);
    }
  } finally { await lab.close(); }
}
async function device(): Promise<void> {
  const { openLab, ff } = await import("./fixtures/phone/lab"), { ORDER } = await import("../src/remotion/stage/quality");
  const rounds = Number(opt("rounds")) || 2, slow = Number(opt("slow")) || 6, lab = await openLab({ slow, limitMs: 900_000 }); let bad = 0;
  try {
    console.log(`4 s of video, processor ${slow}x slower; seconds of work per second of video (good up to 4, accepted up to 8)\nstyle          step  drawn  each round           best   of step 0   file`);
    for (const s of STYLES.filter((q) => !only.length || only.includes(q))) {
      const l = await lab.call("ladder", s), from = new Map<number, number[]>(), note = new Map<number, string>();
      await lab.call("go", s, 0, [0, 3]); // (fonts, stage and code are loaded once, not once a step)
      for (let k = 0; k < rounds; k++) for (const r of l.worth) {
        const name = `${s}-${r}.mp4`, f = await lab.call("file", s, r, 120, name); from.set(r, [...(from.get(r) ?? []), f.ms / 4000]);
        const p = JSON.parse(ff("ffprobe", "-v", "error", "-count_packets", "-show_entries", "stream=codec_type,nb_read_packets,duration", "-of", "json", path.join(lab.dir, name))) as { streams: { codec_type: string; nb_read_packets: string; duration: string }[] }, v = p.streams.find((q) => q.codec_type === "video"), fine = !!v && Number(v.nb_read_packets) === f.drawn && Math.abs(Number(v.duration) - 4) < 0.05 && p.streams.some((q) => q.codec_type === "audio");
        if (!fine) bad++; note.set(r, `${f.drawn}|${fine ? "ok" : `WRONG ${JSON.stringify(p.streams)}`} ${Math.round(f.bytes / 1024)} KB`);
      }
      const base = Math.min(...from.get(l.worth[0])!);
      for (const r of l.worth) { const t = from.get(r)!, best = Math.min(...t), [drawn, file] = note.get(r)!.split("|"); console.log(`${s.padEnd(15)}${String(ORDER[isThreeD(s) ? "solid" : "flat"][r]).padStart(4)}${drawn.padStart(7)}  ${t.map((q) => q.toFixed(1)).join("  ").padEnd(20)}${best.toFixed(1).padStart(5)}${`${Math.round((best / base) * 100)}%`.padStart(11)}   ${file}`); }
    }
  } finally { await lab.close(); }
  if (bad) process.exitCode = 1;
}

type Gl = "angle" | "swangle";
type Job = { style: string; gl: Gl };
type Result = Job & {
  ok: boolean;
  error?: string;
  wallSec: number;
  videoSec: number;
  secPerSec: number;
  peakMb: number;
  sizeKb: number;
  frames: number;
};

const STYLES = TEMPLATE_IDS;
const THREE_D = new Set<string>(STYLES.filter((s) => isThreeD(s)));

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const opt = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
// the task keeps every render at or under 12 rendered seconds so one run stays a few minutes long
const SEC = Math.min(12, Math.max(1, Number(opt("sec")) || 10));
const only = (opt("only") ?? "").split(",").filter(Boolean);

/** Sum of resident memory (MB) of `root` and all its descendants, from one `ps` snapshot. */
function treeRssMb(root: number): Promise<number> {
  return new Promise((resolve) => {
    execFile("ps", ["-A", "-o", "pid=,ppid=,rss="], { maxBuffer: 8 << 20 }, (err, out) => {
      if (err) return resolve(0);
      const kids = new Map<number, number[]>();
      const rss = new Map<number, number>();
      for (const line of out.split("\n")) {
        const [pid, ppid, kb] = line.trim().split(/\s+/).map(Number);
        if (!Number.isFinite(pid) || !Number.isFinite(ppid)) continue;
        rss.set(pid, Number.isFinite(kb) ? kb : 0);
        const list = kids.get(ppid) ?? [];
        list.push(pid);
        kids.set(ppid, list);
      }
      let total = 0;
      const stack = [root];
      const seen = new Set<number>();
      while (stack.length) {
        const p = stack.pop()!;
        if (seen.has(p)) continue;
        seen.add(p);
        total += rss.get(p) ?? 0;
        stack.push(...(kids.get(p) ?? []));
      }
      resolve(total / 1024);
    });
  });
}

/** Samples the process tree every 250 ms until stopped; returns the peak. RSS double-counts shared pages
 *  between Chrome helpers, so this is an upper bound, which is the safe side for sizing a server. */
function memoryWatch() {
  let peak = 0;
  let stop = false;
  const loop = (async () => {
    while (!stop) {
      peak = Math.max(peak, await treeRssMb(process.pid));
      await new Promise((r) => setTimeout(r, 250));
    }
  })();
  return async () => {
    stop = true;
    await loop;
    return peak;
  };
}

/** Duration in seconds via Remotion's bundled ffprobe; 0 if it cannot be read. */
async function probeSec(file: string): Promise<number> {
  const dir = path.join(process.cwd(), "node_modules", "@remotion", `compositor-${process.platform}-${process.arch}`);
  const env = { ...process.env, DYLD_LIBRARY_PATH: dir, LD_LIBRARY_PATH: dir };
  return new Promise((resolve) => {
    execFile(
      path.join(dir, "ffprobe"),
      ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", file],
      { env },
      (err, out) => resolve(err ? 0 : Number(out.trim()) || 0),
    );
  });
}

async function runOne(job: Job, outDir: string): Promise<Result> {
  const base: Result = { ...job, ok: false, wallSec: 0, videoSec: 0, secPerSec: 0, peakMb: 0, sizeKb: 0, frames: 0 };
  try {
    const raw = JSON.parse(await fs.readFile("scripts/fixtures/showcase/fish-bargain.timeline.json", "utf8"));
    const timeline = SceneTimelineSchema.parse({ ...raw, template: job.style });
    // render.ts reads REMOTION_GL on every call, so switching it here picks the backend per render
    process.env.REMOTION_GL = job.gl;
    const outputPath = path.join(outDir, `${job.style}-${job.gl}.mp4`);
    const stopWatch = memoryWatch();
    const t0 = performance.now();
    try {
      await renderTimelineToFile({
        timeline,
        watermark: false,
        maxDurationSec: SEC,
        outputPath,
      });
    } finally {
      base.peakMb = await stopWatch();
    }
    base.wallSec = (performance.now() - t0) / 1000;
    base.videoSec = await probeSec(outputPath);
    base.sizeKb = (await fs.stat(outputPath)).size / 1024;
    base.secPerSec = base.videoSec > 0 ? base.wallSec / base.videoSec : 0;
    base.frames = Math.round(base.videoSec * (timeline.fps || 30));
    base.ok = base.videoSec > 0;
    if (!base.ok) base.error = "output has no readable duration";
  } catch (err) {
    base.error = err instanceof Error ? err.message.split("\n")[0] : String(err);
  }
  return base;
}

async function machine() {
  const sh = (cmd: string, a: string[]) =>
    new Promise<string>((r) => execFile(cmd, a, (e, o) => r(e ? "" : o.trim())));
  const cpu = (await sh("sysctl", ["-n", "machdep.cpu.brand_string"])) || os.cpus()[0]?.model || "unknown";
  const osName = (await sh("sw_vers", ["-productName"])) || os.type();
  const osVer = (await sh("sw_vers", ["-productVersion"])) || os.release();
  const pkg = JSON.parse(await fs.readFile("package.json", "utf8"));
  return {
    cpu,
    cores: os.cpus().length,
    ramGb: Math.round(os.totalmem() / 2 ** 30),
    os: `${osName} ${osVer} (${os.arch()})`,
    node: process.version,
    remotion: pkg.dependencies?.remotion ?? "?",
    concurrency: process.env.REMOTION_CONCURRENCY || "Remotion default (half the cores)",
  };
}

const f1 = (n: number) => n.toFixed(1);
const f2 = (n: number) => n.toFixed(2);

(async () => {
  if (flag("device") && opt("seconds")) { await whole(); process.exit(0); }
  if (flag("device")) { await device(); process.exit(process.exitCode ?? 0); }
  const outDir = path.join(os.tmpdir(), "reelbari-bench");
  await fs.mkdir(outDir, { recursive: true });
  const jobs: Job[] = [];
  for (const style of STYLES) {
    if (only.length && !only.includes(style)) continue;
    const gls: Gl[] = THREE_D.has(style) || flag("all-gl") ? ["angle", "swangle"] : ["angle"];
    for (const gl of gls) jobs.push({ style, gl });
  }

  const m = await machine();
  console.log(`bench: ${jobs.length} renders of ${SEC}s on ${m.cpu}, ${m.cores} cores, ${m.ramGb} GB`);
  const tb = performance.now();
  await getServeUrl();
  const bundleSec = (performance.now() - tb) / 1000;
  console.log(`bundle built in ${f1(bundleSec)} s`);

  const results: Result[] = [];
  for (const job of jobs) {
    const r = await runOne(job, outDir);
    results.push(r);
    console.log(
      r.ok
        ? `${r.style.padEnd(15)} ${r.gl.padEnd(8)} ${f1(r.wallSec)} s for ${f1(r.videoSec)} s = ${f2(r.secPerSec)} s/s, peak ${Math.round(r.peakMb)} MB, ${Math.round(r.sizeKb)} KB`
        : `${r.style.padEnd(15)} ${r.gl.padEnd(8)} FAILED: ${r.error}`,
    );
  }

  if (flag("write")) {
    const rows = results
      .map((r) =>
        r.ok
          ? `| ${r.style} | ${THREE_D.has(r.style) ? "3D" : "2D"} | ${r.gl} | ${f1(r.videoSec)} | ${r.frames} | ${f1(r.wallSec)} | **${f2(r.secPerSec)}** | ${Math.round(r.peakMb)} | ${Math.round(r.sizeKb)} |`
          : `| ${r.style} | ${THREE_D.has(r.style) ? "3D" : "2D"} | ${r.gl} | failed | | | | | ${r.error?.replace(/\|/g, "/")} |`,
      )
      .join("\n");
    const tw = (gl: Gl) => results.find((r) => r.style === "clay" && r.gl === gl && r.ok);
    const a = tw("angle");
    const s = tw("swangle");
    const ratio = a && s ? `SwiftShader (swangle) is **${f1(s.secPerSec / a.secPerSec)}×** the GPU (angle) time for the clay style.` : "";
    const md = `# Render benchmark (Phase 0, item 9)

Measured by \`npm run bench:render -- --write\` (scripts/bench-render.ts) on ${new Date().toISOString().slice(0, 10)}.
Each row renders one fixed showcase timeline (scripts/fixtures/showcase/fish-bargain.timeline.json) in a style, trimmed to
${SEC} s, through the app's own \`renderTimelineToFile\` (H.264, CRF 20, AAC, then loudness normalisation).

## Machine

| | |
|---|---|
| CPU | ${m.cpu}, ${m.cores} cores |
| RAM | ${m.ramGb} GB |
| OS | ${m.os} |
| Node | ${m.node} |
| Remotion | ${m.remotion} |
| Render concurrency | ${m.concurrency} |

Webpack bundle build (once per server process, not counted below): **${f1(bundleSec)} s**.

## Results

| Style | Kind | GL | Video s | Frames | Wall s | Wall s per video s | Peak MB | File KB |
|---|---|---|---|---|---|---|---|---|
${rows}

${ratio}

## How to read it

- **Wall s per video s** includes the browser start, composition selection, encoding and the loudness pass, so
  short renders overstate the steady per-frame cost a little; a 60 s reel amortises the start-up.
- **Peak MB** is the summed resident memory of the Node process and every child (Chrome and its helpers, ffmpeg),
  sampled every 250 ms. Chrome helpers share pages, so it is an upper bound: size a server from it safely.
- **angle** uses the Mac's GPU through Metal; **swangle** is SwiftShader on the CPU, the backend a GPU-less server or
  Remotion Lambda would use. The 2D styles draw SVG and do not use WebGL, so they are measured on angle only
  (\`--all-gl\` measures them on both).
- Other processes on the machine (the dev server, other agents) were running, so treat the numbers as realistic,
  not best-case.

## Not measured yet (needs Phase 1+ renderers)

The v4 benchmark shots in MASTER §6 item 9 and §8.2 (8 talk-tier performers, VAT crowds on a rolling carrier, the
four-segment stitched oner K04, the 3D grapple on a rolling deck K02, and the pixel-identical replay from \`seedKey\`
K09) need the set transform, crowds, grapples and \`seedKey\`-keyed seeds to be drawn by Stage.tsx and Stage3D.tsx.
Their fields exist in the contract, but nothing renders them yet; add their fixtures to this script once they do.
Lambda was not measured (no paid services in this personal project).
`;
    await fs.writeFile("docs/kit-research/BENCH.md", md);
    console.log("wrote docs/kit-research/BENCH.md");
  }

  const failed = results.filter((r) => !r.ok);
  if (failed.length) {
    console.error(`${failed.length} render(s) failed`);
    process.exit(1);
  }
  process.exit(0);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
