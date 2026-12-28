import { NextResponse } from "next/server";
import { draftBodyProblem, readJson } from "@/lib/body";
import { isDemo } from "@/lib/demo";
import { demoGenerate, demoQueue } from "@/lib/demo/api";
import { z } from "zod";
import { getProfile, handleRouteError, HttpError, requireUser } from "@/lib/auth";
import { ahead } from "@/lib/draft-queue";
import { writeDraft } from "@/lib/drafting";
import { createAdminClient } from "@/lib/supabase/admin";
import { LANGUAGES, TemplateField } from "@/remotion/schema";
import { MAX_PASTE, MAX_REEL_SEC, TRIAL_MAX_SEC } from "@/remotion/meta";

export const runtime = "nodejs";
export const maxDuration = 300;

const BodySchema = z.object({
  topic: z.string().trim().max(MAX_PASTE).default(""),
  template: TemplateField,
  language: z.enum(LANGUAGES),
  targetSeconds: z.number().int().min(10).max(MAX_REEL_SEC).default(30),
  // what the user saw their text read as (and could switch), and their yes to leaving out the lines they were shown
  as: z.enum(["script", "idea"]).optional(),
  cutOk: z.boolean().default(false),
  // or to the shorter version the writer makes
  shortOk: z.boolean().default(false),
  // this request's place in line (GET below asks for it)
  ticket: z.string().uuid().optional(),
});

/**
 * A new script draft. The user gives the art style, the language, the length and what they want; the
 * analysis works out the story, the cast, the designs and the voices (it may ask one question back: 422).
 */
export async function POST(req: Request) {
  if (isDemo()) return demoGenerate(req);
  try {
    const user = await requireUser();
    const parsed = BodySchema.safeParse(await readJson(req, 200 * 1024));
    if (!parsed.success) throw new HttpError(400, draftBodyProblem(parsed.error.issues));
    const body = parsed.data;

    const profile = await getProfile(user.id);
    // A free reel is written for its own length, so its ending is never cut off.
    const limit = profile.credits === 0 ? TRIAL_MAX_SEC : MAX_REEL_SEC;

    // the project's id is chosen first, so the draft's model calls are tagged with it (llm.ts work)
    const id = crypto.randomUUID();
    const draft = await writeDraft(user.id, { topic: body.topic, template: body.template, language: body.language, targetSeconds: body.targetSeconds, as: body.as, cutOk: body.cutOk, shortOk: body.shortOk, limit }, { tag: id, ticket: body.ticket ? `${user.id}:${body.ticket}` : undefined });
    if (draft.kind === "long") return NextResponse.json({ error: draft.error, long: { full: draft.full, limit: draft.limit, canCut: draft.canCut, canShorten: draft.canShorten, dropped: draft.dropped } }, { status: 409 });
    if (draft.kind === "question") return NextResponse.json({ question: draft.question }, { status: 422 });
    const { timeline, source } = draft;

    // inserted by the server: users have no INSERT grant on projects (supabase/schema.sql), so a row can never be
    // created with its own charge, stage or versions straight through the API
    const { data, error } = await createAdminClient()
      .from("projects")
      .insert({
        id,
        user_id: user.id,
        title: timeline.title,
        prompt: body.topic,
        template: timeline.template,
        aspect_ratio: timeline.aspectRatio,
        language: timeline.language,
        timeline,
        stage: "script",
      })
      .select("id")
      .single();
    if (error || !data) throw new Error(error?.message ?? "Could not save project");

    return NextResponse.json({ id: data.id, source });
  } catch (err) {
    return handleRouteError(err);
  }
}

/** GET ?ticket=…: how many people are ahead of this request (0: it is being written; null: not known here). */
export async function GET(req: Request) {
  if (isDemo()) return demoQueue(req);
  try {
    const user = await requireUser();
    return NextResponse.json({ ahead: ahead(`${user.id}:${new URL(req.url).searchParams.get("ticket") ?? ""}`) }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return handleRouteError(err);
  }
}
