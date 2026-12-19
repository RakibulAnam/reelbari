import "server-only";
import { NextResponse } from "next/server";
import { demoSessionUser } from "./index";

/** Shared by the demo's mock routes (./api.ts, ./payments.ts): the error shape, the signed-in user, the error guard. */
export const err = (status: number, error: string) => NextResponse.json({ error }, { status });

export async function me() {
  const u = await demoSessionUser();
  if (!u) throw Object.assign(new Error("Please sign in first."), { status: 401 });
  return u;
}

export function guard<T extends unknown[]>(fn: (...args: T) => Promise<Response>) {
  return async (...args: T) => {
    try {
      return await fn(...args);
    } catch (e) {
      const status = (e as { status?: number }).status ?? 500;
      return err(status, e instanceof Error ? e.message : "Unexpected error");
    }
  };
}

