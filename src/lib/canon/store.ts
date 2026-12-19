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

export async function getSeries(user: string, id: string): Promise<SeriesDoc | null> {
  try {
    const raw = isDemo() ? (await readAll(user))[id] : (await (await createClient()).from("series_docs").select("doc").eq("user_id", user).eq("id", id).maybeSingle()).data?.doc;
    return raw ? readSeries(raw) : null;
  } catch { return null; }
}

/** Saves (creates or replaces) a series; returns the cleaned document that was stored, or null on failure. */
export async function saveSeries(user: string, doc: unknown, notes: string[] = []): Promise<SeriesDoc | null> {
  const clean = readSeries(doc, notes);
  if (!clean) return null;
  const stored: SeriesDoc = { ...clean, updatedAt: new Date().toISOString() };
  try {
    if (isDemo()) {
      const all = await readAll(user);
      if (!(stored.id in all) && Object.keys(all).length >= MAX_SERIES) { notes.push(`series: at most ${MAX_SERIES} per user`); return null; }
      all[stored.id] = stored;
      await fs.mkdir(DIR, { recursive: true });
      await fs.writeFile(fileOf(user), JSON.stringify(all, null, 2));
    } else {
      const { error } = await (await createClient()).from("series_docs").upsert({ user_id: user, id: stored.id, doc: stored, updated_at: stored.updatedAt });
      if (error) { notes.push(`series: not saved (${error.message})`); return null; }
    }
    return stored;
  } catch (e) { notes.push(`series: not saved (${e instanceof Error ? e.message : "error"})`); return null; }
}
