import "server-only";
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { PackId, PlanId } from "../plans";

/**
 * Demo mode: a tiny file-backed store so the whole product can be clicked through
 * with no Supabase, no LLM, no TTS and no payment provider. Lives in .demo/store.json (gitignored).
 */

export type DemoUser = { id: string; email: string; name: string; passwordHash: string; createdAt: string };
export type DemoProfile = { id: string; email: string; full_name: string; plan: PlanId; credits: number; free_trial_used: boolean };
export type DemoProject = {
  id: string;
  user_id: string;
  title: string;
  prompt: string;
  template: string;
  aspect_ratio: string;
  language: string;
  timeline: unknown;
  /** Missing on projects made before the script step existed: treat as approved. */
  stage?: "script" | "approved";
  rewrites?: number;
  /** the versions of the reel (the first, and up to two made from the user's change requests), which one to keep, and what was charged */
  versions?: import("../versions").ReelVersion[];
  keep?: number | null;
  charge?: import("../versions").ReelCharge | null;
  created_at: string;
  updated_at: string;
};
export type DemoRender = {
  id: string;
  project_id: string;
  user_id: string;
  template: string;
  charge_type: "credit" | "trial";
  /** which version of the project this render is of */
  version?: number;
  watermark: boolean;
  created_at: string;
};
export type DemoPayment = {
  id: string;
  user_id: string;
  pack_id: PackId;
  amount_bdt: number;
  credits: number;
  status: "pending" | "completed" | "failed";
  payment_method: string | null;
  wallet_last4: string | null;
  transaction_id: string | null;
  created_at: string;
  completed_at: string | null;
};
export type DemoLedger = { user_id: string; delta: number; reason: string; ref_id: string; created_at: string };
export type DemoMagic = { token: string; email: string; next: string; created_at: string };
export type DemoAiCall = { user_id: string; kind: string; created_at: string };

type DB = {
  users: DemoUser[];
  profiles: DemoProfile[];
  projects: DemoProject[];
  renders: DemoRender[];
  payments: DemoPayment[];
  ledger: DemoLedger[];
  magic: DemoMagic[];
  ai_calls: DemoAiCall[];
};

const FILE = path.join(process.cwd(), ".demo", "store.json");
const empty = (): DB => ({ users: [], profiles: [], projects: [], renders: [], payments: [], ledger: [], magic: [], ai_calls: [] });

function load(): DB {
  try {
    return { ...empty(), ...(JSON.parse(fs.readFileSync(FILE, "utf8")) as Partial<DB>) };
  } catch {
    return empty();
  }
}

function save(db: DB) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(db, null, 2));
}

/** Read-modify-write in one synchronous step (the dev server is single-process). */
export function tx<T>(fn: (db: DB) => T): T {
  const db = load();
  const out = fn(db);
  save(db);
  return out;
}

export function read<T>(fn: (db: DB) => T): T {
  return fn(load());
}

export function resetStore() {
  save(empty());
}

export const now = () => new Date().toISOString();
export const newId = () => randomUUID();
export const hashPassword = (email: string, password: string) => createHash("sha256").update(`${email.toLowerCase()}:${password}`).digest("hex");
