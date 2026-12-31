import { ledger } from "./ledger";
/**
 * What a reel costs, measured: every model call and every voice call is counted where it is made, and priced here.
 * Prices are USD per million tokens [input, output] as listed by the providers in December 2026; hidden reasoning is
 * billed as output and is included in the output count. Change a price here when a provider changes it.
 *
 * Google doubles its Gemini 3.8 prices on 1 January 2027 (text, cache storage and voices; ai.google.dev pricing, read
 * 2026-12-22). JAN_2027 holds the new ones and `pricesAt` picks by date, so nothing has to be changed on the day.
 */
export const JAN_2027 = Date.parse("2027-01-01T00:00:00-08:00"); // midnight in California, where Google's billing day starts
export const PRICE: Record<string, [number, number]> = {
  "anthropic/claude-haiku-5.5": [0.1, 0.5],
  "anthropic/claude-sonnet-5.5": [2, 10],
  "anthropic/claude-sonnet-5.6": [2, 10],
  "z-ai/glm-5.3-flash": [0.15, 0.5],
  "direct:gemini-3.8-flash": [0.75, 3.75],
  "direct:gemini-3.5-flash-lite": [0.3, 2.5],
  "google/gemini-3.8-flash": [0.825, 4.125],
};
const PRICE_2027: Record<string, [number, number]> = {
  ...PRICE,
  "direct:gemini-3.8-flash": [1.5, 7.5],
  // OpenRouter passes Google's price on with its 10%: assumed to double with it, not listed yet
  "google/gemini-3.8-flash": [1.65, 8.25],
};
/** Gemini's speech: priced by the second of audio it returns, and a flat sum (an estimate) for designing a voice */
const VOICE_2026 = { flash: 0.000225, lite: 0.00015 }, VOICE_2027 = { flash: 0.00045, lite: 0.0003 };
export const VOICE_DESIGN = 0.002;

/** The price list in force at a moment. `cacheStorage`: keeping a prompt in the provider's cache, USD per million tokens per hour. */
export function pricesAt(at = Date.now()) {
  const jan = at >= JAN_2027;
  return { text: jan ? PRICE_2027 : PRICE, voicePerSecond: jan ? VOICE_2027 : VOICE_2026, voiceDesign: jan ? VOICE_DESIGN * 2 : VOICE_DESIGN, cacheStorage: jan ? 1 : 0.5 };
}

export type VoiceUse = { kind: "design" | "speak"; model: string; chars: number; seconds: number; ms: number; ok: boolean };
const VOICE = ledger<VoiceUse>("__voiceLedger");
export const voiceUsed = (u: VoiceUse) => { VOICE.push(u); };
export const voiceMark = () => VOICE.mark();
export const voiceSince = (from = 0) => VOICE.since(from);

/** `cached`: input tokens the provider read from its cache; they cost a tenth of the input price */
export type LlmUse = { role: string; model: string; inTok: number; outTok: number; ms: number; cached?: number };
export const CACHED_SHARE = 0.1;
export const llmCost = (u: LlmUse, at?: number) => { const P = pricesAt(at).text, p = P[u.model] ?? P[`direct:${u.model}`]; const c = Math.min(u.cached ?? 0, u.inTok); return p ? ((u.inTok - c) * p[0] + c * p[0] * CACHED_SHARE + u.outTok * p[1]) / 1e6 : NaN; };
export type CacheStore = { model: string; tokens: number; seconds: number };
export const storageCost = (c: CacheStore, at?: number) => (c.tokens * (c.seconds / 3600) * pricesAt(at).cacheStorage) / 1e6;
export const voiceCost = (u: VoiceUse, at?: number) => { const p = pricesAt(at); return !u.ok ? 0 : u.kind === "design" ? p.voiceDesign : u.seconds * (/lite/.test(u.model) ? p.voicePerSecond.lite : p.voicePerSecond.flash); };

/** A bill: one line per role and model, and the totals by provider. */
export function bill(llm: LlmUse[], voice: VoiceUse[], stored: CacheStore[] = [], at?: number) {
  const rows = new Map<string, { role: string; model: string; calls: number; inTok: number; outTok: number; seconds: number; usd: number }>();
  for (const u of llm) { const k = `${u.role}|${u.model}`, r = rows.get(k) ?? { role: u.role, model: u.model, calls: 0, inTok: 0, outTok: 0, seconds: 0, usd: 0 }; r.calls++; r.inTok += u.inTok; r.outTok += u.outTok; r.seconds += u.ms / 1000; r.usd += llmCost(u, at) || 0; rows.set(k, r); }
  for (const u of voice) { const k = `voice:${u.kind}|${u.model}`, r = rows.get(k) ?? { role: `voice:${u.kind}`, model: u.model, calls: 0, inTok: 0, outTok: 0, seconds: 0, usd: 0 }; r.calls++; r.inTok += u.chars; r.seconds += u.ms / 1000; r.usd += voiceCost(u, at); rows.set(k, r); }
  for (const c of stored) { const k = `cache storage|direct:${c.model}`, r = rows.get(k) ?? { role: "cache storage", model: `direct:${c.model}`, calls: 0, inTok: 0, outTok: 0, seconds: 0, usd: 0 }; r.calls++; r.inTok += c.tokens; r.seconds += c.seconds; r.usd += storageCost(c, at); rows.set(k, r); }
  const cachedIn = llm.reduce((n, u) => n + Math.min(u.cached ?? 0, u.inTok), 0);
  const list = [...rows.values()].sort((a, b) => b.usd - a.usd);
  const google = list.filter((r) => r.model.startsWith("direct:") || r.role.startsWith("voice")).reduce((s, r) => s + r.usd, 0);
  const total = list.reduce((s, r) => s + r.usd, 0);
  return { cachedTokens: cachedIn, rows: list, google, router: total - google, total, unpriced: [...new Set(llm.filter((u) => Number.isNaN(llmCost(u))).map((u) => u.model))] };
}

/**
 * The story record (src/lib/story/write.ts) may cost this much per reel, at Haiku's price, whatever goes wrong. A call is let through only
 * when even its longest answer still fits; what an answer did not use comes back. Past it the rules write, for nothing.
 */
export const STORY_CEILING = 0.01;
export function storyPurse(ceiling = STORY_CEILING, model = "anthropic/claude-haiku-5.5") {
  let left = ceiling; const [i, o] = (PRICE[model] ?? [0.1, 0.5]).map((x) => x / 1e6);
  return { /** pays for the worst case, or says no */ may: (inTok: number, maxOut: number) => { const worst = inTok * i + maxOut * o; if (worst > left) return false; left -= worst; return true; }, back: (outTok: number) => { left += Math.max(0, outTok) * o; }, spent: () => ceiling - left };
}
