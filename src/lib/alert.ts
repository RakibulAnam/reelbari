import "server-only";

/**
 * Something only the owner can fix (the AI balance is low or gone). It goes to the server log, and to OWNER_ALERT_URL
 * when that is set (any webhook that takes a POST with { text }: Slack, Discord-compatible bridges, ntfy). At most
 * one an hour per kind. The text never holds a user's words, ids or a key.
 */
const LAST: Map<string, number> = ((globalThis as { __ownerAlerts?: Map<string, number> }).__ownerAlerts ??= new Map());
export function alertOwner(kind: string, text: string): void {
  const now = Date.now();
  if (now - (LAST.get(kind) ?? 0) < 3_600_000) return;
  LAST.set(kind, now);
  console.error(`[owner alert] ${text}`);
  const url = process.env.OWNER_ALERT_URL?.trim();
  if (url) void fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }), signal: AbortSignal.timeout(10_000) }).catch((e: unknown) => console.warn("[owner alert] not delivered:", e instanceof Error ? e.message : e));
}

/**
 * Watches the OpenRouter balance: on a low prepaid balance too many calls at once are refused (402) even with money
 * left. GET /credits gives the account's balance, but some keys may not read it; then the key's own limit is watched.
 */
export async function checkBalance(cfg: { baseURL: string; apiKey?: string }, low = Number(process.env.LLM_LOW_BALANCE_USD) || 10): Promise<number | null> {
  if (!cfg.apiKey || !/openrouter\.ai/i.test(cfg.baseURL)) return null;
  const get = async (path: string) => {
    const r = await fetch(`${cfg.baseURL.replace(/\/$/, "")}/${path}`, { headers: { authorization: `Bearer ${cfg.apiKey}` }, signal: AbortSignal.timeout(10_000) }).catch(() => null);
    return r?.ok ? ((await r.json().catch(() => null)) as { data?: Record<string, unknown> } | null)?.data ?? null : null;
  };
  const c = await get("credits");
  const k = typeof c?.total_credits === "number" ? null : await get("key");
  const left = typeof c?.total_credits === "number" ? c.total_credits - Number(c.total_usage ?? 0) : typeof k?.limit_remaining === "number" ? k.limit_remaining : null;
  if (left === null) console.warn("[balance] this OpenRouter key may not read the balance: low-balance alerts come only once calls are refused");
  else if (left < low) alertOwner("low-balance", `The OpenRouter balance is $${left.toFixed(2)}, under $${low}. Top it up: on a low balance, scripts are refused when many people write at once.`);
  return left;
}

const timer = globalThis as { __balanceWatch?: ReturnType<typeof setInterval> };
export function startBalanceWatch(cfg: () => { baseURL: string; apiKey?: string }): void {
  if (timer.__balanceWatch) return;
  const run = () => void checkBalance(cfg()).catch(() => undefined);
  run();
  timer.__balanceWatch = setInterval(run, 15 * 60_000);
  timer.__balanceWatch.unref?.();
}
