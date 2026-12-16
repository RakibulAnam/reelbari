import { NextResponse } from "next/server";
import { z } from "zod";
import { spendAiCall } from "@/lib/usage";
import { getProfile, handleRouteError, HttpError, requireUser } from "@/lib/auth";
import { isDemo } from "@/lib/demo";
import { demoRewrite } from "@/lib/demo/api";
import { generateTimeline } from "@/lib/llm";
import { MAX_REWRITES, rewriteInput } from "@/lib/script";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { SceneTimelineSchema } from "@/remotion/schema";

export const runtime = "nodejs";
export const maxDuration = 90;

const Body = z.object({ feedback: z.string().trim().max(600).default("") });

/** Rewrites a script draft with the user's change request. Free, up to MAX_REWRITES times per script. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (isDemo()) return demoRewrite(req, id);
  try {
    const user = await requireUser();
    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) throw new HttpError(400, z.prettifyError(parsed.error));

    const supabase = await createClient();
    const { data: project } = await supabase.from("projects").select("id,prompt,timeline,stage,rewrites").eq("id", id).maybeSingle();
    if (!project) throw new HttpError(404, "Project not found");
    if (project.stage !== "script") throw new HttpError(409, "This script is already a reel.");
    if (project.rewrites >= MAX_REWRITES) throw new HttpError(429, `You have used all ${MAX_REWRITES} rewrites for this script.`);
    const prev = SceneTimelineSchema.parse(project.timeline);
    const profile = await getProfile(user.id);
    await spendAiCall(user.id, "rewrite");

    const { timeline } = await generateTimeline(rewriteInput(project.prompt, prev, profile.credits === 0, parsed.data.feedback));
    // a draft the AI failed to write does not use up a free rewrite
    const rewrites = prev.writer === "fallback" ? project.rewrites : project.rewrites + 1;
    const { error } = await createAdminClient()
      .from("projects")
      .update({ timeline, title: timeline.title, rewrites, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) throw new Error(error.message);
    return NextResponse.json({ timeline, rewritesLeft: MAX_REWRITES - rewrites });
  } catch (err) {
    return handleRouteError(err);
  }
}
