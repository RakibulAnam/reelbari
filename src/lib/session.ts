import "server-only";
import { cache } from "react";
import type { Profile } from "./auth";
import { demoProfile, demoSessionUser, isDemo, toAppUser, type AppUser } from "./demo";
import { createClient } from "./supabase/server";

/** Safe for pages: returns null when signed out. Uses the local demo store when in demo mode. Read once per
 *  request (the header and the footer both ask). */
export const getCurrentSession = cache(readSession);
async function readSession(): Promise<{ user: AppUser; profile: Profile | null } | null> {
  if (isDemo()) {
    const u = await demoSessionUser();
    if (!u) return null;
    return { user: toAppUser(u), profile: demoProfile(u.id) };
  }
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) return null;
    const { data: profile } = await supabase
      .from("profiles")
      .select("id,email,full_name,plan,credits,free_trial_used")
      .eq("id", data.user.id)
      .maybeSingle();
    return { user: data.user, profile: (profile as Profile | null) ?? null };
  } catch {
    return null;
  }
}
