import crypto from "node:crypto";
import fs from "node:fs/promises";
import fsSync from "node:fs";
import os from "node:os";
import path from "node:path";
import type { SceneTimeline, VideoProps } from "../../remotion/schema";
import { env } from "../env";
import { mapLimit } from "../limit";
import { runFfmpeg } from "../ffmpeg";

/**
 * Server-side MP4 rendering with Remotion (headless Chrome + FFmpeg; WebGL and compositing on the GPU when there is
 * one, on SwiftShader otherwise, which is far slower: see warnIfSoftwareGl).
 *
 * The webpack bundle is built once per source version into .remotion-bundle/<hash> and reused by every process
 * (web server, render workers, scripts), so nothing piles up in the temp folder. Its public folder holds only what
 * the composition loads with staticFile() (fonts, models, sfx): voices, sound-cache files and demo audio are
 * fetched by URL, so the 700 MB public/ folder is never copied.
 */
let bundlePromise: Promise<string> | null = null;

const BUNDLE_ROOT = () => path.join(process.cwd(), ".remotion-bundle");
/** the public/ entries the composition reads through staticFile() */
const BUNDLE_PUBLIC = ["fonts", "models", "sfx", "reelbari-icon.svg"];

function glRenderer(): "angle" | "swangle" | "egl" | "swiftshader" | "vulkan" | "angle-egl" {
  const v = process.env.REMOTION_GL;
  if (v === "angle" || v === "swangle" || v === "egl" || v === "swiftshader" || v === "vulkan" || v === "angle-egl") return v;
  return process.platform === "darwin" ? "angle" : "swangle";
}

/**
 * swangle and swiftshader draw on the CPU (SwiftShader). Measured on cyclone-news (docs/kit-research/BENCH.md):
 * about 12 s of render per video second for the 2D styles and about 40 s for the 3D ones, so a 60 s reel takes
 * roughly 12 and 40 minutes. Said once per process, so a GPU-less production host is never a silent surprise.
 */
let warnedSoftwareGl = false;
function warnIfSoftwareGl(gl: ReturnType<typeof glRenderer>) {
  if (warnedSoftwareGl || (gl !== "swangle" && gl !== "swiftshader")) return;
  warnedSoftwareGl = true;
  console.warn(`[render] REMOTION_GL=${gl}: rendering on the CPU (SwiftShader) is slow, about 12x real time for the 2D styles and 40x for the 3D ones (a 60 s reel takes about 12 and 40 minutes). Use a GPU render host for production (REMOTION_GL=angle or egl/vulkan with a GPU).`);
}

async function walk(dir: string, out: string[]) {
  const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) await walk(full, out);
    else if (e.isFile()) out.push(full);
  }
}

const IMPORT = /(?:\bfrom|\bimport|\bimport\s*\(|\brequire\s*\(|\bnew\s+URL\s*\()\s*["'`]([^"'`\n]+)["'`]/g;
const EXTS = ["", ".ts", ".tsx", ".mts", ".js", ".jsx", ".mjs", ".json", "/index.ts", "/index.tsx", "/index.js"];

/**
 * Every file of ours the bundle can reach from `entry`, found by following the imports. Over-inclusive on purpose
 * (type-only imports count, and so does an import written in a comment). Null when a local import leads nowhere or is
 * worked out at run time: the caller then counts the whole of src/, which is always safe.
 */
export async function bundleSources(entry = path.join(process.cwd(), "src", "remotion", "index.ts")): Promise<string[] | null> {
  const seen = new Set<string>([entry]);
  for (const file of seen) {
    const text = await fs.readFile(file, "utf8").catch(() => null);
    if (text === null) return null;
    if (/\b(?:import|require)\s*\(\s*(?:`[^`]*\$\{|[^"'`\s)/])/.test(text) || /\brequire\.context\b/.test(text)) return null;
    for (const [, spec] of text.matchAll(IMPORT)) {
      const base = spec.startsWith("@/") ? path.join(process.cwd(), "src", spec.slice(2)) : spec.startsWith(".") ? path.resolve(path.dirname(file), spec) : null;
      if (!base) continue;
      const hit = EXTS.map((e) => base + e).find((p) => fsSync.statSync(p, { throwIfNoEntry: false })?.isFile());
      if (!hit) return null;
      seen.add(hit);
    }
  }
  return [...seen];
}

/** A hash of everything the bundle is built from: the sources it imports, the bundled public files and the lockfile. */
async function sourceHash(): Promise<string> {
  const root = process.cwd();
  const files: string[] = [];
  // only what the bundle imports: an edit to the server or the website does not rebuild it
  const sources = await bundleSources();
  if (sources) files.push(...sources);
  else await walk(path.join(root, "src"), files);
  for (const p of BUNDLE_PUBLIC) {
    const full = path.join(root, "public", p);
    const st = await fs.stat(full).catch(() => null);
    if (st?.isDirectory()) await walk(full, files);
    else if (st) files.push(full);
  }
  files.push(path.join(root, "package-lock.json"));
  files.sort();
  const h = crypto.createHash("sha1");
  for (const f of files) {
    const st = await fs.stat(f).catch(() => null);
    if (st) h.update(`${path.relative(root, f)}:${st.size}:${st.mtimeMs}\n`);
  }
  return h.digest("hex").slice(0, 16);
}

/** A small public folder for the bundle: only the staticFile() assets. */
async function bundlePublicDir(hash: string): Promise<string> {
  const dir = path.join(BUNDLE_ROOT(), `public-${hash}`);
  if (await fs.stat(dir).catch(() => null)) return dir;
  const tmp = `${dir}.tmp-${process.pid}`;
  await fs.mkdir(tmp, { recursive: true });
  for (const p of BUNDLE_PUBLIC) {
    const from = path.join(process.cwd(), "public", p);
    if (await fs.stat(from).catch(() => null)) await fs.cp(from, path.join(tmp, p), { recursive: true });
  }
  await fs.rename(tmp, dir).catch(async () => { await fs.rm(tmp, { recursive: true, force: true }); });
  return dir;
}

/** Removes bundles and temp folders left behind by earlier processes (and by earlier versions of this code). */
async function sweepStale(keep: string) {
  const now = Date.now();
  // other source versions in .remotion-bundle (about 60 MB each): kept two hours, for a render that still reads one;
  // a process that comes back to one that is gone builds it again (getServeUrl)
  for (const name of await fs.readdir(BUNDLE_ROOT()).catch(() => [] as string[])) {
    if (name === keep || name === `public-${keep}`) continue;
    const full = path.join(BUNDLE_ROOT(), name);
    const st = await fs.stat(full).catch(() => null);
    if (st && now - st.mtimeMs > (name.includes(".tmp-") ? 3600_000 : 2 * 3600_000)) await fs.rm(full, { recursive: true, force: true }).catch(() => undefined);
  }
  // per-process webpack bundles and Remotion asset downloads in the temp folder, older than a few hours
  const tmp = os.tmpdir();
  for (const name of await fs.readdir(tmp).catch(() => [] as string[])) {
    // (react-motion-render* are renderMedia's working folders, left behind when a render is killed midway)
    if (!/^remotion-webpack-bundle-|^remotion-v4[.\d]*-assets|^react-motion-render/.test(name)) continue;
    const full = path.join(tmp, name);
    const st = await fs.stat(full).catch(() => null);
    if (st && now - st.mtimeMs > 6 * 3600_000) await fs.rm(full, { recursive: true, force: true }).catch(() => undefined);
  }
}

export async function getServeUrl(): Promise<string> {
  const had = bundlePromise && await bundlePromise.catch(() => null);
  if (had && !(await fs.stat(path.join(had, "index.html")).catch(() => null))) bundlePromise = null;
  if (!bundlePromise) {
    bundlePromise = (async () => {
      const hash = await sourceHash();
      const out = path.join(BUNDLE_ROOT(), hash);
      void sweepStale(hash);
      if (await fs.stat(path.join(out, "index.html")).catch(() => null)) return out;
      const { bundle } = await import("@remotion/bundler");
      const tmp = `${out}.tmp-${process.pid}`;
      await fs.mkdir(BUNDLE_ROOT(), { recursive: true });
      await bundle({
        entryPoint: path.join(process.cwd(), "src", "remotion", "index.ts"),
        onProgress: () => undefined,
        outDir: tmp,
        publicDir: await bundlePublicDir(hash),
      });
      // another process may have finished the same bundle first: keep theirs
      await fs.rename(tmp, out).catch(async () => { await fs.rm(tmp, { recursive: true, force: true }); });
      return out;
    })().catch((err: unknown) => {
      bundlePromise = null;
      throw err;
    });
  }
  return bundlePromise;
}

const fixtureDirs = new Set<string>();
let fixtureExitHook = false;

/**
 * A bundle of a test or sheet entry point (scripts/check-*.ts, scripts/sheet-*.ts). It is written under
 * .remotion-bundle/fixture-* with the small public folder (or the one given), never to the temp folder with a copy of
 * the whole public/ folder (about 800 MB a bundle), and is removed when the process exits. Fixture bundles and temp
 * bundles left by killed runs are swept after an hour.
 */
export async function bundleFixture(entryPoint: string, opts: { publicDir?: string } = {}): Promise<string> {
  const now = Date.now();
  for (const name of await fs.readdir(BUNDLE_ROOT()).catch(() => [] as string[])) {
    if (!name.startsWith("fixture-")) continue;
    const full = path.join(BUNDLE_ROOT(), name);
    const st = await fs.stat(full).catch(() => null);
    if (st && now - st.mtimeMs > 3600_000) await fs.rm(full, { recursive: true, force: true }).catch(() => undefined);
  }
  for (const name of await fs.readdir(os.tmpdir()).catch(() => [] as string[])) {
    // …and the check scripts' own temp folders that a killed run left behind (a finished run removes its own)
    if (!/^remotion-webpack-bundle-|^react-motion-render|^reelbari-(?:text|flash|bundle)-/.test(name)) continue;
    const full = path.join(os.tmpdir(), name);
    const st = await fs.stat(full).catch(() => null);
    if (st && now - st.mtimeMs > 3600_000) await fs.rm(full, { recursive: true, force: true }).catch(() => undefined);
  }
  const publicDir = opts.publicDir ?? (await bundlePublicDir(await sourceHash()));
  const outDir = path.join(BUNDLE_ROOT(), `fixture-${path.basename(path.dirname(entryPoint))}-${process.pid}-${now.toString(36)}`);
  await fs.mkdir(BUNDLE_ROOT(), { recursive: true });
  fixtureDirs.add(outDir);
  if (!fixtureExitHook) {
    fixtureExitHook = true;
    process.on("exit", () => {
      for (const d of fixtureDirs) { try { fsSync.rmSync(d, { recursive: true, force: true }); } catch { /* best effort */ } }
    });
  }
  const { bundle } = await import("@remotion/bundler");
  return bundle({ entryPoint, outDir, publicDir, onProgress: () => undefined });
}

/** Hosts a render may fetch media from: this app and the project's Supabase storage. Anything else is dropped,
 *  so a timeline can never make the render worker request an internal address. */
function allowedMedia(url: string): boolean {
  let u: URL;
  try { u = new URL(url); } catch { return false; }
  if (u.protocol !== "http:" && u.protocol !== "https:") return false;
  const app = new URL(env.appUrl());
  if (u.origin === app.origin) return true;
  const supa = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (supa) {
    try {
      const s = new URL(supa);
      if (u.origin === s.origin && u.pathname.startsWith("/storage/v1/object/public/")) return true;
    } catch { /* not configured */ }
  }
  return false;
}

async function reachable(url: string): Promise<boolean> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(8000), redirect: "manual" });
      if (res.ok) return true;
      if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) return false;
    } catch { /* timeout or reset: try again */ }
    await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
  }
  return false;
}

/**
 * Every media URL in the timeline (voices, sound cues, the sound layer) checked before the render starts: one that is
 * not on an allowed host, or that cannot be fetched, is removed (the line plays silent) instead of failing the reel.
 */
export async function checkMedia(timeline: SceneTimeline): Promise<{ timeline: SceneTimeline; dropped: string[] }> {
  const copy = JSON.parse(JSON.stringify(timeline)) as SceneTimeline;
  const found: { obj: Record<string, unknown>; key: string; url: string }[] = [];
  const visit = (v: unknown, depth: number) => {
    if (!v || typeof v !== "object" || depth > 12) return;
    if (Array.isArray(v)) { for (const x of v) visit(x, depth + 1); return; }
    const o = v as Record<string, unknown>;
    for (const [k, x] of Object.entries(o)) {
      if ((k === "url" || k === "audioUrl") && typeof x === "string") found.push({ obj: o, key: k, url: x });
      else if (k !== "bank") visit(x, depth + 1);
    }
  };
  // the places the renderer plays audio from: each scene's voice and cues, and the sound layer
  for (const sc of copy.scenes) {
    const o = sc as unknown as Record<string, unknown>;
    if (typeof o.audioUrl === "string") found.push({ obj: o, key: "audioUrl", url: o.audioUrl });
    visit(o.sounds, 0);
  }
  const mix = (copy as { soundMix?: unknown }).soundMix;
  visit(mix, 0);
  // the contact bank: sound key -> url
  const bank = mix && typeof mix === "object" ? (mix as { bank?: unknown }).bank : undefined;
  if (bank && typeof bank === "object" && !Array.isArray(bank)) {
    for (const [k, v] of Object.entries(bank as Record<string, unknown>)) if (typeof v === "string") found.push({ obj: bank as Record<string, unknown>, key: k, url: v });
  }
  const urls = [...new Set(found.map((f) => f.url))];
  const ok = new Map<string, boolean>();
  await mapLimit(urls, 6, async (u) => { ok.set(u, allowedMedia(u) && (await reachable(u))); });
  const dropped: string[] = [];
  for (const f of found) if (!ok.get(f.url)) { delete f.obj[f.key]; dropped.push(f.url); }
  return { timeline: copy, dropped: [...new Set(dropped)] };
}

export type RenderOptions = {
  timeline: SceneTimeline;
  watermark: boolean;
  maxDurationSec: number | null;
  appName?: string;
  outputPath?: string;
  onProgress?: (progress: number) => void;
};

export async function renderTimelineToFile(opts: RenderOptions): Promise<string> {
  // stored scene code from the retired scene coder is never run: only the stage engine draws
  opts = { ...opts, timeline: { ...opts.timeline, scenes: opts.timeline.scenes.map((s) => ({ ...s, code: undefined, codeSrc: undefined })) } };
  const checked = await checkMedia(opts.timeline);
  if (checked.dropped.length) console.warn(`[render] ${checked.dropped.length} media file(s) missing or not allowed, played silent:`, checked.dropped.map((u) => u.slice(0, 120)));
  opts = { ...opts, timeline: checked.timeline };
  const { renderMedia, selectComposition } = await import("@remotion/renderer");
  const serveUrl = await getServeUrl();
  const inputProps: VideoProps = {
    timeline: opts.timeline,
    watermark: opts.watermark,
    appName: opts.appName ?? process.env.NEXT_PUBLIC_APP_NAME ?? "Reelbari",
    maxDurationSec: opts.maxDurationSec,
  };
  const chromiumOptions = { gl: glRenderer() } as const;
  warnIfSoftwareGl(chromiumOptions.gl);
  const composition = await selectComposition({
    serveUrl,
    id: opts.timeline.template,
    inputProps,
    chromiumOptions,
    // Cold starts (fresh bundle, busy host) can take a while before the root mounts.
    timeoutInMilliseconds: 120_000,
  });

  const outputPath =
    opts.outputPath ?? path.join(os.tmpdir(), `reelbari-${Date.now()}-${Math.random().toString(36).slice(2)}.mp4`);
  await fs.mkdir(path.dirname(outputPath), { recursive: true });

  const concurrencyEnv = Number(process.env.REMOTION_CONCURRENCY);
  // the length that is actually written (a trial export is cut to maxDurationSec)
  const seconds = Math.min(composition.durationInFrames / composition.fps, opts.maxDurationSec ?? Infinity);
  const rate = videoRateKbps(seconds);
  try {
    await renderMedia({
      composition,
      serveUrl,
      codec: "h264",
      // CRF 23 under a ceiling sized from the reel's length, so even a 90 s reel stays under the upload limit
      // (measured on real reels: about 35-37 MB a minute at a flat 4 Mb/s ceiling, which put 80 s+ reels over 50 MB)
      crf: 23,
      encodingMaxRate: `${rate}k`,
      encodingBufferSize: `${rate * 2}k`,
      pixelFormat: "yuv420p",
      // the colours every phone and player expects of an HD video, and what a browser's own encoder writes. Without it the
      // file is made with the old TV matrix and says nothing about it, and reds and greens come out shifted
      colorSpace: "bt709",
      audioCodec: "aac",
      outputLocation: outputPath,
      inputProps,
      chromiumOptions,
      concurrency: Number.isFinite(concurrencyEnv) && concurrencyEnv > 0 ? concurrencyEnv : null,
      timeoutInMilliseconds: 120_000,
      onProgress: ({ progress }) => opts.onProgress?.(progress),
    });
    await normalizeLoudness(outputPath);
    await fitUploadSize(outputPath, seconds);
  } catch (err) {
    // a render that fails midway leaves no partial file behind (the job only removes the file after a success)
    await fs.rm(outputPath, { force: true }).catch(() => undefined);
    throw err;
  }
  return outputPath;
}

/** The largest file the render may hand to storage (RENDER_MAX_UPLOAD_MB, as in job.ts). */
const maxUploadBytes = () => (Number(process.env.RENDER_MAX_UPLOAD_MB) || 50) * 1024 * 1024;
const AUDIO_KBPS = 192;

/**
 * The video bitrate ceiling for a reel of this length: at most 4 Mb/s, and low enough that video plus audio fill no
 * more than 85% of the upload limit (the VBV ceiling can be overshot slightly on average). Never below 1.2 Mb/s.
 */
export function videoRateKbps(seconds: number): number {
  const budgetKbits = (maxUploadBytes() * 0.85 * 8) / 1000;
  const fit = Math.floor(budgetKbits / Math.max(1, seconds) - AUDIO_KBPS);
  return Math.max(1200, Math.min(4000, fit));
}

/**
 * Safety net: if the file still came out over the upload limit, the picture is re-encoded once at a rate that fits
 * instead of failing the export after a full render.
 */
async function fitUploadSize(file: string, seconds: number) {
  const st = await fs.stat(file).catch(() => null);
  if (!st || st.size <= maxUploadBytes() * 0.95) return;
  const kbps = Math.max(800, Math.floor((maxUploadBytes() * 0.8 * 8) / 1000 / Math.max(1, seconds) - AUDIO_KBPS));
  const tmp = path.join(path.dirname(file), `.${path.basename(file)}.fit-${process.pid}-${Date.now()}.mp4`);
  const res = await runFfmpeg(["-y", "-v", "error", "-i", file, "-c:v", "libx264", "-preset", "medium", "-b:v", `${kbps}k`, "-maxrate", `${kbps}k`, "-bufsize", `${kbps * 2}k`, "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", tmp], { timeoutMs: 15 * 60_000 });
  if (res.ok) { await fs.rename(tmp, file); console.warn(`[render] ${(st.size / 1048576).toFixed(1)} MB was over the upload limit: re-encoded at ${kbps} kb/s`); }
  else await fs.rm(tmp, { force: true });
}

type Measured = { input_i: string; input_tp: string; input_lra: string; input_thresh: string; target_offset: string };

/** Integrated loudness target. -14 LUFS matches the reference shorts and the platforms' own normalisation. */
const TARGET_I = -14;
/** True-peak ceiling of the finished file. loudnorm is asked for half a dB less, for the AAC encoder's overshoot. */
const TARGET_TP = -2;
const LOUDNORM_TP = -2.5;
/** A finished file whose true peak is still above this after the AAC encode gets one gain-trim pass. */
const TP_RECHECK = -1.5;

/** Integrated loudness and true peak of a file's audio, or null. */
async function measure(file: string): Promise<{ i: number; tp: number } | null> {
  const r = await runFfmpeg(["-hide_banner", "-nostats", "-i", file, "-vn", "-af", "loudnorm=print_format=json", "-f", "null", "-"], { timeoutMs: 10 * 60_000 });
  if (!r.ok) return null;
  try {
    const m = JSON.parse(r.stderr.slice(r.stderr.lastIndexOf("{"), r.stderr.lastIndexOf("}") + 1)) as Measured;
    const i = Number(m.input_i), tp = Number(m.input_tp);
    return Number.isFinite(i) && Number.isFinite(tp) ? { i, tp } : null;
  } catch { return null; }
}

/**
 * Reels are mastered to -14 LUFS with a -2 dBTP ceiling in two passes (measure, then a linear correction), and
 * written faststart (moov first) so phones start playing before the whole file has arrived. The AAC encode can push
 * the true peak back over the ceiling (measured -0.4 to -1.2 dBTP on four real reels; Remotion's ffmpeg has no
 * limiter filter), so the result is measured again and, if it is above -1.5 dBTP, encoded once more with the gain
 * trimmed by the overshoot (the integrated level then lands a little under -14). The picture is copied untouched.
 * If loudness fails, the file is still remuxed faststart; if ffmpeg is unavailable, the render is kept.
 */
export async function normalizeLoudness(file: string) {
  const tmp = path.join(path.dirname(file), `.${path.basename(file)}.norm-${process.pid}-${Date.now()}.mp4`);
  const target = `I=${TARGET_I}:TP=${LOUDNORM_TP}:LRA=11`;
  let filter: string | null = null;
  const pass1 = await runFfmpeg(["-hide_banner", "-nostats", "-i", file, "-vn", "-af", `loudnorm=${target}:print_format=json`, "-f", "null", "-"], { timeoutMs: 10 * 60_000 });
  if (pass1.ok) {
    const json = pass1.stderr.slice(pass1.stderr.lastIndexOf("{"), pass1.stderr.lastIndexOf("}") + 1);
    try {
      const m = JSON.parse(json) as Measured;
      if ([m.input_i, m.input_tp, m.input_lra, m.input_thresh, m.target_offset].every((x) => Number.isFinite(Number(x)))) {
        filter = `loudnorm=${target}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
      }
    } catch { /* silent reel or odd output: fall back to one pass */ }
  }
  // Fraunhofer AAC (in Remotion's ffmpeg) overshoots the true peak by about 0.2 dB and predictably; ffmpeg's own AAC
  // encoder by up to 1.3 dB and erratically (measured on real reels), so it is only the fallback
  let encoder = "libfdk_aac";
  const audio = (af: string | null) => (af ? ["-af", af, "-c:a", encoder, "-b:a", "192k", "-ar", "48000"] : ["-c:a", "copy"]);
  const run = (af: string | null) => runFfmpeg(["-y", "-v", "error", "-i", file, "-c:v", "copy", ...audio(af), "-movflags", "+faststart", tmp], { timeoutMs: 10 * 60_000 });
  const attempt = async (af: string | null) => {
    const r = await run(af);
    if (r.ok || !af || encoder === "aac" || !/libfdk_aac|Unknown encoder|Encoder not found/i.test(r.stderr)) return r;
    encoder = "aac";
    return run(af);
  };
  const af = filter ?? `loudnorm=${target}`;
  let res = await attempt(af);
  if (res.ok) {
    const got = await measure(tmp);
    if (got && got.tp > TP_RECHECK) {
      const trim = Math.min(6, got.tp - TARGET_TP + 0.2);
      const again = await attempt(`${af},volume=-${trim.toFixed(2)}dB`);
      if (!again.ok) res = await attempt(af);
    }
  }
  if (!res.ok) res = await attempt(null);
  if (res.ok && tmp !== file) await fs.rename(tmp, file);
  else if (tmp !== file) await fs.rm(tmp, { force: true });
}
