/**
 * Every reel finishes on the customer's device: the quality ladder (stage/quality.ts), which pictures it holds (stage/heldpicture.ts), how
 * a step is chosen (lib/render/device/plan.ts), and what one drawn picture costs in each style against the budgets of the design.
 * Drawn from the stored reels in fixtures/phone, in a real Chrome, by the product's own drawing code.
 *
 *   npx tsx scripts/check-phone.ts                the rules, then the counts of every style
 *   options: --rules (no browser), --only=clay,nakshiKantha, --write (keep today's counts as the most a style may cost)
 *
 * COUNTS decide (triangles, SVG nodes, KB, canvas): they are the same on every machine. Times are printed as units (1 unit = 1 ms on a quiet
 * M1 Pro) and never fail the check. What the browser of a real phone does with these counts cannot be known here.
 */
import nodeFs from "node:fs";
import nodePath from "node:path";
import { drawnIn, qualityOf } from "../src/lib/render/device/draw";
import { afterPiece, GOOD, measured, MOST, nextRung, takeRung, testWindows, workOf } from "../src/lib/render/device/plan";
import { FEED_SHOT_KEYS, readFeedPlan } from "../src/remotion/feed/contract";
import { isThreeD } from "../src/remotion/looks";
import { packPropMenu } from "../src/remotion/packs/props";
import { ASKS, partsOf } from "../src/remotion/parts";
import { propFor } from "../src/remotion/prop";
import type { SceneTimeline } from "../src/remotion/schema";
import { heldPicture, picturesOf } from "../src/remotion/stage/heldpicture";
import { shotKitOf, shotRigOf } from "../src/remotion/stage/phase5";
import { atStep, figuresOf, ORDER, qualityAt, WORTH } from "../src/remotion/stage/quality";
import { fixture, STYLES } from "./fixtures/phone/make";
import { openLab } from "./fixtures/phone/lab";
import type { Window } from "./fixtures/phone/page";

const arg = (n: string) => process.argv.find((a) => a === `--${n}` || a.startsWith(`--${n}=`)), only = arg("only")?.split("=")[1]?.split(",");
let bad = 0; const ok = (what: string, yes: boolean, more: unknown = "") => { if (!yes) bad++; console.log(`${yes ? "ok  " : "FAIL"} ${what}${yes || more === "" ? "" : `  ${JSON.stringify(more)}`}`); };
const styles = STYLES.filter((s) => !only || only.includes(s)), read = (s: string) => JSON.parse(nodeFs.readFileSync(fixture(s as never), "utf8")) as SceneTimeline;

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

// ── how a step is chosen ──
{
  const drawn = [600, 600, 600, 300, 200], w = WORTH.flat;
  ok("slow by half: the rung that holds the picture is tried next, not one that saves nothing", nextRung(0, 6, drawn, w) === 3 && nextRung(0, 20, drawn, w) === 4 && nextRung(4, 9, drawn, w) === null);
  ok("the best good rung is taken, else the fastest that will do, else none", takeRung([{ rung: 0, work: GOOD + 1 }, { rung: 3, work: GOOD - 1 }]) === 3 && takeRung([{ rung: 0, work: 7 }, { rung: 3, work: 6 }]) === 3 && takeRung([{ rung: 0, work: null }, { rung: 4, work: MOST + 0.1 }]) === null);
  const m = measured([10, 10, 10], [10, 510, 10])!; ok("a cut's extra time counts once a cut", m.each === 10 && m.cut === 500 && Math.abs(workOf({ ...m, drawn: 600, cuts: 10, seconds: 20 }) - 0.55) < 1e-9);
  const x = testWindows([{ frames: 90, weight: 1, place: "0" }, { frames: 90, weight: 6, place: "0" }, { frames: 90, weight: 3, place: "1" }], 270); ok("the busiest shot and the cut into another place are tested", x.busy[0] > 90 && x.busy[1] < 180 && x.cut[0] < 180 && x.cut[1] > 180, x);
  const hot = { left: 500, all: 600, lower: 300 };
  ok("a hot phone rests, not twice for nothing, and only then begins again lower", afterPiece({ ...hot, each: [10, 11], rests: 0 }) === "go" && afterPiece({ ...hot, each: [10, 25], rests: 0 }) === "rest" && afterPiece({ ...hot, each: [10, 25, 26], rests: 1, before: 25 }) === "lower" && afterPiece({ ...hot, left: 100, each: [10, 25, 26], rests: 1, before: 25 }) === "go");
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

// ── what a picture costs ──
/** units a drawn picture, the longest wait, and the counts (docs: phone budgets); 3D: triangles on the light step, the one phones use */
type Budget = { units: number; wait: number; calls?: number; tris?: number; nodes?: number; kb?: number };
const BUDGET: Record<string, Budget> = { clay: { units: 14, wait: 1500, calls: 60, tris: 80_000, nodes: 60 }, retro3d: { units: 12, wait: 800, calls: 60, tris: 40_000, nodes: 60 }, lightShadow: { units: 26, wait: 700, nodes: 1500, kb: 400 }, nakshiKantha: { units: 28, wait: 700, nodes: 2200, kb: 600 }, rubberHose: { units: 26, wait: 700, nodes: 1500, kb: 400 }, halftoneComic: { units: 28, wait: 700, nodes: 1800, kb: 450 }, notebookDoodle: { units: 24, wait: 700, nodes: 1500, kb: 400 } };
const KEPT = nodePath.join(process.cwd(), "scripts", "fixtures", "phone", "costs.json"), COUNTS = ["calls", "tris", "nodes", "kb"] as const;
async function costs(): Promise<void> {
  const kept = (nodeFs.existsSync(KEPT) ? JSON.parse(nodeFs.readFileSync(KEPT, "utf8")) : {}) as Record<string, Partial<Record<(typeof COUNTS)[number], number>>>, over: string[] = [];
  const lab = await openLab();
  try {
    const speed = await lab.call("sum"); console.log(`\nthis machine is ${speed.toFixed(2)}x slower than the quiet M1 Pro now; units a frame count the held frames\n`);
    console.log("style          step rung  units  budget  longest  drawn   calls  triangles  nodes     KB   Mpx");
    for (const s of styles) {
      const l = await lab.call("ladder", s), b = BUDGET[s], light = isThreeD(s) ? 2 : 0, most = { calls: 0, tris: 0, nodes: 0, kb: 0 }; let ride = 0;
      for (const r of l.worth) {
        const w: Window[] = []; for (const range of [l.windows.busy, l.windows.cut, [250, 265] as [number, number]]) w.push(await lab.call("go", s, r, range));
        // (a held reel once drew a wrong, much cheaper picture: its later shots were cut off)
        const now = w[2].svgNodes + w[2].calls; if (r === 0) ride = now; else if (r === l.worth.at(-1)) ok(`${s}: a held picture holds as much as the full one`, Math.abs(now - ride) < ride * (isThreeD(s) ? 0.5 : s === "nakshiKantha" ? 0.12 /* the sheen on the threads is left out on purpose */ : 0.05) + 2, { full: ride, held: now });
        const frames = w.reduce((n, q) => n + q.frames, 0), drawn = w.reduce((n, q) => n + q.drawn, 0), top = (k: "calls" | "tris" | "svgNodes" | "svgKb" | "canvasMpx") => Math.max(...w.map((q) => q[k])), units = (w.reduce((n, q) => n + q.mean * q.drawn, 0) / frames) / speed;
        const step = ORDER[isThreeD(s) ? "solid" : "flat"][r], wait = Math.max(...w.map((q) => q.max)) / speed;
        console.log(`${s.padEnd(15)}${String(step).padStart(3)}${String(r).padStart(5)}${units.toFixed(0).padStart(7)}${String(b.units).padStart(8)}${wait.toFixed(0).padStart(9)}${`${drawn}/${frames}`.padStart(7)}${top("calls").toFixed(0).padStart(8)}${top("tris").toFixed(0).padStart(11)}${top("svgNodes").toFixed(0).padStart(7)}${top("svgKb").toFixed(0).padStart(7)}${top("canvasMpx").toFixed(1).padStart(6)}`);
        if (r >= light) for (const [k, v] of [["calls", top("calls")], ["tris", top("tris")], ["nodes", top("svgNodes")], ["kb", top("svgKb")]] as const) most[k] = Math.max(most[k], Math.round(v));
      }
      for (const k of COUNTS) { const limit = b[k]; if (limit === undefined || most[k] <= limit) continue; const was = kept[s]?.[k] ?? 0; over.push(`${s}: ${most[k]} ${k}, budget ${limit}`); if (!arg("write")) ok(`${s}: ${k} over its budget, but no more than was known`, most[k] <= was * 1.05, { now: most[k], known: was, budget: limit }); }
      kept[s] = Object.fromEntries(COUNTS.flatMap((k) => (b[k] !== undefined && most[k] > b[k]! ? [[k, most[k]]] : [])));
    }
    if (arg("write")) nodeFs.writeFileSync(KEPT, JSON.stringify(kept, null, 1) + "\n");
    console.log(over.length ? `\nOVER BUDGET (the style's own work, not hidden here):\n  ${over.join("\n  ")}` : "\nevery style is within its budget");
  } finally { await lab.close(); }
}
void (arg("rules") ? Promise.resolve() : costs()).then(() => { console.log(bad ? `\n${bad} FAILED` : "\nall ok"); process.exit(bad ? 1 : 0); }, (e) => { console.error(e); process.exit(1); });
