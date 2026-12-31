import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { isDemo } from "../../demo";
import { createAdminClient } from "../../supabase/admin";
import type { KitEntry } from "./shape";

/**
 * Where the kit is kept: in demo mode a JSON file beside the demo store (.demo/kit.json, never in git), in production the table
 * `kit_drawings`. Only the server reads or writes it. A kit that cannot be read is an empty one: a film never waits for it.
 */
export type KitStore = { all(): Promise<KitEntry[]>; add(e: Omit<KitEntry, "id" | "created_at" | "uses" | "status">): Promise<KitEntry>; change(id: string, p: Partial<Pick<KitEntry, "status" | "uses" | "drawing" | "aliases">>): Promise<void>; used(ids: string[]): Promise<void>; remove(id: string): Promise<void> };

const FILE = () => path.join(process.cwd(), ".demo", "kit.json");
const readFile = async (): Promise<KitEntry[]> => { const raw = await fs.readFile(FILE(), "utf8").catch((e: NodeJS.ErrnoException) => { if (e.code === "ENOENT") return "[]"; throw e; }); const v = JSON.parse(raw) as unknown; return Array.isArray(v) ? (v as KitEntry[]) : []; };
// (several films end at the same moment: one change at a time; written whole through a second file, so a crash leaves no half of it)
let turn: Promise<unknown> = Promise.resolve();
function edit<T>(fn: (all: KitEntry[]) => T): Promise<T> {
  const job = turn.then(async () => { const all = await readFile(), out = fn(all); await fs.mkdir(path.dirname(FILE()), { recursive: true }); await fs.writeFile(`${FILE()}.tmp`, JSON.stringify(all)); await fs.rename(`${FILE()}.tmp`, FILE()); return out; });
  turn = job.catch(() => undefined); return job;
}
const file: KitStore = {
  all: readFile,
  add: (e) => edit((all) => { const had = all.find((x) => x.name === e.name && x.type === e.type); if (had) return had; const next: KitEntry = { ...e, id: randomUUID(), status: "new", uses: 0, created_at: new Date().toISOString() }; all.push(next); return next; }),
  change: (id, p) => edit((all) => { const x = all.find((q) => q.id === id); if (x) Object.assign(x, p); }),
  used: (ids) => edit((all) => { for (const x of all) if (ids.includes(x.id)) x.uses++; }),
  remove: (id) => edit((all) => { const i = all.findIndex((q) => q.id === id); if (i >= 0) all.splice(i, 1); }),
};
const table = () => createAdminClient().from("kit_drawings"), must = <T>(r: { data: T; error: { message: string } | null }): T => { if (r.error) throw new Error(`the kit: ${r.error.message}`); return r.data; };
const db: KitStore = {
  all: async () => { const out: KitEntry[] = []; for (let i = 0; ; i += 500) { const part = must(await table().select("*").order("created_at").range(i, i + 499)) as KitEntry[]; out.push(...part); if (part.length < 500) return out; } },
  add: async (e) => { const r = await table().insert({ ...e, status: "new", uses: 0 }).select("*").single(); if (!r.error) return r.data as KitEntry; const had = await table().select("*").eq("name", e.name).eq("type", e.type).maybeSingle(); if (had.data) return had.data as KitEntry; throw new Error(`the kit: ${r.error.message}`); },
  change: async (id, p) => { must(await table().update(p).eq("id", id).select("id")); },
  used: async (ids) => { for (const id of ids) { const r = await table().select("uses").eq("id", id).maybeSingle(); if (r.data) must(await table().update({ uses: Number(r.data.uses) + 1 }).eq("id", id).select("id")); } },
  remove: async (id) => { must(await table().delete().eq("id", id).select("id")); },
};
export const kitStore = (): KitStore => (isDemo() ? file : db);
