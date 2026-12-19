import fs from "node:fs/promises";
import path from "node:path";

/** Remotion's bundled ffmpeg for this platform (present wherever Remotion renders), else ffmpeg on PATH. */
export async function ffmpegBin(): Promise<{ bin: string; env: NodeJS.ProcessEnv }> {
  const base = path.join(process.cwd(), "node_modules", "@remotion");
  const dirs = await fs.readdir(base).catch(() => [] as string[]);
  const dir = dirs.find((d) => d.startsWith(`compositor-${process.platform}-${process.arch}`));
  if (dir) {
    const full = path.join(base, dir);
    return { bin: path.join(full, "ffmpeg"), env: { ...process.env, DYLD_LIBRARY_PATH: full, LD_LIBRARY_PATH: full } };
  }
  return { bin: "ffmpeg", env: process.env };
}

/** Runs ffmpeg with a time limit; resolves with whether it succeeded and the tail of its stderr. Never rejects. */
export async function runFfmpeg(args: string[], opts: { input?: Buffer; timeoutMs?: number; stdout?: boolean } = {}): Promise<{ ok: boolean; stderr: string; out: Buffer }> {
  const { spawn } = await import("node:child_process");
  const { bin, env } = await ffmpegBin();
  return new Promise((resolve) => {
    const p = spawn(bin, args, { env });
    let stderr = "";
    const out: Buffer[] = [];
    const timer = setTimeout(() => p.kill("SIGKILL"), opts.timeoutMs ?? 120_000);
    p.stderr.on("data", (d: Buffer) => { stderr = (stderr + d.toString()).slice(-20_000); });
    if (opts.stdout) p.stdout.on("data", (d: Buffer) => out.push(d));
    else p.stdout.resume();
    p.on("error", () => { clearTimeout(timer); resolve({ ok: false, stderr, out: Buffer.alloc(0) }); });
    p.on("close", (code) => { clearTimeout(timer); resolve({ ok: code === 0, stderr, out: Buffer.concat(out) }); });
    if (opts.input) { p.stdin.on("error", () => undefined); p.stdin.end(opts.input); } else p.stdin.end();
  });
}

/** A WAV as MP3 (about a tenth of the size); null when ffmpeg is not there or fails. */
export async function wavToMp3(wav: Buffer, kbps = 128): Promise<Buffer | null> {
  const r = await runFfmpeg(["-v", "error", "-f", "wav", "-i", "pipe:0", "-c:a", "libmp3lame", "-b:a", `${kbps}k`, "-f", "mp3", "pipe:1"], { input: wav, stdout: true, timeoutMs: 60_000 });
  return r.ok && r.out.length > 0 ? r.out : null;
}
