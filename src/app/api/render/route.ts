import { after, NextResponse } from "next/server";
import { readJson } from "@/lib/body";
import { isDemo } from "@/lib/demo";
import { demoStartRender } from "@/lib/demo/api";
import { z } from "zod";
import { handleRouteError, HttpError, requireUser } from "@/lib/auth";
import { enqueueRender, queueLength } from "@/lib/render/job";
import { VIDEO_EXPIRED } from "@/lib/render/expiry";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { SceneTimelineSchema } from "@/remotion/schema";
import { TRIAL_MAX_SEC } from "@/remotion/meta";

export const runtime = "nodejs";
export const maxDuration = 800;

const BodySchema = z.object({ projectId: z.string().uuid(), version: z.number().int().min(1).max(3).optional() });

/** Deducts one credit (or the free trial) atomically, then renders the MP4 in the background. */
export async function POST(req: Request) {
  if (isDemo()) return demoStartRender(req);
  try {
    const user = await requireUser();
    const parsed = BodySchema.safeParse(await readJson(req, 16 * 1024));
    if (!parsed.success) throw new HttpError(400, "projectId is required");

    const supabase = await createClient();
    const { data: project, error } = await supabase.from("projects").select("id,timeline,versions,charge").eq("id", parsed.data.projectId).single();
    if (error || !project) throw new HttpError(404, "Project not found");
    // the version asked for (or the one on show); a reel paid for when it was generated downloads without a charge
    const list = (project.versions ?? []) as { n: number; timeline: unknown }[];
    const ver = list.find((v) => v.n === Number(parsed.data.version)) ?? list.at(-1);
    const timeline = SceneTimelineSchema.parse(ver?.timeline ?? project.timeline);

    const admin = createAdminClient();
    const { data, error: rpcError } = project.charge
      ? await admin.rpc("start_paid_render", { p_user_id: user.id, p_project_id: project.id, p_version: ver?.n ?? 1 })
      : await admin.rpc("consume_render_credit", { p_user_id: user.id, p_project_id: project.id });
    if (rpcError) {
      if (rpcError.message.includes("INSUFFICIENT_CREDITS")) {
        throw new HttpError(402, "You have no credits left. Buy a credit pack to export more videos.");
      }
      if (rpcError.message.includes("VIDEO_EXPIRED")) throw new HttpError(410, VIDEO_EXPIRED);
      if (rpcError.message.includes("RENDER_BUSY")) throw new HttpError(429, "You already have reels rendering. Wait for one to finish, then try again.");
      if (rpcError.message.includes("RENDER_LIMIT")) throw new HttpError(429, "You have exported many reels in the last 24 hours. Try again tomorrow.");
      throw new Error(rpcError.message);
    }
    const reservation = (Array.isArray(data) ? data[0] : data) as {
      render_id: string;
      charge_type: "credit" | "trial";
      watermark: boolean;
      credits_left: number;
    };

    const job = {
      renderId: reservation.render_id,
      userId: user.id,
      timeline,
      watermark: reservation.watermark,
      maxDurationSec: reservation.charge_type === "trial" ? TRIAL_MAX_SEC : null,
    };
    const position = queueLength();
    after(() => enqueueRender(job));

    return NextResponse.json({
      renderId: reservation.render_id,
      chargeType: reservation.charge_type,
      watermark: reservation.watermark,
      creditsLeft: reservation.credits_left,
      queuePosition: position,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
