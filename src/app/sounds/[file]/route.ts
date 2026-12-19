import fs from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";

/**
 * The demo's sound cache (beds, music, contact sounds), kept in .sound-cache outside public/ so builds never trace
 * it. Only plain file names of the cache's own shape are served (no paths), with a long cache lifetime: a file's
 * name is the hash of what it holds.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  const { file } = await ctx.params;
  const m = /^((?:bed|music|sfx)-[a-z0-9_]{1,24}-[a-z0-9]{1,13})\.(mp3|wav)$/.exec(file);
  if (!m) return new Response("Not found", { status: 404 });
  const full = path.join(/*turbopackIgnore: true*/ process.cwd(), ".sound-cache", file);
  const body = await fs.readFile(full).catch(() => null);
  if (!body) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(body), {
    headers: { "content-type": m[2] === "mp3" ? "audio/mpeg" : "audio/wav", "content-length": String(body.length), "cache-control": "public, max-age=31536000, immutable", "accept-ranges": "none" },
  });
}
