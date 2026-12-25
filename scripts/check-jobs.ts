/**
 * Background jobs, voice day limits, credits of device videos, prices by date (no network, no AI, its own folder):
 *   npm run check:jobs
 * Gemini is played by a stub that counts requests; the demo store lives in a temporary folder. The database side is
 * run against a stand-in for Supabase's API; the SQL itself is only compared with its migration, never run here.
 */
import fs from "node:fs";
import { registerHooks } from "node:module";
import os from "node:os";
import path from "node:path";

// the server modules mark themselves "server-only", which only Next understands: an empty module here (the react-server
// condition would do too, but the reel engine these modules reach needs the whole of React)
registerHooks({ resolve: (id, ctx, next) => (id === "server-only" ? { url: "data:text/javascript,", shortCircuit: true } : next(id, ctx)) });

const ROOT = process.cwd(), DIR = fs.mkdtempSync(path.join(os.tmpdir(), "check-jobs-"));
fs.symlinkSync(path.join(ROOT, "node_modules"), path.join(DIR, "node_modules"));
const TL = fs.readFileSync(path.join(ROOT, "scripts/fixtures/kite-reel.timeline.json"), "utf8");
process.chdir(DIR);
Object.assign(process.env, { DEMO_MODE: "1", GEMINI_API_KEY: "stub", LLM_API_KEY: "", NEXT_PUBLIC_APP_URL: "http://localhost:3999", RENDER_CONCURRENCY: "0", JOB_CONCURRENCY: "1", VOICE_TOGETHER: "" });

let passed = 0, failed = 0;
const ok = (name: string, pass: unknown, more: unknown = "") => { if (pass) passed++; else failed++; console.log(`${pass ? "ok  " : "FAIL"} ${name}${more !== "" && !pass ? `: ${JSON.stringify(more)}` : ""}`); };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** the free reel: a 30 s story keeps its ending even when its voices run slow; a longer story stops at 30 s */
async function freeLength() {
  const { computeTimelineMeta, trialCapSec, TRIAL_MAX_SEC } = await import("../src/remotion/meta"), { FREE_TRIAL } = await import("../src/lib/plans");
  const t = JSON.parse(TL), scene = t.scenes[0];
  const reel = (planned: number, voiced: number) => ({ ...t, fps: 30, script: { title: "t", sections: [{ start: 0, end: planned, name: "n", items: [] }] }, scenes: Array.from({ length: 6 }, () => ({ ...scene, durationSec: voiced / 6, audioDurationSec: undefined, audioUrl: undefined })) });
  const sec = (r: ReturnType<typeof reel>, cap: number | null) => computeTimelineMeta(r, cap).durationInFrames / 30;
  ok("the free reel's length says the same thing everywhere", FREE_TRIAL.maxSeconds === TRIAL_MAX_SEC && TRIAL_MAX_SEC === 30);
  const slow = reel(30, 38), long = reel(70, 72);
  ok("a 30 s free story voiced at 38 s plays to its end", sec(slow, trialCapSec(slow)) === sec(slow, null) && sec(slow, null) >= 38, sec(slow, trialCapSec(slow)));
  ok("a 70 s story on a free reel stops at 30 s", sec(long, trialCapSec(long)) === 30, sec(long, trialCapSec(long)));
}

/** a mono 24 kHz recording: tones of these lengths with these pauses between them */
function tones(parts: [sec: number, pauseAfter: number][]): Buffer {
  const rate = 24000, n = Math.round(parts.reduce((s, [a, b]) => s + a + b, 0.2) * rate), b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40);
  let i = Math.round(0.1 * rate);
  for (const [sec, pause] of parts) { for (const end = i + sec * rate; i < end; i++) b.writeInt16LE(Math.round(Math.sin(i / 9) * 9000), 44 + i * 2); i += Math.round(pause * rate); }
  return b;
}

// ── the stub ──
const asked = { main: 0, lite: 0, design: 0 };
/** the stand-in for Supabase: every request, and what it answers */
let supabase: ((method: string, path: string, q: URLSearchParams, body: Record<string, unknown> | null) => Response) | null = null;
let mode: "fine" | "main-out" | "all-out" | "after-two" = "fine";
const DAY = { error: { code: 429, status: "RESOURCE_EXHAUSTED", message: "You exceeded your current quota", details: [{ "@type": "type.googleapis.com/google.rpc.QuotaFailure", violations: [{ quotaId: "GenerateRequestsPerDayPerProjectPerModel" }] }] } };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
  const u = String(url instanceof Request ? url.url : url);
  if (supabase && u.startsWith("http://supabase.test/rest/v1/")) { const at = new URL(u); return supabase(init?.method ?? "GET", at.pathname.slice("/rest/v1/".length), at.searchParams, init?.body ? JSON.parse(String(init.body)) : null); }
  if (/\/voices/.test(u)) { asked.design++; return json(200, { id: `voice-${asked.design}` }); }
  if (/\/interactions/.test(u)) {
    const lite = /lite/.test(String(init?.body));
    if (lite) asked.lite++; else asked.main++;
    if (mode === "all-out" || (mode === "main-out" && !lite) || (mode === "after-two" && asked.main + asked.lite > 2)) return json(429, DAY);
    return json(200, { status: "completed", steps: [{ type: "model_output", content: [{ type: "audio", data: tones([[1.2, 0]]).toString("base64") }] }] });
  }
  throw new Error(`no network in this check: ${u.slice(0, 80)}`);
}) as typeof fetch;

async function main() {
  await freeLength();
  const { isDayLimit, nextQuotaDay, VoiceDayLimit } = await import("../src/lib/voice/gemini");
  const { addJob, claimJob, latestJob, saveJob } = await import("../src/lib/jobs/store");
  const { kickJobs } = await import("../src/lib/jobs/run");
  const { giveBack } = await import("../src/lib/jobs/reel");
  const { read, tx, newId, now } = await import("../src/lib/demo/store");
  const { chargeDemoReel } = await import("../src/lib/demo/api");
  const { demoRepo } = await import("../src/lib/demo/device");
  const { splitLines } = await import("../src/lib/voice/together");
  const { wavDurationSec } = await import("../src/lib/voice/wav");
  const { bitrateFor, leftBn, pieces, quickRung, restFor, testWindows } = await import("../src/lib/render/device/plan");
  const { JAN_2027, llmCost, voiceCost } = await import("../src/lib/cost");
  const { pruneLegacySounds } = await import("../src/lib/sound/bank");
  const out = (globalThis as { __voiceDayOut?: Map<string, number> }).__voiceDayOut!;

  const timeline = JSON.parse(TL) as { scenes: { audioUrl: string | null; audioDurationSec: number | null; words: unknown; voiceover: string }[]; soundMix?: unknown };
  for (const s of timeline.scenes) { s.audioUrl = null; s.audioDurationSec = null; s.words = null; }
  delete timeline.soundMix;
  // the voices are Gemini's here, not the free presets this reel was made with
  for (const c of ((timeline as { staging?: { cast?: { voice?: unknown }[] } }).staging?.cast ?? [])) delete c.voice;
  const lines = timeline.scenes.filter((s) => s.voiceover.trim()).length;
  const user = (credits: number) => { const id = newId(); tx((db) => db.profiles.push({ id, email: `${id}@example.com`, full_name: "Check", plan: "creator", credits, free_trial_used: true })); return id; };
  const reel = (userId: string, stage: "script" | "approved", tl: unknown = timeline) => {
    const id = newId(), t = now();
    tx((db) => db.projects.push({ id, user_id: userId, title: "x", prompt: "x", template: "rubberHose", aspect_ratio: "9:16", language: "bn", timeline: tl, stage, versions: stage === "approved" ? [{ n: 1, timeline: tl, feedback: null, created_at: t }] : [], keep: null, charge: null, created_at: t, updated_at: t }));
    return id;
  };
  const project = (id: string) => read((db) => db.projects.find((p) => p.id === id)!);
  const credits = (id: string) => read((db) => db.profiles.find((p) => p.id === id)!.credits);
  const until = async (u: string, p: string, want: string[]) => { for (let i = 0; i < 300; i++) { const j = await latestJob(u, p); if (j && want.includes(j.status)) return j; await sleep(200); } return latestJob(u, p); };

  // ── the day limit ──
  ok("a daily 429 is told from a per-minute one", isDayLimit(DAY) && !isDayLimit({ error: { message: "quota", details: [{ violations: [{ quotaId: "GenerateRequestsPerMinutePerProjectPerModel" }] }] } }));
  ok("the day starts over at midnight in California (winter)", nextQuotaDay(Date.parse("2026-12-22T20:00:00Z")) === Date.parse("2026-12-23T08:05:00Z"), new Date(nextQuotaDay(Date.parse("2026-12-22T20:00:00Z"))));
  ok("and in summer", nextQuotaDay(Date.parse("2027-07-01T06:30:00Z")) === Date.parse("2027-07-01T07:05:00Z"));

  const u = user(3);
  mode = "main-out";
  const a = reel(u, "approved");
  await addJob(u, a, "voice"); void kickJobs();
  let j = await until(u, a, ["done", "failed", "waiting"]);
  const voiced = (id: string) => (project(id).timeline as typeof timeline).scenes.filter((s) => s.audioUrl?.endsWith(".wav")).length;
  ok("the first model's day is over: the second one records every line", j?.status === "done" && voiced(a) === lines && asked.lite === lines, { j: j?.status, voiced: voiced(a), asked });
  ok("the first model is not asked again and again", asked.main <= 3, asked);
  ok("the version gets the voices too", JSON.stringify(project(a).versions![0].timeline) === JSON.stringify(project(a).timeline));

  out.clear(); Object.assign(asked, { main: 0, lite: 0 }); mode = "after-two";
  const b = reel(u, "approved");
  await addJob(u, b, "voice"); void kickJobs();
  j = await until(u, b, ["done", "failed", "waiting"]);
  const kept = Object.keys(j?.data.lines ?? {}).length;
  ok("both days over: the job waits for the new day and keeps what is recorded", j?.status === "waiting" && kept === 2 && Date.parse(j.run_after) > Date.now() && (j.data.silentLines ?? 0) === 0, { s: j?.status, kept });
  const before = asked.main + asked.lite;
  await kickJobs(); await sleep(500);
  ok("nothing is asked while it waits", asked.main + asked.lite === before);
  // the new day
  out.clear(); Object.assign(asked, { main: 0, lite: 0 }); mode = "fine";
  const store = path.join(DIR, ".demo", "jobs.json"), all = JSON.parse(fs.readFileSync(store, "utf8"));
  for (const x of all) if (x.id === j!.id) x.run_after = new Date(Date.now() - 1000).toISOString();
  fs.writeFileSync(store, JSON.stringify(all));
  void kickJobs();
  j = await until(u, b, ["done", "failed"]);
  ok("the new day records only the lines that were left", j?.status === "done" && voiced(b) === lines && asked.main === lines - 2, { s: j?.status, voiced: voiced(b), asked, lines });

  // ── a restart ──
  Object.assign(asked, { main: 0, lite: 0 });
  const c = reel(u, "approved"), jc = await addJob(u, c, "voice");
  ok("a second press finds the first job", (await addJob(u, c, "voice")).id === jc.id);
  const dead = await claimJob("a-server-that-died");
  ok("a claimed job is not the caller's to write once another has it", dead?.id === jc.id && !(await saveJob(jc.id, "somebody-else", { progress: 1 })));
  void kickJobs();
  j = await until(u, c, ["done", "failed"]);
  ok("a job of a server that died is taken up and finished", j?.status === "done" && voiced(c) === lines, j?.status);

  // ── making it again: a job like the first make (no writer here, so the change is one of camera and movement) ──
  const { makeVersion, regenerateReel, reelVersions } = await import("../src/lib/reels");
  const g = reel(u, "approved"), ask = await regenerateReel(u, g, "closer camera, let them run more");
  ok("a change is a job, and the request ends at once", ask.kind === "again" && ask.status === "queued" && project(g).versions!.length === 1);
  ok("asked twice, or in a second tab: the same job", (await regenerateReel(u, g, "something else entirely")).id === ask.id);
  void kickJobs();
  j = await until(u, g, ["done", "failed"]);
  const vs = project(g).versions!;
  ok("the new version is made with nobody watching, voices and all", j?.status === "done" && j.data.version === 2 && vs.length === 2 && vs[1].feedback === "closer camera, let them run more" && voiced(g) === lines, { s: j?.status, e: j?.error, n: vs.length, v: voiced(g) });
  ok("the first version is untouched, and one change is left", JSON.stringify(vs[0].timeline) === JSON.stringify(timeline) && (await reelVersions(u, g)).regenerationsLeft === 1);
  ok("a job taken up again after a restart does not make a second one", (await makeVersion(j!, async () => undefined)).version === 2 && project(g).versions!.length === 2);
  const broken = reel(u, "approved", { nonsense: true });
  await regenerateReel(u, broken, "closer camera please"); void kickJobs();
  j = await until(u, broken, ["done", "failed"]);
  ok("a change that fails is not counted, and nothing is given back that was not taken", j?.status === "failed" && !j.data.refunded && project(broken).versions!.length === 1 && credits(u) === 3, { s: j?.status, r: j?.data.refunded });
  ok("a script that is not a reel yet cannot be made again", await regenerateReel(u, reel(u, "script"), "closer camera please").then(() => false, (e: { status?: number }) => e.status === 409));

  // ── credits ──
  const bad = reel(u, "script", { nonsense: true });
  ok("making a reel takes one credit", chargeDemoReel(u, bad).creditsLeft === 2 && credits(u) === 2);
  ok("pressing twice takes it once", chargeDemoReel(u, bad).creditsLeft === 2);
  await addJob(u, bad, "make"); void kickJobs();
  j = await until(u, bad, ["failed", "done"]);
  ok("a reel that cannot be made gives the credit back", j?.status === "failed" && j.data.refunded === true && credits(u) === 3 && !project(bad).charge, { s: j?.status, c: credits(u) });
  ok("and never twice", !(await giveBack({ user_id: u, project_id: bad })) && credits(u) === 3);

  const device = (p: string) => { const id = newId(); tx((db) => db.renders.push({ id, project_id: p, user_id: u, template: "rubberHose", charge_type: "credit", watermark: false, version: 1, device: { progress: 0, tries: 0 }, created_at: now() })); return id; };
  const outcomes: string[] = [];
  for (let k = 0; k < 3; k++) {
    const p = reel(u, "approved"); chargeDemoReel(u, p);
    const r = device(p), three = [await demoRepo.fail(u, r, "x", true, 3), await demoRepo.fail(u, r, "x", true, 3), await demoRepo.fail(u, r, "x", true, 3)];
    outcomes.push(three.join(","));
  }
  ok("a device that fails three times gets the credit back, twice a month; then the reel is held", outcomes.join(" ") === "retry,retry,refunded retry,retry,refunded retry,retry,held" && credits(u) === 2, outcomes);
  const p4 = reel(u, "approved"); chargeDemoReel(u, p4);
  const r4 = device(p4);
  ok("nothing is given back while our server can still make it", [await demoRepo.fail(u, r4, "x", false, 3), await demoRepo.fail(u, r4, "x", false, 3), await demoRepo.fail(u, r4, "x", false, 3), await demoRepo.fail(u, r4, "x", false, 3)].every((x) => x === "retry") && credits(u) === 1);

  // ── the free reel, and a reel that fails through our fault ──
  const { allowBuild } = await import("../src/lib/usage");
  const says = (p: Promise<unknown>) => p.then(() => 200, (e: { status?: number }) => e.status ?? 500);
  const free = (() => { const id = newId(); tx((db) => db.profiles.push({ id, email: `${id}@example.com`, full_name: "Free", plan: "free", credits: 0, free_trial_used: false })); return id; })();
  const unused = () => !read((db) => db.profiles.find((p) => p.id === free)!.free_trial_used);
  const tries: string[] = [];
  for (let k = 0; k < 4; k++) {
    const may = await says(allowBuild(free));
    if (may !== 200) { tries.push(String(may)); break; }
    const p = reel(free, "script", { nonsense: true }), paid = chargeDemoReel(free, p).type;
    await addJob(free, p, "make"); void kickJobs();
    const end = await until(free, p, ["failed", "done"]);
    tries.push(`${paid}:${end?.data.refunded}:${unused()}`);
  }
  ok("a free reel that failed through our fault can be made again the same day, three times", tries.join(" ") === "trial:true:true trial:true:true trial:true:true 429", tries);
  const rich = user(10);
  for (let k = 0; k < 9; k++) { await allowBuild(rich); chargeDemoReel(rich, reel(rich, "script")); }
  ok("ten credits make ten reels in a day", (await says(allowBuild(rich))) === 200 && credits(rich) === 1);

  const freeReel = reel(free, "approved"); chargeDemoReel(free, freeReel);
  const fr = newId(); tx((db) => db.renders.push({ id: fr, project_id: freeReel, user_id: free, template: "rubberHose", charge_type: "trial", watermark: true, version: 1, device: { progress: 0, tries: 0 }, created_at: now() }));
  const freeOut = [await demoRepo.fail(free, fr, "x", true, 3), await demoRepo.fail(free, fr, "x", true, 3), await demoRepo.fail(free, fr, "x", true, 3)].join();
  ok("a free reel is not given back on a device's word: it stays for another device", freeOut === "retry,retry,held" && !unused() && !!project(freeReel).charge, freeOut);
  const { deviceTell } = await import("../src/lib/render/device/server");
  const payer = user(1), p6 = reel(payer, "approved"); chargeDemoReel(payer, p6);
  const r6 = device(p6); tx((db) => { db.renders.find((r) => r.id === r6)!.user_id = payer; });
  const told = [1, 2, 3].map(() => () => deviceTell(payer, r6, { do: "failed", detail: "cannot: slow" })), got: unknown[] = [];
  for (const t of told) got.push((await t()).outcome, credits(payer));
  ok("a device that is too slow counts as a try: the credit comes back at the third, not before", got.join() === "retry,0,retry,0,refunded,1", got);
  // `u` had its two refunds above: deleting those reels must not bring them back
  tx((db) => { const mine = db.projects.filter((p) => p.user_id === u && !p.charge).map((p) => p.id); db.projects = db.projects.filter((p) => !mine.includes(p.id)); db.renders = db.renders.filter((r) => !mine.includes(r.project_id)); });
  const p5 = reel(u, "approved"); chargeDemoReel(u, p5); const r5 = device(p5);
  await demoRepo.fail(u, r5, "x", true, 3); await demoRepo.fail(u, r5, "x", true, 3);
  ok("deleting the reels does not start the two refunds over", (await demoRepo.fail(u, r5, "x", true, 3)) === "held");

  // ── a reel deleted under its job ──
  const { dropDemoJobs } = await import("../src/lib/jobs/store");
  const del = reel(rich, "script"), jd = await addJob(rich, del, "make");
  ok("a reel is not deleted while a job is at work on it", !dropDemoJobs(del) && (await latestJob(rich, del))?.id === jd.id);
  tx((db) => { db.projects = db.projects.filter((p) => p.id !== del); });
  void kickJobs();
  j = await until(rich, del, ["failed", "done"]);
  ok("the job of a reel that is gone ends", j?.status === "failed" && j.attempts === 1 && !j.data.refunded, { s: j?.status, a: j?.attempts });
  ok("then its jobs go with it", dropDemoJobs(del) && !(await latestJob(rich, del)));

  // ── version numbers ──
  const { settle, timelineOf, versionsMade, versionsView } = await import("../src/lib/versions");
  const { settleDemoProject } = await import("../src/lib/demo/api");
  const old3 = [1, 2, 3].map((n) => ({ n, timeline: { v: n }, feedback: null, created_at: new Date(Date.now() - (31 - n) * 3600_000).toISOString() }));
  const settled = settle({ versions: old3, keep: 1 }).next;
  ok("a version number is never given twice, and the two changes do not start over", settled.versions?.length === 1 && versionsMade(settled) === 3 && versionsView(settled).regenerationsLeft === 0);
  ok("a deleted version's video is never made from another one", timelineOf({ timeline: 1, versions: settled.versions }, 2) === null && timelineOf({ timeline: 1, versions: [] }, 1) === 1);
  const sp = reel(u, "approved"); tx((db) => { Object.assign(db.projects.find((p) => p.id === sp)!, { versions: old3, keep: 1 }); });
  const sr: string[] = [1, 2, 3].map((n) => { const id = device(sp); tx((db) => { db.renders.find((r) => r.id === id)!.version = n; }); return id; });
  settleDemoProject(sp);
  ok("the deleted versions' renders go, the kept one's stays", read((db) => db.renders.filter((r) => sr.includes(r.id)).map((r) => r.version).join()) === "1" && project(sp).versions_made === 3);

  // ── the database side, against the stand-in ──
  Object.assign(process.env, { DEMO_MODE: "", NEXT_PUBLIC_SUPABASE_URL: "http://supabase.test", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-stub", SUPABASE_SERVICE_ROLE_KEY: "service-stub" });
  const { isDemo } = await import("../src/lib/demo");
  const row = (x: unknown, status = 200) => json(status, x);
  const live = async (projects: () => Response) => {
    const seen: string[] = [], job: Record<string, unknown> = { id: newId(), user_id: u, project_id: newId(), kind: "make", status: "queued", step: "", progress: 0, data: {}, attempts: 0 };
    let claimed = false;
    supabase = (method, at, _q, body) => {
      if (at === "rpc/claim_job") { if (claimed) return row([]); claimed = true; return row([{ ...job, status: "running", attempts: 1 }]); }
      if (at === "jobs") { if (body?.status) seen.push(`job ${body.status}`); return row([{ id: job.id }]); }
      if (at === "projects") { seen.push("read"); return projects(); }
      if (at === "rpc/refund_reel") { seen.push("refund"); return row(true); }
      return row([]);
    };
    await kickJobs(); await sleep(600);
    return seen.join();
  };
  ok("the stand-in is used", !isDemo());
  const blip = await live(() => row({ code: "57014", message: "canceling statement due to statement timeout" }, 400));
  ok("a read that failed is not a reel that is gone: the job is tried again, nothing is given back", blip === "read,job queued", blip);
  const lost = await live(() => row([]));
  ok("a reel that is really gone ends the job", lost.endsWith("job failed") && !lost.includes("refund"), lost);
  const { settleProject } = await import("../src/lib/reels");
  const calls: string[] = [];
  supabase = (method, at, q, body) => {
    if (at === "projects" && method === "GET") return row([{ id: sp, user_id: u, prompt: "", timeline: {}, stage: "approved", versions: old3, keep: 1, charge: null, versions_made: 0, updated_at: "T" }]);
    calls.push(`${method} ${at} ${decodeURIComponent(q.toString())} ${body ? JSON.stringify({ made: body.versions_made, status: body.status }) : ""}`);
    return row([{ id: sp }]);
  };
  const lived = await settleProject(u, sp);
  ok("in the database too: the count is kept and the deleted versions' renders are found by number", lived.versions_made === 3 && lived.versions?.length === 1 && /^PATCH projects .*updated_at=eq\.T.*"made":3/.test(calls[0]) && calls.some((x) => /^PATCH renders .*version=in\.\(2,3\).*status=eq\.done.*"expired"/.test(x)) && calls.some((x) => /^DELETE renders .*version=in\.\(2,3\)/.test(x)), calls);
  supabase = null;
  process.env.DEMO_MODE = "1";

  // ── the SQL: schema.sql and the newest migration say the same, and every style can be stored ──
  const sql = (f: string) => fs.readFileSync(path.join(ROOT, "supabase", f), "utf8"), schema = sql("schema.sql"), mig = sql("migrations/20261223020000_one_charge_per_reel.sql");
  const body = (text: string, name: string) => { const i = text.lastIndexOf(`create or replace function public.${name}(`); return i < 0 ? null : text.slice(i, text.indexOf("\n$$;", i)); };
  const apart = ["charge_reel", "refund_reel", "start_render", "refund_render", "fail_device_render", "delete_project"].filter((n) => !body(schema, n) || body(schema, n) !== body(mig, n));
  ok("schema.sql and its migration have the same functions", !apart.length, apart);
  const { TEMPLATE_IDS } = await import("../src/remotion/schema");
  ok("the database takes every art style", TEMPLATE_IDS.every((t) => schema.split(`'${t}'`).length >= 3 && mig.includes(`'${t}'`)), TEMPLATE_IDS.filter((t) => !mig.includes(`'${t}'`)));
  const lists = schema.match(/add constraint renders_status_check\s+check \(([^;]+)\);/g) ?? [];
  ok("schema.sql can be run again on a database with device renders", lists.length === 1 && lists[0].includes("'device'") && lists[0].includes("'expired'"), lists);

  // ── lines asked for together ──
  const texts = ["একটা ছোট্ট গ্রামে থাকত রহিম", "সে রোজ ঘুড়ি ওড়াত মাঠে গিয়ে", "একদিন ঘুড়ি কেটে গেল"];
  const cut = splitLines([tones([[2, 0.6], [2.1, 0.5], [1.4, 0]])], texts);
  ok("one recording is cut into its lines", cut?.length === 3 && cut.every((x, i) => Math.abs(wavDurationSec(x) - [2, 2.1, 1.4][i]) < 0.35), cut?.map(wavDurationSec));
  ok("a cut that is not certain is refused", splitLines([tones([[2, 0.1], [2.1, 0.1], [1.4, 0]])], texts) === null && splitLines([tones([[0.3, 0.6], [4.9, 0.5], [0.3, 0]])], texts) === null);
  ok("a limit is an error of its own", new VoiceDayLimit(1).until === 1);

  // ── device plan ──
  const ps = pieces(1000, 30);
  ok("the pieces cover every frame once", ps[0][0] === 0 && ps.at(-1)![1] === 999 && ps.every((x, i) => !i || x[0] === ps[i - 1][1] + 1), ps);
  ok("a tiny tail joins the piece before", pieces(250, 30).length === 1 && pieces(30, 30).length === 1);
  { const w = testWindows([{ frames: 60, weight: 1, place: "a" }, { frames: 90, weight: 5, place: "b" }], 150); ok("the test windows lie inside the reel, on the busiest shot and on a cut", w.busy[0] >= 60 && w.busy[1] < 150 && w.cut[0] < 60 && w.cut[1] >= 60 && testWindows([{ frames: 10, weight: 1, place: "a" }], 10).busy[1] <= 9); }
  ok("a 70 s reel fits the 50 MB limit", (bitrateFor(70, 1080, 50) + 192_000) * 70 / 8 < 50 * 1024 * 1024 * 0.86 && bitrateFor(20, 1080, 50) === 8_000_000);
  ok("a quicker way is one that saves a third, the lightest when none is quick enough", quickRung(6, [600, 600, 600, 300, 200], [0, 3, 4]) === 3 && quickRung(20, [600, 600, 600, 300, 200], [0, 3, 4]) === 4 && quickRung(20, [600, 600, 600, 550, 500], [0, 3, 4]) === null);
  {
    const hot = (probe: number[], rests: { ms: number; at: number }[] = [], drawing = 600_000) => restFor({ probe, rests, drawing });
    ok("a hot phone rests, longer when that did not help, and at last goes on as it is", hot([10, 11, 12]) === 0 && hot([10, 16]) === 20_000 && hot([10, 16, 16], [{ ms: 20_000, at: 16 }]) === 45_000 && hot([10, 16, 12, 17], [{ ms: 20_000, at: 25 }]) === 20_000 && hot([10, 16, 16], [{ ms: 90_000, at: 16 }]) === 0 && hot([10, 40], [{ ms: 90_000, at: 41 }], 10_000) === 0);
  }
  ok("the time left is said in Bangla", leftBn(61_000) === "প্রায় ২ মিনিট বাকি" && leftBn(3000) === "আর কয়েক সেকেন্ড");

  {
    const { firstRung, judge, paceOf } = await import("../src/lib/render/device/watch"), { rangeOf, takesBn, takesEn, takesMs } = await import("../src/lib/render/device/plan");
    ok("the preview begins in the middle, lower on a weak phone, by its own figure once that is known", firstRung([0, 3, 4], {}) === 3 && firstRung([0, 2, 3, 4], { cores: 2 }) === 4 && firstRung([0, 3, 4], { work: 9 }) === 4 && firstRung([0, 3, 4], { work: 0.4 }) === 0);
    ok("what is drawn unseen says up, stay or down", judge([5, 6, 5], 30) === "room" && judge([15, 16, 17], 30) === "good" && judge([40, 40, 45], 30) === "poor");
    /** plays so many seconds, a frame every `ms` (a cut that takes 300 ms every three seconds): when it went down */
    const play = (p: ReturnType<typeof paceOf>, ms: number, sec: number, cuts = false) => { let t = 0, cut = 3000; const down: number[] = []; p.restart(0); while (t < sec * 1000) { t += cuts && t > cut ? ((cut += 3000), 300) : ms; if (p.frame(t)) down.push(t); } return down; };
    const a = paceOf([0, 3, 4], 3, 30), b = paceOf([0, 3, 4], 3, 30), c = paceOf([0, 3, 4], 3, 30), d = paceOf([0, 3, 4], 0, 30);
    ok("a stutter goes down within two seconds, and only as far as there are steps", (play(a, 70, 6)[0] ?? 9e9) < 2000 && a.rung() === 4 && !a.rest(), a.rung());
    ok("cuts that build a set are no stutter", !play(b, 1000 / 30, 20, true).length && b.rung() === 3);
    ok("a calm preview goes up when it pauses, and not again to a step that stuttered", !play(c, 1000 / 30, 6).length && c.rest() && c.rung() === 0 && play(d, 60, 3).length > 0 && (play(d, 1000 / 30, 6), !d.rest()), [c.rung(), d.rung()]);
    ok("how long it takes is said before the start", rangeOf(70)[0] === 1 && rangeOf(70)[1] > rangeOf(30)[1] && takesBn(130_000) === "প্রায় ৩ মিনিট" && takesEn(41_000) === "about 50 seconds" && takesMs(2, 20, 400_000) === 40_000 + 3000 + 25_000);
  }

  // ── prices ──
  const say = { kind: "speak" as const, model: "gemini-3.8-flash-tts", chars: 1, seconds: 10, ms: 1, ok: true };
  ok("prices double on 1 January 2027 and not before", Math.abs(voiceCost(say, JAN_2027 - 1) - 0.00225) < 1e-9 && Math.abs(voiceCost(say, JAN_2027) - 0.0045) < 1e-9 && llmCost({ role: "x", model: "gemini-3.8-flash", inTok: 1e6, outTok: 1e6, ms: 1 }, JAN_2027) === 9);

  // ── the old sound folder ──
  const old = path.join(DIR, "sounds"); fs.mkdirSync(old);
  for (let i = 0; i < 6; i++) { const f = path.join(old, `s${i}.wav`); fs.writeFileSync(f, Buffer.alloc(1024 * 1024)); const t = Date.now() / 1000 - 86_400 * (10 - i); fs.utimesSync(f, t, t); }
  ok("without a cap no file is touched", (await pruneLegacySounds(old, undefined)) === null && fs.readdirSync(old).length === 6);
  await pruneLegacySounds(old, "3");
  ok("with a cap the oldest go first", fs.readdirSync(old).sort().join() === "s3.wav,s4.wav,s5.wav", fs.readdirSync(old));
}
main().catch((e) => { console.error(e); failed++; }).finally(() => { process.chdir(ROOT); fs.rmSync(DIR, { recursive: true, force: true }); console.log(`check:jobs ${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0); });
