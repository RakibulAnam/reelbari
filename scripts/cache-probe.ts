import OpenAI from "openai";
import { analysisPrompt } from "../src/lib/director/analysis";

// Explicit cache: store the static system prompt once (5 minutes), then ask twice through the same OpenAI-style
// client the app uses, referring to the cache. Prints the provider's usage. The key is never printed.
(async () => {
  const key = process.env.GEMINI_API_KEY!;
  const system = analysisPrompt("flatCartoon", "bn");
  const made = await fetch("https://generativelanguage.googleapis.com/v1beta/cachedContents", {
    method: "POST", headers: { "x-goog-api-key": key, "content-type": "application/json" },
    body: JSON.stringify({ model: "models/gemini-3.8-flash", systemInstruction: { parts: [{ text: system }] }, ttl: "300s" }),
  });
  const c = (await made.json()) as { name?: string; usageMetadata?: unknown; expireTime?: string; error?: { message?: string } };
  console.log("create:", made.status, c.name ? "ok" : c.error?.message?.slice(0, 200), JSON.stringify(c.usageMetadata ?? {}), c.expireTime ?? "");
  if (!c.name) return;
  for (const base of ["https://generativelanguage.googleapis.com/v1beta/openai/", "https://generativelanguage.googleapis.com/v1beta/"]) {
    const ai = new OpenAI({ apiKey: key, baseURL: base });
    try {
      const r = await ai.chat.completions.create({ model: "gemini-3.8-flash", messages: [{ role: "user", content: 'Idea: বাজারে দরদাম. Which comic engine fits? Reply with JSON {"engine":"..."} only.' }], temperature: 0, max_tokens: 60, reasoning_effort: "low", extra_body: { google: { cached_content: c.name } } } as never);
      console.log(base.slice(-16), "ok", JSON.stringify(r.usage), String(r.choices[0].message.content).slice(0, 80));
    } catch (e) { console.log(base.slice(-16), "FAIL", String((e as Error).message).slice(0, 200)); }
  }
  // the provider's own API, for the reference numbers
  const n = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent", {
    method: "POST", headers: { "x-goog-api-key": key, "content-type": "application/json" },
    body: JSON.stringify({ cachedContent: c.name, contents: [{ role: "user", parts: [{ text: 'Idea: ঈদের সালামি. Reply with {"ok":true}.' }] }], generationConfig: { maxOutputTokens: 40, temperature: 0, thinkingConfig: { thinkingLevel: "low" } } }),
  });
  const nj = (await n.json()) as { usageMetadata?: unknown; error?: { message?: string } };
  console.log("native:", n.status, nj.error?.message?.slice(0, 160) ?? "", JSON.stringify(nj.usageMetadata ?? {}).slice(0, 300));
  const del = await fetch(`https://generativelanguage.googleapis.com/v1beta/${c.name}`, { method: "DELETE", headers: { "x-goog-api-key": key } });
  console.log("delete:", del.status);
})();
