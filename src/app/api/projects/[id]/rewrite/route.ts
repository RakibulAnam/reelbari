import { NextResponse } from "next/server";
import { readJson } from "@/lib/body";
import { z } from "zod";
import { spendAiCall } from "@/lib/usage";
import { getProfile, handleRouteError, HttpError, requireUser } from "@/lib/auth";
import { isDemo } from "@/lib/demo";
import { demoRewrite } from "@/lib/demo/api";
import { ALREADY_REEL, saveDraft } from "@/lib/draft-save";
import { generateTimeline, work } from "@/lib/llm";
import { DRAFT_BUDGET_MS, screenChange } from "@/lib/drafting";
import { MAX_REWRITES, rewriteInput } from "@/lib/script";
import { createClient } from "@/lib/supabase/server";
import { SceneTimelineSchema } from "@/remotion/schema";

export const runtime = "nodejs";
export const maxDuration = 300;

const Body = z.object({ feedback: z.string().trim().max(600).default("") });

/** Rewrites a script draft with the user's change request. Free, up to MAX_REWRITES times per script. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (isDemo()) return demoRewrite(req, id);
  try {
    const user = await requireUser();
    const parsed = Body.safeParse(((await readJson(req, 16 * 1024)) ?? {}));
    if (!parsed.success) throw new HttpError(400, z.prettifyError(parsed.error));

    const supabase = await createClient();
    const { data: project } = await supabase.from("projects").select("id,prompt,timeline,stage,rewrites,charge").eq("id", id).maybeSingle();
    if (!project) throw new HttpError(404, "Project not found");
    // a charged script is being made into a reel right now
    if (project.stage !== "script" || project.charge) throw new HttpError(409, ALREADY_REEL);
    if (project.rewrites >= MAX_REWRITES) throw new HttpError(429, `You have used all ${MAX_REWRITES} rewrites for this script.`);
    // the change text gets the same free harm guard as the topic, before the AI call is spent
    screenChange(parsed.data.feedback);
    const prev = SceneTimelineSchema.parse(project.timeline);
    const profile = await getProfile(user.id);
    await spendAiCall(user.id, "rewrite");

    const { timeline } = await work({ budgetMs: DRAFT_BUDGET_MS, tag: id }, () => generateTimeline(rewriteInput(project.prompt, prev, profile.credits === 0, parsed.data.feedback)));
    // a draft the AI failed to write does not use up a free rewrite
    const rewrites = prev.writer === "fallback" ? project.rewrites : project.rewrites + 1;
    // the reel may have been ordered, or the draft replaced, while the AI wrote: then this rewrite is dropped and not counted
    await saveDraft(user.id, id, { timeline, title: timeline.title, rewrites }, project.timeline);
    return NextResponse.json({ timeline, rewritesLeft: MAX_REWRITES - rewrites });
  } catch (err) {
    return handleRouteError(err);
  }
}
