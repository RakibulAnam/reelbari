import "server-only";
import { NextResponse } from "next/server";
import type { PlanId } from "./plans";
import { demoProfile, demoSessionUser, isDemo, toAppUser, type AppUser } from "./demo";
import { createClient } from "./supabase/server";

export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  plan: PlanId;
  credits: number;
  free_trial_used: boolean;
};

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function getSessionUser(): Promise<AppUser | null> {
  if (isDemo()) {
    const u = await demoSessionUser();
    return u ? toAppUser(u) : null;
  }
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

export async function requireUser(): Promise<AppUser> {
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, "Please sign in first.");
  return user;
}

export async function getProfile(userId: string): Promise<Profile> {
  if (isDemo()) {
    const p = demoProfile(userId);
    if (!p) throw new HttpError(404, "Profile not found.");
    return p;
  }
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("id,email,full_name,plan,credits,free_trial_used").eq("id", userId).single();
  if (error || !data) throw new HttpError(404, "Profile not found. Did you run supabase/schema.sql?");
  return data as Profile;
}

/**
 * Uniform JSON error responses for route handlers. An HttpError (or an error that marks itself `expose` with a 4xx
 * status, like the AI's refusal) is shown as it is; anything else is logged with a reference and the user gets a
 * generic message, so database, provider and configuration details never reach the browser (in development the
 * real message is still shown).
 */
export function handleRouteError(err: unknown) {
  if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
  const e = err as { status?: unknown; expose?: unknown; message?: unknown } | null;
  if (e && e.expose === true && typeof e.status === "number" && e.status >= 400 && e.status < 500 && typeof e.message === "string") {
    return NextResponse.json({ error: e.message }, { status: e.status });
  }
  const ref = Math.random().toString(36).slice(2, 8);
  console.error(`[error ${ref}]`, err);
  const message = process.env.NODE_ENV === "production"
    ? `Something went wrong on our side (ref ${ref}). Please try again.`
    : err instanceof Error ? err.message : "Unexpected error";
  return NextResponse.json({ error: message, ref }, { status: 500 });
}
