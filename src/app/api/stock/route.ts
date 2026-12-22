import { NextResponse } from "next/server";
import { getProfile, handleRouteError, HttpError, requireUser } from "@/lib/auth";
import { readJson } from "@/lib/body";
import { isDemo } from "@/lib/demo";
import { demoStock } from "@/lib/demo/api";
import { anotherAsk, linkStock, StockBody, storyFor } from "@/lib/stock";
import { saveDraft } from "@/lib/draft-save";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * A story for a user who has no script: { template, language, seconds, genres }, as a new draft. With `projectId`, another
 * story in that draft ("আরেকটা গল্প দেখান"), with the genres, length and style it was made with.
 */
export async function POST(req: Request) {
  if (isDemo()) return demoStock(req);
  try {
    const user = await requireUser();
    const parsed = StockBody.safeParse(await readJson(req, 32 * 1024));
    if (!parsed.success) throw new HttpError(400, "We could not read your choice. Reload the page and try again.");
    const b = parsed.data, admin = createAdminClient();
    const { credits } = await getProfile(user.id);
    let old: { id: string; stage: string; charge: unknown; prompt: string | null; template: string } | null = null;
    if (b.projectId) {
      const { data } = await admin.from("projects").select("id,stage,charge,prompt,template").eq("id", b.projectId).eq("user_id", user.id).maybeSingle();
      if (!data) throw new HttpError(404, "Project not found");
      old = data;
    }
    const ask = anotherAsk(old, b), id = old?.id ?? crypto.randomUUID();
    if (typeof ask === "string") throw new HttpError(409, ask);
    const { timeline, prompt, source, scriptId } = await storyFor(user.id, ask, { credits, tag: id, ticket: b.ticket ? `${user.id}:${b.ticket}` : undefined });
    const fields = { title: timeline.title, prompt, template: timeline.template, aspect_ratio: timeline.aspectRatio, language: timeline.language, timeline, rewrites: 0 };
    // written by the server, like every draft (users have no INSERT grant); a draft made into a reel meanwhile stays as it is
    if (old) await saveDraft(user.id, id, fields);
    else {
      const { error } = await admin.from("projects").insert({ id, user_id: user.id, stage: "script", ...fields });
      if (error) throw new Error(error.message);
    }
    await linkStock(user.id, id, scriptId);
    return NextResponse.json({ id, source, timeline });
  } catch (err) {
    return handleRouteError(err);
  }
}
