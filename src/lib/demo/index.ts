import "server-only";
import { cookies } from "next/headers";
import { demoMode } from "./mode";
import { read, tx, type DemoProfile, type DemoUser } from "./store";

export const DEMO_COOKIE = "rb_demo_session";

/** Demo mode (see ./mode.ts): in development when Supabase isn't configured or DEMO_MODE=1; in production only
 *  when explicitly allowed. A misconfigured production server is not a demo (the middleware answers 503). */
export function isDemo() {
  return demoMode() === "on";
}

export type AppUser = { id: string; email?: string | null; user_metadata?: Record<string, unknown> };

export async function demoSessionUser(): Promise<DemoUser | null> {
  const store = await cookies();
  const id = store.get(DEMO_COOKIE)?.value;
  if (!id) return null;
  return read((db) => db.users.find((u) => u.id === id) ?? null);
}

export function demoProfile(userId: string): DemoProfile | null {
  return read((db) => db.profiles.find((p) => p.id === userId) ?? null);
}

export function toAppUser(u: DemoUser): AppUser {
  return { id: u.id, email: u.email, user_metadata: { full_name: u.name } };
}

/** Simulated latency so the flow feels like real network + AI work. */
export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function updateProfile(userId: string, fn: (p: DemoProfile) => void) {
  return tx((db) => {
    const p = db.profiles.find((x) => x.id === userId);
    if (p) fn(p);
    return p ?? null;
  });
}
