/**
 * The bodies of a new reel (src/remotion/recipe/build), checked without a browser or any AI:
 *   npx tsx scripts/check-bodies.ts
 * twelve people in seven styles: as many heads tall as the style wants, the same bones from one moment to the next, no
 * skin through cloth, feet on the ground, marks on the skin; and an older reel gets the very recipes it always got.
 */
import { acting, BODY_ROWS, bodyFor, bodyOf, boundsOf, castApart, covers, creatureRecipe, groupsOf, hiddenFace, isHuman, meshOf, project, readRecipe, recipesOf, repairRecipe, ringPoints, solve, strideOf, tooAlike, viewOf, whoIs, type Acting, type Body, type BodyStyle, type Frame, type Part, type Recipe } from "../src/remotion/recipe";
import { at } from "../src/remotion/recipe/math";
import { TALL, withBody } from "../src/remotion/recipe/build/who";
import { SAMPLE_CAST } from "../src/remotion/recipe/samples";
import { recipeFor, DRIVER } from "../src/remotion/stage/styles/figure/where";
import type { Character } from "../src/remotion/schema";

let bad = 0;
const ok = (name: string, wrong: string[]) => { if (wrong.length) bad++; console.log(`${wrong.length ? "FAIL" : "ok  "} ${name}${wrong.length ? `: ${wrong.length} wrong\n       ${wrong.slice(0, 24).join("\n       ")}` : ""}`); };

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
    for (const l of f.limbs) l.limb.seg.forEach((s, i) => { const d = Math.hypot(...[0, 1, 2].map((k) => l.points[i + 1][k] - l.points[i][k])); if (Math.abs(d / s - 1) > (q.recipe.build!.soft ? 0.06 : 0.035)) bones.push(`${n} ${l.limb.id}.${i}: ${(d / s).toFixed(3)} of its length`); });
    const under = boundsOf(groupsOf(f, { yaw: 60 })).y1 - (act.seat ?? 0); if (under > 0.05 * q.body.H || (!act.seat && under < -0.03 * q.body.H)) low.push(`${n}: ${under.toFixed(3)}`);
    skin.push(...throughCloth(f, n)); if (act.name === "stand") { const h = hiddenFace(f); if (h.length) face.push(`${n}: ${h[0].what} behind ${h[0].by}`); }
  }
  ok(`${frames} frames of real numbers`, nan); ok("a bone keeps its length", bones); ok("feet on the ground, nobody sinks or floats", low); ok("no skin through cloth, from the front, the side, behind and as it is filmed", skin); ok("every face shows", face);
  const ms = (Date.now() - t0) / frames; ok(`fast enough (${ms.toFixed(1)} ms a frame, all of it)`, ms > 60 ? [`${ms}`] : []); }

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
