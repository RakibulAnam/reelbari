import { handleRouteError, requireUser } from "@/lib/auth";
import { deviceAudio } from "@/lib/render/device/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** The reel's voices, effects and music as one finished AAC file, for a video made on the customer's device. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    return new Response(new Uint8Array(await deviceAudio(user.id, (await ctx.params).id)), { headers: { "content-type": "audio/mp4", "cache-control": "private, no-store" } });
  } catch (err) {
    return handleRouteError(err);
  }
}
