/** How many reels this machine renders at once: RENDER_CONCURRENCY, 1 when it is unset or unreadable, 0 for "none here". */
export function renderConcurrency(raw: string | undefined = process.env.RENDER_CONCURRENCY): number {
  const n = Number(raw);
  return raw?.trim() && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 1;
}
