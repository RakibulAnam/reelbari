/**
 * Checks the composed body (character/body) without drawing a picture:
 *  - solveFig on the base proportions is exactly the rig's solve (so a figure never shifts the old skeleton);
 *  - readFigure takes anything and never throws; composeFigure is deterministic per seed and varies across seeds;
 *  - spring chains are frame-independent (the same frame gives the same chain whatever was drawn before) and finite;
 *  - every gait gives finite poses; a skirt's outline contains both legs down to its reach;
 *  - an actor without a figure draws exactly as before, in every 2D style.
 *   npx tsx scripts/check-body.ts
 */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CharacterSchema } from "../src/remotion/schema";
import { POSES, solve, walkPose, type ActorDraw } from "../src/remotion/stage/rig";
import { ART_STYLES } from "../src/remotion/stage/styles";
import { BASE_FIGURE, CHAINS, GAIT_SPECS, chainAt, composeFigure, dimsOf, gaitPose, readFigure, skirtShape, solveFig, type Gait } from "../src/remotion/character/body";

let failed = 0;
const ok = (c: unknown, what: string) => { console.log(`${c ? "ok  " : "FAIL"} ${what}`); if (!c) failed++; };
const D0 = dimsOf(BASE_FIGURE);
const same = (a: Record<string, unknown>, b: Record<string, unknown>) => Object.keys(b).every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]));
ok(Object.values(POSES).every((p) => same(solveFig(p, D0) as never, solve(p) as never)) && same(solveFig(walkPose(0.3), D0) as never, solve(walkPose(0.3)) as never), "solveFig on base proportions equals the rig's solve");
let threw = false;
for (const junk of [null, 1, "x", [], {}, { age: "ancient", upper: { kind: "spacesuit", color: "red" }, acc: ["cane", 4, "laser"], skin: "#zzz", jitter: NaN }, { upper: { kind: "burqa" }, lower: { kind: "jeans" } }]) { try { readFigure(junk); } catch { threw = true; } }
ok(!threw, "readFigure never throws");
ok(readFigure({ upper: { kind: "burqa" }, lower: { kind: "jeans" } })?.lower.kind === "none", "a burqa covers the bottom slot");
ok(readFigure({ age: "ancient" })?.age === "adult" && readFigure("x") === null, "unknown values fall back, non-objects are null");
ok(JSON.stringify(composeFigure({ gender: "female" }, 7)) === JSON.stringify(composeFigure({ gender: "female" }, 7)), "composeFigure is deterministic");
const many = [...Array(40)].map((_, i) => composeFigure({ gender: i % 2 ? "male" : "female", age: "adult" }, 100 + i));
ok(new Set(many.map((f) => `${f.upper.kind}${f.upper.color}${f.hair}${f.build}${f.skin}`)).size >= 36, "40 seeds give at least 36 different people");
const anchor = (f: number) => ({ x: f * 6, y: -400 + Math.sin(f / 4) * 5, ang: 4 });
const c1 = chainAt(CHAINS.orna, { frame: 100, from: 0, anchor, wind: () => 0.4 });
chainAt(CHAINS.orna, { frame: 37, from: 0, anchor });
const c2 = chainAt(CHAINS.orna, { frame: 100, from: 0, anchor, wind: () => 0.4 });
ok(JSON.stringify(c1) === JSON.stringify(c2) && c1.length === CHAINS.orna.n + 1 && c1.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)), "chains are frame-independent and finite");
ok(c1[c1.length - 1].x < c1[0].x, "a chain on a body moving forward trails behind it");
ok(chainAt({ ...CHAINS.braid, n: NaN, len: -3 }, { frame: NaN, anchor: () => ({ x: NaN, y: 0, ang: 0 }) }).every((p) => Number.isFinite(p.x)), "a chain with bad input stays finite");
ok((Object.keys(GAIT_SPECS) as Gait[]).every((g) => [0, 0.2, 0.5, 0.9].every((ph) => Object.values(gaitPose(g, ph)).flat().every((v) => Number.isFinite(v as number)))), "every gait gives finite poses");
const saree = composeFigure({ gender: "female", costume: "saree" }, 3), Ds = dimsOf(saree);
const inside = (poly: { x: number; y: number }[], p: { x: number; y: number }) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c; } return c; };
const legsCovered = [0, 0.25, 0.5, 0.75].every((ph) => { const s = solveFig(gaitPose("walk", ph, saree), Ds), sh = skirtShape(s, Ds, 1.9, 20); return [s.knN, s.knF, s.hpN, s.hpF].every((p) => inside(sh.pts, p)); });
ok(legsCovered, "a saree's outline holds both knees and hips through the walk");
// back-compat: without a figure, each style draws the same markup whether or not motion is given (motion is figure-only)
const ch = CharacterSchema.parse({ id: "old", top: "saree", gender: "female" });
const draw = (st: string, extra: Partial<ActorDraw>) => renderToStaticMarkup(React.createElement(ART_STYLES[st].Actor, { d: { char: ch, pose: POSES.stand, mood: "happy", talk: 0, look: [0, 0], blink: false, held: null, frame: 10, ...extra } }));
ok(Object.keys(ART_STYLES).every((st) => draw(st, {}) === draw(st, { motion: { vx: 9, wind: 1 } })), "an actor without a figure is unchanged by the new fields");
ok(Object.keys(ART_STYLES).every((st) => draw(st, { figure: saree }) !== draw(st, {}) && draw(st, { figure: saree }).length > 1000), "every 2D style draws a figure");
console.log(failed ? `${failed} FAILED` : "all ok");
process.exit(failed ? 1 : 0);
