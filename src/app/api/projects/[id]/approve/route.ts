import { after, NextResponse } from "next/server";
import { z } from "zod";
import { getProfile, handleRouteError, HttpError, requireUser } from "@/lib/auth";
import { isDemo } from "@/lib/demo";
import { readJson } from "@/lib/body";
import { approvalBlock } from "@/lib/director/plan";
import { giveBack, reelOf } from "@/lib/jobs/reel";
import { kickJobs, waitForJob } from "@/lib/jobs/run";
import { addJob, isActive, latestJob } from "@/lib/jobs/store";
import { jobView } from "@/lib/jobs/view";
import { chargeReel } from "@/lib/reels";
import { saidBy } from "@/lib/script";
import { longest, rowsOf, rowsSeconds, tooLongNow } from "@/lib/script/edit";
import { allowBuild, spendVoice } from "@/lib/usage";

export const runtime = "nodejs";
export const maxDuration = 300;

const Body = z.object({ said: z.array(z.string().max(2000)).max(60).optional() });
const NOT_THIS_ONE = "This script has changed since you opened this page. Reload it, read the new one, and make the reel if you like it. No credit was used.";

/**
 * The user accepted the script: the credit is taken, and a job makes the reel (cast, sets, direction, then voices).
 * The answer comes at once with ?background=1 (the page then polls /api/projects/[id]/job); without it the request
 * waits until the reel is staged, as it always did (scripts). Either way a closed tab stops nothing.
 * The page sends what the script on it says (`said`): a credit never buys a script the user has not read (a rewrite
 * from another tab may have finished in between). Once charged, the draft cannot change (src/lib/draft-save.ts).
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    const user = await requireUser(), background = new URL(req.url).searchParams.get("background") === "1";
    const who = { user_id: user.id, project_id: id };
    const body = Body.safeParse((await readJson(req, 64 * 1024).catch(() => null)) ?? {}), read = body.success ? body.data.said : undefined;
    const isRead = (t: Parameters<typeof saidBy>[0]) => !read || read.map((x) => x.trim()).join("\n") === saidBy(t).join("\n");
    const reel = await reelOf(who);
    if (reel.stage !== "script") return NextResponse.json({ ok: true });
    let job = await latestJob(user.id, id), charge: { type: "credit" | "trial"; creditsLeft: number } | null = null;
    if (!job || !isActive(job)) {
      const blocked = approvalBlock(reel.timeline, reel.prompt);
      if (blocked) throw new HttpError(409, blocked);
      if (!isRead(reel.timeline)) throw new HttpError(409, NOT_THIS_ONE);
      // its owner may have put more into it by hand than one reel holds: nothing is charged for a film that would be cut
      if (reel.timeline.left) { const now = rowsSeconds(reel.timeline, rowsOf(reel.timeline)), limit = longest((await getProfile(user.id)).credits); if (tooLongNow(now, limit)) throw new HttpError(409, `This film is about ${Math.round(now)} seconds and this reel can be ${limit}. Leave something out first.`); }
      if (reel.timeline.voice.provider === "openai" && !isDemo() && (await getProfile(user.id)).plan === "free") throw new HttpError(403, "Pro voices require a paid pack. Switch to a free Edge voice.");
      await allowBuild(user.id);
      await spendVoice(user.id, "voice");
      // the reel is generated now: this is where the credit is charged; the job gives it back if the reel cannot be made
      charge = await chargeReel(user.id, id);
      // a rewrite may have been saved in the moment before the charge closed the draft
      if (!isRead((await reelOf(who)).timeline)) { await giveBack(who); throw new HttpError(409, NOT_THIS_ONE); }
      try { job = await addJob(user.id, id, "make"); }
      catch (e) { await giveBack(who); throw e; }
    }
    after(kickJobs);
    const paid = charge ? { chargeType: charge.type, creditsLeft: charge.creditsLeft } : {};
    if (background) return NextResponse.json({ ok: true, job: jobView(job), ...paid }, { status: 202 });
    void kickJobs();
    const end = await waitForJob(user.id, id, job.id, 290_000, true);
    if (end?.status === "failed" && end.step !== "voice") throw new HttpError(end.data.code ?? 500, jobView(end).error ?? "The reel could not be made. Your credit was returned.");
    return end ? NextResponse.json({ ok: true, ...paid }) : NextResponse.json({ ok: true, job: jobView(job), ...paid }, { status: 202 });
  } catch (err) {
    return handleRouteError(err);
  }
}
