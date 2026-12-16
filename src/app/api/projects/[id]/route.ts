import { NextResponse } from "next/server";
import { isDemo } from "@/lib/demo";
import { demoDeleteProject, demoGetProject, demoPatchProject } from "@/lib/demo/api";
import { z } from "zod";
import { handleRouteError, HttpError, requireUser } from "@/lib/auth";
import { checkEdit } from "@/lib/director";
import { createClient } from "@/lib/supabase/server";
import { SceneTimelineSchema, type SceneTimeline } from "@/remotion/schema";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

async function loadOwned(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("projects").select("*").eq("id", id).single();
  if (error || !data) throw new HttpError(404, "Project not found");
  return { supabase, project: data as { id: string; timeline: SceneTimeline; title: string } };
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
    await requireUser();
    const { id } = await ctx.params;
    const body = (await req.json().catch(() => null)) as { timeline?: unknown } | null;
    const parsed = SceneTimelineSchema.safeParse(body?.timeline);
    if (!parsed.success) throw new HttpError(400, z.prettifyError(parsed.error));

    const { supabase, project } = await loadOwned(id);
    const prev = SceneTimelineSchema.safeParse(project.timeline);
    const checked = checkEdit(prev.success ? prev.data : null, parsed.data);
    if (!checked.ok) throw new HttpError(400, checked.error);
    const next = checked.timeline;

    const { data, error } = await supabase
      .from("projects")
      .update({ timeline: next, title: next.title, template: next.template, aspect_ratio: next.aspectRatio, language: next.language })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return NextResponse.json({ project: data, issues: checked.open });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  if (isDemo()) return demoDeleteProject((await ctx.params).id);
  try {
    await requireUser();
    const { id } = await ctx.params;
    const { supabase } = await loadOwned(id);
    const { error } = await supabase.from("projects").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
