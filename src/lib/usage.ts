import "server-only";
import { isDemo } from "./demo";
import { now, read, tx } from "./demo/store";
import { env } from "./env";
import { HttpError } from "./auth";
import { createAdminClient } from "./supabase/admin";

/**
 * The daily limit on AI calls per account. Every call that reaches the AI counts, including an analysis
 * that only comes back with a question, so a loop of unclear text cannot run up AI costs either.
 */
export type AiCallKind = "draft" | "rewrite" | "code" | "regen";
const DAY_MS = 24 * 60 * 60 * 1000;

async function usedToday(userId: string): Promise<number> {
  const since = new Date(Date.now() - DAY_MS).toISOString();
  if (isDemo()) return read((db) => db.ai_calls.filter((c) => c.user_id === userId && c.created_at >= since).length);
  const { count, error } = await createAdminClient().from("ai_calls").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", since);
  if (error) {
    // table not migrated yet: count the drafts saved today instead of letting everything through
    console.error("[usage] ai_calls unavailable, counting projects:", error.message);
    const r = await createAdminClient().from("projects").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", since);
    return r.count ?? 0;
  }
  return count ?? 0;
}

/** How many reels the account has had BUILT (script approved: cast, sets, direction, voices) in the last 24 hours. */
async function builtToday(userId: string): Promise<number> {
  const since = new Date(Date.now() - DAY_MS).toISOString();
  if (isDemo()) return read((db) => db.ai_calls.filter((c) => c.user_id === userId && c.kind === "code" && c.created_at >= since).length);
  const { count } = await createAdminClient().from("ai_calls").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("kind", "code").gte("created_at", since);
  return count ?? 0;
}
async function standing(userId: string): Promise<{ credits: number; paying: boolean }> {
  if (isDemo()) return read((db) => { const p = db.profiles.find((x) => x.id === userId); return { credits: p?.credits ?? 0, paying: (p?.plan ?? "free") !== "free" || (p?.credits ?? 0) > 0 }; });
  const { data } = await createAdminClient().from("profiles").select("plan,credits").eq("id", userId).single();
  return { credits: data?.credits ?? 0, paying: (data?.plan ?? "free") !== "free" || (data?.credits ?? 0) > 0 };
}

/**
 * Throws 429 when the account has used today's AI calls; otherwise records this one.
 *
 * What it protects (measured, December 2026): writing a script costs about $0.03 and building the reel from it
 * about $0.025, and both are spent BEFORE a credit is charged (a credit is charged at download). So:
 *  - an account that has never bought credits gets a small daily allowance: enough to try the product (a few
 *    scripts and one build a day), not enough to cost more than a few cents a day;
 *  - an account with credits may not have more reels built in a day than it could download (its credits, plus two
 *    to allow for a reel it decides not to keep).
 */
export async function spendAiCall(userId: string, kind: AiCallKind): Promise<void> {
  const who = await standing(userId);
  const limit = who.paying ? env.dailyAiCalls() : env.freeDailyAiCalls();
  if ((await usedToday(userId)) >= limit) {
    throw new HttpError(429, who.paying
      ? `You have written ${limit} scripts in the last 24 hours. Come back tomorrow, or make a reel from one of your drafts.`
      : `The free plan includes ${limit} scripts a day. Come back tomorrow, or buy a credit pack to keep going.`);
  }
  if (kind === "code") {
    const built = await builtToday(userId), cap = who.paying ? who.credits + 2 : 1;
    if (built >= cap) throw new HttpError(429, who.paying
      ? "You have had more reels made today than you have credits to download. Download one of them, or top up your credits."
      : "The free plan makes one reel a day. Buy a credit pack to make more.");
  }
  if (isDemo()) {
    tx((db) => { db.ai_calls.push({ user_id: userId, kind, created_at: now() }); });
    return;
  }
  const { error } = await createAdminClient().from("ai_calls").insert({ user_id: userId, kind });
  if (error) console.error("[usage] could not record AI call:", error.message);
}
