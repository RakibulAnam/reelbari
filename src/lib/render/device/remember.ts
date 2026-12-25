/**
 * What this browser has learned about its device, for each art style: how long a second of video takes to make at full quality (said on the
 * button and in the time left; it never lowers anything), and the step the live preview plays at. Small, because the preview is on every studio page.
 */
type Kept = { /** seconds of work per second of video, full quality */ work: number; at: number; ua: string };
const KEY = (template: string) => `reelbari.work.${template}`, DAYS = 7;
export const workOn = (template: string): number | null => { try { const v = JSON.parse(localStorage.getItem(KEY(template)) ?? "null") as Kept | null; return v && v.work > 0 && v.work < 1000 && v.ua === navigator.userAgent && Date.now() - v.at < DAYS * 86_400_000 ? v.work : null; } catch { return null; } };
export const rememberWork = (template: string, work: number) => { try { localStorage.setItem(KEY(template), JSON.stringify({ work: Math.round(work * 100) / 100, at: Date.now(), ua: navigator.userAgent })); } catch { /* private mode */ } };
export const forget = (template: string) => { try { localStorage.removeItem(KEY(template)); } catch { /* private mode */ } };
/** 1080p cannot be made here: too little memory (the phone would close the page half-way), or no encoder for it. The page says so before the start. */
export async function only720(): Promise<boolean> {
  if (((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 2) return true; if (typeof VideoEncoder === "undefined") return false;
  const can = (width: number, height: number) => VideoEncoder.isConfigSupported({ codec: "avc1.640028", width, height, bitrate: 8_000_000 }).then((r) => !!r.supported, () => false);
  return !(await can(1080, 1920)) && (await can(720, 1280));
}

/** The step at which the preview last played without a stutter, and the highest that may be tried (watch.ts): not the figure above, playing is harder than making. */
type Watched = { rung: number; highest: number };
const SEEN = (template: string) => `reelbari.watched.${template}`;
export const watchedAt = (template: string): Watched | null => { try { const v = JSON.parse(localStorage.getItem(SEEN(template)) ?? "null") as (Watched & { at: number; ua: string }) | null; return v && Number.isInteger(v.rung) && v.ua === navigator.userAgent && Date.now() - v.at < DAYS * 86_400_000 ? v : null; } catch { return null; } };
export const rememberWatched = (template: string, w: Watched) => { try { localStorage.setItem(SEEN(template), JSON.stringify({ ...w, at: Date.now(), ua: navigator.userAgent })); } catch { /* private mode */ } };

/** How fast this device last sent a file to us, bytes a second. Until it is known: a slow mobile line. */
const LINE = "reelbari.uplink";
export const uplink = (): number => { try { const v = Number(localStorage.getItem(LINE)); return v > 10_000 ? v : 400_000; } catch { return 400_000; } };
export const rememberUplink = (bytesPerSec: number) => { try { localStorage.setItem(LINE, String(Math.round(bytesPerSec))); } catch { /* private mode */ } };
