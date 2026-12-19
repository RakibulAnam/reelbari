import { NextResponse } from "next/server";
import { isDemo } from "@/lib/demo";
import { safeNext } from "@/lib/safe-next";
import { read, tx } from "@/lib/demo/store";
import { createDemoUser, setSession } from "@/lib/demo/auth";

export const runtime = "nodejs";

/** The "link in the email" for demo magic sign-in. New emails get an account automatically. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  if (!isDemo()) return NextResponse.redirect(new URL("/login", url));
  const token = url.searchParams.get("token");
  const magic = read((db) => db.magic.find((m) => m.token === token) ?? null);
  if (!magic) return NextResponse.redirect(new URL("/login?error=auth", url));
  tx((db) => {
    db.magic = db.magic.filter((m) => m.token !== token);
  });
  const existing = read((db) => db.users.find((u) => u.email === magic.email) ?? null);
  const id = existing?.id ?? createDemoUser(magic.email, magic.email.split("@")[0], null);
  const next = existing ? safeNext(magic.next, "/dashboard") : "/dashboard?welcome=1";
  return setSession(NextResponse.redirect(new URL(next, url)), id);
}
