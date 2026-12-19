import { NextResponse } from "next/server";
import { readJson } from "@/lib/body";
import { isDemo } from "@/lib/demo";
import { demoVersion } from "@/lib/demo/api";
import { chooseVersion } from "@/lib/reels";
import { handleRouteError, requireUser } from "@/lib/auth";

export const runtime = "nodejs";

/** Look at one of the reel's versions ({ show }) or say which one to keep ({ keep }). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (isDemo()) return demoVersion(req, id);
  try {
    const user = await requireUser();
    const body = (((await readJson(req, 16 * 1024)) ?? {})) as { show?: unknown; keep?: unknown };
    return NextResponse.json(await chooseVersion(user.id, id, body));
  } catch (err) {
    return handleRouteError(err);
  }
}
