import { voiceUsed } from "../cost";
import "server-only";
import { env } from "../env";

/**
 * Gemini voice acting: designed voices (one per character or narrator, designed once from a short description and
 * reused) and per-line acting notes. API shape as used by the cas-studio pipeline:
 *   POST /v1beta/voices        { store, voice: { model, type: "prompted", display_name, gender, language_code, prompted: { input } } } → { id }
 *   POST /v1beta/interactions  { model, input: [{ type: "user_input", content: [{ type: "text", text, annotations: [{ type: "speech_metadata", style }] }] }],
 *                                response_format: { type: "audio" }, generation_config: { speech_config: [{ voice }] } } → base64 WAV
 * Only script text and voice descriptions are sent.
 */
const API = "https://generativelanguage.googleapis.com/v1beta";

class GeminiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function call<T>(path: string, body: unknown): Promise<T> {
  const key = env.gemini().apiKey;
  if (!key) throw new GeminiError(0, "GEMINI_API_KEY is not set");
  for (let i = 0; ; i++) {
    const r = await fetch(`${API}/${path}`, { method: "POST", headers: { "x-goog-api-key": key, "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = (await r.json().catch(() => ({}))) as T & { error?: { message?: string } };
    if (r.ok) return j;
    if (r.status >= 500 && i < 3) { await new Promise((res) => setTimeout(res, 1500 * 2 ** i)); continue; }
    throw new GeminiError(r.status, `Gemini ${path} ${r.status}: ${j.error?.message ?? "request failed"}`.slice(0, 300));
  }
}

export async function designVoice(design: string, gender: "male" | "female", language: "bn" | "en", model = env.gemini().model): Promise<string> {
  const j = await call<{ id?: string }>("voices", {
    store: true,
    voice: { model, type: "prompted", display_name: `reelbari-${gender}-${language}`, gender, language_code: language === "bn" ? "bn-BD" : "en-US", prompted: { input: design } },
  });
  voiceUsed({ kind: "design", model, chars: design.length, seconds: 0, ms: 0, ok: !!j.id });
  if (!j.id) throw new GeminiError(0, "Gemini returned no voice id");
  return j.id;
}

type Interaction = { usage?: unknown; steps?: { type: string; content?: { type: string; data?: string }[] }[] };

/** One line, acted. Falls back to the lite model (separate quota, same voices) when the main one is rate-limited. */
export async function geminiSpeak(text: string, voice: string, style: string): Promise<Buffer> {
  const { model, liteModel } = env.gemini();
  const body = (m: string) => ({
    model: m,
    input: [{ type: "user_input", content: [{ type: "text", text, annotations: [{ type: "speech_metadata", style }] }] }],
    response_format: { type: "audio" },
    generation_config: { speech_config: [{ voice }] },
  });
  let j: Interaction;
  const t0 = Date.now();
  try {
    j = await call<Interaction>("interactions", body(model));
  } catch (err) {
    if (err instanceof GeminiError && err.status === 429 && liteModel) j = await call<Interaction>("interactions", body(liteModel));
    else throw err;
  }
  const audio = (j.steps ?? []).filter((s) => s.type === "model_output").flatMap((s) => s.content ?? []).filter((c) => c.type === "audio").at(-1);
  if (!audio?.data) { voiceUsed({ kind: "speak", model, chars: text.length, seconds: 0, ms: Date.now() - t0, ok: false }); throw new GeminiError(0, "Gemini returned no audio"); }
  const buf = Buffer.from(audio.data, "base64");
  if (j.usage && !(globalThis as { __voiceUsageSeen?: boolean }).__voiceUsageSeen) { (globalThis as { __voiceUsageSeen?: boolean }).__voiceUsageSeen = true; console.info("[voice] the provider's own usage for one line:", JSON.stringify(j.usage).slice(0, 400)); }
  // 24 kHz, 16-bit mono: 48,000 bytes a second (a WAV header is 44 bytes and does not matter here)
  voiceUsed({ kind: "speak", model, chars: text.length, seconds: buf.length / 48000, ms: Date.now() - t0, ok: true });
  return buf;
}
