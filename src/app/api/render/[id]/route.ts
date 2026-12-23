import { NextResponse } from "next/server";
import { z } from "zod";
import { readJson } from "@/lib/body";
import { isDemo } from "@/lib/demo";
import { demoGetRender } from "@/lib/demo/api";
import { handleRouteError, HttpError, requireUser } from "@/lib/auth";
import { deviceTell } from "@/lib/render/device/server";
import { visibleRender } from "@/lib/render/expiry";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (isDemo()) return demoGetRender((await ctx.params).id);
  try {
    await requireUser();
    const { id } = await ctx.params;
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("renders")
      .select("id,project_id,status,progress,video_url,watermark,charge_type,refunded,error,created_at,updated_at,expires_at")
      .eq("id", id)
      .single();
    if (error || !data) throw new HttpError(404, "Render not found");
    return NextResponse.json({ render: visibleRender(data) });
  } catch (err) {
    return handleRouteError(err);
  }
}

const TellSchema = z.discriminatedUnion("do", [
  z.object({ do: z.literal("progress"), progress: z.number().min(0).max(1) }),
  z.object({ do: z.literal("upload"), bytes: z.number().int().positive() }),
  z.object({ do: z.literal("finish"), bytes: z.number().int().positive() }),
  z.object({ do: z.literal("failed"), detail: z.string().max(500).optional() }),
]);

/** The customer's device tells how its work on this video goes (src/lib/render/device/make.ts). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(), { id } = await ctx.params;
    const t = TellSchema.safeParse(await readJson(req, 4 * 1024));
    if (!z.string().uuid().safeParse(id).success) throw new HttpError(404, "Render not found");
    if (!t.success) throw new HttpError(400, "That is not something a device can say.");
    return NextResponse.json(await deviceTell(user.id, id, t.data));
  } catch (err) {
    return handleRouteError(err);
  }
}
