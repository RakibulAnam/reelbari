import { NextResponse } from "next/server";
import { isDemo } from "@/lib/demo";
import { demoGetRender } from "@/lib/demo/api";
import { handleRouteError, HttpError, requireUser } from "@/lib/auth";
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
      .select("id,project_id,status,progress,video_url,watermark,charge_type,error,created_at,updated_at,expires_at")
      .eq("id", id)
      .single();
    if (error || !data) throw new HttpError(404, "Render not found");
    return NextResponse.json({ render: visibleRender(data) });
  } catch (err) {
    return handleRouteError(err);
  }
}
