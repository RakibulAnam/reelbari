import type { Level } from "./draw";

/**
 * Which step of the quality ladder this browser keeps up with, for each art style: found by the test (make.ts), used by the finished
 * video and by the preview, so both show the same pictures. Small, because the preview is on every studio page.
 */
const KEY = (template: string) => `reelbari.step.${template}`, DAYS = 7;
export function remembered(template: string): Level | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY(template)) ?? "null") as (Level & { at: number; ua: string }) | null;
    return v && Number.isInteger(v.rung) && v.rung >= 0 && (v.size === 1080 || v.size === 720) && v.ua === navigator.userAgent && Date.now() - v.at < DAYS * 86_400_000 ? { rung: v.rung, size: v.size } : null;
  } catch { return null; }
}
// "cannot" is never remembered: the phone may only have been busy or hot
export const remember = (template: string, l: Level) => { try { localStorage.setItem(KEY(template), JSON.stringify({ ...l, at: Date.now(), ua: navigator.userAgent })); } catch { /* private mode */ } };
export const forget = (template: string) => { try { localStorage.removeItem(KEY(template)); } catch { /* private mode */ } };
