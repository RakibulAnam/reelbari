/** How many reels this machine renders at once: RENDER_CONCURRENCY, 1 when it is unset or unreadable, 0 for "none here". */
export function renderConcurrency(raw: string | undefined = process.env.RENDER_CONCURRENCY): number {
  const n = Number(raw);
  return raw?.trim() && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 1;
}
/**
 * Whether a reel may be asked for on our side at all: this server renders, or RENDER_MACHINES=1 says that machines
 * running scripts/render-worker.ts do. Otherwise every reel is made on the customer's own device.
 */
export const serverRenders = () => renderConcurrency() > 0 || process.env.RENDER_MACHINES === "1";
export const NO_SERVER = "Reels are made on your own device. Open this reel on a phone or computer with a recent Chrome.";
