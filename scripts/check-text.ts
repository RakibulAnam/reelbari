/**
 * Text, captions and fonts check (MASTER Phase 0 item 8):
 *   npm run check:text              pure checks + shaping fixture against the stored references
 *   npm run check:text -- --write   re-record the reference PNGs (only after an intended font or text change)
 *   npm run check:text -- --no-render   pure checks only (no Chromium)
 *
 * Pure part: grapheme clusters never split a Bangla conjunct, the no-Segmenter fallback agrees with ICU, caption
 * wrapping and paging obey the 2-line / 28-cluster spec, the safe zone stays clear of the platform UI, the write-on
 * reveal counts whole clusters, and junk input never throws.
 *
 * Render part: bundles src/remotion/text/fixture-entry.ts, renders one still per font with renderStill, and checks
 * what the page measured (font really loaded, conjuncts and reph actually formed, write-on spans shape exactly like
 * plain text) before comparing pixels with scripts/fixtures/text/<font>.png. References are created on first run.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { FONT_KEYS } from "../src/remotion/fonts";
import { __test, clusterCount, clusterPrefix, graphemes, hasBangla, toBanglaDigits, toLatinDigits } from "../src/remotion/text/graphemes";
import { CAPTION_RULES, EM_PER_CLUSTER, captionLang, captionSpec, fitFontSize, pageAt, pageWords, readTimeSec, wrapLines } from "../src/remotion/text/layout";
import { drawCanvasText, textSurfaceFor, wrapForCanvas } from "../src/remotion/text/surface";
import { revealCount, writeProgress } from "../src/remotion/text/WriteOn";
import { bundleFixture } from "../src/lib/render/remotion";

const args = new Set(process.argv.slice(2));
const WRITE = args.has("--write");
const RENDER = !args.has("--no-render");
const REF_DIR = path.join(process.cwd(), "scripts", "fixtures", "text");

let passed = 0;
const failures: string[] = [];
function check(name: string, ok: unknown, detail?: unknown) {
  if (ok) passed++;
  else failures.push(detail === undefined ? name : `${name}: ${typeof detail === "string" ? detail : JSON.stringify(detail)}`);
}
function noThrow(name: string, fn: () => unknown) {
  try {
    fn();
    passed++;
  } catch (e) {
    failures.push(`${name} threw: ${(e as Error).message}`);
  }
}

const SHAPING_TEXT = "ক্ষ্ম, র্ক, ন্ত্র, কি, কে, কৈ, শ্রী, ১২৩";
const CORPUS = [
  SHAPING_TEXT,
  "আমার সোনার বাংলা, আমি তোমায় ভালোবাসি।",
  "বিজ্ঞান, স্বপ্ন, রাষ্ট্র, উজ্জ্বল, সন্ধ্যা, কর্ম, ধর্ম, পূর্ব, শ্রদ্ধা, ক্ষমা",
  "ক্‌ষ র‍্যাব ৎ ড়ঢ়য় ঁং ঃ",
  "Mixed লাইন with English ও বাংলা 2025 ২০২৫",
];

// ---------- Grapheme clusters ----------
{
  const g = graphemes(SHAPING_TEXT).filter((c) => c.trim() && c !== ",");
  check("shaping string clusters", JSON.stringify(g) === JSON.stringify(["ক্ষ্ম", "র্ক", "ন্ত্র", "কি", "কে", "কৈ", "শ্রী", "১", "২", "৩"]), g);
  for (const s of CORPUS) {
    check(`clusters rebuild the text: ${s.slice(0, 12)}`, graphemes(s).join("") === s);
    check(`hand splitter agrees with ICU: ${s.slice(0, 12)}`, JSON.stringify(__test.splitByHand(s)) === JSON.stringify(graphemes(s)), {
      hand: __test.splitByHand(s),
      icu: graphemes(s),
    });
  }
  // An old ICU splits after the hasanta; the repair glues it back, but keeps a ZWNJ-forced visible hasanta apart.
  check("repair glues an old-ICU split conjunct", JSON.stringify(__test.repair(["ক্", "ষ"])) === JSON.stringify(["ক্ষ"]));
  check("repair keeps a ZWNJ hasanta split", JSON.stringify(__test.repair(["ক্‌", "ষ"])) === JSON.stringify(["ক্‌", "ষ"]));
  check("no cluster starts with a sign", CORPUS.every((s) => graphemes(s).every((c) => !/^[ঁ-ঃ়া-্ৗ]/u.test(c))));
  check("prefix never ends inside a conjunct", clusterPrefix("ক্ষমা", 1) === "ক্ষ" && clusterPrefix("ক্ষমা", 2) === "ক্ষমা");
  check("cluster count", clusterCount("শ্রীমতী") === 3 && clusterCount("") === 0);
  check("bangla detection", hasBangla("hello বাংলা") && !hasBangla("hello"));
  check("digits", toBanglaDigits("Rs 120, 2025") === "Rs ১২০, ২০২৫" && toLatinDigits("৩০ টাকা") === "30 টাকা");
  for (const junk of [undefined, null, 42, {}, [], NaN, "্", "‌‍"]) {
    noThrow(`graphemes(${String(junk)})`, () => graphemes(junk));
    noThrow(`clusterPrefix(${String(junk)})`, () => clusterPrefix(junk, Number.NaN));
  }
}

// ---------- Caption spec and layout ----------
{
  const bn = captionSpec("bn", 1080, 1920);
  const en = captionSpec("en", 1080, 1920);
  check("bangla caption size 54–64", bn.fontSize >= 54 && bn.fontSize <= 64 && bn.minFontSize >= 54, bn.fontSize);
  check("english caption size 50–58", en.fontSize >= 50 && en.fontSize <= 58, en.fontSize);
  check("bangla line height 1.45–1.55", bn.lineHeight >= 1.45 && bn.lineHeight <= 1.55);
  check("bangla research cap 26–30 a line", bn.ruleChars >= 26 && bn.ruleChars <= 30 && bn.maxChars <= bn.ruleChars);
  check("a full Bangla line fits the safe width", bn.maxChars * bn.fontSize * EM_PER_CLUSTER.bn <= bn.safe.width, bn);
  check("a full English line fits the safe width", en.maxChars * en.fontSize * EM_PER_CLUSTER.en <= en.safe.width, en);
  check("two lines", bn.maxLines === 2 && en.maxLines === 2);
  check("safe band 62–80% of height", bn.safe.top >= 1920 * 0.62 - 1 && bn.safe.bottom <= 1920 * 0.8 + 1, bn.safe);
  check("clear of the right button rail", bn.safe.right <= 1080 * 0.88 + 1, bn.safe);
  check("inside the 4:5 safe box", bn.safe.top >= (1920 - 1350) / 2 && bn.safe.bottom <= (1920 + 1350) / 2);
  check("two Bangla lines fit the band height", bn.fontSize * bn.lineHeight * 2 <= bn.safe.height, bn);
  const half = captionSpec("bn", 540, 960);
  check("spec scales with the frame", half.fontSize === Math.round(60 * 0.5), half.fontSize);
  noThrow("captionSpec junk", () => captionSpec("bn", "x", -1));
  check("mixed line uses Bangla rules", captionLang("Hello বন্ধু", "en") === "bn" && captionLang("Hello", undefined) === "en");

  const long = "আজ সকালে রহিম মিয়া বাজারে গিয়ে দেখল যে মাছের দাম আকাশ ছোঁয়া, তাই সে খালি হাতে বাড়ি ফিরে এল।";
  const lines = wrapLines(long, bn.maxChars);
  check("wrap respects max clusters", lines.every((l) => clusterCount(l) <= bn.maxChars), lines);
  check("wrap only breaks between words", lines.join(" ") === long, lines);
  const giant = "অতিদীর্ঘশব্দযাকোনোলাইনেইধরেনাএবংভাঙতেইহবেক্ষ্মন্ত্রশ্রী";
  const cut = wrapLines(giant, 10);
  check("a giant word is cut at cluster boundaries", cut.join("") === giant && cut.every((l) => graphemes(l).every((c) => graphemes(giant).includes(c))), cut);
  noThrow("wrapLines junk", () => wrapLines(null, Number.NaN));

  let clock = 0;
  const words = long.split(" ").map((text) => {
    const w = { text, start: clock, end: clock + 0.35 };
    clock += 0.4;
    return w;
  });
  const { pages } = pageWords(words, bn);
  check("pages have at most two lines", pages.every((p) => p.lines.length <= 2));
  check("page lines fit", pages.every((p) => p.lines.every((ix) => clusterCount(ix.map((i) => words[i].text).join(" ")) <= bn.maxChars)));
  check("pages cover every word once", pages.flatMap((p) => p.lines.flat()).join(",") === words.map((_, i) => i).join(","));
  const dari = pageWords(
    [
      { text: "এক।", start: 0, end: 0.3 },
      { text: "দুই", start: 0.35, end: 0.6 },
    ],
    bn,
  );
  check("a sentence end (dari) closes a page", dari.pages.length === 2, dari.pages);
  const paused = pageWords(
    [
      { text: "এক", start: 0, end: 0.3 },
      { text: "দুই", start: 2, end: 2.3 },
    ],
    bn,
  );
  check("a long pause starts a new page", paused.pages.length === 2);
  check("page at time", pageAt(pages, 0)?.from === 0 && pageAt(pages, -5) === null);
  const junky = pageWords([null, { text: 5 }, { text: "ঠিক", start: Number.NaN }, { text: "আছে", start: 1, end: 0 }, "x"], bn);
  check("junk word timings are repaired", junky.words.length === 2 && junky.words[1].end > junky.words[1].start, junky);
  noThrow("pageWords junk", () => pageWords("nope", bn));
  const size = fitFontSize(["ক".repeat(40)], bn);
  check("font fit never goes below the minimum", size === bn.minFontSize, size);
  check("read time 0.4 s a word, at least 1 s", readTimeSec("এক দুই") === 1 && readTimeSec("a b c d e") === 2);
  check("caption rules exported", CAPTION_RULES.maxLines === 2);
}

// ---------- Write-on ----------
{
  const c = graphemes("ক্ষমা করো");
  check("reveal 0 shows nothing", revealCount(c, 0).whole === 0);
  check("reveal 1 shows all", revealCount(c, 1).whole === c.length);
  const mid = revealCount(c, 0.5);
  check("reveal counts whole clusters", Number.isInteger(mid.whole) && mid.part >= 0 && mid.part < 1, mid);
  check("bad progress shows the whole text", revealCount(c, Number.NaN).whole === c.length);
  check("write pace ≥ 0.4 s a word", writeProgress(0.4, 0, "এক দুই") === 0.5);
}

// ---------- Text surfaces (canvas wrapping with a fake measuring context) ----------
{
  check("3D text is a canvas texture, never geometry", textSurfaceFor("stage3d") === "canvas" && textSurfaceFor("stage2d") === "svg" && textSurfaceFor("x") === "dom");
  const drawn: string[] = [];
  const ctx = {
    font: "",
    textAlign: "",
    textBaseline: "",
    measureText: (s: string) => ({ width: graphemes(s).length * 30 }),
    fillText: (s: string) => void drawn.push(s),
  };
  const w = wrapForCanvas(ctx, "ক্ষ্মক্ষ্মক্ষ্মক্ষ্ম শ্রী", 90, 5);
  check("canvas wrap cuts at clusters", w.every((l) => graphemes(l).length <= 3) && w.join("").replace(/ /g, "") === "ক্ষ্মক্ষ্মক্ষ্মক্ষ্মশ্রী", w);
  const capped = wrapForCanvas(ctx, "এক দুই তিন চার পাঁচ ছয় সাত", 60, 2);
  check("canvas wrap caps lines with an ellipsis", capped.length === 2 && capped[1].endsWith("…"), capped);
  noThrow("drawCanvasText junk", () => drawCanvasText(ctx, undefined, { x: 0, y: 0, w: 10, h: 10 }, { size: -3 }));
}

// ---------- PNG decoding (no image library needed) ----------
type Img = { w: number; h: number; px: Buffer };
function decodePng(buf: Buffer): Img {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error("not a PNG");
  let off = 8;
  let w = 0, h = 0, depth = 0, type = 0, interlace = 0;
  const idat: Buffer[] = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const kind = buf.toString("ascii", off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (kind === "IHDR") {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
      depth = data[8];
      type = data[9];
      interlace = data[12];
    } else if (kind === "IDAT") idat.push(data);
    else if (kind === "IEND") break;
    off += 12 + len;
  }
  const channels = type === 6 ? 4 : type === 2 ? 3 : type === 0 ? 1 : type === 4 ? 2 : 0;
  if (depth !== 8 || !channels || interlace) throw new Error(`unsupported PNG (depth ${depth}, type ${type}, interlace ${interlace})`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * channels;
  const out = Buffer.alloc(w * h * 4);
  const prev = Buffer.alloc(stride);
  const cur = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    raw.copy(cur, 0, y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? cur[x - channels] : 0;
      const b = prev[x];
      const c = x >= channels ? prev[x - channels] : 0;
      let v = cur[x];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      cur[x] = v & 0xff;
    }
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const s = x * channels;
      if (channels >= 3) {
        out[i] = cur[s];
        out[i + 1] = cur[s + 1];
        out[i + 2] = cur[s + 2];
        out[i + 3] = channels === 4 ? cur[s + 3] : 255;
      } else {
        out[i] = out[i + 1] = out[i + 2] = cur[s];
        out[i + 3] = channels === 2 ? cur[s + 1] : 255;
      }
    }
    cur.copy(prev);
  }
  return { w, h, px: out };
}

/** Share of pixels that differ by more than a small tolerance (anti-aliasing noise is ignored). */
function diffShare(a: Img, b: Img): number {
  if (a.w !== b.w || a.h !== b.h) return 1;
  let bad = 0;
  for (let i = 0; i < a.px.length; i += 4) {
    const d = Math.max(Math.abs(a.px[i] - b.px[i]), Math.abs(a.px[i + 1] - b.px[i + 1]), Math.abs(a.px[i + 2] - b.px[i + 2]));
    if (d > 48) bad++;
  }
  return bad / (a.w * a.h);
}

type Report = {
  font: string;
  family: string;
  loaded: boolean;
  pairs: { a: string; b: string; wa: number; wb: number }[];
  plainWidth: number;
  writtenWidth: number;
  clusters: string[];
  emPerCluster: number;
  emPerLatin: number;
};

async function renderFixtures() {
  const { renderStill, selectComposition } = await import("@remotion/renderer");
  const serveUrl = await bundleFixture(path.join(process.cwd(), "src", "remotion", "text", "fixture-entry.ts"));
  fs.mkdirSync(REF_DIR, { recursive: true });
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "reelbari-text-"));
  try { await renderInto(serveUrl, outDir, renderStill, selectComposition); }
  finally {
    // the stills are kept only when a comparison failed and names them ("see …"); otherwise removed
    if (!failures.some((f) => f.includes(outDir))) fs.rmSync(outDir, { recursive: true, force: true });
  }
}

async function renderInto(serveUrl: string, outDir: string, renderStill: typeof import("@remotion/renderer").renderStill, selectComposition: typeof import("@remotion/renderer").selectComposition) {
  const nodeClusters = graphemes(SHAPING_TEXT);
  for (const font of FONT_KEYS) {
    const inputProps = { font };
    const logs: string[] = [];
    const composition = await selectComposition({ serveUrl, id: "TextShaping", inputProps, timeoutInMilliseconds: 120_000 });
    const out = path.join(outDir, `${font}.png`);
    await renderStill({
      composition,
      serveUrl,
      inputProps,
      frame: 0,
      output: out,
      imageFormat: "png",
      timeoutInMilliseconds: 120_000,
      onBrowserLog: (l) => void logs.push(l.text),
    });
    const line = logs.find((l) => l.startsWith("TEXTCHECK "));
    let rep: Report | null = null;
    try {
      rep = line ? (JSON.parse(line.slice("TEXTCHECK ".length)) as Report) : null;
    } catch {
      rep = null;
    }
    check(`${font}: fixture reported measurements`, rep, logs.slice(0, 5).join(" | "));
    if (rep) {
      check(`${font}: ${rep.family} loaded (no fallback font)`, rep.loaded);
      for (const p of rep.pairs) check(`${font}: ${p.a} forms a conjunct (narrower than ${JSON.stringify(p.b)})`, p.wa > 0 && p.wa < p.wb - 1, p);
      check(`${font}: write-on shapes exactly like plain text`, rep.plainWidth > 0 && Math.abs(rep.plainWidth - rep.writtenWidth) <= 1, rep);
      check(`${font}: browser clusters match node clusters`, JSON.stringify(rep.clusters) === JSON.stringify(nodeClusters), rep.clusters);
      check(`${font}: Bangla caption estimate (${EM_PER_CLUSTER.bn} em a cluster) covers the font`, rep.emPerCluster <= EM_PER_CLUSTER.bn, rep.emPerCluster);
      check(`${font}: Latin caption estimate (${EM_PER_CLUSTER.en} em a letter) covers the font`, rep.emPerLatin <= EM_PER_CLUSTER.en, rep.emPerLatin);
      console.log(`  ${font}: ${rep.family}, ${rep.emPerCluster.toFixed(3)} em a Bangla cluster, ${rep.emPerLatin.toFixed(3)} em a Latin letter`);
    }
    const ref = path.join(REF_DIR, `${font}.png`);
    if (WRITE || !fs.existsSync(ref)) {
      fs.copyFileSync(out, ref);
      console.log(`  ${font}: reference ${WRITE ? "re-recorded" : "created"} at ${path.relative(process.cwd(), ref)}`);
      passed++;
    } else {
      let share = 1;
      try {
        share = diffShare(decodePng(fs.readFileSync(ref)), decodePng(fs.readFileSync(out)));
      } catch (e) {
        failures.push(`${font}: could not compare PNGs: ${(e as Error).message}`);
        continue;
      }
      check(`${font}: matches reference (${(share * 100).toFixed(3)}% pixels differ)`, share <= 0.002, `see ${out}`);
    }
  }
}

(async () => {
  if (RENDER) await renderFixtures();
  console.log(`check:text: ${passed} passed, ${failures.length} failed`);
  for (const f of failures) console.log(`  FAIL ${f}`);
  process.exit(failures.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
