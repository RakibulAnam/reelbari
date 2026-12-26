/**
 * The character system (docs/CHARACTER_SYSTEM.md), checked without a browser or any AI:
 *   npx tsx scripts/check-recipe.ts
 * every body plan builds and moves with real numbers, stands on the ground and shows its face; repair settles in one
 * pass; no cast has two people who look alike; old characters become recipes; broken answers never break anything.
 */
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { acting, actingOf, apart, asAnimal, bodyOf, boundsOf, castApart, castFromFields, compareRecipes, creatureRecipe, facesCovered, faceSpots, fromPicture, groupsOf, hiddenFace, meet, meshOf, project, readRecipe, recipeKey, recipeOf, repairRecipe, solve, strideOf, tooAlike, unitPx, viewOf, type CastFields, type Frame, type Recipe } from "../src/remotion/recipe";
import { SAMPLE_CAST } from "../src/remotion/recipe/samples";
import { colourGap, dressed } from "../src/remotion/recipe/dress";
import { poseNow } from "../src/remotion/stage/styles/figure/acting";
import { SceneTimelineSchema } from "../src/remotion/schema";

let bad = 0;
const ok = (name: string, wrong: string[]) => { if (wrong.length) bad++; console.log(`${wrong.length ? "FAIL" : "ok  "} ${name}${wrong.length ? `: ${wrong.length} wrong\n       ${wrong.slice(0, 30).join("\n       ")}` : ""}`); };
const ZOO = "tiger lion fox cat dog buffalo cow goat donkey horse deer elephant pig rabbit monkey bear mouse frog turtle crocodile snake octopus crab fish rooster duck owl peacock heron crow penguin spider ant bee butterfly dragon mermaid centaur ghost jinn witch fairy robot alien raindrop cloud tree teapot clock".split(" ");
const all: { id: string; recipe: Recipe }[] = [...SAMPLE_CAST.map((c) => ({ id: c.id, recipe: repairRecipe(c.recipe).recipe })), ...ZOO.flatMap((id) => { const r = creatureRecipe(id, 3); return r ? [{ id, recipe: repairRecipe(r).recipe }] : []; })];
const finite = (v: unknown): boolean => (typeof v === "number" ? Number.isFinite(v) : Array.isArray(v) ? v.every(finite) : v && typeof v === "object" ? Object.values(v).every(finite) : true);
const numbers = (f: Frame) => finite(f.bones) && finite(f.joints) && finite(f.face);
const POSTS = [["idle", "stand"], ["wave", "stand"], ["point", "stand"], ["phone", "sit"], ["idle", "sit"], ["idle", "ground"], ["sleep", "lie"], ["facepalm", "stand"], ["startled", "stand"], ["give", "stand"], ["idle", "ride"]] as const;

{ const wrong: string[] = [], low: string[] = [], t0 = Date.now(); let frames = 0;
  for (const c of all) { const b = bodyOf(c.recipe), H = b.H;
    if (!b.parts.length) wrong.push(`${c.id} has no parts`);
    const acts = [...POSTS.map(([act, post]) => ({ name: `${act}/${post}`, seat: post === "sit" || post === "ride" ? 0.2 : 0, a: acting(act, post, post === "sit" || post === "ride" ? { seat: 0.2 } : {}) })), ...[0.05, 0.3, 0.6, 0.9].map((k) => ({ name: `walk ${k}`, seat: 0, a: acting("idle", "stand", { walk: { dist: strideOf(b) * k } }) }))];
    for (const q of acts) { const f = solve(b, q.a, 0.7); frames++; if (!numbers(f)) { wrong.push(`${c.id} ${q.name}: not a number`); continue; }
      if (!f.joints.graspers.length) wrong.push(`${c.id} has nothing to hold with`);
      const bx = boundsOf(groupsOf(f)); if (!finite(bx)) wrong.push(`${c.id} ${q.name}: no outline`);
      // y grows downwards in the picture; the floor is `seat` under a seated body
      const under = bx.y1 - q.seat; if (under > (q.name.startsWith("walk") ? 0.065 : 0.05) * Math.max(0.6, H)) low.push(`${c.id} ${q.name}: ${under.toFixed(3)} under the ground`);
      if (q.name === "idle/stand" || q.name.startsWith("walk")) if (under < -0.12 * H && b.form !== "fish" && b.recipe.movement.walk !== "hop" && !["butterfly", "bee", "ghost", "cloud", "raindrop", "jinn", "fairy"].includes(c.id)) low.push(`${c.id} ${q.name}: floats ${(-under).toFixed(3)}`); } }
  ok(`${all.length} bodies in ${POSTS.length + 4} acts: real numbers, something to hold with`, wrong); ok("nobody sinks into the ground or floats", low);
  const ms = (Date.now() - t0) / frames; ok(`fast enough (${ms.toFixed(1)} ms a frame, outline included)`, ms > 40 ? [`${ms} ms`] : []); }

ok("a thing with a body, drawn by itself, has a pose (every style reads it)", all.slice(0, 11).flatMap((c) => { const n = poseNow(c.recipe, 1, acting("idle", "stand")); return n.a.pose && Number.isFinite(n.a.pose.lean) ? [] : [c.id]; }));
ok("every face shows", all.flatMap((c) => { const h = hiddenFace(solve(bodyOf(c.recipe))); return h.length ? [`${c.id}: ${h[0].what} behind ${h[0].by}`] : []; }));
ok("an actor moves without jumps from one pose into another", all.slice(0, 11).flatMap((c) => { const b = bodyOf(c.recipe), A = acting("idle").pose!, Z = acting("startled").pose!, m = (p: number, q: number, k: number) => p + (q - p) * k; let was: Frame | null = null, worst = 0;
  for (let k = 0; k <= 1.0001; k += 0.04) { const two = (p: readonly number[], q: readonly number[]) => [m(p[0], q[0], k), m(p[1], q[1], k)] as [number, number], f = solve(b, { pose: { ...A, lean: m(A.lean, Z.lean, k), head: m(A.head, Z.head, k), armN: two(A.armN, Z.armN), armF: two(A.armF, Z.armF) } }, 0.7); if (was) f.joints.graspers.forEach((g, i) => { const o = was!.joints.graspers[i]?.at; if (o) worst = Math.max(worst, Math.hypot(g.at[0] - o[0], g.at[1] - o[1], g.at[2] - o[2])); }); was = f; }
  return worst > 0.3 * b.H + 0.05 ? [`${c.id}: a hand jumps ${worst.toFixed(2)}`] : []; }));
ok("repair settles in one pass and never changes a good recipe", all.flatMap((c) => { const r = repairRecipe(c.recipe); return JSON.stringify(r.recipe) === JSON.stringify(c.recipe) ? [] : [`${c.id}: ${r.fixes.map((f) => `${f.path} ${f.what}`).join("; ").slice(0, 140)}`]; }));
ok("the same recipe is the same body and the same frame", all.slice(0, 20).flatMap((c) => { const twin = readRecipe(JSON.parse(JSON.stringify(c.recipe)))!; return recipeKey(twin) !== recipeKey(c.recipe) || JSON.stringify(solve(bodyOf(twin), acting("wave"), 1.3).bones) !== JSON.stringify(solve(bodyOf(c.recipe), acting("wave"), 1.3).bones) ? [c.id] : []; }));
ok("solids for 3D styles: every part is a closed set of real triangles", all.flatMap((c) => bodyOf(c.recipe).parts.flatMap((p) => { const m = meshOf(p); return !finite(Array.from(m.local)) || !m.index.length || Math.max(...Array.from(m.index)) >= m.local.length / 3 ? [`${c.id} ${p.id}`] : []; })));

{ const wrong: string[] = [], cast = all.slice(0, 11);
  cast.forEach((c, i) => { const o = cast[(i + 1) % cast.length], B = bodyOf(c.recipe), O = bodyOf(o.recipe), A = acting("give"), va = { yaw: 62 }, gap = apart({ body: B, acting: A, x: 0, face: 1, view: va }, { body: O, acting: A, x: 0, face: -1, view: va }), m = meet({ body: B, acting: A, x: 0, face: 1, view: va }, { body: O, acting: A, x: gap, face: -1, view: va }); // a spout does not bend: something small may still be passed through the air to it
    if (!(m.gap < (B.recipe.extras.some((e) => e.kind === "spout") ? 0.24 : 0.16))) wrong.push(`${c.id} to ${o.id}: hands ${m.gap.toFixed(2)} apart`);
    // (a spout pours over the hand under it, and a mouth that takes something is behind it)
    const limbs = [B, O].every((q) => q.limbs.some((l) => l.use === "arm")), lost = limbs ? facesCovered({ body: B, acting: { ...A, reach: [m.a] }, x: 0, face: 1, view: va }, { body: O, acting: { ...A, reach: [m.b] }, x: gap, face: -1, view: va }) : []; if (lost.length) wrong.push(`${c.id} to ${o.id}: ${lost.join(", ")}`); });
  ok("somebody hands something over: the two hands meet, both faces clear", wrong); }

// a phone, a letter: held up to be read, never over the face (a mouth that holds things is the face)
ok("what is held up leaves the face free", all.slice(0, 11).flatMap((c) => { const b = bodyOf(c.recipe); if (b.form !== "upright" || b.head.onBody) return [];
  return (["stand", "sit"] as const).flatMap((post) => { const f = solve(b, acting("phone", post, { hold: [{ what: "phone" }], seat: post === "sit" ? 0.2 : 0 }), 0.7), v = viewOf(f), q = f.held[0]?.at, out = hiddenFace(f, v).map((h) => `${c.id} ${post}: ${h.what} behind ${h.by}`); if (!q) return [`${c.id} holds nothing`];
    const lost = faceSpots(f, v).filter((s) => s.what === "eyes").some((s) => Array.from({ length: 16 }, (_, i) => project([q.p[0] + q.y[0] * i * 0.01, q.p[1] + q.y[1] * i * 0.01, q.p[2] + q.y[2] * i * 0.01], v)).some((p) => Math.hypot(p.x - s.x, p.y - s.y) < 0.03)); return lost ? [...out, `${c.id} ${post}: the phone is over an eye`] : out; }); }));

{ // somebody dressed skips, a frog leaps; nobody else leaves the ground
  const dressed = SAMPLE_CAST.filter((c) => ["granny", "detective", "king"].includes(c.id)).map((c) => ({ id: `${c.id} skipping`, recipe: repairRecipe({ ...c.recipe, movement: { ...c.recipe.movement, walk: "hop" } }).recipe }));
  ok("a walk stays near the ground", [...all.slice(0, 11), ...dressed].flatMap((c) => { const b = bodyOf(c.recipe), s = strideOf(b), h = -boundsOf(groupsOf(solve(b))).y0; let up = 0; for (let i = 0; i < 40; i++) up = Math.max(up, -boundsOf(groupsOf(solve(b, acting("idle", "stand", { walk: { dist: (s * i) / 40 } }), 0.7))).y1); return up > 0.065 * h ? [`${c.id}: ${((100 * up) / h).toFixed(1)}% of its height`] : []; })); }

{ // on the stage's own vehicles: near the bar, in the picture, and the hip over the saddle
  const RIDES = { rickshaw: { kind: "pedal", hip: { x: 0, y: -20 }, bar: { x: 83, y: -56 }, crank: { x: -25, y: 118, r: 28 }, lean: 16, phase: 0.1 }, cng: { kind: "drive", hip: { x: 0, y: -20 }, bar: { x: 84, y: -66 }, rest: { x: 84, y: 60 }, lean: 10, phase: 0 } } as const;
  ok("a rider holds the bar", all.slice(0, 11).flatMap((c) => { const b = bodyOf(c.recipe); if (b.form !== "upright" || b.head.onBody) return [];
    return Object.entries(RIDES).flatMap(([name, ride]) => { const a = { who: c.id, x: 0, y: 0, scale: 1, tall: 1, layer: "", face: 1, pose: acting("idle", "sit").pose!, mood: "neutral", held: null, look: [0, 0], ride, moveT: 1, walking: false } as unknown as Parameters<typeof actingOf>[0], f = solve(b, actingOf(a, b), 0.7), v = viewOf(f), u = unitPx(a, b);
      const miss = Math.min(...f.joints.graspers.slice(0, 2).map((g) => { const p = project(g.at, v); return Math.hypot(p.x * u - ride.bar.x, p.y * u - ride.bar.y) - g.r * u; })); return miss > 30 ? [`${c.id} on a ${name}: ${miss.toFixed(0)} px from the bar`] : []; }); }));
  const P = fromPicture(0.2, 0.5, { yaw: 66 }, 0.05), q = project(P, { yaw: 66 }); ok("a point of the picture is found on the body", Math.hypot(q.x - 0.2, q.y + 0.5) < 1e-6 ? [] : [`${q.x} ${q.y}`]); }

{ // a designer who draws a tiger in clothes as an orange man gets the tiger back
  const man = readRecipe({ seed: 4, plan: "biped", colors: { skin: "#e0812f" }, garments: [{ what: "turban", slot: "head", color: "#c8443c" }, { what: "shirt", slot: "top", color: "#e5b83a" }] })!, r = repairRecipe(asAnimal(man, "a greedy tiger in a turban")).recipe, b = bodyOf(r), wrong: string[] = [];
  if (r.colors.pattern !== "stripes" || !b.parts.some((p) => p.what === "mark")) wrong.push("no stripes"); if (!r.extras.some((e) => e.kind === "tail")) wrong.push("no tail"); if (!b.parts.some((p) => p.what === "ear")) wrong.push("no ears"); if (r.face.nose.kind !== "snout") wrong.push(`nose ${r.face.nose.kind}`);
  if (r.hair.style !== "none") wrong.push(`hair ${r.hair.style}`);
  if (JSON.stringify(asAnimal(man, "a greedy landlord")) !== JSON.stringify(man)) wrong.push("a person was changed"); ok("an animal in clothes is still that animal", wrong); }

{ const four = Array.from({ length: 4 }, (_, i) => ({ id: `p${i}`, recipe: readRecipe({ seed: i + 1, garments: [{ what: "shirt", slot: "top", color: "#c8443c" }, { what: "trousers", slot: "bottom", color: "#22304a" }] })! })), done = [...castApart(four)].map(([id, v]) => ({ id, recipe: v.recipe }));
  ok("four of the same person are told apart, the first untouched", [...tooAlike(done).map((a) => `${a.a} and ${a.b}`), ...((compareRecipes(four[0].recipe, four[1].recipe).traits.length < 3) ? [] : ["twins were not seen as alike"])]); }
ok("the sample cast is told apart", tooAlike([...castApart(SAMPLE_CAST)].map(([id, v]) => ({ id, recipe: v.recipe }))).map((a) => `${a.a} and ${a.b}`));

{ // objects of the plot are the stage's: never built into a body (the studio's files are marked for the server; this script is one)
  const req = createRequire(import.meta.url), mark = req.resolve("server-only"); req.cache[mark] = { id: mark, filename: mark, loaded: true, exports: {} } as unknown as NodeJS.Module;
  const { ownThings, mendCast } = req("../src/lib/studio/casting") as typeof import("../src/lib/studio/casting"), r = readRecipe({ seed: 2, signature: { what: "his old television", at: "chest" }, carried: [{ what: "old television", at: "grasper" }, { what: "walking stick", at: "grasper2" }] })!, has = (q: Recipe) => q.carried.map((c) => c.what).join(", ");
  const wrong: string[] = [], plot = ownThings(r, "a stubborn uncle", ["television (tv)"]), idle = ownThings(r, "a stubborn uncle", []), own = ownThings(r, "a man who always hugs his television", []);
  if (has(plot) !== "walking stick" || /television/.test(plot.signature.what)) wrong.push(`plot object kept: ${has(plot)}; ${plot.signature.what}`); if (has(idle) !== "walking stick") wrong.push(`an object nobody gave them: ${has(idle)}`); if (!/television/.test(has(own))) wrong.push("what the description gives them was lost");
  ok("no body has an object of the plot built in", wrong);
  const A = '{"id":"a","torso":{"width":1},"voice":{"brief":"a \\"}\\" b"}}', Bq = '{"id":"b","torso":{"width":2}}', back = (t: string) => { try { const j = JSON.parse(mendCast(t, ["a", "b"])) as { cast: { id: string; torso: { width: number } }[] }; return j.cast.map((c) => `${c.id}${c.torso?.width}`).join(" "); } catch { return "unreadable"; } };
  ok("one wrong bracket does not lose a cast", Object.entries({ good: `{"cast":[${A},${Bq}]}`, "one too many": `{"cast":[${A}},${Bq}]}`, "one too few": `{"cast":[${A.slice(0, -1)},${Bq}]}`, "cut off": `{"cast":[${A},${Bq.slice(0, -1)}` }).flatMap(([k, t]) => (back(t) === "a1 b2" ? [] : [`${k}: ${back(t)}`]))); }

// the private stock is only on the owner's computer: read where it is, never copied
const stock = path.join(process.cwd(), "docs/script-stock/stock.json");
if (fs.existsSync(stock)) { const list = JSON.parse(fs.readFileSync(stock, "utf8")) as { id: string; characters: CastFields[] }[]; ok(`${list.length} stock casts become recipes by code alone, nobody alike`, list.flatMap((s) => { const cast = [...castFromFields(s.characters)].map(([id, v]) => ({ id, recipe: v.recipe })); return [...(cast.length === s.characters.length ? [] : [`${s.id}: somebody is missing`]), ...tooAlike(cast).map((a) => `${s.id}: ${a.a} and ${a.b}`), ...cast.flatMap((c) => (hiddenFace(solve(bodyOf(c.recipe))).length ? [`${s.id} ${c.id}: hidden face`] : []))]; })); }

{ const wrong: string[] = [], dir = path.join(process.cwd(), "scripts/fixtures"), files = fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true }).map(String).filter((f) => f.endsWith(".json")) : []; let n = 0;
  for (const f of files) { let t; try { t = SceneTimelineSchema.parse(JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))); } catch { continue; } for (const c of [...(t?.characters ?? []), ...(t?.things ?? []).slice(0, 4)]) { n++; try { const r = recipeOf(c); if (!r || !numbers(solve(bodyOf(r)))) wrong.push(`${f} ${c.id}`); } catch (e) { wrong.push(`${f} ${c.id}: ${String(e).slice(0, 80)}`); } } }
  ok(`${n} characters and things of old timelines become bodies`, n ? wrong : ["no fixtures were read"]); }

{ const wrong: string[] = [], junk: unknown[] = [{}, { plan: "banana", height: "tall", torso: 7 }, { plan: "mix", mix: { upper: "bird", lower: "machine" } }, { plan: "biped", arms: { count: 99 }, legs: { count: -3 } }, { height: 1e9, heads: 0 }, { garments: Array(40).fill({ what: "x", slot: "?", color: "red" }) }, { plan: "object", form: [{ shape: "ball", at: [NaN, 9, 9], size: [0, 0, 0] }] }, { extras: [{ kind: "??", at: "??" }], carried: "bag" }];
  for (const [i, j] of junk.entries()) { try { const r = readRecipe(j); if (r && !numbers(solve(bodyOf(repairRecipe(r).recipe), acting("wave")))) wrong.push(`#${i}: not a number`); } catch (e) { wrong.push(`#${i}: threw ${String(e).slice(0, 100)}`); } }
  ok("nonsense from a model never breaks a body", wrong); }
{ // nobody looks undressed: thin, middling and stout, on light and dark skin, in everything that is wrapped or worn long
  const thin: string[] = [], bare: string[] = [], wrist: string[] = [], WEAR: Record<string, object[]> = { lungi: [{ what: "shirt", slot: "top", color: "#c8443c" }, { what: "lungi", slot: "bottom", color: "#d9b48a", length: 0.5 }], sari: [{ what: "sari", slot: "full", color: "#e8d3b0", length: 0.6 }], panjabi: [{ what: "panjabi", slot: "top", color: "#f3e3c8", length: 0.5 }, { what: "dhoti", slot: "bottom", color: "#efe0c4" }], skirt: [{ what: "blouse", slot: "top", color: "#f0dcc0" }, { what: "skirt", slot: "bottom", color: "#8a5a3a", length: 0.7 }] };
  for (const skin of ["#f0c8a0", "#a86a42", "#5c3a26"]) for (const width of [0.75, 1, 1.7]) for (const [name, garments] of Object.entries(WEAR)) {
    const r = repairRecipe(readRecipe({ seed: 5, colors: { skin }, torso: { width, depth: width }, garments })!).recipe, d = dressed(r), b = bodyOf(r), who = `${name} ${skin} x${width}`;
    for (const g of d.garments) if (["top", "full", "bottom", "drape"].includes(g.slot) && colourGap(g.color, d.colors.skin) < 22) bare.push(`${who}: ${g.what} ${g.color} looks like the skin ${d.colors.skin}`);
    if (name === "sari" && !(d.garments.some((g) => /blouse/.test(g.what)) && d.garments.some((g) => g.what === "sari end"))) bare.push(`${who}: no blouse or no end over the shoulder`);
    for (const k of [-1, 0.05, 0.25, 0.45, 0.7, 0.9]) { const f = solve(b, k < 0 ? acting("idle") : acting("idle", "stand", { walk: { dist: strideOf(b) * k } }), 0.7);
      for (const p of b.parts) if (p.what === "garment" && p.shape.kind === "loft") for (const q of p.shape.rings) { const m = /^k(\d)/.exec(q.bone), h = m && f.hem?.[Number(m[1])]; if (!h || q.arc) continue; const x = f.bones[q.bone].x, wide = q.rx * Math.hypot(...x); if (wide < h.x * 0.95) thin.push(`${who} ${k < 0 ? "standing" : `walking ${k}`}: cloth ${wide.toFixed(3)} on legs ${h.x.toFixed(3)}`); } } }
  { const b = bodyOf(repairRecipe(readRecipe({ seed: 5, garments: [{ what: "shirt", slot: "top", color: "#c8443c" }, { what: "gold wristwatch", slot: "hands", color: "#e2b93b" }] })!).recipe), i = b.recipe.garments.findIndex((g) => /watch/.test(g.what)), own = b.parts.filter((p) => p.of?.i === i && p.shape.kind === "loft"); if (!own.length || own.some((p) => p.shape.kind === "loft" && p.shape.rings.some((q) => /\.(?:2|e)$/.test(q.bone)))) wrist.push(own.length ? "the watch covers the hand" : "no watch"); }
  ok("cloth goes round the legs, standing and walking, thin to stout", thin); ok("no cloth can be taken for skin, and a sari has its blouse and its end", bare); ok("a watch is a band on a wrist", wrist); }
void viewOf;
console.log(bad ? `\n${bad} check(s) failed` : "\nall recipe checks passed"); process.exit(bad ? 1 : 0);
