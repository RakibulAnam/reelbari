import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { isDemo } from "../demo";
import { createAdminClient } from "../supabase/admin";
import { reelVoicesOf } from "./own";

/** The Gemini voices of the reels being made, by reel and brief: each is designed once, and let go when its reel is done (release.ts). */
const memo = new Map<string, string>();
const FILE = path.join(process.cwd(), ".demo", "voices.json");
export const voiceKey = (brief: string) => { const { id } = reelVoicesOf(); return `${id ? `${id}|` : ""}${createHash("sha1").update(brief).digest("hex").slice(0, 24)}`; };
const readAll = async () => JSON.parse(await fs.readFile(FILE, "utf8").catch(() => "{}")) as Record<string, string>;
// several voices are ready at the same moment: the file is changed by one at a time, so none is forgotten
let turn: Promise<unknown> = Promise.resolve();
function change<T>(fn: (all: Record<string, string>) => T): Promise<T> {
  const job = turn.then(async () => {
    const all = await readAll(), out = fn(all);
    await fs.mkdir(path.dirname(FILE), { recursive: true });
    await fs.writeFile(FILE, JSON.stringify(all, null, 2));
    return out;
  });
  turn = job.catch(() => undefined);
  return job;
}

export async function getVoiceRef(key: string): Promise<string | null> {
  if (memo.has(key)) return memo.get(key)!;
  let id: string | null = null;
  if (isDemo()) id = (await readAll())[key] ?? null;
  else id = (await createAdminClient().from("voice_designs").select("voice_id").eq("key", key).maybeSingle()).data?.voice_id ?? null;
  if (id) memo.set(key, id);
  return id;
}

export async function setVoiceRef(key: string, id: string) {
  memo.set(key, id);
  if (isDemo()) await change((all) => { all[key] = id; });
  else await createAdminClient().from("voice_designs").upsert({ key, voice_id: id });
}

/** Forgets the voices of one reel and returns their ids, for deleting. */
export async function takeVoiceRefs(projectId: string): Promise<string[]> {
  const mine = `${projectId}|`, ids = new Set<string>();
  for (const [k, v] of [...memo]) if (k.startsWith(mine)) { ids.add(v); memo.delete(k); }
  if (isDemo()) await change((all) => { for (const k of Object.keys(all)) if (k.startsWith(mine)) { ids.add(all[k]); delete all[k]; } });
  else for (const r of (await createAdminClient().from("voice_designs").delete().like("key", `${mine}%`).select("voice_id")).data ?? []) ids.add(r.voice_id);
  return [...ids];
}
