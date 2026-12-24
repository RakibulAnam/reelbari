/**
 * The bodies of a new reel (src/remotion/recipe/build), checked without a browser or any AI:
 *   npx tsx scripts/check-bodies.ts
 * twelve people in seven styles: as many heads tall as the style wants, the same bones from one moment to the next, no
 * skin through cloth, feet on the ground, marks on the skin; hands on what they mean in twelve poses, joints inside their
 * limits, bodies carried by water, air, a rope and a wall; and an older reel gets the very recipes it always got.
 */
import { acting, BODY_ROWS, bodyFor, bodyOf, boundsOf, castApart, covers, creatureRecipe, groupsOf, hiddenFace, isHuman, meshOf, project, readRecipe, recipesOf, repairRecipe, ringPoints, solve, strideOf, tooAlike, viewOf, whoIs, type Acting, type Body, type BodyStyle, type Frame, type Part, type Recipe } from "../src/remotion/recipe";
import { at, type P3 } from "../src/remotion/recipe/math";
import { bentBy, freeOf, jointOf, markAt } from "../src/remotion/recipe/build/marks";
import type { Pose } from "../src/remotion/stage/rig";
import { MEDIUMS, worldAt, type WorldBlock } from "../src/remotion/world";
import type { WorldSupport } from "../src/remotion/world/types";
import { TALL, withBody } from "../src/remotion/recipe/build/who";
import { SAMPLE_CAST } from "../src/remotion/recipe/samples";
import { recipeFor, DRIVER } from "../src/remotion/stage/styles/figure/where";
import { SceneTimelineSchema, type Character } from "../src/remotion/schema";
import { computeTimelineMeta } from "../src/remotion/meta";
import { standing } from "./sheet-manner";
import * as THREE from "three";
import { layered } from "../src/remotion/stage3d/body3";
import { tailor as clayCut } from "../src/remotion/stage3d/clay/tailor";
import { tailor as retroCut } from "../src/remotion/stage3d/retro/tailor";
import { lap3, sits } from "../src/remotion/stage3d/lap3";
import type { Look3 } from "../src/remotion/stage3d/look3";

let bad = 0;
const ok = (name: string, wrong: string[]) => { if (wrong.length) bad++; console.log(`${wrong.length ? "FAIL" : "ok  "} ${name}${wrong.length ? `: ${wrong.length} wrong\n       ${wrong.slice(0, process.argv.includes("--all") ? 400 : 24).join("\n       ")}` : ""}`); };

// ───── twelve people, invented here ─────
const wear = (what: string, slot: string, shape: string, color: string, o: object = {}) => ({ what, slot, shape, color, ...o });
const trousers = wear("trousers", "bottom", "fitted", "#3b4256", { length: 0.95 }), lungi = wear("checked lungi", "bottom", "wrap", "#3d7a5e", { length: 0.88, flare: 0.12 });
const sari = (a: string, b: string) => [wear("blouse", "top", "fitted", b, { length: 0 }), wear("sari", "full", "wrap", a, { length: 0.93, flare: 0.22, sleeve: 0 }), wear("sari end", "drape", "wrap", a)];
type Who = { id: string; age: string; gender: string; recipe: Recipe };
const P = (id: string, age: string, gender: string, r: object): Who => ({ id, age, gender, recipe: repairRecipe(readRecipe({ seed: 7, says: id, ...r })!).recipe });
const CAST: Who[] = [
  P("man", "adult", "male", { height: 1, heads: 4.4, torso: { shape: "bean", width: 0.3 }, garments: [wear("shirt", "top", "loose", "#2f7f8f", { length: 0.1 }), trousers] }),
  P("woman", "adult", "female", { height: 0.95, heads: 4.2, torso: { shape: "bean", width: 0.27 }, hair: { style: "bun" }, garments: sari("#c8443c", "#e0a32e") }),
  P("boy", "child", "male", { height: 0.62, heads: 2.7, garments: [wear("t-shirt", "top", "fitted", "#e0a32e", { length: 0.06 }), wear("shorts", "bottom", "loose", "#3f5fa8", { length: 0.42 })] }),
  P("grandfather", "old", "male", { height: 0.9, heads: 3.7, torso: { shape: "stick", width: 0.24, hunch: 0.35 }, face: { beard: { kind: "full" } }, garments: [wear("panjabi", "top", "loose", "#efe7d6", { length: 0.5 }), lungi] }),
  P("grandmother", "old", "female", { height: 0.84, heads: 3.5, torso: { shape: "pear", width: 0.38, hunch: 0.4 }, hair: { style: "bun", color: "#d8d6d0" }, garments: sari("#f1ece0", "#4a7f6a") }),
  P("girl", "child", "female", { height: 0.7, heads: 3, hair: { style: "braid" }, garments: [wear("frock", "full", "flared", "#b5487c", { length: 0.52, flare: 0.6 })] }),
  P("a toddler", "child", "male", { height: 0.48, heads: 2.3, garments: [wear("vest", "top", "fitted", "#f1ede2", { length: 0 }), wear("shorts", "bottom", "loose", "#c8443c", { length: 0.3 })] }),
  P("a teen girl", "young", "female", { height: 0.86, heads: 4, hair: { style: "ponytail" }, garments: [wear("salwar trousers", "bottom", "loose", "#efe7d6", { length: 0.93, flare: 0.25 }), wear("kameez", "top", "flared", "#7b55a0", { length: 0.6, flare: 0.35 })] }),
  P("a thin man", "adult", "male", { height: 1.12, heads: 5.4, torso: { shape: "stick", width: 0.2, depth: 0.16 }, garments: [wear("t-shirt", "top", "fitted", "#5b8a3c", { length: 0.06 }), trousers] }),
  P("a stout man", "adult", "male", { height: 0.92, heads: 3.5, torso: { shape: "ball", width: 0.54, depth: 0.46, belly: 0.6 }, garments: [wear("vest", "top", "fitted", "#f1ede2", { length: 0 }), lungi] }),
  P("a wrestler", "adult", "male", { height: 1.05, heads: 4.8, torso: { shape: "triangle", width: 0.55, depth: 0.34 }, arms: { thick: 0.09 }, garments: [wear("vest", "top", "fitted", "#c8443c", { length: 0 }), wear("shorts", "bottom", "loose", "#23212c", { length: 0.35 })] }),
  P("a clerk", "adult", "male", { height: 1.02, heads: 4.4, torso: { shape: "bean", width: 0.32 }, garments: [trousers, wear("white shirt", "top", "fitted", "#f1ece0", { length: 0 }), wear("suit jacket", "outer", "fitted", "#3b4a5c", { length: 0.18 }), wear("shoes", "feet", "fitted", "#2a1c16")] }),
];
const STYLES = Object.keys(BODY_ROWS) as BodyStyle[];
/** how many heads tall each style allows: [grown-ups], [children], [toddlers] */
const HEADS: Record<BodyStyle, [number, number][]> = { lightShadow: [[6.5, 7.9], [5.2, 6.2], [4.2, 5]], retro3d: [[6.2, 8], [5.4, 6.6], [4.1, 5]], halftoneComic: [[6.4, 8.4], [5.4, 6.4], [4.4, 5]], clay: [[3.3, 4.65], [2.6, 3.1], [2, 2.5]], nakshiKantha: [[4, 5.8], [3.2, 4.1], [2.7, 3.3]], rubberHose: [[2.6, 4.1], [2.1, 2.7], [1.9, 2.3]], notebookDoodle: [[2.8, 4], [2.3, 2.9], [2, 2.6]] };
const ACTS: { name: string; seat?: number; a: (b: Body) => Acting }[] = [
  { name: "stand", a: () => acting("idle") }, { name: "point", a: () => acting("point") }, { name: "wave", a: () => acting("wave") }, { name: "sit", seat: 0.26, a: () => acting("idle", "sit", { seat: 0.26 }) },
  ...[0.05, 0.3, 0.55, 0.8].map((k) => ({ name: `walk ${k}`, a: (b: Body) => acting("idle", "stand", { walk: { dist: strideOf(b) * k } }) })),
];
const all = STYLES.flatMap((style) => CAST.map((c) => { const who = whoIs(c.recipe, c), recipe = bodyFor(style, c.recipe, who); return { style, c, who, recipe, body: bodyOf(recipe), name: `${style} ${c.id}` }; }));

ok(`${all.length} bodies: as many heads tall as their style wants`, all.flatMap((q) => { const [lo, hi] = HEADS[q.style][q.who.age === "toddler" ? 2 : q.who.age === "child" ? 1 : 0], v = q.recipe.heads; return !q.recipe.build ? [`${q.name} has no build`] : v < lo || v > hi ? [`${q.name}: ${v.toFixed(2)}, wants ${lo} to ${hi}`] : []; }));
ok("who they are is read right", CAST.flatMap((c) => { const w = whoIs(c.recipe, c), want = c.id === "a toddler" ? "toddler" : c.age === "young" ? "teen" : c.age; return w.age !== want || w.sex !== (c.gender === "female" ? "f" : "m") || !w.person || (/stout/.test(c.id) && w.mass < 0.6) || (/thin/.test(c.id) && w.mass > -0.4) || (/wrestler/.test(c.id) && w.strength < 0.6) || (c.age === "old" && w.stoop < 0.3) ? [`${c.id}: ${JSON.stringify(w)}`] : []; }));
ok("stout is wider than thin, a child smaller than a grown-up, in every style", STYLES.flatMap((s) => { const g = (id: string) => all.find((q) => q.style === s && q.c.id === id)!.body, wide = (b: Body) => Math.max(b.girth(0.3).rx, b.girth(0.6).rx) / b.H; return [...(wide(g("a stout man")) < wide(g("a thin man")) * 1.3 ? [`${s}: stout ${wide(g("a stout man")).toFixed(3)}, thin ${wide(g("a thin man")).toFixed(3)}`] : []), ...(g("boy").H > g("man").H * 0.8 || g("a toddler").H >= g("girl").H ? [`${s}: sizes`] : [])]; }));

// ───── moving: bones keep their length, nothing sinks, nothing is not a number, no skin through cloth ─────
const skinOf = (p: Part) => (p.what === "body" || p.what === "limb") && p.layer === 0;
/** how far down a limb its cloth goes: 0 none .. 1 the ankle or wrist */
function covered(b: Body, id: string, leg: boolean): number {
  const l = b.limbs.find((q) => q.id === id)!; let t = 0;
  for (const p of b.parts) if (p.of?.list === "garments" && p.shape.kind === "loft") for (const r of p.shape.rings) { const m = /^(leg\d|arm\d)\.(\d)$/.exec(r.bone); if (m && m[1] === id && p.what !== "worn") t = Math.max(t, (Number(m[2]) + r.y / l.seg[Number(m[2])]) / 2); const k = /^k(\d)$/.exec(r.bone); if (leg && k && !r.arc) t = Math.max(t, (Number(k[1]) + r.y / (b.skirt.len / 4)) / 4); }
  return t;
}
/** (the shin of a lifted heel looks out under a hem, as it does in life: skirts are asked for a little less of the leg) */
function throughCloth(f: Frame, name: string): string[] {
  const b = f.body, wrong: string[] = [];
  for (const v of [viewOf(f), { yaw: 0 }, { yaw: 90 }, { yaw: 180 }]) {
    const pieces = groupsOf(f, v).flatMap((g) => g.pieces.filter((p) => !p.behind));
    for (const p of b.parts) {
      if (!skinOf(p) || p.shape.kind !== "loft") continue;
      const leg = /^leg/.test(p.group), limb = b.limbs.find((l) => l.id === p.group), to = limb ? covered(b, p.group, leg) - (!leg ? 0.06 : f.hem && b.parts.some((q) => q.shape.kind === "loft" && q.shape.rings.some((r) => /^k/.test(r.bone))) ? 0.16 : 0.09) : 0; let n = 0, seen = 0;
      for (const r of p.shape.rings) {
        const m = /\.(\d)$/.exec(r.bone), t = m && limb ? (Number(m[1]) + r.y / limb.seg[Number(m[1])]) / 2 : -1;
        if (m ? t > to || t < 0.04 : r.bone !== "s0" && r.bone !== "s1") continue;
        // the topmost thing at a point of covered skin is never that skin
        for (const q of ringPoints({ ...r, rx: r.rx * 0.97, rz: r.rz * 0.97 }, 12)) { const s = project(at(f.bones[r.bone], q), v); seen++; for (let i = pieces.length - 1; i >= 0; i--) if (covers(pieces[i], s.x, s.y)) { if (pieces[i].part.id === p.id) n++; break; } }
      }
      // (a point or two of two hundred is the corner between two rings, thinner than a line)
      if (n > 2) wrong.push(`${name}, turned ${Math.round(v.yaw)}: ${p.id} bare at ${n} of ${seen} points`);
    }
  }
  return wrong;
}
{ const nan: string[] = [], bones: string[] = [], low: string[] = [], skin: string[] = [], face: string[] = []; let frames = 0; const t0 = Date.now();
  for (const q of all) for (const act of ACTS) {
    const f = solve(q.body, act.a(q.body), 0.7), n = `${q.name} ${act.name}`; frames++;
    if (Object.values(f.bones).some((x) => [...x.p, ...x.x, ...x.y, ...x.z].some((v) => !Number.isFinite(v)))) { nan.push(n); continue; }
    for (const l of f.limbs) l.limb.seg.forEach((s, i) => { const d = Math.hypot(...[0, 1, 2].map((k) => l.points[i + 1][k] - l.points[i][k])); if (Math.abs(d / s - 1) > Math.max(q.recipe.build!.soft ? 0.06 : 0.035, q.recipe.build!.stretch < 1.2 ? q.recipe.build!.stretch - 0.995 : 0)) bones.push(`${n} ${l.limb.id}.${i}: ${(d / s).toFixed(3)} of its length`); });
    const under = boundsOf(groupsOf(f, { yaw: 60 })).y1 - (act.seat ?? 0); if (under > 0.05 * q.body.H || (!act.seat && under < -0.03 * q.body.H)) low.push(`${n}: ${under.toFixed(3)}`);
    skin.push(...throughCloth(f, n)); if (act.name === "stand") { const h = hiddenFace(f); if (h.length) face.push(`${n}: ${h[0].what} behind ${h[0].by}`); }
  }
  ok(`${frames} frames of real numbers`, nan); ok("a bone keeps its length", bones); ok("feet on the ground, nobody sinks or floats", low); ok("no skin through cloth, from the front, the side, behind and as it is filmed", skin); ok("every face shows", face);
  const ms = (Date.now() - t0) / frames; ok(`fast enough (${ms.toFixed(1)} ms a frame, all of it)`, ms > 60 ? [`${ms}`] : []); }

// ───── hands touch what they mean, joints stay inside their limits, limbs keep their length ─────
const POSE = (n: number[], f: number[], more: Partial<Pose> = {}): Partial<Acting> => ({ pose: { ...acting("idle").pose!, armN: n as [number, number], armF: f as [number, number], ...more } });
type Said = { name: string; a: (b: Body) => Acting; /** what each hand touches */ wants: string[]; /** no hand before the face */ clear?: boolean };
const cup = { hold: [{ what: "cup", size: 0.08 }] }, phone = [{ what: "phone", size: 0.09 }];
const TOUCHING: Said[] = [
  { name: "think", a: () => acting("think"), wants: ["chin", "prop"], clear: true }, { name: "drink", a: () => acting("drink", "stand", cup), wants: ["drink"] },
  { name: "call", a: () => acting("idle", "stand", { hold: phone, reach: [{ by: 0, to: [0, 1, 0], ear: true }] }), wants: ["ear"], clear: true }, { name: "hips", a: () => acting("handsHips"), wants: ["hipR", "hipL"], clear: true },
  { name: "arms folded", a: () => acting("armsCrossed"), wants: ["fold", "fold"], clear: true }, { name: "pray", a: () => acting("idle", "stand", POSE([22, 150], [30, 148], { head: 6 })), wants: ["join", "join"], clear: true },
  { name: "facepalm", a: () => acting("facepalm"), wants: ["brow"] }, { name: "cry", a: () => acting("cry", "stand", { mood: "sad" }), wants: ["weep", "weep"] },
  { name: "salaam", a: () => acting("idle", "stand", POSE([-20, 123], [-6, 4])), wants: ["heart"], clear: true }, { name: "adab", a: () => acting("idle", "stand", POSE([100, 219], [-6, 4])), wants: ["salute"] },
  { name: "sit", a: () => acting("idle", "sit", { seat: 0.26 }), wants: ["lap", "lap"], clear: true }, { name: "cover the mouth", a: () => acting("idle", "stand", { touches: [{ hand: 0, to: "mouth" }] }), wants: ["mouth"] },
];
const limitsOf = (f: Frame, n: string): string[] => { const b = f.body, L = b.limits!, out: string[] = []; for (const q of f.limbs) { if (q.points.length !== 3) continue; const arm = q.limb.use === "arm", most = arm ? L.elbow[1] : L.knee[1], v = bentBy(q.points); if (v > most + 1) out.push(`${n}: ${q.limb.id} bent ${v.toFixed(0)}, may ${most}`);
    const up: P3 = [0, 1, 2].map((k) => q.points[1][k] - q.points[0][k]) as P3, l = Math.hypot(...up), j = jointOf([up[0] / l, up[1] / l, up[2] / l], f.bones[arm ? `s${b.spine.n - 1}` : "s0"]), [hi, lo] = arm ? [L.shoulderF[1], L.shoulderB[1]] : [L.hipF[1], L.hipB[1]]; if (j.up > hi + 1.5 && j.back < 1) out.push(`${n}: ${q.limb.id} up ${j.up.toFixed(0)}, may ${hi}`); if (arm && j.back > lo + 1.5) out.push(`${n}: ${q.limb.id} back ${j.back.toFixed(0)}, may ${lo}`); } return out; };
const lengths = (f: Frame, n: string): string[] => f.limbs.flatMap((l) => l.limb.seg.flatMap((s, i) => { const d = Math.hypot(...[0, 1, 2].map((k) => l.points[i + 1][k] - l.points[i][k])) / s; return d < 0.995 || d > f.body.recipe.build!.stretch + 0.005 ? [`${n} ${l.limb.id}.${i}: ${d.toFixed(3)} of its length`] : []; }));
{ const miss: string[] = [], joint: string[] = [], long: string[] = [], hidden: string[] = [], palms: string[] = []; let far = 0, count = 0;
  for (const q of all) for (const t of TOUCHING) { const f = solve(q.body, t.a(q.body), 0.7), n = `${q.name} ${t.name}`, got = f.touched ?? [];
    for (const w of new Set(t.wants)) if (got.filter((g) => g.name === w).length < t.wants.filter((x) => x === w).length) miss.push(`${n}: no hand at ${w}`);
    for (const g of got) { count++; far = Math.max(far, g.miss / q.body.H); if (g.miss > 0.02 * q.body.H) miss.push(`${n}: ${g.name} missed by ${(g.miss / q.body.H).toFixed(3)}`); }
    joint.push(...limitsOf(f, n)); long.push(...lengths(f, n)); if (t.clear) { const h = hiddenFace(f).filter((x) => /arm|hand/.test(x.by)); if (h.length) hidden.push(`${n}: ${h[0].what} behind ${h[0].by}`); }
    if (t.name === "sit") for (const g of got) if (g.name === "lap") { const m = markAt(f, g.hand ? "palmL" : "palmR")!; if (m.n[1] > -0.5) palms.push(`${n}: palm ${m.n.map((v) => v.toFixed(2)).join()}`); } }
  ok(`${count} contacts within .02 of the body's height (the worst ${far.toFixed(4)})`, miss); ok("joints inside their limits", joint); ok("limbs keep their length, and stretch no more than their style lets them", long); ok("no hand over eyes, nose or mouth", hidden); ok("hands in the lap lie palm down", palms); }
/** arms too short to get past the middle of their own head when they go up beside it (a toddler in a big-headed style): then above the shoulder is as high as it gets */
const short = (f: Frame): boolean => { const l = f.limbs.find((q) => q.limb.use === "arm")!, L = l.limb.seg[0] + l.limb.seg[1], out = Math.max(0, f.body.head.rx - Math.abs(l.points[0][0] - f.bones.head.p[0])); return L * L - out * out < (f.joints.head.at[1] - l.points[0][1]) ** 2; };
// carried by water, air, a rope or a wall
{ const wrong: string[] = [], joint: string[] = [], long: string[] = [], say = (n: string, s: WorldSupport, more: Omit<WorldBlock, "supports"> = {}) => ({ n, w: { ...more, supports: [s] } as WorldBlock }), water = { medium: { base: MEDIUMS.water } }, still = { pitch: 0 };
  const FREE = [say("swim", { who: "a", t: 0, by: "medium", turn: { pitch: 80 }, move: "stroke" }, water), say("float", { who: "a", t: 0, by: "medium", turn: still, move: "still" }, { medium: { base: MEDIUMS.vacuum } }), say("fall", { who: "a", t: 0, by: "none", turn: still, move: "still", path: [{ t: 0, at: [0, 6, 0] }] }),
    say("climb", { who: "a", t: 0, by: "hands+feet", on: "c", turn: still, move: "climb" }, { surfaces: [{ id: "c", kind: "wall", mat: "stone", grip: 0.9, angle: 85, A: 6 }] as never }), say("hang", { who: "a", t: 0, by: "hands", on: "r", turn: still, move: "still" }, { surfaces: [{ id: "r", kind: "rope", mat: "cloth", grip: 1, at: [0, 4, 0], angle: 0, L: 6 }] as never }), say("crawl", { who: "a", t: 0, by: "knees", turn: { pitch: 82 }, move: "crawl" })];
  let holds = 0; for (const q of all) for (const { n: name, w } of FREE) for (const sec of [0.4, 1.7, 3.1]) { const n = `${q.name} ${name} ${sec}`, now = worldAt(w, { sec, dur: 5 }).supports.a; if (!now?.free) { wrong.push(`${n}: the world does not carry them`); continue; }
    const f = solve(q.body, { post: "free", free: freeOf(now as never, q.body.H) }, sec), up = f.bones.s1.y[1]; if (Object.values(f.bones).some((x) => [...x.p, ...x.x, ...x.y, ...x.z].some((v) => !Number.isFinite(v)))) wrong.push(`${n}: not a number`);
    if (name === "swim" && Math.abs(up) > 0.55) wrong.push(`${n}: swims upright`); if (name === "hang" && f.joints.graspers[0].at[1] < (short(f) ? f.limbs.find((l) => l.limb.use === "arm")!.points[0][1] + 0.05 * q.body.H : f.joints.head.at[1])) wrong.push(`${n}: hands below the head`);
    for (const g of f.touched ?? []) { holds++; if (g.miss > 0.02 * q.body.H) wrong.push(`${n}: ${g.name} missed by ${(g.miss / q.body.H).toFixed(3)}`); } joint.push(...limitsOf({ ...f, limbs: f.limbs.filter((l) => l.limb.use === "leg") }, n)); long.push(...lengths(f, n)); }
  ok(`carried bodies: turned as a whole, ${holds} hands and feet on what they hold`, wrong); ok("carried bodies: knees and hips inside their limits", joint); ok("carried bodies: limbs keep their length", long); }
// ───── clothes: shorts and trousers are two legs whatever their wearer does, a T-shirt is no blanket, a skirt is one cloth on the thighs ─────
{ const tee = (length: number, what = "t-shirt") => wear(what, "top", "loose", "#f1f1ec", { length, flare: 0.3 }), low = (what: string, shape: string, length: number) => wear(what, "bottom", shape, "#e0862e", { length, flare: 0.5 }), jacket = wear("open jacket", "outer", "loose", "#3a6fb5", { length: 0.3 });
  const LEGS = [[tee(0.4), low("board shorts", "loose", 0.42), jacket], [tee(0.12, "football shirt"), low("shorts", "flared", 0.4)], [tee(0.3, "long-sleeved shirt"), low("trousers", "fitted", 0.95)], [tee(0.3, "hoodie"), low("swim trunks", "flared", 0.35)], [tee(0.2, "শার্ট"), low("হাফপ্যান্ট", "wrap", 0.4)], [tee(0, "vest"), low("bottoms", "flared", 0.5)]];
  const SKIRTS = [[tee(0, "blouse"), low("school skirt", "flared", 0.5)], sari("#c8443c", "#e0a32e"), [tee(0, "vest"), lungi], [wear("salwar trousers", "bottom", "loose", "#efe7d6", { length: 0.93 }), wear("kameez", "top", "flared", "#7b55a0", { length: 0.6, flare: 0.35 })], [wear("panjabi", "top", "loose", "#d8c9a0", { length: 0.5 }), lungi], [tee(0, "vest"), low("লুঙ্গি", "loose", 0.88)]];
  const carried = (w: object, more: object = {}) => (b: Body): Acting => ({ post: "free", free: freeOf(worldAt({ ...more, supports: [{ who: "a", t: 0, ...w }] } as never, { sec: 0.4, dur: 5 }).supports.a as never, b.H) }), I = acting("idle").pose!, leaning = { ...I, lean: 38, legN: [35, 20], legF: [-25, -30] } as Pose, knee = { ...I, legN: [84, 2], legF: [6, -86], hip: 128 } as Pose;
  const POSES: [string, (b: Body) => Acting][] = [["stand", () => acting("idle")], ["lean", () => acting("idle", "stand", { pose: leaning })], ["run", (b) => acting("idle", "stand", { walk: { dist: strideOf(b) * 0.05, run: true } })], ["seat", () => acting("idle", "sit", { seat: 0.26 })], ["ground", () => acting("idle", "ground")], ["kneel", () => acting("idle", "stand", { pose: knee })], ["ride", () => acting("idle", "ride", { seat: 0.4 })], ["lie", () => acting("sleep", "lie")], ["swim", carried({ by: "medium", turn: { pitch: 80 }, move: "stroke" }, { medium: { base: MEDIUMS.water } })]];
  const bodies = (list: object[][], style: BodyStyle) => list.flatMap((g, i) => [0.24, 0.5].map((width) => { const c = P(`dress${i}`, "adult", i % 2 ? "female" : "male", { height: 1, heads: 4.4, torso: { shape: "bean", width }, garments: g }); return { n: `${style} ${(g as { what: string }[]).map((x) => x.what).join(" + ")} ${width}`, b: bodyOf(bodyFor(style, c.recipe, whoIs(c.recipe, c))) }; }));
  const seg = (p: P3, a: P3, c: P3): number => { const d = [0, 1, 2].map((k) => c[k] - a[k]), t = Math.max(0, Math.min(1, [0, 1, 2].reduce((m, k) => m + (p[k] - a[k]) * d[k], 0) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1))); return Math.hypot(...[0, 1, 2].map((k) => p[k] - a[k] - d[k] * t)); }, legsOf = (f: Frame) => f.limbs.filter((l) => l.limb.use === "leg");
  const two: string[] = [], one: string[] = [], look = { tint: (c: string) => c, finish: (g: unknown) => g, material: () => new THREE.MeshBasicMaterial() } as unknown as Look3, CUT = { clay: clayCut, retro3d: retroCut }; let far = 0, off = 0, n = 0, laps = 0;
  for (const style of STYLES) for (const { n: who, b } of bodies(LEGS, style)) {
    const cloth = b.parts.filter((p) => p.shape.kind === "loft" && p.of?.list === "garments"), legs = cloth.filter((p) => p.what === "leg-cloth"); if (new Set(legs.map((p) => p.group)).size !== 2) two.push(`${who}: not two legs`);
    if (cloth.some((p) => (p.shape as { rings: { bone: string }[] }).rings.some((r) => /^k\d/.test(r.bone)))) two.push(`${who}: something hangs like a skirt`); if (style in CUT && lap3(b, look, 1, layered(b, CUT[style as "clay"](b)))) two.push(`${who}: a blanket on the lap`);
    for (const [pose, a] of POSES) { const f = solve(b, a(b), 0.7); for (const p of legs) { const l = legsOf(f).find((q) => q.limb.id === p.group)!; for (const r of (p.shape as { rings: Parameters<typeof ringPoints>[0][] }).rings) { if (!/^leg/.test(r.bone)) continue; for (const q of ringPoints(r, 12)) { const w = at(f.bones[r.bone], q), d = (Math.min(seg(w, l.points[0], l.points[1]), seg(w, l.points[1], l.points[2])) - l.limb.r0) / b.H; n++; far = Math.max(far, d); if (d > 0.035) { two.push(`${who} ${pose}: cloth ${d.toFixed(3)} off its leg`); break; } } } } }
  }
  for (const style of ["clay", "retro3d"] as const) for (const { n: who, b } of bodies(SKIRTS, style)) { const lap = lap3(b, look, 1, layered(b, CUT[style](b))); if (!lap) { one.push(`${who}: no cloth for the lap`); continue; }
    for (const [pose, a] of POSES) { const f = solve(b, a(b), 0.7), way = sits(f); if (!way) continue; laps++; lap.set(f, way); const P0 = lap.mesh.geometry.getAttribute("position"), L = legsOf(f), up = f.bones.s0.p, G = b.girth(0.03), floor = way === "seat" ? -Infinity : 0; let worst = 0, sunk = 0;
      for (let i = 0; i < P0.count; i++) { const w: P3 = [P0.getX(i), P0.getY(i), P0.getZ(i)], flat = (p: P3): P3 => [p[0], 0, p[2]], d = Math.min(...L.flatMap((l) => [0, 1].map((k) => seg(flat(w), flat(l.points[k]), flat(l.points[k + 1])))), seg(flat(w), flat(L[0].points[1]), flat(L[1].points[1])), Math.hypot(w[0] - up[0], w[2] - up[2]) - Math.max(G.rx, G.rz) + L[0].limb.r0); worst = Math.max(worst, (d - L[0].limb.r0) / b.H); sunk = Math.max(sunk, (floor - w[1]) / b.H); }
      off = Math.max(off, worst); if (worst > (/panjabi/.test(who) ? 0.115 : 0.1) /* (two layers) */) one.push(`${who} ${pose}: the cloth stands ${worst.toFixed(3)} off the legs, a tent`); if (sunk > 0.012) one.push(`${who} ${pose}: ${sunk.toFixed(3)} through the ground`); }
  }
  ok(`shorts and trousers are two legs in ${POSES.length} postures, no shirt hangs over them (${n} points, the farthest ${far.toFixed(3)} off its leg)`, [...new Set(two)]); ok(`skirts, saris, lungis, kameez: one cloth on the thighs, never a tent, never through the ground (${laps} laps, the farthest ${off.toFixed(3)} off)`, one); }
// out of reach: chest, back, a step; and the change from one pose to the next never leaps
{ const wrong: string[] = [], leaps: string[] = [], K = 24; for (const q of all) { const arm = q.body.limbs.find((l) => l.use === "arm")!, A = arm.seg[0] + arm.seg[1], root = solve(q.body, acting("give")).limbs.find((l) => l.limb.id === arm.id)!.points[0], to: P3 = [root[0], root[1] - 0.05 * q.body.H, root[2] + A * 1.05 + 0.2 * q.body.H], f = solve(q.body, acting("give", "stand", { reach: [{ by: 0, to }] })), g = f.touched?.find((x) => x.name === "reach"); if (!g || g.miss > 0.02 * q.body.H) wrong.push(`${q.name}: .2 of a height too far, missed by ${((g?.miss ?? 9) / q.body.H).toFixed(3)}`); wrong.push(...lengths(f, q.name));
    for (const [x, y] of [["idle", "think"], ["handsHips", "think"], ["idle", "drink"], ["armsCrossed", "idle"], ["cry", "handsHips"]] as const) { const P = acting(x).pose!, Q = acting(y).pose!; let had: P3 | null = null; for (let i = 0; i <= K; i++) { const u = i / K, e = u * u * (3 - 2 * u), m = (r: readonly number[], t: readonly number[]) => [r[0] + (t[0] - r[0]) * e, r[1] + (t[1] - r[1]) * e] as [number, number], h = solve(q.body, { pose: { ...P, armN: m(P.armN, Q.armN), armF: m(P.armF, Q.armF) }, life: { x: 0, z: 0, dip: 0, roll: 0, turn: 0, front: 0, strike: { from: P, to: Q, k: u, e } } }, 0.7).joints.graspers[0].at; if (had) { const d = Math.hypot(h[0] - had[0], h[1] - had[1], h[2] - had[2]) / q.body.H; if (d > 0.12) { leaps.push(`${q.name} ${x} to ${y}: ${d.toFixed(2)} at ${u.toFixed(2)}`); break; } } had = h; } } }
  ok("what is a little out of reach is reached: chest, back, a step", wrong); ok("no hand leaps on its way from pose to pose", leaps); }
// ───── together, through the stage: a bicycle and a motorbike, a hug, a thing from hand to hand, down on the heels ─────
{ const N = CAST.length, near = (who: string, x: number, face: number, o: object = {}) => ({ [who]: [{ t: 0, at: `@${x},1610`, pose: "stand", face, by: "cut", mood: "neutral", ...o }] }), id = (i: number) => `p${i % N}`;
  const to = (who: string, target: string, t: number, more: object = {}) => [{ t, d: 0.16, who, do: "reach", target, amount: 0, ...more }, { t: t + 0.16, d: 0.4, who, do: "hold", target, amount: 0, ...more }], ride = (v: string, a: string, b: string) => ({ actors: { [a]: [{ t: 0, at: `@500,1400:on.${v}.drive`, pose: "sit", face: 1, by: "cut", mood: "neutral" }], [b]: [{ t: 0, at: `@500,1400:on.${v}.ride`, pose: "sit", face: 1, by: "cut", mood: "neutral" }] }, travel: { carrier: v, through: ["village"], speed: 420, view: "side", dir: 1, light: "day", traffic: 0, told: true, id: v, cx: 500, driver: a, riders: [a, b] } });
  const every = CAST.flatMap((c, i) => [{ n: "cycle", a: i, b: i + 1, ...ride("cycle", id(i), id(i + 1)) }, /* (no child at the bars of a motorbike) */ ...[i].filter(() => c.recipe.height > 0.8).map(() => ({ n: "motorbike", a: i, b: i + 5, ...ride("motorbike", id(i), id(i + 5)) })),
    { n: "hug", a: i, b: i + 1, actors: { ...near(id(i), 400, 1), ...near(id(i + 1), 700, -1) }, steps: [...to(id(i), `${id(i + 1)}.back`, 0.2, { part: "graspers" }), ...to(id(i + 1), `${id(i)}.back`, 0.2, { part: "graspers" })] },
    { n: "give", a: i, b: i + 1, actors: { ...near(id(i), 420, 1, { hold: "cup" }), ...near(id(i + 1), 680, -1) }, steps: [...to(id(i), `${id(i + 1)}.front`, 0.2), ...to(id(i + 1), `${id(i)}.hand`, 0.24)], actions: [{ t: 0.5, kind: "give", who: id(i), to: id(i + 1), thing: "cup" }] },
    { n: "squat", a: i, b: i, actors: near(id(i), 540, 1, { pose: "crouch" }) }]);
  const wrong: Record<string, string[]> = { ride: [], hug: [], give: [], squat: [], inside: [] }; let looks = 0;
  for (const style of STYLES) for (let part = 0; part < every.length; part += 15) { const deeds = every.slice(part, part + 15), t = SceneTimelineSchema.parse({ template: style, gen: 2, language: "en", fps: 30, title: "t", things: [{ id: "cup", what: "a cup", height: 0.2, parts: [] }], characters: CAST.map((c, i) => ({ id: id(i), name: c.id, skin: "#c68e64", hair: "short", hairColor: "#111", top: "shirt", topColor: "#3f6fb5", bottom: "pants", bottomColor: "#333", outer: null, extras: [], build: "average", voice: "", age: c.age, gender: c.gender, recipe: c.recipe })),
      scenes: deeds.map(() => ({ voiceover: "", speaker: "", narrated: false, audioDurationSec: 2.5, durationSec: 3 })), staging: { seed: 41, sets: deeds.map(() => ({ place: "outdoor", light: "day", wall: "#cfe0d0", floor: "#b98a5e", backdrop: "village", pieces: [] })), shots: deeds.map(({ n: _n, a: _a, b: _b, ...d }, i) => ({ set: i, cam: [{ t: 0, size: "wide", lens: { setup: "wide-front", why: "talk", frame: Object.keys(d.actors), yaw: 0, pitch: 0, fov: 30, share: 0.42 } }], ...d })) } }), dur = computeTimelineMeta(t, null).sceneFrames;
    deeds.forEach((d, i) => { if (d.n === "hug" && (style === "clay" || style === "retro3d")) return; /* (two modelled bodies are brought together as solids, stage3d/touch3.ts) */ const n = `${style} ${CAST[d.a % N].id}${d.a === d.b ? "" : ` and ${CAST[d.b % N].id}`} ${d.n}`, rides = d.n === "cycle" || d.n === "motorbike";
      for (const f of rides ? [2, 7, 12, 17] : d.n === "squat" ? [40] : [Math.round(dur[i] * 0.46)]) { const l = standing(t, i, f); looks++;
        for (const q of l) { const H = q.body.H;
          for (const g of q.f.touched ?? []) if (!/lap/.test(g.name) && rides && g.miss > 0.02 * H) wrong[rides ? "ride" : d.n].push(`${n}: ${g.name} of ${q.who} missed by ${(g.miss / H).toFixed(3)}`);
          if (rides && q.a.ride) for (const x of q.f.limbs.filter((v) => v.limb.use === "leg" && v.points.length === 3)) { const L = x.limb.seg[0] + x.limb.seg[1], e = x.points[2], h = x.points[0], far = Math.hypot(e[0] - h[0], e[1] - h[1], e[2] - h[2]) / L; if (far > 1.04) wrong.ride.push(`${n}: ${q.who} stretches a leg to ${far.toFixed(2)}`); if (bentBy(x.points) > q.body.limits!.knee[1] + 1) wrong.ride.push(`${n}: ${q.who} bends a knee by ${bentBy(x.points).toFixed(0)}`); }
          if (d.n === "squat") { const hip = q.f.bones.s0.p[1] / H, sole = Math.min(...q.f.limbs.filter((v) => v.limb.use === "leg").map((v) => v.points[v.points.length - 1][1] - v.limb.stand[1])) / H; if (hip > 0.36 || Math.abs(sole) > 0.02) wrong.squat.push(`${n}: hips at ${hip.toFixed(2)}, soles at ${sole.toFixed(3)}`); wrong.squat.push(...limitsOf({ ...q.f, limbs: q.f.limbs.filter((v) => v.limb.use === "leg") }, n)); } }
        if (d.n === "hug" || d.n === "give") { const [p, q] = l; if (!p || !q) { wrong[d.n].push(`${n}: somebody is missing`); continue; } if (d.n === "give" && [p, q].some((v) => v.miss === undefined || v.miss > 0.03)) wrong.give.push(`${n}: hands ${[p, q].map((v) => v.miss?.toFixed(3) ?? "not sent").join(" and ")} off`);
          const heads = [p, q].map((v) => { const h = project(v.f.joints.head.at, viewOf(v.f)); return { x: v.a.x + h.x * v.px * v.a.face, y: v.a.y + h.y * v.px, r: v.body.head.rx * v.px }; }), gap = Math.hypot(heads[0].x - heads[1].x, heads[0].y - heads[1].y) / (heads[0].r + heads[1].r); if (gap < (d.n === "hug" ? 0.7 : 1)) wrong.inside.push(`${n}: heads ${gap.toFixed(2)} of their widths apart`);
          if (d.n === "hug") { const far = Math.abs(p.a.x - q.a.x) / Math.min(p.body.H * p.px, q.body.H * q.px); for (const [v, o] of [[p, q], [q, p]]) { const s = Math.sign(o.a.x - v.a.x) || 1, on = v.f.limbs.filter((k) => k.limb.use === "arm").map((k) => (v.a.x + project(k.points[2], viewOf(v.f)).x * v.px * v.a.face - (o.a.x - s * o.body.girth(0.5).rx * o.px)) * s / (v.body.H * v.px)); if (Math.min(...on) < -0.035) wrong.hug.push(`${n}: a hand of ${v.who} is ${(-Math.min(...on)).toFixed(3)} short of ${o.who}`); } if (far > 0.62) wrong.hug.push(`${n}: they stand ${far.toFixed(2)} apart`); } } } }); }
  ok(`${looks} looks at people together: feet on the pedals and pegs, hands on the bars`, wrong.ride); ok("a hug is a hug: chest to chest, hands on the back", wrong.hug); ok("hands meet as a thing goes over", wrong.give); ok("down on the heels, soles on the ground", wrong.squat); ok("nobody's head inside another one's", wrong.inside); }
// a hem in a full stride is no bell
ok("a sari or lungi in a stride is no wide bell", all.filter((q) => /^(woman|grandmother|a stout man)$/.test(q.c.id)).flatMap((q) => [0.05, 0.3, 0.55, 0.8].flatMap((k) => { const f = solve(q.body, acting("idle", "stand", { walk: { dist: strideOf(q.body) * k } }), 0.7), z = f.limbs.filter((l) => l.limb.use === "leg").flatMap((l) => l.points.map((v) => v[2])), legs = Math.max(...z) - Math.min(...z), hem = Math.max(...(f.hem ?? []).map((h) => h.z)) * 2, own = Math.max(q.body.girth(0.05).rz, q.body.girth(0.05).rx) * 2; return hem > Math.max(own * 1.15, legs + 0.16 * q.body.H) ? [`${q.name} ${k}: ${hem.toFixed(2)} wide over a step of ${legs.toFixed(2)}`] : []; })));

// ───── marks lie on the skin; meshes can be made ─────
ok("marks are on the body and point out of it", all.flatMap((q) => { const f = solve(q.body), m = q.body.marks, out: string[] = [], names = Object.keys(m); if (names.length !== 25) out.push(`${q.name}: ${names.length} marks`);
  for (const [k, x] of Object.entries(m)) { const b = f.bones[x!.bone]; if (!b) { out.push(`${q.name} ${k}: no bone ${x!.bone}`); continue; } if (Math.abs(Math.hypot(...x!.n) - 1) > 0.02) out.push(`${q.name} ${k}: not a direction`); const p = at(b, x!.at); if (/L$/.test(k) && p[0] < 0) out.push(`${q.name} ${k} is on the right`); if (/R$/.test(k) && p[0] > 0) out.push(`${q.name} ${k} is on the left`); }
  const palm = m.palmR && f.bones[m.palmR.bone]; if (palm && at({ ...palm, p: [0, 0, 0] }, m.palmR!.n)[0] < 0.4) out.push(`${q.name}: the right palm looks away from the body`); return out; }));
ok("every part becomes a mesh", all.filter((q) => ["clay", "retro3d"].includes(q.style)).flatMap((q) => q.body.parts.flatMap((p) => (meshOf(p).local.some((v) => !Number.isFinite(v)) ? [`${q.name} ${p.id}`] : []))));

// ───── the seam: old reels, animals, the same object every time, the hired driver ─────
{ const characters = CAST.map((c) => ({ id: c.id, name: c.id, age: c.age, gender: c.gender, recipe: c.recipe })) as unknown as Character[], wrong: string[] = [];
  const plain = recipesOf({ characters }), old = recipesOf({ characters, template: "clay" }), neu = recipesOf({ characters, template: "clay", gen: 2 });
  for (const c of characters) { if (old.get(c.id) !== plain.get(c.id) || old.get(c.id)!.build) wrong.push(`${c.id}: an older reel was folded`); if (!neu.get(c.id)!.build) wrong.push(`${c.id}: a new reel was not`); if (neu.get(c.id) !== recipesOf({ characters, template: "clay", gen: 2 }).get(c.id)) wrong.push(`${c.id}: another object the second time`); if (c.recipe!.build) wrong.push(`${c.id}: the stored recipe was changed`); }
  if (recipesOf({ characters, template: "retro3d", gen: 2 }).get("man")!.build!.style !== "retro3d") wrong.push("two styles share one body"); if (recipesOf({ characters, template: "somethingElse", gen: 2 }).get("man")!.build) wrong.push("a style without a row was folded");
  const t = { characters, things: [], template: "lightShadow", gen: 2 } as unknown as Parameters<typeof recipeFor>[0]; for (const who of [DRIVER, "somebody"]) if (!recipeFor(t, who)?.build) wrong.push(`${who} has an old body in a new reel`); if (recipeFor({ ...t, gen: undefined }, DRIVER)?.build) wrong.push("the driver of an older reel was folded");
  ok("one seam: older reels keep their bodies, new ones get the style's", wrong); }
ok("animals, spirits, robots and things keep their own bodies", [...SAMPLE_CAST.filter((c) => !["blacksmith", "granny", "detective", "king", "astronaut"].includes(c.id)).map((c) => ({ id: c.id, r: c.recipe })), ...["tiger", "cow", "ghost", "robot", "snake", "duck", "dragon", "mermaid", "teapot"].flatMap((id) => { const r = creatureRecipe(id, 3); return r ? [{ id, r }] : []; })].flatMap(({ id, r }) => STYLES.flatMap((s) => (bodyFor(s, r, whoIs(r)) !== r ? [`${s} ${id}${isHuman(r) ? " taken for a person" : ""}`] : []))));

// ───── what the designer is asked for, and telling people apart as a style draws them ─────
{ const wrong: string[] = []; for (const age of ["child", "adult", "old"]) for (const gender of ["male", "female"]) for (const mass of [-0.7, 0, 0.4, 0.8]) for (const strength of [0.2, 0.9]) for (const stoop of [0, 0.5]) {
    const r = readRecipe(withBody({ seed: 3, height: TALL[age as "adult"][gender === "female" ? 1 : 0], body: { age, sex: gender, mass, strength, stoop } }, { age, gender })), w = whoIs(repairRecipe(r!).recipe, { age, gender }), n = `${age} ${gender} mass ${mass} strength ${strength} stoop ${stoop}`;
    if (w.age !== age) wrong.push(`${n}: ${w.age}`); if (strength < 0.5 && Math.abs(w.mass - mass) > 0.2) wrong.push(`${n}: mass reads ${w.mass.toFixed(2)}`); if (age !== "child" && w.strength > 0.6 !== strength > 0.6) wrong.push(`${n}: strength reads ${w.strength.toFixed(2)}`); if (Math.abs(w.stoop - Math.max(stoop, age === "old" ? 0.32 : 0)) > 0.16) wrong.push(`${n}: stoop reads ${w.stoop.toFixed(2)}`); }
  ok("age, sex, mass, strength and stoop come back as they were said", wrong);
  const before = { seed: 3, heads: 5.1, torso: { shape: "ball", width: 0.5 } }; ok("an older answer, with heads and widths, is read as it stands", withBody(before) !== before || readRecipe(withBody(before))!.heads !== 5.1 ? ["changed"] : []); }
{ const wrong: string[] = [], pushed: string[] = []; for (const style of STYLES) {
    wrong.push(...tooAlike([...castApart(CAST, { style })].map(([id, v]) => ({ id, recipe: v.recipe, ...CAST.map(({ age, gender, id: q }) => ({ age, gender, q })).find((c) => c.q === id)! })), style).map((a) => `${style}: ${a.a} and ${a.b} (${a.difference.traits.join()}, ${a.difference.overlap?.toFixed(2)})`));
    // four of the same man: told apart by small steps, and still ordinary men
    const same = Array.from({ length: 4 }, (_, i) => ({ id: `p${i}`, age: "adult", gender: "male", recipe: readRecipe({ seed: i + 1, garments: [wear("shirt", "top", "fitted", "#c8443c"), trousers] })! })), done = [...castApart(same, { style })].map(([id, v]) => ({ id, age: "adult", gender: "male", recipe: v.recipe }));
    wrong.push(...tooAlike(done, style).map((a) => `${style}: twins ${a.a} and ${a.b} (${a.difference.traits.join()}, ${a.difference.overlap?.toFixed(2)})`)); for (const d of done) { const w = whoIs(d.recipe, d); if (Math.abs(w.mass) > 0.85 || d.recipe.height < 0.78 || d.recipe.height > 1.16) pushed.push(`${style} ${d.id}: mass ${w.mass.toFixed(2)}, ${d.recipe.height.toFixed(2)} tall`); } }
  ok("a cast is told apart in every style", wrong); ok("and nobody is made a caricature for it", pushed); }
ok("a folded body is never repaired", CAST.flatMap((c) => { const f = bodyFor("retro3d", c.recipe, whoIs(c.recipe, c)); return repairRecipe(f).recipe !== f ? [c.id] : []; }));
console.log(bad ? `\n${bad} body checks failed` : "\nall body checks passed"); process.exit(bad ? 1 : 0);
