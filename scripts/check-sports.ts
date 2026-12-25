/**
 * Sports and non-fiction planners (MASTER §6 item 37, 11 §2–3), checked without a browser:
 *  - a sports beat in words (Bangla or English) reads to the right sport and beat, with the cast from the teams;
 *  - each planner (kabaddi, cricket, football, boat race, kite, carrom, badminton, race) is pure, never throws on
 *    junk, keeps T8's budgets (curves ≤ 4, overlays ≤ 6, paths ≤ 3, crowds ≤ 2) and emits what the beat says
 *    (tags, a hold for grapple.ts, a six over the rope, a run-out with its replay, a goal and a keeper's dive ...);
 *  - children play by the children's rule (no tackle of a child by an adult);
 *  - non-fiction: the archival grade follows the era, re-enactments are labelled, a figure needs a source, 1971 is
 *    flagged for review;
 *  - the fields survive the contract validator and the real 2D stage draws every moment.
 * Writes a stills sheet: test-videos/sports/sports-sheet.png (LOOK at it).
 *   npm run check:sports            (--no-sheet skips the sheet)
 */
import { ten } from "./fixtures/sport/ten";
import { planBadminton, planBoatRace, planCarrom, planCricket, planDoc, planDocReel, planFootball, planKabaddi, planKiteFight, planRace, planSport, readSportBeat, type SportCtx, type SportPlan } from "../src/remotion/sports";
import { readShotV2, type ShotCtx } from "../src/remotion/stage/contract";
import { bodyFor, bodyOf, fieldsRecipe, solve, whoIs } from "../src/remotion/recipe";
import { freeOf } from "../src/remotion/recipe/build/marks";
import { arenaOf, gameAt, GAMES } from "../src/remotion/world/arena";
import { gameIn, playOf, tellContests } from "../src/remotion/sports/contest";
import { drawShot, framesOf, reelOf, writeSheet, type Cell, type CastSpec } from "./sheet-kit";

let failed = 0, passed = 0;
const ok = (cond: unknown, what: string) => { if (cond) passed++; else { failed++; console.log(`FAIL ${what}`); } };
const safe = <T,>(f: () => T): T | Error => { try { return f(); } catch (e) { return e as Error; } };

const CTX: SportCtx = { len: 150, fps: 30, seed: 9, shotId: "play", teams: { a: { name: "লাল দল", players: ["rafiq", "kalam"] }, b: { name: "নীল দল", players: ["mango", "tiger", "dada"] } }, score: [12, 9], official: "umpire", tone: { register: "comic", intensity: 1, cap: { people: 1 } } };
const budget = (p: SportPlan) => (p.curves?.length ?? 0) <= 4 && (p.overlay?.length ?? 0) <= 6 && (p.paths?.length ?? 0) <= 3 && (p.crowds?.length ?? 0) <= 2 && (p.vfx?.length ?? 0) <= 6;

// ───────────── words → beats ─────────────
{
  const k = readSportBeat("raider tags two and escapes", CTX);
  ok(k?.sport === "kabaddi" && k.beat.raider === "rafiq" && k.beat.tags === 2 && k.beat.outcome === "escape" && k.beat.defenders.includes("mango"), "\"raider tags two and escapes\" reads as a kabaddi raid");
  const k2 = readSportBeat("কাবাডি: রাফিককে তিনজন মিলে ধরে ফেলল", CTX);
  ok(k2?.sport === "kabaddi" && k2.beat.outcome === "caught", "a Bangla raid that is caught reads");
  ok(readSportBeat("ছক্কা! বল মাঠের বাইরে", CTX)?.sport === "cricket" && (readSportBeat("ছক্কা!", CTX)?.beat as { kind: string }).kind === "six", "ছক্কা is a six");
  ok((readSportBeat("kalam is run out by a direct hit", CTX)?.beat as { kind: string; batter: string }).kind === "run_out" && (readSportBeat("kalam is run out", CTX)?.beat as { batter: string }).batter === "kalam", "a run-out names its batter from the words");
  ok((readSportBeat("keeper dives but it's a goal!", CTX)?.beat as { kind: string }).kind === "goal" && (readSportBeat("great save by the keeper", CTX)?.beat as { kind: string }).kind === "save", "football: goal and save");
  ok(readSportBeat("নৌকাবাইচ", CTX)?.sport === "boat_race" && readSportBeat("ভো কাট্টা! ঘুড়ি কাটা", CTX)?.sport === "kite" && readSportBeat("carrom queen pocketed", CTX)?.sport === "carrom" && readSportBeat("a smash wins the point", CTX)?.sport === "badminton" && readSportBeat("sports day race, photo finish", CTX)?.sport === "race", "boat race, kite, carrom, badminton, race read");
  ok(readSportBeat("they drink tea", CTX) === null && planSport("they drink tea", CTX).sport === "none", "words with no sport give nothing, not an error");
}

// ───────────── each planner ─────────────
const ALL: [string, () => SportPlan][] = [
  ["kabaddi escape", () => planKabaddi({ raider: "rafiq", defenders: ["mango", "tiger", "dada"], tags: 2, outcome: "escape" }, CTX)],
  ["kabaddi caught", () => planKabaddi({ raider: "rafiq", defenders: ["mango", "tiger", "dada"], tags: 1, outcome: "super_tackle" }, CTX)],
  ["cricket six", () => planCricket({ kind: "six", batter: "kalam", bowler: "mango", umpire: "umpire" }, CTX)],
  ["cricket run-out", () => planCricket({ kind: "run_out", batter: "kalam", bowler: "mango", fielder: "tiger", umpire: "umpire" }, CTX)],
  ["cricket bowled", () => planCricket({ kind: "bowled", batter: "kalam", bowler: "mango" }, CTX)],
  ["cricket catch", () => planCricket({ kind: "catch", batter: "kalam", bowler: "mango", fielder: "tiger" }, CTX)],
  ["football goal", () => planFootball({ kind: "goal", player: "rafiq", keeper: "tiger" }, CTX)],
  ["football dribble", () => planFootball({ kind: "dribble", player: "rafiq", defender: "mango" }, CTX)],
  ["football save", () => planFootball({ kind: "save", player: "rafiq", keeper: "tiger" }, CTX)],
  ["boat race", () => planBoatRace({ boats: 3, winner: 1 }, CTX)],
  ["kite fight", () => planKiteFight({ flyers: ["rafiq", "mango"], winner: "rafiq" }, CTX)],
  ["carrom", () => planCarrom({ players: ["rafiq", "mango"], queen: true }, CTX)],
  ["badminton", () => planBadminton({ players: ["rafiq", "mango"], winner: "mango", rally: 2 }, CTX)],
  ["race", () => planRace({ runners: ["rafiq", "kalam", "mango", "tiger"], winner: "kalam", photoFinish: true }, CTX)],
];
const PLANS = new Map(ALL.map(([n, f]) => [n, f()]));
{
  ok(ALL.every(([n, f]) => JSON.stringify(f()) === JSON.stringify(PLANS.get(n))), "every planner is pure (same beat, same plan)");
  ok([...PLANS.values()].every(budget), `every plan keeps the shot budgets (${[...PLANS].filter(([, p]) => !budget(p)).map(([n]) => n).join(", ")})`);
  const junk: unknown[] = [null, undefined, 3, "x", {}, { raider: 5, defenders: "x", tags: "lots" }, { kind: 9, batter: [] }, { players: null, flyers: [1] }, { runners: [null] }];
  const fns = [planKabaddi, planCricket, planFootball, planBoatRace, planKiteFight, planCarrom, planBadminton, planRace] as ((b: unknown, c?: unknown) => SportPlan)[];
  ok(fns.every((f) => junk.every((j) => !(safe(() => f(j, { len: NaN })) instanceof Error))), "no planner throws on junk");
  const ke = PLANS.get("kabaddi escape")!;
  ok(ke.events.filter((e) => e.what === "tag").length === 2 && (ke.contacts ?? []).filter((c) => c.kind === "bump").length === 2, "kabaddi: two tags, each a touch mark");
  ok((ke.overlay ?? []).some((o) => o.icon === "timer") && (ke.curves ?? []).some((c) => c.target === "ui.score_a" && c.keys[1].v === 14), "kabaddi: a raid clock, then the score steps 12 → 14");
  ok((ke.contacts ?? []).some((c) => c.kind === "word" && /কাবাডি/.test(c.word ?? "")), "kabaddi: the raider's chant");
  const kc = PLANS.get("kabaddi caught")!;
  ok(kc.combat?.beats.some((x) => x.grapple?.kind === "ankle_hold") === true && kc.combat.beats.some((x) => x.grapple?.kind === "tackle") && (kc.fx ?? []).some((f) => /সুপার/.test(f.text)), "kabaddi: an ankle hold and a chain tackle (grapple.ts), a super tackle call");
  ok((kc.curves ?? []).some((c) => c.target === "ui.score_b"), "kabaddi: a catch scores for the defenders");
  const kids = planKabaddi({ raider: "babu", defenders: ["kalam"], tags: 1, outcome: "caught" }, { ...CTX, minors: ["babu"] });
  ok(!kids.combat && kids.notes.some((n) => /child/.test(n)), "kabaddi: an adult never tackles a child (touched out instead)");
  const kk = planKabaddi({ raider: "babu", defenders: ["khuku"], tags: 1, outcome: "caught", hold: "tackle" }, { ...CTX, minors: ["babu", "khuku"] });
  ok(kk.combat?.beats[0]?.grapple?.kind === "tackle", "kabaddi: children of an age may tackle each other in sport at slapstick");
  const six = PLANS.get("cricket six")!;
  ok((six.paths ?? []).some((p) => p.id === "shot" && p.to.x < 0) && (six.fx ?? []).some((f) => f.text === "ছক্কা!") && (six.curves ?? []).some((c) => c.keys[1]?.v === 18), "cricket: a six over the rope, the call, +6 on the bug");
  const ro = PLANS.get("cricket run-out")!;
  ok((ro.actions ?? []).some((a) => a.kind === "fall" && a.to === "stumps") && ro.extra?.[0]?.replay.mode === "slowmo" && ro.extra[0].link.of === "play", "cricket: the throw breaks the stumps, a third-umpire replay in slow motion");
  ok((ro.actors?.umpire ?? []).some((k) => k.pose === "fingerUp"), "cricket: the umpire's finger");
  const goal = PLANS.get("football goal")!;
  ok((goal.actions ?? []).some((a) => a.kind === "fall" && a.who === "tiger") && (goal.curves ?? []).some((c) => c.target === "tiger" && c.param === "dy") && goal.subject === "shot" && (goal.fx ?? []).some((f) => /গো/.test(f.text)), "football: the keeper dives, the camera follows the shot, গোল!");
  const tk = planFootball({ kind: "tackle", player: "babu", defender: "kalam" }, { ...CTX, minors: ["babu"] });
  ok(!tk.combat && tk.notes.some((n) => /child/.test(n)), "football: no adult slide tackle on a child");
  const kite = PLANS.get("kite fight")!;
  ok((kite.paths ?? []).length === 3 && (kite.fx ?? []).some((f) => f.text === "ভো কাট্টা!"), "kite: two kites, one cut loose, ভো কাট্টা!");
  const race = PLANS.get("race")!;
  ok((race.curves ?? []).length === 4 && race.extra?.[0]?.replay.mode === "freeze", "race: four paces, a photo-finish freeze");
  const sc: ShotCtx = { index: 0, shotCount: 1, shotIds: ["play"], who: new Set(["rafiq", "kalam", "mango", "tiger", "dada", "umpire"]), pieces: new Set(["stumps"]), minors: new Set(), peopleIntensity: 1, set: 0, prevSet: null, notes: [] };
  const v = readShotV2({ combat: kc.combat, crowds: kc.crowds, overlay: kc.overlay, curves: kc.curves, paths: ro.paths }, sc);
  ok(v.combat?.beats.length === kc.combat?.beats.length && v.crowds?.length === kc.crowds?.length && v.overlay?.length === kc.overlay?.length && v.curves?.length === kc.curves?.length && v.paths?.length === ro.paths?.length, `sports fields survive the contract validator${sc.notes.length ? ` (${sc.notes.join("; ")})` : ""}`);
}

// ───────────── non-fiction ─────────────
{
  const est = planDoc({ kind: "establish", era: "colonial", year: 1757, place: "পলাশী" });
  ok(est.era?.grade === "silent_film" || est.era?.grade === "sepia", `an establishing shot in 1757 gets an archival grade (${est.era?.grade})`);
  ok((est.overlay ?? []).some((o) => o.kind === "lower_third" && /১৭৫৭/.test(o.text ?? "")) && /১৭৫৭/.test(est.narration ?? ""), "the lower third and the narration carry the year in Bangla digits");
  const re = planDoc({ kind: "reenact", who: ["rafiq", "kalam"], text: "তাঁতিরা মসলিন বোনেন", era: "sultanate_mughal" });
  ok((re.overlay ?? []).some((o) => o.id === "reenact") && re.era?.grade === "folk_paint", "a re-enactment is labelled, painted-scroll grade for the Mughal era");
  const nofig = planDoc({ kind: "fact", text: "ঢাকার মসলিন", value: 300 });
  ok(!(nofig.overlay ?? []).some((o) => o.icon === "counter") && nofig.notes.some((n) => /source/.test(n)), "a figure with no source is not shown as fact (rule 33)");
  ok((planDoc({ kind: "fact", value: 300, source: "Bangla Academy" }).overlay ?? []).some((o) => o.icon === "counter" && o.data === "0>300"), "a sourced figure counts up with its source line");
  ok(planDoc({ kind: "establish", era: "war71", year: 1971 }).review && planDoc({ kind: "quote", text: "x" }).review, "1971 and unattributed quotes are flagged for review");
  const reel = planDocReel([{ kind: "date", era: "pak", year: 1965 }, { kind: "reenact", who: ["rafiq"] }, { kind: "outro" }]);
  ok(reel.length === 3 && reel[1].era?.grade === "mono" && reel[0].title?.text === "১৯৬৫", "a documentary run carries its era: 1965 is black and white");
  ok(!(safe(() => planDoc(null as never)) instanceof Error) && !(safe(() => planDocReel("x" as never)) instanceof Error), "non-fiction never throws on junk");
  const map = planDoc({ kind: "map", route: { from: "Dhaka", to: "Sonargaon", mode: "boat" } });
  ok((map.overlay ?? [])[0]?.data === "dhaka>sonargaon@boat", "a map beat writes the overlay's inline route");
}

// ───────────── the stage draws them ─────────────
const A = "#d64545", B = "#2f5f9e";
const CAST: CastSpec[] = [
  { id: "rafiq", topColor: A, top: "tshirt", bottom: "shorts", bottomColor: "#222" },
  { id: "kalam", topColor: A, top: "tshirt", bottom: "shorts", bottomColor: "#222", skin: "#a8683f" },
  { id: "mango", topColor: B, top: "tshirt", bottom: "shorts", bottomColor: "#eee", build: "stout" },
  { id: "tiger", topColor: B, top: "tshirt", bottom: "shorts", bottomColor: "#eee", skin: "#8d5a37" },
  { id: "dada", topColor: B, top: "tshirt", bottom: "shorts", bottomColor: "#eee", skin: "#b67a4c" },
  { id: "umpire", top: "shirt", topColor: "#ffffff", bottom: "pants", bottomColor: "#222", age: "old" },
];
const SET = { place: "outdoor", light: "day", backdrop: "village" };
const AT = [0.2, 0.42, 0.62, 0.85];
const cell = (n: string, at = AT, extra: Partial<Cell> = {}): Cell => { const p = PLANS.get(n)!; return { label: n, cast: CAST, tone: "comic", set: p.set ? { place: p.set.place, light: p.set.light, backdrop: p.set.backdrop } : SET, patch: p, sec: 5, at, ...extra }; };
const doc = planDoc({ kind: "reenact", who: ["rafiq", "kalam"], text: "তাঁতিরা মসলিন বোনেন", era: "sultanate_mughal" });
const CELLS: Cell[] = [
  cell("kabaddi escape", [0.3, 0.45, 0.6, 0.9]), cell("kabaddi caught", [0.35, 0.5, 0.62, 0.8]),
  cell("cricket six", [0.25, 0.32, 0.45, 0.6]), cell("cricket run-out", [0.3, 0.45, 0.6, 0.8], { replayAt: [0.3, 0.7] }), cell("cricket bowled", [0.2, 0.3, 0.36, 0.6]),
  cell("football goal", [0.15, 0.3, 0.38, 0.5]), cell("football dribble", [0.1, 0.2, 0.28, 0.4]),
  cell("boat race", [0.2, 0.5, 0.75, 0.9]), cell("kite fight", [0.15, 0.4, 0.6, 0.85]), cell("carrom", [0.3, 0.38, 0.45, 0.6]), cell("badminton", [0.2, 0.45, 0.8, 0.92]), cell("race", [0.15, 0.4, 0.6, 0.75]),
  { label: "doc: re-enactment", cast: CAST, set: SET, patch: { ...doc, actors: { rafiq: [{ t: 0, at: "left", pose: "think" }], kalam: [{ t: 0, at: "right", pose: "read", face: -1 }] } }, sec: 4, at: [0.2, 0.6] },
];
{
  let bad: string | null = null, drawn = 0, n = 0;
  for (const c of CELLS) {
    const r = safe(() => reelOf(c));
    if (r instanceof Error) { bad = `${c.label}: ${r.message}`; continue; }
    const len = framesOf(r.tl)[0];
    for (const u of [0, 0.25, 0.5, 0.75, 0.99]) { n++; const h = safe(() => drawShot(r.tl, 0, Math.round(u * (len - 1)))); if (h instanceof Error) bad = `${c.label} @${u}: ${h.message}`; else if (h.length > 2000) drawn++; }
  }
  ok(!bad && drawn === n, `the 2D stage draws every moment of every sport${bad ? `: ${bad}` : ""}`);
}
// ───────────── games in metres ─────────────
{
  const f = { id: "x", kind: "person", gender: "male", age: "adult", hair: "short", hairColor: "#1d1414", skin: "#b97c55", top: "tshirt", topColor: "#3f6fb5", bottom: "pants", bottomColor: "#3b3f52" } as never, r = fieldsRecipe(f), body = bodyOf(bodyFor("clay", r, whoIs(r, f)));
  const RESULTS: Record<string, string[]> = { into: ["goal", "saved", "wide"], past: ["six", "bowled", "caught"], over: ["point", "out"], touch: ["touch", "caught"], down: ["down"], first: ["first"] }, D = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  let worst = 0, step = 0, stepAt = "", contacts = 0;
  for (const g of Object.values(GAMES)) for (const res of RESULTS[g.goal] ?? []) {
    const a = arenaOf(g, g.goal === "first" ? { r1: "rafiq" } : { striker: "rafiq" }), w = { arena: a, play: playOf(g, a, 0, 3, res, 5, 1) }, at = (sec: number) => gameAt(w, { sec, dur: 5 })!, all = at(0); let miss = 0, bad = false;
    for (const t of all.touches) { if (!t.who || t.sec > 5 || /^(?:target|ground)$/.test(t.via)) continue; const n = at(t.sec), p = n.players.find((q) => q.id === t.who)!, fr = solve(body, { post: "free", settle: 1, free: freeOf({ at: p.at, free: p.free, s: { by: p.by } } as never, body.H, p.h, 1) } as never, 0); contacts++; for (const q of fr.touched ?? []) miss = Math.max(miss, q.miss / body.H); if (p.tool && n.ball) { const T = p.tool, best = Math.min(...Array.from({ length: 60 }, (_, i) => D([0, 1, 2].map((k) => T.a[k] + ((T.b[k] - T.a[k]) * i) / 59), n.ball!.at))); miss = Math.max(miss, best / p.h); } }
    let prev = all; for (let i = 1; i <= 150; i++) { const n = at(i / 30); if (n.ball && !n.ball.at.every(Number.isFinite)) bad = true; n.players.forEach((p, j) => { const d = D(p.at, prev.players[j].at); if (!Number.isFinite(d)) bad = true; if (p.by === prev.players[j].by && d > step) { step = d; stepAt = `${g.id} ${res} ${p.id} ${(i / 30).toFixed(2)}`; } }); prev = n; }
    worst = Math.max(worst, miss); ok(miss < 0.03 && !bad, `${g.id}, ${res}: hand, foot or tool is at the ball at every contact (${(miss * 100).toFixed(1)} % of the body)`);
  }
  ok(contacts > 30, `contacts were there to measure (${contacts})`); ok(step < 0.4, `nobody jumps from one frame to the next (${step.toFixed(2)} m, ${stepAt})`); console.log(`contacts ${contacts}, worst ${(worst * 100).toFixed(2)} % of the body`);
  const sides = [{ id: "nabil", name: "Nabil" }, { id: "omar", name: "Omar" }], ends = tellContests([{ words: "A football stadium. Nabil kicks the penalty.", dur: 4 }, { words: "The ball flies into the top corner of the net. Omar dives and misses.", dur: 4 }], sides), hoop = tellContests([{ words: "A basketball court. Nabil holds the ball. Omar guards the hoop.", dur: 4 }, { words: "Nabil throws the ball at the hoop.", dur: 4 }], sides);
  ok(ends[1]?.play.at(-1)?.result === "goal", "the keeper who misses lets it in: a goal");
  ok(hoop[0]?.cast.striker === "nabil" && Object.values(hoop[0]?.cast ?? {}).includes("omar"), "who holds the ball and who guards the hoop are in the game before the throw");
  const names = [{ id: "rafiq", name: "Rafiq" }, { id: "kalam", name: "Kalam" }], four = tellContests([{ words: "Football match. Rafiq puts the ball on the penalty spot. Kalam waits in the goal.", dur: 4 }, { words: "Rafiq runs up and kicks the ball.", dur: 3 }, { words: "The ball flies into the net. Goal!", dur: 3 }, { words: "Rafiq celebrates the goal with his team.", dur: 4 }], names);
  ok(four.every(Boolean) && four.filter((q) => q!.play.some((p) => p.phase === "result")).length === 1, "a goal told in four shots is scored once"); ok(new Set(four.map((q) => q?.contest)).size === 1, "the four shots are one contest");
  const own = gameIn("In our game two teams kick a coconut through a hoop four metres up, three a side."); ok(own && !GAMES[(own as { id: string }).id] , "a game nobody has heard of is made from its shape");
  const a = arenaOf(GAMES.football, { striker: "rafiq", keeper: "kalam" }), w = { arena: a, play: playOf(GAMES.football, a, 0, 3, "goal", 5, 1) }; ok(JSON.stringify(gameAt(w, { sec: 2, dur: 5 })) === JSON.stringify(gameAt(w, { sec: 2, dur: 5 })), "the same moment is the same game");
  const lazy = gameAt(w, { sec: 0.3, dur: 5 })!, watching = lazy.players.filter((p) => p.act === "watch"), off = watching.filter((p) => { const to = (Math.atan2(lazy.ball!.at[0] - p.at[0], lazy.ball!.at[2] - p.at[2]) * 180) / Math.PI; return Math.abs(((p.yaw - to + 540) % 360) - 180) > 60; }); ok(!off.length, `whoever watches faces the ball (${off.length} of ${watching.length} do not)`);
}

(async () => {
  if (!process.argv.includes("--no-sheet")) {
    const { file, errors } = await writeSheet(CELLS, "test-videos/sports/sports-sheet.png", 4);
    ok(!errors.length, `the stills sheet draws${errors.length ? `: ${errors.slice(0, 3).join(" | ")}` : ""}`);
    console.log(`sheet ${file}`);
  }
  // whole stories from recorded answers: who does it, against whom, with one ball, and how it ends
  const wrong = await ten(["s01","s02","s03","s04","s06","s07","s09","s10"]); ok(!wrong, `8 told stories end as told${wrong ? `: ${wrong} do not` : ""}`);
  console.log(`\ncheck:sports ${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
