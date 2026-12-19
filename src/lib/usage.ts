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
/** Voice work is counted apart from scripts: a voicing run of a reel, and a voice preview. */
export type VoiceKind = "voice" | "voice-preview";
const VOICE_KINDS: readonly string[] = ["voice", "voice-preview"];
const DAY_MS = 24 * 60 * 60 * 1000;

async function usedToday(userId: string): Promise<number> {
  const since = new Date(Date.now() - DAY_MS).toISOString();
  if (isDemo()) return read((db) => db.ai_calls.filter((c) => c.user_id === userId && c.created_at >= since && !VOICE_KINDS.includes(c.kind)).length);
  const { count, error } = await createAdminClient().from("ai_calls").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", since).not("kind", "in", `(${VOICE_KINDS.join(",")})`);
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
  const over = () => new HttpError(429, who.paying
    ? `You have written ${limit} scripts in the last 24 hours. Come back tomorrow, or make a reel from one of your drafts.`
    : `The free plan includes ${limit} scripts a day. Come back tomorrow, or buy a credit pack to keep going.`);
  if (kind === "code") {
    const built = await builtToday(userId), cap = who.paying ? who.credits + 2 : 1;
    if (built >= cap) throw new HttpError(429, who.paying
      ? "You have had more reels made today than you have credits to download. Download one of them, or top up your credits."
      : "The free plan makes one reel a day. Buy a credit pack to make more.");
  }
  if (isDemo()) {
    // the demo store is written in one synchronous transaction: the check and the record cannot interleave
    const ok = tx((db) => {
      const since = new Date(Date.now() - DAY_MS).toISOString();
      if (db.ai_calls.filter((c) => c.user_id === userId && c.created_at >= since && !VOICE_KINDS.includes(c.kind)).length >= limit) return false;
      db.ai_calls.push({ user_id: userId, kind, created_at: now() });
      return true;
    });
    if (!ok) throw over();
    return;
  }
  if (!(await spendAtomic(userId, kind, limit, null))) throw over();
}

/**
 * Voice limits (they are paid per second of audio): a voicing run of a reel and a voice preview are counted per
 * account per day, apart from scripts. VOICE_RUNS_PER_DAY / VOICE_PREVIEWS_PER_DAY (free accounts get a third).
 */
export async function spendVoice(userId: string, kind: VoiceKind): Promise<void> {
  const who = await standing(userId);
  const base = kind === "voice" ? Number(process.env.VOICE_RUNS_PER_DAY) || 60 : Number(process.env.VOICE_PREVIEWS_PER_DAY) || 90;
  const limit = who.paying ? base : Math.max(5, Math.round(base / 3));
  const over = new HttpError(429, kind === "voice" ? "You have recorded voices many times today. Try again tomorrow." : "You have listened to many voice previews today. Try again tomorrow.");
  if (isDemo()) {
    const ok = tx((db) => {
      const since = new Date(Date.now() - DAY_MS).toISOString();
      if (db.ai_calls.filter((c) => c.user_id === userId && c.created_at >= since && c.kind === kind).length >= limit) return false;
      db.ai_calls.push({ user_id: userId, kind, created_at: now() });
      return true;
    });
    if (!ok) throw over;
    return;
  }
  if (!(await spendAtomic(userId, kind, limit, [kind]))) throw over;
}

/**
 * The count and the record in one database call (spend_ai_call in supabase/schema.sql takes a per-account lock),
 * so parallel requests cannot all pass the same count. `kinds` null counts every kind but voice. Fails closed: if
 * the call cannot be recorded, it is not allowed.
 */
async function spendAtomic(userId: string, kind: string, limit: number, kinds: string[] | null): Promise<boolean> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("spend_ai_call", { p_user: userId, p_kind: kind, p_limit: limit, p_kinds: kinds, p_exclude: kinds ? null : [...VOICE_KINDS] });
  if (!error) return data === true;
  // the function is not installed yet (an older database): count, then record, as before, but fail closed
  if (!/spend_ai_call|function|schema cache/i.test(error.message)) {
    console.error("[usage] spend_ai_call failed:", error.message);
    throw new HttpError(503, "We could not check your daily allowance. Please try again in a minute.");
  }
  const used = kinds
    ? (await admin.from("ai_calls").select("id", { count: "exact", head: true }).eq("user_id", userId).in("kind", kinds).gte("created_at", new Date(Date.now() - DAY_MS).toISOString())).count ?? 0
    : await usedToday(userId);
  if (used >= limit) return false;
  const ins = await admin.from("ai_calls").insert({ user_id: userId, kind });
  if (ins.error) {
    console.error("[usage] could not record AI call:", ins.error.message);
    throw new HttpError(503, "We could not check your daily allowance. Please try again in a minute.");
  }
  return true;
}
