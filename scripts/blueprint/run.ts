/**
 * Fills in blueprints for stories, plans only, through the local proxy (scripts/claude-proxy.ts), never a paid key.
 *   npx tsx scripts/blueprint/run.ts <folder with *.txt> <out folder> [id,id] [--think]
 * Writes <id>.first.json, <id>.json (after one correction), and result.json with the gaps, seconds and lengths.
 */
import fs from "node:fs";
import path from "node:path";
import { firstJsonObject } from "../../src/lib/json";
import { check, complete, patch, soft, type Plan } from "../../src/lib/blueprint/check";
import { askAgain, askFor, SYSTEM } from "../../src/lib/blueprint/prompt";

const [from, to, only] = process.argv.slice(2), THINK = process.argv.includes("--think"), BASE = "http://127.0.0.1:8788", AT_ONCE = 8;
type Msg = { role: string; content: string };
async function chat(messages: Msg[]): Promise<string> {
  const r = await fetch(`${BASE}/chat/completions`, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer local" }, body: JSON.stringify({ model: "haiku", messages, max_tokens: 9000, ...(THINK ? {} : { reasoning: { enabled: false } }) }) });
  if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`); return ((await r.json()) as { choices: { message: { content: string } }[] }).choices[0].message.content;
}
export const cut = (t: string): string[] => t.replace(/\s+/g, " ").trim().replace(/\b(Mrs|Mr|Dr)\. /g, "$1.\u0001").split(/(?<=[.!?।]["”']?)\s+/).map((s) => s.replace(/\u0001/g, " ")).filter(Boolean);
const read = (t: string, script: string[]): { plan: Plan | null; gaps: string[] } => { try { const plan = firstJsonObject(t) as Plan; return { plan, gaps: check(plan, script) }; } catch (e) { return { plan: null, gaps: [`not readable as JSON: ${e instanceof Error ? e.message : e}`] }; } };

const ids = fs.readdirSync(from).filter((f) => f.endsWith(".txt")).map((f) => f.slice(0, -4)).filter((i) => !only || only.startsWith("--") || only.split(",").includes(i)).sort(); fs.mkdirSync(to, { recursive: true });
const result: Record<string, { first: string[]; after: string[]; sec: number; chars: number }> = {};
async function one(id: string) {
  const script = cut(fs.readFileSync(path.join(from, `${id}.txt`), "utf8")), t0 = Date.now(), messages: Msg[] = [{ role: "system", content: SYSTEM }, { role: "user", content: askFor(script) }];
  try {
    const a = await chat(messages), one = read(a, script), sec1 = (Date.now() - t0) / 1000; fs.writeFileSync(path.join(to, `${id}.first.json`), one.plan ? JSON.stringify(one.plan) : a); let best = one;
    const whole = one.plan && script.every((_, i) => one.plan!.scenes?.some((s) => Number(s.n) === i + 1));
    if (!whole) { const two = read(await chat(messages), script); if (two.plan && two.gaps.length <= one.gaps.length) best = two; }
    else if (one.gaps.length) { const b = await chat([...messages, { role: "assistant", content: a }, { role: "user", content: askAgain(one.gaps) }]); let two = one; try { const q = firstJsonObject(b) as Partial<Plan>, plan = one.plan ? patch(one.plan, q) : (q as Plan); two = { plan, gaps: check(plan, script) }; } catch { /* the first one stands */ } if (two.plan && two.gaps.length <= one.gaps.length) best = two; }
    if (best.plan) fs.writeFileSync(path.join(to, `${id}.json`), JSON.stringify(complete(best.plan, script)));
    result[id] = { first: one.gaps, after: best.gaps.filter((g) => !soft(g)), sec: Math.round((Date.now() - t0) / 1000), chars: a.length }; console.log(`${id}: gaps ${one.gaps.length} -> ${best.gaps.length}, first answer ${sec1.toFixed(0)} s, all ${result[id].sec} s, ${a.length} characters`);
  } catch (e) { console.log(`${id}: FAILED ${e instanceof Error ? e.message : e}`); }
}
async function main() { const q = [...ids]; await Promise.all(Array.from({ length: AT_ONCE }, async () => { for (let id = q.shift(); id; id = q.shift()) await one(id); })); fs.writeFileSync(path.join(to, "result.json"), JSON.stringify(result, null, 1)); const r = Object.values(result); console.log(`${r.length} of ${ids.length} plans; without gaps: ${r.filter((x) => !x.first.length).length} at first, ${r.filter((x) => !x.after.length).length} after one correction`); }
void main();
