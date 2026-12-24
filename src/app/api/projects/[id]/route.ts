import { NextResponse } from "next/server";
import { isDemo } from "@/lib/demo";
import { demoDeleteProject, demoGetProject, demoPatchProject } from "@/lib/demo/api";
import { removeVoices } from "@/lib/projects";
import { REEL_BUSY } from "@/lib/versions";
import { z } from "zod";
import { handleRouteError, HttpError, requireUser } from "@/lib/auth";
import { checkEdit } from "@/lib/director";
import { ALREADY_REEL, DRAFT_CHANGED } from "@/lib/draft-save";
import { rowOrNull } from "@/lib/supabase/row";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { readJson } from "@/lib/body";
import { MADE_BEFORE, madeBefore } from "@/lib/made";
import { SceneTimelineSchema, type SceneTimeline } from "@/remotion/schema";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

async function loadOwned(id: string) {
  const supabase = await createClient();
  const data = await rowOrNull(supabase.from("projects").select("*").eq("id", id).maybeSingle());
  if (!data) throw new HttpError(404, "Project not found");
  return { project: data as { id: string; timeline: SceneTimeline; title: string; stage: string; charge: unknown; updated_at: string } };
}

export async function GET(_req: Request, ctx: Ctx) {
  if (isDemo()) return demoGetProject((await ctx.params).id);
  try {
    await requireUser();
    const { id } = await ctx.params;
    const { project } = await loadOwned(id);
    return NextResponse.json({ project });
  } catch (err) {
    return handleRouteError(err);
  }
}

/**
 * Saving an edited script: it is parsed, then repaired like any AI draft (see checkEdit), and its
 * audio fields always come from the stored script, never from the request.
 */
export async function PATCH(req: Request, ctx: Ctx) {
  if (isDemo()) return demoPatchProject(req, (await ctx.params).id);
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const body = (await readJson(req, 512 * 1024)) as { timeline?: unknown } | null;
    const parsed = SceneTimelineSchema.safeParse(body?.timeline);
    if (!parsed.success) throw new HttpError(400, z.prettifyError(parsed.error));

    // checked against what is stored and written only if that is still stored (`updated_at` moves with every write):
    // a job may be staging the reel or saving its voices at this moment
    for (let i = 0; i < 4; i++) {
      const { project } = await loadOwned(id);
      if (project.stage === "script" && project.charge) throw new HttpError(409, ALREADY_REEL);
      if (madeBefore(project.timeline)) throw new HttpError(409, MADE_BEFORE);
      const prev = SceneTimelineSchema.safeParse(project.timeline);
      const checked = checkEdit(prev.success ? prev.data : null, parsed.data);
      if (!checked.ok) throw new HttpError(400, checked.error);
      const next = checked.timeline;
      // written with the service role (the timeline column is not writable by users directly: every edit goes through checkEdit)
      const { data, error } = await createAdminClient()
        .from("projects")
        .update({ timeline: next, title: next.title, template: next.template, aspect_ratio: next.aspectRatio, language: next.language })
        .eq("id", id)
        .eq("user_id", user.id)
        .eq("updated_at", project.updated_at)
        .select("*");
      if (error) throw new Error(error.message);
      if (data?.length) return NextResponse.json({ project: data[0], issues: checked.open });
    }
    throw new HttpError(409, DRAFT_CHANGED);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  if (isDemo()) return demoDeleteProject((await ctx.params).id);
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    await loadOwned(id);
    // in one step (delete_project in supabase/schema.sql): never under a job, and a credit for a reel that was not made comes back
    const { data, error } = await createAdminClient().rpc("delete_project", { p_user_id: user.id, p_project_id: id });
    if (error) { if (error.message.includes("REEL_BUSY")) throw new HttpError(409, REEL_BUSY); throw new Error(error.message); }
    if (!data) throw new HttpError(404, "Project not found");
    // its recorded voices go too (the video file is deleted within a day by itself)
    await removeVoices(user.id, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
