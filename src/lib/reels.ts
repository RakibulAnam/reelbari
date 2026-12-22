import "server-only";
import { FREE_DAY_FULL, freeReelsPerDay } from "./plans";
import { HttpError } from "./auth";
import { reviseReel } from "./revise";
import { screenChange } from "./drafting";
import { createAdminClient } from "./supabase/admin";
import { spendAiCall } from "./usage";
import { MAX_REGENERATIONS, MAX_VERSIONS, settle, versionsView, type ReelCharge, type ReelVersion } from "./versions";
import { SceneTimelineSchema } from "@/remotion/schema";

/**
 * The live (database) side of a reel's charge and versions. The same rules as the demo store (src/lib/demo/api.ts):
 * charged when generated, two regenerations from the user's change requests, the unchosen versions removed 24 hours
 * after the newest. NOT YET RUN against a real database: apply supabase/schema.sql (the "Reels" block) first.
 */
type Row = { id: string; user_id: string; prompt: string | null; timeline: unknown; stage: string | null; versions: ReelVersion[] | null; keep: number | null; charge: ReelCharge | null };
const COLS = "id,user_id,prompt,timeline,stage,versions,keep,charge";

async function load(userId: string, id: string): Promise<Row> {
  const { data } = await createAdminClient().from("projects").select(COLS).eq("id", id).eq("user_id", userId).maybeSingle();
  if (!data) throw new HttpError(404, "Project not found");
  return data as Row;
}

/** After the deadline only the chosen version (or the newest) remains. */
export async function settleProject(userId: string, id: string): Promise<Row> {
  const row = await load(userId, id);
  const r = settle({ versions: row.versions ?? [], keep: row.keep, charge: row.charge });
  if (!r.dropped.length) return row;
  const kept = r.next.versions![0];
  const admin = createAdminClient();
  await admin.from("projects").update({ versions: r.next.versions, keep: r.next.keep, timeline: kept.timeline, updated_at: new Date().toISOString() }).eq("id", id).eq("user_id", userId);
  const gone = r.dropped.map((d) => d.render_id).filter((x): x is string => !!x);
  if (gone.length) await admin.from("renders").delete().in("id", gone);
  return { ...row, versions: r.next.versions!, keep: r.next.keep ?? null, timeline: kept.timeline };
}

/** Takes the credit (or the free trial) for generating this reel. */
export async function chargeReel(userId: string, projectId: string): Promise<{ type: "credit" | "trial"; creditsLeft: number }> {
  const { data, error } = await createAdminClient().rpc("charge_reel", { p_user_id: userId, p_project_id: projectId, p_free_cap: freeReelsPerDay() });
  if (error) {
    if (error.message.includes("FREE_DAILY_LIMIT")) throw new HttpError(429, FREE_DAY_FULL);
    if (error.message.includes("INSUFFICIENT_CREDITS")) throw new HttpError(402, "You have no credits left. Buy a credit pack to make this reel.");
    throw new Error(error.message);
  }
  const r = (Array.isArray(data) ? data[0] : data) as { charge_type: "credit" | "trial"; credits_left: number };
  return { type: r.charge_type, creditsLeft: r.credits_left };
}
export async function refundReel(userId: string, projectId: string): Promise<void> {
  const { error } = await createAdminClient().rpc("refund_reel", { p_user_id: userId, p_project_id: projectId });
  if (error) console.error("[reels] the refund failed:", error.message);
}

export async function regenerateReel(userId: string, id: string, feedbackRaw: string) {
  const feedback = feedbackRaw.trim().slice(0, 600);
  const row = await settleProject(userId, id);
  if (row.stage === "script") throw new HttpError(409, "Make the reel first.");
  if (feedback.length < 4) throw new HttpError(400, "Say what should change, in a few words.");
  const versions = row.versions?.length ? row.versions : [{ n: 1, timeline: row.timeline, feedback: null, created_at: new Date().toISOString() }];
  if (versions.length >= MAX_VERSIONS) throw new HttpError(429, `A reel can be made again ${MAX_REGENERATIONS} times. You have used both.`);
  // the change text gets the same free harm guard as the topic, before the AI call is spent
  screenChange(feedback);
  await spendAiCall(userId, "regen");
  const { timeline, scope } = await reviseReel(SceneTimelineSchema.parse(row.timeline), row.prompt ?? "", feedback, row.charge?.type === "trial");
  const n = Math.max(...versions.map((v) => v.n)) + 1;
  const next = [...versions, { n, timeline, feedback, scope, created_at: new Date().toISOString() }];
  const { error } = await createAdminClient().from("projects").update({ timeline, title: timeline.title, versions: next, updated_at: new Date().toISOString() }).eq("id", id).eq("user_id", userId);
  if (error) throw new Error(error.message);
  return { timeline, version: n, scope, ...versionsView({ versions: next, keep: row.keep, charge: row.charge }) };
}

export async function chooseVersion(userId: string, id: string, body: { show?: unknown; keep?: unknown }) {
  const row = await settleProject(userId, id);
  const list = row.versions ?? [];
  const pick = (v: unknown) => list.find((x) => x.n === Number(v));
  const show = body.show !== undefined ? pick(body.show) : undefined, keep = body.keep !== undefined ? pick(body.keep) : undefined;
  if ((body.show !== undefined && !show) || (body.keep !== undefined && !keep)) throw new HttpError(404, "That version is no longer here.");
  const cur = show ?? keep;
  const patch = { ...(keep ? { keep: keep.n } : {}), ...(cur ? { timeline: cur.timeline, updated_at: new Date().toISOString() } : {}) };
  if (Object.keys(patch).length) await createAdminClient().from("projects").update(patch).eq("id", id).eq("user_id", userId);
  return { timeline: cur?.timeline ?? row.timeline, ...versionsView({ versions: list, keep: keep ? keep.n : row.keep, charge: row.charge }) };
}

/** what the reel page needs about the versions */
export async function reelVersions(userId: string, id: string) {
  const row = await settleProject(userId, id);
  return versionsView({ versions: row.versions ?? [], keep: row.keep, charge: row.charge });
}
