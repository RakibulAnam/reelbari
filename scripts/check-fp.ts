/**
 * First-person hands (MASTER §6 item 29: A13 FP hands + ~20 verbs, A19 cloth_action and tutorial step sets),
 * checked without a browser:
 *  - every verb's sample scene plans, and every frame through it is finite (hands, arms, props, streams);
 *  - frames are pure: the same moment twice, or out of order, is the same frame;
 *  - each verb does its work on the props: pour fills the cup and empties the kettle, cut cuts n slices, the door
 *    opens, the page turns, the switch toggles, the fold lands, the wipe cleans, the tool goes back where it was;
 *  - lenient: nonsense scenes, unknown verbs and props, NaN times never throw; a busy hand makes a key wait;
 *  - cloth_action: three beats, smear / loop / cutaway by the rules (cutaway past 2 s), 3D covers fall back,
 *    dressing refused for a child's POV;
 *  - tutorials: a card per step, steps in order, a result shot, a length fitted when asked, no dressing for a child;
 *  - prop families vary by seed and are stable for one seed; the POV look reads the cast;
 *  - a director's shot: only `pov: "fp"` shots are read;
 *  - every sample renders to static markup in every 2D style with no NaN;
 *  - back-compat: the stage-golden fingerprint is the recorded one (nothing here touches old timelines).
 *   npm run check:fp
 */
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  FP_VERBS, FPLayerAt, TUTORIALS, VERBS, armOf, expandCloth, familyOf, fpFrame, planFp, planTutorial, povLook, readClothAction, readFpShot, readVerb,
  type FpFrame, type FpPlan, type FpScene,
} from "../src/remotion/fp";
import "../src/remotion/stage/styles"; // (a script loads the art styles itself; a page waits for loadStyle)
import { CLOTH_SAMPLES, VERB_SAMPLES } from "../src/remotion/fp/samples";
import { GOLDEN_FILE, stageGolden } from "./stage-golden";

let failed = 0;
function ok(cond: unknown, name: string, info?: unknown) {
  if (!cond) failed++;
  console.log(`${cond ? "ok  " : "FAIL"} ${name}${!cond && info !== undefined ? ` ${JSON.stringify(info).slice(0, 400)}` : ""}`);
}
const finite = (...n: number[]) => n.every((x) => Number.isFinite(x));
function frameFinite(plan: FpPlan, fr: FpFrame): boolean {
  for (const side of ["L", "R"] as const) {
    const h = fr.hands[side];
    const arm = armOf(h, side, plan.look);
    if (!finite(h.g.x, h.g.y, h.roll, h.zoom, h.toolRot, arm.wrist.x, arm.wrist.y, arm.elbow.x, arm.elbow.y, arm.fore, arm.scale)) return false;
  }
  for (const p of fr.props) if (!finite(p.x, p.y, p.rot, p.scale, p.state.level, p.state.open, p.state.fold)) return false;
  for (const s of fr.streams) if (!finite(s.from.x, s.from.y, s.to.x, s.to.y, s.width)) return false;
  return finite(fr.cam.zoom, fr.cam.cx, fr.cam.cy, fr.cam.bx, fr.cam.by);
}
const sweep = (plan: FpPlan, n = 40) => Array.from({ length: n + 1 }, (_, i) => fpFrame(plan, (plan.sec * i) / n));
const at = (plan: FpPlan, sec: number) => fpFrame(plan, sec);
const prop = (fr: FpFrame, id: string) => fr.props.find((p) => p.id === id)!;

// ── every verb: plans, finite, the hands are in frame while acting ──
ok(FP_VERBS.length >= 20, `there are ~20 verbs (${FP_VERBS.length})`);
for (const v of FP_VERBS) {
  const s = VERB_SAMPLES[v];
  const plan = planFp(s.scene);
  const frames = sweep(plan);
  ok(plan.keys.length >= 1 && plan.keys.some((k) => k.verb === v), `${v}: planned (${plan.keys.length} keys${plan.notes.length ? `; ${plan.notes.join("; ")}` : ""})`);
  ok(frames.every((f) => frameFinite(plan, f)), `${v}: every frame finite`);
  const k = plan.keys.find((kk) => kk.verb === v)!;
  const mid = at(plan, (k.ta + k.tb) / 2);
  ok(mid.hands[k.main].visible && mid.hands[k.main].g.y < 1920 && mid.hands[k.main].g.y > 0, `${v}: the main hand is in frame mid-act`, mid.hands[k.main].g);
  ok(!k.off || mid.hands[k.off].visible, `${v}: the off hand is in frame when the verb needs it`);
}

// ── purity: same moment, same frame, whatever order ──
{
  const plan = planFp(VERB_SAMPLES.pour.scene);
  const a = JSON.stringify(at(plan, 1.7));
  at(plan, 2.9); at(plan, 0.1);
  ok(a === JSON.stringify(at(plan, 1.7)), "frames are pure (same moment → same frame, in any order)");
  ok(JSON.stringify(planFp(VERB_SAMPLES.cut.scene)) === JSON.stringify(planFp(VERB_SAMPLES.cut.scene)), "plans are deterministic");
}

// ── verbs do their work ──
{
  const plan = planFp(VERB_SAMPLES.pour.scene);
  const k = plan.keys[0];
  const before = at(plan, 0), mid = at(plan, (k.ta + k.tb) / 2), after = at(plan, plan.sec);
  ok(prop(after, "cup").state.level > prop(before, "cup").state.level + 0.2, "pour fills the cup", [prop(before, "cup").state.level, prop(after, "cup").state.level]);
  ok(prop(after, "kettle").state.level < prop(before, "kettle").state.level, "pour empties the kettle a little");
  ok(mid.streams.length === 1 && mid.hands.R.holding === "kettle", "mid-pour: a stream from the kettle held in the right hand");
  ok(after.hands.R.holding === null && Math.abs(prop(after, "kettle").x - prop(before, "kettle").x) < 1e-6, "the kettle is put back where it came from");
  ok(prop(after, "cup").state.liquid === "#8a4a1f" || prop(after, "cup").state.liquid !== prop(before, "cup").state.liquid, "the poured tea colours the cup");
}
{
  const end = (v: keyof typeof VERB_SAMPLES) => { const p = planFp(VERB_SAMPLES[v].scene); return { p, f: at(p, p.sec) }; };
  ok(prop(end("cut").f, "aloo").state.slices === 4, "cut: four slices off", prop(end("cut").f, "aloo").state.slices);
  ok(prop(end("count_money").f, "taka").state.count === 5, "count money: five notes counted");
  ok(prop(end("open_door").f, "door").state.open > 0.99, "open door: the door is open");
  ok(prop(end("turn_page").f, "book").state.page === 1, "turn page: one page on");
  ok(prop(end("press").f, "switch").state.on === 1, "press: the switch is on");
  ok(prop(end("fold").f, "shirt").state.fold === 2, "fold: lands on the next fold", prop(end("fold").f, "shirt").state.fold);
  ok(prop(end("wipe").f, "board").state.wiped === 1 && prop(end("wipe").f, "board").state.dirty === 1, "wipe: the dirty board is wiped clean");
  ok(prop(end("open_box").f, "trunk").state.open > 0.99, "open box: the trunk lid is up");
  ok(prop(end("write").f, "khata").state.ink === 1 && prop(end("write").f, "khata").state.text === "আমার সোনার বাংলা", "write: the text is all written");
  const pd = planFp(VERB_SAMPLES.put_down.scene), pf = at(pd, pd.sec);
  ok(pf.hands.R.holding === null && prop(pf, "glass").y < 1450, "put down: let go, on the board");
}

// ── lenient ──
{
  let threw = false;
  try {
    for (const bad of [null, undefined, 5, "x", {}, { sec: NaN, keys: [null, { verb: "nope" }, { verb: "pour", t: "a" }], props: [null, { kind: "dragon" }, { kind: "cup", x: NaN }] }]) {
      const p = planFp(bad as unknown as FpScene);
      for (const t of [NaN, -5, 0, 1e9]) frameFinite(p, fpFrame(p, t));
    }
  } catch (e) { threw = true; console.error(e); }
  ok(!threw, "nonsense scenes and NaN times never throw");
  const p = planFp({ sec: 4, props: [], keys: [{ t: 0, d: 0.3, verb: "pour", hand: "R" }] });
  ok(p.props.some((x) => x.kind === "kettle") && p.props.some((x) => x.kind === "cup"), "a verb missing its props gets them on the table", p.props.map((x) => x.kind));
  const busy = planFp({ sec: 6, props: [{ id: "cup", kind: "cup" }], keys: [{ t: 0, d: 0.5, verb: "point", hand: "R", on: "cup" }, { t: 0.2, d: 0.2, verb: "wave", hand: "R" }] });
  ok(busy.keys[1].t0 >= busy.keys[0].t1 - 1e-9 && busy.notes.some((n) => n.includes("waits")), "a busy hand makes the next key wait");
  ok(readVerb("ঢালা") === "pour" && readVerb("chop") === "cut" && readVerb("Turn Page") === "turn_page" && readVerb("dance") === null, "verb words (Bangla and aliases) read");
  ok(Object.keys(VERBS).length === FP_VERBS.length, "every verb has a definition");
}

// ── cloth_action ──
{
  const notes: string[] = [];
  ok(readClothAction({ action: "fold" })?.cover === "smear", "fold defaults to a smear cover");
  ok(readClothAction({ id: "knot", loop_frames: 20 })?.loopFrames === 12, "knot defaults to a loop, loop frames clamped to 6..12");
  ok(readClothAction({ action: "fold", cover: "morph" }, notes)?.cover === "smear" && notes.some((n) => n.includes("morph")), "a 3D morph cover falls back to smear in 2D");
  ok(readClothAction({ action: "hang" })?.cover === "cutaway", "hang (no FP clothes line yet) cuts away");
  ok(readClothAction({ action: "juggle" }) === null, "an unknown cloth action is left out");
  const long = expandCloth({ sec: 6, props: [], keys: [], cloth: [{ action: "fold", t: 0.05, d: 0.9 }] });
  ok(long.covers[0]?.kind === "cutaway", "a cover longer than 2 s becomes a cutaway");
  const short = expandCloth({ sec: 3, props: [], keys: [], cloth: [{ action: "fold", t: 0.1, d: 0.6 }] });
  ok(short.covers[0]?.kind === "smear" && short.keys[0]?.verb === "fold" && short.props[0]?.kind === "shirt", "fold: a shirt on the table, a fold key, a smear cover");
  const kid = expandCloth({ sec: 3, props: [], keys: [], cloth: [{ action: "tie_tie" }] }, { age: "child" });
  ok(kid.keys.length === 0 && kid.notes.some((n) => n.includes("child")), "dressing is refused for a child's POV");
  for (const c of CLOTH_SAMPLES) {
    const p = planFp(c.scene);
    ok(sweep(p).every((f) => frameFinite(p, f)) && p.covers.length >= 1, `cloth sample "${c.label}": planned with a cover, finite`);
  }
  const loop = planFp(CLOTH_SAMPLES[3].scene);
  const k = loop.keys[0];
  ok(!!k.loopFrames && JSON.stringify(at(loop, k.ta + 0.5).hands.R.g) === JSON.stringify(at(loop, k.ta + 0.5 + 0.01).hands.R.g), "a loop cover steps the motion on twos");
}

// ── tutorials ──
for (const id of Object.keys(TUTORIALS)) {
  const sc = planTutorial(id, { seed: 3 });
  const plan = planFp(sc);
  ok(plan.cards.length === TUTORIALS[id].steps.length && plan.results.length === 1, `${id}: a card per step and a result shot`);
  ok(plan.keys.every((kk, i) => i === 0 || kk.t0 >= plan.keys[i - 1].t0), `${id}: steps in order`);
  ok(plan.cards.every((c, i) => plan.keys.some((kk) => kk.t0 >= c.t1 - 1e-6 && (i + 1 >= plan.cards.length || kk.t0 < plan.cards[i + 1].t0))), `${id}: each card is followed by its hands`);
  ok(sweep(plan, 60).every((f) => frameFinite(plan, f)), `${id}: every frame finite`);
  ok(plan.notes.length === 0, `${id}: planned without repairs`, plan.notes);
  // the doing stretches or squeezes at most 2× / 0.5×, so a 15 s reel fits every built-in tutorial exactly
  const fit = planTutorial(id, { sec: 15 });
  ok(Math.abs(fit.sec - 15) < 0.01, `${id}: fitted to a 15 s reel (${fit.sec.toFixed(2)} s)`);
}
{
  const cha = planFp(planTutorial("cha", { seed: 3 }));
  const end = at(cha, cha.sec);
  ok(prop(end, "cup").state.level > 0.3 && prop(end, "pot").state.level > 0.1, "cha: the tea ends up in the cup", [prop(end, "cup").state.level, prop(end, "pot").state.level]);
  ok(prop(at(cha, 0.1), "cup").visible === false && prop(end, "cup").visible, "cha: the cup comes in at its step");
  const boat = planFp(planTutorial("paper_boat"));
  ok(prop(at(boat, boat.sec), "paper").state.fold === 6, "paper boat: six folds land on the boat");
  ok(planTutorial("lungi", { povAge: "child" }).keys.length === 0, "lungi: no dressing tutorial for a child's POV");
  ok(planTutorial("nope").notes.length === 1, "an unknown tutorial makes cha, with a note");
  ok(planTutorial("cha", { lang: "en" }).cards?.[0].text === "Pour water in the pot", "tutorials speak English when asked");
}

// ── families and looks ──
{
  const fams = new Set(Array.from({ length: 24 }, (_, i) => JSON.stringify(familyOf("cup", i * 31 + 7, "cup"))));
  ok(fams.size >= 6, `cup families vary across seeds (${fams.size} distinct of 24)`);
  ok(JSON.stringify(familyOf("kettle", 42, "k")) === JSON.stringify(familyOf("kettle", 42, "k")), "one seed, one family");
  ok(familyOf("door", 1, "d", 3).v === 3, "a forced variant wins");
  const lk = povLook({ id: "rina", top: "saree", topColor: "#c0392b", skin: "#b9805a", gender: "female", age: "adult" }, 4);
  ok(lk.sleeve === "short" && lk.skin === "#b9805a" && lk.bangles.length > 0, "a saree: short sleeve, her skin, churi on the wrists");
  ok(povLook({ top: "panjabi", topColor: "#ffffff" }).sleeve === "long" && povLook(null).skin.startsWith("#"), "a panjabi: long sleeve; no character: a default pair of arms");
  ok(povLook({ age: "child", top: "shirt" }).child && !povLook({ age: "child", top: "saree", gender: "female" }).bangles.length, "a child: smaller arms, no churi");
}

// ── a director's shot ──
{
  ok(readFpShot({ camera: [{ at: 0, shot: "wide" }] }, { sec: 4 }) === null && readFpShot(null, { sec: 4 }) === null, "a shot that is not first person is not read");
  const sc = readFpShot({ pov: "fp", povWho: "student", hands: [{ t: 0.05, hand: "R", verb: "pick_up", on: "pen1" }, { t: 0.3, hand: "R", verb: "write", on: "khata", text: "উত্তর:" }] }, { sec: 4, cast: [{ id: "student", top: "uniform", skin: "#c98e62" }] });
  ok(!!sc && sc.props.some((p) => p.kind === "pen") && sc.props.some((p) => p.kind === "notebook") && sc.look?.sleeve === "long", "an fp shot: props from the names the hands use, sleeves from the POV person");
  const tut = readFpShot({ camera: [{ pov: "FP" }], tutorial: "paper_boat" }, { sec: 18 });
  ok(!!tut && (tut.cards?.length ?? 0) === 6, "an fp shot with a tutorial plays the step set");
}

// ── every sample renders in every 2D style ──
{
  const all = [...FP_VERBS.map((v) => VERB_SAMPLES[v]), ...CLOTH_SAMPLES, ...Object.keys(TUTORIALS).map((id) => ({ label: id, scene: planTutorial(id) as FpScene, at: 3 }))];
  for (const style of ["rubberHose", "notebookDoodle", "lightShadow", "retro3d"]) {
    let bad: string | null = null;
    for (const s of all) {
      const html = renderToStaticMarkup(React.createElement(FPLayerAt, { scene: s.scene, style, sec: s.at, bare: true }));
      if (/NaN|undefined|Infinity/.test(html)) { bad = s.label; break; }
    }
    ok(!bad, `${style}: every sample renders, no NaN`, bad);
  }
}

// ── back-compat ──
{
  const golden = JSON.parse(readFileSync(GOLDEN_FILE, "utf8"));
  ok(JSON.stringify(stageGolden()) === JSON.stringify(golden), "stage-golden fingerprint unchanged");
}

console.log(failed ? `\n${failed} check(s) failed` : "\nall FP checks passed");
process.exit(failed ? 1 : 0);
