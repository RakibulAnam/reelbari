import "server-only";
import { isDemo } from "@/lib/demo";
import { read } from "@/lib/demo/store";
import type { ProjectStage } from "@/lib/script";
import { createAdminClient } from "@/lib/supabase/admin";
import { rowOrNull } from "@/lib/supabase/row";
import { createClient } from "@/lib/supabase/server";
import { versionsView, type VersionsView } from "@/lib/versions";
import { SceneTimelineSchema, type SceneTimeline } from "@/remotion/schema";

export type LoadedProject = { id: string; title: string; prompt: string; stage: ProjectStage; rewrites: number; timeline: SceneTimeline; reel: VersionsView };

/** The signed-in user's project with a valid timeline, or null. */
export async function loadProject(id: string, userId: string): Promise<LoadedProject | null> {
  // versions past their deadline are removed before the page is shown
  if (isDemo()) (await import("@/lib/demo/api")).settleDemoProject(id);
  else await (await import("@/lib/reels")).settleProject(userId, id).catch(() => null);
  const row = isDemo()
    ? read((db) => db.projects.find((p) => p.id === id && p.user_id === userId) ?? null)
    : await rowOrNull((await createClient()).from("projects").select("id,title,prompt,timeline,stage,rewrites,versions,keep,charge,versions_made").eq("id", id).maybeSingle());
  if (!row) return null;
  const parsed = SceneTimelineSchema.safeParse(row.timeline);
  if (!parsed.success) return null;
  return {
    id: row.id,
    title: row.title,
    prompt: row.prompt ?? "",
    stage: row.stage === "script" ? "script" : "approved",
    rewrites: row.rewrites ?? 0,
    timeline: parsed.data,
    reel: versionsView({ versions: row.versions ?? [], keep: row.keep ?? null, charge: row.charge ?? null, versions_made: row.versions_made }),
  };
}

/** Removes a deleted reel's recorded lines from storage. A failure is logged and never stops the deletion itself. */
export async function removeVoices(userId: string, projectId: string): Promise<void> {
  const bucket = createAdminClient().storage.from("audio"), dir = `${userId}/${projectId}`;
  for (let i = 0; i < 20; i++) {
    const { data, error } = await bucket.list(dir, { limit: 100 });
    if (error || !data?.length) { if (error) console.error("[projects] the voices were not listed:", error.message); return; }
    const { error: rm } = await bucket.remove(data.map((f) => `${dir}/${f.name}`));
    if (rm) { console.error("[projects] the voices were not removed:", rm.message); return; }
  }
}
