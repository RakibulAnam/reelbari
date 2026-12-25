/**
 * Answers that come late, cut off, empty or broken: whatever sentence arrived whole is used, the rules write only the missing ones, and
 * nobody waits longer than the reading and the second look may take together. The clock is a toy one, so all of it takes no time.
 */
import { mock } from "node:test";
import { streamed } from "../../../src/lib/stream";
import { arrived } from "../../../src/lib/story/partial";
import { sentencesOf } from "../../../src/lib/story/sentences";
import { writeRecord, type Written } from "../../../src/lib/story/write";
import type { Caller, CallRequest } from "../../../src/lib/studio/ask";
import type { SceneTimeline } from "../../../src/remotion/schema";

type Beat = { s: number; deeds?: { who: string; do: string }[] };
const LIMIT = 21.5;
/** letters a second of a model that writes 60 and 100 tokens a second */
const SLOW = 180, QUICK = 300;

/** plays `call` on a clock that only runs when everybody waits */
async function clocked<T>(work: () => Promise<T>): Promise<T> {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: Date.now() });
  try { let over = false; const all = work().finally(() => { over = true; }); all.catch(() => undefined); while (!over) { for (let i = 0; i < 4; i++) await new Promise((r) => setImmediate(r)); mock.timers.tick(50); } return await all; } finally { mock.timers.reset(); }
}
/** writes `text` as a provider does: the first word after `first` ms, then `pace` letters a second; `silent`: in one piece at the end */
async function written(text: string, pace: number, first: number, req: CallRequest, silent = false): Promise<string> {
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms)); await wait(first);
  for (let at = 0; at < text.length; at += pace / 5) { if (req.signal?.aborted) throw new Error("aborted"); if (!silent) req.onText?.(text.slice(0, at + pace / 5)); await wait(200); } return text;
}

export async function late(fail: (s: string) => void, t: SceneTimeline, source: string, answer: { beats: Beat[] }): Promise<void> {
  const sentences = sentencesOf(t, source), whole = JSON.stringify(answer), n = sentences.length, head = whole.slice(0, whole.indexOf('"beats"')), numbers = (m: string) => (/only for sentences? ([\d, ]+)/.exec(m)?.[1] ?? "").split(",").map(Number);
  /** a model that knows this story: the reading, the sentences asked for beside it, and nothing to correct */
  const model = (pace: number, first: number, o: { reading?: (k: number) => string | Error; silent?: boolean; beside?: boolean } = {}): Caller & { asked: string[] } => { let k = 0; const asked: string[] = []; return Object.assign(async (_role: string, req: CallRequest) => {
    const m = req.messages.at(-1)!.content; if (/^You check/.test(req.messages[0].content)) { asked.push("look"); return written("none", pace, first, req); }
    if (/The record is begun/.test(m)) { asked.push("beside"); if (o.beside === false) throw new Error("busy"); return written(JSON.stringify({ beats: answer.beats.filter((b) => numbers(m).includes(b.s)) }), pace, first, req, o.silent); }
    asked.push("read"); const x = o.reading?.(k++) ?? whole; if (x instanceof Error) throw x; return written(x, pace, first, req, o.silent);
  }, { asked }) as Caller & { asked: string[] }; };
  const deeds = (w: Written, s: number) => w.rec.beats.find((b) => b.s === s)?.deeds.map((d) => `${d.who} ${d.do} ${d.to ?? ""}`).join() ?? "", whole0 = await clocked(() => writeRecord(model(1e6, 50), t, sentences));
  const told = whole0.rec.beats.filter((b) => b.deeds.length); if (whole0.rec.by !== "ai" || told.length < 4) return fail("the story of the late answers cannot be told at all");
  const run = async (name: string, call: Caller, want: (w: Written, theirs: number) => string | false | undefined) => {
    const w = await clocked(() => writeRecord(call, t, sentences, Infinity, { whole: 99, part: 99, think: false, again: true })), theirs = told.filter((b) => deeds(w, b.s) === deeds(whole0, b.s)).length;
    if (w.rec.beats.length < answer.beats.length) fail(`${name}: ${w.rec.beats.length} of ${answer.beats.length} sentences have a beat`); const why = want(w, theirs); if (why) fail(`${name}: ${why} (${w.rec.by}, ${w.seconds} s, ${theirs} sentences of the model's: ${w.why ?? ""})`);
  };
  const all = told.length, most = (w: Written, theirs: number) => (w.seconds > LIMIT ? "too slow" : w.rec.by === "rules" ? "the rules alone wrote it" : theirs < 0.85 * all && "too little of the answer was used"), some = (w: Written, theirs: number) => (w.seconds > LIMIT ? "too slow" : w.rec.by !== "mixed" ? "not told as mixed" : theirs < 0.3 * all && "what had arrived was thrown away");
  for (const [pace, first] of [[SLOW, 1000], [SLOW, 3000], [QUICK, 1000], [QUICK, 3000]]) await run(`a model of ${pace} letters a second, first word after ${first / 1000} s`, model(pace, first), most);
  await run("a slow model and nobody to help it", model(SLOW, 3000, { beside: false }), most);
  { const quick = model(3000, 300); await run("a quick model", quick, (w, x) => (w.rec.by !== "ai" || x < all ? "not all of it was used" : quick.asked.join() !== "read,look" && `asked ${quick.asked.join()}`)); }
  const half = whole.slice(0, head.length + (whole.length - head.length) * 0.6);
  await run("a model too slow for anybody", model(SLOW / 2, 3000, { beside: false }), some);
  await run("cut in the middle, the rest asked for", model(QUICK * 4, 500, { reading: () => half }), most);
  await run("cut in the middle, and the provider is busy", model(QUICK * 4, 500, { reading: () => half, beside: false }), some);
  await run("cut in the middle, in one piece", model(QUICK * 4, 500, { reading: () => half, silent: true }), most);
  await run("rubbish at the end", model(QUICK * 4, 500, { reading: () => `${whole}\n\`\`\`\nI hope this helps! {"s": ]` }), (w, x) => (w.rec.by !== "ai" || x < all) && "not all of it was used");
  await run("a sentence broken inside", model(QUICK * 4, 500, { reading: () => { const at = whole.indexOf('{"s":3'); return `${whole.slice(0, at)}{"s":3,"deeds":[{"who":,]}${whole.slice(whole.indexOf(',{"s":4'))}`; } }), most);
  await run("empty, then an answer", model(QUICK * 4, 500, { reading: (k) => (k ? whole : "") }), most);
  await run("words instead of a record, then an answer", model(QUICK * 4, 500, { reading: (k) => (k ? whole : "Sure! Here is the record you asked for.") }), most);
  await run("an error, then an answer", model(QUICK * 4, 500, { reading: (k) => (k ? whole : new Error("502")) }), most);
  await run("empty for ever", model(QUICK * 4, 500, { reading: () => "" }), (w) => (w.rec.by !== "rules" ? "somebody wrote something" : w.source !== "fallback" && "not told as a fallback"));
  if (n > 2 && arrived(whole.slice(0, whole.indexOf(',{"s":3') + 12)).beats.length !== answer.beats.filter((b) => b.s < 3).length) fail("half a sentence counts as a sentence");

  // ── the same from the wire: pieces that cut a letter in two, a comment, the bill at the end; an answer in one piece; one that breaks off
  const bytes = new TextEncoder().encode([": hello", ...["{\"a\":", "\"টিফিন\"", "}"].map((c) => `data: ${JSON.stringify({ choices: [{ delta: { content: c } }] })}`), `data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }], usage: { prompt_tokens: 5, completion_tokens: 7, total_tokens: 12 } })}`, "data: [DONE]", ""].join("\n\n"));
  const wire = (b: Uint8Array, step: number) => new Response(new ReadableStream({ start(c) { for (let i = 0; i < b.length; i += step) c.enqueue(b.slice(i, i + step)); c.close(); } }), { headers: { "content-type": "text/event-stream" } });
  for (const step of [1, 7, 4096]) { const heard: string[] = [], got = await streamed(wire(bytes, step), (x) => heard.push(x)); if (got.choices[0].message.content !== '{"a":"টিফিন"}' || got.usage?.completion_tokens !== 7 || got.choices[0].finish_reason !== "stop" || heard.length !== 3 || heard[0] !== '{"a":') fail(`an answer in pieces of ${step} bytes is not put together again`); }
  const one = await streamed(new Response(JSON.stringify({ choices: [{ message: { content: "whole" } }] }), { headers: { "content-type": "application/json" } }), () => fail("an answer in one piece was told in pieces")); if (one.choices[0].message.content !== "whole") fail("an answer in one piece is lost");
  let part = ""; const broke = await streamed(wire(new TextEncoder().encode(`data: ${JSON.stringify({ choices: [{ delta: { content: "abc" } }] })}\n\ndata: ${JSON.stringify({ error: { message: "gone" } })}\n\n`), 9), (x) => { part = x; }).then(() => false, () => true); if (!broke || part !== "abc") fail("a provider that breaks off is not noticed, or what it had written is lost");
}
