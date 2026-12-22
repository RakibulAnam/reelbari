import { readJson } from "@/lib/body";
import { after, NextResponse } from "next/server";
import { z } from "zod";
import { getProfile, handleRouteError, HttpError, requireUser } from "@/lib/auth";
import { isDemo } from "@/lib/demo";
import { reelOf } from "@/lib/jobs/reel";
import { jobWarning, kickJobs, waitForJob } from "@/lib/jobs/run";
import { addJob, isActive, latestJob } from "@/lib/jobs/store";
import { jobView } from "@/lib/jobs/view";
import { spendVoice } from "@/lib/usage";
import { unvoiced } from "@/lib/voice/record";
import { synthesize } from "@/lib/tts";
import { TTS_PROVIDERS } from "@/remotion/schema";

export const runtime = "nodejs";
export const maxDuration = 300;

const PreviewSchema = z.object({
  text: z.string().trim().min(1).max(300),
  voiceId: z.string().min(1).max(64),
  provider: z.enum(TTS_PROVIDERS).default("edge"),
});
const ProjectSchema = z.object({ projectId: z.string().uuid() });

/**
 * POST { text, voiceId, provider }  → audio/mpeg (voice preview)
 * POST { projectId }                → records every line that has no voice yet, in a background job (src/lib/jobs). With
 *                                     ?background=1 it answers at once with the job; without it, it waits and returns
 *                                     the voiced timeline, as before jobs. A closed tab stops nothing either way.
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await readJson(req, 16 * 1024);
    const plan = isDemo() ? null : (await getProfile(user.id)).plan;

    const preview = PreviewSchema.safeParse(body);
    if (preview.success && !(body && typeof body === "object" && "projectId" in body)) {
      if (preview.data.provider === "openai" && plan === "free") throw new HttpError(403, "Pro voices require a paid pack.");
      await spendVoice(user.id, "voice-preview");
      const result = await synthesize(preview.data.text, preview.data.provider, preview.data.voiceId);
      return new Response(new Uint8Array(result.audio), {
        headers: { "content-type": result.mime, "cache-control": "no-store", "x-audio-duration": String(result.durationSec) },
      });
    }

    const parsed = ProjectSchema.safeParse(body);
    if (!parsed.success) throw new HttpError(400, "Send { projectId } or { text, voiceId }.");

    const id = parsed.data.projectId, background = new URL(req.url).searchParams.get("background") === "1";
    const { stage, timeline } = await reelOf({ user_id: user.id, project_id: id });
    if (timeline.voice.provider === "openai" && plan === "free") {
      throw new HttpError(403, "Pro voices require a paid pack. Switch to a free Edge voice.");
    }
    // the voices of a reel that is being made are part of that job
    let job = await latestJob(user.id, id);
    if (!job || !isActive(job)) {
      if (stage === "script") throw new HttpError(409, "Make the reel first.");
      // only lines without a voice are voiced: a line whose words changed lost its audio when the edit was saved (checkEdit)
      const todo = unvoiced(timeline).length;
      if (!todo && timeline.soundMix) return NextResponse.json({ timeline });
      if (todo) await spendVoice(user.id, "voice");
      job = await addJob(user.id, id, "voice");
    }
    after(kickJobs);
    if (background) return NextResponse.json({ job: jobView(job) }, { status: 202 });
    void kickJobs();
    const end = await waitForJob(user.id, id, job.id, 290_000);
    if (end?.status === "failed") throw new HttpError(end.data.code ?? 500, jobView(end).error ?? "The voiceover could not be recorded.");
    if (!end || isActive(end)) throw new HttpError(503, end?.status === "waiting" ? "Today's voice limit is used up. The reel is saved, and its voices are recorded when the new day starts." : "The voices are still being recorded. Open the reel again in a minute.");
    return NextResponse.json({ timeline: (await reelOf({ user_id: user.id, project_id: id })).timeline, ...jobWarning(end) });
  } catch (err) {
    return handleRouteError(err);
  }
}
