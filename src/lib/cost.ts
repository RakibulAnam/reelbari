import { ledger } from "./ledger";
/**
 * What a reel costs, measured: every model call and every voice call is counted where it is made, and priced here.
 * Prices are USD per million tokens [input, output] as listed by the providers in December 2026; hidden reasoning is
 * billed as output and is included in the output count. Change a price here when a provider changes it.
 */
export const PRICE: Record<string, [number, number]> = {
  "anthropic/claude-haiku-5.5": [0.1, 0.5],
  "anthropic/claude-sonnet-5.5": [2, 10],
  "z-ai/glm-5.3-flash": [0.15, 0.5],
  "direct:gemini-3.8-flash": [0.75, 3.75],
  "direct:gemini-3.5-flash-lite": [0.3, 2.5],
  "google/gemini-3.8-flash": [0.825, 4.125],
};
/** Gemini's speech: priced by the second of audio it returns (about $0.00225 for 10 s), and a flat sum for designing a voice */
export const VOICE_PER_SECOND = 0.000225, VOICE_DESIGN = 0.002;

export type VoiceUse = { kind: "design" | "speak"; model: string; chars: number; seconds: number; ms: number; ok: boolean };
const VOICE = ledger<VoiceUse>("__voiceLedger");
export const voiceUsed = (u: VoiceUse) => { VOICE.push(u); };
export const voiceMark = () => VOICE.mark();
export const voiceSince = (from = 0) => VOICE.since(from);

/** `cached`: input tokens the provider read from its cache; they cost a tenth of the input price */
export type LlmUse = { role: string; model: string; inTok: number; outTok: number; ms: number; cached?: number };
export const CACHED_SHARE = 0.1;
/** keeping a prompt in the provider's cache: USD per million tokens per hour */
export const CACHE_STORAGE_PER_M_HOUR = 0.5;
export const llmCost = (u: LlmUse) => { const p = PRICE[u.model] ?? PRICE[`direct:${u.model}`]; const c = Math.min(u.cached ?? 0, u.inTok); return p ? ((u.inTok - c) * p[0] + c * p[0] * CACHED_SHARE + u.outTok * p[1]) / 1e6 : NaN; };
export type CacheStore = { model: string; tokens: number; seconds: number };
export const storageCost = (c: CacheStore) => (c.tokens * (c.seconds / 3600) * CACHE_STORAGE_PER_M_HOUR) / 1e6;
export const voiceCost = (u: VoiceUse) => (!u.ok ? 0 : u.kind === "design" ? VOICE_DESIGN : u.seconds * VOICE_PER_SECOND);

/** A bill: one line per role and model, and the totals by provider. */
export function bill(llm: LlmUse[], voice: VoiceUse[], stored: CacheStore[] = []) {
  const rows = new Map<string, { role: string; model: string; calls: number; inTok: number; outTok: number; seconds: number; usd: number }>();
  for (const u of llm) { const k = `${u.role}|${u.model}`, r = rows.get(k) ?? { role: u.role, model: u.model, calls: 0, inTok: 0, outTok: 0, seconds: 0, usd: 0 }; r.calls++; r.inTok += u.inTok; r.outTok += u.outTok; r.seconds += u.ms / 1000; r.usd += llmCost(u) || 0; rows.set(k, r); }
  for (const u of voice) { const k = `voice:${u.kind}|${u.model}`, r = rows.get(k) ?? { role: `voice:${u.kind}`, model: u.model, calls: 0, inTok: 0, outTok: 0, seconds: 0, usd: 0 }; r.calls++; r.inTok += u.chars; r.seconds += u.ms / 1000; r.usd += voiceCost(u); rows.set(k, r); }
  for (const c of stored) { const k = `cache storage|direct:${c.model}`, r = rows.get(k) ?? { role: "cache storage", model: `direct:${c.model}`, calls: 0, inTok: 0, outTok: 0, seconds: 0, usd: 0 }; r.calls++; r.inTok += c.tokens; r.seconds += c.seconds; r.usd += storageCost(c); rows.set(k, r); }
  const cachedIn = llm.reduce((n, u) => n + Math.min(u.cached ?? 0, u.inTok), 0);
  const list = [...rows.values()].sort((a, b) => b.usd - a.usd);
  const google = list.filter((r) => r.model.startsWith("direct:") || r.role.startsWith("voice")).reduce((s, r) => s + r.usd, 0);
  const total = list.reduce((s, r) => s + r.usd, 0);
  return { cachedTokens: cachedIn, rows: list, google, router: total - google, total, unpriced: [...new Set(llm.filter((u) => Number.isNaN(llmCost(u))).map((u) => u.model))] };
}
