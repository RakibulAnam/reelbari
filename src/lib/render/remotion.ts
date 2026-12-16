import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { SceneTimeline, VideoProps } from "../../remotion/schema";

/**
 * Server-side MP4 rendering with Remotion (headless Chrome + FFmpeg, CPU only).
 * The webpack bundle is built once per process and reused.
 */
let bundlePromise: Promise<string> | null = null;

function glRenderer(): "angle" | "swangle" | "egl" | "swiftshader" | "vulkan" | "angle-egl" {
  const v = process.env.REMOTION_GL;
  if (v === "angle" || v === "swangle" || v === "egl" || v === "swiftshader" || v === "vulkan" || v === "angle-egl") return v;
  return process.platform === "darwin" ? "angle" : "swangle";
}

export async function getServeUrl(): Promise<string> {
  if (!bundlePromise) {
    const { bundle } = await import("@remotion/bundler");
    bundlePromise = bundle({
      entryPoint: path.join(process.cwd(), "src", "remotion", "index.ts"),
      onProgress: () => undefined,
    }).catch((err: unknown) => {
      bundlePromise = null;
      throw err;
    });
  }
  return bundlePromise;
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
  const { renderMedia, selectComposition } = await import("@remotion/renderer");
  const serveUrl = await getServeUrl();
  const inputProps: VideoProps = {
    timeline: opts.timeline,
    watermark: opts.watermark,
    appName: opts.appName ?? process.env.NEXT_PUBLIC_APP_NAME ?? "Reelbari",
    maxDurationSec: opts.maxDurationSec,
  };
  const chromiumOptions = { gl: glRenderer() } as const;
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
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    crf: 20,
    pixelFormat: "yuv420p",
    audioCodec: "aac",
    outputLocation: outputPath,
    inputProps,
    chromiumOptions,
    concurrency: Number.isFinite(concurrencyEnv) && concurrencyEnv > 0 ? concurrencyEnv : null,
    timeoutInMilliseconds: 120_000,
    onProgress: ({ progress }) => opts.onProgress?.(progress),
  });
  await normalizeLoudness(outputPath);
  return outputPath;
}

/** Remotion's bundled ffmpeg for this platform (present wherever Remotion renders), else ffmpeg on PATH. */
async function ffmpegBin(): Promise<{ bin: string; env: NodeJS.ProcessEnv }> {
  const base = path.join(process.cwd(), "node_modules", "@remotion");
  const dirs = await fs.readdir(base).catch(() => [] as string[]);
  const dir = dirs.find((d) => d.startsWith(`compositor-${process.platform}-${process.arch}`));
  if (dir) {
    const full = path.join(base, dir);
    return { bin: path.join(full, "ffmpeg"), env: { ...process.env, DYLD_LIBRARY_PATH: full, LD_LIBRARY_PATH: full } };
  }
  return { bin: "ffmpeg", env: process.env };
}

/** Reels are mastered to -14 LUFS (true peak -1 dB) like the reference shorts; the picture is copied untouched.
 *  If ffmpeg is unavailable or fails, the render is kept as it is. */
export async function normalizeLoudness(file: string) {
  const { spawn } = await import("node:child_process");
  const { bin, env } = await ffmpegBin();
  const tmp = file.replace(/\.mp4$/, ".norm.mp4");
  const ok = await new Promise<boolean>((resolve) => {
    const p = spawn(bin, ["-y", "-v", "error", "-i", file, "-c:v", "copy", "-af", "loudnorm=I=-14:TP=-1:LRA=11", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", tmp], { env });
    p.on("error", () => resolve(false));
    p.on("close", (code) => resolve(code === 0));
  });
  if (ok) await fs.rename(tmp, file);
  else await fs.rm(tmp, { force: true });
}
