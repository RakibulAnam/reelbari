import "server-only";
import { ledger } from "./ledger";
import { createHash } from "node:crypto";

/**
 * Prompt caching for Google's models.
 *
 * The script side sends the same long instructions (the craft, the rules, the worked examples: about 5,600 tokens
 * for the analysis, as many again for the writer) with every script. Google stores such a prefix on request
 * ("explicit caching") and then charges a tenth of the input price for it. Measured in December 2026:
 * automatic caching did NOT kick in for these prompts, on either API, so the cache is made here.
 *
 * Prices then (gemini-3.8-flash): input $0.75 / 1M, cached input $0.075 / 1M, storage $0.50 / 1M tokens an hour.
 * For a 5,600-token prompt: $0.0042 a call uncached, $0.0004 cached, and about $0.0005 to keep it for ten
 * minutes. So a cache pays for itself with one more use inside its ten minutes, and costs next to nothing when
 * nobody comes back. It is made the first time a prompt is used, kept ten minutes, and kept alive while it is
 * in use.
 *
 * A prompt differs by art style, language, length and kind of video, so there are a few dozen caches at most.
 * Everything here is best effort: if the cache cannot be made or has gone, the call is sent whole, as before.
 * PROMPT_CACHE=off switches it off.
 */
const API = "https://generativelanguage.googleapis.com/v1beta";
const TTL_S = 600, RENEW_BELOW_S = 180;
/** Google will not cache less than 4,096 tokens for this model; our prompts run about 3.6 characters a token */
const MIN_CHARS = 15_500;

type Entry = { name: string | null; expires: number; tokens: number; making?: Promise<string | null>; failedAt?: number };
const CACHES: Map<string, Entry> = ((globalThis as { __promptCaches?: Map<string, Entry> }).__promptCaches ??= new Map());

/** what was stored and for how long, for the bill (storage is charged by the token-hour) */
export type CacheUse = { model: string; tokens: number; seconds: number; at: number };
const STORED = ledger<CacheUse>("__promptCacheLedger");
export const cacheMark = () => STORED.mark();
export const cacheSince = (from = 0) => STORED.since(from);

const keyOf = () => process.env.GEMINI_API_KEY ?? "";
const on = () => (process.env.PROMPT_CACHE ?? "on").trim().toLowerCase() !== "off" && !!keyOf() && !process.env.GEMINI_BASE_URL;

async function make(model: string, system: string): Promise<{ name: string; tokens: number } | null> {
  const r = await fetch(`${API}/cachedContents`, {
    method: "POST", headers: { "x-goog-api-key": keyOf(), "content-type": "application/json" },
    body: JSON.stringify({ model: `models/${model}`, systemInstruction: { parts: [{ text: system }] }, ttl: `${TTL_S}s` }),
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) { console.warn(`[prompt cache] could not be made (${r.status}): ${(await r.text()).slice(0, 160)}`); return null; }
  const j = (await r.json()) as { name?: string; usageMetadata?: { totalTokenCount?: number } };
  return j.name ? { name: j.name, tokens: j.usageMetadata?.totalTokenCount ?? Math.round(system.length / 3.6) } : null;
}
async function renew(e: Entry, model: string) {
  const r = await fetch(`${API}/${e.name}`, { method: "PATCH", headers: { "x-goog-api-key": keyOf(), "content-type": "application/json" }, body: JSON.stringify({ ttl: `${TTL_S}s` }), signal: AbortSignal.timeout(6000) }).catch(() => null);
  if (r?.ok) { const left = Math.max(0, (e.expires - Date.now()) / 1000); e.expires = Date.now() + TTL_S * 1000; STORED.push({ model, tokens: e.tokens, seconds: TTL_S - left, at: Date.now() }); }
}

/**
 * The name of a live cache holding exactly this system prompt for this model, or null (too short, switched off,
 * not possible right now). The first caller makes it; callers arriving meanwhile wait for the same one.
 */
export async function cachedSystem(model: string, system: string): Promise<string | null> {
  if (!on() || system.length < MIN_CHARS) return null;
  const key = createHash("sha1").update(`${model}\n${system}`).digest("hex");
  const now = Date.now();
  let e = CACHES.get(key);
  if (e?.name && e.expires - now > 20_000) {
    // in use and running out: keep it alive (not awaited: this call goes ahead with the cache as it is)
    if (e.expires - now < RENEW_BELOW_S * 1000) void renew(e, model);
    return e.name;
  }
  if (e?.making) return e.making;
  // a prompt that could not be cached is not tried again for five minutes
  if (e?.failedAt && now - e.failedAt < 300_000) return null;
  e = { name: null, expires: 0, tokens: 0 };
  prune(now);
  CACHES.set(key, e);
  const entry = e;
  entry.making = make(model, system).then((m) => {
    entry.making = undefined;
    if (!m) { entry.failedAt = Date.now(); return null; }
    entry.name = m.name; entry.tokens = m.tokens; entry.expires = Date.now() + TTL_S * 1000;
    STORED.push({ model, tokens: m.tokens, seconds: TTL_S, at: Date.now() });
    return m.name;
  }).catch((err) => { entry.making = undefined; entry.failedAt = Date.now(); console.warn("[prompt cache]", err instanceof Error ? err.message : err); return null; });
  return entry.making;
}

/** the most entries kept: a long-running server never grows the map without bound */
const MAX_ENTRIES = 200;
/** expired caches, and failures older than their five-minute pause, are dropped; past the cap the oldest go */
function prune(now: number) {
  for (const [k, e] of CACHES) if (!e.making && ((e.name && e.expires <= now) || (!e.name && (!e.failedAt || now - e.failedAt >= 300_000)))) CACHES.delete(k);
  while (CACHES.size >= MAX_ENTRIES) { const first = CACHES.keys().next().value; if (first === undefined) break; CACHES.delete(first); }
}

/** a cache the provider no longer has (or would not accept) is forgotten, so the next call makes a new one */
export function forgetCache(name: string) {
  for (const [k, e] of CACHES) if (e.name === name) CACHES.delete(k);
}
