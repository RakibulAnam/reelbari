import { NextResponse } from "next/server";
import { handleRouteError, requireUser } from "@/lib/auth";
import { deviceSource } from "@/lib/render/device/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The reel a device is about to draw: the version this render is of, its watermark and its length. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    return NextResponse.json(await deviceSource(user.id, (await ctx.params).id));
  } catch (err) {
    return handleRouteError(err);
  }
}
