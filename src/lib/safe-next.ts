/**
 * A same-site path to go to after sign-in, or the fallback. Only a path on this site passes: "//evil.com",
 * "/\evil.com" (browsers read the backslash as a slash), control characters and anything that resolves to another
 * origin are refused. Returns pathname + search + hash only. Pure: used by pages and routes.
 */
export function safeNext(raw: string | null | undefined, fallback = "/dashboard"): string {
  if (!raw || typeof raw !== "string" || raw.length > 2000) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(raw)) return fallback;
  try {
    const u = new URL(raw, "http://x.invalid");
    if (u.origin !== "http://x.invalid") return fallback;
    return `${u.pathname}${u.search}${u.hash}`;
  } catch {
    return fallback;
  }
}
