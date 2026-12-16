import "server-only";
import type { NextResponse } from "next/server";
import { DEMO_COOKIE } from "./index";
import { hashPassword, newId, now, tx } from "./store";

export function setSession(res: NextResponse, userId: string) {
  res.cookies.set(DEMO_COOKIE, userId, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
  return res;
}

export function createDemoUser(email: string, name: string, password: string | null) {
  return tx((db) => {
    const id = newId();
    db.users.push({ id, email, name, passwordHash: password ? hashPassword(email, password) : "", createdAt: now() });
    db.profiles.push({ id, email, full_name: name, plan: "free", credits: 0, free_trial_used: false });
    return id;
  });
}

