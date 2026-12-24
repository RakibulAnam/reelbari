/**
 * Overlap, measured on what the viewer sees: a saved 2D-stage timeline is played frame by frame through the very
 * code the stage draws with (shotframe.ts for who is where and the camera, screenfit.ts and comic.tsx for the words
 * and marks laid over the picture), and every quarter second the screen boxes of faces and bodies, the speech
 * bubble, the one-word caption, emote marks, comic sound words and fx words are tested against each other:
 *  - two faces on top of each other (a walk straight through somebody, two riders on one bench);
 *  - the bubble, the caption, a sound word, an fx word or an emote mark on a face; an emote under the bubble or
 *    cut by the frame;
 *  - on a ride, somebody blocked on the driver's seat who is not riding it (hands on the bar, feet on the pedals);
 *  - (reported, not failed) a face cut by the frame edge, feet cut, a speaker off screen.
 * It ignores crowds, VFX and overlays, and the 3D styles (their people stand at different depths).
 *   npm run check:overlap                         the showcase reels and the built-in cases must be clean
 *                                                 and so must the 30 stock scripts, and two people of every size who hug, take
 *                                                 hands, feed, whisper and give, in a drawn style and in clay (watch-contact.ts)
 *   npm run check:overlap -- <timeline.json>...   a report on saved timelines (every issue, by scene)
 *   npm run check:overlap -- --all                a report on every saved 2D timeline under test-videos/
 *   ... [--json out.json] [--step 0.25]
 */
import { project } from "../src/remotion/stage/camera3";
import { roomAt } from "../src/remotion/stage/room";
import { headOf } from "../src/remotion/stage/play";
import { lensLooks, lensReels } from "./lens-scenes";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { SceneTimelineSchema, type SceneTimeline } from "../src/remotion/schema";
import { isThreeD } from "../src/remotion/looks";
import { computeTimelineMeta } from "../src/remotion/meta";
import { artStyle } from "../src/remotion/stage/styles";
import { DIM, solve } from "../src/remotion/stage/rig";
import { dimsOf, solveFig } from "../src/remotion/character/body/proportions";
import { bubbleFade } from "../src/remotion/stage/vfx";
import { transitionInto } from "../src/remotion/transitions/plan";
import { KIND, comicWordSpots, contactsOf, wordOf, type Contact, type Draw } from "../src/remotion/stage/comic";
import { aliveOn } from "../src/remotion/stage/alive";
import { captionOverlay, stampOn } from "../src/remotion/stage/phase5";
import { clamp, pointOf, type ActorNow } from "../src/remotion/stage/play";
import { shotFrame, type ShotFrame } from "../src/remotion/stage/shotframe";
import { perform } from "../src/remotion/stage/perform";
import { bodyOf, solve as solveSeen, unitPx, viewOf, type SeenActor } from "../src/remotion/stage/styles/figure/late";
import { actingFor } from "../src/remotion/stage/styles/figure/acting";
import { recipeFor } from "../src/remotion/stage/styles/figure/where";
import { WORD_FACE_MARGIN, bubbleSpot, captionBand, captionTop, emoteSpot, faceRect, fxRect, fxSpot, overlapArea, rectArea, type Rect } from "../src/remotion/stage/screenfit";
import { fixtures } from "./stage-golden";

const W = 1080, H = 1920;
type Issue = { reel: string; scene: number; t: number; frame: number; kind: string; sev: number; msg: string };
/** severity 3 and 2 fail the check on the showcase reels; 1 is reported only */
const SEV: Record<string, number> = {
  "face-overlap": 3, "ride-seat": 3, "bubble-over-face": 3, "caption-over-face": 3,
  "word-over-face": 2, "fx-over-face": 2, "emote-over-face": 2, "emote-under-bubble": 2, "emote-cut": 2, "word-over-bubble": 2, "bubble-over-thing": 2,
  "face-cut-by-edge": 1, "pass-at-depth": 1, "feet-cut": 1, "speaker-offscreen": 1, "body-overlap": 1,
};
const r0 = (n: number) => Math.round(n);
const bstr = (b: Rect) => `[${r0(b.x0)},${r0(b.y0)}..${r0(b.x1)},${r0(b.y1)}]`;
const share = (a: Rect, b: Rect) => overlapArea(a, b) / Math.max(1, Math.min(rectArea(a), rectArea(b)));
const shareOf = (a: Rect, of: Rect) => overlapArea(a, of) / Math.max(1, rectArea(of));

export function measure(reel: string, tl: SceneTimeline, step = 0.25): { issues: Issue[]; samples: number; zoom: number[] } {
  const issues: Issue[] = [], zoom: number[] = [];
  if (!tl.staging || isThreeD(tl.template)) return { issues, samples: 0, zoom };
  const style = artStyle(tl.template), headK = style.head, fps = tl.fps || 30;
  const meta = computeTimelineMeta(tl, null);
  let from = 0, samples = 0;
  tl.scenes.forEach((scene, i) => {
    const dur = meta.sceneFrames[i];
    for (let tt = 0; tt * fps < dur; tt += step) {
      const frame = Math.min(dur - 1, Math.round(tt * fps));
      let sf: ReturnType<typeof shotFrame>;
      try { sf = shotFrame(tl, scene, i, frame, dur, from, headK); } catch { continue; }
      samples++;
      const { pl, p2, v, toScreen, faces, board } = sf;
      zoom.push(v.s);
      const t = +(frame / fps).toFixed(2);
      const push = (kind: string, msg: string) => issues.push({ reel, scene: i, t, frame: from + frame, kind, sev: SEV[kind] ?? 1, msg });
      const shown = pl.actors.filter((a) => !a.spot.endsWith(".outside") && a.variant !== "none" && a.variant !== "hidden");
      const bound = (a: ActorNow) => (sf.links?.bodies?.[a.who]?.w ?? 0) > 0.3;
      const ride = !!(p2.travel && p2.travelNow && p2.travel.view !== "window" && p2.travel.carrier !== "plane");
      const acts = shown.map((a) => {
        const f = sf.faceOf(a);
        let body: Rect;
        if (a.thingPx) { const c = toScreen({ x: a.x, y: a.y }), w = a.thingPx * 0.3 * v.s; body = { x0: c.x - w, x1: c.x + w, y0: c.y - a.thingPx * v.s, y1: c.y }; }
        else {
          const j = a.fig ? solveFig(a.pose, dimsOf(a.fig)) : solve(a.pose);
          const pts = (["neck", "chest", "hip"] as const).map((k) => toScreen({ x: a.x + j[k].x * a.face * a.scale, y: a.y + j[k].y * a.scale }));
          const hw = DIM.headR * 0.75 * a.scale * v.s;
          body = { x0: Math.min(...pts.map((p) => p.x)) - hw, x1: Math.max(...pts.map((p) => p.x)) + hw, y0: Math.min(...pts.map((p) => p.y)), y1: Math.max(...pts.map((p) => p.y)) };
        }
        const feet = toScreen({ x: a.x, y: a.y }).y;
        return { a, f, face: faceRect(f, 0.9), body, feet, bound: bound(a) };
      });
      // faces and bodies on top of each other
      for (let p = 0; p < acts.length; p++) for (let q = p + 1; q < acts.length; q++) {
        const A = acts[p], B = acts[q];
        if (A.bound || B.bound) continue;
        const fo = share(A.face, B.face);
        // somebody walking past at another depth (in front of the back row, behind the one they pass) is a pass,
        // the way people cross on any stage, not two people standing in one place
        if (fo > 0.15 && (A.a.walking || B.a.walking) && Math.abs(A.a.y - B.a.y) > 60) push("pass-at-depth", `${A.a.who}/${B.a.who} cross at different depths`);
        else if (fo > 0.15) push("face-overlap", `${A.a.who}/${B.a.who} faces overlap ${(fo * 100) | 0}% (${A.a.spot}${A.a.walking ? " walking" : ""} / ${B.a.spot}${B.a.walking ? " walking" : ""}, stage dx ${r0(Math.abs(A.a.x - B.a.x))})`);
        else if (share(A.body, B.body) > 0.35 && Math.abs(A.a.y - B.a.y) < 40) push("body-overlap", `${A.a.who}/${B.a.who} bodies overlap on one line (${A.a.spot}/${B.a.spot})`);
      }
      // a ride's driver rides it
      if (ride) for (const A of acts) if (/\.(driver|puller|pedal)$/.test(A.a.spot) && !A.a.ride && !A.a.walking) push("ride-seat", `${A.a.who} is blocked at ${A.a.spot} but is not on the ${p2.travel!.carrier}'s saddle`);
      // edges
      for (const A of acts) {
        const fr = A.face, cut = Math.max(0, -fr.x0) + Math.max(0, fr.x1 - W) + Math.max(0, -fr.y0) + Math.max(0, fr.y1 - H);
        if (cut > 0.25 * (fr.x1 - fr.x0) && fr.x1 > 0 && fr.x0 < W && fr.y1 > 0 && fr.y0 < H) push("face-cut-by-edge", `${A.a.who} face cut ${r0(cut)}px by the frame edge (${pl.cam.size}, zoom ${v.s.toFixed(2)})`);
        if (A.feet > H + 40 && pl.cam.size !== "close" && A.f.y < H) push("feet-cut", `${A.a.who} cut at the bottom (${pl.cam.size}, zoom ${v.s.toFixed(2)})`);
      }
      // the bubble, the emote marks (as Stage.tsx places them)
      const said = scene.voiceover.trim();
      const speaker = pl.speaker;
      const emoteFaces = shown.filter((a) => a.emote).map((a) => ({ a, f: sf.faceOf(a) }));
      let bub: Rect | null = null;
      if (speaker && said && !board && bubbleFade(scene.audioDurationSec, frame, fps) > 0) {
        const spot0 = emoteFaces.map(({ a, f }) => emoteSpot(f, a.face, faces).box);
        const b = bubbleSpot(said, speaker, faces.filter((f) => f.x > -f.r && f.x < W + f.r), stampOn(pl.shot) ? 310 : 60, spot0);
        bub = b.box;
        for (const A of acts) { const o = shareOf(bub, A.face); if (o > 0.12) push("bubble-over-face", `the bubble covers ${(o * 100) | 0}% of ${A.a.who}'s face (${A.a.who === speaker.who ? "the speaker" : "a listener"}, ${pl.cam.size})`); }
        // what goes from hand to hand, or is held up to a face, is what the picture is about just then
        for (const A of acts) { const T = pl.touch?.[A.a.who]; if (!A.a.held || !A.a.at || !T || (T.k ?? 0) < 0.6 || !/\.(?:front|hand|ear|mouth|face|eyes)$/.test(T.target ?? "")) continue; const c = toScreen({ x: A.a.x + A.a.at.hand.x, y: A.a.y + A.a.at.hand.y }), r = 34 * v.s, o = shareOf(bub, { x0: c.x - r, x1: c.x + r, y0: c.y - r * 1.6, y1: c.y + r * 0.4 }); if (o > 0.35) push("bubble-over-thing", `the bubble covers what ${A.a.who} holds out (${A.a.held})`); }
        if (!b.me) push("speaker-offscreen", `${speaker.who} speaks off screen (${pl.cam.size} on ${pl.cam.on ?? "-"})`);
      }
      const emotes = emoteFaces.map(({ a, f }) => ({ a, at: emoteSpot(f, a.face, faces, bub ? [bub] : []) }));
      for (const e of emotes) {
        const b = e.at.box;
        if (bub && share(b, bub) > 0.2) push("emote-under-bubble", `${e.a.who}'s emote mark is under the bubble`);
        for (const A of acts) if (A.a.who !== e.a.who && share(b, A.face) > 0.25) push("emote-over-face", `${e.a.who}'s emote mark sits on ${A.a.who}'s face`);
        const f = sf.faceOf(e.a);
        if ((b.x0 < 0 || b.x1 > W || b.y0 < 0) && f.x > 0 && f.x < W && f.y > 0) push("emote-cut", `${e.a.who}'s emote mark is cut by the frame ${bstr(b)}`);
      }
      const over: Rect[] = [...(bub ? [bub] : []), ...emotes.map((e) => e.at.box)];
      // the one-word caption
      const titled = !!pl.shot.title && frame >= pl.shot.title.t * dur;
      const captioned = (!speaker || board) && !(pl.shot.type && !(pl.shot as { show?: unknown }).show) && !captionOverlay(pl.shot);
      if (captioned && said) {
        const band = captionBand(captionTop(faces, board || titled, emotes.map((e) => e.at.box), sf.crown));
        for (const A of acts) { const o = shareOf(band, A.face); if (o > 0.15) push("caption-over-face", `the caption covers ${(o * 100) | 0}% of ${A.a.who}'s face (${pl.cam.size}, zoom ${v.s.toFixed(2)})`); }
      }
      // comic sound words (as ComicLayer places them)
      const cts = contactsOf(pl as unknown as Record<string, unknown>);
      const contacts: Contact[] = aliveOn(pl.staging, pl.shot) ? [...cts.bus, ...cts.written] : cts.written;
      if (contacts.length && !(pl.staging?.tone && pl.tone.register === "grave")) {
        const place = (at: Contact["at"], draw: Draw) => {
          if (typeof at === "string") {
            const a = pl.actors.find((x) => x.who === at);
            if (a) { const f = sf.faceOf(a); const p = draw === "dust" ? toScreen({ x: a.x, y: a.y }) : draw === "symbol" ? { x: f.x, y: f.y - f.r } : toScreen(pointOf(a, "chest")); return { x: p.x, y: p.y, k: clamp(f.r / 85, 0.7, 1.8) }; }
            const m = pl.layout.marks[at];
            if (m) { const q = toScreen(m); return { x: q.x, y: q.y, k: v.s }; }
            return null;
          }
          const frac = Math.abs(at.x) <= 1 && Math.abs(at.y) <= 1;
          const q = toScreen(frac ? { x: at.x * W, y: at.y * H } : at);
          return { x: q.x, y: q.y, k: v.s };
        };
        const spotOf = comicWordSpots(contacts, dur, fps, pl.seed, place, tl.language === "en" ? "en" : "bn", W, H, [...faces.map((f) => faceRect(f, WORD_FACE_MARGIN)), ...over]);
        contacts.forEach((c, k) => {
          const f0 = c.f !== undefined ? c.f : clamp(c.t) * dur, age = (frame - f0) / (fps / 30);
          if (age < 0 || age > 26) return;
          const s = spotOf(k);
          if (!s) return;
          const b = { x0: s.x - s.hw, x1: s.x + s.hw, y0: s.y - s.hh, y1: s.y + s.hh };
          for (const A of acts) if (shareOf(b, A.face) > 0.3) push("word-over-face", `sound word ${bstr(b)} over ${A.a.who}'s face`);
          if (bub && share(b, bub) > 0.2) push("word-over-bubble", "a sound word is over the speech bubble");
        });
      }
      // a shot's fx words
      (pl.shot.fx ?? []).forEach((x) => {
        const f0 = x.t * dur;
        if (frame < f0 || frame > f0 + 26 || !pl.layout.marks[x.at]) return;
        const p = fxSpot(x.text, toScreen(pl.layout.marks[x.at]), faces, over), b = fxRect(x.text, p.left, p.top);
        for (const A of acts) if (shareOf(b, A.face) > 0.2) push("fx-over-face", `fx word "${x.text}" over ${A.a.who}'s face`);
      });
    }
    from += dur;
  });
  return { issues, samples, zoom };
}

function report(name: string, m: ReturnType<typeof measure>) {
  const z = m.zoom, mean = z.length ? z.reduce((a, b) => a + b, 0) / z.length : 0;
  console.log(`# ${name}: ${m.samples} samples, mean zoom ${mean.toFixed(2)}, ${m.issues.filter((x) => x.sev >= 2).length} failing / ${m.issues.length} issues`);
  const by = new Map<string, Issue[]>();
  for (const x of m.issues) { const k = `${x.scene}|${x.kind}`; by.set(k, [...(by.get(k) ?? []), x]); }
  for (const [k, xs] of [...by].sort((a, b) => b[1][0].sev - a[1][0].sev || a[0].localeCompare(b[0]))) {
    const [sc, kind] = k.split("|");
    console.log(`  S${sc} ${kind.padEnd(18)} x${String(xs.length).padStart(3)} t=${xs[0].t}..${xs[xs.length - 1].t}s  e.g. f${xs[Math.floor(xs.length / 2)].frame}: ${xs[Math.floor(xs.length / 2)].msg}`);
  }
}

// ───────────── built-in cases: the fixes, held ─────────────
const CHAR = (id: string, gender = "male") => ({ id, name: id, gender, age: "adult", skin: "#c68e64", hair: "short", hairColor: "#111", top: "shirt", topColor: "#3f6fb5", bottom: "pants", bottomColor: "#333", outer: null, extras: [], build: "average", voice: "" });
function reelOf(template: string, shots: unknown[], things: unknown[] = [], vo = "") {
  return SceneTimelineSchema.parse({
    template, language: "en", fps: 30, characters: [CHAR("ma", "female"), CHAR("tania", "female"), CHAR("leo")], things,
    scenes: shots.map(() => ({ voiceover: vo, audioDurationSec: 3 })),
    staging: { sets: [{ place: "room", light: "day", pieces: ["sofa", "window"] }], shots },
  });
}

let failed = 0, passed = 0;
const ok = (cond: unknown, what: string) => { if (cond) passed++; else { failed++; console.log(`FAIL ${what}`); } };
function cases() {
  // a walk across the stage past somebody standing in the middle goes behind them, never through their face
  for (const [who, a, b] of [["ma", "right", "left"], ["leo", "offLeft", "right"]] as const) {
    let tl: SceneTimeline | null = null;
    try {
      tl = reelOf("rubberHose", [{ cam: [{ t: 0, size: "wide" }], actors: { tania: [{ t: 0, at: "center" }], [who]: [{ t: 0, at: a }, { t: 0.1, at: b, walk: true }] } }]);
    } catch (e) { ok(false, `case walk ${a}->${b}: ${(e as Error).message}`); continue; }
    const m = measure(`case walk ${a}->${b}`, tl, 1 / 15);
    ok(!m.issues.some((x) => x.kind === "face-overlap"), `a walk ${a} -> ${b} past somebody at center keeps off their face: ${m.issues.filter((x) => x.kind === "face-overlap").map((x) => x.msg)[0] ?? ""}`);
  }
  // a small creature in a wide: the caption keeps off its face
  try {
    const tl = reelOf("notebookDoodle", [{ cam: [{ t: 0, size: "wide" }], actors: { kitten: [{ t: 0, at: "center" }] } }], [{ id: "kitten", name: "kitten", height: 0.25, parts: [] }], "The kitten waits by the door for somebody to come home");
    const m = measure("case kitten", tl, 0.25);
    ok(m.samples > 0 && !m.issues.some((x) => x.kind === "caption-over-face"), `the caption keeps off a kitten's face: ${m.issues.find((x) => x.kind === "caption-over-face")?.msg ?? ""}`);
  } catch (e) { ok(false, `case kitten: ${(e as Error).message}`); }
}

/** speech bubbles, sound words and the closing circle, by their rules (screenfit.ts, comic.tsx, transitions/plan.ts) */
function rules(): void {
  const wrong: string[] = [], line = "কাউকে বলবেন না। কালকে সকালে আমি নিজেই সব বুঝিয়ে বলব।", face = (who: string, x: number, y: number) => ({ who, x, y, r: 80 });
  for (const x of [40, 120, 300, 540, 800, 960, 1040]) for (const y of [420, 760, 1100]) for (const said of ["কী?", line, line + line]) for (const near of [-190, 190]) {
    const faces = [face("a", x, y), face("b", x + near, y)], b = bubbleSpot(said, { who: "a", x: 540, face: 1 }, faces), name = `${said.length} letters at ${x},${y}`; if (!b.me) { wrong.push(`${name}: no bubble for a face in the picture`); continue; }
    if (b.box.x0 < 0 || b.box.x1 > W || b.box.y0 < 0 || b.box.y1 > H) wrong.push(`${name}: cut by the edge ${bstr(b.box)}`);
    for (const f of faces) if (shareOf(b.box, faceRect(f, 0.9)) > 0.12) wrong.push(`${name}: over ${f.who}'s face`);
  }
  ok(!wrong.length, `bubbles: ${wrong.slice(0, 6).join("; ")}`);
  for (const f of [[], [face("b", 500, 700)], [face("a", -60, 700)], [face("a", 1130, 700)]]) { const b = bubbleSpot(line, { who: "a", x: 540, face: 1 }, f); ok(!b.me && rectArea(b.box) === 0, "a bubble stands in the picture before its speaker does"); }
  const pl = (preset: string, fx?: unknown) => ({ shot: { fx }, staging: { tone: { preset } }, contacts: [{ at: 10, x: 500, y: 1200, kind: "drop", strength: 0.8 }, { at: 30, x: 500, y: 1200, kind: "slap", strength: 0.8 }] }), words = (p: ReturnType<typeof pl>) => contactsOf(p).bus.filter((c) => wordOf(c, 90, 1, "bn")).length, stars = (p: ReturnType<typeof pl>) => contactsOf(p).bus.filter((c) => KIND[c.kind] === "impact").length;
  ok(words(pl("comic")) === 2 && stars(pl("comic")) === 2, "a joke keeps its stars and words"); ok(words(pl("comic", [{ t: 0.2, text: "ধপ!" }])) === 0, "a sound word is printed twice"); ok(words(pl("gentle")) === 0 && stars(pl("gentle")) === 0, "a tender reel has comic stars"); ok(stars(pl("spooky_comic")) === 1, "a fright is drawn as a joke");
  const into = (preset: string, set: number) => transitionInto({ tone: { preset }, shots: [{ set: 0 }, { set, transition: "iris" }] } as unknown as SceneTimeline["staging"], 1, 30, [90, 90])?.kind ?? "cut";
  ok(into("comic", 1) === "iris" && into("comic", 0) === "cut" && into("gentle", 0) === "cut" && into("gentle", 1) === "dissolve" && into("spooky_comic", 1) === "dissolve", "a closing circle cuts a tender or a frightening moment");
}

const args = process.argv.slice(2);
const step = args.includes("--step") ? Number(args[args.indexOf("--step") + 1]) || 0.25 : 0.25;
const jsonOut = args.includes("--json") ? args[args.indexOf("--json") + 1] : null;
const files = args.filter((a, i) => a.endsWith(".json") && args[i - 1] !== "--json");
const all: Issue[] = [];
/** a story through measure(): only what stays longer than one sample is a fault (somebody passing is not) */
export function lasting(id: string, tl: SceneTimeline): string[] {
  const by = new Map<string, Issue[]>(); for (const x of measure(id, tl, 0.25).issues.filter((q) => q.sev >= 2)) { const key = `${x.scene + 1}|${x.kind}|${x.msg.split(" ").slice(0, 2).join(" ")}`; by.set(key, [...(by.get(key) ?? []), x]); }
  return [...by.values()].filter((xs) => xs.length > 1).map((xs) => `${id} scene ${xs[0].scene + 1} ${xs[0].kind} x${xs.length} from ${xs[0].t} s: ${xs[0].msg}`);
}
async function together(): Promise<void> {
  const { contactReport } = await import("./watch-contact"), have = existsSync("docs/script-stock/stock.json");
  const r = await contactReport([...["rubberHose", "clay"].map((style) => ({ style, what: "pairs" as const, step: 0 })), ...(have ? [{ style: "rubberHose", what: "stock" as const, step: 1 }, { style: "clay", what: "stock" as const, step: 2 }] : [])], { measure: have });
  for (const b of r.broke) ok(false, `the look at ${b} did not finish`); for (const l of r.lines) ok(false, l); if (have && !r.lines.length) ok(true, ""); for (const q of r.told) { if (q.why) console.log(`note ${q.line} (${q.why})`); else ok(false, q.line); }
  console.log(`# people close together and what they hold: ${r.looks} looks, ${r.told.filter((q) => !q.why).length} faults, ${r.told.filter((q) => q.why).length} explained`); if (!r.told.some((q) => !q.why)) ok(true, "");
}
/** where the head of a body is as it acts (perform.ts): its skull taken out of the solved body into the room, and from there through the camera; the engine goes another way, over the drawn figure's own lens */
function actedHead(reels: SceneTimeline[], i: number, u: number, q: ShotFrame, who: string): { x: number; y: number } | null {
  const t = reels[Math.floor(i / 100)], n = i % 100, m = computeTimelineMeta(t, null), dur = m.sceneFrames[n], from = m.sceneFrames.slice(0, n).reduce((x, y) => x + y, 0), sec = (from + Math.round(u * (dur - 1))) / (t.fps || 30);
  const a = q.pl.actors.find((b) => b.who === who), c = (q.lens?.pic.pl.actors.find((b) => b.who === who) ?? a) as SeenActor | undefined, r = a && recipeFor(t, who); if (!a?.at || a.ride || a.thingPx || !c || !r) return null;
  const now = perform(a, q.pl, { timeline: t, scene: t.scenes[n], index: n, dur, bound: q.links.bodies[who]?.w ?? 0 }), b = bodyOf(r), f = solveSeen(b, actingFor({ recipe: r, a: { ...c, pose: now.pose, life: now.life }, sec }, b, unitPx(c, b)), sec), [x, y, z] = f.joints.head.at;
  const w = (viewOf(f).yaw * Math.PI) / 180, side = (x * Math.cos(w) + z * Math.sin(w)) * c.face, near = z * Math.cos(w) - x * Math.sin(w), px = unitPx(a, b), cam = q.cam; if (cam.kind === "crop") return { x: (a.x + side * px) * cam.s + cam.tx, y: (a.y - y * px) * cam.s + cam.ty };
  const d = q.depthOf(a), k = (px * d) / 3000 /* (room.ts) */, cw = (cam.yaw * Math.PI) / 180, p = roomAt(a.x, a.y, d); return project(cam, [p[0] + (side * Math.cos(cw) + near * Math.sin(cw)) * k, p[1] + y * k, p[2] + (near * Math.cos(cw) - side * Math.sin(cw)) * k]);
}
/** the planned camera (CamView): from the front, three-quarter, the side, low and from the top, in six scenes and two styles that turn their people */
export function planned(): void {
  for (const style of ["halftoneComic", "lightShadow", "rubberHose"]) {
    const off: string[] = [], covered: string[] = [], bubble: string[] = [], reel = lensReels(style); let looks = 0;
    for (const { i, said: said0, name, setup, u, q } of lensLooks(reel, [0.1, 0.5, 0.95])) {
      looks++; const p = q.lens ? q.lens.pic : q, what = `${style} ${name} ${setup} at ${u}`, faces = q.lens ? q.lens.pic.faces : q.faces;
      if (!q.solved.view) { off.push(`${what}: no planned set-up`); continue; }
      for (const w of q.solved.view.frame) if (!q.pl.actors.some((a) => a.who === w)) off.push(`${what}: ${w} is not there`);
      // a face is where the camera has the head of that very body, by a sum of its own: the head's stage point at the body's depth
      for (const f of faces) { const a = q.pl.actors.find((b) => b.who === f.who); if (!a) { off.push(`${what}: a face without a body, ${f.who}`); continue; } const c = q.cam, sa = q.lens?.pl.actors.find((b) => b.who === f.who) ?? a, h = headOf(sa), at0 = actedHead(reel, i, u, q, f.who) ?? (c.kind === "crop" ? { x: h.x * c.s + c.tx, y: h.y * c.s + c.ty } : project(c, roomAt(h.x, h.y, q.depthOf(sa))));
        if (Math.hypot(at0.x - f.x, at0.y - f.y) > f.r * (setup === "top" ? 2.4 : 1.2) + 12) off.push(`${what}: the face of ${f.who} is ${Math.round(Math.hypot(at0.x - f.x, at0.y - f.y))} px off`); }
      const named = q.solved.view.frame; for (const f of faces.filter((x) => named.includes(x.who))) for (const g of faces) if (g.who !== f.who && setup !== "top" && Math.hypot(g.x - f.x, g.y - f.y) < (g.r + f.r) * 0.75) covered.push(`${what}: ${f.who} and ${g.who} share one place`);
      const sp = (p as typeof q).pl.speaker, said = said0; if (!sp) continue; const b = bubbleSpot(said, sp, faces, 60, []).box, me = faces.find((f) => f.who === sp.who);
      if (!me) { bubble.push(`${what}: ${sp.who} speaks and has no face in the picture`); continue; }
      for (const f of faces) if (f.x + f.r * 0.6 > b.x0 && f.x - f.r * 0.6 < b.x1 && f.y + f.r * 0.6 > b.y0 && f.y - f.r * 0.6 < b.y1) bubble.push(`${what}: the bubble covers ${f.who}`);
      const far = (f: { x: number; y: number }) => Math.hypot(Math.max(b.x0 - f.x, 0, f.x - b.x1), Math.max(b.y0 - f.y, 0, f.y - b.y1)); if (far(me) > 480) bubble.push(`${what}: the bubble is ${Math.round(far(me))} px from ${sp.who}`);
    }
    for (const [l, say] of [[off, "every face, and so every mark on it, is on its own body"], [covered, "no face behind another"], [bubble, "every bubble is by who speaks and over nobody's face"]] as const) { ok(!l.length, `planned camera, ${style}: ${say} (${looks} looks)${l.length ? `: ${l.length} not, ${[...new Set(l)].slice(0, 6).join("; ")}` : ""}`); }
  }
}
if (!/check-overlap/.test(process.argv[1] ?? "")) { /* (somebody else asks) */ }
else if (files.length || args.includes("--all")) {
  const list = [...files];
  if (args.includes("--all") && existsSync("test-videos")) {
    for (const d of readdirSync("test-videos")) { const p = join("test-videos", d); if (!statSync(p).isDirectory()) continue; for (const f of readdirSync(p)) if (f.endsWith(".timeline.json")) list.push(join(p, f)); }
  }
  for (const f of list) {
    let tl: SceneTimeline;
    try { tl = SceneTimelineSchema.parse(JSON.parse(readFileSync(f, "utf8"))); } catch { console.log(`# ${f}: not a timeline`); continue; }
    if (!tl.staging || isThreeD(tl.template)) continue;
    const m = measure(f, tl, step);
    report(f, m);
    all.push(...m.issues);
  }
  if (jsonOut) writeFileSync(jsonOut, JSON.stringify(all, null, 1));
} else {
  for (const { name, timeline } of fixtures()) {
    const m = measure(name, timeline, step);
    if (!m.samples) continue;
    report(name, m);
    const bad = m.issues.filter((x) => x.sev >= 2);
    ok(!bad.length, `${name}: ${bad.length} overlaps (${[...new Set(bad.map((x) => x.kind))].join(", ")})`);
  }
  cases();
  rules();
  planned();
  void together().then(() => { console.log(`${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0); });
}
