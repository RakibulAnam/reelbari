/**
 * The test bench (STORY.md 9): does the picture do what the words say? Users' texts go through the app's own steps with
 * recorded AI answers, the finished film is measured by code, and hand-written facts are looked for in it.
 *   npx tsx scripts/bench-story.ts [ids...]          the open stories; prints every number
 *     --stories scripts/fixtures/story/practice/1     practice lot 1, 2 or 3: twelve stories nobody has built for (use --live the first time, with your own --answers <folder>)
 *     --root <folder>     another copy of the engine      --stories <folder>  other stories (the sealed ones: only their score is shown)
 *     --answers <folder>  recorded answers                --live              ask the local proxy for answers not recorded yet
 *     --at-once <n>      films made side by side (2)
 *     --made <folder>     measure finished timelines there instead of making them (and --keep <folder>: write them)
 *     --facts             every fact with what was seen, a miss with its cause (writer, moves, hands, world, games, camera, measure)
 *     --by-kind           facts right of all, for every kind of story and every kind of fact
 *     --prove             six kinds of fact broken by hand must turn red
 *     --keep-check        only the pictures the strangers praised (fixtures/story/keep): are they still there?
 *     --json <file>       the numbers, for comparing
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { byKind, factText, judge, spans, type Verdict } from "./fixtures/story/judge";
import { KINDS, score, type Kind, type Scored } from "./fixtures/story/record";
import { measurer } from "./fixtures/story/measure";
import { engineAt, make, safeEnv, withAnswers, type Any } from "./fixtures/story/run";
import { lost, type Kept } from "./fixtures/story/kept";
import type { Seen, Story } from "./fixtures/story/types";

const here = path.dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2), WITH = ["--root", "--stories", "--answers", "--made", "--keep", "--json", "--one", "--at-once"], opt = (k: string): string | undefined => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; }, flag = (k: string) => args.includes(k);
const ids = args.filter((a, i) => !a.startsWith("--") && !WITH.includes(args[i - 1])), root = path.resolve(opt("--root") ?? path.join(here, "..")), stories = path.resolve(opt("--stories") ?? path.join(here, "fixtures/story/open")), answers = path.resolve(opt("--answers") ?? path.join(here, "fixtures/story/answers")), sealed = !!opt("--stories") && !stories.startsWith(path.join(here, "fixtures/story"));
const say = console.log, pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(1)} %` : "none");
/** the second every scene begins, by the looks */
const cutsOf = (t: Any, meta: (t: Any, cap: null) => { sceneFrames: number[]; fps: number }): number[] => { const m = meta(t, null), at = [0]; for (const n of m.sceneFrames) at.push(at.at(-1)! + n / m.fps); return at; };

/** Every film is made in a process of its own: the engine keeps things from story to story (it installs packs of places, and from then on its prompts list them), and a score must not hang on the order. */
async function makeAll(list: Story[], dir: string): Promise<void> {
  const rest = [...list], one = (s: Story) => new Promise<void>((done) => { const c = spawn(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), "--one", dir, "--root", root, "--stories", stories, "--answers", answers, ...(flag("--live") ? ["--live"] : []), s.id], { cwd: root, stdio: "ignore" }); c.on("exit", () => done()); c.on("error", () => done()); });
  await Promise.all(Array.from({ length: Math.max(1, Number(opt("--at-once") ?? 2)) }, async () => { for (let s = rest.shift(); s; s = rest.shift()) await one(s); }));
}

(async () => {
  safeEnv("bench"); console.warn = console.info = () => undefined; const t0 = Date.now(), engine = engineAt(root), measure = await measurer(engine), { computeTimelineMeta } = await engine<Any>("remotion/meta.ts");
  if (flag("--keep-check")) {
    let gone = 0; const dir = path.join(here, "fixtures/story/keep"); for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json")).sort()) { const k = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as Kept; let l: string[]; try { l = lost(k, measure(k.timeline)); } catch (e) { l = [`does not play: ${e instanceof Error ? e.message.slice(0, 100) : e}`]; } if (l.length) gone++; say(`${l.length ? "GONE" : "ok  "} ${k.name} (${k.why})${l.length ? `: ${l.join("; ")}` : ""}`); }
    process.exit(gone ? 1 : 0);
  }
  const list = fs.readdirSync(stories).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(fs.readFileSync(path.join(stories, f), "utf8")) as Story).filter((s) => !ids.length || ids.includes(s.id));
  if (opt("--one")) {
    const s = list[0], file = path.join(opt("--one")!, `${s.id}.json`); let out: Any; try { const { r, n } = await withAnswers(path.join(answers, `${s.id}.json`), flag("--live"), () => make(engine, s)); out = { t: r.timeline, n, notes: r.notes }; } catch (e) { out = { error: e instanceof Error ? e.message : String(e) }; }
    fs.writeFileSync(file, JSON.stringify(out)); fs.rmSync(process.env.FRESHNESS_FILE!, { force: true }); process.exit(0);
  }
  const fresh = opt("--made") ? null : fs.mkdtempSync(path.join(os.tmpdir(), "bench-films-")); if (fresh) await makeAll(list, fresh);
  const sum = { right: 0, facts: 0, lines: 0, seen: 0, sec: 0, missing: 0, failed: 0, told: 0, lost: 0 }, faults: Record<string, number> = { C5: 0, C8: 0, C9: 0, C11: 0, C12: 0 }, rows: { id: string; right: number; facts: number; faults: number }[] = [], done: { s: Story; t: Any; seen: Seen; v: Verdict[] }[] = [], rec = { right: 0, facts: 0, luck: 0, reels: 0, rules: 0, none: 0, kinds: Object.fromEntries(KINDS.map((k) => [k, 0])) as Record<Kind, number> };
  // (an engine of before the record has no such file)
  const play = await engine<Any>("lib/story/play.ts").then((m) => m.play as (r: Any) => Any, () => null);
  for (const s of list) {
    let t: Any, note = "";
    try {
      if (opt("--made")) t = JSON.parse(fs.readFileSync(path.join(path.resolve(opt("--made")!), `${s.id}.json`), "utf8"));
      else { const m = JSON.parse(fs.readFileSync(path.join(fresh!, `${s.id}.json`), "utf8")); if (m.error) throw new Error(m.error); const n = m.n; t = m.t; sum.missing += n.missing; if (n.missing) note = ` (${n.missing} answers not recorded)`; if (opt("--keep")) { fs.mkdirSync(opt("--keep")!, { recursive: true }); fs.writeFileSync(path.join(opt("--keep")!, `${s.id}.json`), JSON.stringify(t)); } }
    } catch (e) { sum.failed++; sum.facts += s.facts.length; rows.push({ id: s.id, right: 0, facts: s.facts.length, faults: 0 }); say(`${s.id.padEnd(14)} NO FILM: ${e instanceof Error ? e.message.slice(0, 120) : e}`); continue; }
    const seen = measure(t), v = judge(s, t, seen, cutsOf(t, computeTimelineMeta)), right = v.filter((x) => x.ok).length, hard = [...seen.faults];
    const when = spans(s, t, cutsOf(t, computeTimelineMeta), seen.sec); let blame: Scored[] | null = null;
    if (play && t.story) { blame = score(s, t, seen, v, play(t.story), (n) => when[n - 1]); rec.reels++; if (t.story.by === "rules") rec.rules++; blame.forEach((q, i) => { rec.facts++; if (q.inRecord) rec.right++; else if (v[i].ok) rec.luck++; if (q.kind) rec.kinds[q.kind]++; }); }
    else if (play) rec.none += v.filter((x) => !x.ok).length;
    for (const x of when) if (x.heard) sum.told++; else sum.lost++;
    // C5: what the text says is over by then is still there
    for (const x of v) if (x.fact.not && !x.ok && (x.fact.is || x.fact.world)) hard.push({ code: "C5", t: x.t, who: x.fact.who ? [x.fact.who] : [], why: `${factText(x.fact)}: still so` });
    for (const f of hard) faults[f.code]++; sum.right += right; sum.facts += v.length; sum.sec += seen.sec; sum.lines += seen.lines.length; sum.seen += seen.lines.filter((l) => l.share >= 0.6).length; rows.push({ id: s.id, right, facts: v.length, faults: hard.length }); done.push({ s, t, seen, v });
    say(`${s.id.padEnd(14)} ${s.style.padEnd(14)} ${String(right).padStart(2)} of ${v.length}   hard faults ${hard.length}   lines with the speaker seen ${seen.lines.filter((l) => l.share >= 0.6).length} of ${seen.lines.length}${note}`);
    if (flag("--facts") && (!sealed || flag("--unseal"))) { v.forEach((x, i) => say(`   ${x.ok ? "ok" : "NO"} ${x.t.toFixed(1)}s  ${x.fact.s}. ${factText(x.fact)}  <- ${x.why}${blame?.[i].kind ? `   [${blame[i].kind}; record: ${blame[i].what}]` : !x.ok && play && !t.story ? "   [no record in this reel]" : ""}`)); for (const f of hard) say(`   ${f.code} ${f.t.toFixed(1)}s  ${f.why}`); }
  }
  const n = Math.max(1, rows.length - sum.failed), hard = Object.values(faults).reduce((a, b) => a + b, 0);
  say(`\nrecord facts right      ${rec.reels ? `${pct(rec.right, rec.facts)}  (${rec.right} of ${rec.facts}; ${rec.reels} reels with a record${rec.rules ? `, ${rec.rules} written by the rules alone` : ""}; ${rec.luck} right in the picture although the record has them wrong)` : "no record in this engine"}`);
  if (rec.reels) { const k = rec.kinds, picture = k.moves + k.hands + k.world + k.games + k.camera; say(`why facts are missed    the record has it wrong ${k.writer} (writer), the record has it and the picture does not ${picture} (${(["moves", "hands", "world", "games", "camera"] as const).map((x) => `${x} ${k[x]}`).join(", ")}), the bench cannot see it ${k.measure}${rec.none ? `; ${rec.none} more in ${n - rec.reels} reels that carry no record at all` : ""}`); }
  say(`picture facts right     ${pct(sum.right, sum.facts)}  (${sum.right} of ${sum.facts}); worst story ${Math.min(...rows.map((r) => Math.round((100 * r.right) / r.facts)))} %; under 75 %: ${rows.filter((r) => r.right / r.facts < 0.75).length} of ${rows.length}`);
  say(`hard faults per reel    ${(hard / n).toFixed(1)}  (${Object.entries(faults).map(([k, x]) => `${k} ${x}`).join(", ")}); reels without one: ${rows.filter((r) => !r.faults).length}`);
  say(`sentences said          ${pct(sum.told, sum.told + sum.lost)}  (${sum.lost} of the text's own sentences are nowhere in the film)`); say(`speaker seen            ${pct(sum.seen, sum.lines)} of ${sum.lines} lines`); say(`films ${n}${sum.failed ? `, FAILED ${sum.failed}` : ""}, ${Math.round(sum.sec)} s of film; answers not recorded ${sum.missing}; took ${Math.round((Date.now() - t0) / 1000)} s`);
  if (flag("--by-kind")) for (const [of, m] of Object.entries(byKind(done))) { say(`\nright by kind of ${of}`); for (const [k, x] of Object.entries(m).sort((a, b) => a[1].right / a[1].all - b[1].right / b[1].all)) say(`  ${k.padEnd(24)} ${pct(x.right, x.all).padStart(7)}  (${x.right} of ${x.all}${of === "story" ? `, ${x.n} ${x.n === 1 ? "story" : "stories"}` : ""})`); }
  if (opt("--json")) fs.writeFileSync(opt("--json")!, JSON.stringify({ right: sum.right, facts: sum.facts, faults, lines: sum.lines, seen: sum.seen, record: rec, kinds: byKind(done), rows }, null, 1));
  let bad = 0; if (flag("--prove")) bad = prove(done, measure, (t) => cutsOf(t, computeTimelineMeta));
  if (fresh) fs.rmSync(fresh, { recursive: true, force: true }); fs.rmSync(process.env.FRESHNESS_FILE!, { force: true }); process.exit(bad || sum.failed ? 1 : 0);
})();

/** Breaks a true fact of a finished film by hand, one kind at a time, and looks whether the bench notices. */
function prove(done: { s: Story; t: Any; seen: Seen; v: Verdict[] }[], measure: (t: Any) => Seen, cuts: (t: Any) => number[]): number {
  const shots = (t: Any) => t.staging.shots as Any[], people = (t: Any, s: Story, who: string) => (t.characters as Any[]).filter((c) => (s.cast[who]?.aka ?? who).split("|").some((a) => `${c.id} ${c.name}`.toLowerCase().includes(a.toLowerCase()))).map((c) => c.id as string);
  const kinds: Record<string, { fits: (v: Verdict) => boolean; hurt: (t: Any, s: Story, v: Verdict) => void }> = {
    "somebody is not there": { fits: (v) => !!v.fact.is && !v.fact.not && v.fact.who !== "someone", hurt: (t, s, v) => { for (const w of people(t, s, v.fact.who!)) for (const h of shots(t)) { delete h.actors?.[w]; if (h.travel) delete h.travel; if (h.say === w) h.say = null; } } },
    "another pose": { fits: (v) => !!v.fact.is && !v.fact.not && /^(?:sit|lie)$/.test(v.fact.is.pose), hurt: (t, s, v) => { for (const w of people(t, s, v.fact.who!)) for (const h of shots(t)) { if (h.actors?.[w]) h.actors[w] = [{ t: 0, at: "@540,1640", pose: "stand" }]; if (h.world) delete h.world.supports; delete h.travel; delete h.steps; delete h.binds; } } },
    "nothing in the hand": { fits: (v) => !!v.fact.holds && !v.fact.not, hurt: (t) => { for (const h of shots(t)) { for (const k of Object.values<Any[]>(h.actors ?? {})) for (const q of k) q.hold = null; h.actions = []; h.steps = []; h.binds = []; if (h.world) { delete h.world.play; delete h.world.arena; } } } },
    "the deed is left out": { fits: (v) => !!v.fact.deed && /step|action|bind/.test(v.why), hurt: (t) => { for (const h of shots(t)) { h.steps = []; h.actions = []; h.binds = []; h.setKeys = []; for (const [w, k] of Object.entries<Any[]>(h.actors ?? {})) h.actors[w] = [{ t: 0, at: k.find((q) => q.at)?.at ?? "@540,1640", pose: "stand" }]; } } },
    "another world": { fits: (v) => !!v.fact.world && !v.fact.not && !/crowd/.test(v.fact.world), hurt: (t) => { for (const x of t.staging.sets) { x.light = "day"; delete x.time; } for (const h of shots(t)) { delete h.weather; delete h.world; delete h.water; delete h.lights; delete h.vfx; delete h.travel; } } },
    "the speaker is not shown": { fits: (v) => !!v.fact.says && v.ok, hurt: (t, _s, v) => { void v; for (const h of shots(t)) { delete h.world; delete h.travel; h.cam = [{ t: 0, size: "wide" }]; if (h.say && h.actors) h.actors[h.say] = [{ t: 0, at: "off" }]; } } },
  };
  let bad = 0; say("");
  for (const [name, k] of Object.entries(kinds)) {
    const cases = done.flatMap((d) => d.v.map((v, i) => ({ d, v, i }))).filter((x) => x.v.ok && k.fits(x.v)).slice(0, 4); let red = 0; for (const { d, v, i } of cases) { const t = structuredClone(d.t); k.hurt(t, d.s, v); try { if (!judge(d.s, t, measure(t), cuts(t))[i].ok) red++; } catch { red++; } }
    if (!cases.length || red < cases.length) bad++; say(`${cases.length && red === cases.length ? "ok  " : "FAIL"} ${name}: ${red} of ${cases.length} broken facts turned red`);
  }
  return bad;
}
