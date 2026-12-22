import type { NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

/**
 * Security headers on every page and API answer: the sign-in, checkout and payment pages can never be framed
 * (clickjacking), content types are not sniffed, the referrer stops at the origin, and the page may not ask for the
 * camera, microphone or location. HSTS only in production over HTTPS. A full Content-Security-Policy is left for later:
 * the Remotion Player and three.js need checking under it first.
 */
function secure(res: NextResponse, req: NextRequest): NextResponse {
  const h = res.headers;
  h.set("X-Frame-Options", "DENY");
  h.set("Content-Security-Policy", "frame-ancestors 'none'");
  h.set("X-Content-Type-Options", "nosniff");
  h.set("Referrer-Policy", "strict-origin-when-cross-origin");
  h.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (process.env.NODE_ENV === "production" && (req.nextUrl.protocol === "https:" || req.headers.get("x-forwarded-proto") === "https")) {
    h.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  h.delete("X-Powered-By");
  return res;
}

export async function middleware(request: NextRequest) {
  return secure(await updateSession(request), request);
}

export const config = {
  // (api/render/<id>/file takes a whole video in the demo: a body that passes through here is cut at 10 MB)
  matcher: ["/((?!_next/static|_next/image|favicon.ico|fonts/|api/webhooks|api/render/[^/]+/file|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2|mp4|mp3)$).*)"],
};
