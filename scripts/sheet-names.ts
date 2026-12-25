/**
 * The name sheet: every thing, animal, vehicle, building and piece the engine can draw by its name, each alone on plain ground,
 * filling about a quarter of a phone picture. No AI: what is drawn is what the code makes of the bare name, through the app's own steps.
 *   npx tsx scripts/sheet-names.ts films <names.json> <style> <out folder> [name ...]     one small film a name (no browser)
 *   npx tsx scripts/sheet-names.ts stills <out folder> [name ...]                          one browser for all of them, <name>.jpg
 *   npx tsx scripts/sheet-names.ts sheet <out folder,out folder> <prefix> [seed]            shuffled, numbered, 30 a sheet, and <prefix>.key.json
 * names.json: { family: [name, ...] }. scripts/fixtures/names/known.json is what the engine knows, unasked.json what nobody ever asked it for.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { engineAt, safeEnv, type Any } from "./fixtures/story/run";

const [mode, ...rest] = process.argv.slice(2), root = process.env.ROOT || process.cwd();
const idOf = (n: string) => n.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
type Film = { name: string; family: string; as: string; tl: Any; box?: number[]; note?: string; /** its height in the story, a grown-up is 1 */ tall?: number; /** false: nothing stood there when only its name was said */ alone?: boolean };

/** the one question that is answered (the app keeps the fetch it first saw, so there is one for all names) */
let record: Any = null;
const no = () => new Response(JSON.stringify({ choices: [{ message: { content: "{}" }, finish_reason: "stop" }] }), { status: 200, headers: { "content-type": "application/json" } });
globalThis.fetch = (async (_u: unknown, init?: RequestInit) => {
  const b = JSON.parse(String(init?.body ?? "{}")) as { stream?: boolean; messages?: unknown[] }; if (!JSON.stringify(b.messages?.[0] ?? "").includes("You write the STORY RECORD")) return no();
  const content = JSON.stringify(record); return b.stream ? new Response(`data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\ndata: [DONE]\n\n`, { status: 200, headers: { "content-type": "text/event-stream" } }) : new Response(JSON.stringify({ choices: [{ message: { content }, finish_reason: "stop" }] }), { status: 200, headers: { "content-type": "application/json" } });
}) as typeof fetch;

/** the reel the app makes of "This is a <name>.": the record is given (a model would write it so), every other question goes unanswered */
export async function filmOf(e: ReturnType<typeof engineAt>, style: string, name: string, family: string): Promise<Any> {
  const { beastRecipe } = await e<Any>("remotion/recipe/species.ts"), { directStage, work } = await e<Any>("lib/llm.ts"), id = idOf(name), beast = !!beastRecipe(name) || /* (what drives stands in the cast, as a model writes it) */ family === "vehicles";
  const rec = { places: [{ id: "ground", what: "empty field", in: false, time: "day", has: beast ? [] : [id] }], cast: beast ? [{ id, what: name }] : [], start: beast ? { [id]: "stand at ground" } : {}, things: beast ? {} : { [id]: "on ground" }, beats: [{ s: 1, place: "ground", verbs: ["is"], deeds: [], now: beast ? { [id]: "stand at ground" } : {} }] };
  record = rec;
  const blank = JSON.parse(fs.readFileSync(path.join(root, "scripts/fixtures/names/blank.json"), "utf8")) as Any, text = `This is a ${name}.`;
  const d = { ...blank, template: style, scenes: [{ ...blank.scenes[0], id: "s0", voiceover: text }] }, r = await work({ budgetMs: 120_000 }, () => directStage(d, { page: `names-${id}-${style}`, source: text }));
  if (process.env.RAW) fs.writeFileSync(process.env.RAW, JSON.stringify(r.timeline)); return r.timeline;
}
/** the thing alone on plain ground, close: nothing else of the place, no words */
function alone(t: Any, id: string): { t: Any; as: string; tall?: number } {
  const st = t.staging, shot = st.shots[0], own = (x: string) => idOf(x).replace(/-/g, "") === id.replace(/-/g, ""), set0 = st.sets[shot.set ?? 0], pieces = (set0.pieces ?? []).filter((p: Any) => own(p.id));
  const th = (t.things ?? []).find((x: Any) => own(x.id)), machine = JSON.stringify(shot.world ?? {}).length > 2 && !!(shot.world?.assemblies ?? shot.world?.machines ?? shot.world?.assembly), as = th?.recipe ? "animal" : th?.creature ? "kit creature" : pieces.length ? "piece" : machine ? "machine" : th ? (th.prop ? `prop ${th.prop.words}` : "thing") : "NOTHING";
  const actor = Object.keys(shot.actors ?? {}).find(own), frame = [actor ?? th?.id ?? pieces[0]?.id ?? id];
  /* (a thing on the ground stands there as what drives does: a key would be drawn at a key's size, too small for a sheet) */ const lay = !actor && th && !pieces.length;
  const s = { ...shot, set: 0, cam: [{ t: 0, size: "medium", ...(actor || !pieces.length ? { on: frame[0] } : {}), lens: { setup: "lies-there", why: "thing", by: "person", frame, yaw: /3d|clay/.test(t.template) ? -24 : -14, pitch: 6, fov: 32, share: 0.5 } }], say: null, actors: actor || lay ? { [actor ?? th.id]: [{ t: 0, at: "@540,1610", face: 1, pose: actor ? shot.actors[actor][0].pose : "stand" }] } : {}, lays: [], cues: undefined, told: undefined, own: undefined, join: undefined, steps: undefined, actions: undefined, fx: undefined, vfx: undefined, notes: undefined };
  for (const k of Object.keys(s)) if (s[k] === undefined) delete s[k];
  const set = { place: "outdoor", light: "day", wall: "#cfe3ee", floor: "#a9c98a", backdrop: "none", pieces: pieces.map((p: Any) => ({ ...p, x: 50 })) };
  /* (a key on the ground is looked at from so near that it is as big in the picture as a stool: drawn that big, seen from where the camera can stand) */ const things = lay ? [{ ...th, height: 0.8 }] : t.things;
  return { as, tall: th?.height, t: { ...t, things, staging: { ...st, sets: [set], shots: [s] }, scenes: t.scenes.slice(0, 1).map((x: Any) => ({ ...x, voiceover: "", headline: "", subtext: "", words: null, audioUrl: null, durationSec: 3 })) } };
}

async function films(file: string, style: string, out: string, only: string[]) {
  const e = engineAt(root), all = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, string[]>; fs.mkdirSync(out, { recursive: true });
  const { measure } = await e<Any>("lib/story/check/measure.ts"), { SceneTimelineSchema, ThingSchema } = await e<Any>("remotion/schema.ts"), { withStandIns } = await e<Any>("lib/studio/things.ts"), part = (process.env.PART ?? "0/1").split("/").map(Number);
  const list = Object.entries(all).flatMap(([family, l]) => l.map((name) => ({ family, name }))).filter((x, i) => (only.length ? only.includes(x.name) : i % part[1] === part[0]));
  for (const x of list) {
    const f = path.join(out, `${idOf(x.name)}.json`), film: Film = { ...x, as: "FAILED", tl: null };
    try {
      const raw = await filmOf(e, style, x.name, x.family); let a = alone(raw, idOf(x.name));
      // (a rod, a telephone is only ever drawn in a hand, a tent at its camp: shown as what the hand would get, and counted as "alone: no")
      if (a.as === "NOTHING") { const th = withStandIns([ThingSchema.parse({ id: idOf(x.name), what: x.name, height: 1, motion: "still", parts: [] })], new Set())[0]; a = alone({ ...raw, things: [...(raw.things ?? []), th] }, idOf(x.name)); film.alone = false; } film.as = a.as; film.tall = a.tall; film.tl = SceneTimelineSchema.parse(a.t); const same = (q: string) => idOf(q).replace(/-/g, "") === idOf(x.name).replace(/-/g, "");
      // (nearer or farther until it fills six tenths of the width or half the height)
      for (let k = 0; k < 5; k++) { /* (a film is measured once and remembered: a changed one is a new film) */ film.tl = structuredClone(film.tl); const l = measure(film.tl, 2).looks[1], b = l?.bodies[0]?.box ?? l?.pics?.find((q: Any) => same(q.id))?.box; if (!b) break; film.box = b.map((v: number) => +v.toFixed(3)); const k0 = film.as === "piece" ? 0.8 : 1, big = Math.max((b[2] - b[0]) / (0.66 * k0), (b[3] - b[1]) / (0.5 * k0)), lens = film.tl.staging.shots[0].cam[0].lens; if (big > 0.9 && big < 1.1) break; lens.share = Math.max(0.05, Math.min(1, lens.share / big)); }
    }
    catch (err) { film.note = String(err).slice(0, 200); }
    fs.writeFileSync(f, JSON.stringify(film)); console.log(x.family.padEnd(10), x.name.padEnd(22), film.as, film.box ? `${Math.round((film.box[2] - film.box[0]) * 100)}x${Math.round((film.box[3] - film.box[1]) * 100)}` : "no box", film.alone === false ? "NOT ALONE" : "", film.note ?? "");
  }
}

async function stills(out: string, only: string[]) {
  const os = await import("node:os"), { bundle } = await import("@remotion/bundler"), { openBrowser, renderStill, selectComposition } = await import("@remotion/renderer");
  const dir = process.env.BENCH_BUNDLE ?? fs.mkdtempSync(path.join(os.tmpdir(), "names-bundle-")), serveUrl = path.join(dir, "site"), chromiumOptions = { gl: "angle" as const };
  if (!fs.existsSync(path.join(serveUrl, "index.html"))) { const pub = path.join(dir, "pub"); fs.mkdirSync(pub, { recursive: true }); for (const x of ["fonts", "models"]) if (fs.existsSync(path.join(root, "public", x))) fs.cpSync(path.join(root, "public", x), path.join(pub, x), { recursive: true }); await bundle({ entryPoint: path.join(root, "src/remotion/index.ts"), outDir: serveUrl, publicDir: pub, enableCaching: false, onProgress: () => undefined }); }
  const b = await openBrowser("chrome", { chromiumOptions }); let n = 0;
  for (const f of fs.readdirSync(out).filter((q) => q.endsWith(".json")).sort()) {
    const x = JSON.parse(fs.readFileSync(path.join(out, f), "utf8")) as Film; if (!x.tl || (only.length && !only.includes(x.name))) continue;
    const inputProps = { timeline: x.tl, watermark: false, appName: "Reelbari", maxDurationSec: null };
    try {
      const composition = await selectComposition({ serveUrl, id: x.tl.template, inputProps, chromiumOptions, puppeteerInstance: b, timeoutInMilliseconds: 90000 });
      const { buffer } = await renderStill({ composition, serveUrl, frame: Math.round(composition.fps * 1.5), scale: 0.6, inputProps, chromiumOptions, puppeteerInstance: b, imageFormat: "jpeg", jpegQuality: 88, timeoutInMilliseconds: 90000 }); fs.writeFileSync(path.join(out, f.replace(".json", ".full.jpg")), buffer!); n++;
    } catch (err) { console.log(x.name, String(err).slice(0, 160)); }
  }
  await b.close({ silent: true }).catch(() => undefined); if (!process.env.BENCH_BUNDLE) fs.rmSync(dir, { recursive: true, force: true }); console.log(n, "stills");
}

/** the thing cut out so that it fills about a quarter of the picture, on numbered sheets in an order drawn by lot */
async function sheets(outs: string[], prefix: string, seed: number) {
  let a = seed || 7; const lot = () => (a = (a * 48271) % 2147483647) / 2147483647, W = 260, H = 380, COLS = 10, ROWS = 3, key: Record<string, Any> = {};
  const all = outs.flatMap((o) => fs.readdirSync(o).filter((q) => q.endsWith(".json")).sort().map((q) => ({ o, q }))).map((x) => [lot(), x] as const).sort((p, q) => p[0] - q[0]).map((x) => x[1]);
  for (let s = 0; s * COLS * ROWS < all.length; s++) {
    const cells: import("sharp").OverlayOptions[] = [];
    for (const [i, { o, q }] of all.slice(s * COLS * ROWS, (s + 1) * COLS * ROWS).entries()) {
      const x = JSON.parse(fs.readFileSync(path.join(o, q), "utf8")) as Film, n = s * COLS * ROWS + i + 1, jpg = path.join(o, q.replace(".json", ".full.jpg")), left = (i % COLS) * (W + 6), top = Math.floor(i / COLS) * (H + 28); key[n] = { name: x.name, family: x.family, as: x.as, alone: x.alone !== false, from: path.basename(path.dirname(jpg)), style: x.tl?.template };
      cells.push({ input: Buffer.from(`<svg width="80" height="24"><text x="4" y="19" font-size="20" font-family="Arial" font-weight="bold">${n}</text></svg>`), left, top }); if (!fs.existsSync(jpg)) continue;
      const m = await sharp(jpg).metadata(), pw = m.width!, ph = m.height!, b = x.box ?? [0.2, 0.3, 0.8, 0.7], cx = ((b[0] + b[2]) / 2) * pw, cy = ((b[1] + b[3]) / 2) * ph, w = Math.min(pw, Math.max(48, ((b[2] - b[0]) * pw) / 0.66, (((b[3] - b[1]) * ph) / 0.6) * (W / H))), h = Math.min(ph, (w * H) / W), at = { width: Math.round(w), height: Math.round(h), left: Math.round(Math.max(0, Math.min(pw - w, cx - w / 2))), top: Math.round(Math.max(0, Math.min(ph - h, cy - h / 2))) };
      cells.push({ input: await sharp(jpg).extract(at).resize(W, H, { fit: "fill" }).toBuffer(), left, top: top + 24 });
    }
    await sharp({ create: { width: COLS * (W + 6), height: ROWS * (H + 28), channels: 3, background: "#fff" } }).composite(cells).jpeg({ quality: 88 }).toFile(`${prefix}${String(s + 1).padStart(2, "0")}.jpg`);
  }
  fs.writeFileSync(`${prefix}.key.json`, JSON.stringify(key)); console.log(all.length, "names on", Math.ceil(all.length / 30), "sheets");
}

if (mode === "sheet") void sheets(rest[0].split(","), rest[1], Number(rest[2])); else if (mode === "films") { safeEnv("names"); console.warn = console.info = () => undefined; void films(rest[0], rest[1], rest[2], rest.slice(3)).then(() => process.exit(0)); }
else if (mode === "stills") { safeEnv("names"); void stills(rest[0], rest.slice(1)).then(() => process.exit(0), (e) => { console.error(e); process.exit(1); }); }
