/**
 * Every reel finishes on the customer's device: the quality ladder (stage/quality.ts), which pictures it holds (stage/heldpicture.ts), how
 * a step is chosen (lib/render/device/plan.ts), and what one drawn picture costs in each style against the budgets of the design.
 * Drawn from the stored reels in fixtures/phone, in a real Chrome, by the product's own drawing code.
 *
 *   npx tsx scripts/check-phone.ts                the rules, then the counts of every style
 *   npx tsx scripts/check-phone.ts --table        only the costs: one line for each style, story and step
 *   options: --rules (no browser), --only=clay,nakshiKantha, --tales=street,crowd,chase,flood (all of them), --rounds=2, --write (keep today's
 *   counts as the most a style may cost)
 *
 * COUNTS (triangles, SVG nodes, KB) are the same on every machine, and times are units (1 unit = 1 ms on a quiet M1 Pro). Both fail the check, in every
 * story: a style within its budget must stay within it, one that is over (fixtures/phone/costs.json says which) must not get worse. Units are
 * judged on the last step, with a quarter to spare for a busy machine. What the browser of a real phone does with them cannot be known here.
 */
import nodeFs from "node:fs";
import nodePath from "node:path";
import { drawnIn, lessOf, qualityOf } from "../src/lib/render/device/draw";
import { measured, testWindows, workOf } from "../src/lib/render/device/plan";
import { FEED_SHOT_KEYS, readFeedPlan } from "../src/remotion/feed/contract";
import { isThreeD } from "../src/remotion/looks";
import { packPropMenu } from "../src/remotion/packs/props";
import { ASKS, partsOf } from "../src/remotion/parts";
import { propFor } from "../src/remotion/prop";
import type { SceneTimeline } from "../src/remotion/schema";
import { heldPicture, picturesOf } from "../src/remotion/stage/heldpicture";
import { shotKitOf, shotRigOf } from "../src/remotion/stage/phase5";
import { atStep, figuresOf, ORDER, qualityAt, WORTH } from "../src/remotion/stage/quality";
import { fixture, reelId, STYLES, TALE_IDS, type TaleId } from "./fixtures/phone/make";
import { openLab } from "./fixtures/phone/lab";
import type { Window } from "./fixtures/phone/page";

const arg = (n: string) => process.argv.find((a) => a === `--${n}` || a.startsWith(`--${n}=`)), only = arg("only")?.split("=")[1]?.split(",");
let bad = 0; const ok = (what: string, yes: boolean, more: unknown = "") => { if (!yes) bad++; console.log(`${yes ? "ok  " : "FAIL"} ${what}${yes || more === "" ? "" : `  ${JSON.stringify(more)}`}`); };
const tales = (arg("tales")?.split("=")[1]?.split(",") as TaleId[] | undefined) ?? TALE_IDS, rounds = Number(arg("rounds")?.split("=")[1]) || 2;
const styles = STYLES.filter((s) => !only || only.includes(s)), read = (s: string) => JSON.parse(nodeFs.readFileSync(fixture(s as never), "utf8")) as SceneTimeline;

/** only the numbers: the rules are left out */
const table = !!arg("table");
function rules(): void {
// ── the ladder ──
for (const kind of ["flat", "solid"] as const) {
  const q = ORDER[kind].map((_, r) => qualityAt(kind, r));
  ok(`${kind}: every rung keeps what the ones above it dropped`, q.every((a, i) => !i || (a.figures >= q[i - 1].figures && a.picture >= q[i - 1].picture && a.px <= q[i - 1].px && a.shadow <= q[i - 1].shadow && (a.lite || !q[i - 1].lite) && (a.still || !q[i - 1].still))));
  ok(`${kind}: a rung is always the same object (what is kept for it goes by that)`, qualityAt(kind, 2) === qualityAt(kind, 2) && WORTH[kind].every((r) => r < ORDER[kind].length - 1));
}
{ const t = read("clay"), q = qualityAt("flat", 3), a = atStep(t, q); ok("a reel at full quality is the reel itself; at a step it is another one that knows its step", atStep(t, qualityAt("flat", 0)) === t && a !== t && figuresOf(a) === 2 && figuresOf(t) === 1); }

// ── which pictures are held ──
for (const s of STYLES) {
  const t = read(s), full = picturesOf(t, null, qualityAt("flat", 0)), wrong: string[] = [];
  // (a road that runs past at ten pictures a second is a stutter)
  t.staging?.shots.forEach((shot: unknown, n: number) => { if ((shot as { travel?: unknown }).travel && heldPicture(t, n, 120, qualityAt("flat", 4), null, null).some((f, i) => i - f > 1)) wrong.push(`ride ${n} is held for three`); });
  if (!full.every((f, i) => f === i)) wrong.push("full quality holds something");
  for (const r of WORTH.flat.slice(1)) {
    const q = qualityAt("flat", r), p = picturesOf(t, null, q); let from = 0;
    p.forEach((f, i) => { if (f > i || i - f >= q.picture) wrong.push(`rung ${r}: frame ${i} shows ${f}`); });
    for (const [n, shot] of (t.staging?.shots ?? []).entries()) {
      const dur = Math.round(t.scenes[n].durationSec * 30); if (p[from] !== from) wrong.push(`rung ${r}: shot ${n} begins with an old picture`);
      for (const k of shot.cam ?? []) { const f = from + Math.max(0, Math.ceil(k.t * dur - 1e-6)); if (f < p.length && p[f] !== f) wrong.push(`rung ${r}: the cut at ${f} comes late`); }
      from += dur;
    }
  }
  ok(`${s}: held pictures are never older than their step, and every cut comes on its frame`, !wrong.length, wrong.slice(0, 3));
}
{
  const t = read("rubberHose"), join = { join: { id: "hose_wipe", style: "rubberHose" }, outFrames: 5, inFrames: 5, overlap: false, color: "#000" }, p = heldPicture(t, 1, 120, qualityAt("flat", 4), join, join);
  ok("a join is drawn in full on both sides of the cut", [0, 1, 2, 3, 4, 5].every((f) => p[f] === f) && [115, 116, 117, 118, 119].every((f) => p[f] === f));
  const reel = { timeline: t, watermark: false, appName: "", maxDurationSec: null }, r = [100, 139] as [number, number], d = drawnIn(reel, 3, r), all = picturesOf(t, null, qualityOf(reel, 3));
  ok("the pictures of a piece, each held until the next, are the pictures of the reel", d.at[0] === 100 && all.slice(100, 140).every((f, i) => d.frame[d.at.findLastIndex((a) => a <= 100 + i)] === f));
}

// ── the finished video is full, on every device ──
{
  const code = ["make", "plan", "draw"].map((f) => nodeFs.readFileSync(`src/lib/render/device/${f}.ts${f === "draw" ? "x" : ""}`, "utf8")).join("\n");
  // (a lighter step was once taken for whoever had a slow phone: only a tap may do that)
  ok("a lighter step comes from nowhere but the customer's tap", /plan\.quick && lighter \? lighter : \{ rung: 0, size: plan\.size \}/.test(code) && (code.match(/quick = /g) ?? []).length === 1 && /quick = o\.want === "quick"/.test(code));
  const f = qualityAt("solid", 0), g = qualityAt("flat", 0); ok("full is every picture, 1080p, every person, every shadow", f === qualityAt("solid", -1) && [f, g].every((q) => q.picture === 1 && q.figures === 1 && q.px === 1080 && !q.lite && !q.still && q.shadow === 2048 && q.msaa && q.particles === 1));
}
{
  const less = (id: string, r: number) => lessOf({ timeline: read(id), watermark: false, appName: "", maxDurationSec: null }, r, 1080);
  // (the quicker way once kept quiet about the crowd)
  ok("the quicker way names what is less in this reel, and nothing that is not in it", less("rubberHose-crowd", 4).join() === "smooth,crowd,sharp" && less("rubberHose-chase", 4).join() === "smooth,sharp" && less("clay-crowd", 2).join() === "crowd,shadow" && less("rubberHose-flood", 3).includes("effects") && !less("clay", 0).length, [less("rubberHose-crowd", 4), less("rubberHose-chase", 4), less("clay-crowd", 2), less("rubberHose-flood", 3)]);
}
// ── how long it takes ──
{
  const m = measured([10, 10, 10], [10, 510, 10])!; ok("a cut's extra time counts once a cut", m.each === 10 && m.cut === 500 && Math.abs(workOf({ ...m, drawn: 600, cuts: 10, seconds: 20 }) - 0.55) < 1e-9);
  const x = testWindows([{ frames: 90, weight: 1, place: "0" }, { frames: 90, weight: 6, place: "0" }, { frames: 90, weight: 3, place: "1" }], 270); ok("the busiest shot and the cut into another place are tested", x.busy[0] > 90 && x.busy[1] < 180 && x.cut[0] < 180 && x.cut[1] > 180, x);
}
{
  const forms: unknown[] = [{}, { kind: "phone" }, [{}], [{ kind: "phone" }], 2, "2x2", true], missed = FEED_SHOT_KEYS.flatMap((k) => forms.filter((v) => { const o = { [k]: v }; try { return readFeedPlan(o).plan && !ASKS.feed.test(JSON.stringify(o)); } catch { return false; } }).map((v) => `${k}: ${JSON.stringify(v)}`));
  ok("whatever makes a feed, a show or a split screen loads its drawing code first", !missed.length && FEED_SHOT_KEYS.every((k) => ASKS.feed.test(`{"${k}":{`)), missed);
  // a screen, a point of view or a camera body, however it is written; and every thing and place that only an era or region pack knows
  const CHAT = { kit: { kit: "chat", events: [{ t: 0.5, kind: "receive", who: "ammu", text: "কোথায়?" }] } };
  const said = [CHAT, CHAT.kit, "chat", "cctv", "drone", { pov: "cctv" }, { kind: "handheld", amount: 0.5 }, { app: "bank", rows: ["a | b"] }, [{ kind: "chat" }]];
  const lost = ["screenKit", "rig"].flatMap((k) => said.filter((v) => { const o = { [k]: v, cam: [] }; return (shotKitOf(o) || shotRigOf(o)) && !ASKS.screen.test(JSON.stringify(o)); }).map((v) => `${k}: ${JSON.stringify(v)}`))
    .concat(["pov", "mount"].flatMap((k) => said.filter((v) => { const o = { cam: [{ t: 0, [k]: v }] }; return shotRigOf(o) && !ASKS.screen.test(JSON.stringify(o)); }).map((v) => `cam ${k}: ${JSON.stringify(v)}`)));
  ok("whatever makes a screen, a point of view or a camera body loads its drawing code first", !lost.length && !!shotKitOf({ screenKit: CHAT }) && !!shotRigOf({ cam: [{ t: 0, pov: "cctv" }] }), lost);
  const words = [...packPropMenu(), "gavel", "a thing nobody has named", "umbrella", "phone"], base = { template: "rubberHose", scenes: [] } as unknown as SceneTimeline;
  const wrong = words.filter((w) => (propFor(w, { seed: 1 }).matched === "fallback") !== partsOf({ ...base, things: [{ id: "x", prop: { words: w, seed: 1 } }] } as never).includes("packs"));
  ok(`a thing only a pack knows loads the packs, a catalogue thing does not (${words.length} words)`, !wrong.length && words.length > 20, wrong.slice(0, 9));
}
}

// ── what a picture costs ──
/** units a drawn picture, the longest wait, and the counts (docs: phone budgets); 3D: triangles on the light step, the one phones use */
type Budget = { units: number; wait: number; calls?: number; tris?: number; nodes?: number; kb?: number };
const BUDGET: Record<string, Budget> = { clay: { units: 14, wait: 1500, calls: 60, tris: 80_000, nodes: 60 }, retro3d: { units: 12, wait: 800, calls: 60, tris: 40_000, nodes: 60 }, lightShadow: { units: 26, wait: 700, nodes: 1500, kb: 400 }, nakshiKantha: { units: 28, wait: 700, nodes: 2200, kb: 600 }, rubberHose: { units: 26, wait: 700, nodes: 1500, kb: 400 }, halftoneComic: { units: 28, wait: 700, nodes: 1800, kb: 450 }, notebookDoodle: { units: 24, wait: 700, nodes: 1500, kb: 400 } };
const KEPT = nodePath.join(process.cwd(), "scripts", "fixtures", "phone", "costs.json"), COUNTS = ["calls", "tris", "nodes", "kb"] as const, SPARE = 1.25;
type Kept = Partial<Record<(typeof COUNTS)[number], number>> & { /** stories over their units on the last step */ units?: Partial<Record<TaleId, number>> };
const LANES = 3;
type Lab = Awaited<ReturnType<typeof openLab>>; type Look = { r: number; w: Window[]; units: number };
/** what the verdict needs, no more: units on the last step, counts on the steps phones use, and the full picture of the street to hold the last step against. --table draws every step in full */
const needed = (s: string, tale: TaleId, r: number, last: number) => table || r === last || r >= (isThreeD(s) ? 2 : 0) || (r === 0 && tale === "street");
async function look(lab: Lab, id: string, r: number, ranges: [number, number][], times: number, timed: boolean): Promise<Look> {
  const w: Window[] = []; let a = timed ? await lab.call("sum") : 1;
  for (const range of ranges) {
    let best: Window | null = null;
    // (how fast the machine is just now is asked again and again: others work on it)
    for (let k = 0; k < times; k++) { const q = await lab.call("go", id, r, range), z = timed ? await lab.call("sum") : 1, speed = (a + z) / 2, u = { ...q, mean: q.mean / speed, max: q.max / speed }; a = z; if (!best || u.mean < best.mean) best = u; }
    w.push(best!);
  }
  return { r, w, units: w.reduce((n, q) => n + q.mean * q.drawn, 0) / w.reduce((n, q) => n + q.frames, 0) };
}
async function costs(): Promise<void> {
  const kept = (nodeFs.existsSync(KEPT) ? JSON.parse(nodeFs.readFileSync(KEPT, "utf8")) : {}) as Record<string, Kept>, over: string[] = [], slow: string[] = [], judged = !arg("write") && !table;
  const first = await openLab(), labs = [first];
  try {
    // (times are what --table is for: it draws alone)
    if (!table) for (let i = 1; i < LANES; i++) labs.push(await openLab({ from: first.dir }));
    const jobs = styles.flatMap((s) => tales.map((tale) => ({ s, tale }))), todo = [...jobs], seen = new Map<string, { looks: Look[]; ranges: [number, number][]; last: number; /** what the still stretch holds when its pictures are drawn one by one */ alone?: number }>(), limit = (s: string, tale: TaleId) => Math.max(BUDGET[s].units, kept[s]?.units?.[tale] ?? 0) * SPARE;
    await Promise.all(labs.map(async (lab) => {
      for (let j = todo.shift(); j; j = todo.shift()) {
        const id = reelId(j.s, j.tale), l = await lab.call("ladder", id), last = l.worth.at(-1)!, ranges: [number, number][] = [l.windows.busy, l.windows.cut, [250, 265]], looks: Look[] = [];
        // (counts are the same every time: a few pictures and one look will do)
        for (const r of l.worth) if (needed(j.s, j.tale, r, last)) { looks.push(await look(lab, id, r, table || r === last ? ranges : ranges.map(([a, b]) => [a, Math.min(b, a + (r === 0 ? 3 : 7))]), table ? rounds : 1, table || r === last)); }
        seen.set(id, { looks, ranges, last, ...(!table && j.tale === "street" ? { alone: await lab.call("alone", id, last, ranges[2]) } : {}) });
      }
    }));
    // whoever seemed too slow beside the others is looked at again alone, before anything is said; what is to be kept, too
    for (const { s, tale } of table ? [] : jobs) {
      const q = seen.get(reelId(s, tale))!, now = q.looks.at(-1)!; if (now.units <= (arg("write") ? BUDGET[s].units : limit(s, tale))) continue;
      const again = await look(first, reelId(s, tale), q.last, q.ranges, 2, true); if (again.units < now.units) q.looks[q.looks.length - 1] = again;
    }
    console.log("\nunits a frame count the held frames; 1 unit = 1 ms on a quiet M1 Pro, the best of the rounds\n");
    console.log("style          story  step rung  units  budget  longest  drawn   calls  triangles  nodes     KB   Mpx");
    for (const s of styles) {
      const b = BUDGET[s], light = isThreeD(s) ? 2 : 0, most = { calls: 0, tris: 0, nodes: 0, kb: 0 }, long: Partial<Record<TaleId, number>> = {};
      for (const tale of tales) {
        const { looks, last, alone } = seen.get(reelId(s, tale))!;
        for (const { r, w, units } of looks) {
          // (a held reel once drew a wrong, much cheaper picture: its later shots were cut off. The same moments at the same step: what a weak step leaves out on purpose is no fault of the holding)
          const now = w[2].svgNodes + w[2].calls; if (alone !== undefined && r === last) ok(`${s}: a held picture holds as much as the same one drawn by itself`, Math.abs(now - alone) <= alone * 0.01 + 0.5, { alone, held: now });
          const frames = w.reduce((n, q) => n + q.frames, 0), drawn = w.reduce((n, q) => n + q.drawn, 0), top = (k: "calls" | "tris" | "svgNodes" | "svgKb" | "canvasMpx") => Math.max(...w.map((q) => q[k])), timed = table || r === last;
          console.log(`${s.padEnd(15)}${tale.padEnd(7)}${String(ORDER[isThreeD(s) ? "solid" : "flat"][r]).padStart(4)}${String(r).padStart(5)}${(timed ? units.toFixed(0) : "-").padStart(7)}${String(b.units).padStart(8)}${(timed ? Math.max(...w.map((q) => q.max)).toFixed(0) : "-").padStart(9)}${`${drawn}/${frames}`.padStart(7)}${top("calls").toFixed(0).padStart(8)}${top("tris").toFixed(0).padStart(11)}${top("svgNodes").toFixed(0).padStart(7)}${top("svgKb").toFixed(0).padStart(7)}${top("canvasMpx").toFixed(1).padStart(6)}`);
          if (r >= light) for (const [k, v] of [["calls", top("calls")], ["tris", top("tris")], ["nodes", top("svgNodes")], ["kb", top("svgKb")]] as const) most[k] = Math.max(most[k], Math.round(v));
        }
        const units = looks.at(-1)!.units, known = kept[s]?.units?.[tale];
        if (judged) ok(`${s}, ${tale}: ${known ? "over its units, but no more than was known" : "within its units on the last step"}`, units <= limit(s, tale), { now: Math.round(units), known, budget: b.units });
        if (units > b.units) { long[tale] = Math.round(units); slow.push(`${s}, ${tale}: ${units.toFixed(0)} units on the last step, budget ${b.units}`); }
      }
      for (const k of COUNTS) { const most1 = b[k]; if (most1 === undefined || most[k] <= most1) continue; const was = kept[s]?.[k] ?? 0; over.push(`${s}: ${most[k]} ${k}, budget ${most1}`); if (judged) ok(`${s}: ${k} over its budget, but no more than was known`, most[k] <= was * 1.05, { now: most[k], known: was, budget: most1 }); }
      kept[s] = { ...Object.fromEntries(COUNTS.flatMap((k) => (b[k] !== undefined && most[k] > b[k]! ? [[k, most[k]]] : []))), ...(Object.keys(long).length ? { units: long } : {}) };
    }
    if (arg("write") && tales.length === TALE_IDS.length) nodeFs.writeFileSync(KEPT, JSON.stringify(kept, null, 1) + "\n");
    console.log(over.length || slow.length ? `\nOVER BUDGET (the style's own work, not hidden here):\n  ${[...over, ...slow].join("\n  ")}` : "\nevery style is within its budget");
  } finally { for (const l of labs) await l.close(); }
}
if (!table) rules();
void (arg("rules") ? Promise.resolve() : costs()).then(() => { console.log(bad ? `\n${bad} FAILED` : "\nall ok"); process.exit(bad ? 1 : 0); }, (e) => { console.error(e); process.exit(1); });
