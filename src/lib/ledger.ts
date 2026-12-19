/**
 * An in-memory, process-wide usage ledger that keeps only its last `cap` entries, so a long-running server does not
 * grow without bound. Marks are absolute counters: `since(mark)` stays right after old entries were dropped (entries
 * older than the cap are simply gone).
 */
export function ledger<T>(globalKey: string, cap = 5000) {
  const g = globalThis as unknown as Record<string, { list: T[]; dropped: number } | undefined>;
  const L = (g[globalKey] ??= { list: [], dropped: 0 });
  return {
    push(x: T) {
      L.list.push(x);
      if (L.list.length > cap) { const n = L.list.length - cap; L.list.splice(0, n); L.dropped += n; }
    },
    mark: () => L.dropped + L.list.length,
    since: (from = 0) => L.list.slice(Math.max(0, from - L.dropped)),
  };
}
