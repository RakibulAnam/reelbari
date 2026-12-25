/** A user's text through the app's own steps, with the AI's answers recorded: settle, draft, studio, silent voices, cuts on the words. */
import { AsyncLocalStorage } from "node:async_hooks";
import crypto from "node:crypto";
import fs from "node:fs";
import * as mod from "node:module";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { Story } from "./types";

type Row = { status: number; body: string };
/** Only the local proxy, whatever the shell or .env says; no other key may be in reach. */
export function safeEnv(tag: string): void {
  const m = "haiku", e: Record<string, string> = { LLM_BASE_URL: "http://127.0.0.1:8788/", LLM_API_KEY: "local", LLM_MODEL: m, LLM_CODER_MODEL: m, LLM_FALLBACK_MODELS: m, LLM_STORY_MODEL: m, LLM_ROLE_ANALYSIS: m, LLM_ROLE_WRITER: m, LLM_ROLE_RETELL: m, GEMINI_API_KEY: "", OPENAI_API_KEY: "", LLM_TIMEOUT_SCALE: "4", FRESHNESS_FILE: path.join(os.tmpdir(), `bench-fresh-${tag}-${process.pid}.json`) };
  for (const k of Object.keys(process.env)) if (/_API_KEY$|_TOKEN$|SECRET/.test(k)) delete process.env[k];
  Object.assign(process.env, e);
}

type Net = { live: boolean; dice: () => number; again: () => void; had: Record<string, Row[]>; used: Record<string, number>; touched: Set<string>; n: { hit: number; live: number; missing: number }; save: () => void };
const NET = new AsyncLocalStorage<Net>(); const real = globalThis.fetch;
/** the app draws an example or two by lot: here the same lot for the same story, or no answer would ever be found again */
const luck = Math.random; Math.random = () => NET.getStore()?.dice() ?? luck();
const diceOf = (seed: string) => { let a = [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261); return () => { a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; };
/** the network of the bench: the answers of the story that asks, whichever others run beside it */
globalThis.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input), text = typeof init?.body === "string" ? init.body : "", net = NET.getStore();
  if (!net) return real(input, init); if (!url.startsWith("http://127.0.0.1:8788/")) throw new Error(`the bench talks to the local proxy only, not to ${new URL(url).host}`);
  const { had, used, n, live } = net, b = JSON.parse(text || "{}") as { messages?: unknown; model?: string }, key = crypto.createHash("sha1").update(JSON.stringify([b.model, b.messages])).digest("hex").slice(0, 16), k = used[key] ?? 0; used[key] = k + 1; net.touched.add(key);
  /* (a story that was streamed is read as a stream again: as plain JSON every record would fail and the reel would go by rules) */ const typed = (body: string) => ({ "content-type": /^\s*(?:data|event|:)/.test(body) ? "text/event-stream" : "application/json" }), row = had[key]?.[k] ?? (live ? undefined : had[key]?.at(-1));
  if (row) { n.hit++; return new Response(row.body, { status: row.status, headers: typed(row.body) }); }
  if (!live) { n.missing++; return new Response(JSON.stringify({ error: { message: "no recorded answer" } }), { status: 400, headers: typed("{") }); }
  n.live++; const res = await real(input, init), body = await res.text(); if (res.ok) { (had[key] ??= [])[k] = { status: res.status, body }; net.save(); }
  return new Response(body, { status: res.status, headers: typed(body) });
};
/**
 * Runs one story with its recorded answers: a request seen before gets the answer it got then. A new one goes to the proxy
 * when `live`, else it fails like a provider that is down, and is counted. The same request twice: first answer, second answer.
 */
export async function withAnswers<T>(file: string, live: boolean, fn: () => Promise<T>): Promise<{ r: T; n: Net["n"] }> {
  const had: Net["had"] = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {}, save = () => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(had)); };
  const net: Net = { live, dice: diceOf(path.basename(file)), again: () => { net.dice = diceOf(path.basename(file)); }, had, used: {}, touched: new Set(), n: { hit: 0, live: 0, missing: 0 }, save }, r = await NET.run(net, fn);
  // answers no request asks for any more are forgotten
  if (live) { for (const k of Object.keys(had)) if (!net.touched.has(k)) delete had[k]; save(); }
  return { r, n: net.n };
}

/** The engine under test: this checkout, or another copy of it (the frozen one). */
export function engineAt(root: string) {
  const hooks = mod as unknown as { registerHooks?: (h: unknown) => void };
  hooks.registerHooks?.({ resolve: (id: string, ctx: unknown, next: (a: string, b: unknown) => unknown) => (id === "server-only" ? { url: "data:text/javascript,", format: "module", shortCircuit: true } : next(id, ctx)) });
  const req = mod.createRequire(path.join(root, "package.json")); const mark = req.resolve("server-only"); req.cache[mark] = { id: mark, filename: mark, loaded: true, exports: {} } as unknown as NodeJS.Module;
  return <T = Record<string, unknown>>(file: string): Promise<T> => import(pathToFileURL(path.join(root, "src", file)).href) as Promise<T>;
}
export type Engine = ReturnType<typeof engineAt>;
export type Made = { timeline: Any; draft: Any; ok: boolean; notes: string[]; seconds: number };
// the engine's own types are those of the copy under test, so nothing of them is fixed here
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Any = any;

export async function make(engine: Engine, s: Story): Promise<Made> {
  const { settleInput, composeDraft } = await engine<Any>("lib/drafting.ts"), { directStage, work } = await engine<Any>("lib/llm.ts"), { silentLine } = await engine<Any>("lib/voice/reel.ts"), { fitVoicedLength } = await engine<Any>("lib/voice/fit.ts"), { retimeShots } = await engine<Any>("lib/studio/shots/index.ts"), { SceneTimelineSchema } = await engine<Any>("remotion/schema.ts");
  NET.getStore()?.again(); // (loading the engine, for the first story only, draws lots too: every story starts from the same ones)
  const base = { topic: s.text, template: s.style, language: s.lang, targetSeconds: 30 }, t0 = Date.now();
  let settled = settleInput({ ...base, limit: 70, cutOk: true });
  let d = await composeDraft({ ...base, ...settled });
  // the app would ask one question back: this user answers "make it as I wrote it"
  if (d.kind !== "draft") { settled = settleInput({ ...base, limit: 70, cutOk: true, as: "script" }); d = await composeDraft({ ...base, ...settled }); }
  if (d.kind !== "draft") throw new Error("no draft");
  const r = await work({ budgetMs: 1_500_000 }, () => directStage(d.timeline, { page: `bench-${s.id}`, source: s.text /* the user's own words, as the app passes them */ }));
  const scenes = r.timeline.scenes.map((x: Any) => (x.voiceover.trim() ? { ...x, audioUrl: null, ...silentLine(x.voiceover.trim()) } : { ...x, audioUrl: null, audioDurationSec: null, words: null }));
  return { timeline: retimeShots(fitVoicedLength(SceneTimelineSchema.parse({ ...r.timeline, scenes }))), draft: d.timeline, ok: r.ok, notes: (r.notes ?? []).map(String), seconds: (Date.now() - t0) / 1000 };
}
