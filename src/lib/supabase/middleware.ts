import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { demoMode } from "../demo/mode";

const PROTECTED = ["/dashboard", "/studio", "/payment"];
/** Anyone can configure a reel; sign-in is asked for at the last step. */
const isProtected = (path: string) => PROTECTED.some((p) => path.startsWith(p)) && !path.startsWith("/studio/new");

export async function updateSession(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let response = NextResponse.next({ request });
  const path0 = request.nextUrl.pathname;
  const mode = demoMode();
  // a production server without Supabase and without an explicit demo switch serves nothing (fails closed)
  if (mode === "misconfigured") {
    return new NextResponse("This site is not configured yet (Supabase settings are missing).", { status: 503, headers: { "content-type": "text/plain; charset=utf-8", "retry-after": "300" } });
  }
  // Demo mode: protect pages with the demo session cookie.
  if (mode === "on" || !url || !key) {
    if (!request.cookies.get("rb_demo_session") && isProtected(path0)) {
      const redirect = request.nextUrl.clone();
      redirect.pathname = "/login";
      redirect.search = "";
      redirect.searchParams.set("next", path0 + request.nextUrl.search);
      return NextResponse.redirect(redirect);
    }
    return response;
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet) => {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  if (!user && isProtected(path)) {
    const redirect = request.nextUrl.clone();
    redirect.pathname = "/login";
    redirect.searchParams.set("next", path + request.nextUrl.search);
    return NextResponse.redirect(redirect);
  }
  return response;
}
