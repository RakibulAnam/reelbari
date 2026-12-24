import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { isDemo } from "../demo";
import { createClient } from "../supabase/server";
import { readSeries } from "./loader";
import type { SeriesDoc } from "./types";

/**
 * Series documents saved per user (A15). Local and demo mode: one JSON file per user under .demo/series/. Production:
 * the `series_docs` table (supabase/migrations/20261219010000_series_docs.sql, not applied yet), read and written
 * with the user's own client so row-level security keeps each user to their own series. Everything read back goes
 * through readSeries again, so a hand-edited or older document can never reach the engine unchecked. Errors are
 * returned as null / false, never thrown.
 */

const DIR = path.join(process.cwd(), ".demo", "series");
/** a user id as a safe file name */
const fileOf = (user: string) => path.join(DIR, `${user.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64) || "anon"}.json`);
const MAX_SERIES = 50;

async function readAll(user: string): Promise<Record<string, unknown>> {
  try { const o = JSON.parse(await fs.readFile(fileOf(user), "utf8")); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; } catch { return {}; }
}

/** every series of a user, newest first */
export async function listSeries(user: string): Promise<SeriesDoc[]> {
  try {
    const raw: unknown[] = isDemo() ? Object.values(await readAll(user)) : ((await (await createClient()).from("series_docs").select("doc").eq("user_id", user).order("updated_at", { ascending: false }).limit(MAX_SERIES)).data ?? []).map((r: { doc: unknown }) => r.doc);
    return raw.map((d) => readSeries(d)).filter((d): d is SeriesDoc => !!d).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch { return []; }
}

