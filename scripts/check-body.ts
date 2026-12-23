/**
 * Checks the composed body (character/body) without drawing a picture:
 *  - solveFig on the base proportions is exactly the rig's solve (so a figure never shifts the old skeleton);
 *  - readFigure takes anything and never throws; composeFigure is deterministic per seed and varies across seeds;
 *  - every gait gives finite poses;
 *  - every 2D style draws a person from their recipe.
 *   npx tsx scripts/check-body.ts
 */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CharacterSchema, type Character } from "../src/remotion/schema";
import { POSES, solve, walkPose } from "../src/remotion/stage/rig";
import { ART_STYLES } from "../src/remotion/stage/styles";
import { BASE_FIGURE, GAIT_SPECS, composeFigure, dimsOf, gaitPose, readFigure, solveFig, type Gait } from "../src/remotion/character/body";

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
ok((Object.keys(GAIT_SPECS) as Gait[]).every((g) => [0, 0.2, 0.5, 0.9].every((ph) => Object.values(gaitPose(g, ph)).flat().every((v) => Number.isFinite(v as number)))), "every gait gives finite poses");
// everybody on the 2D stage is drawn from their recipe: each style draws a whole person, two people as two people, the same person the same
const people = [{ id: "rina", top: "saree", gender: "female" }, { id: "dada", top: "panjabi", bottom: "lungi", gender: "male", age: "old" }].map((c) => CharacterSchema.parse(c));
const draw = (st: string, char: Character) => renderToStaticMarkup(React.createElement("svg", null, React.createElement(ART_STYLES[st].Actor, { d: { char, pose: POSES.stand, mood: "happy", talk: 0, look: [0, 0], blink: false, held: null, frame: 10 } })));
for (const st of Object.keys(ART_STYLES)) {
  const [a, b, again] = [draw(st, people[0]), draw(st, people[1]), draw(st, people[0])];
  ok(a.length > 1000 && b.length > 1000 && a !== b && a === again && !/NaN|undefined/.test(a + b), `${st} draws the recipe figure`);
}
console.log(failed ? `${failed} FAILED` : "all ok");
process.exit(failed ? 1 : 0);
