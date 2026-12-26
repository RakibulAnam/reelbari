/**
 * WHAT THE VIEWER SEES, to hold the geometry judge (story/check/measure.ts) against. For moments of finished reels: how much of the picture each
 * person and thing covers, how much of it would be there if nothing stood before it, and what does. Taken from the renderer itself: the built styles
 * from their very forms through a depth buffer (see.ts), the drawn ones from a browser, which puts each away in turn and then shows it alone.
 *   npx tsx scripts/truth.ts take <folder of timelines> <truth.json> [ids]     a browser opens for the drawn styles only: go through a lock
 *   npx tsx scripts/truth.ts hold <folder of timelines> <truth.json> [ids]     how often the judge says the same (V=1: where it does not)
 */
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";
import sharp from "sharp";
import { build, type Plugin } from "esbuild";
import { openPage } from "./chrome";
import { safeEnv } from "./fixtures/story/run";
import type { SceneTimeline } from "../src/remotion/schema";
import { computeTimelineMeta } from "../src/remotion/meta";
import { isThreeD } from "../src/remotion/looks";
import { shotFrame } from "../src/remotion/stage/shotframe";
import { measure } from "../src/lib/story/check/measure";
import type { Look } from "../src/lib/story/types";

/** cells it covers in the picture, cells it would cover, both of 270 x 480, and what stands before most of the rest */
type One = { id: string; seen: number; own: number; by?: string }; type Moment = { t: number; all: One[]; /** the piece that takes most of the picture, 0..1 */ most?: { id: string; share: number } };
type File = Record<string, { style: string; moments: Moment[] }>;
const W = 270, H = 480, N = W * H, EACH = Number(process.env.EACH) || 6, [mode, dir, file, some] = process.argv.slice(2);
/** the moments of a reel: spread over it, none within half a second of a change of scene, where two pictures are laid over each other */
function moments(looks: Look[]): Look[] { const ends = looks.filter((l, i) => !i || looks[i - 1].scene !== l.scene).map((l) => l.t - 0.13), last = looks[looks.length - 1]?.t ?? 0, ok = looks.filter((l) => ends.every((e) => Math.abs(l.t - e) > 0.5) && last - l.t > 0.5), from = ok.length ? ok : looks; return [...new Set(Array.from({ length: EACH }, (_, i) => from[Math.floor(((i + 0.5) / EACH) * from.length)]))]; }
/** names the groups of a drawing, in the page of this script alone */
const named: Plugin = { name: "named", setup(b) {
  const swap = (s: string, l: [string, string][]) => l.reduce((a, [x, y]) => { if (!a.includes(x)) throw new Error(`truth.ts: the drawing has changed, not found: ${x.slice(0, 80)}`); return a.replace(x, y); }, s);
  b.onLoad({ filter: /remotion\/stage\/Stage\.tsx$/ }, (a) => ({ loader: "tsx", resolveDir: path.dirname(a.path), contents: swap(fs.readFileSync(a.path, "utf8"), [
    ["const drawActor = (a0: ActorNow, zoom?: unknown) => {", "const drawActor = (a0: ActorNow, zoom?: unknown): React.ReactElement => <g key={`t${a0.who}`} data-who={a0.who}>{drawActor0(a0, zoom)}</g>;\n  const drawActor0 = (a0: ActorNow, zoom?: unknown) => {"],
    ["const lying = (l0: Loose) => {", "const lying = (l0: Loose): React.ReactElement => <g key={`t${l0.id}${l0.n ?? \"\"}`} data-item={`l${l0.id}`}>{lying0(l0)}</g>;\n  const lying0 = (l0: Loose) => {"],
    ["const piece = (pp: PP, part: \"Back\" | \"Over\", i: number) => {", "const piece = (pp: PP, part: \"Back\" | \"Over\", i: number): React.ReactElement => <g data-item={`p${pp.p.id}`}>{piece0(pp, part, i)}</g>;\n  const piece0 = (pp: PP, part: \"Back\" | \"Over\", i: number) => {"],
    ["{cap && !style.mute?.() ?", "{false && cap && !style.mute?.() ?"], /* (a panel that still shows what was before is not the picture of now) */ ["panel={{ frame: g, key }}", "panel={{ frame: g, key, ...(g !== frame ? { old: 1 } : {}) } as never}"],
    ["if (panel) return plain();", "if (panel) return (panel as { old?: 1 }).old ? React.cloneElement(plain() as React.ReactElement<Record<string, unknown>>, { \"data-panel\": 1 }) : plain();"],
  ]) }));
  b.onLoad({ filter: /remotion\/stage\/lens2d\.tsx$/ }, (a) => ({ loader: "tsx", resolveDir: path.dirname(a.path), contents: swap(fs.readFileSync(a.path, "utf8"), [["{items.map((q) => <React.Fragment key={q.key}>{q.node}</React.Fragment>)}", "{items.map((q) => <g key={q.key} data-item={q.key}>{q.node}</g>)}"]]) }));
} };
const pixels = async (png: Buffer) => sharp(png).resize(W, H, { fit: "fill" }).removeAlpha().raw().toBuffer();
const far = (a: Buffer, b: Buffer | readonly number[], i: number) => { const k = b.length === 3 ? 0 : i * 3; return Math.max(Math.abs(a[i * 3] - b[k]), Math.abs(a[i * 3 + 1] - b[k + 1]), Math.abs(a[i * 3 + 2] - b[k + 2])); };

const ids = () => fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).filter((x) => !some || some.split(",").includes(x)).sort();
const read = (id: string) => JSON.parse(fs.readFileSync(path.join(dir, `${id}.json`), "utf8")) as SceneTimeline;
const save = (o: File) => fs.writeFileSync(file, JSON.stringify(o));
const frameOf = (t: SceneTimeline, l: Look) => Math.round(l.t * (t.fps || 30));
/** whom the judge speaks of: everybody on the stage and what lies there or stands there as a thing of the story */
const asked = (l: Look) => [...l.bodies.map((b) => b.who), ...(l.pics ?? []).filter((p) => p.how === "loose").map((p) => p.id)];

async function solid(id: string, t: SceneTimeline): Promise<Moment[]> {
  const { seeFrame, shareSeen, paintSight } = await import("./see"), m = computeTimelineMeta(t, null), out: Moment[] = [];
  for (const l of moments(measure(t, 4).looks)) {
    let from = 0; for (let i = 0; i < l.scene; i++) from += m.sceneFrames[i]; const f = frameOf(t, l) - from, sf = shotFrame(t, t.scenes[l.scene], l.scene, f, m.sceneFrames[l.scene], from, 1), s = await seeFrame(t, sf, { index: l.scene, frame: f, dur: m.sceneFrames[l.scene], from }, true);
    if (process.env.PAINT) fs.writeFileSync(path.join(process.env.PAINT, `${id}-${l.t.toFixed(2)}.png`), await paintSight(s));
    const who = (x: string) => s.labels.flatMap((q, i) => (i && q.who === x && q.part !== "held" && q.part !== "set" ? [i] : [])), set = new Map<string, number>(); for (const i of s.ids) if (i && s.labels[i].part === "set") set.set(s.labels[i].who, (set.get(s.labels[i].who) ?? 0) + 1);
    const top = [...set].sort((a, b) => b[1] - a[1])[0];
    out.push({ t: l.t, ...(top ? { most: { id: top[0], share: +(top[1] / N).toFixed(3) } } : {}), all: [...new Set([...asked(l), ...s.labels.filter((q) => q.part === "loose").map((q) => q.who)])].map((x) => { const r = shareSeen(s, who(x)); return { id: x, own: r.cells, seen: Math.round(r.share * r.cells), ...(r.by[0] ? { by: r.by[0].l.who } : {}) }; }) });
  } return out;
}
async function drawn(list: string[], into: File): Promise<void> {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "truth-")); await build({ entryPoints: [path.join(process.cwd(), "scripts/fixtures/truth/page.tsx")], bundle: true, splitting: true, format: "esm", outdir: path.join(tmp, "js"), jsx: "automatic", target: "es2022", logLevel: "error", alias: { "@": "./src" }, define: { "process.env.NODE_ENV": '"production"' }, plugins: [named] });
  const type: Record<string, string> = { ".js": "text/javascript", ".json": "application/json", ".woff2": "font/woff2", ".svg": "image/svg+xml" };
  const srv = http.createServer((q, s) => { const u = decodeURIComponent((q.url ?? "/").split("?")[0]); if (u === "/") { s.setHeader("content-type", "text/html"); s.end('<!doctype html><meta charset=utf-8><body><script type=module src="/js/page.js"></script>'); return; }
    const f = u.startsWith("/js/") ? path.join(tmp, "js", path.basename(u)) : u.startsWith("/reel/") ? path.join(dir, `${path.basename(u)}.json`) : path.join(process.cwd(), "public", path.normalize(u)); if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { s.statusCode = 404; s.end(); return; } s.setHeader("content-type", type[path.extname(f)] ?? "application/octet-stream"); fs.createReadStream(f).pipe(s); });
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", () => r())); const base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`, page = await openPage([], base, tmp, [270, 480]);
  try {
    await page.send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false }); await page.send("Page.navigate", { url: base }); for (let i = 0; i < 400 && !(await page.js("!!window.truth")); i++) await new Promise((r) => setTimeout(r, 50));
    const shot = async () => pixels(Buffer.from(((await page.send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: W, height: H, scale: 1 } })) as { data: string }).data, "base64"));
    for (const id of list) { const t = read(id), out: Moment[] = [];
      for (const l of moments(measure(t, 4).looks)) {
        const has = (await page.js(`window.truth.frame(${JSON.stringify(id)},${frameOf(t, l)})`)) as { who: string[]; items: string[] } | undefined; if (!has) { console.log(id, l.t, "no picture"); continue; }
        const full = await shot(), all: One[] = [], masks: [string, Uint8Array][] = [], alone = async (sel: string) => { await page.js(`window.truth.show("+",${JSON.stringify(sel)})`); const a = await shot(), m = new Uint8Array(N); for (let i = 0; i < N; i++) if (far(a, [255, 0, 255], i) > 40) m[i] = 1; return m; };
        if (process.env.PAINT) await sharp(full, { raw: { width: W, height: H, channels: 3 } }).png().toFile(path.join(process.env.PAINT, `${id}-${l.t.toFixed(2)}.png`));
        for (const x of new Set(asked(l))) {
          const sel = has.who.includes(x) ? `[data-who="${x}"]` : has.items.includes(`l${x}`) ? `[data-item="l${x}"]` : ""; if (!sel) { all.push({ id: x, own: 0, seen: 0 }); continue; }
          const m = await alone(sel); await page.js(`window.truth.show("-",${JSON.stringify(sel)})`); const b = await shot(); let own = 0, seen = 0; const hid = new Uint8Array(N); for (let i = 0; i < N; i++) if (m[i]) { own++; if (far(full, b, i) > 5) seen++; else hid[i] = 1; } all.push({ id: x, own, seen }); if (own > 40 && seen < own * 0.6) masks.push([x, hid]);
        }
        // what is before whoever is hidden: the item that has most of those cells
        if (masks.length) { const best = new Map<string, [string, number]>(); for (const k of has.items.filter((q) => q !== "back")) { const m = await alone(`[data-item="${k}"]`); for (const [x, hid] of masks) { if (k === `a${x}` || k === `l${x}`) continue; let n = 0; for (let i = 0; i < N; i++) if (hid[i] && m[i]) n++; if (n > (best.get(x)?.[1] ?? 20)) best.set(x, [k, n]); } } for (const o of all) if (best.has(o.id)) o.by = best.get(o.id)![0]; }
        await page.js(`window.truth.show("")`); out.push({ t: l.t, all });
      } into[id] = { style: t.template, moments: out }; save(into); console.log(id, t.template, out.length, "moments"); }
  } finally { await page.close(); srv.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
}

type Word = "seen" | "hidden" | "out";
/** a dot is nobody; less than half of what would be there is hidden */
const FEW = 60, truthOf = (o: One): Word => (o.own < FEW ? "out" : o.seen < o.own * 0.5 ? "hidden" : "seen");
const judged = (l: Look, id: string): Word => { const b = l.bodies.find((x) => x.who === id), p = l.pics?.find((x) => x.id === id && (x.how === "body" || x.how === "loose")), box = b?.box ?? p?.box; if (!box) return "out"; const w = Math.max(0, Math.min(1, box[2]) - Math.max(0, box[0])), h = Math.max(0, Math.min(1, box[3]) - Math.max(0, box[1])), left = Math.min(w * h, (box[2] - box[0]) * (box[3] - box[1]) * (b?.inside ?? p?.inside ?? 1)); return left * N * (b?.thing || !b ? 0.6 : 0.45) < FEW ? "out" : (b && !b.thing ? b.clear ?? 1 : p?.clear ?? b?.clear ?? 1) < 0.5 ? "hidden" : "seen"; };
function hold(): void {
  const all = JSON.parse(fs.readFileSync(file, "utf8")) as File, sum = new Map<string, [number, number, number, number]>(); let wrong = 0;
  for (const id of ids()) { const q = all[id]; if (!q) continue; const t = read(id), looks = measure(t, 4).looks, s = sum.get(q.style) ?? sum.set(q.style, [0, 0, 0, 0]).get(q.style)!;
    for (const m of q.moments) { const l = looks.find((x) => Math.abs(x.t - m.t) < 0.02); if (!l) continue; for (const o of m.all) { const a = truthOf(o), b = judged(l, o.id); s[1]++; if (a === b) s[0]++; else { wrong++; if (process.env.V) console.log(`  ${id} ${q.style} ${m.t.toFixed(2)} ${o.id}: ${b}, is ${a} (${o.seen}/${o.own}${o.by ? ` behind ${o.by}` : ""})${(() => { const b1 = l.bodies.find((x) => x.who === o.id), p1 = l.pics?.find((x) => x.id === o.id); return ` judge box ${(b1?.box ?? p1?.box)?.map((v) => v.toFixed(2))} clear ${(b1?.clear ?? p1?.clear)?.toFixed(2)} ${b1?.behind ?? ""}`; })()}`); } if (a === "hidden") { s[3]++; if (b !== "seen") s[2]++; } } } }
  let r = 0, n = 0, h = 0, k = 0; for (const [style, s] of sum) { console.log(`${style.padEnd(15)} ${((100 * s[0]) / s[1]).toFixed(1)} % of ${s[1]}; of ${s[3]} hidden ones it knows ${s[2]}`); r += s[0]; n += s[1]; h += s[2]; k += s[3]; }
  console.log(`agreement ${((100 * r) / n).toFixed(1)} % of ${n} subject-moments; of ${k} hidden ones it knows ${h}`);
}
void (async () => {
  safeEnv("truth"); if (mode === "hold") { hold(); process.exit(0); } const into: File = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {}, l = ids(), flat = l.filter((x) => !isThreeD(read(x).template as never));
  for (const id of l.filter((x) => !flat.includes(x))) { const t = read(id); into[id] = { style: t.template, moments: await solid(id, t) }; save(into); console.log(id, t.template, into[id].moments.length, "moments"); }
  if (flat.length) await drawn(flat, into); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
