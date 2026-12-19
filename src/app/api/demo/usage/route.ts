import { NextResponse } from "next/server";
import { isDemo } from "@/lib/demo";
import { bill, voiceMark, voiceSince } from "@/lib/cost";
import { usageMark, usageSince } from "@/lib/llm";
import { cacheMark, cacheSince } from "@/lib/promptcache";

export const runtime = "nodejs";

/**
 * Demo only: what the server has spent on models and voices since two marks (`?llm=<n>&voice=<n>`), priced.
 * `?tag=<project id>`: only that reel's model calls (its draft, build, rewrites and revisions), even with others running.
 */
export async function GET(req: Request) {
  if (!isDemo()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const q = new URL(req.url).searchParams, l = Number(q.get("llm") ?? 0) || 0, v = Number(q.get("voice") ?? 0) || 0, c = Number(q.get("cache") ?? 0) || 0;
  const tag = q.get("tag")?.slice(0, 64) || undefined;
  return NextResponse.json({ marks: { llm: usageMark(), voice: voiceMark(), cache: cacheMark() }, ...(tag ? { tag } : {}), ...bill(usageSince(l, tag), voiceSince(v), cacheSince(c)) });
}
