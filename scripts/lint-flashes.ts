/**
 * The flash linter (MASTER rules 23–25; 09 §5.3; WCAG 2.3.1, ITU-R BT.1702): analyses a rendered MP4 for
 * photosensitive flashes and saturated red flashes.
 *
 *   npx tsx scripts/lint-flashes.ts out/reel.mp4 [more.mp4 ...] [--json] [--size 54x96]
 *
 * ffmpeg decodes the video scaled down to a small grid (54 × 96 for 9:16 by default: area shares are what count,
 * not detail) as raw RGB frames, and src/lib/safety/flashes.ts follows every pixel's luminance. It prints a
 * verdict per file and exits 0 (pass or warn), 1 (a file fails) or 2 (a file could not be read).
 * ffmpeg is Remotion's bundled one when present, else the one on PATH; nothing is downloaded or paid for.
 */
import { spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { FlashAnalyser, type FlashReport } from "../src/lib/safety/flashes";

/** Remotion's ffmpeg for this platform when installed, else ffmpeg and ffprobe on PATH */
export function ffmpegTools(): { ffmpeg: string; ffprobe: string; env: NodeJS.ProcessEnv } {
  const base = path.join(process.cwd(), "node_modules", "@remotion");
  try {
    const dir = existsSync(base) ? readdirSync(base).find((d) => d.startsWith(`compositor-${process.platform}-${process.arch}`)) : undefined;
    if (dir) {
      const full = path.join(base, dir);
      if (existsSync(path.join(full, "ffmpeg")) && existsSync(path.join(full, "ffprobe"))) return { ffmpeg: path.join(full, "ffmpeg"), ffprobe: path.join(full, "ffprobe"), env: { ...process.env, DYLD_LIBRARY_PATH: full, LD_LIBRARY_PATH: full } };
    }
  } catch { /* fall through to PATH */ }
  return { ffmpeg: "ffmpeg", ffprobe: "ffprobe", env: process.env };
}

function run(bin: string, args: string[], env: NodeJS.ProcessEnv, onData?: (b: Buffer) => void): Promise<{ code: number; out: string; err: string }> {
  return new Promise((resolve) => {
    let out = "", err = "";
    let child;
    try { child = spawn(bin, args, { env }); } catch (e) { resolve({ code: -1, out, err: String(e) }); return; }
    child.stdout.on("data", (b: Buffer) => (onData ? onData(b) : (out += b.toString())));
    child.stderr.on("data", (b: Buffer) => { if (err.length < 4000) err += b.toString(); });
    child.on("error", (e) => resolve({ code: -1, out, err: String(e) }));
    child.on("close", (code) => resolve({ code: code ?? -1, out, err }));
  });
}

/** the video's frame rate and shape (portrait or landscape), from ffprobe; 30 fps portrait when it cannot tell */
async function probe(file: string): Promise<{ fps: number; portrait: boolean }> {
  const t = ffmpegTools();
  const r = await run(t.ffprobe, ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,avg_frame_rate", "-of", "json", file], t.env);
  try {
    const s = JSON.parse(r.out).streams?.[0] ?? {};
    const [a, b] = String(s.avg_frame_rate ?? "30/1").split("/").map(Number);
    const fps = a && b ? a / b : 30;
    return { fps: Number.isFinite(fps) && fps > 0 ? fps : 30, portrait: (s.height ?? 1920) >= (s.width ?? 1080) };
  } catch { return { fps: 30, portrait: true }; }
}

/** Lints one video. Never throws: a file it cannot read comes back as an error string. */
export async function lintFlashes(file: string, size?: { w: number; h: number }): Promise<FlashReport | string> {
  if (!existsSync(file)) return `not found: ${file}`;
  const { fps, portrait } = await probe(file);
  const w = size?.w ?? (portrait ? 54 : 96), h = size?.h ?? (portrait ? 96 : 54);
  const frameBytes = w * h * 3;
  const a = new FlashAnalyser(w, h, fps);
  let pending: Buffer = Buffer.alloc(0);
  const t = ffmpegTools();
  // area averaging keeps each grid cell the mean of the pixels it covers, which is what an area share needs
  const r = await run(t.ffmpeg, ["-v", "error", "-i", file, "-an", "-vf", `scale=${w}:${h}:flags=area`, "-pix_fmt", "rgb24", "-c:v", "rawvideo", "-f", "image2pipe", "pipe:1"], t.env, (b) => {
    pending = pending.length ? Buffer.concat([pending, b]) : b;
    let off = 0;
    while (pending.length - off >= frameBytes) { a.push(new Uint8Array(pending.buffer, pending.byteOffset + off, frameBytes)); off += frameBytes; }
    pending = pending.subarray(off);
  });
  if (r.code !== 0) return `ffmpeg could not read ${file}: ${r.err.trim().split("\n").slice(-2).join(" ") || `exit ${r.code}`}`;
  return a.report();
}

export function describe(file: string, rep: FlashReport): string {
  const lines = [`${rep.verdict.toUpperCase()}  ${file}  (${rep.frames} frames at ${Math.round(rep.fps * 100) / 100} fps; worst second: ${rep.worstFlashesPerSec} flash(es), ${rep.maxRedTransitionsPerSec} red transition(s))`];
  for (const p of rep.problems.slice(0, 12)) lines.push(`  ${p.verdict} at ${p.at.toFixed(2)} s: ${p.transitions} ${p.kind === "red" ? "saturated red " : ""}transition(s) over 25% of the frame within one second`);
  if (rep.problems.length > 12) lines.push(`  … and ${rep.problems.length - 12} more`);
  return lines.join("\n");
}

async function main() {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const sizeArg = args[args.indexOf("--size") + 1];
  const m = args.includes("--size") && sizeArg ? /^(\d+)x(\d+)$/.exec(sizeArg) : null;
  const size = m ? { w: Math.max(4, Math.min(480, Number(m[1]))), h: Math.max(4, Math.min(480, Number(m[2]))) } : undefined;
  const files = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--size");
  if (!files.length) { console.log("usage: npx tsx scripts/lint-flashes.ts <video.mp4> [...] [--json] [--size 54x96]"); process.exit(2); }
  let code = 0;
  const out: Record<string, FlashReport | string> = {};
  for (const f of files) {
    const rep = await lintFlashes(f, size);
    out[f] = rep;
    if (typeof rep === "string") { code = Math.max(code, 2); if (!json) console.log(`ERROR ${rep}`); continue; }
    if (rep.verdict === "fail") code = Math.max(code, 1);
    if (!json) console.log(describe(f, rep));
  }
  if (json) console.log(JSON.stringify(out, null, 2));
  process.exit(code);
}

// run as a command, not when imported by the checks
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) void main();
