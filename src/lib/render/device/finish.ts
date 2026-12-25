/**
 * How a finished video says so to somebody who looked away: a short soft sound, only when they started the work with a tap on this page (a
 * browser lets no other sound out, and it follows the silent switch), and a notification, only when they turned it on themselves.
 */
let ctx: AudioContext | null = null;
/** called in the tap that starts the work, or goes on with it */
export function arm(): void {
  try {
    ctx ??= new AudioContext(); void ctx.resume().catch(() => undefined);
  } catch { ctx = null; }
}
/** two soft notes, under a second; nothing when it was not started by a tap */
export function ring(): boolean {
  const c = ctx; if (!c || c.state !== "running") return false;
  // (Safari: a sound of the page and not of a player, so the silent switch holds; afterwards the video plays as any other)
  const s = (navigator as { audioSession?: { type: string } }).audioSession; if (s) { s.type = "ambient"; setTimeout(() => { s.type = "auto"; }, 1200); }
  for (const [i, hz] of [659.3, 880].entries()) {
    const t = c.currentTime + 0.02 + i * 0.16, o = c.createOscillator(), g = c.createGain(); o.type = "sine"; o.frequency.value = hz;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.55); o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.6);
  }
  return true;
}

const KEY = "reelbari.tell", WORKER = "/notify.js";
export const canNotify = (): boolean => typeof Notification !== "undefined" && Notification.permission !== "denied";
/** they turned it on, and the browser still allows it */
export const notifies = (): boolean => { try { return canNotify() && Notification.permission === "granted" && localStorage.getItem(KEY) === "on"; } catch { return false; } };
/** Called by a tap on the button for it and nowhere else: only then does the browser ask. */
export async function setNotify(on: boolean): Promise<boolean> {
  try {
    if (!on) { localStorage.removeItem(KEY); return false; }
    if (!canNotify() || (await Notification.requestPermission()) !== "granted") return false;
    // (Chrome on Android shows a notification only through a worker; this one does nothing else)
    await navigator.serviceWorker?.register(WORKER).catch(() => undefined);
    localStorage.setItem(KEY, "on"); return true;
  } catch { return false; }
}
/** only for somebody who does not look at the page */
export async function notify(title: string, body: string): Promise<void> {
  if (!notifies() || document.visibilityState === "visible") return;
  const o = { body, icon: "/reelbari-icon.svg", tag: "reelbari-video" };
  try { const w = await navigator.serviceWorker?.getRegistration(WORKER); if (w?.active) { await w.showNotification(title, { ...o, data: location.href }); return; } } catch { /* the plain way */ }
  try { const n = new Notification(title, o); n.onclick = () => { window.focus(); n.close(); }; } catch { /* the title and the sound say it */ }
}
