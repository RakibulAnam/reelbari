/**
 * Renders the A5 contact sheet (src/remotion/paint/sheet.tsx) as stills: every write medium mid-stroke with its tool,
 * the after-effects (drip, dry, smudge, wash_away), every text effect mid-run, letters as particles, and paints
 * (alpana, rickshaw art, mural, mehndi) at several points of their reveal. Pure checks of the layout and effect maths
 * run first, so a broken cluster split fails before anything renders.
 *   npx tsx scripts/sheet-text-paint.ts [outDir] [page…]
 */
import fs from "node:fs";
import path from "node:path";
import { graphemes } from "../src/remotion/text/graphemes";
import { layoutText } from "../src/remotion/text/measure";
import { clusterLook, readKineticFx } from "../src/remotion/text/fx";
import { writeHead, writeTiming } from "../src/remotion/text/WriteSvg";
import { paintArt, scheduleStrokes } from "../src/remotion/paint/art";
import { paintHead } from "../src/remotion/paint/PaintSvg";

const args = process.argv.slice(2);
const [outArg, ...only] = args.filter((a) => !a.startsWith("--"));
const outDir = outArg || "test-videos/text-paint-sheet";
const PAGES = ["write", "after", "fx", "particles", "paint", "paint2"];
const pages = only.length ? only.filter((p) => PAGES.includes(p)) : PAGES;

let failed = 0;
function check(name: string, ok: unknown, info?: unknown) {
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${!ok && info !== undefined ? ` ${JSON.stringify(info)}` : ""}`);
}

// ── pure checks: clusters stay whole through layout and every effect ──
const text = "রাষ্ট্রভাষা ক্ষমা শ্রী কি";
const lay = layoutText(text, { size: 50 }, 300);
// line breaks drop the space they replace, so compare the letters only
const ink = (gs: string[]) => JSON.stringify(gs.filter((g) => g.trim() !== ""));
check("layout keeps every cluster whole", ink(lay.clusters.map((c) => c.g)) === ink(graphemes(text)), lay.clusters.map((c) => c.g));
check("layout wraps between words", lay.lines.length >= 2 && lay.lines.every((l) => !l.text.startsWith(" ")), lay.lines.map((l) => l.text));
check("layout of bad input is empty, not a throw", layoutText(undefined).clusters.length === 0 && layoutText(42 as unknown).lines.length === 0);
const fx = readKineticFx([{ t: 0, kind: "scramble", d: 0.5 }, { kind: "glitch", rate: 9 }, { kind: "nope" }, null]);
check("unknown effects are dropped, glitch capped at 2/s", fx.length === 2 && fx.find((f) => f.kind === "glitch")?.rate === 2, fx);
for (const kind of ["scramble", "glitch", "melt", "shuffle", "redact", "counter", "flicker", "typewriter", "bounce_in", "shake"]) {
  const list = readKineticFx([{ t: 0, kind, d: 0.5 }]);
  let whole = true;
  for (let s = 0; s <= 2.5; s += 0.13) for (const c of lay.clusters) {
    const g = clusterLook(list, lay.clusters, c.i, s, 4, 3).glyph;
    // a shown glyph is always one whole cluster (or nothing)
    if (g && graphemes(g).length !== 1) whole = false;
  }
  check(`${kind}: every frame shows whole clusters`, whole);
}
const tm = writeTiming({ t: 0, d: 0.05, text: "এক দুই তিন চার পাঁচ" }, 4);
check("writes never run faster than 0.4 s a word", tm.dur >= 2 - 1e-9, tm);
const h0 = writeHead(lay, 0), h1 = writeHead(lay, 1);
check("write head starts at the first letter and ends done", h0.cluster === 0 && !h0.done && h1.done);
for (const id of ["alpana_lotus_01", "rickshaw_peacock_03", "mural_village_02", "mehndi_01", ""]) {
  const art = paintArt(id);
  const slots = scheduleStrokes(art, "radial");
  check(`paint ${id || "(empty)"}: ${art.kind}, ${art.strokes.length} strokes, slots in 0..1`, art.strokes.length > 5 && art.strokes.length < 400 && slots.every((s) => s.start >= 0 && s.end <= 1 && s.end > s.start));
}
check("same image id gives the same art", JSON.stringify(paintArt("alpana_07")) === JSON.stringify(paintArt("alpana_07")));
const ph = paintHead({ id: "p", on: "f", image: "alpana_01", medium: "rice_paste", order: "radial", t: 0, d: 0.5 }, 1, 4, { x: 0, y: 0, width: 500, height: 500 });
check("paint head is inside the box while painting", ph.active && ph.x >= 0 && ph.x <= 500 && ph.y >= 0 && ph.y <= 500, ph);

async function render() {
  const { bundle } = await import("@remotion/bundler");
  const { renderStill, selectComposition } = await import("@remotion/renderer");
  const serveUrl = await bundle({ entryPoint: path.join(process.cwd(), "src", "remotion", "paint", "sheet-entry.ts"), onProgress: () => undefined });
  fs.mkdirSync(outDir, { recursive: true });
  for (const page of pages) {
    const inputProps = { page };
    const composition = await selectComposition({ serveUrl, id: "TextPaintSheet", inputProps, timeoutInMilliseconds: 120_000 });
    const out = path.join(outDir, `${page}.png`);
    const t0 = Date.now();
    await renderStill({ composition, serveUrl, inputProps, frame: 0, output: out, imageFormat: "png", timeoutInMilliseconds: 120_000 });
    console.log(`  ${out} (${Date.now() - t0} ms)`);
  }
}

if (failed) {
  console.log(`\n${failed} check(s) failed; not rendering`);
  process.exit(1);
}
render().catch((e) => {
  console.error(e);
  process.exit(1);
});
