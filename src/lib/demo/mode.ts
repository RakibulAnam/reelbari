/**
 * Whether this deployment runs in demo mode (accounts and reels in a local file, sign-in without email, no
 * Supabase). Pure (process.env only), so the middleware can use it too.
 *
 * Outside production, demo mode is on when DEMO_MODE=1 or Supabase is not configured, as before. In production it
 * FAILS CLOSED: a missing or misspelt Supabase variable must not quietly turn a live site into a demo where anyone
 * can sign in as anyone. There it is on only with DEMO_MODE=1 and DEMO_ALLOW_PRODUCTION=1; Supabase missing
 * without both is "misconfigured", and the site answers 503.
 */
export type DemoMode = "on" | "off" | "misconfigured";

function supabaseSet(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return Boolean(url && key && !url.includes("YOUR_PROJECT") && !key.startsWith("your-"));
}

export function demoMode(): DemoMode {
  const forced = process.env.DEMO_MODE === "1";
  if (process.env.NODE_ENV === "production") {
    if (forced && process.env.DEMO_ALLOW_PRODUCTION === "1") return "on";
    return supabaseSet() ? "off" : "misconfigured";
  }
  return forced || !supabaseSet() ? "on" : "off";
}
