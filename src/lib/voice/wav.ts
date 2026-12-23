/**
 * Tiny WAV helpers (16-bit PCM): read the length without a parser, make silence, and the speaker signal (V5).
 * Pure; never throws (a buffer that is not a WAV reads as zero length).
 */

export type WavInfo = { sampleRate: number; channels: number; bits: number; dataOffset: number; dataBytes: number; durationSec: number };

export function wavInfo(buf: Buffer | Uint8Array | null | undefined): WavInfo | null {
  try {
    if (!buf || buf.length < 44) return null;
    const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf);
    if (b.toString("ascii", 0, 4) !== "RIFF" || b.toString("ascii", 8, 12) !== "WAVE") return null;
    let p = 12, sampleRate = 0, channels = 0, bits = 0;
    while (p + 8 <= b.length) {
      const id = b.toString("ascii", p, p + 4), size = b.readUInt32LE(p + 4);
      if (id === "fmt ") { channels = b.readUInt16LE(p + 10); sampleRate = b.readUInt32LE(p + 12); bits = b.readUInt16LE(p + 22); }
      if (id === "data") {
        // ffmpeg writing to a pipe leaves the size at 0 or 0xFFFFFFFF: use what is really there
        const real = b.length - (p + 8);
        const dataBytes = size === 0 || size === 0xffffffff || size > real ? real : size;
        const bps = (sampleRate * channels * bits) / 8;
        return bps > 0 ? { sampleRate, channels, bits, dataOffset: p + 8, dataBytes, durationSec: dataBytes / bps } : null;
      }
      p += 8 + size + (size % 2);
    }
    return null;
  } catch {
    return null;
  }
}

export const wavDurationSec = (buf: Buffer | null | undefined) => wavInfo(buf)?.durationSec ?? 0;

/** A mono 16-bit WAV around these samples. */
export function wavOf(pcm: Buffer, sampleRate: number): Buffer {
  const out = Buffer.concat([silenceWav(0, sampleRate).subarray(0, 44), pcm]);
  out.writeUInt32LE(36 + pcm.length, 4); out.writeUInt32LE(pcm.length, 40);
  return out;
}

/** A mono 16-bit WAV of silence. */
export function silenceWav(seconds: number, sampleRate = 24000): Buffer {
  const n = Math.max(0, Math.round((Number.isFinite(seconds) ? seconds : 0) * sampleRate));
  const b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0, "ascii"); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVE", 8, "ascii");
  b.write("fmt ", 12, "ascii"); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sampleRate, 24); b.writeUInt32LE(sampleRate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write("data", 36, "ascii"); b.writeUInt32LE(n * 2, 40);
  return b;
}

/**
 * The speaker signal (10 V5): loudness per video frame, 0..1, normalised to the line's own peak, plus whether the
 * mouth is open. The mouth renderers read this; a device voice pulses its grille with it.
 */
export function speakerSignal(buf: Buffer | null | undefined, fps = 30): { amp: number[]; talking: boolean[] } {
  const info = wavInfo(buf);
  if (!info || info.bits !== 16 || !buf) return { amp: [], talking: [] };
  const per = Math.max(1, Math.round(info.sampleRate / Math.max(1, fps))) * info.channels;
  const total = Math.floor(info.dataBytes / 2);
  const amp: number[] = [];
  for (let s = 0; s < total; s += per) {
    let sum = 0, n = 0;
    for (let i = s; i < Math.min(total, s + per); i++) { const v = buf.readInt16LE(info.dataOffset + i * 2) / 32768; sum += v * v; n++; }
    amp.push(n ? Math.sqrt(sum / n) : 0);
  }
  const peak = Math.max(1e-6, ...amp);
  const norm = amp.map((a) => Number((a / peak).toFixed(3)));
  return { amp: norm, talking: norm.map((a) => a > 0.12) };
}

/** Peak level of the samples (0..1): 0 means the chain produced silence. */
export function peakLevel(buf: Buffer | null | undefined): number {
  const info = wavInfo(buf);
  if (!info || info.bits !== 16 || !buf) return 0;
  let peak = 0;
  for (let p = info.dataOffset; p + 1 < info.dataOffset + info.dataBytes; p += 2) peak = Math.max(peak, Math.abs(buf.readInt16LE(p)));
  return peak / 32768;
}
