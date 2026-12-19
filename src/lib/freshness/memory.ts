import fs from "node:fs";
import path from "node:path";
import { env } from "../env";
import { WINDOW } from "./data";
import { readLook, type ReelLook } from "./signature";

/**
 * The page memory (MASTER §4): the last 30 reels of one page (one account), newest first. In demo mode it is a
 * small JSON file beside the demo store (.demo/freshness.json, gitignored); in production it is the `reel_looks`
 * table (supabase/migrations). Freshness is a nicety, never a blocker: every read and write has a time limit and
 * any failure reads as "no memory" and writes nothing.
 */
export type LookStore = {
  name: string;
  /** the page's recent reels, newest first, at most `limit` */
  load(page: string, limit: number): Promise<ReelLook[]>;
  /** record a reel (replacing an earlier entry with the same key) and keep only the newest `limit` */
  save(page: string, look: ReelLook, limit: number): Promise<void>;
};

/** resolve to `fallback` if `p` is slow or fails, so a stuck disk or database never holds the studio up */
export function within<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    p.then((v) => { clearTimeout(timer); resolve(v); }, () => { clearTimeout(timer); resolve(fallback); });
  });
}

const cleanPage = (page: string) => (typeof page === "string" && page.trim() ? page.trim().slice(0, 80) : "local");

/** an in-memory store: tests, and the last resort when nothing else works */
export function memoryStore(): LookStore {
  const pages = new Map<string, ReelLook[]>();
  return {
    name: "memory",
    async load(page, limit) { return (pages.get(cleanPage(page)) ?? []).slice(0, limit); },
    async save(page, look, limit) {
      const key = cleanPage(page);
      pages.set(key, [look, ...(pages.get(key) ?? []).filter((l) => l.key !== look.key)].slice(0, limit));
    },
  };
}

type FileDB = { v: 1; pages: Record<string, unknown[]> };

/** the demo-mode store: one JSON file, written whole through a temporary file so a crash never leaves half a file */
export function fileStore(file = path.join(process.cwd(), ".demo", "freshness.json")): LookStore {
  const read = (): FileDB => {
    try {
      const raw = JSON.parse(fs.readFileSync(file, "utf8")) as Partial<FileDB>;
      return { v: 1, pages: raw && typeof raw.pages === "object" && raw.pages ? raw.pages : {} };
    } catch { return { v: 1, pages: {} }; }
  };
  const looks = (db: FileDB, page: string) => (Array.isArray(db.pages[page]) ? db.pages[page] : []).map(readLook).filter((l): l is ReelLook => !!l);
  return {
    name: "file",
    async load(page, limit) { return looks(read(), cleanPage(page)).slice(0, limit); },
    async save(page, look, limit) {
      const key = cleanPage(page), db = read();
      db.pages[key] = [look, ...looks(db, key).filter((l) => l.key !== look.key)].slice(0, limit);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const tmp = `${file}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(db));
      fs.renameSync(tmp, file);
    },
  };
}

/**
 * The production store: the `reel_looks` table through the service-role client (the table is server-only, like
 * ai_calls). The client is loaded lazily so this module stays importable from scripts and tests.
 */
export function supabaseStore(): LookStore {
  type Client = { from(t: string): any }; // eslint-disable-line @typescript-eslint/no-explicit-any
  let client: Promise<Client | null> | null = null;
  const db = () => (client ??= import("../supabase/admin").then((m) => m.createAdminClient() as unknown as Client).catch(() => null));
  return {
    name: "supabase",
    async load(page, limit) {
      const c = await db();
      if (!c) return [];
      const { data, error } = await c.from("reel_looks").select("sig").eq("page", cleanPage(page)).order("created_at", { ascending: false }).limit(limit);
      if (error || !Array.isArray(data)) return [];
      return (data as { sig: unknown }[]).map((r) => readLook(r.sig)).filter((l): l is ReelLook => !!l);
    },
    async save(page, look, limit) {
      const c = await db();
      if (!c) return;
      const key = cleanPage(page);
      // one row per reel: a new version replaces the old one
      await c.from("reel_looks").delete().eq("page", key).eq("reel_key", look.key);
      await c.from("reel_looks").insert({ page: key, reel_key: look.key, sig: look });
      // keep the newest `limit`; older rows are of no use to the picker
      const { data } = await c.from("reel_looks").select("id").eq("page", key).order("created_at", { ascending: false }).range(limit, limit + 200);
      const old = Array.isArray(data) ? (data as { id: number }[]).map((r) => r.id) : [];
      if (old.length) await c.from("reel_looks").delete().in("id", old);
    },
  };
}

/** demo mode (no Supabase, or DEMO_MODE=1) keeps the memory in a file; production in the database */
export function defaultStore(): LookStore {
  const demo = process.env.DEMO_MODE === "1" || !env.supabaseConfigured();
  // FRESHNESS_FILE lets the checks point the memory at a scratch file, so a test run never fills the real page memory
  const file = process.env.FRESHNESS_FILE?.trim();
  if (file) return fileStore(file);
  // outside the Next server (scripts, checks, fault runs) the demo's page memory is never touched: a run there would
  // change what the next real reel's look avoids (Next defines NEXT_RUNTIME in its server code; tsx scripts do not)
  if (demo && !process.env.NEXT_RUNTIME) return memoryStore();
  return demo ? fileStore() : supabaseStore();
}

export const MEMORY = WINDOW.memory;
