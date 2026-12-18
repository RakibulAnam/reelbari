/**
 * Runs voice filter graphs with ffmpeg (system ffmpeg, or FFMPEG_PATH). Server and scripts only.
 *
 * Inputs go through temp files (ffmpeg has one stdin; mixes need several inputs). Every run has a timeout, so a stuck
 * ffmpeg never holds a reel. Callers decide what a failure means: voiceLine() keeps the unprocessed voice.
 */
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomBytes } from "node:crypto";

const bin = () => process.env.FFMPEG_PATH?.trim() || "ffmpeg";

let caps: Promise<{ ok: boolean; rubberband: boolean; afftfilt: boolean }> | null = null;

/** What this ffmpeg can do (cached). Without rubberband, chains use the resample fallback (chains.ts). */
export function ffmpegCaps(): Promise<{ ok: boolean; rubberband: boolean; afftfilt: boolean }> {
  caps ??= new Promise((resolve) => {
    try {
      const p = spawn(bin(), ["-hide_banner", "-filters"], { stdio: ["ignore", "pipe", "ignore"] });
      let out = "";
      p.stdout.on("data", (c: Buffer) => { out += c.toString(); });
      p.on("error", () => resolve({ ok: false, rubberband: false, afftfilt: false }));
      p.on("close", (code) => resolve({ ok: code === 0, rubberband: /\srubberband\s/.test(out), afftfilt: /\safftfilt\s/.test(out) }));
    } catch {
      resolve({ ok: false, rubberband: false, afftfilt: false });
    }
  });
  return caps;
}

function run(args: string[], timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const p = spawn(bin(), args, { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    p.stderr.on("data", (c: Buffer) => { err = (err + c.toString()).slice(-2000); });
    const timer = setTimeout(() => { p.kill("SIGKILL"); reject(new Error(`ffmpeg timed out after ${timeoutMs} ms`)); }, timeoutMs);
    p.on("error", (e) => { clearTimeout(timer); reject(e); });
    p.on("close", (code) => { clearTimeout(timer); if (code === 0) resolve(); else reject(new Error(`ffmpeg exited ${code}: ${err.split("\n").filter(Boolean).slice(-3).join(" | ")}`)); });
  });
}

/**
 * Runs one filter_complex graph over the inputs (which become [0:a], [1:a], ...) and returns a mono 16-bit WAV.
 * `extraInputs` are lavfi sources (e.g. a beat) appended after the buffers.
 */
export async function runGraph(inputs: readonly Buffer[], graph: string, opts: { timeoutMs?: number; sampleRate?: number; extraInputs?: string[] } = {}): Promise<Buffer> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "reelbari-voice-"));
  const files: string[] = [];
  try {
    for (const [i, b] of inputs.entries()) {
      const f = path.join(dir, `in${i}-${randomBytes(3).toString("hex")}`);
      await fs.writeFile(f, b);
      files.push(f);
    }
    const out = path.join(dir, "out.wav");
    const args = ["-hide_banner", "-loglevel", "error", "-y"];
    for (const f of files) args.push("-i", f);
    for (const src of opts.extraInputs ?? []) args.push("-f", "lavfi", "-i", src);
    args.push("-filter_complex", graph, "-map", "[out]", "-map_metadata", "-1", "-fflags", "+bitexact", "-ac", "1", "-ar", String(opts.sampleRate ?? 24000), "-c:a", "pcm_s16le", out);
    await run(args, opts.timeoutMs ?? 30_000);
    files.push(out);
    return await fs.readFile(out);
  } finally {
    // only the files this call made, then the (now empty) folder
    await Promise.all(files.map((f) => fs.unlink(f).catch(() => undefined)));
    await fs.rmdir(dir).catch(() => undefined);
  }
}
