import "server-only";
import { isDemo } from "../../demo";
import { getCurrentSession } from "../../session";

/** Who may look after the kit: everybody signed in to the demo on this computer; live only the addresses of KIT_OWNER_EMAILS (with commas). */
export async function ownsKit(): Promise<boolean> {
  const s = await getCurrentSession(); if (!s) return false; if (isDemo()) return true;
  const mine = s.user.email?.trim().toLowerCase(), list = (process.env.KIT_OWNER_EMAILS ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
  return !!mine && !!(s.user as { email_confirmed_at?: string | null }).email_confirmed_at && list.includes(mine);
}
