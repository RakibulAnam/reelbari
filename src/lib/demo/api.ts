import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { checkEdit } from "../director";
import { env } from "../env";
import { writeDraft } from "../drafting";
import { directStage, generateTimeline } from "../llm";
import { spendAiCall } from "../usage";
import { gate, mapLimit } from "../limit";

/** how many voice lines the whole server asks for at once */
const VOICE_LIMIT = Number(process.env.VOICE_CONCURRENCY) || 12;
import { withSoundFiles } from "../sound/store";
import { voiceScene } from "../voice";
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { CREDIT_PACKS, isPackId } from "../plans";
import { canonicalTemplate, SceneTimelineSchema, ASPECT_RATIOS, LANGUAGES, LAUNCH_TEMPLATES, TTS_PROVIDERS, type SceneTimeline } from "../../remotion/schema";
import { TRIAL_MAX_SEC } from "../../remotion/meta";
import { MAX_REWRITES, rewriteInput } from "../script";
import { MAX_REGENERATIONS, MAX_VERSIONS, settle, versionsView, type ReelVersion } from "../versions";
import { demoSessionUser, wait } from "./index";
import { newId, now, read, tx, type DemoProject, type DemoRender } from "./store";

/**
 * Mock implementations of every API route for demo mode. Same request/response shapes as the
 * real routes, simulated timings, no network calls.
 */

const err = (status: number, error: string) => NextResponse.json({ error }, { status });

async function me() {
  const u = await demoSessionUser();
  if (!u) throw Object.assign(new Error("Please sign in first."), { status: 401 });
  return u;
}

function guard<T extends unknown[]>(fn: (...args: T) => Promise<Response>) {
  return async (...args: T) => {
    try {
      return await fn(...args);
    } catch (e) {
      const status = (e as { status?: number }).status ?? 500;
      return err(status, e instanceof Error ? e.message : "Unexpected error");
    }
  };
}

function ownProject(userId: string, id: string): DemoProject {
  const p = read((db) => db.projects.find((x) => x.id === id && x.user_id === userId) ?? null);
  if (!p) throw Object.assign(new Error("Project not found"), { status: 404 });
  return p;
}

// ───────────── generate ─────────────
const GenerateBody = z.object({
  topic: z.string().trim().max(4000).default(""),
  template: z.enum(LAUNCH_TEMPLATES),
  language: z.enum(LANGUAGES),
  targetSeconds: z.number().int().min(10).max(90).default(30),
});

export const demoGenerate = guard(async (req: Request) => {
  const u = await me();
  const parsed = GenerateBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err(400, parsed.error.issues[0]?.message ?? "Invalid request");
  const profile = read((db) => db.profiles.find((p) => p.id === u.id)!);
  // the same path as the real app: guard, allowance, analysis (an AI model when a key is set, else offline), writer
  const draft = await writeDraft(u.id, { ...parsed.data, targetSeconds: profile.credits === 0 ? TRIAL_MAX_SEC : parsed.data.targetSeconds });
  if (draft.kind === "question") return NextResponse.json({ question: draft.question }, { status: 422 });
  const { timeline, source } = draft;
  if (source === "mock") await wait(1800); // the offline writer is instant; let the "writing" step read
  const id = newId();
  tx((db) => {
    db.projects.push({
      id,
      user_id: u.id,
      title: timeline.title,
      prompt: parsed.data.topic,
      template: timeline.template,
      aspect_ratio: timeline.aspectRatio,
      language: timeline.language,
      timeline,
      stage: "script",
      rewrites: 0,
      created_at: now(),
      updated_at: now(),
    });
  });
  return NextResponse.json({ id, source: "demo" });
});

// ───────────── projects/[id] ─────────────
/** After the deadline only the version the user chose (or the newest) remains; the others and their files go. */
export function settleDemoProject(id: string): void {
  const dropped = tx((db) => {
    const p = db.projects.find((x) => x.id === id);
    if (!p) return [] as ReelVersion[];
    const r = settle(p);
    if (!r.dropped.length) return [];
    const kept = r.next.versions![0];
    Object.assign(p, { versions: r.next.versions, keep: r.next.keep, timeline: kept.timeline, updated_at: now() });
    db.renders = db.renders.filter((x) => !(x.project_id === id && r.dropped.some((d) => d.render_id === x.id)));
    return r.dropped;
  });
  for (const d of dropped) if (d.render_id) void fs.rm(renderFile(d.render_id), { force: true }).catch(() => {});
}

export const demoGetProject = guard(async (id: string) => {
  const u = await me();
  settleDemoProject(id);
  const project = ownProject(u.id, id);
  return NextResponse.json({ project, ...versionsView(project) });
});

export const demoPatchProject = guard(async (req: Request, id: string) => {
  const u = await me();
  const body = (await req.json().catch(() => null)) as { timeline?: unknown } | null;
  const parsed = SceneTimelineSchema.safeParse(body?.timeline);
  if (!parsed.success) return err(400, parsed.error.issues[0]?.message ?? "Invalid timeline");
  const project = ownProject(u.id, id);
  const prev = SceneTimelineSchema.safeParse(project.timeline);
  const checked = checkEdit(prev.success ? prev.data : null, parsed.data);
  if (!checked.ok) return err(400, checked.error);
  const next = checked.timeline;
  const updated = tx((db) => {
    const p = db.projects.find((x) => x.id === id)!;
    Object.assign(p, { timeline: next, title: next.title, template: next.template, aspect_ratio: next.aspectRatio, language: next.language, updated_at: now() });
    return p;
  });
  return NextResponse.json({ project: updated, issues: checked.open });
});

export const demoRewrite = guard(async (req: Request, id: string) => {
  const u = await me();
  const body = (await req.json().catch(() => ({}))) as { feedback?: unknown };
  const feedback = typeof body.feedback === "string" ? body.feedback.trim().slice(0, 600) : "";
  const project = ownProject(u.id, id);
  if ((project.stage ?? "approved") !== "script") return err(409, "This script is already a reel.");
  const used = project.rewrites ?? 0;
  if (used >= MAX_REWRITES) return err(429, `You have used all ${MAX_REWRITES} rewrites for this script.`);
  const profile = read((db) => db.profiles.find((p) => p.id === u.id)!);
  await spendAiCall(u.id, "rewrite");
  const prevTimeline = SceneTimelineSchema.parse(project.timeline);
  const { timeline, source: src } = await generateTimeline(rewriteInput(project.prompt, prevTimeline, profile.credits === 0, feedback));
  if (src === "mock") await wait(1500);
  // a draft the AI failed to write does not use up a free rewrite
  const rewrites = prevTimeline.writer === "fallback" ? used : used + 1;
  tx((db) => {
    const p = db.projects.find((x) => x.id === id)!;
    Object.assign(p, { timeline, title: timeline.title, rewrites, updated_at: now() });
  });
  return NextResponse.json({ timeline, rewritesLeft: MAX_REWRITES - rewrites });
});

/** Takes the credit (or the free trial) for a reel. Null when the account has neither. */
function chargeFor(userId: string, projectId: string): { type: "credit" | "trial"; creditsLeft: number } | null {
  return tx((db) => {
    const p = db.profiles.find((x) => x.id === userId)!;
    let type: "credit" | "trial";
    if (p.credits >= 1) { p.credits -= 1; type = "credit"; }
    else if (!p.free_trial_used) { p.free_trial_used = true; type = "trial"; }
    else return null;
    db.ledger.push({ user_id: userId, delta: type === "credit" ? -1 : 0, reason: type === "credit" ? "reel" : "trial", ref_id: projectId, created_at: now() });
    return { type, creditsLeft: p.credits };
  });
}
function refund(userId: string, projectId: string, type: "credit" | "trial") {
  tx((db) => {
    const p = db.profiles.find((x) => x.id === userId)!;
    if (type === "credit") p.credits += 1; else p.free_trial_used = false;
    db.ledger.push({ user_id: userId, delta: type === "credit" ? 1 : 0, reason: "refund: the reel could not be made", ref_id: projectId, created_at: now() });
  });
}

/**
 * The user accepted the script: the reel is GENERATED now, and this is where the credit is charged (it is where
 * the money is spent). If the reel cannot be made, the credit comes back.
 */
export const demoApprove = guard(async (id: string) => {
  const u = await me();
  const project = ownProject(u.id, id);
  let timeline = SceneTimelineSchema.parse(project.timeline);
  if ((project.stage ?? "approved") !== "script") { await wait(400); return NextResponse.json({ ok: true }); }
  await spendAiCall(u.id, "code");
  const charge = chargeFor(u.id, id);
  if (!charge) return err(402, "You have no credits left. Buy a credit pack to make this reel.");
  try {
    // the user's series, when this script's cast belongs to one (A15)
    const series = await (async () => { try { const { listSeries } = await import("../canon/store"); const { pickSeries } = await import("../canon/pick"); return pickSeries(await listSeries(u.id), timeline); } catch { return null; } })();
    timeline = (await directStage(timeline, series ? { series } : {})).timeline;
  } catch (e) {
    refund(u.id, id, charge.type);
    throw e;
  }
  tx((db) => {
    const p = db.projects.find((x) => x.id === id)!;
    Object.assign(p, { timeline, stage: "approved", charge: { type: charge.type, at: now() }, versions: [{ n: 1, timeline, feedback: null, created_at: now() }], keep: null, updated_at: now() });
  });
  return NextResponse.json({ ok: true, chargeType: charge.type, creditsLeft: charge.creditsLeft });
});

/**
 * A new version from what the user asked to change. Two per reel, already paid for by the reel's credit. Only
 * what the change touches is made again (src/lib/revise.ts).
 */
export const demoRegenerate = guard(async (req: Request, id: string) => {
  const u = await me();
  const body = (await req.json().catch(() => ({}))) as { feedback?: unknown };
  const feedback = typeof body.feedback === "string" ? body.feedback.trim().slice(0, 600) : "";
  settleDemoProject(id);
  const project = ownProject(u.id, id);
  if ((project.stage ?? "approved") === "script") return err(409, "Make the reel first.");
  if (feedback.length < 4) return err(400, "Say what should change, in a few words.");
  const versions = project.versions?.length ? project.versions : [{ n: 1, timeline: project.timeline, feedback: null, created_at: project.updated_at }];
  if (versions.length >= MAX_VERSIONS) return err(429, `A reel can be made again ${MAX_REGENERATIONS} times. You have used both.`);
  await spendAiCall(u.id, "regen");
  const profile = read((db) => db.profiles.find((p) => p.id === u.id)!);
  const onTrial = project.charge ? project.charge.type === "trial" : profile.credits === 0;
  const { reviseReel } = await import("../revise");
  const { timeline, scope } = await reviseReel(SceneTimelineSchema.parse(project.timeline), project.prompt, feedback, onTrial);
  const n = Math.max(...versions.map((v) => v.n)) + 1;
  tx((db) => {
    const p = db.projects.find((x) => x.id === id)!;
    Object.assign(p, { timeline, title: timeline.title, versions: [...versions, { n, timeline, feedback, scope, created_at: now() }], updated_at: now() });
  });
  const fresh = ownProject(u.id, id);
  return NextResponse.json({ timeline, version: n, scope, ...versionsView(fresh) });
});

/** The user looks at one of the versions, or says which one to keep. */
export const demoVersion = guard(async (req: Request, id: string) => {
  const u = await me();
  const body = (await req.json().catch(() => ({}))) as { show?: unknown; keep?: unknown };
  settleDemoProject(id);
  const project = ownProject(u.id, id);
  const list = project.versions ?? [];
  const pick = (v: unknown) => list.find((x) => x.n === Number(v));
  const show = body.show !== undefined ? pick(body.show) : undefined, keep = body.keep !== undefined ? pick(body.keep) : undefined;
  if ((body.show !== undefined && !show) || (body.keep !== undefined && !keep)) return err(404, "That version is no longer here.");
  tx((db) => {
    const p = db.projects.find((x) => x.id === id)!;
    if (keep) p.keep = keep.n;
    const cur = show ?? keep;
    if (cur) { p.timeline = cur.timeline; p.updated_at = now(); }
  });
  const fresh = ownProject(u.id, id);
  return NextResponse.json({ timeline: fresh.timeline, ...versionsView(fresh) });
});

export const demoDeleteProject = guard(async (id: string) => {
  const u = await me();
  ownProject(u.id, id);
  tx((db) => {
    db.projects = db.projects.filter((p) => p.id !== id);
  });
  return NextResponse.json({ ok: true });
});

// ───────────── tts ─────────────
/**
 * Real voices in demo mode: each line is voiced (Gemini designed voices when GEMINI_API_KEY is set, else the free
 * Edge voices) and saved under public/demo/audio, so demo reels sound like real ones. If voicing fails, the line
 * gets a silent track with timings estimated from the text, so captions and scene lengths still behave.
 */
export const demoTts = guard(async (req: Request) => {
  const u = await me();
  const body = (await req.json().catch(() => null)) as { projectId?: string } | null;
  if (!body?.projectId) return err(400, "Send { projectId }.");
  const project = ownProject(u.id, body.projectId);
  const timeline = SceneTimelineSchema.parse(project.timeline);
  const next = await voiceDemoTimeline(timeline, project.id);
  tx((db) => {
    const p = db.projects.find((x) => x.id === project.id)!;
    // the version being voiced is the one whose timeline is current
    const was = JSON.stringify(project.timeline);
    const cur = (p.versions ?? []).find((v) => JSON.stringify(v.timeline) === was) ?? (p.versions ?? []).at(-1);
    if (cur) cur.timeline = next;
    p.timeline = next;
    p.updated_at = now();
  });
  return NextResponse.json({ timeline: next });
});

export async function voiceDemoTimeline(timeline: SceneTimeline, projectId: string): Promise<SceneTimeline> {
  const silent = `${env.appUrl()}/demo/voice-silence.mp4`;
  const dir = path.join(process.cwd(), "public", "demo", "audio", projectId);
  await fs.mkdir(dir, { recursive: true });
  // lines are voiced three at a time; the voice service is shared by every reel being made (VOICE gate)
  const scenes = await mapLimit(timeline.scenes, 3, async (s) => {
    const text = s.voiceover.trim();
    if (!text) { return { ...s, audioUrl: null, audioDurationSec: null, words: null }; }
    if (s.audioUrl && !s.audioUrl.endsWith("voice-silence.mp4")) { return s; }
    try {
      // the free voice service drops a stream now and then: a line is tried three times before it goes silent
      let r: Awaited<ReturnType<typeof voiceScene>> | null = null, lastErr: unknown;
      for (let attempt = 0; attempt < 3 && !r; attempt++) { try { r = await Promise.race([gate("voice", VOICE_LIMIT, () => voiceScene(timeline, s)), new Promise<never>((_, rej) => setTimeout(() => rej(new Error("the voice service did not answer in 40 s")), 40_000))]); } catch (e) { lastErr = e; await new Promise((res) => setTimeout(res, 800 * (attempt + 1))); } }
      if (!r) throw lastErr;
      const ext = r.mime === "audio/wav" ? "wav" : "mp3";
      const file = `${s.id}-${createHash("sha1").update(`${r.ref}:${text}`).digest("hex").slice(0, 10)}.${ext}`;
      await fs.writeFile(path.join(dir, file), r.audio);
      return { ...s, audioUrl: `${env.appUrl()}/demo/audio/${projectId}/${file}`, audioDurationSec: Number(r.durationSec.toFixed(3)), words: r.words };
    } catch (e) {
      console.warn("[demo voice] falling back to silence:", e instanceof Error ? e.message : e);
      const tokens = text.split(/\s+/).filter(Boolean);
      const dur = Math.max(1.6, tokens.length / 2.4 + 0.3);
      const weights = tokens.map((t) => t.length + 2), sum = weights.reduce((a, b) => a + b, 0);
      let c = 0.12;
      const words = tokens.map((t, i) => { const d = (weights[i] / sum) * (dur - 0.2); const w = { text: t, start: Number(c.toFixed(3)), end: Number((c + d).toFixed(3)) }; c += d; return w; });
      return { ...s, audioUrl: silent, audioDurationSec: Number(dur.toFixed(2)), words };
    }
  });
  const cued = await withSoundFiles(SceneTimelineSchema.parse({ ...timeline, scenes }), "demo", projectId);
  // the sound layer (beds, music, contact sounds), planned now that every line has its length
  const { withReelSound } = await import("../sound/reel");
  return withReelSound(cued, "demo");
}

// ───────────── render ─────────────
const RENDER_SECONDS = 9;

/**
 * Demo renders are real: the reel the user made is rendered on this machine with the same renderer as the
 * live app, so the download is their video and not a sample. Jobs live in memory; a finished file is found
 * again on disk after a restart.
 */
type Job = { status: "queued" | "rendering" | "done" | "failed"; progress: number; error?: string };
const JOBS: Map<string, Job> = ((globalThis as { __demoRenders?: Map<string, Job> }).__demoRenders ??= new Map());
const renderFile = (id: string) => path.join(process.cwd(), "public", "demo", "renders", `${id}.mp4`);
async function renderForReal(r: DemoRender, timeline: SceneTimeline) {
  const job: Job = { status: "queued", progress: 0 };
  JOBS.set(r.id, job);
  try {
    await fs.mkdir(path.dirname(renderFile(r.id)), { recursive: true });
    const { renderTimelineToFile } = await import("../render/remotion");
    job.status = "rendering";
    await renderTimelineToFile({ timeline, watermark: r.watermark, maxDurationSec: r.charge_type === "trial" ? TRIAL_MAX_SEC : null, outputPath: renderFile(r.id), onProgress: (p) => { job.progress = Math.min(0.99, p); } });
    job.status = "done"; job.progress = 1;
  } catch (e) {
    job.status = "failed"; job.error = e instanceof Error ? e.message : String(e);
    console.error("[demo render] failed:", job.error);
  }
}

export function renderView(r: DemoRender) {
  const job = JOBS.get(r.id);
  const onDisk = existsSync(renderFile(r.id));
  let status: string, progress: number, video_url: string | null = null, error: string | null = null;
  if (job && job.status !== "done") { status = job.status === "failed" ? "failed" : job.status; progress = job.progress; error = job.error ?? null; }
  else if (onDisk) { status = "done"; progress = 1; video_url = `/demo/renders/${r.id}.mp4`; }
  else {
    // a render from before real demo renders: the style's sample clip, on the old simulated clock
    const t = (Date.now() - new Date(r.created_at).getTime()) / 1000;
    status = t < 1.2 ? "queued" : t < RENDER_SECONDS ? "rendering" : "done";
    progress = status === "done" ? 1 : Math.min(0.95, t / RENDER_SECONDS);
    video_url = status === "done" ? `/showcase/${canonicalTemplate(r.template)}-9x16.mp4` : null;
  }
  return { id: r.id, project_id: r.project_id, status, progress: Number(progress.toFixed(3)), video_url, watermark: r.watermark, charge_type: r.charge_type, error, created_at: r.created_at, updated_at: r.created_at };
}

export const demoStartRender = guard(async (req: Request) => {
  const u = await me();
  const body = (await req.json().catch(() => null)) as { projectId?: string; version?: number } | null;
  if (!body?.projectId) return err(400, "projectId is required");
  settleDemoProject(body.projectId);
  const project = ownProject(u.id, body.projectId);
  await wait(300);
  const ver = (project.versions ?? []).find((v) => v.n === Number(body.version)) ?? (project.versions ?? []).find((v) => JSON.stringify(v.timeline) === JSON.stringify(project.timeline)) ?? (project.versions ?? []).at(-1);
  // this version was rendered before: the same file
  if (ver?.render_id) { const had = read((db) => db.renders.find((x) => x.id === ver.render_id) ?? null); if (had && renderView(had).status !== "failed") return NextResponse.json({ renderId: had.id, chargeType: had.charge_type, watermark: had.watermark, creditsLeft: read((db) => db.profiles.find((x) => x.id === u.id)!.credits), queuePosition: 0 }); }
  const result = tx((db) => {
    const p = db.profiles.find((x) => x.id === u.id)!;
    let charge: "credit" | "trial";
    // a reel made under the new rule was paid for when it was generated: the download is part of it
    if (project.charge) charge = project.charge.type;
    else if (p.credits >= 1) { p.credits -= 1; charge = "credit"; db.ledger.push({ user_id: u.id, delta: -1, reason: "render", ref_id: project.id, created_at: now() }); }
    else if (!p.free_trial_used) { p.free_trial_used = true; charge = "trial"; }
    else return null;
    const render: DemoRender = { id: newId(), project_id: project.id, user_id: u.id, template: project.template, charge_type: charge, watermark: charge === "trial" || p.plan === "free", version: ver?.n, created_at: now() };
    db.renders.push(render);
    const pv = db.projects.find((x) => x.id === project.id)?.versions?.find((v) => v.n === ver?.n);
    if (pv) pv.render_id = render.id;
    return { render, creditsLeft: p.credits };
  });
  if (!result) return err(402, "You have no credits left. Buy a credit pack to export more reels.");
  void renderForReal(result.render, SceneTimelineSchema.parse(ver?.timeline ?? project.timeline));
  return NextResponse.json({ renderId: result.render.id, chargeType: result.render.charge_type, watermark: result.render.watermark, creditsLeft: result.creditsLeft, queuePosition: 0 });
});

export const demoGetRender = guard(async (id: string) => {
  const u = await me();
  const r = read((db) => db.renders.find((x) => x.id === id && x.user_id === u.id) ?? null);
  if (!r) return err(404, "Render not found");
  return NextResponse.json({ render: renderView(r) });
});

// ───────────── payments ─────────────
export const demoCheckout = guard(async (req: Request) => {
  const u = await me();
  const body = (await req.json().catch(() => null)) as { packId?: unknown } | null;
  if (!isPackId(body?.packId)) return err(400, "Unknown credit pack");
  const pack = CREDIT_PACKS[body.packId];
  await wait(600);
  const id = newId();
  tx((db) => {
    db.payments.push({
      id,
      user_id: u.id,
      pack_id: pack.id,
      amount_bdt: pack.priceBdt,
      credits: pack.credits,
      status: "pending",
      payment_method: null,
      wallet_last4: null,
      transaction_id: null,
      created_at: now(),
      completed_at: null,
    });
  });
  return NextResponse.json({ url: `/payment/mock?payment_id=${id}`, mode: "demo" });
});

const RANK = ["free", "starter", "creator", "agency"];

export const demoCompletePayment = guard(async (req: Request) => {
  const u = await me();
  const body = (await req.json().catch(() => null)) as { paymentId?: unknown; method?: unknown; wallet?: unknown } | null;
  if (typeof body?.paymentId !== "string") return err(400, "paymentId required");
  const method = typeof body.method === "string" ? body.method.slice(0, 20) : "bkash";
  const wallet = typeof body.wallet === "string" ? body.wallet.replace(/\D/g, "") : "";
  if (!/^01[3-9]\d{8}$/.test(wallet)) return err(400, "Enter an 11-digit mobile wallet number starting with 01.");
  await wait(1800); // "Waiting for the wallet to confirm"
  const result = tx((db) => {
    const pay = db.payments.find((p) => p.id === body.paymentId && p.user_id === u.id);
    if (!pay) return { error: "Payment not found" };
    if (pay.status === "completed") return { already: true };
    pay.status = "completed";
    pay.payment_method = method;
    pay.wallet_last4 = wallet.slice(-4);
    pay.transaction_id = `DEMO${Date.now().toString(36).toUpperCase()}`;
    pay.completed_at = now();
    const p = db.profiles.find((x) => x.id === u.id)!;
    p.credits += pay.credits;
    if (RANK.indexOf(pay.pack_id) > RANK.indexOf(p.plan)) p.plan = pay.pack_id;
    db.ledger.push({ user_id: u.id, delta: pay.credits, reason: "purchase", ref_id: pay.id, created_at: now() });
    return { ok: true };
  });
  if ("error" in result) return err(404, result.error ?? "Payment not found");
  return NextResponse.json({ ok: true, paymentId: body.paymentId });
});
