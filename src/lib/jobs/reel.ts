import "server-only";
import { listSeries } from "../canon/store";
import { pickSeries } from "../canon/pick";
import { HttpError } from "../auth";
import { isDemo } from "../demo";
import { now, read, tx } from "../demo/store";
import { APPROVE_BUDGET_MS } from "../drafting";
import { directStage, work } from "../llm";
import { createAdminClient } from "../supabase/admin";
import { rowOrNull } from "../supabase/row";
import type { ReelVersion } from "../versions";
import { SceneTimelineSchema, type SceneTimeline } from "@/remotion/schema";
import { readRecipe, type Recipe } from "@/remotion/recipe";
import type { Job } from "./store";

/** What a job reads and writes of a reel, in the demo's file and in the database: the same rules for both. */
type Reel = { stage: "script" | "approved"; prompt: string; timeline: SceneTimeline };
type Who = Pick<Job, "user_id" | "project_id">;
const gone = () => new HttpError(404, "Project not found");

async function rowOf(j: Who) {
  const row = isDemo()
    ? read((db) => db.projects.find((p) => p.id === j.project_id && p.user_id === j.user_id) ?? null)
    : await rowOrNull(createAdminClient().from("projects").select("stage,prompt,timeline").eq("id", j.project_id).eq("user_id", j.user_id).maybeSingle());
  if (!row) throw gone();
  return row;
}
/** Whether the reel still waits to be staged; answers for a reel whose data cannot be drawn too. A deleted one does not wait. */
export const isUnstaged = async (j: Who): Promise<boolean> => { try { return (await rowOf(j)).stage === "script"; } catch (e) { if ((e as { status?: number }).status === 404) return false; throw e; } };
export async function reelOf(j: Who): Promise<Reel> {
  const row = await rowOf(j);
  return { stage: row.stage === "script" ? "script" : "approved", prompt: row.prompt ?? "", timeline: SceneTimelineSchema.parse(row.timeline) };
}

/** The music under this customer's last reels, newest first, so the next one plays something else. Never in the way. */
export async function knownMusic(j: Who): Promise<string[]> {
  try {
    const rows: { timeline: unknown }[] = isDemo()
      ? read((db) => db.projects.filter((p) => p.user_id === j.user_id && p.id !== j.project_id).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 6))
      : (await createAdminClient().from("projects").select("timeline").eq("user_id", j.user_id).neq("id", j.project_id).order("created_at", { ascending: false }).limit(6)).data ?? [];
    return rows.flatMap((r) => { const u = (r.timeline as { soundMix?: { music?: { url?: unknown } } } | null)?.soundMix?.music?.url; return typeof u === "string" ? [u] : []; });
  } catch { return []; }
}

/**
 * The people of this customer's last reels, two of each: the design team makes nobody who looks just like them. Read as
 * plain data and never in the way: a reel that cannot be read counts as nobody.
 */
export async function knownPeople(j: Who): Promise<Recipe[]> {
  try {
    const rows: { timeline: unknown }[] = isDemo()
      ? read((db) => db.projects.filter((p) => p.user_id === j.user_id && p.id !== j.project_id).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 4))
      : (await createAdminClient().from("projects").select("timeline").eq("user_id", j.user_id).neq("id", j.project_id).order("created_at", { ascending: false }).limit(4)).data ?? [];
    return rows.flatMap((r) => { const c = (r.timeline as { characters?: { recipe?: unknown }[] } | null)?.characters; return (Array.isArray(c) ? c : []).slice(0, 2).flatMap((x) => { const q = x?.recipe ? readRecipe(x.recipe) : undefined; return q ? [q] : []; }); });
  } catch { return []; }
}
/** The script is final: the design team and the director turn it into a staged reel. */
export async function stageReel(j: Who, timeline: SceneTimeline): Promise<SceneTimeline> {
  // the user's series, when this script's cast belongs to one (A15): canon looks and voices stay locked
  const series = await listSeries(j.user_id).then((l) => pickSeries(l, timeline)).catch(() => null);
  const known = series ? [] : await knownPeople(j);
  const source = await reelOf(j).then((r) => r.prompt).catch(() => "");
  return (await work({ budgetMs: APPROVE_BUDGET_MS, tag: j.project_id }, () => directStage(timeline, { page: j.user_id, ...(source ? { source } : {}), ...(series ? { series } : {}), ...(known.length ? { known } : {}) }))).timeline;
}

/** Only over the script it was staged from: when two servers staged the same reel, the first one stands (it may be voiced already). */
export async function saveStaged(j: Who, timeline: SceneTimeline): Promise<void> {
  const versions: ReelVersion[] = [{ n: 1, timeline, feedback: null, created_at: now() }], patch = { stage: "approved" as const, timeline, versions, versions_made: 1, keep: null, updated_at: now() };
  if (isDemo()) { tx((db) => { const p = db.projects.find((x) => x.id === j.project_id); if (!p) throw gone(); if ((p.stage ?? "approved") === "script") Object.assign(p, patch); }); return; }
  const { data, error } = await createAdminClient().from("projects").update(patch).eq("id", j.project_id).eq("user_id", j.user_id).eq("stage", "script").select("id");
  if (error) throw new Error(error.message);
  if (!data?.length) await rowOf(j); // staged already, or deleted (then this throws)
}

const same = (a: unknown, b: unknown) => JSON.stringify(SceneTimelineSchema.parse(a)) === JSON.stringify(b);
/**
 * Saves the voiced reel, unless it changed since `was` was read (false). The version whose timeline was on show gets
 * its voices too; a timeline that matches no version is not written into the versions.
 */
export async function saveVoiced(j: Who, was: SceneTimeline, next: SceneTimeline): Promise<boolean> {
  const versionsOf = (list: ReelVersion[] | null | undefined) => {
    const cur = (list ?? []).find((v) => same(v.timeline, was));
    return cur ? { versions: list!.map((v) => (v === cur ? { ...v, timeline: next } : v)) } : {};
  };
  if (isDemo()) return tx((db) => {
    const p = db.projects.find((x) => x.id === j.project_id);
    if (!p) throw gone();
    if (!same(p.timeline, was)) return false;
    Object.assign(p, versionsOf(p.versions), { timeline: next, updated_at: now() });
    return true;
  });
  const admin = createAdminClient();
  const row = await rowOrNull(admin.from("projects").select("timeline,versions,updated_at").eq("id", j.project_id).eq("user_id", j.user_id).maybeSingle());
  if (!row) throw gone();
  if (!same(row.timeline, was)) return false;
  // `updated_at` moves with every write (projects_touch): nothing written in between is lost
  const { data, error } = await admin.from("projects").update({ ...versionsOf(row.versions as ReelVersion[]), timeline: next }).eq("id", j.project_id).eq("user_id", j.user_id).eq("updated_at", row.updated_at).select("id");
  if (error) throw new Error(error.message);
  return !!data?.length;
}

/** The reel could not be made: its credit (or the free reel) comes back, once. */
export async function giveBack(j: Who): Promise<boolean> {
  if (isDemo()) return (await import("../demo/api")).refundDemoReel(j.user_id, j.project_id);
  const { data, error } = await createAdminClient().rpc("refund_reel", { p_user_id: j.user_id, p_project_id: j.project_id });
  if (error) throw new Error(`the refund failed: ${error.message}`);
  return !!data;
}
