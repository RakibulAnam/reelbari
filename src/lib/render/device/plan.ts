/**
 * Making a reel on the customer's own device: the decisions, without a browser in sight (pure, checked by
 * scripts/check-device.ts). The work itself is in make.ts.
 */
export type Size = 1080 | 720;
export type Verdict = Size | "cannot";

/** Seconds of work per second of video a device may take: a 70 s reel is then ready in about 5 minutes at 1080p, and in about 9 at 720p. */
export const SLOWEST: Record<Size, number> = { 1080: 4, 720: 8 };
/** a test second that runs longer than this is stopped: the device is too slow whatever the rest would have shown */
export const TEST_LIMIT_MS: Record<Size, number> = { 1080: 20_000, 720: 30_000 };
/** The picture is made in pieces of this many seconds. A finished piece is kept on the device, so a closed page loses at most one. */
export const PIECE_SEC = 8;

/** Whether a size will do, from its test second. `null`: the test failed or ran out of time. */
export const fastEnough = (size: Size, secPerVideoSec: number | null): boolean => secPerVideoSec !== null && secPerVideoSec <= SLOWEST[size];
/** the picture's scale for a size (the stage is always laid out at 1080 across) */
export const scaleOf = (size: Size) => size / 1080;

/** [first, last] frame of every piece. A tail shorter than two seconds joins the piece before it. */
export function pieces(frames: number, fps: number, sec = PIECE_SEC): [number, number][] {
  const n = Math.max(1, Math.round(sec * fps)), out: [number, number][] = [];
  for (let a = 0; a < frames; a += n) out.push([a, Math.min(frames, a + n) - 1]);
  const last = out.at(-1);
  if (out.length > 1 && last && last[1] - last[0] + 1 < fps * 2) { out.pop(); out.at(-1)![1] = last[1]; }
  return out;
}

/** The test second: from the middle of the reel, where people are on stage (never past its end). */
export function testRange(frames: number, fps: number): [number, number] {
  const from = Math.max(0, Math.min(Math.floor(frames / 2), frames - fps));
  return [from, Math.min(frames, from + fps) - 1];
}

/**
 * Picture bits per second: up to 8 Mb/s, and low enough that picture and sound fill no more than 85% of the upload
 * limit. (The device's encoder needs more bits than the server's x264 for the same picture.)
 */
export function bitrateFor(seconds: number, size: Size, maxUploadMb: number): number {
  const fit = Math.floor((maxUploadMb * 1024 * 1024 * 8 * 0.85) / Math.max(1, seconds) - 192_000);
  return Math.max(1_200_000, Math.min(size === 1080 ? 8_000_000 : 4_000_000, fit));
}

const BN = "০১২৩৪৫৬৭৮৯";
export const bn = (n: number | string) => String(n).replace(/\d/g, (d) => BN[Number(d)]);
/** the same in English */
export const leftEn = (ms: number): string => (ms < 10_000 ? "A few more seconds" : ms < 55_000 ? `About ${Math.ceil(ms / 10_000) * 10} seconds left` : `About ${Math.ceil(ms / 60_000)} ${Math.ceil(ms / 60_000) === 1 ? "minute" : "minutes"} left`);
/** "প্রায় ২ মিনিট বাকি": rounded up, so it is rarely shorter than the truth */
export function leftBn(ms: number): string {
  if (ms < 10_000) return "আর কয়েক সেকেন্ড";
  if (ms < 55_000) return `প্রায় ${bn(Math.ceil(ms / 10_000) * 10)} সেকেন্ড বাকি`;
  return `প্রায় ${bn(Math.ceil(ms / 60_000))} মিনিট বাকি`;
}
