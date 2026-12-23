import { after, NextResponse } from "next/server";
import { handleRouteError, requireUser } from "@/lib/auth";
import { reelOf } from "@/lib/jobs/reel";
import { jobWarning, kickJobs } from "@/lib/jobs/run";
import { isActive, latestJob } from "@/lib/jobs/store";
import { jobView } from "@/lib/jobs/view";
import { reelVersions } from "@/lib/reels";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** How far a reel's background work is. Once it is over, the reel itself comes along. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    const user = await requireUser();
    const job = await latestJob(user.id, id);
    // a page that asks also wakes the worker, in case this server has just been started
    if (isActive(job)) after(kickJobs);
    if (!job) return NextResponse.json({ job: null });
    return NextResponse.json({ job: jobView(job), ...(isActive(job) ? {} : { timeline: (await reelOf({ user_id: user.id, project_id: id })).timeline, ...jobWarning(job), ...(job.kind === "again" ? { reel: await reelVersions(user.id, id), version: job.data.version } : {}) }) });
  } catch (err) {
    return handleRouteError(err);
  }
}
