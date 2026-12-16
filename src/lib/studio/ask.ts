import { z } from "zod";

/**
 * The one way a studio role asks a model something. A role never fails: one call, lenient parsing, the
 * role's own repair in code; when the answer cannot be used, one retry that quotes what was wrong; then the
 * role's deterministic fallback. A slow provider is not waited for past the role's time limit.
 *
 * The provider is passed in (`Caller`), so the studio is pure: the server hands it `chat()` from llm.ts, the
 * checks hand it a stub that answers junk.
 */
export type StudioRole = "brief" | "art" | "characters" | "sets" | "creature" | "director" | "camera";
export type Msg = { role: "system" | "user" | "assistant"; content: string };
/**
 * `timeoutMs`: how long this one call may take (the caller should abort the request then). `step`: 0 asks the
 * role's first model; 1, 2… ask the next model of the role's chain (the other provider), because the one
 * before it failed or was too slow.
 */
/** LLM_TIMEOUT_SCALE stretches every role's time limit (local testing through a slower stand-in provider; 1 in production). */
export const TIME_SCALE = Math.max(1, Number(process.env.LLM_TIMEOUT_SCALE) || 1);
export type CallRequest = { messages: Msg[]; temperature: number; maxTokens: number; timeoutMs?: number; step?: number };
/** What a role did, for the reel's own record (`brief.notes`): who answered, how long it took, and why when it fell back. */
export type RoleReport = { name: string; role: StudioRole; source: Source; seconds: number; calls: number; why?: string };
export type Caller = ((role: StudioRole, req: CallRequest) => Promise<string>) & { report?: (r: RoleReport) => void };
export type Source = "ai" | "retry" | "fallback";

/** JSON out of a model's answer: bare, fenced, or with words around it. */
export function parseJson(text: string): unknown {
  const cleaned = String(text ?? "").replace(/^\s*```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{"), end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1));
    throw new Error("the answer was not JSON");
  }
}

// ───────────── lenient fields: a model's slip never throws a whole answer away ─────────────
export const str = (max: number) => z.preprocess((v) => (v == null || typeof v === "object" ? undefined : String(v).trim().slice(0, max)), z.string().optional());
export const num = z.preprocess((v) => { const n = typeof v === "string" ? parseFloat(v) : v; return typeof n === "number" && Number.isFinite(n) ? n : undefined; }, z.number().optional());
export const bool = z.preprocess((v) => (typeof v === "boolean" ? v : v === "true" || v === "yes" ? true : v === "false" || v === "no" ? false : undefined), z.boolean().optional());
export const arr = <T extends z.ZodTypeAny>(item: T, max: number) => z.preprocess((v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object").slice(0, max) : []), z.array(item));
/** a list of words; one word alone is a list of one */
export const words = (max: number, len = 24) => z.preprocess((v) => (Array.isArray(v) ? v : v == null || v === "" ? [] : [v]).filter((x) => typeof x === "string" || typeof x === "number").map((x) => String(x).trim().slice(0, len)).filter(Boolean).slice(0, max), z.array(z.string()));
export const pick = <T extends string>(list: readonly T[], v: string | undefined, d: T): T => { const w = (v ?? "").trim().toLowerCase(); return (list as readonly string[]).includes(w) ? (w as T) : d; };
export const slug = (v: string | undefined, max = 24) => (v ?? "").toLowerCase().trim().replace(/[\s_]+/g, "-").replace(/[^a-z0-9-]/g, "").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, max);

export type AskOptions<R, T> = {
  system: string;
  user: string;
  schema: z.ZodType<R>;
  /** puts the parsed answer right; null (or a throw) means it cannot be used */
  repair: (raw: R) => T | null;
  fallback: () => T;
  maxTokens: number;
  temperature: number;
  /** how long ONE call of this role may take; a call that is slower is dropped and the next model is asked */
  timeoutMs: number;
  /** the latest this role may still be working (ms since epoch): its layer's share of the studio's time */
  deadline?: number;
  /** for the log */
  label?: string;
};

/** the least time worth starting a call with */
const WORTH = 2500;
const short = (err: unknown, n = 160) => (err instanceof z.ZodError ? z.prettifyError(err) : err instanceof Error ? err.message : String(err)).replace(/\s+/g, " ").slice(0, n);

/**
 * Up to three calls: the role's first model; when it fails or is too slow, the next model of the chain (the other
 * provider); when an answer cannot be used, the same question again with what was wrong. Only then the fallback,
 * and the reason is reported (`call.report`) so the reel's record says why.
 */
export async function ask<R, T>(call: Caller | null, role: StudioRole, o: AskOptions<R, T>): Promise<{ value: T; source: Source }> {
  const name = o.label ?? role;
  const t0 = Date.now();
  let calls = 0;
  const done = (value: T, source: Source, why?: string) => {
    const seconds = Math.round((Date.now() - t0) / 100) / 10;
    if (source === "fallback" && call) console.warn(`[studio] ${name}: ${why}; the fallback was used (${seconds} s, ${calls} call(s))`);
    call?.report?.({ name, role, source, seconds, calls, ...(why ? { why } : {}) });
    return { value, source };
  };
  if (!call) return done(o.fallback(), "fallback", "no AI provider");
  const until = o.deadline ?? Infinity;
  const whys: string[] = [];
  // Small models pad their JSON (indentation, every optional field spelled out as null), which triples the length
  // and the wait, and runs into the token limit. Every role is told to answer compactly.
  const COMPACT = "\n\nFORMAT: minified JSON on ONE line. No indentation, no line breaks, no spaces after commas or colons, no comments. Leave out any field you are not setting (never write null, \"\" or [] for it).";
  const messages: Msg[] = [{ role: "system", content: o.system + COMPACT }, { role: "user", content: o.user }];
  let step = 0;
  for (let attempt = 0; attempt < 3; attempt++) {
    const left = until - Date.now();
    if (left < WORTH) { whys.push(attempt ? "no time left for another try" : "no time left"); break; }
    const limit = Math.min(o.timeoutMs * TIME_SCALE, left);
    calls++;
    const started = Date.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let content: string | null = null;
    try {
      content = await Promise.race([
        call(role, { messages, temperature: o.temperature, maxTokens: o.maxTokens, timeoutMs: limit, step }),
        new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error(`no answer in ${Math.round(limit / 1000)} s`)), limit + 250); }),
      ]);
    } catch (err) {
      // a model that failed or was too slow is not asked again: the next one of the chain is
      whys.push(`model ${step + 1}: ${short(err, 120)} after ${((Date.now() - started) / 1000).toFixed(1)} s`);
      step++;
      continue;
    } finally { clearTimeout(timer); }
    try {
      const value = o.repair(o.schema.parse(parseJson(content)));
      if (value == null) throw new Error("the answer was empty or left out what was asked for");
      return done(value, attempt ? "retry" : "ai", whys.length ? whys.join("; ") : undefined);
    } catch (err) {
      const why = short(err, 300);
      whys.push(`model ${step + 1}: unusable answer (${why.slice(0, 120)})`);
      if (messages.length > 2) messages.splice(2);
      messages.push({ role: "assistant", content: String(content).slice(0, 4000) }, { role: "user", content: `That could not be used: ${why}\nReturn the complete corrected JSON only.` });
    }
  }
  return done(o.fallback(), "fallback", whys.join("; ") || "no answer");
}
