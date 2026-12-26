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
import { partsOf } from "../src/remotion/parts";
import type { SceneTimeline } from "../src/remotion/schema";

// measured 628 KB once labels, animals, the plain staging and the schema reader had left the start (738 before); lower this as more of the kit loads lazily
const BUDGET_KB = Number(process.env.PLAYER_BUDGET_KB) || 690;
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
  // …and what has left the start is asked for by every reel that draws it: without its part a reel would show a gap where the picture is
  const reel = (staging: object | null, more: object = {}) => ({ template: "clay", title: "x", characters: [], scenes: [{ id: "a", voiceover: "x", durationSec: 3 }], ...(staging ? { staging: { sets: [{ place: "street", time: "day", weather: "clear", pieces: [] }], shots: [{ set: 0, actors: {}, cam: [], ...staging }] } } : {}), ...more }) as unknown as SceneTimeline;
  const want: [string, SceneTimeline][] = [["creature", reel({ swarms: [{ kind: "bird" }] })], ["creature", reel({ herds: [{ kind: "goat" }] })], ["creature", reel({}, { things: [{ id: "g", what: "goat", parts: [], creature: { kind: "goat" } }] })], ["overlay", reel({ overlay: { items: [{ kind: "label" }] } })], ["overlay", reel({ overlays: [{ kind: "label" }] })], ["plain", reel(null)], ["later", reel({ setKeys: [{ t: 0, piece: "x", after: "torn" }] })], ["later", reel({ lays: [{ t: 0, thing: "r", at: "a", line: "b" }] })]];
  const gap = want.filter(([k, t]) => !(partsOf(t) as string[]).includes(k)).map(([k, t]) => `${k} for ${JSON.stringify(t.staging ?? "no staging").slice(0, 120)}`), spare = (partsOf(reel({})) as string[]).filter((k) => /creature|overlay|plain|later/.test(k));
  if (gap.length || spare.length) { console.error(`FAIL: ${gap.length ? `not loaded: ${gap.join("; ")}` : `loaded for nothing: ${spare}`}`); process.exit(1); }
  console.log("check:bundle OK");
} finally {
  fs.rmSync(out, { recursive: true, force: true });
}
