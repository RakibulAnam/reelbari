import { NextResponse } from "next/server";
import { safeNext } from "@/lib/safe-next";
import { readJson } from "@/lib/body";
import { HttpError } from "@/lib/auth";
import { z } from "zod";
import { isDemo, wait } from "@/lib/demo";
import { createDemoUser, setSession } from "@/lib/demo/auth";
import { hashPassword, newId, now, read, tx } from "@/lib/demo/store";

export const runtime = "nodejs";

const Body = z.object({
  mode: z.enum(["signup", "signin", "magic", "google"]),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").optional(),
  password: z.string().optional(),
  name: z.string().trim().max(60).optional(),
  next: z.string().optional(),
});


/** Demo-only auth: accounts live in the local demo store; nothing is emailed. */
export async function POST(req: Request) {
  if (!isDemo()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const raw = await readJson(req, 16 * 1024).catch((e: unknown) => (e instanceof HttpError ? e : null));
  if (raw instanceof HttpError) return NextResponse.json({ error: raw.message }, { status: raw.status });
  const parsed = Body.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
  const { mode, password, name } = parsed.data;
  await wait(700);

  // Demo stand-in for "Continue with Google": signs in a fixed demo Google account (no Google call).
  if (mode === "google") {
    const gEmail = "google.demo@example.com";
    const found = read((db) => db.users.find((u) => u.email === gEmail) ?? null);
    const id = found?.id ?? createDemoUser(gEmail, "Google Demo", null);
    return setSession(NextResponse.json({ next: safeNext(parsed.data.next, found ? "/dashboard" : "/dashboard?welcome=1") }), id);
  }

  const email = parsed.data.email;
  if (!email) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  const existing = read((db) => db.users.find((u) => u.email === email) ?? null);

  if (mode === "magic") {
    const token = newId();
    tx((db) => {
      db.magic.push({ token, email, next: safeNext(parsed.data.next, "/dashboard"), created_at: now() });
    });
    return NextResponse.json({ link: `/api/demo/auth/magic?token=${token}` });
  }

  if (!password || password.length < 6) return NextResponse.json({ error: "Use at least 6 characters for your password." }, { status: 400 });

  if (mode === "signup") {
    if (existing) return NextResponse.json({ error: "An account with this email already exists. Sign in instead." }, { status: 409 });
    const id = createDemoUser(email, name || email.split("@")[0], password);
    return setSession(NextResponse.json({ next: safeNext(parsed.data.next, "/dashboard?welcome=1") }), id);
  }

  if (!existing || existing.passwordHash !== hashPassword(email, password)) {
    return NextResponse.json({ error: "That email and password don't match. Check them or create an account." }, { status: 401 });
  }
  return setSession(NextResponse.json({ next: safeNext(parsed.data.next, "/dashboard") }), existing.id);
}
