import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED = ["/dashboard", "/studio", "/payment"];
/** Anyone can configure a reel; sign-in is asked for at the last step. */
const isProtected = (path: string) => PROTECTED.some((p) => path.startsWith(p)) && !path.startsWith("/studio/new");

export async function updateSession(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let response = NextResponse.next({ request });
  const path0 = request.nextUrl.pathname;
  // Demo mode (no Supabase keys, or DEMO_MODE=1): protect pages with the demo session cookie.
  if (process.env.DEMO_MODE === "1" || !url || !key || url.includes("YOUR_PROJECT") || key.startsWith("your-")) {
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
