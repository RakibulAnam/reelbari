/**
 * A local stand-in for the app's AI provider, for testing without any API key: it speaks the OpenAI chat API the
 * app already uses (POST /chat/completions) and answers every call with Claude Haiku through the Claude Code CLI
 * (`claude -p`), on the developer's own Claude subscription. The app runs its whole pipeline unchanged.
 *
 *   npx tsx scripts/claude-proxy.ts            (listens on 127.0.0.1:8787; CLAUDE_PROXY_PORT, CLAUDE_PROXY_MODEL)
 *   then start the app with: LLM_BASE_URL=http://127.0.0.1:8787/ LLM_API_KEY=local LLM_MODEL=haiku
 *                            LLM_CODER_MODEL=haiku GEMINI_API_KEY= npm run dev   (see the "next-dev-haiku" launch entry)
 *
 * It answers only this machine's tools: requests must carry `Authorization: Bearer <PROXY_TOKEN>` (default "local",
 * which is what LLM_API_KEY=local sends), must not come from a browser page (no Origin header), must be addressed
 * to 127.0.0.1/localhost on its port, and are capped at 8 MB.
 *
 * Testing only: never point a deployed app at it.
 */
import http from "node:http";
import { spawn } from "node:child_process";

const PORT = Number(process.env.CLAUDE_PROXY_PORT) || 8787;
const MODEL = process.env.CLAUDE_PROXY_MODEL || "haiku";
/** how many `claude` processes run at once; the rest wait their turn */
const LIMIT = Number(process.env.CLAUDE_PROXY_CONCURRENCY) || 8;
let running = 0;
const queue: (() => void)[] = [];
const slot = async <T>(fn: () => Promise<T>): Promise<T> => {
  if (running >= LIMIT) await new Promise<void>((r) => queue.push(r));
  running++;
  try { return await fn(); } finally { running--; queue.shift()?.(); }
};

type Msg = { role: string; content: string | { type: string; text?: string; image_url?: { url?: string } }[] };
/** a call may name one of these itself (LLM_ROLE_DRAWING=sonnet); any other name is the stand-in's own model */
const NAMED = new Set(["haiku", "sonnet"]);
const text = (c: Msg["content"]) => (typeof c === "string" ? c : c.map((p) => p.text ?? "").join("\n"));

/** what the app asks of the model's thinking (OpenRouter's `reasoning`): off, or little; without it the CLI thinks as it likes */
type Reasoning = { enabled?: boolean; effort?: string };
/** `onText`: told every new piece of the answer while it is written (the CLI's stream-json); without it the answer comes in one */
function ask(system: string, prompt: string, gone?: AbortSignal, think?: Reasoning, onText?: (piece: string) => void, tries = 9, model = MODEL, images: string[] = []): Promise<{ result: string; inTok: number; outTok: number }> {
  return new Promise((resolve, reject) => {
    if (gone?.aborted) return reject(new Error("the client went away"));
    // (measured on a 9-sentence story: MAX_THINKING_TOKENS=0 alone still thought for 11,393 tokens, low effort wrote 1,094)
    const effort = think?.enabled === false ? ["--effort", "low"] : /^(low|medium|high)$/.test(think?.effort ?? "") ? ["--effort", think!.effort!] : [];
    // (even so it thinks before every second long answer, 10,000 tokens and a minute, which a model with thinking off never does: then it is stopped at its first thought and asked again)
    const quiet = think?.enabled === false, live = !!onText || quiet || images.length > 0; let again = false;
    const p = spawn("claude", ["-p", "--model", model, ...effort, ...(images.length ? ["--input-format", "stream-json"] : []), ...(live ? ["--output-format", "stream-json", "--include-partial-messages", "--verbose"] : ["--output-format", "json"]), "--tools", "", "--strict-mcp-config", "--setting-sources", "", "--no-session-persistence", "--disable-slash-commands", "--system-prompt", system || "You are a helpful assistant."], { stdio: ["pipe", "pipe", "pipe"], env: think?.enabled === false ? { ...process.env, MAX_THINKING_TOKENS: "0" } : process.env });
    let out = "", err = "", rest = "";
    // (a letter cut in two by the pipe is put together again by the stream itself)
    p.stdout.setEncoding("utf8");
    p.stdout.on("data", (d: string) => {
      if (!live) { out += d; return; }
      const lines = (rest + d).split("\n"); rest = lines.pop() ?? "";
      for (const l of lines) {
        let j: { type?: string; event?: { type?: string; content_block?: { type?: string }; delta?: { type?: string; text?: string } } }; try { j = JSON.parse(l); } catch { continue; }
        if (j.type === "result") out = l;
        else if (quiet && tries > 1 && j.event?.type === "content_block_start" && /thinking/.test(j.event.content_block?.type ?? "")) { again = true; p.kill("SIGTERM"); return; }
        else if (j.type === "stream_event" && j.event?.type === "content_block_delta" && j.event.delta?.type === "text_delta" && j.event.delta.text) onText?.(j.event.delta.text);
      }
    });
    p.stderr.on("data", (d) => (err += d));
    p.on("error", reject);
    // the app stopped waiting (it cancelled the request): the child is killed, so its slot goes to a call somebody wants
    const kill = () => { p.kill("SIGTERM"); reject(new Error("the client went away")); };
    gone?.addEventListener("abort", kill, { once: true });
    p.on("close", (code) => {
      gone?.removeEventListener("abort", kill);
      if (again) { ask(system, prompt, gone, think, onText, tries - 1, model, images).then(resolve, reject); return; }
      if (live && !out) out = rest;
      try {
        const j = JSON.parse(out) as { result?: string; is_error?: boolean; usage?: { input_tokens?: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number; output_tokens?: number } };
        if (j.is_error || typeof j.result !== "string") return reject(new Error(`claude: ${j.result ?? err.slice(0, 300)}`));
        const u = j.usage ?? {};
        resolve({ result: j.result, inTok: (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0), outTok: u.output_tokens ?? 0 });
      } catch { reject(new Error(`claude exited ${code}: ${(err || out).slice(0, 300)}`)); }
    });
    if (!images.length) p.stdin.end(prompt);
    else p.stdin.end(`${JSON.stringify({ type: "user", message: { role: "user", content: [...images.map((u) => { const [, media, data] = /^data:([^;]+);base64,(.*)$/s.exec(u) ?? []; return { type: "image", source: { type: "base64", media_type: media, data } }; }), { type: "text", text: prompt }] } })}\n`);
  });
}

/** The answer's JSON, when the caller asked for JSON: the model's text without fences or chatter around it. */
function jsonOnly(s: string): string {
  const t = s.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  const a = Math.min(...["{", "["].map((c) => { const i = t.indexOf(c); return i < 0 ? Infinity : i; }));
  const b = Math.max(t.lastIndexOf("}"), t.lastIndexOf("]"));
  return Number.isFinite(a) && b > a ? t.slice(a, b + 1) : t;
}

/** The token the app must send as its LLM_API_KEY (PROXY_TOKEN, default "local"): a request without it is refused. */
const TOKEN = process.env.PROXY_TOKEN || "local";
const MAX_BODY = 8 * 1024 * 1024;

http.createServer((req, res) => {
  // only this machine's own tools: a browser page (it sends Origin) or a rebound DNS name (wrong Host) is refused,
  // and so is a request without the shared token
  const host = (req.headers.host ?? "").toLowerCase();
  const okHost = host === `127.0.0.1:${PORT}` || host === `localhost:${PORT}`;
  const okAuth = (req.headers.authorization ?? "") === `Bearer ${TOKEN}`;
  if (req.headers.origin || !okHost || !okAuth) { res.writeHead(403).end(); req.resume(); return; }
  let body = "";
  let size = 0;
  req.on("data", (c: Buffer) => {
    size += c.length;
    if (size > MAX_BODY) { res.writeHead(413).end(); req.destroy(); return; }
    body += c;
  });
  // the client hung up before the answer: whatever is still queued or running for it is stopped
  const gone = new AbortController();
  res.on("close", () => { if (!res.writableEnded) gone.abort(); });
  req.on("end", async () => {
    const t0 = Date.now();
    if (res.headersSent) return;
    if (req.method !== "POST" || !req.url?.endsWith("/chat/completions")) { res.writeHead(404).end(); return; }
    try {
      const j = JSON.parse(body) as { model?: string; stream?: boolean; stream_options?: { include_usage?: boolean }; messages: Msg[]; reasoning?: Reasoning; response_format?: { type: string; json_schema?: { schema?: unknown } } };
      const system = j.messages.filter((m) => m.role === "system").map((m) => text(m.content)).join("\n\n");
      const turns = j.messages.filter((m) => m.role !== "system");
      let prompt = turns.length === 1 ? text(turns[0].content) : turns.map((m) => `${m.role === "assistant" ? "YOUR EARLIER ANSWER" : "USER"}:\n${text(m.content)}`).join("\n\n");
      const model = NAMED.has(j.model ?? "") ? j.model! : MODEL, images = turns.flatMap((m) => (Array.isArray(m.content) ? m.content : [])).map((p) => p.image_url?.url ?? "").filter((u) => /^data:image\/(png|jpeg|webp);base64,/.test(u));
      const wantsJson = j.response_format?.type === "json_schema" || j.response_format?.type === "json_object";
      if (j.response_format?.type === "json_schema" && j.response_format.json_schema?.schema) prompt += `\n\nAnswer with ONE JSON value that matches this JSON Schema, and nothing else (no prose, no code fences):\n${JSON.stringify(j.response_format.json_schema.schema)}`;
      else if (wantsJson) prompt += "\n\nAnswer with ONE JSON object and nothing else (no prose, no code fences).";
      // (a JSON answer is cleaned of fences at its end, so it cannot be sent before that)
      const live = j.stream === true && !wantsJson, id = `local-${t0}`, send = (o: object) => {
        if (!res.headersSent) res.writeHead(200, { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-cache" });
        res.write(`data: ${JSON.stringify({ id, object: "chat.completion.chunk", created: Math.floor(t0 / 1000), model: MODEL, ...o })}\n\n`);
      };
      let firstAt = 0, sent = "";
      const r = await slot(() => ask(system, prompt, gone.signal, j.reasoning, live ? (piece) => { firstAt ||= Date.now(); sent += piece; send({ choices: [{ index: 0, delta: { content: piece }, finish_reason: null }] }); } : undefined, undefined, model, images));
      if (j.stream === true) {
        const left = live ? (sent ? "" : r.result) : jsonOnly(r.result), usage = { prompt_tokens: r.inTok, completion_tokens: r.outTok, total_tokens: r.inTok + r.outTok };
        console.log(`${new Date().toISOString().slice(11, 19)} ${((Date.now() - t0) / 1000).toFixed(1)} s (first word ${firstAt ? ((firstAt - t0) / 1000).toFixed(1) : "-"} s)  in ${r.inTok} out ${r.outTok}  ${system.split("\n")[0].slice(0, 70)}`);
        if (left) send({ choices: [{ index: 0, delta: { content: left }, finish_reason: null }] });
        send({ choices: [{ index: 0, delta: {}, finish_reason: "stop" }] });
        if (j.stream_options?.include_usage) send({ choices: [], usage });
        res.end("data: [DONE]\n\n"); return;
      }
      const content = wantsJson ? jsonOnly(r.result) : r.result;
      console.log(`${new Date().toISOString().slice(11, 19)} ${((Date.now() - t0) / 1000).toFixed(1)} s  in ${r.inTok} out ${r.outTok}  ${system.split("\n")[0].slice(0, 70)}`);
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ id: `local-${t0}`, object: "chat.completion", created: Math.floor(t0 / 1000), model: MODEL, choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content } }], usage: { prompt_tokens: r.inTok, completion_tokens: r.outTok, total_tokens: r.inTok + r.outTok } }));
    } catch (e) {
      console.warn(`failed after ${((Date.now() - t0) / 1000).toFixed(1)} s: ${e instanceof Error ? e.message : e}`);
      // the answer has begun: the break is told in the stream, as a router does it
      if (res.headersSent) { if (!res.destroyed) res.end(`data: ${JSON.stringify({ error: { message: e instanceof Error ? e.message : String(e) } })}\n\n`); return; }
      // the model's usage-policy block is an answer, not an outage: sent the way a real provider sends one (a filtered choice)
      if (/can(?:no|')?t help with this|usage polic|legal\/aup|general_harms/i.test(e instanceof Error ? e.message : String(e))) {
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify({ id: `local-${t0}`, object: "chat.completion", created: Math.floor(t0 / 1000), model: MODEL, choices: [{ index: 0, finish_reason: "content_filter", message: { role: "assistant", content: "" } }], usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 } }));
        return;
      }
      res.writeHead(502, { "content-type": "application/json" }).end(JSON.stringify({ error: { message: e instanceof Error ? e.message : String(e) } }));
    }
  });
}).listen(PORT, "127.0.0.1", () => console.log(`claude proxy (${MODEL}) on http://127.0.0.1:${PORT}/, ${LIMIT} at a time`));
