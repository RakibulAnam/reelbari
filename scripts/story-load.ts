/**
 * 200 people ask for a script at the same moment, against a FAKE AI (no key, no spending):
 *   npm run story:load -- [people=200] [seconds per AI call=0.6] [calls the provider takes at once=45]
 * The fake provider refuses like a low balance does: more than MAX_FLIGHT calls at once get 402 + Retry-After, and
 * 3% of calls hang or fail. Everybody must get a real script; nobody may see an error or a sample.
 */
import http from "node:http";

const people = Number(process.argv[2]) || 200, sec = Number(process.argv[3]) || 0.6, MAX_FLIGHT = Number(process.argv[4]) || 45;
type Req = { model: string; messages: { content: string }[] };
let flying = 0, most = 0, refused = 0, broken = 0, asked = 0;
const server = http.createServer((req, res) => {
  let body = ""; req.on("data", (c) => (body += c));
  req.on("end", () => {
    asked++;
    const r = JSON.parse(body) as Req, send = (code: number, o: unknown, h = {}) => { res.writeHead(code, { "content-type": "application/json", ...h }); res.end(JSON.stringify(o)); };
    if (flying >= MAX_FLIGHT) { refused++; send(402, { error: { code: 402, message: "in_flight_budget_exhausted" } }, { "retry-after": "1" }); return; }
    flying++; most = Math.max(most, flying);
    let over = false; const end = () => { if (!over) { over = true; flying--; } };
    res.on("close", end);
    const dice = Math.random();
    if (dice < 0.015) { broken++; return; } // hangs until the caller gives up
    setTimeout(() => {
      if (dice < 0.03) { broken++; send(502, { error: { message: "upstream" } }); return; }
      const sys = r.messages[0].content, bn = r.model !== "glm";
      const say = bn ? ["স্যার, কাল তো শুক্রবার, কেউ আসে না!", "তাই তো অফিস ফাঁকা, কাজ বেশি হবে।", "তাহলে লাইট বন্ধ করবে কে, স্যার?"] : ["Sir, tomorrow is Friday, nobody works here!", "That is why it is quiet, you work twice.", "Then who will switch off the lights, sir?"];
      let k = 0;
      const json = /RETELL, never/.test(sys) ? { title: "শুক্রবার", names: { a: "রাফি", b: "বস" }, items: (JSON.parse(r.messages[1].content) as { items: { i: number; kind: string }[] }).items.map((x) => ({ i: x.i, text: x.kind === "line" ? ["স্যার, কাল তো শুক্রবার!", "তাই তো অফিস ফাঁকা।", "লাইট বন্ধ করবে কে?"][k++] : "রাতের অফিস" })) }
        : /story analyst/.test(sys) ? { usable: true, question: "", title: "t", plan: { mode: "dialogue-sketch", speakers: ["a", "b"], show: ["a"] }, room: { engine: "x", premise: "p", twist: "t", events: [] }, characters: [{ id: "a", name: "A", gender: "male" }, { id: "b", name: "B", gender: "male" }], things: [], sets: [], sounds: [], production: { understood: "a boss and his clerk", input: "idea", format: "story", people: "cast", genre: ["comedy"], logline: "a boss makes his clerk work on a Friday", hooks: [], beats: [] } }
        : { title: "t", format: "30-second", notes: [], sections: [0, 1, 2].map((i) => ({ start: i * 10, end: i * 10 + 10, name: "Part", items: [{ kind: "visual", text: "An office at night." }, { kind: "line", who: i === 1 ? "b" : "a", text: say[i] }] })) };
      send(200, { id: "x", object: "chat.completion", choices: [{ index: 0, message: { role: "assistant", content: JSON.stringify(json) }, finish_reason: "stop" }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } });
    }, sec * 1000 * (0.6 + Math.random() * 0.8));
  });
});

const main = async () => {
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${(server.address() as { port: number }).port}/`;
  Object.assign(process.env, { LLM_BASE_URL: url, GEMINI_BASE_URL: url, LLM_API_KEY: "t", GEMINI_API_KEY: "t", LLM_MODEL: "haiku", LLM_CODER_MODEL: "haiku", LLM_STORY_MODEL: "glm", LLM_STORY_TIMEOUT_MS: String(sec * 10_000), PROMPT_CACHE: "off" });
  delete process.env.OWNER_ALERT_URL;
  const { composeDraft } = await import("../src/lib/drafting");
  const { ahead } = await import("../src/lib/draft-queue");
  if (!process.env.LOUD) { console.info = () => undefined; console.warn = () => undefined; console.error = () => undefined; }
  const t0 = Date.now(), done: number[] = [], bad: string[] = [];
  let sample = 0;
  const all = Array.from({ length: people }, async (_, i) => {
    try {
      const d = await composeDraft({ topic: `অফিসের বস আর কর্মচারী ${i}`, template: "lightShadow", language: "bn", targetSeconds: 30, as: "idea" }, { ticket: `p${i}` });
      if (d.kind !== "draft") bad.push("question"); else if (d.timeline.writer !== "ai") sample++;
      done.push((Date.now() - t0) / 1000);
    } catch (e) { bad.push(e instanceof Error ? e.message : String(e)); }
  });
  await new Promise((r) => setTimeout(r, 50));
  const first = ahead(`p${people - 1}`);
  await Promise.all(all);
  done.sort((a, b) => a - b);
  const at = (q: number) => (done[Math.min(done.length - 1, Math.floor(done.length * q))] ?? 0).toFixed(1);
  console.log(`${people} people at once, ${sec} s an AI call`);
  console.log(`  got a real script: ${done.length - sample}   sample story: ${sample}   error: ${bad.length}${bad.length ? ` (${[...new Set(bad)].slice(0, 3).join(" / ")})` : ""}`);
  console.log(`  the last person saw "${first} ahead of you" at the start, then waited ${done.at(-1)?.toFixed(1)} s; half were done in ${at(0.5)} s, 95% in ${at(0.95)} s`);
  console.log(`  AI calls ${asked}, most at once ${most}, told to wait ${refused}, hung or failed ${broken}`);
  process.exit(bad.length || sample || !first ? 1 : 0);
};
void main();
