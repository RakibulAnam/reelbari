/**
 * Hands, grips, roles and professions (MASTER §6 item 23, A16h), checked without a browser:
 *  - hand shapes: every shape in every 2D style gives finite geometry that reads (a fist folds, a point points,
 *    a thumbs-up's thumb stands up from a level forearm), junk words never throw, and every one renders;
 *  - grips: props sit in the right socket at the right angle (a lathi across the fist, an umbrella's canopy up, a
 *    cup level whatever the arm does, a basket on the crown, a kolshi at the hip), unknown props get a fallback;
 *  - gestures: a salam lands on the heart, a namaste's palms meet;
 *  - motions: keys in range, events name real sounds, contacts and effects (or are cues), held props exist;
 *  - roles: the named roles and the v3 rows exist, every reference resolves, Bangla names find them, seeded
 *    instances vary per cast member and repeat per seed, the respect rules hold (rule 22, 47, 49, 12);
 *  - playing: the tea-seller pours (tea_pour fires), the rickshaw-puller pedals, the net opens; every role renders
 *    in every style;
 *  - old reels: the stage-golden fingerprint is unchanged.
 *   npm run check:roles
 */
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BOTTOMS, EXTRAS, HAIRS, TOPS } from "../src/remotion/vocab";
import { POSES, solve, type Pose } from "../src/remotion/stage/rig";
import { CONTACT_KINDS } from "../src/remotion/stage/contact";
import { VFX_KINDS } from "../src/remotion/stage/types";
import { SFX_IDS } from "../src/lib/sound/sfx";
import {
  GESTURE_NAMES, HAND_KINDS, HAND_STYLES, HandArt, PROP_GRIPS, fingerCurls, gesturePose, gripFor, handFrame, handShape, placeProp, readGesture, readHandKind, readProp, readSocket,
} from "../src/remotion/character/hands";
import { MOTIONS, MOTION_EVENT_KINDS, PROP_ART, RoleProp, ROLES, ROLE_BY_ID, RoleFigure, castRole, checkRoleUse, motionAt, motionEvents, readRole, roleFrame, withAction } from "../src/remotion/character/roles";
import { GOLDEN_FILE, stageGolden } from "./stage-golden";

let failed = 0, passed = 0;
const ok = (cond: unknown, what: string) => { if (cond) passed++; else { failed++; console.log(`FAIL ${what}`); } };
const fin = (n: unknown) => typeof n === "number" && Number.isFinite(n);
const STAND = POSES.stand;

// ───────────── hand shapes ─────────────
for (const junk of [undefined, null, 4, {}, "", "spaceship", "THUMB"]) {
  let threw = false; try { handShape(junk as string, junk as string); readHandKind(junk); } catch { threw = true; }
  ok(!threw, `junk hand words never throw (${JSON.stringify(junk)})`);
}
ok(readHandKind("নমস্কার") === "namaste" && readHandKind("thumb") === "thumbs_up" && readHandKind("power") === "grip_cylinder", "hand aliases resolve, Bangla included");
let allFinite = true, rendered = 0;
for (const k of HAND_KINDS) for (const st of HAND_STYLES) {
  const g = handShape(k, st, { sec: 0.4 });
  const pts = [...g.ext, ...g.curled, ...(g.thumb ? [g.thumb] : [])].flatMap((s) => s.pts);
  if (!pts.every((p) => fin(p.x) && fin(p.y)) || !fin(g.grip.x) || !fin(g.grip.y)) allFinite = false;
  try { const html = renderToStaticMarkup(React.createElement("svg", null, React.createElement(HandArt, { geo: g, frame: handFrame({ x: 0, y: 0 }, 30), skin: "#c98e62" }))); if (html.includes("<path") || html.includes("<circle")) rendered++; } catch { /* counted below */ }
}
ok(allFinite, "every hand shape in every style has finite geometry");
ok(rendered === HAND_KINDS.length * HAND_STYLES.length, `every hand shape renders in every style (${rendered}/${HAND_KINDS.length * HAND_STYLES.length})`);
const fist = handShape("fist", "flat"), point = handShape("point", "flat"), open = handShape("open", "flat");
ok(fist.curled.length === 4 && fist.ext.length === 0 && fist.thumbFront, "a fist folds all four fingers over the palm, thumb across");
ok(point.ext.length === 1 && !!point.tip && point.tip.x >= 38, "a point leaves only the index out, with a tip");
ok(open.ext.length === 4 && open.curled.length === 0, "an open hand has four straight fingers");
const up = handShape("thumbs_up", "flat").thumb!.pts[2], down = handShape("thumbs_down", "flat").thumb!.pts[2];
ok(up.y > 20 && down.y < -20, "thumbs-up's thumb stands to the thumb side, thumbs-down's to the other");
ok(handShape("grip_cylinder", "flat").curled.length === 4, "a power grip folds its fingers in front (round the held thing)");
ok(handShape("fist", "stick").palm === null && handShape("fist", "stick").dot > 0, "the stickman's fist is a dot");
const pinch = handShape("pinch", "flat");
ok(Math.hypot(pinch.thumb!.pts[2].x - pinch.grip.x, pinch.thumb!.pts[2].y - pinch.grip.y) < 12, "a pinch holds at its thumb tip");
ok(fingerCurls("fist").length === 5 && fingerCurls("open").every((c) => c < 0.1) && fingerCurls("fist")[1] === 1, "finger curls for a 3D rig");
// the frame: a hanging forearm puts the thumb side forward, a level forearm puts it up
const hang = handFrame({ x: 0, y: 0 }, 0), level = handFrame({ x: 0, y: 0 }, 90);
ok(hang.v.x > 0.99 && level.v.y < -0.99 && level.u.x > 0.99, "hand frame: thumb forward when the arm hangs, up when the forearm is level");

// ───────────── grips ─────────────
const g0 = gripFor("flux capacitor");
ok(g0.socket === "hand.r" && g0.hand === "grip_cylinder", "an unknown prop gets a power grip in the near hand");
ok(readProp("লাঠি") === "lathi" && readProp("Gamcha") === "gamchha" && readSocket("head") === "head-carry" && readSocket("left") === "hand.l" && readSocket("nope") === null, "prop and socket words resolve");
ok(gripFor("basket").socket === "head-carry" && gripFor("kolshi").socket === "hip" && gripFor("gamchha").socket === "shoulder" && gripFor("net").socket === "both", "props default to their socket");
ok(gripFor("net", null, "shoulder").socket === "shoulder" && gripFor("gamchha", null, "hand.r").hand === "grip_cylinder", "a socket can be overridden; a worn thing taken in hand gets a grip");
ok(gripFor("net", { holds: [{ prop: "net", socket: "shoulder" }] }).socket === "shoulder", "a role's hold moves the prop");
const pose = (armN: [number, number], armF: [number, number] = [-6, 2]): Pose => ({ ...STAND, armN, armF });
const at = (prop: string, p: Pose) => placeProp(gripFor(prop), solve(p), p);
const wrap = (d: number) => ((d % 360) + 540) % 360 - 180;
const caneHang = at("cane", pose([6, 0])), lathiHang = at("lathi", pose([6, 0]));
ok(Math.abs(Math.abs(wrap(caneHang.rot)) - 90) < 25, `a cane lies across the fist of a hanging arm (rot ${caneHang.rot.toFixed(0)})`);
ok(Math.abs(Math.abs(wrap(lathiHang.rot)) - 180) < 40, `a lathi carried at the side points down along the leg (rot ${lathiHang.rot.toFixed(0)})`);
ok(Math.abs(wrap(at("umbrella", pose([60, 90])).rot)) < 15, "an umbrella held with a level forearm has its canopy up");
ok([pose([6, 12]), pose([150, 196]), pose([60, 170])].every((p) => at("cup", p).rot === 0 && at("tray", p).rot === 0), "a cup and a tray stay level whatever the arm does");
{
  const p = STAND, s = solve(p), b = at("basket", p), k = at("kolshi", p), lt = at("lathi", pose([6, 0]));
  ok(b.y < s.head.y - 70 && Math.abs(b.x - s.head.x) < 30, "a basket rides the crown of the head");
  ok(Math.hypot(k.x - s.hpN.x, k.y - s.hpN.y) < 60, "a kolshi sits at the hip");
  ok(Math.hypot(lt.x - s.haN.x, lt.y - s.haN.y) < 30 && lt.hand === "N", "a held prop sits in the hand");
  const n = placeProp(gripFor("oar"), s, p);
  ok(n.hand === "both" && Math.abs(n.x - (s.haN.x + s.haF.x) / 2) < 25, "a two-hand prop sits between the hands");
  const far = placeProp(gripFor("tasbih", null, "hand.l"), s, p), ek = placeProp(gripFor("ektara"), s, p);
  ok(far.hand === "F" && far.behind && ek.hand === "F" && !ek.behind, "a far-hand prop goes behind the body, an instrument held out in front does not");
}
ok(Object.keys(PROP_GRIPS).every((id) => !!PROP_ART[id]), `every gripped prop has art (${Object.keys(PROP_GRIPS).filter((id) => !PROP_ART[id]).join(",") || "all"})`);
let propsRender = 0;
for (const id of Object.keys(PROP_ART)) for (const st of HAND_STYLES) try { renderToStaticMarkup(React.createElement("svg", null, React.createElement(RoleProp, { id, style: st, state: { open: 0.7, tilt: 0.5 } }))); propsRender++; } catch { /* counted */ }
ok(propsRender === Object.keys(PROP_ART).length * 3, "every prop renders in every style");

// ───────────── gestures ─────────────
ok(readGesture("সালাম") === "salam" && readGesture("pray") === "dua" && readGesture("dance") === null, "gesture words resolve");
{
  const sal = gesturePose("salam", STAND), s = solve(sal.pose);
  const heart = { x: s.chest.x + (s.hip.x - s.chest.x) * 0.25 + 22, y: s.chest.y + (s.hip.y - s.chest.y) * 0.3 };
  ok(Math.hypot(s.haN.x - heart.x, s.haN.y - heart.y) < 50 && sal.hands[0] === "salam", `a salam lays the hand on the heart (${Math.hypot(s.haN.x - heart.x, s.haN.y - heart.y).toFixed(0)} px)`);
  const nam = solve(gesturePose("namaste", STAND).pose);
  ok(Math.hypot(nam.haN.x - nam.haF.x, nam.haN.y - nam.haF.y) < 40, "a namaste's palms meet");
  ok(GESTURE_NAMES.every((g) => { const r = gesturePose(g, STAND); return fin(r.pose.armN[0]) && !!r.hands[0]; }), "every gesture poses and shapes a hand");
  ok(gesturePose("nonsense", STAND).pose === STAND, "an unknown gesture leaves the pose alone");
}

// ───────────── motions ─────────────
const VFX_OK = new Set<string>([...VFX_KINDS, "ripple", "splash", "bubbles", "foam", "dust_front", "debris", "chalk_dust", "paint_drip", "spray", "letters", "poof"]);
const CONTACT_OK = new Set<string>([...CONTACT_KINDS, "splash", "clash", "collapse", "write_stroke", "tug_pull"]);
const SFX_OK = new Set(SFX_IDS);
const badEvents: string[] = [], badKeys: string[] = [], badHolds: string[] = [];
for (const m of Object.values(MOTIONS)) {
  if (!m.keys.every((k) => k.t >= 0 && k.t <= 1 && ["lean", "head", "hip"].every((f) => k[f as "lean"] === undefined || fin(k[f as "lean"])))) badKeys.push(m.id);
  for (const e of m.events ?? []) {
    const good = (MOTION_EVENT_KINDS as readonly string[]).includes(e.kind) && (e.kind === "sound" ? SFX_OK.has(e.id) : e.kind === "vfx" ? VFX_OK.has(e.id) : e.kind === "contact" ? CONTACT_OK.has(e.id) : /^[a-z_]+$/.test(e.id));
    if (!good) badEvents.push(`${m.id}:${e.kind}.${e.id}`);
  }
  for (const h of m.holds ?? []) if (!PROP_GRIPS[h.prop] || !PROP_ART[h.prop]) badHolds.push(`${m.id}:${h.prop}`);
}
ok(!badKeys.length, `motion keys in range (${badKeys.join(", ")})`);
ok(!badEvents.length, `motion events name real sounds, contacts and effects (${badEvents.join(", ")})`);
ok(!badHolds.length, `motion holds are known props (${badHolds.join(", ")})`);
ok(motionAt(null, 3).hands === null && motionAt(MOTIONS.pedal, NaN).phase === 0, "motionAt is lenient");
ok(motionEvents(MOTIONS.ektara_sing, 0, 3.01).filter((e) => e.id === "ektara_pluck").length === 6, "a looping motion fires its events every cycle");

// ───────────── roles ─────────────
const ids = ROLES.map((r) => r.id);
ok(new Set(ids).size === ids.length, "role ids are unique");
const NAMED = ["tea_seller", "rickshaw_puller", "teacher", "fisher", "farmer", "vendor", "constable", "doctor", "baul", "sufi_fakir"];
const V3 = ["cpp_volunteer", "fire_warden", "garden_babu", "jatra_king", "jatra_villain", "bibek", "baul", "sufi_fakir"];
ok(NAMED.every((r) => ROLE_BY_ID[r]), "the roles the task names exist");
ok(V3.every((r) => ROLE_BY_ID[r]?.v3), "the v3 rows exist (MASTER §2.2)");
const bad: string[] = [];
for (const r of ROLES) {
  if (!POSES[r.stance.pose]) bad.push(`${r.id}: stance ${r.stance.pose}`);
  for (const m of [...r.idle, ...r.actions]) if (!MOTIONS[m]) bad.push(`${r.id}: motion ${m}`);
  for (const h of [...r.holds, ...(r.alt ?? []).flat()]) if (!PROP_GRIPS[h.prop] || !PROP_ART[h.prop]) bad.push(`${r.id}: prop ${h.prop}`);
  for (const t of r.menu.top) if (!(TOPS as readonly string[]).includes(t)) bad.push(`${r.id}: top ${t}`);
  for (const t of r.menu.bottom) if (!(BOTTOMS as readonly string[]).includes(t)) bad.push(`${r.id}: bottom ${t}`);
  for (const t of r.menu.hair ?? []) if (!(HAIRS as readonly string[]).includes(t)) bad.push(`${r.id}: hair ${t}`);
  for (const t of r.menu.extras ?? []) if (!(EXTRAS as readonly string[]).includes(t)) bad.push(`${r.id}: extra ${t}`);
  if (!r.name.bn || !r.says) bad.push(`${r.id}: names`);
}
ok(!bad.length, `every role's pose, motions, props and costume menu resolve (${bad.slice(0, 6).join("; ")})`);
ok(readRole("চা-ওয়ালা")?.id === "tea_seller" && readRole("রিকশাওয়ালা")?.id === "rickshaw_puller" && readRole("বাউল")?.id === "baul" && readRole("policeman")?.id === "constable", "roles are found by Bangla and English names");
ok(readRole("the old tea seller at the corner")?.id === "tea_seller" && readRole("a spaceship") === null && readRole(42) === null, "roles are found inside a phrase; unknown is null");
// respect
const baul = ROLE_BY_ID.baul, fakir = ROLE_BY_ID.sufi_fakir;
ok([baul, fakir].every((r) => r.respect?.includes("spiritual") && r.respect.includes("never_comic") && !r.aliases.some((a) => /beggar|bhikkhuk|ভিক্ষুক/.test(a))), "rule 47: Baul and Sufi fakir are seekers, never beggars or the joke");
ok(["constable", "oc", "soldier", "darwan"].every((r) => ROLE_BY_ID[r].respect?.includes("no_insignia")), "rule 12: uniforms carry no real insignia");
const minor = checkRoleUse("constable", { minor: true });
ok(minor.ok && minor.role?.id === "student" && minor.notes.some((n) => /rule 22/.test(n)), "rule 22: a minor never plays an adult worker; plays a student");
ok(checkRoleUse("student", { minor: true }).role?.id === "student", "a student role may be a minor");
ok(checkRoleUse("imam", { tone: "comic" }).notes.some((n) => /never the joke/.test(n)), "rules 8, 47: religious roles in a comic beat are flagged");
ok(!checkRoleUse("garden_babu").ok && checkRoleUse("garden_babu", { reviewed: ["garden_babu"] }).ok, "rule 49: a community role needs a reviewed pack");
ok(!checkRoleUse("freedom_fighter", { era: 2020 }).ok && checkRoleUse("freedom_fighter", { era: 1971 }).ok, "era-locked roles stay in their years");
ok(checkRoleUse("purohit").wide && checkRoleUse("muezzin").wide, "rituals are framed wide");
ok(!checkRoleUse("nobody").ok, "an unknown role is refused (keep the archetype)");
// seeded variation
const a1 = castRole("vendor", 99, "h1")!, a2 = castRole("vendor", 99, "h1")!;
ok(JSON.stringify({ ...a1, role: 0, idle: a1.idle.id, action: a1.action.id }) === JSON.stringify({ ...a2, role: 0, idle: a2.idle.id, action: a2.action.id }), "the same seed and cast member give the same instance");
const many = Array.from({ length: 12 }, (_, i) => castRole("vendor", 99, `h${i}`)!);
const looks = new Set(many.map((m) => `${m.menu.top}/${m.menu.topColor}/${m.menu.bottomColor}/${m.holds.map((h) => h.prop).join("+")}`));
ok(looks.size >= 6, `twelve hawkers in one reel do not look alike (${looks.size} distinct)`);
ok(new Set(many.map((m) => m.offset.toFixed(2))).size >= 10, "their idle loops are out of step");
ok(castRole(null, 1) === null && castRole("teacher", NaN) !== null, "castRole is lenient");
ok(castRole("teacher", 3, "x", { gender: "female" })!.gender === "female" && castRole("rickshaw_puller", 3, "x", { gender: "female" })!.gender === "male", "a fixed gender is kept where the role allows it");
// playing
{
  const tea = castRole("tea_seller", 5, "mama")!;
  const mid = roleFrame(tea, 2 + 2.4 * 0.5, { action: { start: 2 } });
  ok(mid.mode === "action" && (mid.prop.pour ?? 0) > 0.9 && mid.holds.some((h) => h.prop === "kettle") && mid.holds.some((h) => h.prop === "tea_glass"), "the tea-seller pours: kettle high, glass low, the stream on");
  ok(mid.pose.armN[0] > 100 && solve(mid.pose).haN.y < solve(mid.pose).shN.y - 30, "the kettle is raised above the shoulder, clear of the face");
  let fired = 0;
  for (let f = 0; f < 150; f++) fired += roleFrame(tea, f / 30, { action: { start: 2 } }).events.filter((e) => e.id === "tea_pour").length;
  ok(fired === 1, `tea_pour fires once per pour (${fired})`);
  ok(roleFrame(tea, 0.5).mode === "idle" && roleFrame(tea, 8, { action: { start: 2 } }).mode === "idle", "before and after the action, the idle plays");
  const rick = castRole("rickshaw_puller", 5)!;
  const l1 = roleFrame(rick, 1, { action: { start: 0, dur: 10 } }).pose.legN[0], l2 = roleFrame(rick, 1.2, { action: { start: 0, dur: 10 } }).pose.legN[0];
  ok(Math.abs(l1 - l2) > 15, "the rickshaw-puller pedals (legs move)");
  const fish = castRole("fisher", 5)!;
  ok((roleFrame(fish, 0.1, { action: { start: 0 } }).prop.open ?? 0) < 0.2 && (roleFrame(fish, 2.4, { action: { start: 0 } }).prop.open ?? 0) > 0.9, "the fisher's net opens as it is cast");
  ok(roleFrame(fish, 0.3, { action: { start: 0 } }).holds.find((h) => h.prop === "net")?.socket === "both" && roleFrame(fish, 0.3).holds.find((h) => h.prop === "net")?.socket !== undefined, "the net moves from the shoulder to both hands while casting");
  const teacher = withAction(castRole("teacher", 5)!, "write_board");
  ok(roleFrame(teacher, 0.5, { action: { start: 0, dur: 3 } }).holds.some((h) => h.prop === "chalk"), "the teacher takes the chalk to write on the board");
  const mech = castRole("mechanic", 5)!;
  ok(roleFrame({ ...mech, idle: MOTIONS.wipe_brow }, 1, { action: { start: 0.5, dur: 3 } }).holds.map((h) => h.prop).join() === "wrench", "an action takes back what the idle borrowed (the wrench, not the gamchha)");
  let junkOk = true; try { roleFrame(tea, NaN, { action: { start: NaN } }); roleFrame(tea, -5, { fps: 0 }); } catch { junkOk = false; }
  ok(junkOk, "roleFrame never throws on bad times");
}
// every role renders in every style, idle and mid-action
let figs = 0, figFail: string[] = [];
for (const r of ROLES) for (const t of ["flatCartoon", "notebookDoodle", "stickman"]) {
  const inst = castRole(r, 7, r.id)!;
  try {
    for (const sec of [0.3, 1.2]) renderToStaticMarkup(React.createElement("svg", null, React.createElement(RoleFigure, { inst, template: t, sec, action: sec > 1 ? { start: 0.8 } : null })));
    figs++;
  } catch (e) { figFail.push(`${r.id}/${t}: ${(e as Error).message.slice(0, 60)}`); }
}
ok(!figFail.length, `every role renders in every style (${figs}; ${figFail.slice(0, 3).join(" | ")})`);

// ───────────── old reels ─────────────
ok(JSON.stringify(stageGolden()) === JSON.stringify(JSON.parse(readFileSync(GOLDEN_FILE, "utf8"))), "old reels: the stage-golden fingerprint is unchanged");

console.log(`${passed} passed, ${failed} failed · ${HAND_KINDS.length} hand shapes, ${Object.keys(PROP_GRIPS).length} gripped props, ${Object.keys(MOTIONS).length} motions, ${ROLES.length} roles`);
process.exit(failed ? 1 : 0);
