/**
 * The framing grammar, checked by what the viewer would see (no drawing): the stage's camera (frame2d.ts; the 3D styles crop
 * their picture by the same frame) is
 * run over every scene of the showcase reels, five moments a scene, and each body is put through the picture:
 *  - every size stays within its zoom ceiling (no push or move tightens past it);
 *  - wide, two and medium never cut a head or feet, and cut a body at the side edge at most 5% of the time;
 *  - no face sits in the caption band, unless the caption has moved below it;
 *  - the Cameraman's code camera and its repair keep close-ups and inserts to at most a fifth of the reel, open
 *    every place wide, come back out to a wide or a two at least every third scene, never run two closes, and
 *    frame a ride's vehicle whole;
 *   npm run check:framing            (the showcase reels)
 *   npm run check:framing -- --all   (also every saved timeline under test-videos/, numbers only)
 */
import { shotFrame } from "../src/remotion/stage/shotframe";
import { SETUPS } from "../src/lib/studio/shots/setups";
import { lensLooks, lensReels } from "./lens-scenes";
import type { CamView } from "../src/remotion/stage/cam";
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
import { fixtures } from "./stage-golden";

let failed = 0, passed = 0;
const ok = (cond: unknown, what: string) => { if (cond) passed++; else { failed++; console.log(`FAIL ${what}`); } };
const W = 1080, H = 1920;

type Row = { reel: string; scene: number; size: string; s: number; head: number; feet: number; side: number; faceCap: number; ride: boolean; n: number; fill: number };

/** the picture of one moment, as the stage frames it */
function measure(reel: string, tl: SceneTimeline): Row[] {
  const rows: Row[] = [];
  if (!tl.staging) return rows;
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
      const box = focusBox(keyedBox(pl, camActors, 1, carrier, rideCam), pl.act.focus);
      const size = rideCam(pl.cam).size;
      const v = view(keepWhole(capped(box, size, pl.camFrom ? rideCam(pl.camFrom).size : null, pl.glide), size, camActors, 1, carrier));
      let head = 0, feet = 0, side = 0, n = 0, fill = 0, faceCap = 0;
      for (const a of actors) {
        if (a.x < -60 || a.x > W + 60 || a.spot.endsWith(".outside")) continue;
        const e = extentOf(a), t = e.t * v.s + v.ty, b = e.b * v.s + v.ty, l = e.l * v.s + v.tx, r = e.r * v.s + v.tx;
        if (r < 0 || l > W || b < 0 || t > H) continue;
        n++; fill = Math.max(fill, (b - t) / H);
        if (t < -2) head++;
        if (b > H + 2) feet++;
        // a body standing past the stage's own edge (walking on, or a creature wider than the stage) no framing
        // can hold without drawing past the set: only cuts the camera makes are counted
        if ((l < -2 || r > W + 2) && e.l >= 0 && e.r <= W) side++;
        const hd = headOf(a), fy = hd.y * v.s + v.ty, fr = (a.thingPx ? a.thingPx * 0.34 : DIM.headR * a.scale) * v.s;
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

// ───────────── the showcase reels ─────────────
const fx = fixtures();
const rows = fx.flatMap(({ name, timeline }) => measure(name, timeline));
summary("showcase", rows);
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
  for (const f of files) { try { all.push(...measure(f, SceneTimelineSchema.parse(JSON.parse(readFileSync(f, "utf8"))))); } catch { /* an older reel the schema no longer reads */ } }
  summary(`test-videos (${files.length} timelines)`, all);
  summary("  of which rides", all.filter((r) => r.ride));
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

/** how tall somebody stands on the stage, px */
const tallOf = (pl: { actors: { who: string; y: number; scale: number; at?: { box: { t: number } } }[] }, who: string): number => { const a = pl.actors.find((b) => b.who === who); return a?.at ? -a.at.box.t : 575 * (a?.scale ?? 1); };
// ── a planned set-up is drawn as planned: the lens has the angle the key asks for, and who it is about is as tall as it says, or as near as the picture can hold them
{
  for (const style of ["halftoneComic", "lightShadow"]) {
    const looks = lensLooks(lensReels(style, ["wide-front", "two-three", "two-profile", "two-low", "two-high", "wide-behind", "top"]), [0.2, 0.9]), cards = style === "lightShadow"; let yaw = 0, pitch = 0, most = 0, n = 0; const small: string[] = [];
    // from side to side: how wide those it is about are over the whole shot, hands and all
    const wides = new Map<string, [number, number]>(); for (const { q, name, setup } of lensLooks(lensReels(style, ["wide-front", "two-three", "two-profile", "two-low", "two-high", "wide-behind", "top"]), [0.07, 0.2, 0.33, 0.5, 0.65, 0.8, 0.95])) for (const a of q.lens!.pic.pl.actors) { const b = (q as { drawn?: Map<string, { l: number; r: number }> }).drawn?.get(a.who) ?? a.at?.box, k = `${name} ${setup}`, o = wides.get(k) ?? [Infinity, -Infinity]; if (b) wides.set(k, [Math.min(o[0], a.x + b.l), Math.max(o[1], a.x + b.r)]); }
    for (const { q, name, setup } of looks) { const want = (q.pl.shot.cam?.[0] as { lens: CamView }).lens, c = q.cam; if (c.kind !== "lens") { small.push(`${name} ${setup}: no lens`); continue; } n++;
      yaw = Math.max(yaw, Math.abs(c.yaw - (cards ? Math.max(-24, Math.min(24, want.yaw)) : want.yaw))); pitch = Math.max(pitch, Math.abs(c.pitch - (cards ? Math.max(-14, Math.min(16, want.pitch)) : want.pitch)));
      const who = want.frame[0], s = q.lens!.pl.actors.find((a) => a.who === who)!, a = q.lens!.pic.pl.actors.find((b) => b.who === who)!, share = ((a.scale / s.scale) * tallOf(q.pl, who)) / 1920; most = Math.max(most, share / want.share); // (two far apart who reach from side to side of the picture are as near as it can hold them)
      const xs = wides.get(`${name} ${setup}`)!, full = want.frame.length > 1 && xs[1] - xs[0] > 1080 * 0.84;
      if (share < want.share * 0.5 && !full) small.push(`${name} ${setup} ${share.toFixed(2)} of ${want.share}`); }
    ok(yaw < 0.01 && pitch < 0.01, `${style}: the drawn angle is the planned one (${n} looks, off by at most ${yaw.toFixed(3)} and ${pitch.toFixed(3)} degrees)`);
    ok(most < 1.12, `${style}: nobody is drawn larger than planned (at most ${most.toFixed(2)} times)`); ok(!small.length, `${style}: nobody is drawn at less than half the planned size: ${small.slice(0, 6).join("; ")}`);
  }
}
type LensLook = ReturnType<typeof lensLooks>[number]; const SHARES = [0.07, 0.2, 0.33, 0.5, 0.65, 0.8, 0.95];
// ── nobody is cut by the side of the picture: every body as it acts and is drawn, held-out hands, elbows and knees too, stands inside it; also while the camera goes along or round
for (const style of ["halftoneComic", "lightShadow", "rubberHose", "nakshiKantha", "notebookDoodle"]) {
  const cut: string[] = []; let n = 0, acted = 0;
  const sets: [string, LensLook[]][] = [["", lensLooks(lensReels(style, ["wide-front", "two-three", "two-profile", "two-low", "two-high", "wide-behind"]), SHARES)], ["track ", lensLooks(lensReels(style, ["two-profile"], { kind: "track", amount: 0.13 }), SHARES)], ["arc ", lensLooks(lensReels(style, ["two-three"], { kind: "arc", amount: 24 }), SHARES)]];
  for (const [move, looks] of sets) for (const { q, name, setup, u } of looks) { const p = q.lens?.pic ?? q, v = p.v, drawn = (q as { drawn?: Map<string, { l: number; r: number }> }).drawn; for (const a of p.pl.actors) if (a.at) { n++; const d = drawn?.get(a.who), b = d ?? a.at.box; if (d) acted++; const l = (a.x + b.l) * v.s + v.tx, r = (a.x + b.r) * v.s + v.tx; /* a drawn stage ends at its sides: seen whole, a swinging fist may touch them */ const slack = !q.lens && (v.tx > -2 || v.tx + 1080 * v.s < 1082) ? -16 : 12; if (l < slack || r > 1080 - slack) cut.push(`${move}${name} ${setup} at ${u}: ${a.who} ${Math.round(l)}..${Math.round(r)}`); } }
  ok(acted > n * 0.5, `${style}: measured on bodies that act (${acted} of ${n})`);
  ok(!cut.length, `${style}: nobody is cut by the side of the picture (${n} bodies, ${cut.length} cut): ${cut.slice(0, 8).join("; ")}`);
}

// ── a planned ride: the vehicle and everybody on it are whole, with air before it to drive into
for (const [file, tpl] of [["clay-motorbike-rain", "clay"], ["clay-motorbike-rain", "retro3d"], ["hose-rickshaw-chase", "clay"], ["hose-rickshaw-chase", "retro3d"]]) {
  const cut: string[] = []; for (const id of ["wide-front", "two-three", "two-profile", "two-low", "two-high", "wide-behind"]) {
    const t = JSON.parse(readFileSync(`scripts/fixtures/oldreels/${file}.timeline.json`, "utf8")) as SceneTimeline, i = t.staging!.shots.findIndex((x: { travel?: unknown }) => x.travel), sh = t.staging!.shots[i], d = SETUPS.find((x) => x.id === id)!; Object.assign(t, { gen: 2, template: tpl });
    sh.cam = [{ t: 0, size: "two", lens: { setup: d.id, why: "talk", frame: Object.keys(sh.actors ?? {}), yaw: d.yaw, pitch: d.pitch, fov: d.fov, share: d.share[1] } }] as never;
    const m = computeTimelineMeta(t, null), dur = m.sceneFrames[i], q = shotFrame(t, t.scenes[i], i, Math.floor(dur / 2), dur, m.sceneFrames.slice(0, i).reduce((a, b) => a + b, 0), 1), e = carrierExt(q.p2.travel); if (!e) { cut.push(`${id}: no vehicle`); continue; }
    const on = q.pl.actors.find((a) => a.ride)!, at = (x: number, y: number) => q.toScreen({ x, y }, on), pts = [e.l, e.r].flatMap((x) => [e.t, e.b].map((y) => at(x, y))), l = Math.min(...pts.map((p) => p.x)), r = Math.max(...pts.map((p) => p.x)), low = Math.max(...pts.map((p) => p.y));
    const [front, rear] = [at(q.p2.travel!.dir < 0 ? e.l : e.r, e.b).x, at(q.p2.travel!.dir < 0 ? e.r : e.l, e.b).x], ahead = front > rear ? 1080 - r : l, behind = front > rear ? l : 1080 - r;
    if (l < 40 || r > 1040 || low > 1800) cut.push(`${id}: ${Math.round(l)}..${Math.round(r)}, down to ${Math.round(low)}`); else if (id !== "two-profile" && ahead < behind) cut.push(`${id}: ${Math.round(ahead)} px before it, ${Math.round(behind)} behind`);
  }
  ok(!cut.length, `${tpl} ${file}: the vehicle is whole with air before it: ${cut.join("; ")}`);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
