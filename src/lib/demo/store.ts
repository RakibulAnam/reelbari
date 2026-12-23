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
  versions_made?: number;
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
  /** made on the customer's own device (src/lib/demo/device.ts) */
  device?: { progress: number; tries: number; error?: string | null; failed?: boolean; done_at?: string };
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
/** a ready script a user was shown: which draft holds it, and when a reel was made from it (src/lib/stock/pick.ts) */
export type DemoStockShown = { user_id: string; script_id: string; shown_at: string; project_id: string | null; counted_at: string | null };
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
  stock_shown: DemoStockShown[];
};

// DEMO_STORE: another file, so a test never writes into the store of a running demo
const file = () => process.env.DEMO_STORE || path.join(process.cwd(), ".demo", "store.json");
const empty = (): DB => ({ users: [], profiles: [], projects: [], renders: [], payments: [], ledger: [], magic: [], ai_calls: [], stock_shown: [] });

function load(): DB {
  let text: string;
  try { text = fs.readFileSync(file(), "utf8"); } catch (e) { if ((e as NodeJS.ErrnoException).code === "ENOENT") return empty(); throw e; }
  // a file that is there but cannot be read is an error, never an empty store: the next write would wipe everything
  return { ...empty(), ...(JSON.parse(text) as Partial<DB>) };
}

function save(db: DB) {
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  // whole or not at all: another process never reads half a store
  const part = `${file()}.${process.pid}.part`;
  fs.writeFileSync(part, JSON.stringify(db, null, 2));
  fs.renameSync(part, file());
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
