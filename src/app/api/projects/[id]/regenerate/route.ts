import { after, NextResponse } from "next/server";
import { readJson } from "@/lib/body";
import { handleRouteError, HttpError, requireUser } from "@/lib/auth";
import { reelOf } from "@/lib/jobs/reel";
import { kickJobs, waitForJob } from "@/lib/jobs/run";
import { jobView } from "@/lib/jobs/view";
import { regenerateReel, reelVersions } from "@/lib/reels";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * A new version of the reel from what the user asked to change (two per reel). A job makes it: with ?background=1 the
 * answer comes at once and the page polls /api/projects/[id]/job; without it the request waits until the version is
 * staged, as it always did (scripts). A closed tab stops nothing either way.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    const user = await requireUser(), background = new URL(req.url).searchParams.get("background") === "1";
    const body = ((await readJson(req, 32 * 1024)) ?? {}) as { feedback?: unknown };
    const job = await regenerateReel(user.id, id, typeof body.feedback === "string" ? body.feedback : "");
    after(kickJobs);
    if (background) return NextResponse.json({ job: jobView(job) }, { status: 202 });
    void kickJobs();
    const end = await waitForJob(user.id, id, job.id, 290_000, true);
    if (end?.status === "failed" && !end.data.version) throw new HttpError(end.data.code ?? 500, jobView(end).error ?? "The new version could not be made. This change is not counted: you can ask again.");
    if (!end) return NextResponse.json({ job: jobView(job) }, { status: 202 });
    return NextResponse.json({ timeline: (await reelOf({ user_id: user.id, project_id: id })).timeline, version: end.data.version, scope: end.data.scope, ...(await reelVersions(user.id, id)) });
  } catch (err) {
    return handleRouteError(err);
  }
}
