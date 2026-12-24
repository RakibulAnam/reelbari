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

type Msg = { role: string; content: string | { type: string; text?: string }[] };
const text = (c: Msg["content"]) => (typeof c === "string" ? c : c.map((p) => p.text ?? "").join("\n"));

/** what the app asks of the model's thinking (OpenRouter's `reasoning`): off, or little; without it the CLI thinks as it likes */
type Reasoning = { enabled?: boolean; effort?: string };
function ask(system: string, prompt: string, gone?: AbortSignal, think?: Reasoning): Promise<{ result: string; inTok: number; outTok: number }> {
  return new Promise((resolve, reject) => {
    if (gone?.aborted) return reject(new Error("the client went away"));
    // (measured on a 9-sentence story: MAX_THINKING_TOKENS=0 alone still thought for 11,393 tokens, low effort wrote 1,094)
    const effort = think?.enabled === false ? ["--effort", "low"] : /^(low|medium|high)$/.test(think?.effort ?? "") ? ["--effort", think!.effort!] : [];
    const p = spawn("claude", ["-p", "--model", MODEL, ...effort, "--output-format", "json", "--tools", "", "--strict-mcp-config", "--setting-sources", "", "--no-session-persistence", "--disable-slash-commands", "--system-prompt", system || "You are a helpful assistant."], { stdio: ["pipe", "pipe", "pipe"], env: think?.enabled === false ? { ...process.env, MAX_THINKING_TOKENS: "0" } : process.env });
    let out = "", err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("error", reject);
    // the app stopped waiting (it cancelled the request): the child is killed, so its slot goes to a call somebody wants
    const kill = () => { p.kill("SIGTERM"); reject(new Error("the client went away")); };
    gone?.addEventListener("abort", kill, { once: true });
    p.on("close", (code) => {
      gone?.removeEventListener("abort", kill);
      try {
        const j = JSON.parse(out) as { result?: string; is_error?: boolean; usage?: { input_tokens?: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number; output_tokens?: number } };
        if (j.is_error || typeof j.result !== "string") return reject(new Error(`claude: ${j.result ?? err.slice(0, 300)}`));
        const u = j.usage ?? {};
        resolve({ result: j.result, inTok: (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0), outTok: u.output_tokens ?? 0 });
      } catch { reject(new Error(`claude exited ${code}: ${(err || out).slice(0, 300)}`)); }
    });
    p.stdin.end(prompt);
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
      const j = JSON.parse(body) as { messages: Msg[]; reasoning?: Reasoning; response_format?: { type: string; json_schema?: { schema?: unknown } } };
      const system = j.messages.filter((m) => m.role === "system").map((m) => text(m.content)).join("\n\n");
      const turns = j.messages.filter((m) => m.role !== "system");
      let prompt = turns.length === 1 ? text(turns[0].content) : turns.map((m) => `${m.role === "assistant" ? "YOUR EARLIER ANSWER" : "USER"}:\n${text(m.content)}`).join("\n\n");
      const wantsJson = j.response_format?.type === "json_schema" || j.response_format?.type === "json_object";
      if (j.response_format?.type === "json_schema" && j.response_format.json_schema?.schema) prompt += `\n\nAnswer with ONE JSON value that matches this JSON Schema, and nothing else (no prose, no code fences):\n${JSON.stringify(j.response_format.json_schema.schema)}`;
      else if (wantsJson) prompt += "\n\nAnswer with ONE JSON object and nothing else (no prose, no code fences).";
      const r = await slot(() => ask(system, prompt, gone.signal, j.reasoning));
      const content = wantsJson ? jsonOnly(r.result) : r.result;
      console.log(`${new Date().toISOString().slice(11, 19)} ${((Date.now() - t0) / 1000).toFixed(1)} s  in ${r.inTok} out ${r.outTok}  ${system.split("\n")[0].slice(0, 70)}`);
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ id: `local-${t0}`, object: "chat.completion", created: Math.floor(t0 / 1000), model: MODEL, choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content } }], usage: { prompt_tokens: r.inTok, completion_tokens: r.outTok, total_tokens: r.inTok + r.outTok } }));
    } catch (e) {
      console.warn(`failed after ${((Date.now() - t0) / 1000).toFixed(1)} s: ${e instanceof Error ? e.message : e}`);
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
