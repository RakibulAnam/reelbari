import { NextResponse } from "next/server";
import { DEMO_COOKIE, demoSessionUser, isDemo } from "@/lib/demo";
import { resetStore } from "@/lib/demo/store";

export const runtime = "nodejs";

/** Wipes the demo store and signs out, to walk the journey again from the start. */
export async function POST(req: Request) {
  if (!isDemo()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  // only the signed-in demo user, from this site's own page: another site's form cannot wipe the store
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  let sameOrigin = false;
  try { sameOrigin = !!origin && !!host && new URL(origin).host === host; } catch { sameOrigin = false; }
  if (!sameOrigin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!(await demoSessionUser())) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  resetStore();
  const res = NextResponse.redirect(new URL("/", req.url), { status: 303 });
  res.cookies.delete(DEMO_COOKIE);
  return res;
}
