import "server-only";
import { isDemo } from "@/lib/demo";
import { read } from "@/lib/demo/store";
import type { ProjectStage } from "@/lib/script";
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
    : (await (await createClient()).from("projects").select("id,title,prompt,timeline,stage,rewrites,versions,keep,charge").eq("id", id).maybeSingle()).data;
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
    reel: versionsView({ versions: row.versions ?? [], keep: row.keep ?? null, charge: row.charge ?? null }),
  };
}
