import { after, NextResponse } from "next/server";
import { readJson } from "@/lib/body";
import { isDemo } from "@/lib/demo";
import { demoStartRender } from "@/lib/demo/api";
import { z } from "zod";
import { handleRouteError, HttpError, requireUser } from "@/lib/auth";
import { NO_SERVER, serverRenders } from "@/lib/render/concurrency";
import { enqueueRender, queueLength } from "@/lib/render/job";
import { VIDEO_EXPIRED } from "@/lib/render/expiry";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { rowOrNull } from "@/lib/supabase/row";
import { FREE_DAY_FULL, freeReelsPerDay } from "@/lib/plans";
import { MADE_BEFORE, madeBefore } from "@/lib/made";
import { NOT_MADE, VERSION_GONE } from "@/lib/versions";
import { SceneTimelineSchema } from "@/remotion/schema";
import { trialCapSec } from "@/remotion/meta";

export const runtime = "nodejs";
export const maxDuration = 800;

const BodySchema = z.object({ projectId: z.string().uuid(), version: z.number().int().min(1).max(3).optional(), where: z.enum(["device", "server"]).default("server") });

/**
 * Starts a video: on the customer's own device (`where: "device"`, the default on the reel page), or in our render queue
 * where that is switched on. A reel is paid for once: a version that was already begun is the same render, wherever it
 * is made (start_render in supabase/schema.sql).
 */
export async function POST(req: Request) {
  if (isDemo()) return demoStartRender(req);
  try {
    const user = await requireUser();
    const parsed = BodySchema.safeParse(await readJson(req, 16 * 1024));
    if (!parsed.success) throw new HttpError(400, "projectId is required");

    const onDevice = parsed.data.where === "device";
    if (!onDevice && !serverRenders()) throw new HttpError(409, NO_SERVER);

    const supabase = await createClient();
    const project = await rowOrNull(supabase.from("projects").select("id,stage,timeline,versions").eq("id", parsed.data.projectId).maybeSingle());
    if (!project) throw new HttpError(404, "Project not found");
    if (project.stage === "script") throw new HttpError(409, NOT_MADE);
    // the version asked for (or the one on show); a reel paid for when it was generated downloads without a charge
    const list = (project.versions ?? []) as { n: number; timeline: unknown }[];
    const asked = parsed.data.version, ver = asked ? list.find((v) => v.n === asked) : list.at(-1);
    if (asked && list.length && !ver) throw new HttpError(404, VERSION_GONE);
    // (told before anything is charged)
    if (madeBefore(ver?.timeline ?? project.timeline)) throw new HttpError(409, MADE_BEFORE);
    const timeline = SceneTimelineSchema.parse(ver?.timeline ?? project.timeline);

    const admin = createAdminClient();
    const { data, error: rpcError } = await admin.rpc("start_render", { p_user_id: user.id, p_project_id: project.id, p_version: ver?.n ?? 1, p_device: onDevice, p_free_cap: freeReelsPerDay() });
    if (rpcError) {
      if (rpcError.message.includes("INSUFFICIENT_CREDITS")) {
        throw new HttpError(402, "You have no credits left. Buy a credit pack to export more videos.");
      }
      if (rpcError.message.includes("NOT_MADE")) throw new HttpError(409, NOT_MADE);
      if (rpcError.message.includes("FREE_DAILY_LIMIT")) throw new HttpError(429, FREE_DAY_FULL);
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
      status: string;
    };

    const job = {
      renderId: reservation.render_id,
      userId: user.id,
      timeline,
      watermark: reservation.watermark,
      maxDurationSec: reservation.charge_type === "trial" ? trialCapSec(timeline) : null,
    };
    const position = queueLength();
    if (reservation.status === "queued") after(() => enqueueRender(job));

    return NextResponse.json({
      renderId: reservation.render_id,
      status: reservation.status,
      chargeType: reservation.charge_type,
      watermark: reservation.watermark,
      creditsLeft: reservation.credits_left,
      queuePosition: position,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
