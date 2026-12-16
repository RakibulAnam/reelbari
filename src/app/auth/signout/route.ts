import { NextResponse } from "next/server";
import { DEMO_COOKIE, isDemo } from "@/lib/demo";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const res = NextResponse.redirect(new URL("/", request.url), { status: 303 });
  if (isDemo()) {
    res.cookies.delete(DEMO_COOKIE);
    return res;
  }
  const supabase = await createClient();
  await supabase.auth.signOut();
  return res;
}
