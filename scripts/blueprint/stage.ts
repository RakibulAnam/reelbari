/**
 * Stages a draft from a saved blueprint, through the real studio, without the dev server.
 *   BLUEPRINT=on npx tsx --conditions=react-server scripts/blueprint/stage.ts <timeline.json> <script.txt> <plan.json> <out.timeline.json> [--ai]
 * Without --ai every other role works in code (seconds, plainer people); with it they ask the local proxy.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
process.env.FRESHNESS_FILE ??= path.join(os.tmpdir(), `bp-fresh-${process.pid}.json`); process.env.LLM_TIMEOUT_SCALE ??= "4"; process.env.BLUEPRINT ??= "on";
import { SceneTimelineSchema, type SceneTimeline } from "../../src/remotion/schema";
import type { Caller } from "../../src/lib/studio/ask";
const [tl, txt, plan, out] = process.argv.slice(2), AI = process.argv.includes("--ai");
const call: Caller = Object.assign(async (role: string, req: { messages: { role: string; content: string }[]; maxTokens: number; think?: false }) => {
  if (role === "story") return fs.readFileSync(plan, "utf8"); if (!AI) throw new Error("no AI here");
  const r = await fetch("http://127.0.0.1:8788/chat/completions", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer local" }, body: JSON.stringify({ model: "haiku", messages: req.messages, max_tokens: req.maxTokens, ...(req.think === false ? { reasoning: { enabled: false } } : {}) }) }); if (!r.ok) throw new Error(`${r.status}`); return ((await r.json()) as { choices: { message: { content: string } }[] }).choices[0].message.content;
}) as Caller;
async function main() {
  const { runStudio } = await import("../../src/lib/studio"), t = JSON.parse(fs.readFileSync(tl, "utf8")) as SceneTimeline & Record<string, unknown>; for (const k of ["staging", "story", "builds", "brief", "gaps"]) delete t[k];
  const r = await runStudio(t, call, { source: fs.readFileSync(txt, "utf8") }); fs.writeFileSync(out, JSON.stringify(SceneTimelineSchema.parse(r.timeline))); const st = (r.timeline as { story?: { told?: unknown; cast: { id: string }[] } }).story;
  console.log(`${path.basename(out)}: ok ${r.ok}, ${r.timeline.scenes.length} scenes, ${st?.told ? "FROM THE BLUEPRINT" : "THE OLD WAY"}, cast ${st?.cast.map((c) => c.id).join(" ")} | ${r.notes.filter((n) => /blueprint|staged as|fault|C\d+/.test(n)).slice(0, 8).join(" | ").slice(0, 700)}`);
}
void main();
