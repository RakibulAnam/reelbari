import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { isDemo } from "../demo";
import { createAdminClient } from "../supabase/admin";

/** Designed Gemini voices, cached by their brief so each character/narrator voice is designed once. */
const memo = new Map<string, string>();
const FILE = path.join(process.cwd(), ".demo", "voices.json");
export const voiceKey = (brief: string) => createHash("sha1").update(brief).digest("hex").slice(0, 24);

export async function getVoiceRef(key: string): Promise<string | null> {
  if (memo.has(key)) return memo.get(key)!;
  let id: string | null = null;
  if (isDemo()) id = ((JSON.parse(await fs.readFile(FILE, "utf8").catch(() => "{}")) as Record<string, string>)[key]) ?? null;
  else id = (await createAdminClient().from("voice_designs").select("voice_id").eq("key", key).maybeSingle()).data?.voice_id ?? null;
  if (id) memo.set(key, id);
  return id;
}

export async function setVoiceRef(key: string, id: string) {
  memo.set(key, id);
  if (isDemo()) {
    const all = JSON.parse(await fs.readFile(FILE, "utf8").catch(() => "{}")) as Record<string, string>;
    all[key] = id;
    await fs.mkdir(path.dirname(FILE), { recursive: true });
    await fs.writeFile(FILE, JSON.stringify(all, null, 2));
  } else await createAdminClient().from("voice_designs").upsert({ key, voice_id: id });
}
