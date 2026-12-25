/**
 * Making a reel on the customer's own device: the decisions, without a browser in sight (pure, checked by
 * scripts/check-device.ts). The work itself is in make.ts.
 */
export type Size = 1080 | 720;
export type Verdict = Size | "cannot";

/**
 * The finished video is ALWAYS made at the full step (rung 0, 1080p): a slow phone takes longer, it does not get a worse video. The test only
 * tells the time. What would take longer than LONG_MS comes with a choice of a quicker, lighter one, taken by nobody but the customer.
 */
export const LONG_MS = 10 * 60_000;
/** seconds of work per second of video the quicker one is looked for at */
export const QUICK = 4;
/** the test is stopped after this, loading not counted: what was drawn until then tells the time */
export const TEST_LIMIT_MS = 25_000;
/** The picture is made in pieces of this many seconds. A finished piece is kept on the device, so a closed page loses at most one. */
export const PIECE_SEC = 8;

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

// ───────────── which step of the quality ladder (stage/quality.ts) ─────────────
/** the moments that are tried: the middle of the busiest shot, and a cut into another place, where a set is built */
export type Windows = { busy: [number, number]; cut: [number, number] };
type Weighed = { frames: number; /** people, a crowd, a ride, water or fire */ weight: number; /** which place it plays in */ place: string };
export function testWindows(shots: readonly Weighed[], total: number, frames = 16): Windows {
  let from = 0; const at = shots.map((s) => { const a = from; from += s.frames; return { ...s, a }; }).filter((s) => s.a < total), end = (a: number, b: number): [number, number] => { const lo = Math.max(0, Math.min(a, total - 2)); return [lo, Math.max(lo + 1, Math.min(b, total - 1))]; };
  const top = at.reduce((x, y) => (y.weight > x.weight ? y : x), at[0]), mid = top ? top.a + Math.floor(Math.max(0, top.frames - frames) / 2) : 0;
  // (the heaviest cut that goes to another place; else any cut; a reel of one shot is tried from its beginning)
  const cuts = at.slice(1).map((s, i) => ({ s, w: s.weight + (s.place !== at[i].place ? 100 : 0) })), cut = cuts.length ? cuts.reduce((x, y) => (y.w > x.w ? y : x)).s.a : 0;
  return { busy: end(mid, mid + frames - 1), cut: end(cut - 2, cut + 5) };
}
/** Seconds of work per second of video for a whole reel. `each`: ms for one picture; `cut`: ms a cut takes on top; `drawn` of its pictures are really drawn. */
export const workOf = (m: { each: number; cut: number; drawn: number; cuts: number; seconds: number }): number => (m.each * m.drawn + m.cut * m.cuts) / 1000 / Math.max(0.1, m.seconds);
/** from the times between pictures of the two windows */
export function measured(busy: readonly number[], cut: readonly number[]): { each: number; cut: number } | null {
  if (busy.length < 2) return null; const s = [...busy].sort((a, b) => a - b), each = s.reduce((a, b) => a + b, 0) / s.length; return { each, cut: Math.max(0, cut.reduce((a, b) => a + b, 0) - each * cut.length) };
}
/** The quicker way that is offered: the first lighter rung that should do it in QUICK, by how many pictures it still draws, else the lightest. null: none would save a third. */
export function quickRung(work: number, drawn: readonly number[], worth: readonly number[]): number | null {
  const rest = worth.filter((r) => r > 0 && drawn[r] < drawn[0] * 0.67); if (!rest.length) return null;
  return rest.find((r) => (work * drawn[r]) / Math.max(1, drawn[0]) <= QUICK) ?? rest.at(-1)!;
}
/**
 * A phone grows hot and slow. Between two pieces a small fixed sum is timed (`probe`): a hot processor is slower at that, a busy shot is not. Then
 * it rests, longer each time a rest did not help, and goes on at the SAME quality. Nothing is lost by it. ms to rest; 0: go on.
 */
export const RESTS = [20_000, 45_000, 90_000] as const;
export type Rest = { ms: number; /** the probe when it was taken */ at: number };
export function restFor(p: { probe: readonly number[]; rests: readonly Rest[]; /** ms of drawing so far */ drawing: number }): number {
  if (p.probe.length < 2) return 0; const now = p.probe.at(-1)!, best = Math.min(...p.probe), last = p.rests.at(-1); if (now < best * 1.5) return 0;
  // (rests never take more than half as long as the work itself)
  const spent = p.rests.reduce((n, r) => n + r.ms, 0); if (spent > 60_000 + p.drawing / 2) return 0;
  if (!last) return RESTS[0]; if (now < last.at * 0.85) return last.ms;
  const longer = RESTS.find((ms) => ms > last.ms); return longer ?? (now > last.at * 1.3 ? last.ms : 0);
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

// ───────────── how long it takes, said before and meanwhile ─────────────
/** After the last picture: the sound is mixed in and the file is joined, then our copy goes out over their line. */
export const afterMs = (bytes: number, bytesPerSec: number): number => 3000 + (bytes / Math.max(20_000, bytesPerSec)) * 1000;
/** On a device that is not known yet, minutes from and to, at full quality: a new phone draws nearly as quickly as the reel plays, a cheap one takes SLOW seconds for one (scripts/phone-times.ts). */
const SLOW = 16;
export const rangeOf = (seconds: number): [number, number] => [Math.max(1, Math.round(seconds / 60)), Math.max(2, Math.ceil((seconds * SLOW) / 60) + 1)];
/** the figure of a device that is known */
export const takesMs = (work: number, seconds: number, bytesPerSec: number): number => work * seconds * 1000 + afterMs(seconds * 500_000, bytesPerSec);
const mins = (ms: number) => Math.ceil(ms / 60_000);
export const takesBn = (ms: number): string => (ms < 55_000 ? `প্রায় ${bn(Math.max(1, Math.ceil(ms / 10_000)) * 10)} সেকেন্ড` : `প্রায় ${bn(mins(ms))} মিনিট`);
export const takesEn = (ms: number): string => (ms < 55_000 ? `about ${Math.max(1, Math.ceil(ms / 10_000)) * 10} seconds` : `about ${mins(ms)} ${mins(ms) === 1 ? "minute" : "minutes"}`);
