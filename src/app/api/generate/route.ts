import { NextResponse } from "next/server";
import { isDemo } from "@/lib/demo";
import { demoGenerate } from "@/lib/demo/api";
import { z } from "zod";
import { getProfile, handleRouteError, HttpError, requireUser } from "@/lib/auth";
import { writeDraft } from "@/lib/drafting";
import { createClient } from "@/lib/supabase/server";
import { LANGUAGES, LAUNCH_TEMPLATES } from "@/remotion/schema";
import { TRIAL_MAX_SEC } from "@/remotion/meta";

export const runtime = "nodejs";
export const maxDuration = 90;

const BodySchema = z.object({
  topic: z.string().trim().max(1500).default(""),
  // new reels can only use the art styles on offer (older ids still render for old projects)
  template: z.enum(LAUNCH_TEMPLATES),
  language: z.enum(LANGUAGES),
  targetSeconds: z.number().int().min(10).max(90).default(30),
});

/**
 * A new script draft. The user gives the art style, the language, the length and what they want; the
 * analysis works out the story, the cast, the designs and the voices (it may ask one question back: 422).
 */
export async function POST(req: Request) {
  if (isDemo()) return demoGenerate(req);
  try {
    const user = await requireUser();
    const parsed = BodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new HttpError(400, z.prettifyError(parsed.error));
    const body = parsed.data;

    const profile = await getProfile(user.id);
    // Trial users only get a 15s export, so script for 15s.
    const targetSeconds = profile.credits === 0 ? TRIAL_MAX_SEC : body.targetSeconds;

    const draft = await writeDraft(user.id, { topic: body.topic, template: body.template, language: body.language, targetSeconds });
    if (draft.kind === "question") return NextResponse.json({ question: draft.question }, { status: 422 });
    const { timeline, source } = draft;

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("projects")
      .insert({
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
