import { NextResponse } from "next/server";
import { handleRouteError, HttpError, requireUser } from "@/lib/auth";
import { isDemo } from "@/lib/demo";
import { demoTakeFile } from "@/lib/demo/device";
import { deviceSource, maxUploadMb } from "@/lib/render/device/server";

export const runtime = "nodejs";

/** Demo only: takes the finished video. The live app gives the device a link to upload straight to storage. */
export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    if (!isDemo()) throw new HttpError(404, "Not found");
    const user = await requireUser(), { id } = await ctx.params;
    // the render is this user's, and it is waiting for a file
    if ((await deviceSource(user.id, id)).status !== "device") throw new HttpError(409, "This video is already here.");
    await demoTakeFile(id, req.body, maxUploadMb() * 1024 * 1024);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
