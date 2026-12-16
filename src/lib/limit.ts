/** Maps over a list a few at a time, keeping the order of the results. */
export async function mapLimit<T, R>(items: readonly T[], limit: number, fn: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i], i); }
  }));
  return out;
}

/** A named gate: at most `limit` of something run at once across the whole server; the rest wait their turn. */
const gates = new Map<string, { running: number; queue: (() => void)[] }>();
export async function gate<T>(name: string, limit: number, fn: () => Promise<T>): Promise<T> {
  let g = gates.get(name);
  if (!g) { g = { running: 0, queue: [] }; gates.set(name, g); }
  if (g.running >= limit) await new Promise<void>((r) => g!.queue.push(r));
  g.running++;
  try { return await fn(); } finally { g.running--; g.queue.shift()?.(); }
}
export const gateDepth = (name: string) => { const g = gates.get(name); return g ? { running: g.running, waiting: g.queue.length } : { running: 0, waiting: 0 }; };
