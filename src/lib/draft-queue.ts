import "server-only";

/**
 * How many scripts are written at once. Everybody else waits in line, first come first served, and can see how many
 * people are ahead. Without it 200 people pressing the button together would all share the AI slots, all be slow, and
 * run out of time together; with it a script's own clock starts when its turn comes. Per server process.
 */
type Job = { ticket: string; go: () => void };
type State = { running: number; waiting: Job[]; active: Set<string> };
const Q: State = ((globalThis as { __draftQueue?: State }).__draftQueue ??= { running: 0, waiting: [], active: new Set() });
const atOnce = () => Math.max(1, Number(process.env.LLM_DRAFTS_AT_ONCE) || 40);
const longest = () => Math.max(1, Number(process.env.LLM_DRAFTS_WAITING) || 400);

export const queueFull = () => Q.waiting.length >= longest();

export async function inLine<T>(ticket: string, fn: () => Promise<T>): Promise<T> {
  if (Q.running >= atOnce() || Q.waiting.length) await new Promise<void>((go) => Q.waiting.push({ ticket, go }));
  else Q.running++;
  Q.active.add(ticket);
  try { return await fn(); } finally {
    Q.active.delete(ticket);
    // the place goes straight to the next in line, so nobody new can slip in between
    const next = Q.waiting.shift();
    if (next) next.go(); else Q.running--;
  }
}

/** People ahead of this ticket: 0 when it is being written, null when this server does not know it. */
export function ahead(ticket: string): number | null {
  const i = Q.waiting.findIndex((j) => j.ticket === ticket);
  return i >= 0 ? i + 1 : Q.active.has(ticket) ? 0 : null;
}
