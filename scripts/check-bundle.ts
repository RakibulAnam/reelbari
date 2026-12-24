/**
 * The player's JavaScript budget: the code every studio and template page downloads to play a reel.
 * Bundles src/components/video-preview.tsx for the browser with esbuild (code splitting on, as Next splits it) and
 * checks the gzipped size of what loads up front (the entry chunk and its static imports), against BUDGET_KB.
 * Lazy chunks (the 3D engine, loaded only by 3D reels) are listed and not counted.
 *   npx tsx scripts/check-bundle.ts
 */
import { build } from "esbuild";
import { gzipSync } from "node:zlib";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// measured 716 KB once the screens and the era packs had left it (1224 KB with the 3D stage in it); lower this as more of the kit loads lazily
const BUDGET_KB = Number(process.env.PLAYER_BUDGET_KB) || 740;
const out = fs.mkdtempSync(path.join(os.tmpdir(), "reelbari-bundle-"));
try {
  const r = await build({
    entryPoints: ["src/components/video-preview.tsx"],
    bundle: true, splitting: true, format: "esm", platform: "browser", minify: true, metafile: true, write: true, outdir: out,
    jsx: "automatic", target: "es2020", logLevel: "silent",
    define: { "process.env.NODE_ENV": '"production"' },
    alias: { "@": "./src" },
    loader: { ".woff2": "empty", ".png": "empty", ".svg": "empty", ".glb": "empty", ".css": "empty" },
    external: ["next/*"],
  });
  const outputs = r.metafile!.outputs;
  const entry = Object.entries(outputs).find(([, o]) => o.entryPoint?.endsWith("video-preview.tsx"))![0];
  // what loads up front: the entry and everything it imports statically
  const eager = new Set<string>();
  const walk = (f: string) => { if (eager.has(f)) return; eager.add(f); for (const im of outputs[f].imports) if (im.kind === "import-statement") walk(im.path); };
  walk(entry);
  const gz = (f: string) => gzipSync(fs.readFileSync(f)).length;
  const up = [...eager].reduce((n, f) => n + gz(f), 0);
  const lazy = Object.keys(outputs).filter((f) => f.endsWith(".js") && !eager.has(f));
  const lazyKb = lazy.map((f) => ({ f: path.basename(f), kb: gz(f) / 1024 })).sort((a, b) => b.kb - a.kb);
  console.log(`player up front: ${(up / 1024).toFixed(0)} KB gzipped in ${eager.size} chunk(s) (budget ${BUDGET_KB} KB)`);
  console.log(`loaded only when used: ${lazyKb.slice(0, 6).map((x) => `${x.f} ${x.kb.toFixed(0)} KB`).join(", ")}${lazyKb.length > 6 ? ", …" : ""}`);
  if (up / 1024 > BUDGET_KB) { console.error(`FAIL: the player is over its budget by ${(up / 1024 - BUDGET_KB).toFixed(0)} KB`); process.exit(1); }
  console.log("check:bundle OK");
} finally {
  fs.rmSync(out, { recursive: true, force: true });
}
