import { NextResponse } from "next/server";
import { readJson } from "@/lib/body";
import { isDemo } from "@/lib/demo";
import { demoRegenerate } from "@/lib/demo/api";
import { regenerateReel } from "@/lib/reels";
import { work } from "@/lib/llm";
import { DRAFT_BUDGET_MS } from "@/lib/drafting";
import { handleRouteError, requireUser } from "@/lib/auth";

export const runtime = "nodejs";
export const maxDuration = 300;

/** A new version of the reel from what the user asked to change (two per reel). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (isDemo()) return demoRegenerate(req, id);
  try {
    const user = await requireUser();
    const body = (((await readJson(req, 32 * 1024)) ?? {})) as { feedback?: unknown };
    return NextResponse.json(await work({ budgetMs: DRAFT_BUDGET_MS, tag: id }, () => regenerateReel(user.id, id, typeof body.feedback === "string" ? body.feedback : "")));
  } catch (err) {
    return handleRouteError(err);
  }
}
