/**
 * A finished video file is kept for one day, then deleted (the owner's rule, 2026-12-22). Only the MP4 goes: the
 * script, the project and the voice files stay. Pure: the server, the pages and the checks share it.
 */
export const VIDEO_KEEP_HOURS = 24;
export const VIDEO_EXPIRED = `This video was deleted ${VIDEO_KEEP_HOURS} hours after it was made. Your script is still here.`;

export function expiresAt(madeAt: string | number): string {
  return new Date(new Date(madeAt).getTime() + VIDEO_KEEP_HOURS * 3600_000).toISOString();
}

export function isExpired(expires: string | null | undefined, now = Date.now()): boolean {
  return !!expires && Date.parse(expires) <= now;
}

/** "5 hours left", "12 minutes left": rounded down, so it never promises time that is not there. */
export function timeLeft(expires: string, now = Date.now()): string {
  const min = Math.floor((Date.parse(expires) - now) / 60_000);
  if (min < 1) return "less than a minute left";
  const n = min >= 60 ? Math.floor(min / 60) : min, unit = min >= 60 ? "hour" : "minute";
  return `${n} ${unit}${n === 1 ? "" : "s"} left`;
}

/** A render as the page may see it: once its day is over there is no link, even before the file has been swept. */
export function visibleRender<T extends { status: string; video_url: string | null; expires_at?: string | null }>(r: T, now = Date.now()): T {
  return r.status === "expired" || (r.status === "done" && isExpired(r.expires_at, now)) ? { ...r, status: "expired", video_url: null } : r;
}

/** our own finished files in the temp folder (remotion.ts), left behind when a render machine was killed mid-upload */
export const isLeftoverVideo = (name: string) => /^reelbari-\d{13}-[a-z0-9]+\.mp4$/.test(name);
