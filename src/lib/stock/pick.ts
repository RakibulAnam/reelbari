import "server-only";
import fs from "node:fs";
import path from "node:path";
import { HttpError } from "../auth";
import { isDemo } from "../demo";
import { now, read, tx } from "../demo/store";
import { createAdminClient } from "../supabase/admin";
import { stockProblems, tidyStock, type StockScript } from "./format";
import type { Genre, StorySeconds } from "./genres";

/**
 * Who gets which ready script (docs/RENDERING_AND_LAUNCH.md 5i): at random among the ones this user was never shown,
 * all the chosen genres first, then any of them, the ones with the fewest reels made before the others. The pick and
 * the note that it was shown are one step, so two tabs or a double tap never get the same script: in the database
 * under a per-account lock (pick_stock in supabase/schema.sql), in the demo in one synchronous transaction.
 */

/** Picking costs no AI call, but nobody reads this many: a script would be pulling the stock out. STOCK_PICKS_PER_DAY / _PER_MINUTE */
const perDay = () => Math.max(1, Number(process.env.STOCK_PICKS_PER_DAY) || 60);
const perMinute = () => Math.max(1, Number(process.env.STOCK_PICKS_PER_MINUTE) || 10);
const tooMany = () => new HttpError(429, "You have looked at many stories already. Make a reel from one of them, or come back a little later.");

/** The demo's stock: the owner's private file, read when it is there and never part of a build (STOCK_FILE: another one, for tests). */
let kept: { file: string; at: number; list: StockScript[] } | null = null;
function demoStock(): StockScript[] {
  const file = process.env.STOCK_FILE || path.join(/*turbopackIgnore: true*/ process.cwd(), "docs", "script-stock", "stock.json");
  try {
    const at = fs.statSync(/*turbopackIgnore: true*/ file).mtimeMs;
    if (kept?.file === file && kept.at === at) return kept.list;
    const all = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ file, "utf8")) as unknown[];
    const list = (Array.isArray(all) ? all : []).filter((s) => { const why = stockProblems(s); if (why.length) console.warn(`[stock] ${(s as { id?: string })?.id ?? "?"} is not used: ${why[0]}`); return !why.length; }).map((s) => tidyStock(s as StockScript));
    kept = { file, at, list };
    return list;
  } catch { return []; }
}

/** One script this user has never been shown, or null when there is none left for the choice. */
export async function pickStock(userId: string, seconds: StorySeconds, genres: Genre[]): Promise<StockScript | null> {
  if (isDemo()) {
    const all = demoStock();
    return tx((db) => {
      const mine = db.stock_shown.filter((x) => x.user_id === userId), since = (ms: number) => mine.filter((x) => Date.parse(x.shown_at) > Date.now() - ms).length;
      if (since(60_000) >= perMinute() || since(86_400_000) >= perDay()) throw tooMany();
      const seen = new Set(mine.map((x) => x.script_id));
      const made = (s: StockScript) => db.stock_shown.filter((x) => x.script_id === s.id && x.counted_at).length;
      const left = all.filter((s) => s.seconds === seconds && !seen.has(s.id) && (!genres.length || s.genres.some((g) => genres.includes(g))))
        .map((s) => ({ s, all: genres.every((g) => s.genres.includes(g)), made: made(s), r: Math.random() })).sort((a, b) => Number(b.all) - Number(a.all) || a.made - b.made || a.r - b.r);
      if (!left.length) return null;
      db.stock_shown.push({ user_id: userId, script_id: left[0].s.id, shown_at: now(), project_id: null, counted_at: null });
      return left[0].s;
    });
  }
  const { data, error } = await createAdminClient().rpc("pick_stock", { p_user: userId, p_seconds: seconds, p_genres: genres, p_minute: perMinute(), p_day: perDay() });
  if (error) {
    if (/STOCK_LIMIT/.test(error.message)) throw tooMany();
    // no stock here yet (the migration is not in): the story is written live, which has its own daily limit
    console.error("[stock] pick_stock failed:", error.message);
    return null;
  }
  const row = (Array.isArray(data) ? data[0] : data) as { script?: StockScript } | undefined;
  return row?.script ?? null;
}

/** Which draft holds the script now (null: a story written live took its place). */
export async function linkStock(userId: string, projectId: string, scriptId: string | null): Promise<void> {
  if (isDemo()) {
    tx((db) => { for (const x of db.stock_shown) if (x.user_id === userId) { if (x.script_id === scriptId) x.project_id = projectId; else if (x.project_id === projectId) x.project_id = null; } });
    return;
  }
  const { error } = await createAdminClient().rpc("link_stock", { p_user: userId, p_project: projectId, p_script: scriptId });
  if (error && scriptId) console.error("[stock] link_stock failed:", error.message);
}

/** A reel was made from this draft: its script counts one more, once per draft. Never stops the reel. */
export async function countStockReel(projectId: string): Promise<void> {
  try {
    if (isDemo()) {
      if (read((db) => db.stock_shown.some((x) => x.project_id === projectId && !x.counted_at))) tx((db) => { for (const x of db.stock_shown) if (x.project_id === projectId && !x.counted_at) x.counted_at = now(); });
      return;
    }
    const { error } = await createAdminClient().rpc("count_stock_reel", { p_project: projectId });
    if (error) console.error("[stock] count_stock_reel failed:", error.message);
  } catch (e) { console.error("[stock] the reel was not counted:", e instanceof Error ? e.message : e); }
}
