import "server-only";
import { z } from "zod";
import { ALREADY_REEL } from "../draft-save";
import { NARRATOR } from "../drafting";
import { MAX_REEL_SEC, TRIAL_MAX_SEC } from "../../remotion/meta";
import { canonicalTemplate, LANGUAGES, LAUNCH_TEMPLATES, type Language, type SceneTimeline, type TemplateId } from "../../remotion/schema";
import { GENRES, genrePrompt, readGenrePrompt, type Genre, type StorySeconds } from "./genres";
import { liveGenreStory } from "./live";
import { linkStock, pickStock } from "./pick";
import { fromStock } from "./timeline";

/** What the form sends for a story without a script; `projectId`: put another story in this draft. */
export const StockBody = z.object({
  template: z.enum(LAUNCH_TEMPLATES).optional(),
  language: z.enum(LANGUAGES).default("bn"),
  seconds: z.union([z.literal(30), z.literal(70)]).default(30),
  genres: z.array(z.enum(GENRES)).max(GENRES.length).default([]).transform((g) => [...new Set(g)]),
  ticket: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
});
export type StoryAsk = { template: TemplateId; language: Language; seconds: StorySeconds; genres: Genre[] };
export type Story = { timeline: SceneTimeline; prompt: string; source: "stock" | string; scriptId: string | null };

/**
 * A story for a user who has no script: a ready one they have never been shown, which costs no AI call; when none is
 * left for their choice (or the reel is not in Bangla), one written now, within their daily allowance.
 */
export async function storyFor(userId: string, ask: StoryAsk, o: { credits: number; tag?: string; ticket?: string }): Promise<Story> {
  const prompt = genrePrompt(ask.genres, ask.seconds, ask.language);
  // a script the safety check turns down is passed over for the next one; it stays marked as shown
  for (let i = 0; ask.language === "bn" && i < 3; i++) {
    const s = await pickStock(userId, ask.seconds, ask.genres);
    if (!s) break;
    try { return { timeline: fromStock(s, ask.template, (g) => NARRATOR.bn[g]), prompt, source: "stock", scriptId: s.id }; }
    catch (e) { console.error(`[stock] ${s.id} could not be used:`, e instanceof Error ? e.message : e); }
  }
  const live = await liveGenreStory(userId, { ...ask, seconds: Math.min(ask.seconds, o.credits === 0 ? TRIAL_MAX_SEC : MAX_REEL_SEC) }, { tag: o.tag, ticket: o.ticket });
  return { ...live, prompt, scriptId: null };
}

/** What is asked for: the form's choice, or for "another one" what the draft was made with. A string: why not. */
export function anotherAsk(old: { stage?: string | null; charge?: unknown; prompt?: string | null; template: string } | null, b: z.infer<typeof StockBody>): StoryAsk | string {
  if (!old) return b.template ? { template: b.template, language: b.language, seconds: b.seconds, genres: b.genres } : "Choose an art style first.";
  if (old.stage !== "script" || old.charge) return ALREADY_REEL;
  const was = readGenrePrompt(old.prompt);
  return was ? { template: canonicalTemplate(old.template), language: was.lang, seconds: was.seconds, genres: was.genres } : "This script is your own, so there is no other one to show.";
}
export { linkStock };
