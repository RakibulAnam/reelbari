import { MAX_REEL_SEC } from "../remotion/meta";
import { HttpError } from "./auth";

/**
 * Reads a JSON request body with a size cap: a Content-Length over the cap is refused before anything is read, and
 * a body without one is read in chunks and cut off at the cap (413). Invalid JSON, or a body the client broke off,
 * gives null, like `req.json().catch(() => null)`. The only throw is the 413 HttpError: callers let it reach
 * handleRouteError (or the demo's guard), so an oversized body is answered 413 and never read as an empty one.
 */
export async function readJson(req: Request, maxBytes = 16 * 1024): Promise<unknown> {
  const declared = Number(req.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) throw new HttpError(413, "The request is too large.");
  if (!req.body) return null;
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    // a body the client broke off is no body (null), like invalid JSON; only the size cap throws
    const { done, value } = await reader.read().catch(() => ({ done: true as const, value: undefined }));
    if (done || !value) break;
    size += value.byteLength;
    if (size > maxBytes) { await reader.cancel().catch(() => undefined); throw new HttpError(413, "The request is too large."); }
    chunks.push(value);
  }
  const buf = new Uint8Array(size);
  let off = 0;
  for (const c of chunks) { buf.set(c, off); off += c.byteLength; }
  try { return JSON.parse(new TextDecoder().decode(buf)); } catch { return null; }
}

/** What a new-draft request got wrong, in words for the person (never zod's developer text). */
export function draftBodyProblem(issues: readonly { path: PropertyKey[]; code: string; maximum?: unknown }[]): string {
  const first = issues[0];
  const field = first?.path[0];
  if (!first || field === undefined) return "We could not read the request. Reload the page and try again.";
  if (field === "topic") return first.code === "too_big" ? `Keep your idea under ${typeof first.maximum === "number" || typeof first.maximum === "bigint" ? String(first.maximum) : "4000"} characters.` : "Describe your video in words.";
  if (field === "template") return "Pick one of the art styles on offer.";
  if (field === "language") return "Pick Bangla or English.";
  if (field === "targetSeconds") return `Pick a length between 10 and ${MAX_REEL_SEC} seconds.`;
  return "We could not read the request. Reload the page and try again.";
}
