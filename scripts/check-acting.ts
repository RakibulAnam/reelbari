/**
 * Is everybody alive? Measured on the bodies as they are drawn (the performance of stage/perform.ts on the recipe's own
 * joints), without a browser, over the samples of every style, the showcase reels and a few built-in cases:
 *  - nobody in the picture is still for more than about a second and a half while something is said (a move is one that
 *    can be seen: some part of them goes further than 4.5% of their height; breathing does not count);
 *  - no hand covers a face unless what they do is about the face (a facepalm, tears, a drink, a call);
 *  - nobody holds a hand in front of somebody else's face either, unless they mean to touch it;
 *  - standing feet stay where they are, and a walking foot stays on the ground it stands on;
 *  - nothing jitters: no hand leaps between two frames, no head shakes on its own;
 *  - two people never do the same small thing at the same time, and the speaker moves more than those who listen.
 *   npm run check:acting [-- <timeline.json>... for a report on saved reels] [--only=clay,case-,manner,manner:clay] [--tell]
 * Every reel is measured in its style's own manner: a style may stand as long as its Signs.quiet says and no longer.
 */
import { readFileSync } from "node:fs";
import { bodyOf, project, unitPx } from "../src/remotion/recipe";
// (as the figures are drawn: in a planned cut a body is seen from where the camera stands)
import { solve, viewOf } from "../src/remotion/stage/styles/figure/late";
import { faceSpots } from "../src/remotion/recipe/act";
import { hiddenFace } from "../src/remotion/recipe/repair";
import { SAMPLE_TIMELINES } from "../src/remotion/samples";
import { SceneTimelineSchema, type SceneTimeline } from "../src/remotion/schema";
import { computeTimelineMeta } from "../src/remotion/meta";
import { ageLook, stoopPose } from "../src/remotion/stage/alive";
import { perform, stressesOf } from "../src/remotion/stage/perform";
import type { ActorNow } from "../src/remotion/stage/play";
import { shotFrame } from "../src/remotion/stage/shotframe";
import { actingFor } from "../src/remotion/stage/styles/figure/acting";
import { recipeFor } from "../src/remotion/stage/styles/figure/where";
import { liftsIn } from "../src/lib/studio/effects";
import { MANNERS, SIGNS } from "../src/remotion/stage/manner";
import { rateAt } from "../src/remotion/stage/manner/clock";
import { rateOf } from "../src/remotion/stage3d/world3";
import { ACTS, STYLES, mannerReel, standing } from "./sheet-manner";
import { fixtures } from "./fixtures/reels";

type P = [number, number];
/** what somebody may do with a hand at their own face; the arm of a `swing` goes past it on its way */
const FACE = /facepalm|cry|drink|think|phone|startled|fallen|hide|laugh|run|swing/;
type Seen = { g: number; who: string; pts: P[]; hands: P[]; feet: P[]; H: number; walking: boolean; busy: boolean; hidden: string[]; talks: boolean; turning: boolean; tall: boolean; laughs?: boolean; /** an action has laid them out: whoever fell may lie still */ down: boolean; /** whose eyes or mouth (and a little round them) a hand of theirs is in front of */ over: string[] };
/** the same frames, drawn from the last one to the first */
const playedAt = (t: SceneTimeline, i: number, step: number): Seen[] => { const l = played(t, i, step, true), gs = [...new Set(l.map((s) => s.g))].sort((a, b) => a - b); return gs.flatMap((g) => l.filter((s) => s.g === g)); };
/** every person of a scene, frame by frame, as drawn */
export function played(t: SceneTimeline, i: number, step = 1, back = false): Seen[] {
  const meta = computeTimelineMeta(t, null), dur = meta.sceneFrames[i], from = meta.sceneFrames.slice(0, i).reduce((a, b) => a + b, 0), fps = t.fps || 30, out: Seen[] = [];
  const order = Array.from({ length: Math.ceil(dur / step) }, (_, k) => k * step); if (back) order.reverse();
  for (const f of order) {
    const sf = shotFrame(t, t.scenes[i], i, f, dur, from, 1), { pl, links } = sf, spots: { who: string; y: number; r: number; at: P[] }[] = [], fists: { s: Seen; y: number; /** a place before their own chest or throat: whoever is behind it is behind the chest, not the hand */ own: (e: P) => boolean; at: { p: P; r: number }[] }[] = [];
    for (const a0 of pl.actors) {
      const r = recipeFor(t, a0.who); if (!r || a0.x < 0 || a0.x > 1080 || a0.variant === "none" || a0.variant === "hidden") continue;
      const bound = links.bodies[a0.who]?.w ?? 0, a: ActorNow = perform(a0, pl, { timeline: t, scene: t.scenes[i], index: i, dur, bound, pose: stoopPose(a0.pose, ageLook(a0.tune?.age).stoop) }), b = bodyOf(r), px = unitPx(a, b), talks = pl.speaker?.who === a.who && pl.talking;
      const F = solve(b, actingFor({ recipe: r, a, sec: pl.g / fps, talk: talks ? pl.talk : 0 }, b, px), pl.g / fps), v = viewOf(F), at = (p: [number, number, number], w = v): P => { const q = project(p, w); return [a.x + q.x * px * a.face, a.y + q.y * px]; }, T = pl.touch?.[a.who], act = pl.act.pose[a.who], actW = Math.max(act?.w ?? 0, act?.under?.w ?? 0);
      const nose: [number, number, number] = [F.bones.head.p[0] + F.bones.head.z[0] * b.head.rz, F.bones.head.p[1] + F.bones.head.z[1] * b.head.rz, F.bones.head.p[2] + F.bones.head.z[2] * b.head.rz];
      const limbs = [...F.limbs].sort((p, q) => (p.limb.id < q.limb.id ? -1 : 1)), hands = limbs.filter((l) => l.limb.use === "arm").map((l) => at(l.points[l.points.length - 1])), feet = limbs.filter((l) => l.limb.use === "leg").map((l) => at(l.points[l.points.length - 1], a.walking ? v : { yaw: 30 })); // (a body that turns on the spot turns its feet: that is no slide)
      const face = FACE.test(a.act?.name ?? "") || !!T || actW > 0.02 || !!a.held || !!a.ride || Math.abs(a.pose.lean) > 45;
      spots.push({ who: a.who, y: a.y, r: Math.max(b.head.h, b.head.rx) * px * 0.25, at: faceSpots(F, v).map((q) => [a.x + q.x * px * a.face, a.y + q.y * px]) });
      const seen: Seen = { ...(a.act?.name === "laugh" ? { laughs: true } : {}), over: [], g: f, who: a.who, pts: [at(F.bones.head.p), at(nose), at(F.bones[`s${b.spine.n - 1}`].p), at(F.bones.s0.p), ...hands, ...feet], hands, feet, H: b.H * px, walking: a.walking, busy: !!T || actW > 0.02 || !!a.ride || /* (on a ride their feet go round on the pedals) */ !!(pl.shot as { travel?: unknown }).travel || bound > 0.3 || !!a.lift, hidden: face ? [] : hiddenFace(F, v).filter((h) => /^(?:hand|arm|sleeve|fing)/.test(h.by)).map((h) => `${h.what} behind ${h.by}`), talks, turning: (a.life?.front ?? 0) > 0, tall: b.form === "upright" && a.pose.hip > 180, down: (act?.w ?? 0) > 0.5 && Math.abs(a.pose.lean) > 45 };
      out.push(seen); if (!seen.busy && !a.walking && a.act?.name !== "swing") fists.push({ s: seen, y: a.y, own: (e) => Math.abs(e[0] - seen.pts[2][0]) < (a.at?.half ?? 0) * 0.7 && e[1] > seen.pts[2][1] - 0.12 * seen.H, at: limbs.filter((l) => l.limb.use === "arm").map((l) => ({ p: at(l.points[l.points.length - 1]), r: l.limb.end * px })) });
    }
    for (const m of fists) for (const q of spots) if (q.who !== m.s.who && m.y >= q.y - 1 && m.at.some((h) => !m.own(h.p) && q.at.some((e) => far(h.p, e) < h.r + q.r))) m.s.over.push(q.who);
  }
  return out;
}
const far = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** the longest stretch in which no part of somebody left a small circle, in frames, and where it began */
export function stillest(l: Seen[], r = 0.016): { n: number; at: number } {
  let best = { n: 0, at: 0 }, s = 0;
  for (let i = 0; i < l.length; i++) { while (s < i && l[i].pts.some((p, k) => l.slice(s, i).some((q) => far(p, q.pts[k] ?? p) > r * l[i].H))) s++; if (l[i].g - l[s].g > best.n) best = { n: l[i].g - l[s].g, at: l[s].g }; }
  return best;
}
export type Finding = { scene: number; who: string; kind: "still" | "face" | "other" | "feet" | "leap" | "shiver" | "slide"; at: number; msg: string };
/** `lim`: the seconds a speaker and the others may stand still in this style, and whether its poses change from one drawing to the next */
export function acted(t: SceneTimeline, lim?: { quiet: [number, number]; pops: boolean }): { bad: Finding[]; people: number; share: { talk: number[]; hear: number[] } } {
  const bad: Finding[] = [], share = { talk: [] as number[], hear: [] as number[] }; let people = 0; const fps = t.fps || 30;
  t.scenes.forEach((sc, i) => {
    if (!sc.voiceover.trim() || sc.visual) return; const all = played(t, i);
    for (const who of new Set(all.map((s) => s.who))) {
      const l = all.filter((s) => s.who === who), say = (kind: Finding["kind"], g: number, msg: string) => bad.push({ scene: i, who, kind, at: +(g / fps).toFixed(2), msg }); if (l.length < 20) continue; people++;
      const most = lim ? lim.quiet[l.some((x) => x.talks) ? 0 : 1] + 0.35 : 1.7, q = stillest(l, 0.045); if (q.n > most * fps && !l.some((s) => s.down)) say("still", q.at, `still for ${(q.n / fps).toFixed(1)} s`);
      const hid = l.filter((s) => s.hidden.length); if (hid.length > 2) say("face", hid[0].g, `${hid.length} frames with ${hid[0].hidden[0]}`);
      let run = 0; for (const s of l) { run = s.over.length ? run + 1 : 0; if (run === 6) say("other", s.g - 5, `a hand stays on ${s.over[0]}'s face`); } // (one on its way somewhere is past it sooner)
      // a foot is on the ground when it is as low as the other one or lower: one in the air may go where it likes
      const down = (s: Seen, j: number) => s.feet[j][1] >= Math.max(...s.feet.map((p) => p[1])) - 0.004 * s.H;
      let slid = 0, slide0 = 0, drags = 0, last = -9, gone = 0, went = 0; const path: number[] = [];
      for (let k = 1; k < l.length; k++) {
        const a = l[k - 1], b = l[k]; if (b.g !== a.g + 1) continue; const H = b.H, body = far(a.pts[3], b.pts[3]);
        path.push(b.hands.reduce((n, h, j) => n + far(h, a.hands[j] ?? h), 0) / Math.max(1, b.hands.length) / H);
        if (a.turning || b.turning) continue;
        if (!lim?.pops) b.hands.forEach((h, j) => { if (!(a.busy && b.busy) && a.hands[j] && far(h, a.hands[j]) - body > 0.22 * H) say("leap", b.g, `a hand goes ${(far(h, a.hands[j]) / H).toFixed(2)} of a body in one frame`); });
        if (b.tall && !b.busy && !a.busy && b.feet.length === 2) {
          if (!a.walking && !b.walking) { const m = Math.max(...b.feet.map((p, j) => (down(a, j) && down(b, j) ? far(p, a.feet[j]) : 0))); slid += m; /* (a style that stands on its drawings sets a foot down somewhere else from one to the next; only one that goes on over three drawings is a drag) */ if (m > 0.012 * H) { drags = b.g - last <= 4 ? drags + 1 : 1; last = b.g; if (!slide0 && (!lim || drags > (lim.pops ? 2 : 1))) slide0 = b.g; } }
          else if (a.walking && b.walking) { const on = [0, 1].filter((j) => down(a, j) && down(b, j)); if (on.length) { gone += Math.min(...on.map((j) => Math.abs(b.feet[j][0] - a.feet[j][0]))); went += body; } }
        }
        // the head goes one way and back and again within a few frames
        if (k > 3 && !(lim && b.laughs) && !b.walking && !b.busy) { const d = [0, 1, 2].map((m) => l[k - m].pts[0][0] - l[k - m - 1].pts[0][0]); if (d.every((v) => Math.abs(v) > 0.006 * H) && d[0] * d[1] < 0 && d[1] * d[2] < 0) say("shiver", b.g, "the head shivers"); }
      }
      if (slide0) say("feet", slide0, `a standing foot is dragged (${(slid / l[0].H).toFixed(2)} of a body in the scene)`);
      if (went > 0.4 * l[0].H && gone / went > (lim ? 0.35 : 0.3)) say("slide", l.find((s) => s.walking)!.g, `the foot on the ground slides ${((gone / went) * 100).toFixed(0)}% of the way`);
      const sum = path.reduce((a, b) => a + b, 0) / Math.max(1, path.length); if (all.some((s) => s.talks) && !l.some((s) => s.walking || s.busy)) (l.some((s) => s.talks) ? share.talk : share.hear).push(sum);
    }
  });
  return { bad, people, share };
}

// ───────────── built-in cases ─────────────
const person = (id: string, more: object = {}) => ({ id, name: id, gender: "male", age: "adult", skin: "#c68e64", hair: "short", hairColor: "#111", top: "shirt", topColor: "#3f6fb5", bottom: "pants", bottomColor: "#333", outer: null, extras: [], build: "average", voice: "", ...more });
/** three people of three ages in a room, somebody talking in a mood; `acts` the poses they were given */
export const caseOf = (template: string, mood: string, seats = false): SceneTimeline => SceneTimelineSchema.parse({
  template, language: "en", fps: 30, characters: [person("rima", { gender: "female", age: "young" }), person("nana", { age: "old", hair: "bald" }), person("babu", { age: "child" }), person("boro", { build: "heavy" })],
  scenes: [["Listen to me, all of you, because I will only say this wonderful thing once today!", "rima"], ["The four of them waited in the quiet room for a very long time that evening.", ""], ["I never thought that anybody would come back for it.", "nana"], ["Then somebody has to go and find him now!", "boro"]].map(([voiceover, speaker]) => ({ voiceover, speaker, narrated: !speaker, audioDurationSec: 5 })),
  staging: { seed: 77, sets: [{ place: "room", light: "day", wall: "#cfe0d0", floor: "#b98a5e", pieces: [{ id: "sofa", kind: "sofa", x: 32 }, { id: "window", kind: "window", x: 74 }] }], shots: ["rima", undefined, "nana", "boro"].map((say, i) => ({ set: 0, cam: [{ t: 0, size: "wide" }], ...(say ? { say } : {}), actors: { rima: [{ t: 0, ...(i ? {} : { at: seats ? "sofa.sitL" : "@180,1620" }), pose: seats ? "sit" : "stand", face: 1, mood: i ? "neutral" : mood }], nana: [{ t: 0, ...(i ? {} : { at: seats ? "sofa.sitR" : "@430,1610" }), pose: seats ? "sit" : "stand", face: i ? 1 : -1, mood: i === 2 ? mood : "neutral" }], ...(seats ? {} : { babu: [{ t: 0, ...(i ? {} : { at: "@660,1620" }), pose: "stand", face: -1 }] }), ...(i > 1 ? { boro: [{ t: 0, ...(i === 2 ? { at: "@900,1620" } : {}), pose: "stand", face: -1, mood: i === 3 ? mood : "neutral" }] } : {}) } })) },
});

if (process.argv[1]?.endsWith("check-acting.ts")) {
  let failed = 0, passed = 0; const ok = (c: unknown, what: string) => { if (c) passed++; else { failed++; console.log(`FAIL ${what}`); } }, files = process.argv.slice(2).filter((x) => x.endsWith(".json"));
  if (files.length) { for (const f of files) { const m = acted(SceneTimelineSchema.parse(JSON.parse(readFileSync(f, "utf8")))); console.log(`# ${f}: ${m.people} people in shots, ${m.bad.length} findings`); for (const b of m.bad) console.log(`  S${b.scene} ${b.at}s ${b.who} ${b.kind}: ${b.msg}`); } process.exit(0); }
  const talk: number[] = [], hear: number[] = [], list: [string, SceneTimeline][] = [...Object.entries(SAMPLE_TIMELINES).filter(([, t]) => t.staging), ...fixtures().map(({ name, timeline }) => [name, timeline] as [string, SceneTimeline]), ...["neutral", "happy", "angry", "sad", "nervous", "shock"].map((m) => [`case ${m}`, caseOf("clay", m)] as [string, SceneTimeline]), /* (people on seats: `seats` of every style below) */ ["case row", caseOf("rubberHose", "angry")]];
  /** how a style moves is its own: how long it may be quiet, and whether its hands go from pose to pose */
  const limOf = (style: string) => { const M = MANNERS[style as keyof typeof MANNERS]; return { quiet: SIGNS[style as keyof typeof SIGNS].quiet, pops: M.ease !== "soft" || M.rate.talk > 1 }; };
  const tell = process.argv.includes("--tell"), only = process.argv.find((x) => x.startsWith("--only="))?.slice(7).split(",");
  for (const [name, t] of list) { if (only && !only.some((o) => name.startsWith(o.replace("-", " ")))) continue; const m = acted(t, limOf(t.template)); talk.push(...m.share.talk); hear.push(...m.share.hear); for (const kind of ["still", "face", "other", "feet", "slide", "leap", "shiver"] as const) { const l = m.bad.filter((b) => b.kind === kind); ok(!l.length, `${name}: ${kind} x${l.length}, e.g. ${l.slice(0, 4).map((b) => `S${b.scene} ${b.at}s ${b.who} ${b.msg}`).join(" | ")}`); } ok(m.people > 0 || !t.staging?.shots.some((q: { actors: object }) => Object.keys(q.actors).length), `${name}: somebody is in it`); }
  const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
  if (talk.length) ok(mean(talk) > mean(hear) * 1.15, `whoever speaks moves more than those who listen (${mean(talk).toFixed(4)} against ${mean(hear).toFixed(4)} of a body a frame)`);
  // ── every style in its own manner ──
  if (!only || only.some((o) => "manner".startsWith(o) || o.startsWith("manner"))) for (const style of STYLES) {
    const want = only?.find((o) => o.startsWith("manner:"))?.slice(7); if (want && want !== style) continue; const lim = limOf(style), A = ACTS(), names = ["talk", "listen", "walk", "give", "shock", "laugh"], t = mannerReel(style, names.map((n) => A[n]));
    /* (a reel always has a planned camera, which is what holds a pose and its place together) */ const filmed = (r: SceneTimeline): SceneTimeline => ({ ...r, gen: 2, staging: { ...r.staging!, shots: (r.staging!.shots as object[]).map((q, i) => ({ ...q, cam: [{ t: 0, size: "wide", lens: { setup: "wide-front", why: "talk", frame: ["rima", "nana", ...(r === sat ? [] : ["babu"]), ...(i > 1 ? ["boro"] : [])], yaw: 0, pitch: 0, fov: 30, share: 0.4 } }] })) } }) as SceneTimeline, sat = caseOf(style, "neutral", true), old = filmed(caseOf(style, "happy")), sit = filmed(sat); let tk: number[] = [], hr: number[] = [];
    for (const [name, r] of [["acts", t], ["group", old], ["seats", sit]] as const) { const m = acted(r, name === "seats" ? { ...lim, quiet: [lim.quiet[0], lim.quiet[1] + 0.4] } /* (whoever sits and listens may be quiet a little longer) */ : lim); tk = tk.concat(m.share.talk); hr = hr.concat(m.share.hear); for (const kind of ["still", "face", "other", "feet", "slide", "leap", "shiver"] as const) { const l = m.bad.filter((b) => b.kind === kind); ok(!l.length, `${style} ${name}: ${kind}: ${l.slice(0, 4).map((b) => `S${b.scene} ${b.who} ${b.at}s ${b.msg}`).join("; ")}`); } }
    ok(mean(tk) > mean(hr), `${style}: whoever speaks moves more (${mean(tk).toFixed(4)} against ${mean(hr).toFixed(4)})`);
    // a hand-over: the hands meet, whatever the bodies do
    { const i = names.indexOf("give"), n = computeTimelineMeta(t, null).sceneFrames[i]; let gap = 0, both = 0; for (let f = 0; f < n; f++) { const l = standing(t, i, f).filter((q) => q.miss !== undefined && /* (not a hand already on its way home) */ (q.pl.touch?.[q.who]?.k ?? 0) >= 0.5); if (l.length < 2) continue; both++; gap = Math.max(gap, ...l.map((q) => q.miss!)); } ok(both > 5 && gap <= 0.02, `${style}: the hands of a hand-over meet (${gap.toFixed(3)} of a body off, both there in ${both} frames)`); if (tell) console.log(`${style}: hands ${gap.toFixed(4)}`); }
    // the foot a walker stands on stays on its place for as long as it carries them
    { const i = names.indexOf("walk"), l: { feet: P[]; H: number; yaw: number }[] = []; for (let f = 0; f < computeTimelineMeta(t, null).sceneFrames[i]; f++) { const q = standing(t, i, f).find((k) => k.who === "ann"); if (!q?.a.walking) continue; const v = viewOf(q.f); l.push({ H: q.body.H * q.px, yaw: v.yaw, feet: q.f.limbs.filter((k) => k.limb.use === "leg").sort((a, b) => (a.limb.id < b.limb.id ? -1 : 1)).map((k) => { const e = project(k.points[k.points.length - 1], v); return [q.a.x + e.x * q.px * q.a.face, q.a.y + e.y * q.px]; }) }); }
      // (while they still turn into their way both feet turn with them)
      let worst = 0, stood = 0; for (const j of [0, 1]) { const floor = Math.max(...l.map((k) => k.feet[j][1])); let x0: number | null = null; l.forEach((q, n) => { if (q.feet[j][1] < floor - 0.003 * q.H || n < 1 || Math.abs(q.yaw - l[n - 1].yaw) > 2) x0 = null; else { x0 ??= q.feet[j][0]; stood++; worst = Math.max(worst, Math.abs(q.feet[j][0] - x0)); } }); } ok(stood > 6, `${style}: feet stand on the floor in a walk (${stood} frames)`); ok(worst <= 4, `${style}: a foot slides ${worst.toFixed(1)} px`); if (tell) console.log(`${style}: foot ${worst.toFixed(2)} px`); }
    // the frames a pose stands are those of the 3D stage
    for (let i = 0; i < names.length; i++) ok(rateAt(t, i) === rateOf(t, i), `${style} ${names[i]}: poses begin on the same frames in 2D and 3D`);
    { const u = mannerReel(style, names.map((n) => A[n])), a = played(t, 0, 9), b = (played(u, 3, 30), playedAt(u, 0, 9)); ok(JSON.stringify(a) === JSON.stringify(b), `${style}: the same performance every time`); }
  }
  // the stroke falls on the word the script marks
  const st = stressesOf({ voiceover: "one two three", audioDurationSec: 3, emphasis: ["three"], words: [{ text: "one", start: 0.2, end: 0.5 }, { text: "two", start: 0.9, end: 1.2 }, { text: "three", start: 1.6, end: 2 }] }, 90, 30); ok(st.some((s) => s.big && Math.abs(s.f - 50) <= 2), "a gesture lands on the marked word");
  // what takes off leaves the ground, and what only blows off a head is not asked to
  { const t = caseOf("nakshiKantha", "happy"), sh = t.staging!.shots as unknown as { actions?: object[]; steps?: object[] }[]; sh[0].steps = [{ t: 0.3, d: 0.3, who: "nana", do: "jump", amount: 1 }]; sh[1].actions = [{ t: 0.3, kind: "lift", who: "rima" }];
    const n = computeTimelineMeta(t, null).sceneFrames, up = (i: number, who: string, f: number) => shotFrame(t, t.scenes[i], i, f, n[i], i * n[0], 1).pl.actors.find((a) => a.who === who)?.lift?.dy ?? 0;
    ok(Math.max(...[60, 66, 72, 78, 84].map((f) => up(0, "nana", f))) > 60 && up(0, "nana", 140) === 0, "a jump leaves the ground and comes down"); ok(up(1, "rima", 20) === 0 && up(1, "rima", 140) > 600, "a take-off leaves the ground");
    for (const [says, yes] of [["The rickshaw takes off into the sky.", true], ["রিকশাটা আকাশে উড়ে গেল।", true], ["His hair blows as the rickshaw lifts off.", true], ["Her hat flies off.", false], ["উড়ে গেল চুল", false], ["(before: the plane takes off) He waves.", false]] as const) ok(liftsIn(says) === yes, `"${says}" ${yes ? "is" : "is no"} take-off`); }
  // the same frame is the same whichever was asked for first
  { const t = caseOf("clay", "happy"), u = caseOf("clay", "happy"), A = played(t, 1, 7), B = (played(u, 2, 40), playedAt(u, 1, 7)); ok(JSON.stringify(A) === JSON.stringify(B), "the same performance every time"); }
  console.log(failed ? `${failed} failed, ${passed} passed` : `all ${passed} passed`); process.exit(failed ? 1 : 0);
}
