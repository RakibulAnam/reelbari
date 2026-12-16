/**
 * Walks the paid flow through the app's own API on a fresh local demo account (the dev server must be running):
 * draft, approve (the reel is generated and CHARGED here), voices, a change request (version 2), voices,
 * choose which to keep, download both. Prints what was charged and what each step cost, and saves the timelines.
 *   npx tsx scripts/flow-test.ts <out-folder> <idea.txt> <style> [seconds] ["what to change"]
 */
import fs from "node:fs";
import path from "node:path";

const [out, ideaFile, template, seconds = "30", change = "শেষটা আরও মজার করো"] = process.argv.slice(2);
const BASE = "http://localhost:3000";
fs.mkdirSync(out, { recursive: true });
const log = (s: string) => { console.log(s); fs.appendFileSync(path.join(out, "flow.txt"), s + "\n"); };
type Marks = { llm: number; voice: number; cache?: number };
type Bill = { marks: Marks; total: number; google: number; router: number; rows: { role: string; usd: number }[] };

(async () => {
  const auth = await fetch(`${BASE}/api/demo/auth`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "signup", email: `${Date.now()}.flow@example.com`, password: `t-${Date.now()}-${Math.random().toString(36).slice(2)}`, name: "Flow Tester" }) });
  const cookie = (auth.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
  const h = { "content-type": "application/json", cookie };
  const post = async (p: string, body?: unknown) => {
    const t0 = Date.now();
    const r = await fetch(`${BASE}${p}`, { method: "POST", headers: h, body: body ? JSON.stringify(body) : undefined });
    const j = (await r.json().catch(() => ({}))) as Record<string, unknown>;
    return { status: r.status, j, s: ((Date.now() - t0) / 1000).toFixed(0) };
  };
  const usage = async (q: string) => (await (await fetch(`${BASE}/api/demo/usage?${q}`, { headers: h })).json()) as Bill;
  const marks = async () => (await usage("llm=999999999&voice=999999999&cache=999999999")).marks;
  const cost = async (label: string, m: Marks) => {
    const b = await usage(`llm=${m.llm}&voice=${m.voice}&cache=${m.cache ?? 0}`);
    log(`   ${label}: $${b.total.toFixed(4)} (Google $${b.google.toFixed(4)}, OpenRouter $${b.router.toFixed(4)}) ${b.rows.map((r) => `${r.role} ${r.usd.toFixed(4)}`).join(", ")}`);
  };

  let m = await marks();
  const g = await post("/api/generate", { topic: fs.readFileSync(ideaFile, "utf8").trim(), template, language: "bn", targetSeconds: Number(seconds) });
  const id = g.j.id as string;
  log(`draft: ${g.status} in ${g.s} s ${id ? "" : JSON.stringify(g.j).slice(0, 200)}`);
  await cost("script", m);
  if (!id) return;

  m = await marks();
  const a = await post(`/api/projects/${id}/approve`);
  log(`approve (generate): ${a.status} in ${a.s} s, charged: ${a.j.chargeType}, credits left: ${a.j.creditsLeft} ${a.j.error ?? ""}`);
  await cost("studio", m);
  if (a.status !== 200) return;

  m = await marks();
  const v1 = await post("/api/tts", { projectId: id });
  log(`voices v1: ${v1.status} in ${v1.s} s`);
  await cost("voices", m);
  fs.writeFileSync(path.join(out, "v1.timeline.json"), JSON.stringify(v1.j.timeline, null, 1));

  m = await marks();
  const r = await post(`/api/projects/${id}/regenerate`, { feedback: change });
  log(`regenerate ("${change}"): ${r.status} in ${r.s} s, scope: ${r.j.scope}, version ${r.j.version}, left: ${r.j.regenerationsLeft}, delete at: ${r.j.deleteAt} ${r.j.error ?? ""}`);
  await cost("regeneration", m);
  if (r.status === 200) {
    m = await marks();
    const v2 = await post("/api/tts", { projectId: id });
    log(`voices v2: ${v2.status} in ${v2.s} s`);
    await cost("voices for v2", m);
    fs.writeFileSync(path.join(out, "v2.timeline.json"), JSON.stringify(v2.j.timeline, null, 1));
    const k = await post(`/api/projects/${id}/version`, { keep: 2 });
    log(`keep version 2: ${k.status}, keep: ${k.j.keep}, versions: ${JSON.stringify((k.j.versions as { n: number }[] | undefined)?.map((x) => x.n))}`);
  }
  for (const n of [1, 2]) {
    const d = await post("/api/render", { projectId: id, version: n });
    log(`download v${n}: ${d.status} render ${String(d.j.renderId ?? "").slice(0, 8)} charge ${d.j.chargeType} watermark ${d.j.watermark} credits left ${d.j.creditsLeft} ${d.j.error ?? ""}`);
  }
  const again = await post(`/api/projects/${id}/approve`);
  log(`approve again (must not charge twice): ${again.status} ${JSON.stringify(again.j).slice(0, 120)}`);
})();
