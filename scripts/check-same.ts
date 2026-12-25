/**
 * The same story and the same record make the same reel, byte for byte, however busy the computer is: the check of a reel is
 * limited by counted work and never by the clock (src/lib/story/check/loop.ts, MOST).
 *   npm run check:same            every case once alone, once in turns as the server does it, and once with six busy workers
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Worker } from "node:worker_threads";
import { play } from "../src/lib/story/play";
import { filmStory, filmStoryLater, stageStory, stageStoryLater } from "../src/lib/story/check/loop";
import type { Order } from "../src/lib/story/stage";
import type { SceneTimeline } from "../src/remotion/schema";

const here = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures/judge"), say = console.log; console.info = () => undefined;
const hash = (x: unknown) => crypto.createHash("sha1").update(JSON.stringify(x)).digest("hex").slice(0, 12), wrong: string[] = [], stopped = (l: readonly string[]) => l.some((n) => /was stopped after/.test(n));
const cases = fs.readdirSync(here).filter((f) => f.endsWith(".json")).sort().flatMap((f) => ["clay", "notebookDoodle"].map((style) => { const c = JSON.parse(fs.readFileSync(path.join(here, f), "utf8")); return { name: `${f.slice(0, -5)} ${style}`, told: play(c.rec), order: { rec: c.rec, sets: c.sets, layouts: c.layouts } as Order, t: { ...c.t, template: style } as SceneTimeline, seed: c.film?.seed ?? 1 }; }));
const once = (c: (typeof cases)[number]): string => { const a = stageStory(c.told, c.t, c.order), b = filmStory(c.told, a.timeline, c.order, { seed: c.seed }); if (stopped([...a.notes, ...b.notes])) wrong.push(`${c.name}: stopped by the clock`); return hash([b.timeline, b.notes]); };
async function main(): Promise<void> {
  const alone = cases.map(once);
  // as the server does it: all of them asked for at once, and a request that comes in between is heard
  let longest = 0, heard = 0, last = Date.now(); const tick = setInterval(() => { longest = Math.max(longest, Date.now() - last); last = Date.now(); heard++; }, 5), t0 = Date.now();
  const turns = await Promise.all(cases.map(async (c) => { const a = await stageStoryLater(c.told, c.t, c.order), b = await filmStoryLater(c.told, a.timeline, c.order, { seed: c.seed }); return hash([b.timeline, b.notes]); })); clearInterval(tick); const whole = Date.now() - t0;
  // six workers that only count, ended by their own handles; never longer than fifty seconds
  const busy = Array.from({ length: 6 }, () => new Worker("const end = Date.now() + 50000; let n = 0; while (Date.now() < end) n += Math.sqrt(n);", { eval: true })); let pressed: string[] = [];
  try { const until = Date.now() + 45_000; for (const c of cases) { if (Date.now() > until) break; pressed.push(once(c)); } } finally { await Promise.all(busy.map((w) => w.terminate())); }
  cases.forEach((c, i) => { const l = [alone[i], turns[i], ...(pressed[i] ? [pressed[i]] : [])], ok = new Set(l).size === 1; say(`${ok ? "ok  " : "FAIL"} ${c.name.padEnd(24)} alone ${alone[i]}, in turns ${turns[i]}, busy ${pressed[i] ?? "not reached"}`); if (!ok) wrong.push(`${c.name}: not the same reel`); });
  say(`\nother requests were heard ${heard} times in ${(whole / 1000).toFixed(1)} s, the longest wait ${longest} ms`); if (pressed.length < 3) wrong.push("too few cases under load"); if (heard < cases.length * 3) wrong.push("the server is blocked while a reel is checked");
  pressed = []; for (const w of wrong) say(`FAIL ${w}`); say(wrong.length ? "" : "all good"); process.exit(wrong.length ? 1 : 0);
}
void main();
