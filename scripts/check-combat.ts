/**
 * Combat by intensity (MASTER §6 item 37, A8, §1.7.3, §1.7.8), checked without a browser:
 *  - the planner is pure and seeded (same ask, same fight), never throws on junk, keeps T8's budgets;
 *  - intensity is capped by the tone (epic in a comic reel is slapstick; gentle lands nothing);
 *  - respect: no fight in a place of worship, no real people, an adult never strikes a child (a scolding finger),
 *    children only play (pillows, nothing lands), a woman is never the comic target, a blade never lands below
 *    epic and at epic is a cut-away, grapples go through the contract's grappleRefused;
 *  - its fields survive the contract validator (readShotV2), its hits and falls land on the contact bus on the
 *    frames they play, and the real 2D stage draws every moment of every fight;
 *  - old reels: the stage-golden fingerprint is unchanged.
 * Writes a stills sheet of fights at their moments: test-videos/combat/combat-sheet.png (LOOK at it).
 *   npm run check:combat            (--no-sheet skips the sheet)
 */
import { readFileSync } from "node:fs";
import { planFight, cappedLevel, levelOf, applyPatch, type FightAsk, type FightCtx, type PatchHint, type ShotPatch } from "../src/remotion/combat";
import { readShotV2, type ShotCtx } from "../src/remotion/stage/contract";
import { contactsFor } from "../src/remotion/stage/contact";
import type { Staging } from "../src/remotion/stage/types";
import { GOLDEN_FILE, stageGolden } from "./stage-golden";
import { drawShot, framesOf, reelOf, writeSheet, type Cell, type CastSpec } from "./sheet-kit";

let failed = 0, passed = 0;
const ok = (cond: unknown, what: string) => { if (cond) passed++; else { failed++; console.log(`FAIL ${what}`); } };
const safe = <T,>(f: () => T): T | Error => { try { return f(); } catch (e) { return e as Error; } };

const HEROIC: FightCtx["tone"] = { register: "heroic", intensity: 3, cap: { people: 3 } };
const ACTION: FightCtx["tone"] = { register: "tense", intensity: 2, cap: { people: 2 } };
const COMIC: FightCtx["tone"] = { register: "comic", intensity: 1, cap: { people: 1 } };
const GENTLE: FightCtx["tone"] = { register: "warm", intensity: 0, cap: { people: 0 } };
const hits = (p: ShotPatch, to?: string) => (p.actions ?? []).filter((a) => a.kind === "hit" && (!to || a.to === to));
const falls = (p: ShotPatch, who?: string) => (p.actions ?? []).filter((a) => a.kind === "fall" && (!who || a.who === who));

// ───────────── pure, lenient, within budget ─────────────
{
  const ask: FightAsk = { fighters: ["mango", "tiger"], intensity: "action", weapon: "stick", winner: "mango" };
  const a = planFight(ask, { tone: ACTION, seed: 5 }), b = planFight(ask, { tone: ACTION, seed: 5 }), c = planFight(ask, { tone: ACTION, seed: 6 });
  ok(JSON.stringify(a) === JSON.stringify(b), "the same ask and seed give the same fight");
  ok(JSON.stringify(a.beats) !== JSON.stringify(c.beats), "another seed gives another choreography");
  const junk: unknown[] = [null, undefined, 5, "x", {}, { fighters: "a" }, { fighters: [null, 3] }, { fighters: ["a", "b"], beats: "x", weapon: 7, intensity: {} }, { fighters: ["a", "b"], beats: [null, 3, { by: 9, move: {}, result: [] }] }];
  ok(junk.every((j) => !(safe(() => planFight(j as FightAsk, { tone: HEROIC, len: NaN, fps: -1 })) instanceof Error)), "the planner never throws on junk");
  ok(planFight({ fighters: ["a"] } as FightAsk).refused !== undefined, "one fighter is no fight (a note, no actions)");
  const big = planFight({ fighters: ["mango", "tiger"], intensity: "epic", beats: 12 }, { tone: HEROIC, seed: 2, shotId: "duel" });
  ok(big.beats.length <= 8 && (big.combat?.beats.length ?? 0) <= 8, "at most 8 beats (T8)");
  ok((big.curves?.length ?? 0) <= 4 && (big.vfx?.length ?? 0) <= 6, "curves ≤ 4 and vfx ≤ 6 per shot");
  const allT = [...(big.actions ?? []).map((x) => x.t), ...Object.values(big.actors ?? {}).flat().map((k) => k.t), ...(big.cam ?? []).map((k) => k.t)];
  ok(allT.every((t) => t >= 0 && t <= 1), "every time is within the shot");
  ok(Object.values(big.actors ?? {}).every((ks) => ks.every((k, i) => i === 0 || k.t > ks[i - 1].t)), "actor keys are in time order with one key per moment");
  ok(levelOf("epic") === 3 && levelOf("playful") === 0 && levelOf(2) === 2 && levelOf("nonsense", 1) === 1, "intensity words read");
}

// ───────────── intensity by tone ─────────────
{
  ok(cappedLevel("epic", COMIC) === 1 && cappedLevel("epic", HEROIC) === 3 && cappedLevel("action", GENTLE) === 0, "the tone caps the level (epic in a comic reel is slapstick)");
  ok(cappedLevel("epic", { register: "warm", intensity: 3, cap: { people: 3 } }) === 1, "a warm register carries slapstick at most");
  const g = planFight({ fighters: ["mango", "tiger"], intensity: "epic" }, { tone: GENTLE, seed: 1 });
  ok(g.level === 0 && hits(g).length === 0 && falls(g).length === 0 && !g.shakes?.length, "gentle: no blow lands, nobody falls, nothing shakes");
  const s = planFight({ fighters: ["mango", "tiger"], intensity: "slapstick", winner: "mango" }, { tone: COMIC, seed: 3 });
  ok(s.level === 1 && s.beats[s.beats.length - 1].result === "knockout_comic" && (s.vfx ?? []).some((v) => v.kind === "stars"), "slapstick ends on a comic knockout with stars");
  const e = planFight({ fighters: ["mango", "tiger"], intensity: "epic", winner: "tiger" }, { tone: HEROIC, seed: 3, shotId: "duel" });
  ok(e.level === 3 && (e.hints ?? []).some((h) => h.kind === "slowmo") && e.extra?.[0]?.replay.mode === "slowmo" && e.extra[0].link.of === "duel", "epic: slow motion on the big hit, with an instant replay linked to the shot");
  ok((e.cam ?? []).some((k) => k.size === "close" && /punch/.test(k.move ?? "")), "the decisive blow gets a punch-in");
  const act = planFight({ fighters: ["mango", "tiger"], intensity: "action", winner: "mango", beats: 6 }, { tone: ACTION, seed: 11 });
  ok((act.hints ?? []).some((h) => h.kind === "impact_frame") && (act.shakes ?? []).length > 0, "action: impact frames and shakes on the hits");
  ok(act.combat?.beats.some((x) => x.move === "grapple" && x.grapple?.kind === "throw") === true && act.notes.some((n) => /even beats/.test(n)), "a made-up fist fight includes a throw for grapple.ts, on even beats");
}

// ───────────── respect ─────────────
{
  const people = { babu: { minor: true }, khuku: { minor: true, female: true }, rina: { female: true }, pm: { real: true } };
  const w = planFight({ fighters: ["mango", "tiger"], intensity: "action" }, { tone: ACTION, place: "mosque courtyard" });
  ok(!!w.refused && !(w.actions?.length) && !w.combat, "no fight in a place of worship");
  const r = planFight({ fighters: ["mango", "pm"] }, { tone: ACTION, people });
  ok(!!r.refused && !(r.actions?.length), "real people never fight");
  const ac = planFight({ fighters: ["kalam", "babu"], intensity: "action", beats: [{ by: "kalam", move: "punch", result: "hit" }, { by: "kalam", move: "throw" }] }, { tone: ACTION, people });
  ok(hits(ac).length === 0 && falls(ac).length === 0 && (ac.actors?.kalam ?? []).some((k) => k.pose === "fingerUp") && ac.notes.some((n) => /never strikes a child/.test(n)), "an adult never strikes a child: a scolding finger instead");
  ok((ac.combat?.beats ?? []).every((x) => x.move === "threat"), "the refused beats are threats in the combat record (no grapple on a child)");
  const kids = planFight({ fighters: ["babu", "khuku"], intensity: "epic", weapon: "sword" }, { tone: ACTION, people });
  ok(kids.level === 0 && hits(kids).length === 0 && (kids.things ?? []).every((t) => t.words === "pillow") && kids.notes.some((n) => /pillows/.test(n)), "children only play: pillows, nothing lands");
  const woman = planFight({ fighters: ["kalam", "rina"], intensity: "slapstick", beats: [{ by: "kalam", move: "punch", result: "hit" }, { by: "rina", move: "punch", result: "knockdown" }] }, { tone: COMIC, people });
  ok(hits(woman, "rina").length === 0 && hits(woman, "kalam").length === 1 && falls(woman, "kalam").length === 1, "a woman is never the comic target: she dodges; she may land hers");
  const sw = planFight({ fighters: ["ronin", "ninja"], intensity: "action", weapon: "sword", beats: [{ by: "ronin", move: "slash", result: "hit" }, { by: "ninja", move: "thrust", result: "knockdown" }] }, { tone: ACTION });
  ok(hits(sw).length === 0 && sw.beats.every((x) => x.result === "parry" || x.result === "clash"), "a blade never lands below epic (parry or clash)");
  const sw3 = planFight({ fighters: ["ronin", "ninja"], intensity: "epic", weapon: "sword", beats: [{ by: "ronin", move: "slash", result: "clash" }, { by: "ronin", move: "overhead", result: "knockdown" }] }, { tone: HEROIC });
  ok(hits(sw3).length === 0 && falls(sw3, "ninja").length === 1 && (sw3.cam ?? []).some((k) => k.cut && k.on === "ronin" && k.size === "close") && (sw3.hints ?? []).some((h) => h.kind === "cutaway"), "epic blade: the blow is implied (cut-away to the striker, the other falls off-camera)");
  ok((sw3.things ?? []).some((t) => t.words === "sword") && (planFight({ fighters: ["a", "b"], weapon: "sword" }, { tone: COMIC }).things ?? []).every((t) => t.words === "wooden sword"), "weapon detail by intensity: a wooden sword in slapstick");
  const vf = [ac, kids, woman, sw, sw3, planFight({ fighters: ["a", "b"], intensity: "epic", weapon: "magic" }, { tone: HEROIC })].flatMap((p) => p.vfx ?? []);
  ok(vf.every((v) => ["stars", "sparks", "bolt", "beam", "burst", "smoke"].includes(v.kind)), "never graphic: only stars, sparks, bolts and puffs");
}

// ───────────── it plays: the contract, the contact bus, the stage ─────────────
const CAST: CastSpec[] = [
  { id: "mango", topColor: "#e0702a", top: "tshirt", bottom: "shorts", bottomColor: "#222", build: "stout" },
  { id: "tiger", topColor: "#f2c94c", top: "tshirt", bottom: "shorts", bottomColor: "#444", skin: "#8d5a37" },
  { id: "rina", gender: "female", top: "saree", topColor: "#c2185b", bottom: "skirt", bottomColor: "#c2185b", hair: "bun", skin: "#d9a77e" },
  { id: "kalam", top: "shirt", topColor: "#5b8c3a", bottom: "lungi", bottomColor: "#2f5f9e", build: "stout", skin: "#a8683f" },
  { id: "babu", age: "child", top: "shirt", topColor: "#ffffff", bottom: "shorts", bottomColor: "#1f4e9c", skin: "#b67a4c" },
  { id: "khuku", gender: "female", age: "child", top: "shirt", topColor: "#ffffff", bottom: "skirt", bottomColor: "#1f4e9c" },
];
const SET = { place: "outdoor", light: "day", backdrop: "village" };
const cell = (label: string, ask: FightAsk, ctx: FightCtx, tone: unknown, sec = 4, at = [0.2, 0.45, 0.7, 0.92], replay = false): Cell => {
  const patch = planFight(ask, { len: sec * 30, fps: 30, seed: label, shotId: "play", ...ctx });
  return { label, cast: CAST, tone, set: SET, patch, sec, at, ...(replay ? { replayAt: [0.2, 0.6] } : {}) };
};
const CELLS: Cell[] = [
  cell("playful pillows (kids)", { fighters: ["babu", "khuku"], intensity: "playful", weapon: "pillow" }, { tone: GENTLE, people: { babu: { minor: true }, khuku: { minor: true, female: true } } }, "gentle", 3),
  cell("slapstick fists", { fighters: ["kalam", "mango"], intensity: "slapstick", winner: "kalam" }, { tone: COMIC }, "comic"),
  cell("action lathi", { fighters: ["mango", "tiger"], intensity: "action", weapon: "stick", winner: "mango" }, { tone: ACTION }, "adventure"),
  cell("epic fists + replay", { fighters: ["tiger", "mango"], intensity: "epic", winner: "tiger" }, { tone: HEROIC }, { preset: "stylised", register: "heroic", intensity: 3 }, 4, [0.3, 0.6, 0.8, 0.95], true),
  cell("epic swords (implied)", { fighters: ["mango", "tiger"], intensity: "epic", weapon: "sword", winner: "mango" }, { tone: HEROIC }, { preset: "stylised", register: "heroic", intensity: 3 }),
  cell("magic duel", { fighters: ["rina", "tiger"], intensity: "action", weapon: "magic", winner: "rina" }, { tone: ACTION, people: { rina: { female: true } } }, "adventure"),
  cell("adult vs child: threat", { fighters: ["kalam", "babu"], intensity: "action" }, { tone: ACTION, people: { babu: { minor: true } } }, "adventure", 3),
];
{
  // the contract keeps the fight
  const p = CELLS[2].patch;
  const sc: ShotCtx = { index: 0, shotCount: 1, shotIds: ["play"], who: new Set(["mango", "tiger"]), pieces: new Set(), minors: new Set(), peopleIntensity: 2, set: 0, prevSet: null, notes: [] };
  const v2 = readShotV2({ combat: p.combat, curves: p.curves }, sc);
  ok(v2.combat?.beats.length === p.combat?.beats.length && (v2.curves?.length ?? 0) === (p.curves?.length ?? 0), `the fight survives the contract validator${sc.notes.length ? ` (${sc.notes.join("; ")})` : ""}`);
  // the bus: every hit lands on its frame, every fall too
  let busOk = true, drawn = 0, bad: string | null = null;
  for (const c of CELLS) {
    const r = safe(() => reelOf(c));
    if (r instanceof Error) { bad = `${c.label}: ${r.message}`; continue; }
    const tl = r.tl, st = tl.staging as Staging, len = framesOf(tl)[0];
    const bus = contactsFor(st, tl).filter((x) => x.shot === 0);
    for (const h of hits(c.patch)) if (!bus.some((x) => x.kind === "hit" && x.by === h.who && Math.abs(x.at - Math.round(h.t * len)) <= 1)) busOk = false;
    for (const f of falls(c.patch)) if (!bus.some((x) => x.kind === "fall" && Math.abs(x.at - Math.round(f.t * len) - 6) <= 2)) busOk = false;
    for (const u of [0, 0.3, 0.55, 0.8, 0.99]) { const h = safe(() => drawShot(tl, 0, Math.round(u * (len - 1)))); if (h instanceof Error) bad = `${c.label} @${u}: ${h.message}`; else if (h.length > 2000) drawn++; }
  }
  ok(busOk, "every hit and fall lands on the contact bus on the frame it plays");
  ok(!bad && drawn === CELLS.length * 5, `the 2D stage draws every moment of every fight${bad ? `: ${bad}` : ""}`);
  ok(applyPatch(CELLS[0].patch as never, null) === CELLS[0].patch as never && applyPatch({ cam: [{ t: 0, size: "wide" }] }, { notes: [] }).cam.length === 1, "applyPatch: no patch, no change");
  { // a new reel: the plan's camera becomes things to be seen, and the shot's own keys stay
    const had = { cam: [{ t: 0, size: "wide" }], actors: { a: [], b: [] } } as never as Parameters<typeof applyPatch>[0], hints: PatchHint[] = [], out = applyPatch(had, { notes: [], cam: [{ t: 0, size: "wide" }, { t: 0.4, size: "close", on: "a", move: "punch_in" }, { t: 0.6, size: "medium", on: "b" }] } as never, { hints, scene: 2 });
    ok(JSON.stringify(out.cam) === JSON.stringify(had.cam) && hints.length === 2 && hints.every((h) => h.scene === 2 && h.t1 > h.t0) && hints[0].who === "a" && hints[0].t1 === 0.6 && hints[1].who === "b", `applyPatch: a new reel gets hints and no camera key (${JSON.stringify(hints)})`);
  }
}

// ───────────── old reels ─────────────
ok(JSON.stringify(stageGolden()) === JSON.stringify(JSON.parse(readFileSync(GOLDEN_FILE, "utf8"))), "old reels: the stage-golden fingerprint is unchanged");

(async () => {
  if (!process.argv.includes("--no-sheet")) {
    const { file, errors } = await writeSheet(CELLS, "test-videos/combat/combat-sheet.png", 4);
    ok(!errors.length, `the stills sheet draws${errors.length ? `: ${errors.slice(0, 3).join(" | ")}` : ""}`);
    console.log(`sheet ${file}`);
  }
  console.log(`\ncheck:combat ${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
