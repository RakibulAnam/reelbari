/** Opens page.tsx in a real, headless Chrome and hands its functions to a script (check-phone.ts, bench-render.ts --device). */
import { execFileSync } from "node:child_process";
import nodeFs from "node:fs";
import nodeHttp from "node:http";
import nodeOs from "node:os";
import nodePath from "node:path";
import type { AddressInfo } from "node:net";
import { build, type Plugin } from "esbuild";
import { openPage } from "../../chrome";
import type { Lab } from "./page";

const HERE = nodePath.join(process.cwd(), "scripts", "fixtures", "phone"), BIN = nodePath.join(process.cwd(), "node_modules", "@remotion", `compositor-${process.platform}-${process.arch}`);
export const ff = (tool: "ffmpeg" | "ffprobe", ...a: string[]): string => execFileSync(nodePath.join(BIN, tool), a, { env: { ...process.env, DYLD_LIBRARY_PATH: BIN, LD_LIBRARY_PATH: BIN } }).toString();
type Call = <K extends keyof Lab>(name: K, ...a: Parameters<Lab[K]>) => Promise<Awaited<ReturnType<Lab[K]>>>;
/** `slow`: the processor is slowed so many times (6 is about a cheap phone; the graphics chip is not slowed) */
export async function openLab(o: { slow?: number; plugins?: Plugin[]; limitMs?: number; /** drawings already bundled by another lab of this run (its `dir`) */ from?: string } = {}): Promise<{ call: Call; dir: string; /** the browser's own tools (a profile) */ send: (method: string, params?: object) => Promise<unknown>; slow: (n: number) => Promise<void>; /** the page anew: nothing is remembered in it */ fresh: () => Promise<void>; close: () => Promise<void> }> {
  const dir = nodeFs.mkdtempSync(nodePath.join(nodeOs.tmpdir(), "phone-lab-"));
  if (o.from) nodeFs.cpSync(nodePath.join(o.from, "js"), nodePath.join(dir, "js"), { recursive: true });
  else await build({ entryPoints: [nodePath.join(HERE, "page.tsx")], bundle: true, splitting: true, format: "esm", outdir: nodePath.join(dir, "js"), jsx: "automatic", target: "es2022", logLevel: "error", alias: { "@": "./src" }, define: { "process.env.NODE_ENV": '"production"' }, plugins: o.plugins });
  ff("ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-t", "12", "-c:a", "aac", "-f", "mp4", "-y", nodePath.join(dir, "sound.m4a"));
  const type: Record<string, string> = { ".js": "text/javascript", ".json": "application/json", ".woff2": "font/woff2", ".svg": "image/svg+xml" };
  const srv = nodeHttp.createServer((q, s) => {
    const u = decodeURIComponent((q.url ?? "/").split("?")[0]), name = nodePath.basename(u);
    if (q.method === "POST") { q.pipe(nodeFs.createWriteStream(nodePath.join(dir, name))).on("finish", () => s.end("ok")); return; }
    if (u === "/") { s.setHeader("content-type", "text/html"); s.end('<!doctype html><meta charset=utf-8><body><script type=module src="/js/page.js"></script>'); return; }
    const f = u.startsWith("/js/") ? nodePath.join(dir, "js", name) : u.startsWith("/reel/") ? nodePath.join(HERE, name) : u === "/sound.m4a" ? nodePath.join(dir, name) : nodePath.join(process.cwd(), "public", nodePath.normalize(u));
    if (!nodeFs.existsSync(f) || !nodeFs.statSync(f).isFile()) { s.statusCode = 404; s.end(); return; }
    s.setHeader("content-type", type[nodePath.extname(f)] ?? "application/octet-stream"); nodeFs.createReadStream(f).pipe(s);
  });
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", () => r()));
  const base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`, open = () => openPage([], base, dir), page = await open().catch(open /* (its port may be taken by another check) */).catch((e) => { srv.close(); throw e; });
  const close = async () => { await page.close(); srv.close(); nodeFs.rmSync(dir, { recursive: true, force: true }); }, slow = async (n: number) => { await page.send("Emulation.setCPUThrottlingRate", { rate: n }); };
  try {
    const fresh = async () => { await page.js("window.lab=null"); await page.send("Page.navigate", { url: base }); for (let i = 0; i < 400 && !(await page.js("!!window.lab")); i++) await new Promise((r) => setTimeout(r, 50)); };
    await fresh();
    if (o.slow) await slow(o.slow);
    let n = 0;
    // (started and then asked for: chrome.ts gives up on a call after 20 s)
    const call: Call = async (name, ...a) => {
      const id = `r${++n}`; await page.js(`(window.${id}=null,window.lab.${name}(...${JSON.stringify(a)})).then?.((v)=>{window.${id}={v}},(e)=>{window.${id}={e:String(e?.stack||e)}})??(window.${id}={v:window.lab.${name}(...${JSON.stringify(a)})}),0`);
      for (const t0 = Date.now(); Date.now() - t0 < (o.limitMs ?? 180_000); ) { const r = (await page.js(`window.${id}`)) as { v?: never; e?: string } | null; if (r) { if (r.e) throw new Error(`${name} ${JSON.stringify(a)}: ${r.e.slice(0, 600)}`); return r.v as never; } await new Promise((q) => setTimeout(q, 150)); }
      throw new Error(`${name} ${JSON.stringify(a)}: no answer in time`);
    };
    return { call, dir, send: page.send, slow, fresh, close };
  } catch (e) { await close(); throw e; }
}
