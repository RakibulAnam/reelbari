import "server-only";
import { HttpError } from "./auth";
import { isDemo } from "./demo";
import { now, tx } from "./demo/store";
import { createAdminClient } from "./supabase/admin";
import { SceneTimelineSchema, type SceneTimeline } from "@/remotion/schema";

/**
 * The one way a script draft is replaced (a rewrite, another story, an edit). Writing takes minutes and the page may
 * be open twice, so what was true at the start is checked again in the write itself: a draft that is charged is being
 * made into a reel and never changes under it, whatever finishes last.
 */
export const ALREADY_REEL = "This script is already a reel.";
export const DRAFT_CHANGED = "This script changed while we were working on it. Reload the page to see it as it is now. No free rewrite was used.";

const same = (a: unknown, b: unknown) => { const x = SceneTimelineSchema.safeParse(a), y = SceneTimelineSchema.safeParse(b); return x.success && y.success && JSON.stringify(x.data) === JSON.stringify(y.data); };
export type DraftFields = { timeline: SceneTimeline; title: string; prompt?: string; template?: string; aspect_ratio?: string; language?: string; rewrites?: number };

/** Saves over a draft, or throws 409. `was`: the script the new one was made from; if another took its place meanwhile, that one stays. */
export async function saveDraft(userId: string, id: string, fields: DraftFields, was?: unknown): Promise<void> {
  if (isDemo()) {
    tx((db) => {
      const p = db.projects.find((x) => x.id === id && x.user_id === userId);
      if (!p) throw new HttpError(404, "Project not found");
      if ((p.stage ?? "approved") !== "script" || p.charge) throw new HttpError(409, ALREADY_REEL);
      if (was !== undefined && !same(p.timeline, was)) throw new HttpError(409, DRAFT_CHANGED);
      Object.assign(p, fields, { updated_at: now() });
    });
    return;
  }
  const admin = createAdminClient();
  // `updated_at` moves with every write (projects_touch), so the script checked here is the one written over
  for (let i = 0; i < 4; i++) {
    const { data: row, error: e } = await admin.from("projects").select("stage,charge,timeline,updated_at").eq("id", id).eq("user_id", userId).maybeSingle();
    if (e) throw new Error(e.message);
    if (!row) throw new HttpError(404, "Project not found");
    if (row.stage !== "script" || row.charge) throw new HttpError(409, ALREADY_REEL);
    if (was !== undefined && !same(row.timeline, was)) throw new HttpError(409, DRAFT_CHANGED);
    const { data, error } = await admin.from("projects").update(fields).eq("id", id).eq("user_id", userId).eq("stage", "script").is("charge", null).eq("updated_at", row.updated_at).select("id");
    if (error) throw new Error(error.message);
    if (data?.length) return;
  }
  throw new HttpError(409, DRAFT_CHANGED);
}
