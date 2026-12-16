/**
 * Makes the same script in every launched art style through the app's own API (the running dev server, demo
 * mode): write the draft, approve it (the scene coder animates code styles), voice it, then render with the
 * same render function the app's render job uses. Output: test-videos/<round>/<style>.mp4 and a notes file.
 *   npx tsx scripts/make-round.ts <round-folder> <script.txt> [styles...]
 */
import fs from "node:fs";
import path from "node:path";
import { renderTimelineToFile } from "../src/lib/render/remotion";
import { LAUNCH_TEMPLATES, SceneTimelineSchema } from "../src/remotion/schema";

const [round, scriptFile, ...only] = process.argv.slice(2);
const BASE = "http://localhost:3000";
const out = path.join("test-videos", round);
fs.mkdirSync(out, { recursive: true });
const topic = fs.readFileSync(scriptFile, "utf8").trim();
const styles = only.length ? only : [...LAUNCH_TEMPLATES];
const log = (s: string) => { console.log(s); fs.appendFileSync(path.join(out, "notes.txt"), s + "\n"); };

(async () => {
  const auth = await fetch(`${BASE}/api/demo/auth`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(process.env.ROUND_EMAIL ? { mode: "signup", email: `${Date.now()}.${process.env.ROUND_EMAIL}`, password: `t-${Date.now()}-${Math.random().toString(36).slice(2)}`, name: "Round Tester" } : { mode: "google" }) });
  if (!auth.ok) { console.log(`sign-in failed (${auth.status}) ${await auth.text()}`); return; }
  const cookie = (auth.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
  const h = { "content-type": "application/json", cookie };
  type Bill = { cachedTokens?: number; marks: { llm: number; voice: number; cache?: number }; rows: { role: string; model: string; calls: number; inTok: number; outTok: number; seconds: number; usd: number }[]; google: number; router: number; total: number; unpriced: string[] };
  const usage = async (m?: { llm: number; voice: number; cache?: number }): Promise<Bill | null> => { try { return (await (await fetch(`${BASE}/api/demo/usage${m ? `?llm=${m.llm}&voice=${m.voice}&cache=${m.cache ?? 0}` : "?llm=999999999&voice=999999999&cache=999999999"}`, { headers: h })).json()) as Bill; } catch { return null; } };
  for (const template of styles) {
    const t0 = Date.now();
    const before = (await usage())?.marks;
    try {
      const g = await fetch(`${BASE}/api/generate`, { method: "POST", headers: h, body: JSON.stringify({ topic, template, language: process.env.ROUND_LANG === "en" ? "en" : "bn", targetSeconds: Number(process.env.ROUND_SECONDS ?? 30) }) });
      const gd = (await g.json()) as { id?: string; error?: string; question?: string };
      if (!gd.id) { log(`${template}: draft failed (${g.status}) ${gd.error ?? gd.question ?? ""}`); continue; }
      // a sample draft (the AI writer was down) is not what was asked for: do not make a video of it
      const draft = (await (await fetch(`${BASE}/api/projects/${gd.id}`, { headers: h })).json().catch(() => ({}))) as { timeline?: { writer?: string }; project?: { timeline?: { writer?: string } } };
      if ((draft.timeline ?? draft.project?.timeline)?.writer === "fallback") { log(`${template}: the AI writer was down, got a sample draft; skipped`); continue; }
      const a = await fetch(`${BASE}/api/projects/${gd.id}/approve`, { method: "POST", headers: h });
      if (!a.ok) { log(`${template}: approve failed (${a.status}) ${await a.text()}`); continue; }
      const v = await fetch(`${BASE}/api/tts`, { method: "POST", headers: h, body: JSON.stringify({ projectId: gd.id }) });
      const vd = (await v.json()) as { timeline?: unknown; error?: string };
      if (!vd.timeline) { log(`${template}: voice failed (${v.status}) ${vd.error ?? ""}`); continue; }
      const timeline = SceneTimelineSchema.parse(vd.timeline);
      fs.writeFileSync(path.join(out, `${template}.timeline.json`), JSON.stringify(timeline, null, 1));
      // what this reel cost, measured on the server: every model call and every voice call, priced
      const b = before ? await usage(before) : null;
      if (b) {
        fs.writeFileSync(path.join(out, `${template}.cost.json`), JSON.stringify(b, null, 1));
        log(`${template} COST $${b.total.toFixed(4)} (Google $${b.google.toFixed(4)}, OpenRouter $${b.router.toFixed(4)}; ${b.cachedTokens ?? 0} input tokens read from cache)${b.unpriced.length ? ` unpriced models: ${b.unpriced.join(", ")}` : ""}`);
        for (const r of b.rows) log(`   ${r.role.padEnd(14)} ${r.model.padEnd(30)} x${String(r.calls).padStart(2)}  in ${String(r.inTok).padStart(6)}  out ${String(r.outTok).padStart(6)}  ${r.seconds.toFixed(1).padStart(6)} s  $${r.usd.toFixed(4)}`);
      }
      await renderTimelineToFile({ timeline, watermark: false, maxDurationSec: null, outputPath: path.join(out, `${template}.mp4`) });
      const coded = timeline.scenes.filter((s) => s.code).length;
      const voiced = timeline.scenes.filter((s) => s.audioUrl && !s.audioUrl.includes("silence")).length;
      log(`${template}: done in ${Math.round((Date.now() - t0) / 1000)} s; ${timeline.scenes.length} scenes, ${coded} animated from code, ${voiced} voiced; format ${timeline.production?.format ?? "?"}, kept words: ${timeline.production?.keepWords ?? "?"}`);
    } catch (e) {
      log(`${template}: error ${e instanceof Error ? e.message : e}`);
    }
  }
  log("round finished");
})();
