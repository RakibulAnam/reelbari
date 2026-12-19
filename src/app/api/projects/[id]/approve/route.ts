import { NextResponse } from "next/server";
import { handleRouteError, HttpError, requireUser } from "@/lib/auth";
import { isDemo } from "@/lib/demo";
import { demoApprove } from "@/lib/demo/api";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { directStage, work } from "@/lib/llm";
import { chargeReel, refundReel } from "@/lib/reels";
import { spendAiCall } from "@/lib/usage";
import { SceneTimelineSchema, type SceneTimeline } from "@/remotion/schema";
import { listSeries } from "@/lib/canon/store";
import { pickSeries } from "@/lib/canon/pick";
import { approvalBlock } from "@/lib/director/plan";
import { APPROVE_BUDGET_MS } from "@/lib/drafting";

/** the user's series this script's cast belongs to; none (or a store error) is simply no series */
async function seriesFor(user: string, t: SceneTimeline) {
  try { return pickSeries(await listSeries(user), t); } catch { return null; }
}

export const runtime = "nodejs";
export const maxDuration = 300;

/** The user accepted the script: the draft becomes a reel and is no longer rewritten. */
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (isDemo()) return demoApprove(id);
  try {
    const user = await requireUser();
    const { data: project } = await (await createClient()).from("projects").select("id,timeline,stage,prompt").eq("id", id).maybeSingle();
    if (!project) throw new HttpError(404, "Project not found");
    let timeline = SceneTimelineSchema.parse(project.timeline);
    // the script is final: the design team and the director turn it into a staged reel
    let versions: unknown[] | undefined;
    if (project.stage === "script") {
      const blocked = approvalBlock(timeline, project.prompt ?? "");
      if (blocked) throw new HttpError(409, blocked);
      await spendAiCall(user.id, "code");
      // the reel is generated now: this is where the credit is charged; it comes back if the reel cannot be made
      await chargeReel(user.id, id);
      try {
        // the user's series, when this script's cast belongs to one (A15): canon looks and voices stay locked
        const series = await seriesFor(user.id, timeline);
        timeline = (await work({ budgetMs: APPROVE_BUDGET_MS, tag: id }, () => directStage(timeline, series ? { series } : {}))).timeline;
      } catch (e) {
        await refundReel(user.id, id);
        throw e;
      }
      versions = [{ n: 1, timeline, feedback: null, created_at: new Date().toISOString() }];
    }
    const { error } = await createAdminClient()
      .from("projects")
      .update({ stage: "approved", timeline, ...(versions ? { versions, keep: null } : {}), updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
