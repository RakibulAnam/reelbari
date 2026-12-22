import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { reelClips, type SoundClip } from "../../remotion/sound/clips";
import type { SceneTimeline } from "../../remotion/schema";
import { runFfmpeg } from "../ffmpeg";
import { gate, mapLimit } from "../limit";
import { checkMedia, normalizeLoudness } from "./remotion";

/**
 * A reel's whole sound as ONE finished file (AAC in an .m4a, -14 LUFS): voices, cues, beds, music and contact sounds.
 * A video made on the customer's device has a silent picture; this file is put beside it as it is, so the device never
 * decodes, mixes or encodes sound, and the loudness is the same as in a video made on the server.
 *
 * ffmpeg decodes every file and does the loudness and the encoding; the sum itself is a few lines here, because the
 * levels (ducking, crossfades) are functions of the frame and the list is the player's own (remotion/sound/clips.ts).
 */
const RATE = 48_000, CH = 2;
/** mixes at once on this server: each holds one reel's samples in memory (about 27 MB for 70 s) */
const AT_ONCE = Number(process.env.AUDIO_MIX_CONCURRENCY) || 3;

async function decode(url: string): Promise<Float32Array | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(20_000), redirect: "error" });
    if (!res.ok) return null;
    const r = await runFfmpeg(["-v", "error", "-i", "pipe:0", "-vn", "-c:a", "pcm_s16le", "-f", "wav", "-ac", String(CH), "-ar", String(RATE), "pipe:1"], { input: Buffer.from(await res.arrayBuffer()), stdout: true, timeoutMs: 60_000 });
    // (Remotion's ffmpeg writes no raw samples, so they are read out of a WAV: everything after the "data" header)
    const at = r.out.indexOf("data", 12, "latin1") + 8, n = Math.floor((r.out.length - at) / (2 * CH)) * CH;
    if (!r.ok || at < 20 || n <= 0) return null;
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = r.out.readInt16LE(at + i * 2) / 32768;
    return out;
  } catch { return null; }
}

/** Adds the clips to one track. A level that changes is moved smoothly from frame to frame, so a fade never steps. */
export function sumClips(clips: readonly SoundClip[], files: ReadonlyMap<string, Float32Array>, frames: number, fps: number): Float32Array {
  const total = Math.round((frames / fps) * RATE), out = new Float32Array(total * CH), per = RATE / fps;
  for (const c of clips) {
    const src = files.get(c.url);
    if (!src?.length) continue;
    const len = src.length / CH, start = Math.round(c.from * per);
    const n = Math.min(total - start, Math.round(c.frames * per), c.loop ? Infinity : len);
    const g = c.gain, flat = typeof g === "number";
    let a = flat ? g : g(0), b = a, frame = -1;
    for (let i = 0; i < n; i++) {
      let k = a;
      if (!flat) {
        const f = Math.floor(i / per);
        if (f !== frame) { frame = f; a = g(f); b = g(f + 1); }
        k = a + (b - a) * (i / per - f);
      }
      const s = (i % len) * CH, d = (start + i) * CH;
      out[d] += src[s] * k; out[d + 1] += src[s + 1] * k;
    }
  }
  return out;
}

/** 32-bit float WAV (Remotion's ffmpeg can read it but not write it) */
function floatWav(pcm: Float32Array): Buffer {
  const h = Buffer.alloc(44), bytes = pcm.byteLength;
  h.write("RIFF", 0); h.writeUInt32LE(36 + bytes, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(CH, 22);
  h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * CH * 4, 28); h.writeUInt16LE(CH * 4, 32); h.writeUInt16LE(32, 34); h.write("data", 36); h.writeUInt32LE(bytes, 40);
  return Buffer.concat([h, Buffer.from(pcm.buffer, pcm.byteOffset, bytes)]);
}

export type ReelAudio = { file: string; seconds: number; clips: number; missing: string[] };

/** Mixes the reel's sound into `out` (an .m4a). A sound that cannot be fetched is left out and named in `missing`. */
export async function mixReelAudio(timelineIn: SceneTimeline, maxDurationSec: number | null, out: string): Promise<ReelAudio> {
  return gate("audio-mix", AT_ONCE, async () => {
    // only this app's own files are fetched (the same rule as a render on the server)
    const { timeline, dropped } = await checkMedia(timelineIn);
    const { clips, frames, fps } = reelClips(timeline, maxDurationSec);
    const files = new Map<string, Float32Array>(), missing = [...dropped];
    await mapLimit([...new Set(clips.map((c) => c.url))], 6, async (u) => { const s = await decode(u); if (s) files.set(u, s); else missing.push(u); });
    if (missing.length) console.warn(`[audio] ${missing.length} sound(s) left out of the mix:`, missing.map((u) => u.slice(0, 120)));
    const pcm = sumClips(clips, files, frames, fps);
    const tmp = path.join(os.tmpdir(), `reelbari-mix-${process.pid}-${Math.random().toString(36).slice(2)}.m4a`);
    try {
      // floating point: sounds that add up past full scale are not clipped before the loudness pass brings them down
      await fs.writeFile(tmp, floatWav(pcm));
      if (pcm.some((v) => Math.abs(v) > 1e-4)) await normalizeLoudness(tmp);
      else {
        // a silent reel has no loudness to correct
        const r = await runFfmpeg(["-y", "-v", "error", "-i", tmp, "-c:a", "aac", "-b:a", "96k", "-f", "mp4", `${tmp}.s`], { timeoutMs: 60_000 });
        if (r.ok) await fs.rename(`${tmp}.s`, tmp);
      }
      const head = await fs.open(tmp).then(async (h) => { const b = Buffer.alloc(12); await h.read(b, 0, 12, 0); await h.close(); return b.toString("latin1", 4, 8); });
      if (head !== "ftyp") throw new Error("the sound could not be encoded");
      await fs.mkdir(path.dirname(out), { recursive: true });
      await fs.copyFile(tmp, `${out}.tmp-${process.pid}`);
      await fs.rename(`${out}.tmp-${process.pid}`, out);
    } finally { await fs.rm(tmp, { force: true }).catch(() => undefined); }
    return { file: out, seconds: frames / fps, clips: clips.length, missing };
  });
}
