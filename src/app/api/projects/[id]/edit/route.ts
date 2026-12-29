import { NextResponse } from "next/server";
import { z } from "zod";
import { handleRouteError, HttpError, requireUser } from "@/lib/auth";
import { readJson } from "@/lib/body";
import { ALREADY_REEL, DRAFT_CHANGED, saveDraft } from "@/lib/draft-save";
import { screenChange } from "@/lib/drafting";
import { reelOf } from "@/lib/jobs/reel";
import { cleanRow, isEmpty, MOST_ROWS, NARRATOR_ID, rowsOf, sameRows, speakersOf, withRows } from "@/lib/script/edit";
import { SceneTimelineSchema } from "@/remotion/schema";

export const runtime = "nodejs";

const Row = z.object({ id: z.string().regex(/^[\w-]{1,24}$/), who: z.string().max(24), say: z.string().max(600), see: z.string().max(600), screen: z.string().max(200), aside: z.string().max(300) });
const Rows = z.array(Row).min(1).max(MOST_ROWS);
const Beat = z.object({ who: z.string().max(24), say: z.string().max(600), see: z.string().max(600), screen: z.string().max(200), aside: z.string().max(300) });
const Body = z.object({ was: Rows, rows: Rows, left: z.array(z.object({ text: z.string().max(400), why: z.string().max(20), at: z.number().int().min(0).max(60).optional(), beat: Beat.optional() })).max(60) });

/**
 * What the owner changed by hand on the script page (src/lib/script/edit.ts). Free, as often as they like: no AI reads it. The page sends
 * the rows it began from; if the stored draft is another one by now (a second tab, a rewrite), nothing is written over it.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params, user = await requireUser(), parsed = Body.safeParse(await readJson(req, 256 * 1024));
    if (!parsed.success) throw new HttpError(400, "We could not read this change. Reload the page and try again.");
    const reel = await reelOf({ user_id: user.id, project_id: id }), now = reel.timeline; if (reel.stage !== "script") throw new HttpError(409, ALREADY_REEL);
    if (!now.left) throw new HttpError(409, "This script cannot be changed line by line. Write below what should change.");
    if (!sameRows(rowsOf(now), parsed.data.was)) throw new HttpError(409, DRAFT_CHANGED);
    const rows = parsed.data.rows.map(cleanRow), known = new Set(["", NARRATOR_ID, ...speakersOf(now).map((s) => s.id)]);
    if (rows.some((r) => isEmpty(r) || !known.has(r.who)) || new Set(rows.map((r) => r.id)).size !== rows.length) throw new HttpError(400, "We could not read this change. Reload the page and try again.");
    // the words are new to us: the same free guard as every text a user writes
    screenChange(rows.map((r) => [r.say, r.see, r.screen].filter(Boolean).join(" ")).join("\n"));
    const timeline = SceneTimelineSchema.parse(withRows(now, { rows, left: parsed.data.left }));
    await saveDraft(user.id, id, { timeline, title: timeline.title }, now);
    return NextResponse.json({ timeline });
  } catch (err) { return handleRouteError(err); }
}
