/**
 * Making a reel on the customer's own device: the decisions, without a browser in sight (pure, checked by
 * scripts/check-device.ts). The work itself is in make.ts.
 */
export type Size = 1080 | 720;
export type Verdict = Size | "cannot";

/** Seconds of work per second of video. Up to GOOD a step is taken at once (a 70 s reel is ready in under 5 minutes); up to MOST it will do (under 10). */
export const GOOD = 4, MOST = 8;
/** a test of one step that runs longer than this is stopped, loading not counted: the device is too slow for that step whatever the rest would have shown */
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
/**
 * The next rung to try after `rung` took `work`, of those worth it (stage/quality.ts WORTH): the first that should be good, by how many
 * pictures it still draws; one that draws as many (light 3D, the small picture) is tried when up to half is missing. null: none is left.
 */
export function nextRung(rung: number, work: number, drawn: readonly number[], worth: readonly number[]): number | null {
  const rest = worth.filter((r) => r > rung); if (!rest.length) return null;
  return rest.find((r) => (work * drawn[r]) / Math.max(1, drawn[rung]) <= (drawn[r] < drawn[rung] ? GOOD : GOOD * 1.5)) ?? rest.at(-1)!;
}
/** Which of the tried rungs is taken: the first good one, else the fastest that will do; null: hand the reel over to another device. */
export function takeRung(tried: readonly { rung: number; work: number | null }[]): number | null {
  const ok = tried.flatMap((q) => (q.work !== null && q.work <= MOST ? [{ rung: q.rung, work: q.work }] : [])), good = ok.filter((q) => q.work <= GOOD);
  return good.length ? Math.min(...good.map((q) => q.rung)) : ok.length ? ok.reduce((a, b) => (b.work < a.work ? b : a)).rung : null;
}
/**
 * A phone grows hot and slow. After each piece: go on, rest (it cools down, nothing is lost), or, when rests did not help and what is left
 * would take longer than everything one rung lower, begin again there. `each`: ms per drawn picture of every piece so far. A busy shot after
 * a quiet one looks like heat too: a rest that changed nothing (`before`: the ms it was taken at) is not taken twice.
 */
export const REST_MS = 20_000, RESTS = 3;
export function afterPiece(p: { each: readonly number[]; rests: number; before?: number; left: number; /** drawn pictures in the whole reel now, and one rung lower; null: there is no lower one */ all: number; lower: number | null }): "go" | "rest" | "lower" {
  if (p.each.length < 2 || p.left <= 0) return "go"; const now = p.each.at(-1)!, best = Math.min(...p.each.slice(0, -1)); if (now < best * 1.6) return "go";
  if (p.rests < RESTS && (p.before === undefined || now < p.before * 0.85)) return "rest";
  return p.lower !== null && now > best * 2 && p.left > p.lower * 1.15 ? "lower" : "go";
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
