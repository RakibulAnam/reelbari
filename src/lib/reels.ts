import "server-only";
import { FREE_DAY_FULL, freeReelsPerDay } from "./plans";
import { HttpError } from "./auth";
import { isDemo } from "./demo";
import { now, read, tx } from "./demo/store";
import { reviseReel } from "./revise";
import { DRAFT_BUDGET_MS, screenChange } from "./drafting";
import { addJob, isActive, latestJob, type Job } from "./jobs/store";
import { work } from "./llm";
import { createAdminClient } from "./supabase/admin";
import { spendAiCall } from "./usage";
import { rowOrNull } from "./supabase/row";
import { MAX_REGENERATIONS, MAX_VERSIONS, settle, VERSION_GONE, versionsMade, versionsView, type ReelCharge, type ReelVersion, type Versioned } from "./versions";
import { MADE_BEFORE, madeBefore } from "@/lib/made";
import { SceneTimelineSchema } from "@/remotion/schema";

/**
 * The live (database) side of a reel's charge and versions. The same rules as the demo store (src/lib/demo/api.ts):
 * charged when generated, two regenerations from the user's change requests, the unchosen versions removed 24 hours
 * after the newest. NOT YET RUN against a real database: apply supabase/schema.sql (the "Reels" block) first.
 */
type Row = { id: string; user_id: string; prompt: string | null; timeline: unknown; stage: string | null; versions: ReelVersion[] | null; keep: number | null; charge: ReelCharge | null; versions_made: number; updated_at: string };
const COLS = "id,user_id,prompt,timeline,stage,versions,keep,charge,versions_made,updated_at";

async function load(userId: string, id: string): Promise<Row> {
  const data = await rowOrNull(createAdminClient().from("projects").select(COLS).eq("id", id).eq("user_id", userId).maybeSingle());
  if (!data) throw new HttpError(404, "Project not found");
  return data as Row;
}

/** After the deadline only the chosen version (or the newest) remains. */
export async function settleProject(userId: string, id: string): Promise<Row> {
  const row = await load(userId, id);
  const r = settle({ versions: row.versions ?? [], keep: row.keep, charge: row.charge, versions_made: row.versions_made });
  if (!r.dropped.length) return row;
  const kept = r.next.versions![0];
  const admin = createAdminClient();
  // `updated_at` moves with every write (projects_touch): when something else was written meanwhile, that is what counts
  const { data: did, error } = await admin.from("projects").update({ versions: r.next.versions, keep: r.next.keep, versions_made: r.next.versions_made, timeline: kept.timeline }).eq("id", id).eq("user_id", userId).eq("updated_at", row.updated_at).select("id");
  if (error) throw new Error(error.message);
  if (!did?.length) return load(userId, id);
  // the deleted versions' videos: a finished one stays as a record that the reel was made (its file goes within the
  // day, expiry.ts), one that was only begun has no reel to be made from any more
  const gone = r.dropped.map((d) => d.n), of = () => admin.from("renders");
  const [a, b] = await Promise.all([
    of().update({ status: "expired", video_url: null }).eq("project_id", id).in("version", gone).eq("status", "done"),
    of().delete().eq("project_id", id).in("version", gone).in("status", ["queued", "rendering", "uploading", "device"]),
  ]);
  if (a.error || b.error) console.error("[reels] the videos of deleted versions were not cleaned up:", (a.error ?? b.error)!.message);
  return { ...row, versions: r.next.versions!, keep: r.next.keep ?? null, versions_made: r.next.versions_made!, timeline: kept.timeline };
}

/** Takes the credit (or the free trial) for generating this reel. */
export async function chargeReel(userId: string, projectId: string): Promise<{ type: "credit" | "trial"; creditsLeft: number }> {
  if (isDemo()) return (await import("./demo/api")).chargeDemoReel(userId, projectId);
  const { data, error } = await createAdminClient().rpc("charge_reel", { p_user_id: userId, p_project_id: projectId, p_free_cap: freeReelsPerDay() });
  if (error) {
    // pressed twice, or the server stopped between the charge and the job: paid for already, taken once
    if (error.message.includes("ALREADY_CHARGED")) {
      const admin = createAdminClient(), [p, u] = await Promise.all([rowOrNull(admin.from("projects").select("charge").eq("id", projectId).maybeSingle()), rowOrNull(admin.from("profiles").select("credits").eq("id", userId).maybeSingle())]);
      return { type: (p?.charge as ReelCharge | null)?.type ?? "credit", creditsLeft: u?.credits ?? 0 };
    }
    if (error.message.includes("FREE_DAILY_LIMIT")) throw new HttpError(429, FREE_DAY_FULL);
    if (error.message.includes("INSUFFICIENT_CREDITS")) throw new HttpError(402, "You have no credits left. Buy a credit pack to make this reel.");
    throw new Error(error.message);
  }
  const r = (Array.isArray(data) ? data[0] : data) as { charge_type: "credit" | "trial"; credits_left: number };
  return { type: r.charge_type, creditsLeft: r.credits_left };
}

/** The reel as it is stored now, versions past their deadline removed: from the demo's file or the database. */
async function current(userId: string, id: string): Promise<Pick<Row, "prompt" | "timeline" | "stage" | "versions" | "keep" | "charge" | "versions_made" | "updated_at">> {
  if (!isDemo()) return settleProject(userId, id);
  (await import("./demo/api")).settleDemoProject(id);
  const p = read((db) => db.projects.find((x) => x.id === id && x.user_id === userId) ?? null);
  if (!p) throw new HttpError(404, "Project not found");
  return { prompt: p.prompt, timeline: p.timeline, stage: p.stage ?? "approved", versions: p.versions ?? [], keep: p.keep ?? null, charge: p.charge ?? null, versions_made: p.versions_made ?? 0, updated_at: p.updated_at };
}
const BOTH_USED = `A reel can be made again ${MAX_REGENERATIONS} times. You have used both.`;
export const VOICES_FIRST = "The voices of this reel are still being recorded. Ask for the change when they are done.";

/**
 * The user asks for a change: checked here, made by a job (makeVersion), so a closed tab stops nothing. Two per reel,
 * already paid for by the reel's credit. One that fails uses up neither of the two: only a version that exists counts.
 */
export async function regenerateReel(userId: string, id: string, feedbackRaw: string): Promise<Job> {
  const feedback = feedbackRaw.trim().slice(0, 600), row = await current(userId, id);
  if (row.stage === "script") throw new HttpError(409, "Make the reel first.");
  if (madeBefore(row.timeline)) throw new HttpError(409, MADE_BEFORE);
  // pressed twice, or in a second tab: the change that is already being made
  const busy = await latestJob(userId, id);
  if (busy && isActive(busy)) { if (busy.kind === "again") return busy; throw new HttpError(409, VOICES_FIRST); }
  if (feedback.length < 4) throw new HttpError(400, "Say what should change, in a few words.");
  if (versionsMade(row as Versioned) >= MAX_VERSIONS) throw new HttpError(429, BOTH_USED);
  // the change text gets the same free harm guard as the topic, before the AI call is spent
  screenChange(feedback);
  await spendAiCall(userId, "regen");
  const job = await addJob(userId, id, "again", { feedback });
  if (job.kind !== "again") throw new HttpError(409, VOICES_FIRST);
  return job;
}

/** The job's part: the new version, staged and saved (its voices come next). Only what the change touches is made again (revise.ts). */
export async function makeVersion(job: Pick<Job, "id" | "user_id" | "project_id" | "data">, onStep: (step: string) => Promise<void>): Promise<{ version: number; scope?: string }> {
  const { user_id: userId, project_id: id } = job, feedback = job.data.feedback ?? "", row = await current(userId, id);
  // saved before the server stopped: not made a second time
  const mine = (list: ReelVersion[] | null) => list?.find((v) => v.job === job.id);
  const had = mine(row.versions);
  if (had) return { version: had.n, scope: had.scope };
  await onStep("read");
  const { timeline, scope } = await work({ budgetMs: DRAFT_BUDGET_MS, tag: id }, () => reviseReel(SceneTimelineSchema.parse(row.timeline), row.prompt ?? "", feedback, row.charge?.type === "trial", onStep, userId));
  // the change took a minute or more: it is added to what is there NOW, so voices saved meanwhile are kept
  for (let i = 0; i < 4; i++) {
    const cur = isDemo() ? await current(userId, id) : await load(userId, id), made = versionsMade(cur as Versioned);
    if (made >= MAX_VERSIONS) throw new HttpError(429, BOTH_USED);
    const before = cur.versions?.length ? cur.versions : [{ n: 1, timeline: cur.timeline, feedback: null, created_at: cur.updated_at }];
    const next = [...before, { n: made + 1, timeline, feedback, scope, job: job.id, created_at: new Date().toISOString() }];
    const patch = { timeline, title: timeline.title, versions: next, versions_made: made + 1 };
    if (isDemo()) { tx((db) => { Object.assign(db.projects.find((x) => x.id === id)!, patch, { updated_at: now() }); }); return { version: made + 1, scope }; }
    const { data, error } = await createAdminClient().from("projects").update(patch).eq("id", id).eq("user_id", userId).eq("updated_at", cur.updated_at).select("id");
    if (error) throw new Error(error.message);
    if (data?.length) return { version: made + 1, scope };
  }
  throw new Error("the reel kept changing while the new version was saved");
}

export async function chooseVersion(userId: string, id: string, body: { show?: unknown; keep?: unknown }) {
  const row = await settleProject(userId, id);
  const list = row.versions ?? [];
  const pick = (v: unknown) => list.find((x) => x.n === Number(v));
  const show = body.show !== undefined ? pick(body.show) : undefined, keep = body.keep !== undefined ? pick(body.keep) : undefined;
  if ((body.show !== undefined && !show) || (body.keep !== undefined && !keep)) throw new HttpError(404, VERSION_GONE);
  const cur = show ?? keep;
  if (madeBefore(cur?.timeline ?? row.timeline)) throw new HttpError(409, MADE_BEFORE);
  const patch = { ...(keep ? { keep: keep.n } : {}), ...(cur ? { timeline: cur.timeline, updated_at: new Date().toISOString() } : {}) };
  if (Object.keys(patch).length) {
    const { error } = await createAdminClient().from("projects").update(patch).eq("id", id).eq("user_id", userId);
    if (error) throw new Error(error.message);
  }
  // read through the schema: an old version may still carry a retired style or field
  return { timeline: SceneTimelineSchema.parse(cur?.timeline ?? row.timeline), ...versionsView({ versions: list, keep: keep ? keep.n : row.keep, charge: row.charge, versions_made: row.versions_made }) };
}

/** what the reel page needs about the versions */
export async function reelVersions(userId: string, id: string) {
  const row = await current(userId, id);
  return versionsView({ versions: row.versions ?? [], keep: row.keep, charge: row.charge, versions_made: row.versions_made });
}
