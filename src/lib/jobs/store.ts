import "server-only";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { isDemo } from "../demo";
import type { SavedLines } from "../voice/record";
import { createAdminClient } from "../supabase/admin";

/**
 * Long work that must outlive the request that asked for it: making a reel from an approved script, and recording its
 * voices, and making it again from what the user asked to change. Every job is a row (the `jobs` table; in the demo .demo/jobs.json) with its step and progress, so a closed
 * tab loses nothing and a restarted server takes it up again. run.ts does the work.
 */
export type JobKind = "make" | "voice" | "again";
export type JobStatus = "queued" | "running" | "waiting" | "done" | "failed";
export type JobData = { lines?: SavedLines; silentLines?: number; /** the HTTP status of the error, for a request that waited */ code?: number; refunded?: boolean; /** "again": what the user asked to change, and the version that was made of it */ feedback?: string; version?: number; scope?: string };
export type Job = {
  id: string; user_id: string; project_id: string; kind: JobKind; status: JobStatus;
  /** "stage": cast, sets and direction are made; "voice": the lines are recorded; before them, for "again": "read" (what the change touches), "write" (the script) */
  step: string; progress: number; error: string | null; data: JobData; attempts: number;
  run_after: string; claimed_by: string | null; heartbeat_at: string | null; created_at: string; updated_at: string;
};
export type JobPatch = Partial<Pick<Job, "status" | "step" | "progress" | "error" | "data" | "attempts" | "run_after" | "heartbeat_at">>;
export const ACTIVE: readonly JobStatus[] = ["queued", "running", "waiting"];
export const isActive = (j: Pick<Job, "status"> | null | undefined): boolean => !!j && ACTIVE.includes(j.status);

/** a running job that has said nothing for this long lost its server (also in claim_job, supabase/schema.sql) */
export const SILENT_MS = 120_000;
const now = () => new Date().toISOString();

// ───────────── demo: one file, one process ─────────────
const file = () => path.join(process.cwd(), ".demo", "jobs.json");
function load(): Job[] { try { return JSON.parse(fs.readFileSync(file(), "utf8")) as Job[]; } catch { return []; } }
function save(list: Job[]) {
  // finished jobs are only needed until the page has seen them
  const old = Date.now() - 2 * 86_400_000, keep = list.filter((j) => isActive(j) || Date.parse(j.updated_at) > old);
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  fs.writeFileSync(`${file()}.new`, JSON.stringify(keep));
  fs.renameSync(`${file()}.new`, file());
}

/** Adds a job, or returns the one already at work on this reel (a second press of the button, a second tab). */
export async function addJob(userId: string, projectId: string, kind: JobKind, about: JobData = {}): Promise<Job> {
  if (isDemo()) {
    const list = load(), had = list.find((j) => j.project_id === projectId && isActive(j));
    if (had) return had;
    const t = now(), job: Job = { id: randomUUID(), user_id: userId, project_id: projectId, kind, status: "queued", step: "", progress: 0, error: null, data: about, attempts: 0, run_after: t, claimed_by: null, heartbeat_at: null, created_at: t, updated_at: t };
    save([...list, job]);
    return job;
  }
  const admin = createAdminClient();
  for (let i = 0; i < 2; i++) {
    const had = await latestJob(userId, projectId);
    if (had && isActive(had)) return had;
    const { data, error } = await admin.from("jobs").insert({ user_id: userId, project_id: projectId, kind, data: about }).select("*").single();
    if (data) return data as Job;
    // 23505: another request added one between the two lines above (jobs_one_active)
    if (error && error.code !== "23505") throw new Error(error.message);
  }
  throw new Error("the job could not be added");
}

/** The reel's newest job, running or finished. */
export async function latestJob(userId: string, projectId: string): Promise<Job | null> {
  if (isDemo()) return load().filter((j) => j.project_id === projectId && j.user_id === userId).at(-1) ?? null;
  const { data, error } = await createAdminClient().from("jobs").select("*").eq("project_id", projectId).eq("user_id", userId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Job | null) ?? null;
}

/** Which of this user's reels are being worked on right now (the dashboard says so on their cards). */
export async function busyReels(userId: string): Promise<Map<string, JobKind>> {
  const list = isDemo() ? load().filter((j) => j.user_id === userId && isActive(j))
    : ((await createAdminClient().from("jobs").select("project_id,kind").eq("user_id", userId).in("status", [...ACTIVE])).data ?? []) as Pick<Job, "project_id" | "kind">[];
  return new Map(list.map((j) => [j.project_id, j.kind]));
}

/** The demo's side of deleting a reel (delete_project in the database): its jobs go with it. False while one is at work. */
export function dropDemoJobs(projectId: string): boolean {
  const list = load();
  if (list.some((j) => j.project_id === projectId && (j.status === "queued" || j.status === "running"))) return false;
  if (list.some((j) => j.project_id === projectId)) save(list.filter((j) => j.project_id !== projectId));
  return true;
}

/** Takes the next job that is due, or one whose server went silent. `worker` names this process. */
export async function claimJob(worker: string): Promise<Job | null> {
  if (isDemo()) {
    const list = load(), t = Date.now();
    // the demo has one server: a job claimed by another process belongs to one that is gone
    const j = list.find((x) => (x.status === "queued" || x.status === "waiting" ? Date.parse(x.run_after) <= t : x.status === "running" && (x.claimed_by !== worker || t - Date.parse(x.heartbeat_at ?? x.updated_at) > SILENT_MS)));
    if (!j) return null;
    Object.assign(j, { status: "running", claimed_by: worker, heartbeat_at: now(), attempts: j.attempts + 1, updated_at: now() });
    save(list);
    return { ...j };
  }
  const { data, error } = await createAdminClient().rpc("claim_job", { p_worker: worker });
  if (error) throw new Error(error.message);
  const row = (Array.isArray(data) ? data[0] : data) as Job | null;
  return row?.id ? row : null;
}

/** Writes to a job this worker still holds. False: another server has taken it over, so this one must stop. */
export async function saveJob(id: string, worker: string, patch: JobPatch): Promise<boolean> {
  if (isDemo()) {
    const list = load(), j = list.find((x) => x.id === id);
    if (!j || j.claimed_by !== worker) return false;
    Object.assign(j, patch, { updated_at: now() });
    save(list);
    return true;
  }
  const { data, error } = await createAdminClient().from("jobs").update(patch).eq("id", id).eq("claimed_by", worker).select("id");
  if (error) throw new Error(error.message);
  return !!data?.length;
}
