import "server-only";
import { draftBodyProblem, readJson } from "../body";
import { NextResponse } from "next/server";
import { z } from "zod";
import { HttpError } from "../auth";
import { checkEdit } from "../director";
import { DRAFT_BUDGET_MS, screenChange, writeDraft } from "../drafting";
import { generateTimeline, work } from "../llm";
import { ahead } from "../draft-queue";
import { spendAiCall } from "../usage";
import { dhakaDayStart, FREE_DAY_FULL, freeReelsPerDay } from "../plans";
import { expiresAt, VIDEO_EXPIRED, visibleRender } from "../render/expiry";
import { NO_SERVER, serverRenders } from "../render/concurrency";
import { deviceView } from "./device";
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { canonicalTemplate, SceneTimelineSchema, LANGUAGES, TemplateField, type SceneTimeline } from "../../remotion/schema";
import { MAX_REEL_SEC, TRIAL_MAX_SEC, trialCapSec } from "../../remotion/meta";
import { dropDemoJobs } from "../jobs/store";
import { MAX_REWRITES, rewriteInput } from "../script";
import { ALREADY_REEL, saveDraft } from "../draft-save";
import { anotherAsk, linkStock, StockBody, storyFor } from "../stock";
import { MAX_REGENERATIONS, MAX_VERSIONS, NOT_MADE, REEL_BUSY, settle, VERSION_GONE, versionsMade, versionsView } from "../versions";
import { wait } from "./index";
import { newId, now, read, tx, type DemoProject, type DemoRender } from "./store";

/**
 * Mock implementations of every API route for demo mode. Same request/response shapes as the
 * real routes, simulated timings, no network calls.
 */

import { err, guard, me } from "./http";

function ownProject(userId: string, id: string): DemoProject {
  const p = read((db) => db.projects.find((x) => x.id === id && x.user_id === userId) ?? null);
  if (!p) throw Object.assign(new Error("Project not found"), { status: 404 });
  return p;
}

// ───────────── generate ─────────────
const GenerateBody = z.object({
  topic: z.string().trim().max(4000).default(""),
  template: TemplateField,
  language: z.enum(LANGUAGES),
  targetSeconds: z.number().int().min(10).max(MAX_REEL_SEC).default(30),
  as: z.enum(["script", "idea"]).optional(),
  cutOk: z.boolean().default(false),
  ticket: z.string().uuid().optional(),
});
export const demoQueue = guard(async (req: Request) => {
  const u = await me();
  return NextResponse.json({ ahead: ahead(`${u.id}:${new URL(req.url).searchParams.get("ticket") ?? ""}`) }, { headers: { "cache-control": "no-store" } });
});

export const demoGenerate = guard(async (req: Request) => {
  const u = await me();
  const parsed = GenerateBody.safeParse(await readJson(req, 512 * 1024));
  if (!parsed.success) return err(400, draftBodyProblem(parsed.error.issues));
  const profile = read((db) => db.profiles.find((p) => p.id === u.id)!);
  // the same path as the real app: guard, allowance, analysis (an AI model when a key is set, else offline), writer
  const id = newId();
  const draft = await writeDraft(u.id, { ...parsed.data, limit: profile.credits === 0 ? TRIAL_MAX_SEC : MAX_REEL_SEC }, { tag: id, ticket: parsed.data.ticket ? `${u.id}:${parsed.data.ticket}` : undefined });
  if (draft.kind === "question") return NextResponse.json({ question: draft.question }, { status: 422 });
  const { timeline, source } = draft;
  if (source === "mock") await wait(1800); // the offline writer is instant; let the "writing" step read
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

/** A story for a user without a script (src/app/api/stock/route.ts), or another one in the same draft. */
export const demoStock = guard(async (req: Request) => {
  const u = await me();
  const parsed = StockBody.safeParse(await readJson(req, 32 * 1024));
  if (!parsed.success) return err(400, "We could not read your choice. Reload the page and try again.");
  const b = parsed.data, credits = read((db) => db.profiles.find((p) => p.id === u.id)!).credits;
  const old = b.projectId ? ownProject(u.id, b.projectId) : null, id = old?.id ?? newId(), ask = anotherAsk(old, b);
  if (typeof ask === "string") return err(409, ask);
  const { timeline, prompt, source, scriptId } = await storyFor(u.id, ask, { credits, tag: id, ticket: b.ticket ? `${u.id}:${b.ticket}` : undefined });
  const fields = { title: timeline.title, prompt, template: timeline.template, aspect_ratio: timeline.aspectRatio, language: timeline.language, timeline, rewrites: 0 };
  if (old) await saveDraft(u.id, id, fields);
  else tx((db) => { db.projects.push({ id, user_id: u.id, stage: "script", ...fields, created_at: now(), updated_at: now() }); });
  await linkStock(u.id, id, scriptId);
  return NextResponse.json({ id, source, timeline });
});

// ───────────── projects/[id] ─────────────
/** After the deadline only the version the user chose (or the newest) remains; the others and their files go. */
export function settleDemoProject(id: string): void {
  const dropped = tx((db) => {
    const p = db.projects.find((x) => x.id === id);
    if (!p) return [] as string[];
    const r = settle(p);
    if (!r.dropped.length) return [];
    const kept = r.next.versions![0];
    Object.assign(p, { versions: r.next.versions, keep: r.next.keep, versions_made: r.next.versions_made, timeline: kept.timeline, updated_at: now() });
    const gone = db.renders.filter((x) => x.project_id === id && r.dropped.some((d) => d.render_id === x.id || d.n === x.version)).map((x) => x.id);
    db.renders = db.renders.filter((x) => !gone.includes(x.id));
    return gone;
  });
  for (const r of dropped) void fs.rm(renderFile(r), { force: true }).catch(() => {});
}

export const demoGetProject = guard(async (id: string) => {
  const u = await me();
  settleDemoProject(id);
  const project = ownProject(u.id, id);
  return NextResponse.json({ project, ...versionsView(project) });
});

export const demoPatchProject = guard(async (req: Request, id: string) => {
  const u = await me();
  const body = (await readJson(req, 512 * 1024)) as { timeline?: unknown } | null;
  const parsed = SceneTimelineSchema.safeParse(body?.timeline);
  if (!parsed.success) return err(400, parsed.error.issues[0]?.message ?? "Invalid timeline");
  const project = ownProject(u.id, id);
  // paid for and being made into a reel: the script stays the one that was approved
  if (project.stage === "script" && project.charge) return err(409, ALREADY_REEL);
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
  const body = (((await readJson(req, 512 * 1024)) ?? {})) as { feedback?: unknown };
  const feedback = typeof body.feedback === "string" ? body.feedback.trim().slice(0, 600) : "";
  const project = ownProject(u.id, id);
  if ((project.stage ?? "approved") !== "script" || project.charge) return err(409, ALREADY_REEL);
  const used = project.rewrites ?? 0;
  if (used >= MAX_REWRITES) return err(429, `You have used all ${MAX_REWRITES} rewrites for this script.`);
  // the change text gets the same free harm guard as the topic, before the AI call is spent
  screenChange(feedback);
  const profile = read((db) => db.profiles.find((p) => p.id === u.id)!);
  await spendAiCall(u.id, "rewrite");
  const prevTimeline = SceneTimelineSchema.parse(project.timeline);
  const { timeline, source: src } = await work({ budgetMs: DRAFT_BUDGET_MS, tag: id }, () => generateTimeline(rewriteInput(project.prompt, prevTimeline, profile.credits === 0, feedback)));
  if (src === "mock") await wait(1500);
  // a draft the AI failed to write does not use up a free rewrite
  const rewrites = prevTimeline.writer === "fallback" ? used : used + 1;
  // the reel may have been ordered, or the draft replaced, while the AI wrote: then this rewrite is dropped and not counted
  await saveDraft(u.id, id, { timeline, title: timeline.title, rewrites }, project.timeline);
  return NextResponse.json({ timeline, rewritesLeft: MAX_REWRITES - rewrites });
});

/** Takes the credit (or the free trial) for a reel. Null when the account has neither, "full" when the day's free reels are gone. */
function chargeFor(userId: string, projectId: string): { type: "credit" | "trial"; creditsLeft: number } | "full" | null {
  return tx((db) => {
    const p = db.profiles.find((x) => x.id === userId)!, reel = db.projects.find((x) => x.id === projectId)!;
    // charged already (the button was pressed twice): the same charge
    if (reel.charge) return { type: reel.charge.type, creditsLeft: p.credits };
    let type: "credit" | "trial";
    if (p.credits >= 1) { p.credits -= 1; type = "credit"; }
    else if (!p.free_trial_used) {
      const from = dhakaDayStart(), today = db.ledger.filter((l) => new Date(l.created_at).getTime() >= from);
      const given = today.filter((l) => l.reason === "trial").length - today.filter((l) => l.delta === 0 && l.reason.startsWith("refund")).length;
      if (given >= freeReelsPerDay()) return "full";
      p.free_trial_used = true; type = "trial";
    }
    else return null;
    db.ledger.push({ user_id: userId, delta: type === "credit" ? -1 : 0, reason: type === "credit" ? "reel" : "trial", ref_id: projectId, created_at: now() });
    reel.charge = { type, at: now() };
    return { type, creditsLeft: p.credits };
  });
}
/** Gives a reel's charge back, once. Used when it could not be made (src/lib/jobs, src/lib/demo/device.ts). */
export function refundDemoReel(userId: string, projectId: string, reason = "refund: the reel could not be made"): boolean {
  return tx((db) => {
    const p = db.profiles.find((x) => x.id === userId)!, reel = db.projects.find((x) => x.id === projectId), type = reel?.charge?.type;
    if (!type) return false;
    if (type === "credit") p.credits += 1; else p.free_trial_used = false;
    reel!.charge = null;
    db.ledger.push({ user_id: userId, delta: type === "credit" ? 1 : 0, reason, ref_id: projectId, created_at: now() });
    return true;
  });
}

/** Takes the credit (or the one free reel) when a reel is GENERATED: that is when the money is spent. */
export function chargeDemoReel(userId: string, projectId: string): { type: "credit" | "trial"; creditsLeft: number } {
  const c = chargeFor(userId, projectId);
  if (!c) throw new HttpError(402, "You have no credits left. Buy a credit pack to make this reel.");
  if (c === "full") throw new HttpError(429, FREE_DAY_FULL);
  return c;
}

/**
 * A new version from what the user asked to change. Two per reel, already paid for by the reel's credit. Only
 * what the change touches is made again (src/lib/revise.ts).
 */
export const demoRegenerate = guard(async (req: Request, id: string) => {
  const u = await me();
  const body = (((await readJson(req, 512 * 1024)) ?? {})) as { feedback?: unknown };
  const feedback = typeof body.feedback === "string" ? body.feedback.trim().slice(0, 600) : "";
  settleDemoProject(id);
  const project = ownProject(u.id, id);
  if ((project.stage ?? "approved") === "script") return err(409, "Make the reel first.");
  if (feedback.length < 4) return err(400, "Say what should change, in a few words.");
  const full = `A reel can be made again ${MAX_REGENERATIONS} times. You have used both.`;
  if (versionsMade(project) >= MAX_VERSIONS) return err(429, full);
  // the change text gets the same free harm guard as the topic, before the AI call is spent
  screenChange(feedback);
  await spendAiCall(u.id, "regen");
  const profile = read((db) => db.profiles.find((p) => p.id === u.id)!);
  const onTrial = project.charge ? project.charge.type === "trial" : profile.credits === 0;
  const { reviseReel } = await import("../revise");
  const { timeline, scope } = await work({ budgetMs: DRAFT_BUDGET_MS, tag: id }, () => reviseReel(SceneTimelineSchema.parse(project.timeline), project.prompt, feedback, onTrial));
  // added to what is there now: the change took a minute or more (src/lib/reels.ts)
  const n = tx((db) => {
    const p = db.projects.find((x) => x.id === id);
    if (!p || versionsMade(p) >= MAX_VERSIONS) return null;
    const had = p.versions?.length ? p.versions : [{ n: 1, timeline: p.timeline, feedback: null, created_at: p.updated_at }], made = versionsMade(p) + 1;
    Object.assign(p, { timeline, title: timeline.title, versions: [...had, { n: made, timeline, feedback, scope, created_at: now() }], versions_made: made, updated_at: now() });
    return made;
  });
  if (!n) return err(429, full);
  const fresh = ownProject(u.id, id);
  return NextResponse.json({ timeline, version: n, scope, ...versionsView(fresh) });
});

/** The user looks at one of the versions, or says which one to keep. */
export const demoVersion = guard(async (req: Request, id: string) => {
  const u = await me();
  const body = (((await readJson(req, 512 * 1024)) ?? {})) as { show?: unknown; keep?: unknown };
  settleDemoProject(id);
  const project = ownProject(u.id, id);
  const list = project.versions ?? [];
  const pick = (v: unknown) => list.find((x) => x.n === Number(v));
  const show = body.show !== undefined ? pick(body.show) : undefined, keep = body.keep !== undefined ? pick(body.keep) : undefined;
  if ((body.show !== undefined && !show) || (body.keep !== undefined && !keep)) return err(404, VERSION_GONE);
  tx((db) => {
    const p = db.projects.find((x) => x.id === id)!;
    if (keep) p.keep = keep.n;
    const cur = show ?? keep;
    if (cur) { p.timeline = cur.timeline; p.updated_at = now(); }
  });
  const fresh = ownProject(u.id, id);
  return NextResponse.json({ timeline: SceneTimelineSchema.parse(fresh.timeline), ...versionsView(fresh) });
});

export const demoDeleteProject = guard(async (id: string) => {
  const u = await me();
  const project = ownProject(u.id, id);
  // the same rules as delete_project in the database
  if (!dropDemoJobs(id)) return err(409, REEL_BUSY);
  if (project.stage === "script" && project.charge) refundDemoReel(u.id, id);
  const files = tx((db) => {
    const mine = db.renders.filter((r) => r.project_id === id).map((r) => r.id);
    db.projects = db.projects.filter((p) => p.id !== id);
    db.renders = db.renders.filter((r) => r.project_id !== id);
    return mine;
  });
  for (const r of files) void fs.rm(renderFile(r), { force: true }).catch(() => {});
  return NextResponse.json({ ok: true });
});

// ───────────── render ─────────────
const RENDER_SECONDS = 9;

/**
 * Demo renders are real: the reel the user made is rendered on this machine with the same renderer as the
 * live app, so the download is their video and not a sample. Jobs live in memory; a finished file is found
 * again on disk after a restart.
 */
type Job = { status: "queued" | "rendering" | "done" | "failed"; progress: number; error?: string };
const JOBS: Map<string, Job> = ((globalThis as { __demoRenders?: Map<string, Job> }).__demoRenders ??= new Map());
export const renderFile = (id: string) => path.join(process.cwd(), "public", "demo", "renders", `${id}.mp4`);
async function renderForReal(r: DemoRender, timeline: SceneTimeline) {
  const job: Job = { status: "queued", progress: 0 };
  JOBS.set(r.id, job);
  try {
    await fs.mkdir(path.dirname(renderFile(r.id)), { recursive: true });
    const { renderTimelineToFile } = await import("../render/remotion");
    job.status = "rendering";
    await renderTimelineToFile({ timeline, watermark: r.watermark, maxDurationSec: r.charge_type === "trial" ? trialCapSec(timeline) : null, outputPath: renderFile(r.id), onProgress: (p) => { job.progress = Math.min(0.99, p); } });
    job.status = "done"; job.progress = 1;
  } catch (e) {
    job.status = "failed"; job.error = e instanceof Error ? e.message : String(e);
    console.error("[demo render] failed:", job.error);
  }
}

export function renderView(r: DemoRender) {
  if (r.device) return deviceView(r);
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
  // the demo hides a video after a day like the live app; its file on this machine is left for the owner to remove
  return visibleRender({ id: r.id, project_id: r.project_id, status, progress: Number(progress.toFixed(3)), video_url, watermark: r.watermark, charge_type: r.charge_type, error, created_at: r.created_at, updated_at: r.created_at, expires_at: status === "done" ? expiresAt(r.created_at) : null });
}

export const demoStartRender = guard(async (req: Request) => {
  const u = await me();
  const body = (await readJson(req, 512 * 1024)) as { projectId?: string; version?: number; where?: "device" | "server" } | null;
  if (!body?.projectId) return err(400, "projectId is required");
  const onDevice = body.where === "device";
  if (!onDevice && !serverRenders()) return err(409, NO_SERVER);
  settleDemoProject(body.projectId);
  const project = ownProject(u.id, body.projectId);
  if (project.stage === "script") return err(409, NOT_MADE);
  await wait(300);
  if (body.version && project.versions?.length && !project.versions.some((v) => v.n === Number(body.version))) return err(404, VERSION_GONE);
  const ver = (project.versions ?? []).find((v) => v.n === Number(body.version)) ?? (project.versions ?? []).find((v) => JSON.stringify(v.timeline) === JSON.stringify(project.timeline)) ?? (project.versions ?? []).at(-1);
  // this version was rendered before: the same file
  if (ver?.render_id) { const had = read((db) => db.renders.find((x) => x.id === ver.render_id) ?? null); if (had && renderView(had).status === "expired") return err(410, VIDEO_EXPIRED); if (had && renderView(had).status !== "failed") {
    // begun on a device: it goes on there, or our server takes it over. The same render, no second charge
    if (had.device && !onDevice && renderView(had).status === "device") { tx((db) => { delete db.renders.find((x) => x.id === had.id)!.device; }); void renderForReal(had, SceneTimelineSchema.parse(ver.timeline)); }
    return NextResponse.json({ renderId: had.id, status: renderView(had).status, chargeType: had.charge_type, watermark: had.watermark, creditsLeft: read((db) => db.profiles.find((x) => x.id === u.id)!.credits), queuePosition: 0 }); } }
  // paid for when it was generated: the download is part of it. A reel without a charge (an old one, or one whose
  // charge was given back) is paid for now, as a reel, like start_render in the database
  const paid = chargeFor(u.id, project.id);
  if (!paid) return err(402, "You have no credits left. Buy a credit pack to export more reels.");
  if (paid === "full") return err(429, FREE_DAY_FULL);
  const result = tx((db) => {
    const p = db.profiles.find((x) => x.id === u.id)!, charge = paid.type;
    const render: DemoRender = { id: newId(), project_id: project.id, user_id: u.id, template: project.template, charge_type: charge, watermark: charge === "trial" || p.plan === "free", version: ver?.n, created_at: now(), ...(onDevice ? { device: { progress: 0, tries: 0 } } : {}) };
    db.renders.push(render);
    const pv = db.projects.find((x) => x.id === project.id)?.versions?.find((v) => v.n === ver?.n);
    if (pv) pv.render_id = render.id;
    return { render, creditsLeft: p.credits };
  });
  if (!onDevice) void renderForReal(result.render, SceneTimelineSchema.parse(ver?.timeline ?? project.timeline));
  return NextResponse.json({ renderId: result.render.id, status: renderView(result.render).status, chargeType: result.render.charge_type, watermark: result.render.watermark, creditsLeft: result.creditsLeft, queuePosition: 0 });
});

export const demoGetRender = guard(async (id: string) => {
  const u = await me();
  const r = read((db) => db.renders.find((x) => x.id === id && x.user_id === u.id) ?? null);
  if (!r) return err(404, "Render not found");
  return NextResponse.json({ render: renderView(r) });
});

export { demoCheckout, demoCompletePayment } from "./payments";
