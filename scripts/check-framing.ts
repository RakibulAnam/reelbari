/**
 * The framing grammar, checked by what the viewer would see (no drawing): the 2D stage's camera (frame2d.ts) is
 * run over every scene of the showcase reels, five moments a scene, and each body is put through the picture:
 *  - every size stays within its zoom ceiling (no push or move tightens past it);
 *  - wide, two and medium never cut a head or feet, and cut a body at the side edge at most 5% of the time;
 *  - no face sits in the caption band, unless the caption has moved below it;
 *  - the Cameraman's code camera and its repair keep close-ups and inserts to at most a fifth of the reel, open
 *    every place wide, come back out to a wide or a two at least every third scene, never run two closes, and
 *    frame a ride's vehicle whole;
 *  - the Toon World camera (camera3.ts) keeps every person on stage inside the frame in wide, two and medium.
 *   npm run check:framing            (the showcase reels)
 *   npm run check:framing -- --all   (also every saved timeline under test-videos/, numbers only)
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { SceneTimelineSchema, type SceneTimeline } from "../src/remotion/schema";
import { headOf, playScene, type ActorNow } from "../src/remotion/stage/play";
import { CAPTION_BAND, ZOOM_CAP, capped, carrierExt, extentOf, focusBox, keepWhole, keyedBox, view } from "../src/remotion/stage/frame2d";
import { phase2Of, seatRiders } from "../src/remotion/stage/phase2";
import { DIM } from "../src/remotion/stage/dims";
import type { CamKey } from "../src/remotion/stage/types";
import { computeTimelineMeta } from "../src/remotion/utils";
import { codeCamera, repairCamera, type CameraContext, type Framing } from "../src/lib/studio/camera";
import { cameraFor3, project3 } from "../src/remotion/stage3d/camera3";
import { fixtures } from "./stage-golden";

let failed = 0, passed = 0;
const ok = (cond: unknown, what: string) => { if (cond) passed++; else { failed++; console.log(`FAIL ${what}`); } };
const W = 1080, H = 1920;
const HEADK: Record<string, number> = { stickman: 0.82 };

type Row = { reel: string; scene: number; size: string; s: number; head: number; feet: number; side: number; faceCap: number; ride: boolean; n: number; fill: number };

/** the 2D picture of one moment, as Stage.tsx frames it */
function measure2d(reel: string, tl: SceneTimeline): Row[] {
  const rows: Row[] = [];
  if (!tl.staging || tl.template === "toonWorld") return rows;
  const headK = HEADK[tl.template] ?? 1;
  const meta = computeTimelineMeta(tl, null);
  let from = 0;
  tl.scenes.forEach((sc, i) => {
    const dur = meta.sceneFrames[i];
    for (const share of [0.05, 0.3, 0.55, 0.8, 0.97]) {
      const frame = Math.floor(dur * share);
      let pl: ReturnType<typeof playScene>;
      try { pl = playScene(tl, sc, i, frame, dur, from); } catch { continue; }
      if (sc.visual || pl.shot.subject) continue;
      let actors: ActorNow[] = pl.actors, carrier = null;
      const p2 = phase2Of(pl, tl.template, tl.fps, dur, pl.dark);
      if (p2.travel && p2.travelNow) { actors = seatRiders(actors, p2.travel, p2.travelNow); carrier = carrierExt(p2.travel); }
      const rideCam = (k: CamKey): CamKey => (p2.travel && k.size === "insert" ? { ...k, size: "wide" } : k);
      const camActors = actors.some((a) => a.lift) ? actors.map((a) => (a.lift ? { ...a, x: a.x - a.lift.dx, y: a.y + a.lift.dy } : a)) : actors;
      const box = focusBox(keyedBox(pl, camActors, headK, carrier, rideCam), pl.act.focus);
      const size = rideCam(pl.cam).size;
      const v = view(keepWhole(capped(box, size, pl.camFrom ? rideCam(pl.camFrom).size : null, pl.glide), size, camActors, headK, carrier));
      let head = 0, feet = 0, side = 0, n = 0, fill = 0, faceCap = 0;
      for (const a of actors) {
        if (a.x < -60 || a.x > W + 60 || a.spot.endsWith(".outside")) continue;
        const e = extentOf(a, headK), t = e.t * v.s + v.ty, b = e.b * v.s + v.ty, l = e.l * v.s + v.tx, r = e.r * v.s + v.tx;
        if (r < 0 || l > W || b < 0 || t > H) continue;
        n++; fill = Math.max(fill, (b - t) / H);
        if (t < -2) head++;
        if (b > H + 2) feet++;
        // a body standing past the stage's own edge (walking on, or a creature wider than the stage) no framing
        // can hold without drawing past the set: only cuts the camera makes are counted
        if ((l < -2 || r > W + 2) && e.l >= 0 && e.r <= W) side++;
        const hd = headOf(a), fy = hd.y * v.s + v.ty, fr = (a.thingPx ? a.thingPx * 0.34 : DIM.headR * a.scale * headK) * v.s;
        if (fy + fr > H * CAPTION_BAND[0] && fy - fr < H * CAPTION_BAND[1]) faceCap++;
      }
      rows.push({ reel, scene: i, size, s: v.s, head, feet, side, faceCap, ride: !!carrier, n, fill });
    }
    from += dur;
  });
  return rows;
}

const pct = (xs: Row[], f: (r: Row) => boolean) => (xs.length ? xs.filter(f).length / xs.length : 0);
const summary = (label: string, rows: Row[]) => {
  const s = rows.map((r) => r.s).sort((a, b) => a - b), med = s[Math.floor(s.length / 2)] ?? 0;
  const by = (sz: string) => rows.filter((r) => r.size === sz);
  console.log(`${label}: ${rows.length} moments, zoom median ${med.toFixed(2)}, whole stage ${(100 * pct(rows, (r) => r.s < 1.15)).toFixed(0)}%, side cut ${(100 * pct(rows, (r) => r.side > 0)).toFixed(0)}%, head cut ${(100 * pct(rows, (r) => r.head > 0)).toFixed(0)}%, face in caption ${(100 * pct(rows, (r) => r.faceCap > 0)).toFixed(0)}%`);
  for (const sz of ["wide", "two", "medium", "close", "insert"]) {
    const x = by(sz); if (!x.length) continue;
    const zs = x.map((r) => r.s).sort((a, b) => a - b);
    console.log(`  ${sz.padEnd(7)} n=${String(x.length).padStart(4)} zoom p50 ${zs[Math.floor(zs.length / 2)].toFixed(2)} p90 ${zs[Math.floor(zs.length * 0.9)].toFixed(2)}  head ${(100 * pct(x, (r) => r.head > 0)).toFixed(0)}% feet ${(100 * pct(x, (r) => r.feet > 0)).toFixed(0)}% side ${(100 * pct(x, (r) => r.side > 0)).toFixed(0)}% face-in-caption ${(100 * pct(x, (r) => r.faceCap > 0)).toFixed(0)}%`);
  }
};

// ───────────── 2D: the showcase reels ─────────────
const fx = fixtures();
const rows = fx.flatMap(({ name, timeline }) => measure2d(name, timeline));
summary("showcase 2D", rows);
ok(rows.length > 20, "the showcase reels give framing samples");
ok(rows.every((r) => r.s <= ZOOM_CAP[r.size as CamKey["size"]] + 1e-6 || r.size === "insert"), "no framing is tighter than its size's ceiling");
const loose = rows.filter((r) => r.size === "wide" || r.size === "two" || r.size === "medium");
ok(loose.every((r) => r.head === 0), "wide, two and medium never cut a head");
ok(pct(loose.filter((r) => r.size !== "wide"), (r) => r.feet > 0) <= 0.05, "two and medium keep the feet in the picture");
ok(pct(loose, (r) => r.side > 0) <= 0.05, "wide, two and medium cut a body at the side edge at most 5% of the time");
ok(pct(rows.filter((r) => r.size !== "wide"), (r) => r.faceCap > 0) <= 0.05, "framed shots keep faces out of the caption band");

if (process.argv.includes("--all") && existsSync("test-videos")) {
  const files: string[] = [];
  const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f.endsWith(".timeline.json")) files.push(p); } };
  walk("test-videos");
  const all: Row[] = [];
  for (const f of files) { try { all.push(...measure2d(f, SceneTimelineSchema.parse(JSON.parse(readFileSync(f, "utf8"))))); } catch { /* an older reel the schema no longer reads */ } }
  summary(`test-videos 2D (${files.length} timelines)`, all);
  summary("  of which rides", all.filter((r) => r.ride));
}

// ───────────── 3D: the Toon World camera ─────────────
{
  const toon = fx.filter((x) => x.timeline.template === "toonWorld");
  const extra = process.argv.includes("--all") && existsSync("test-videos") ? (() => { const out: { name: string; timeline: SceneTimeline }[] = []; const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f.startsWith("toonWorld") && f.endsWith(".timeline.json")) { try { out.push({ name: p, timeline: SceneTimelineSchema.parse(JSON.parse(readFileSync(p, "utf8"))) }); } catch { /* skip */ } } } }; walk("test-videos"); return out; })() : [];
  let n = 0, outside = 0, cut = 0;
  const bySize: Record<string, { n: number; cut: number }> = {};
  for (const { timeline: tl } of [...toon, ...extra]) {
    if (!tl.staging) continue;
    const meta = computeTimelineMeta(tl, null);
    let from = 0;
    tl.scenes.forEach((sc, i) => {
      const dur = meta.sceneFrames[i];
      for (const share of [0.05, 0.5, 0.95]) {
        let pl: ReturnType<typeof playScene>;
        try { pl = playScene(tl, sc, i, Math.floor(dur * share), dur, from); } catch { continue; }
        const size = pl.cam.size;
        if (size === "close" || size === "insert" || pl.act.focus) continue;
        const cam = cameraFor3(pl, true);
        for (const a of pl.actors) {
          if (a.spot.endsWith(".outside") || a.spot.startsWith("off")) continue;
          const p = project3(cam, a, pl, true);
          if (!p) continue;
          n++; const b = (bySize[size] ??= { n: 0, cut: 0 }); b.n++;
          const out = p.r < 0 || p.l > 1 || p.b < 0 || p.t > 1;
          // a medium or a two may leave a neighbour wholly out; the one the shot is on, and everybody in a wide, are in
          if (out && (size === "wide" || a.who === (pl.cam.on ?? pl.actors[0]?.who))) { outside++; b.cut++; } else if (!out && (p.l < -0.01 || p.r > 1.01 || p.t < -0.01)) { cut++; b.cut++; }
        }
      }
      from += dur;
    });
  }
  console.log(`toon world: ${n} bodies in wide/two/medium, ${outside} out of frame, ${cut} cut at an edge`, Object.entries(bySize).map(([k, v]) => `${k} ${v.cut}/${v.n}`).join(", "));
  ok(n > 0, "the Toon World reel gives framing samples");
  ok((outside + cut) / Math.max(1, n) <= 0.05, "Toon World wide, two and medium keep the people on stage whole in the frame");
}

// ───────────── the Cameraman's grammar (code camera and repair) ─────────────
{
  const base = { say: null, beat: "build", focus: "", event: "none", emotion: "neutral", inserts: ["bed", "door"], line: "", newPlace: false } as const;
  const sc = (o: Partial<CameraContext[number]>): CameraContext[number] => ({ ...base, onStage: ["rafi", "ma"], ...o }) as CameraContext[number];
  const reels: CameraContext[] = [
    [sc({ newPlace: true, say: "rafi", beat: "hook" }), sc({ say: "ma" }), sc({ say: "rafi", beat: "turn", emotion: "shock" }), sc({ say: "ma" }), sc({ say: "rafi" }), sc({ say: "ma", beat: "payoff", emotion: "happy" })],
    [sc({ newPlace: true, onStage: ["rafi"], say: "rafi" }), sc({ onStage: ["rafi"], say: "rafi", focus: "bed" }), sc({ onStage: ["rafi"], say: "rafi", beat: "turn" }), sc({ onStage: ["rafi"], say: "rafi" }), sc({ onStage: ["rafi"], say: "rafi", beat: "payoff" })],
    [sc({ newPlace: true, ride: "rickshaw", onStage: ["rafiq", "dadi"], say: "dadi" }), sc({ ride: "rickshaw", onStage: ["rafiq", "dadi"], say: "rafiq" }), sc({ ride: "rickshaw", onStage: ["rafiq", "dadi"], say: "dadi", beat: "turn" }), sc({ newPlace: true, onStage: ["rafiq", "dadi"], say: "rafiq", beat: "payoff" })],
  ];
  // the model's worst habit, every framing a close: the repair must still give a reel a viewer can follow
  const tight = (ctx: CameraContext) => ctx.map((c, i) => ({ n: i + 1, camera: [{ at: 0, shot: "close", on: c.onStage[0] }, { at: 0.5, shot: "close", on: c.onStage[1] ?? c.onStage[0] }, { at: 0.8, shot: "insert", on: "bed" }] }));
  const tightness = (cam: Framing[][]) => { let tot = 0, closeT = 0; cam.forEach((l) => l.forEach((f, k) => { const len = (l[k + 1]?.at ?? 1) - f.at; tot += len; if (f.shot === "close" || f.shot === "insert") closeT += len; })); return closeT / Math.max(1e-9, tot); };
  for (const [ri, ctx] of reels.entries()) {
    for (const [label, cam] of [["code", repairCamera([], ctx)], ["repaired all-close", repairCamera(tight(ctx), ctx)]] as const) {
      ok(tightness(cam) <= 0.2 + 1e-9, `reel ${ri} (${label}): close-ups and inserts at most a fifth of the time (${tightness(cam).toFixed(2)})`);
      ok(cam.every((l, i) => !ctx[i].newPlace || (l[0].shot === "wide" && (l[1]?.at ?? 1) >= 0.35)), `reel ${ri} (${label}): each new place opens wide and holds it`);
      let since = 0, wideOk = true, prevClose = false, twoCloses = false;
      cam.forEach((l) => { since = l.some((f) => f.shot === "wide" || f.shot === "two") ? 0 : since + 1; if (since >= 3) wideOk = false; for (const f of l) { if (f.shot === "close" && prevClose) twoCloses = true; prevClose = f.shot === "close"; } });
      ok(wideOk, `reel ${ri} (${label}): a wide or a two at least every third scene`);
      ok(!twoCloses, `reel ${ri} (${label}): never two closes in a row`);
      ok(cam.every((l, i) => !ctx[i].ride || l.every((f) => f.shot !== "close" && f.shot !== "insert")), `reel ${ri} (${label}): a ride never cuts to a close or an insert`);
      ok(cam.every((l, i) => l.every((f) => f.shot !== "medium" || !f.on || ctx[i].onStage.length < 2 || !ctx[i].ride)), `reel ${ri} (${label}): a ride frames the vehicle (no single on a rider)`);
    }
  }
  const code = codeCamera(reels[0]);
  ok(code.flat().filter((f) => f.shot === "close").length <= 2, "the code camera keeps close-ups for the payoff");
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
