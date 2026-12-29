import { voiceUsed } from "../cost";
import "server-only";
import { env } from "../env";
import { voiceSignal } from "./abort";
import { voiceName } from "./own";

/**
 * Gemini voice acting: designed voices (one per character or narrator of a reel, deleted when its lines are recorded:
 * own.ts, release.ts) and per-line acting notes. API shape as used by the cas-studio pipeline:
 *   POST /v1beta/voices        { store, voice: { model, type: "prompted", display_name, gender, language_code, prompted: { input } } } → { id }
 *   POST /v1beta/interactions  { model, input: [{ type: "user_input", content: [{ type: "text", text, annotations: [{ type: "speech_metadata", style }] }] }],
 *                                response_format: { type: "audio" }, generation_config: { speech_config: [{ voice }] } } → base64 WAV
 * Only script text and voice descriptions are sent.
 */
const API = "https://generativelanguage.googleapis.com/v1beta";

class GeminiError extends Error {
  /** `day`: a 429 that is the project's limit for the DAY (asking again before it starts over is useless) */
  constructor(public status: number, message: string, public day = false) { super(message); }
}

/**
 * Both speech models have used up today's requests. The reel's voices wait for the new day instead of dropping to another
 * voice (the owner's rule): what is recorded is kept, and the job goes on at `until` (src/lib/making.ts).
 */
export class VoiceDayLimit extends Error {
  constructor(public until: number) { super("today's voice limit is used up"); }
}
/** Google keeps no more voices for this project (200): asking again is useless until some are deleted. */
export class VoicesFull extends Error {}
export const isFull = (status: number, message: string) => status === 429 && /unused voices|DeleteVoice|stored voice/i.test(message);
/** Google counts a day from midnight in California; a few minutes are added so the first request is not too early. */
export function nextQuotaDay(now = Date.now()): number {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hourCycle: "h23", hour: "numeric", minute: "numeric", second: "numeric" }).formatToParts(new Date(now)).map((x) => [x.type, Number(x.value)]));
  return now + (24 * 3600 - (p.hour * 3600 + p.minute * 60 + p.second)) * 1000 + 5 * 60_000;
}
/** models known to be out of requests until a time: not asked again before it, by any reel on this server */
const OUT: Map<string, number> = ((globalThis as { __voiceDayOut?: Map<string, number> }).__voiceDayOut ??= new Map());
const outUntil = (key: string) => { const t = OUT.get(key) ?? 0; return t > Date.now() ? t : 0; };
/** whether a 429's body names a limit per day (QuotaFailure: "GenerateRequestsPerDayPerProjectPerModel", "…per_model_per_day") */
export const isDayLimit = (body: unknown) => /per[\s_-]?day|requests[\s_-]?per[\s_-]?day|daily/i.test(JSON.stringify(body ?? ""));

/** Each request is cut off after this long (speech 20 s, voice design 15 s), and the whole call, retries included,
 *  after `budget`: a stalled request then throws, so the caller's Edge fallback gets its turn. */
/** `opts.end`: the deadline shared with other calls of the same step (a 429's lite retry gets what is left, not a new
 *  budget); `opts.signal`: the caller's cancel (with the voice try's own, voiceSignal), which stops the request at once. */
async function call<T>(path: string, body: unknown, opts: { timeoutMs?: number; end?: number; signal?: AbortSignal } = {}): Promise<T> {
  const key = env.gemini().apiKey;
  if (!key) throw new GeminiError(0, "GEMINI_API_KEY is not set");
  const timeoutMs = opts.timeoutMs ?? (path === "voices" ? 15_000 : 20_000);
  const end = opts.end ?? Date.now() + 30_000;
  const cancel = [opts.signal, voiceSignal()].filter((x): x is AbortSignal => !!x);
  for (let i = 0; ; i++) {
    const left = end - Date.now();
    if (left < 2000) throw new GeminiError(0, `Gemini ${path}: no answer in time`);
    if (cancel.some((c) => c.aborted)) throw new GeminiError(0, `Gemini ${path}: cancelled`);
    const r = await fetch(`${API}/${path}`, { method: "POST", headers: { "x-goog-api-key": key, "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.any([...cancel, AbortSignal.timeout(Math.min(timeoutMs, left))]) })
      .catch((e: unknown) => { throw new GeminiError(0, `Gemini ${path}: ${e instanceof Error && e.name === "TimeoutError" ? "timed out" : e instanceof Error && e.name === "AbortError" ? "cancelled" : e instanceof Error ? e.message : "request failed"}`); });
    const j = (await r.json().catch(() => ({}))) as T & { error?: { message?: string } };
    if (r.ok) return j;
    if (r.status >= 500 && i < 3 && end - Date.now() > 1500 * 2 ** i + 2000 && !cancel.some((c) => c.aborted)) { await new Promise((res) => setTimeout(res, 1500 * 2 ** i)); continue; }
    throw new GeminiError(r.status, `Gemini ${path} ${r.status}: ${j.error?.message ?? "request failed"}`.slice(0, 300), r.status === 429 && isDayLimit(j));
  }
}

export async function designVoice(design: string, gender: "male" | "female", language: "bn" | "en", model = env.gemini().model, /** how long it may take: seen from 5 to 40 s */ ms = 15_000): Promise<string> {
  const wait = outUntil("design");
  if (wait) throw new VoiceDayLimit(wait);
  const j = await call<{ id?: string }>("voices", {
    store: true,
    voice: { model, type: "prompted", display_name: voiceName(gender, language), gender, language_code: language === "bn" ? "bn-BD" : "en-US", prompted: { input: design } },
  }, { timeoutMs: ms, end: Date.now() + Math.max(30_000, ms + 5000) }).catch((e: unknown) => {
    if (e instanceof GeminiError && isFull(e.status, e.message)) throw new VoicesFull(e.message);
    if (!(e instanceof GeminiError && e.day)) throw e;
    OUT.set("design", nextQuotaDay());
    throw new VoiceDayLimit(nextQuotaDay());
  });
  voiceUsed({ kind: "design", model, chars: design.length, seconds: 0, ms: 0, ok: !!j.id });
  if (!j.id) throw new GeminiError(0, "Gemini returned no voice id");
  return j.id;
}

export type StoredVoice = { id: string; display_name?: string; expire_time?: string; type?: string };

async function manage(method: "GET" | "DELETE", path: string): Promise<Response> {
  const key = env.gemini().apiKey;
  if (!key) throw new GeminiError(0, "GEMINI_API_KEY is not set");
  return fetch(`${API}/${path}`, { method, headers: { "x-goog-api-key": key }, signal: AbortSignal.timeout(8000) });
}
/** Deletes a stored voice. One that is already gone is fine. */
export async function deleteVoice(id: string): Promise<void> {
  if (!/^voice_[\w-]+$/.test(id)) throw new GeminiError(0, "not a stored voice");
  const r = await manage("DELETE", `voices/${id}`);
  if (!r.ok && r.status !== 404) throw new GeminiError(r.status, `Gemini delete voice ${r.status}`);
}
/** The voices this project keeps at Google (their own ready-made ones are left out). */
export async function listVoices(): Promise<StoredVoice[]> {
  const out: StoredVoice[] = [];
  for (let page = "", i = 0; i < 5; i++) {
    const r = await manage("GET", `voices?page_size=1000${page ? `&page_token=${encodeURIComponent(page)}` : ""}`);
    if (!r.ok) throw new GeminiError(r.status, `Gemini list voices ${r.status}`);
    const j = (await r.json()) as { voices?: StoredVoice[]; next_page_token?: string };
    out.push(...(j.voices ?? []).filter((v) => v.id?.startsWith("voice_")));
    if (!(page = j.next_page_token ?? "")) break;
  }
  return out;
}

type Interaction = { usage?: unknown; steps?: { type: string; content?: { type: string; data?: string }[] }[] };

/** One line, acted. */
export async function geminiSpeak(text: string, voice: string, style: string, opts: { signal?: AbortSignal } = {}): Promise<Buffer> {
  return (await geminiSpeakParts([{ text, style }], voice, opts)).at(-1)!;
}

/**
 * Lines of ONE voice in one request, each with its own acting note. Returns the audio the model sent: usually one
 * recording of everything (voice/together.ts cuts it). Falls back to the lite model (separate quota, same voices) when
 * the main one is rate-limited.
 */
export async function geminiSpeakParts(lines: readonly { text: string; style: string }[], voice: string, opts: { signal?: AbortSignal; budgetMs?: number } = {}): Promise<Buffer[]> {
  const text = lines.map((l) => l.text).join(" ");
  const { model, liteModel } = env.gemini();
  const body = (m: string) => ({
    model: m,
    input: [{ type: "user_input", content: lines.map((l) => ({ type: "text", text: l.text, annotations: [{ type: "speech_metadata", style: l.style }] })) }],
    response_format: { type: "audio" },
    generation_config: { speech_config: [{ voice }] },
  });
  let j: Interaction;
  const t0 = Date.now();
  // one budget for the line: the lite model's retry after a 429 gets only what is left of it
  const end = t0 + (opts.budgetMs ?? 30_000);
  // a model whose day is over is skipped, not asked: the requests that are left go to speech
  const ask = async (m: string) => {
    const wait = outUntil(m);
    if (wait) throw new GeminiError(429, `${m}: today's requests are used up`, true);
    try { return await call<Interaction>("interactions", body(m), { end, signal: opts.signal, ...(opts.budgetMs ? { timeoutMs: opts.budgetMs } : {}) }); }
    catch (e) { if (e instanceof GeminiError && e.day) OUT.set(m, nextQuotaDay()); throw e; }
  };
  let used = model;
  try {
    j = await ask(model);
  } catch (err) {
    if (!(err instanceof GeminiError && err.status === 429)) throw err;
    if (!liteModel || liteModel === model) throw err.day ? new VoiceDayLimit(outUntil(model)) : err;
    used = liteModel;
    j = await ask(liteModel).catch((e: unknown) => {
      // both days are over: wait for whichever starts first (they start together). Only one of them: try again shortly
      throw err.day && e instanceof GeminiError && e.day ? new VoiceDayLimit(Math.min(outUntil(model), outUntil(liteModel))) : e;
    });
  }
  const audio = (j.steps ?? []).filter((s) => s.type === "model_output").flatMap((s) => s.content ?? []).filter((c) => c.type === "audio" && c.data).map((c) => Buffer.from(c.data!, "base64"));
  if (!audio.length) { voiceUsed({ kind: "speak", model: used, chars: text.length, seconds: 0, ms: Date.now() - t0, ok: false }); throw new GeminiError(0, "Gemini returned no audio"); }
  if (j.usage && !(globalThis as { __voiceUsageSeen?: boolean }).__voiceUsageSeen) { (globalThis as { __voiceUsageSeen?: boolean }).__voiceUsageSeen = true; console.info("[voice] the provider's own usage for one line:", JSON.stringify(j.usage).slice(0, 400)); }
  // 24 kHz, 16-bit mono: 48,000 bytes a second (a WAV header is 44 bytes and does not matter here)
  voiceUsed({ kind: "speak", model: used, chars: text.length, seconds: audio.reduce((n, b) => n + b.length, 0) / 48000, ms: Date.now() - t0, ok: true });
  return audio;
}
