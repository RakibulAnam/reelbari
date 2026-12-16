import { NextResponse } from "next/server";
import { DEMO_COOKIE, isDemo } from "@/lib/demo";
import { resetStore } from "@/lib/demo/store";

export const runtime = "nodejs";

/** Wipes the demo store and signs out, to walk the journey again from the start. */
export async function POST(req: Request) {
  if (!isDemo()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  resetStore();
  const res = NextResponse.redirect(new URL("/", req.url), { status: 303 });
  res.cookies.delete(DEMO_COOKIE);
  return res;
}
