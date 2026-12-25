import type OpenAI from "openai";

/**
 * A chat answer read while it is written (server-sent events), put together again as the answer the rest of the app knows.
 * `onText` is told everything so far whenever more arrives. A provider that ignores the wish and answers in one piece is read as before.
 */
type Done = OpenAI.Chat.Completions.ChatCompletion;
type Piece = { id?: string; model?: string; error?: { message?: string }; usage?: Done["usage"] | null; choices?: { delta?: { content?: string | null }; finish_reason?: string | null }[] };
export async function streamed(res: Response, onText: (soFar: string) => void, signal?: AbortSignal): Promise<Done> {
  if (!/event-stream/i.test(res.headers.get("content-type") ?? "") || !res.body) return (await res.json()) as Done;
  const reader = res.body.getReader(), read = new TextDecoder(), stop = () => void reader.cancel().catch(() => undefined);
  let rest = "", text = "", finish: string | null = null, usage: Done["usage"] | undefined, id = "", model = "";
  signal?.addEventListener("abort", stop, { once: true });
  const line = (l: string) => {
    const data = /^data:\s*(.*)$/.exec(l)?.[1]; if (!data || data === "[DONE]") return;
    let p: Piece; try { p = JSON.parse(data) as Piece; } catch { return; /* a comment or a broken line: the next one goes on */ }
    if (p.error) throw new Error(`the provider broke off: ${p.error.message ?? "no reason given"}`);
    id ||= p.id ?? ""; model ||= p.model ?? ""; if (p.usage) usage = p.usage;
    const c = p.choices?.[0]; if (c?.finish_reason) finish = c.finish_reason; if (c?.delta?.content) { text += c.delta.content; onText(text); }
  };
  try {
    for (;;) {
      const { done, value } = await reader.read(); if (signal?.aborted) throw new DOMException("the caller stopped waiting", "AbortError");
      rest += value ? read.decode(value, { stream: true }) : ""; const lines = rest.split(/\r?\n/); rest = lines.pop() ?? ""; lines.forEach(line);
      if (done) { if (rest) line(rest); break; }
    }
  } finally { signal?.removeEventListener("abort", stop); stop(); }
  return { id, object: "chat.completion", created: 0, model, choices: [{ index: 0, finish_reason: finish ?? "stop", logprobs: null, message: { role: "assistant", content: text, refusal: null } }], ...(usage ? { usage } : {}) } as Done;
}
