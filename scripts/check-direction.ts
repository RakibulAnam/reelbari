/**
 * The planner on twelve own scripts in seven styles, with no AI: how many set-ups, cuts that look alike, everything the
 * story needs seen, plain fallbacks, the style's shares, and cuts that follow the voice when its length changes.
 *   npx tsx scripts/check-direction.ts [script] [style]      SHOW=1 prints each plan
 *   npx tsx scripts/check-direction.ts musts [styles] [story]      only the five stories with musts
 */
import nodeFs from "node:fs";
import nodeOs from "node:os";
import nodePath from "node:path";
process.env.FRESHNESS_FILE ??= nodePath.join(nodeOs.tmpdir(), `check-direction-${process.pid}.json`);
import { SceneTimelineSchema, type SceneTimeline, type TemplateId } from "../src/remotion/schema";
import type { Staging } from "../src/remotion/stage/types";
import { readLedger, type Ledger } from "../src/lib/studio/ledger";
import type { Caller } from "../src/lib/studio/ask";
import type { SceneMust } from "../src/lib/story/types";
import { DIRECTORS } from "../src/lib/looks/direction";
import { candidatesOf, factsOf, faultsOf, isEmpty, isFlat, isStrict, momentsOf, retimeShots, secondsOf, shoot, SETUPS, tooAlike, type Cand, type Plan, type Used } from "../src/lib/studio/shots";

type Row = [speaker: string, line: string, seen: string, more?: { acts?: { who: string; do: string; to?: string; thing?: string }[]; reacts?: { who: string; do: string }[]; beat?: string; mood?: string }];
export type Script = { name: string; lang?: "en"; people: [id: string, name: string, female?: boolean][]; things?: [id: string, what: string][]; scenes: Row[] };
/** all invented for this check */
export const SCRIPTS: Script[] = [
  { name: "lamp", lang: "en", people: [["mira", "Mira", true], ["tom", "Tom"]], things: [["lamp", "a small brass lamp"]], scenes: [
    ["mira", "Who left this lamp on my table?", "Night, a small kitchen. Mira stands by the table and holds a small brass lamp.", { beat: "hook", mood: "nervous" }],
    ["tom", "I found it under the stairs. It was already lit.", "Tom comes in and stands near Mira.", { mood: "nervous" }],
    ["mira", "Nobody has lived under the stairs for forty years.", "", { mood: "nervous", reacts: [{ who: "tom", do: "gasp" }] }],
    ["tom", "Then who keeps asking me for sugar?", "Tom looks at the door.", { beat: "turn", mood: "deadpan" }],
    ["mira", "Give it back. Tonight. And take the sugar with you.", "Mira gives the lamp to Tom.", { beat: "payoff", mood: "deadpan", acts: [{ who: "mira", do: "give", to: "tom", thing: "lamp" }] }] ] },
  { name: "rickshaw", people: [["shila", "শিলা", true], ["kader", "কাদের চাচা"]], scenes: [
    ["shila", "চাচা, পাঁচ মিনিটে কলেজে পৌঁছাতে হবে!", "সকাল, ব্যস্ত রাস্তা। কাদের চাচা রিকশা চালাচ্ছেন, শিলা রিকশায় বসে আছে।", { beat: "hook", mood: "nervous" }],
    ["kader", "মা, আমার রিকশা উড়োজাহাজ না।", "", { mood: "deadpan" }],
    ["shila", "আজকে পরীক্ষা, আর আমি কলমটাও আনিনি।", "", { mood: "sad", reacts: [{ who: "kader", do: "facepalm" }] }],
    ["kader", "এই নাও, আমার হিসাবের কলম। ত্রিশ বছর ধরে লিখছে।", "রিকশা থামে। শিলা রিকশা থেকে নামে।", { beat: "turn", mood: "happy" }],
    ["shila", "চাচা, আজ ভাড়া না, আপনাকে মিষ্টি খাওয়াব।", "কলেজের গেট। শিলা আর কাদের চাচা দাঁড়িয়ে আছে।", { beat: "payoff", mood: "happy" }] ] },
  { name: "chase", lang: "en", people: [["nora", "Nora", true], ["vik", "Vik"], ["bashir", "Bashir"]], things: [["bag", "a green bag"]], scenes: [
    ["nora", "He took my bag! Stop him!", "Afternoon, a market street. Vik runs with a green bag. Nora stands and shouts.", { beat: "hook", mood: "shock", acts: [{ who: "vik", do: "run" }] }],
    ["bashir", "Get on the motorbike, quick!", "Bashir sits on a motorbike. Nora gets on the motorbike.", { mood: "nervous" }],
    ["nora", "There he is, on the bicycle!", "Street. Bashir drives the motorbike, Nora sits behind him. Vik rides a bicycle in front of them.", { mood: "nervous" }],
    ["vik", "You will never catch me!", "", { mood: "happy" }],
    ["bashir", "Watch out for the mango cart!", "Vik falls from the bicycle.", { beat: "turn", mood: "shock", acts: [{ who: "vik", do: "fall" }] }],
    ["nora", "Next time, steal something lighter.", "The motorbike stops. Nora takes the green bag from Vik.", { beat: "payoff", mood: "deadpan", acts: [{ who: "vik", do: "give", to: "nora", thing: "bag" }] }] ] },
  { name: "letter", people: [["jahanara", "জাহানারা", true], ["rifat", "রিফাত"]], things: [["letter", "an old letter"]], scenes: [
    ["jahanara", "এই চিঠিটা তোর বাবা লিখেছিল, তুই তখন পেটে।", "সন্ধ্যা, পুরোনো ঘর। জাহানারা একটা পুরোনো চিঠি হাতে দাঁড়িয়ে আছেন, রিফাত পাশে।", { beat: "hook", mood: "sad" }],
    ["rifat", "এতদিন বলোনি কেন, মা?", "", { mood: "sad" }],
    ["jahanara", "ভেবেছিলাম তুই বড় হলে বুঝবি। বড় হওয়াটা কবে শেষ হয় জানি না।", "জাহানারা চিঠিটা রিফাতকে দেন।", { mood: "sad", acts: [{ who: "jahanara", do: "give", to: "rifat", thing: "letter" }] }],
    ["rifat", "এখানে লেখা, আমার ছেলে যেন গান গায়।", "", { beat: "turn", mood: "sad" }],
    ["jahanara", "তাহলে একবার গা, আমি শুনি।", "রিফাত মাকে জড়িয়ে ধরে।", { beat: "payoff", mood: "happy", acts: [{ who: "rifat", do: "hug", to: "jahanara" }] }] ] },
  { name: "roof", lang: "en", people: [["zara", "Zara", true], ["omar", "Omar"]], scenes: [
    ["zara", "You climbed up here because of a kite?", "Evening, a rooftop. Zara and Omar stand on the roof.", { beat: "hook", mood: "angry" }],
    ["omar", "It is not a kite. It is a promise with a tail.", "", { mood: "deadpan" }],
    ["zara", "Who did you promise?", "", { mood: "neutral" }],
    ["omar", "You. When we were seven, you cried until the street lamps came on.", "Omar points at the sky.", { beat: "turn", mood: "happy" }],
    ["zara", "I remember. It was blue, and you lost it the same day.", "", { mood: "happy", reacts: [{ who: "omar", do: "laugh" }] }],
    ["omar", "Then this time you hold the string.", "", { beat: "payoff", mood: "happy" }] ] },
  { name: "fight", lang: "en", people: [["kai", "Kai"], ["rook", "Rook"]], scenes: [
    ["rook", "This alley belongs to me.", "Night, a narrow street. Rook stands in front of Kai.", { beat: "hook", mood: "angry" }],
    ["kai", "Your name is not on the wall.", "", { mood: "deadpan" }],
    ["rook", "Then I will write it with you!", "Rook punches Kai.", { mood: "angry", acts: [{ who: "rook", do: "hit", to: "kai" }] }],
    ["kai", "My turn.", "Kai kicks Rook. Rook falls down.", { beat: "turn", mood: "angry", acts: [{ who: "kai", do: "kick", to: "rook" }] }],
    ["rook", "All right. We can share the alley.", "", { beat: "payoff", mood: "nervous" }] ] },
  { name: "teastall", people: [["mokbul", "মকবুল"], ["selim", "সেলিম"], ["poli", "পলি", true]], scenes: [
    ["mokbul", "আজ থেকে চা বাকি বন্ধ!", "সকাল, চায়ের দোকান। মকবুল, সেলিম আর পলি দোকানে দাঁড়িয়ে আছে।", { beat: "hook", mood: "angry" }],
    ["selim", "ভাই, আমি তো নগদেই খাই, শুধু টাকাটা পরে দিই।", "", { mood: "happy" }],
    ["poli", "উনার খাতায় আপনার নামে আলাদা একটা অধ্যায় আছে।", "", { mood: "deadpan", reacts: [{ who: "mokbul", do: "laugh" }] }],
    ["selim", "ঠিক আছে, আজ সবার চা আমার।", "", { mood: "happy" }],
    ["mokbul", "সবার মানে? বাইরে কিন্তু পুরো মিছিল দাঁড়িয়ে!", "রাস্তায় অনেক মানুষের ভিড়।", { beat: "turn", mood: "shock" }],
    ["selim", "তাহলে আমার নামে আরেকটা অধ্যায় খোলেন।", "", { beat: "payoff", mood: "deadpan" }] ] },
  { name: "boat", people: [["rohim", "রহমত মাঝি"], ["tania", "তানিয়া", true]], scenes: [
    ["tania", "মাঝি ভাই, ওই পারে আলোটা কিসের?", "রাত, নদী। রহমত মাঝি নৌকা চালাচ্ছেন, তানিয়া নৌকায় বসে আছে।", { beat: "hook", mood: "nervous" }],
    ["rohim", "ওই পারে কোনো ঘর নাই আপা।", "", { mood: "deadpan" }],
    ["tania", "কিন্তু আলোটা তো আমাদের দিকেই আসছে!", "", { mood: "shock" }],
    ["rohim", "চুপ করে বসেন। ওটা আমার বউ, ভাত নিয়ে আসতেছে।", "", { beat: "turn", mood: "deadpan" }],
    ["tania", "আমি তো ভয়ে দোয়া পড়া শুরু করছিলাম!", "", { beat: "payoff", mood: "happy" }] ] },
  { name: "office", lang: "en", people: [["dina", "Dina", true], ["paul", "Paul"], ["boss", "Mr. Hale"]], things: [["cup", "a red cup"]], scenes: [
    ["dina", "Somebody drank from my red cup.", "Morning, an office. Dina holds a red cup. Paul stands beside her.", { beat: "hook", mood: "angry" }],
    ["paul", "Could be anyone. There are nine of us.", "", { mood: "nervous" }],
    ["dina", "Eight people here drink tea. This smells of soup.", "", { mood: "deadpan" }],
    ["boss", "Good morning. Has anyone seen my soup?", "Mr. Hale comes in.", { beat: "turn", mood: "happy" }],
    ["paul", "I would like to work from home today.", "Paul walks to the door.", { mood: "nervous" }],
    ["dina", "Keep the cup, sir. It is a promotion.", "Dina gives the red cup to Mr. Hale.", { beat: "payoff", mood: "deadpan", acts: [{ who: "dina", do: "give", to: "boss", thing: "cup" }] }] ] },
  { name: "journey", lang: "en", people: [["ravi", "Ravi"], ["amma", "Amma", true]], things: [["ticket", "a paper ticket"]], scenes: [
    ["amma", "You packed three shirts and no umbrella.", "Morning, a bedroom. Amma and Ravi stand near the bed.", { beat: "hook", mood: "stern" }],
    ["ravi", "The city has roofs, Amma.", "", { mood: "happy" }],
    ["amma", "Here is your ticket. Do not sleep past your stop.", "A train station platform. Amma gives a paper ticket to Ravi.", { mood: "sad", acts: [{ who: "amma", do: "give", to: "ravi", thing: "ticket" }] }],
    ["ravi", "It is raining on every roof in this city.", "A city street in the rain. Ravi stands alone.", { beat: "turn", mood: "sad" }],
    ["amma", "Open the small pocket of your bag.", "A bedroom. Amma stands alone with a phone.", { mood: "happy" }],
    ["ravi", "You packed the umbrella.", "A city street in the rain. Ravi stands and smiles.", { beat: "payoff", mood: "happy" }] ] },
  { name: "wave", lang: "en", people: [["lena", "Lena", true], ["captain", "Captain Reyes"]], scenes: [
    ["lena", "Captain, why did the sea go so quiet?", "Afternoon, a beach. Lena and Captain Reyes stand on the sand.", { beat: "hook", mood: "nervous" }],
    ["captain", "Because it is taking a breath. Run to the hill!", "The sea pulls back from the beach.", { mood: "shock" }],
    ["lena", "It is higher than the houses!", "A huge tsunami wave rises behind them.", { beat: "turn", mood: "shock", acts: [{ who: "lena", do: "run" }] }],
    ["captain", "Do not look back. Hold my hand.", "", { mood: "nervous" }],
    ["lena", "Everyone on the hill is alive. Everyone.", "A hill. Lena and Captain Reyes stand with many people.", { beat: "payoff", mood: "sad" }] ] },
  { name: "ghostbus", people: [["anis", "আনিস"], ["helper", "হেলপার মন্টু"]], scenes: [
    ["anis", "এই রাতে বাস! ভাগ্যটা আজ ভালোই।", "রাত, ফাঁকা রাস্তা। আনিস একা দাঁড়িয়ে আছে, একটা বাস এসে থামে।", { beat: "hook", mood: "happy" }],
    ["helper", "ওঠেন, একটাই সিট খালি।", "আনিস বাসে ওঠে।", { mood: "deadpan" }],
    ["anis", "ভাই, বাকি যাত্রীরা নড়ে না কেন?", "বাস চলছে।", { mood: "nervous" }],
    ["helper", "উনারা শেষ স্টপেজের অপেক্ষায় আছেন। বিশ বছর ধরে।", "", { beat: "turn", mood: "deadpan" }],
    ["anis", "আমি এখানেই নামব! এখানেই!", "", { beat: "payoff", mood: "shock" }] ] },
];

const spoken = (s: string) => Math.max(2.6, Math.min(8, Math.round((s.split(/\s+/).length * 0.4 + 1) * 10) / 10));
export function timelineOf(s: Script, template: TemplateId = "clay"): SceneTimeline {
  const t = SceneTimelineSchema.parse({ title: s.name, template, language: s.lang ?? "bn", theme: {}, characters: s.people.map(([id, name, female]) => ({ id, name, gender: female ? "female" : "male" })), things: (s.things ?? []).map(([id, what]) => ({ id, what, height: 0.25, motion: "still", parts: [] })),
    scenes: s.scenes.map(([speaker, voiceover, shot, m], i) => ({ id: `s${i + 1}`, headline: "", subtext: "", voiceover, speaker, narrated: false, durationSec: spoken(voiceover), shot, ...(m?.acts ? { acts: m.acts } : {}), ...(m?.reacts ? { reacts: m.reacts } : {}) })) });
  return { ...t, gen: 2 };
}
/** staged as the studio does it when no AI answers; one staging for all seven styles, so only the director differs */
const kept = new Map<string, { t: SceneTimeline; staging: Staging; ledger: Ledger }>();
export async function staged(s: Script): Promise<{ t: SceneTimeline; staging: Staging; ledger: Ledger }> {
  const had = kept.get(s.name); if (had) return had; const { runStudio } = await import("../src/lib/studio"), raw = timelineOf(s), quiet = [console.warn, console.info, console.error];
  console.warn = console.info = console.error = () => undefined; let t: SceneTimeline; try { t = (await runStudio(raw, null, { budgetMs: 20000 })).timeline; } finally { [console.warn, console.info, console.error] = quiet; }
  // the beats and moods the writer gives a reel; without an AI there are none, and a turn is a turn in every style
  const brief = { ...(t.brief ?? {}), scenes: s.scenes.map(([who, , , m], i) => ({ ...(t.brief?.scenes?.[i] ?? {}), beat: m?.beat ?? "build", emotion: m?.mood ?? "neutral", focus: who })) } as SceneTimeline["brief"];
  const { unfilmed } = await import("../src/lib/studio/finish"), staging = unfilmed(t.staging as Staging), out = { t: { ...t, gen: 2 as const, brief, staging }, staging, ledger: readLedger(t) }; kept.set(s.name, out); return out;
}
export const STYLES = Object.keys(DIRECTORS) as TemplateId[];
export async function planOf(s: Script, style: TemplateId, seed = 7, recent: Parameters<typeof shoot>[2]["recent"] = []): Promise<{ t: SceneTimeline; staging: Staging; plan: Plan }> {
  const q = await staged(s), t = { ...q.t, template: style }; return { t, staging: q.staging, plan: shoot(t, q.staging, { profile: DIRECTORS[style], ledger: q.ledger, seed, recent }) };
}
/** the reel as planwire saves it */
export const savedOf = (t: SceneTimeline, staging: Staging, plan: Plan, seed = 7): SceneTimeline => ({ ...t, staging: { ...staging, seed, shots: staging.shots.map((sh, i) => ({ ...sh, cam: plan.shots[i].cam, ...(plan.shots[i].join ? { join: plan.shots[i].join } : {}), ...(plan.shots[i].told ? { told: plan.shots[i].told } : {}), ...(plan.shots[i].own !== undefined ? { own: { [t.template]: plan.shots[i].own } } : {}) })) } as Staging });
/** every picture of the reel in order, in seconds of the reel */
export type Shown = { a: number; b: number; scene: number; key: number; v: NonNullable<Staging["shots"][number]["cam"][number]["lens"]> };
export function shownOf(t: SceneTimeline): Shown[] {
  const secs = secondsOf(t); let from = 0; return (t.staging as Staging).shots.flatMap((sh, i) => { const at = from; from += secs[i]; const live = sh.cam.map((k, key) => ({ k, key })).filter(({ k }) => k.lens && !k.lens.skip); return live.map(({ k, key }, n) => ({ a: at + k.t * secs[i], b: at + (live[n + 1]?.k.t ?? 1) * secs[i], scene: i, key, v: k.lens! })); });
}
const usedOf = (v: Shown["v"], cands: readonly Cand[]): Used | null => { const c = cands.find((x) => x.id === v.setup); return c ? { c, side: v.yaw < 0 ? -1 : 1, ...(v.frame[0] ? { subject: v.frame[0] } : {}), x: {} } : null; };

/** broken data never stops a reel: any part of the reel, its staging, its ledger or its plan may be rubbish */
async function nonsense(ok: (y: boolean, x: string) => void): Promise<void> {
  const J: unknown[] = [undefined, null, 7, "x", [], {}, [null], NaN, -1, true], warn = console.warn; let r = 5; const rnd = () => (r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const spoil = <T,>(o: T, n: number): T => { const c = structuredClone(o); for (let k = 0; k < n; k++) { let x = c as Record<string, unknown>; for (let d = 0; d < 9; d++) { const ks = Object.keys(x); if (!ks.length) break; const y = ks[Math.floor(rnd() * ks.length)]; if (x[y] && typeof x[y] === "object" && rnd() > 0.3) x = x[y] as Record<string, unknown>; else { x[y] = J[Math.floor(rnd() * J.length)]; break; } } } return c; };
  const run = <T,>(w: string, f: () => T, good: (x: T) => boolean) => { let y = false, e = ""; try { y = good(f()); } catch (x) { e = String(x).slice(0, 160); } ok(y, `nonsense: ${w} ${e || "gave something wrong"}`); };
  console.warn = () => undefined;
  try {
    for (const s of SCRIPTS.slice(0, 6)) {
      const { t, staging, plan } = await planOf(s, "clay"), { ledger } = await staged(s), p = DIRECTORS.clay, saved = savedOf(t, staging, plan), moments = (x: unknown) => Array.isArray(x) && x.every((m) => m.t0 >= 0 && m.t1 <= 1 && m.t1 >= m.t0);
      for (let k = 0; k < 40; k++) { const st = spoil(staging, 3), t2 = spoil(t, 2), l = spoil(ledger, 2); run("moments", () => momentsOf(t2, st, l), moments); if (k % 5) continue;
        run("a plan", () => shoot(t, st, { profile: p, ledger: l, seed: 1 }), (x) => x.shots.length === (Array.isArray(st.shots) ? st.shots.length : 0) && x.shots.every((q) => q.cam.length > 0)); const broken = { ...saved, staging: spoil(saved.staging, 3) } as SceneTimeline; run("new lengths", () => retimeShots(broken), (x) => !!x); }
      for (const j of J as never[]) { run("a ledger", () => momentsOf(t, staging, j), moments); run("a staging", () => momentsOf(t, j, ledger), moments); run("hints", () => momentsOf(t, staging, ledger, j ?? undefined), moments); run("a reel", () => momentsOf(j, staging, ledger), moments); }
      // a very long scene has no more keys than a saved shot can hold, and each still belongs to its part
      const far = { ...t, scenes: t.scenes.map((x) => ({ ...x, durationSec: 40 })) } as SceneTimeline; run("a long scene", () => shoot(far, staging, { profile: p, ledger, seed: 1 }), (x) => x.shots.every((q) => q.cam.length <= 12 && (q.told ?? []).length <= 10));
    }
  } finally { console.warn = warn; }
}

/** the studio end to end: what the planner says is what is saved and what is drawn, with no AI, with one that answers nonsense, and with one that wishes */
async function studio(ok: (y: boolean, x: string) => void, only?: string): Promise<void> {
  const { runStudio } = await import("../src/lib/studio"), { heard } = await import("../src/lib/studio/finish"), { shotFrame } = await import("../src/remotion/stage/shotframe"), { computeTimelineMeta } = await import("../src/remotion/utils"), { lensAt } = await import("../src/remotion/stage/lensframe");
  const wisher: Caller = async (role) => role === "camera" ? JSON.stringify({ wishes: [{ n: 2, seeing: "listen", who: "nobody" }, { n: 3, seeing: "listen", feel: "close" }, { n: 9, seeing: "talk" }] }) : "{}", down: Caller = async () => { throw new Error("no answer"); };
  const quiet = [console.warn, console.info, console.error]; let keys = 0;
  for (const id of STYLES.filter((x) => !only || x === only)) for (const s of [SCRIPTS[1], SCRIPTS[2], SCRIPTS[5]]) for (const [ai, call] of [["no AI", null], ["an AI", wisher], ["every role failing", down]] as [string, Caller | null][]) {
    if (ai !== "no AI" && s !== SCRIPTS[1] && id !== "clay") continue; const tag = `studio ${id}/${s.name} (${ai})`, raw = timelineOf(s, id); let plan: Plan | undefined, r: Awaited<ReturnType<typeof runStudio>>;
    console.warn = console.info = console.error = () => undefined; heard.plan = (p) => { plan = p; }; try { r = await runStudio(raw, call, { budgetMs: 20000 }); } finally { delete heard.plan; [console.warn, console.info, console.error] = quiet; }
    ok(r.timeline.gen === 2, `${tag}: not marked as a new reel`); const saved = SceneTimelineSchema.parse(JSON.parse(JSON.stringify(r.timeline))), st = saved.staging as Staging;
    ok(!!plan && st.shots.every((sh, i) => JSON.stringify(sh.cam) === JSON.stringify(plan!.shots[i].cam) && JSON.stringify(sh.told ?? []) === JSON.stringify(plan!.shots[i].told ?? [])), `${tag}: the saved camera is not the planned one`);
    ok(saved.scenes.every((x, i) => x.voiceover === raw.scenes[i].voiceover), `${tag}: the script was changed`); ok(!st.shots.some((x) => "transition" in x), `${tag}: an old way into a shot is left`);
    // every key is the one the stage draws at its time
    const meta = computeTimelineMeta(saved, null); let from = 0; saved.scenes.forEach((sc, i) => { const dur = meta.sceneFrames[i], cam = st.shots[i].cam; cam.forEach((k, n) => { if (!k.lens || k.lens.skip) return; const u = (k.t + (cam[n + 1]?.t ?? 1)) / 2, q = shotFrame(saved, sc, i, Math.round(dur * u), dur, from, 1); keys++; ok(JSON.stringify(q.pl.cam.lens) === JSON.stringify(lensAt(cam, u)?.lens), `${tag}: shot ${i + 1} key ${n + 1} is drawn as something else`); }); from += dur; });
  }
  // a reel is marked as planned, with a planned camera, also through a revision and whatever the AI does
  for (const call of [null, down]) { console.warn = console.info = console.error = () => undefined; try { const a = (await runStudio(timelineOf(SCRIPTS[0]), call, { budgetMs: 20000 })).timeline, b = (await runStudio({ ...a, staging: undefined, gen: undefined }, call, { reuse: true, budgetMs: 20000 })).timeline;
    for (const x of [a, b]) ok(x.gen === 2 && (x.staging as Staging).shots.some((q) => q.cam.some((k) => k.lens)), `studio: a reel came out without its mark or its camera (${x.gen})`); } finally { [console.warn, console.info, console.error] = quiet; } }
  console.log(`through the studio: ${keys} camera keys, each compared as planned, as saved and as drawn`);
}

/** While the world carries somebody every picture has a person in it, in every style and set-up; and what leaves the ground, or what the words point at while it moves, is held */
async function carried(ok: (y: boolean, x: string) => void, only?: string): Promise<void> {
  const { runStudio } = await import("../src/lib/studio"), two: Script["people"] = [["nina", "Nina", true], ["sam", "Sam"]], quiet = [console.warn, console.info, console.error];
  const say = (shots: string[], lines: string[] = []): Row[] => shots.map((x, i): Row => [i % 2 ? "sam" : "nina", lines[i] ?? "Do not let go now, we are nearly there.", x]), S: (Script & { holds?: RegExp })[] = [
    { name: "swim", lang: "en", people: two, scenes: say(["Under the sea, a coral reef. Nina swims. Sam swims beside her.", "Sam points at a fish.", "They swim on."]) },
    { name: "climb", lang: "en", people: two, scenes: say(["Morning, a cliff. Nina climbs the cliff. Sam climbs the cliff behind her.", "", "Nina looks down."]) },
    { name: "float", lang: "en", people: two, scenes: say(["Inside the space station. Nina floats in zero gravity. Sam floats beside her.", "", "Sam laughs."]) },
    { name: "surf", lang: "en", people: two, scenes: say(["Afternoon, the sea. Nina surfs a huge wave. Sam paddles behind her on his board.", "", "Sam looks at the wave."]) },
    { name: "flood", people: [["nina", "নিনা", true], ["sam", "সাম"]], scenes: say(["গ্রামের রাস্তা। বন্যার পানি হু হু করে ঢুকছে। নিনা আর সাম দাঁড়িয়ে আছে।", "সাম চিৎকার করে।"], ["পানি আসছে, দৌড়াও!", "হাত ধরো, ছেড়ো না!"]) },
    { name: "fall", lang: "en", people: two, scenes: say(["High in the sky. Nina falls through the air. Sam falls beside her.", ""]) },
    { name: "launch", lang: "en", people: two, scenes: say(["Day, a launch pad. A tall rocket stands on the pad. Nina and Sam watch from far away.", "The rocket lifts off into the sky."], ["Is it ready?", "Three, two, one, there it goes!"]), holds: /rocket/ },
    { name: "pointed", lang: "en", people: two, scenes: say(["Morning, a street. Sam pulls a rickshaw and Nina sits behind him."], ["Look at it go, there it goes!"]), holds: /rickshaw/ },
  ]; let n = 0;
  for (const id of STYLES.filter((x) => !only || x === only)) for (const s of S) {
    console.warn = console.info = console.error = () => undefined; let t: SceneTimeline; try { t = (await runStudio(timelineOf(s, id), null, { budgetMs: 20000 })).timeline; } finally { [console.warn, console.info, console.error] = quiet; }
    const st = t.staging as Staging, facts = factsOf(t, st), who = new Set(s.people.map((x) => x[0])), tag = `${id}/${s.name}`; let held = 0;
    if (!s.holds) ok(facts.some((f) => f.borne.length > 0), `${tag}: the world carries nobody`);
    st.shots.forEach((sh, i) => { const f = facts[i]; for (const k of sh.cam) { const v = k.lens; if (!v || v.skip) continue; n++;
      if (f.borne.length) { ok(v.frame.some((w) => who.has(w)) && !isEmpty(v.by), `${tag}: scene ${i + 1} ${v.setup}: nobody is in the picture while the world carries ${f.borne}`); ok(!(v.stage?.drop ?? []).some((w) => f.borne.includes(w)), `${tag}: scene ${i + 1} ${v.setup}: ${v.stage?.drop} left out`); }
      if (s.holds && i === s.scenes.length - 1) { held++; ok(v.frame.some((w) => s.holds!.test(w)) && v.share < 0.43, `${tag}: ${v.setup} [${v.frame}] ${v.share} does not hold what the words point at (from ${k.t})`); } } });
    if (s.holds) ok(held > 0, `${tag}: no picture`);
  }
  console.log(`carried by the world, or pointed at: ${n} pictures`);
}

/** Five stories staged beforehand, with what must be seen written by hand (fixtures/direction): in every style the doer is whole at the contact, the speaker is seen while speaking, nobody vanishes from a seat; with other voices each deed stays on its word; and the seven styles do not show the same picture at the same second */
const FIVE = ["en", "bn", "comedy", "final", "flood"];
async function musted(ok: (y: boolean, x: string) => void, onlyStyle?: string, onlyStory?: string): Promise<void> {
  const { film } = await import("../src/lib/studio/finish"), { pictured } = await import("../src/lib/studio/shots"), { computeTimelineMeta } = await import("../src/remotion/utils"), { stood } = await import("../src/remotion/stage/shotframe"); await import("../src/remotion/stage/styles");
  type M = SceneMust; const looks: Record<string, string[]> = {}, quiet = console.warn, ids = STYLES.filter((x) => !onlyStyle || onlyStyle.split(",").includes(x)), stories = FIVE.filter((x) => !onlyStory || x === onlyStory);
  console.log("with musts       speaker  deeds framed  gone from a seat  pictures/30s  furthest a deed from its word");
  for (const id of ids) { const sum = { line: 0, seen: 0, deeds: 0, framed: 0, gone: 0, keys: 0, sec: 0, off: 0 };
    for (const name of stories) { const fx = JSON.parse(nodeFs.readFileSync(nodePath.join(process.cwd(), "scripts/fixtures/direction", `${name}.json`), "utf8")) as { timeline: object; musts: M[] }, tag = `musts ${id}/${name}`, raw = SceneTimelineSchema.parse({ ...fx.timeline, template: id });
      console.warn = () => undefined; let r; try { r = film(raw, { seed: 7, musts: raw.scenes.map((_, i) => fx.musts.filter((m) => m.scene === i)) }); } finally { console.warn = quiet; } ok(r.planned, `${tag}: not planned`);
      const t = SceneTimelineSchema.parse(JSON.parse(JSON.stringify(r.timeline))), st = t.staging as Staging, people = new Set((t.characters ?? []).map((c) => c.id)), meta = computeTimelineMeta(t, null), kept = new Set<string>(); let from = 0;
      t.scenes.forEach((sc, i) => { const dur = meta.sceneFrames[i], cam = st.shots[i].cam.filter((k) => !k.lens?.skip), words = sc.words ?? [], sec = dur / meta.fps; sum.sec += sec;
        const keyAt = (u: number) => { let k = 0; cam.forEach((c, n) => { if (c.t <= u + 1e-6) k = n; }); return k; }, look = (f: number) => pictured(t, st, i, cam, keyAt(f / dur), f, people);
        let line = 0, seen = 0; const gone = new Set<string>(); sum.keys += cam.length;
        for (let f = 2; f < dur; f += 5) { const q = look(f); if (!q) continue; q.gone.filter((g) => g.seat).forEach((g) => gone.add(`${g.who} ${cam[keyAt(f / dur)].lens?.setup}`));
          if (sc.speaker && !sc.narrated && words.length && people.has(sc.speaker) && f / meta.fps >= words[0].start && f / meta.fps <= words[words.length - 1].end && stood(t, sc, i, f, dur, from).pl.actors.some((a) => a.who === sc.speaker && !/^off/.test(a.spot) && a.x > -40 && a.x < 1120)) { line++; if (q.bodies.some((b) => b.who === sc.speaker && b.face)) seen++; }
          if (f % 15 === 2) { const v = cam[keyAt(f / dur)].lens, tall = Math.max(0, ...q.bodies.map((b) => b.tall)); (looks[id] ??= []).push(`${name} ${q.bodies.map((b) => b.who).sort()} ${v ? Math.round(v.yaw / 30) : ""} ${v ? (v.pitch > 50 ? "top" : v.pitch > 16 ? "high" : v.pitch < -7 ? "low" : "eye") : ""} ${tall > 0.75 ? 4 : tall > 0.5 ? 3 : tall > 0.36 ? 2 : tall > 0.22 ? 1 : 0}`); } }
        sum.line += line; sum.seen += seen; sum.gone += gone.size; ok(!line || seen / line >= 0.6, `${tag}: scene ${i + 1}: ${sc.speaker} speaks and is seen for ${Math.round((seen / Math.max(1, line)) * 100)}%`); ok(!gone.size, `${tag}: scene ${i + 1}: gone from their seat: ${[...gone].join("; ")}`);
        for (const m of fx.musts) if (m.scene === i && m.strict && !m.says) { const f = Math.min(dur - 1, Math.round((m.at ?? m.t0) * dur)), q = look(f), good = m.who.every((w) => q?.bodies.some((b) => b.who === w && b.inside >= 0.6)); sum.deeds++; if (good) { sum.framed++; kept.add(`${i} ${m.what}`); } ok(good, `${tag}: scene ${i + 1}: ${m.what} is not whole in ${cam[keyAt(f / dur)].lens?.setup} [${cam[keyAt(f / dur)].lens?.frame}]`); }
        from += dur; });
      // the voices as recorded: a third shorter, a third longer, and slow at the start but quick at the end
      for (const [how, k] of [["shorter", () => 0.7], ["longer", () => 1.3], ["uneven", (u: number) => 1.3 - 0.6 * u]] as [string, (u: number) => number][]) {
        const longer = { ...t, scenes: t.scenes.map((sc) => { const w = sc.words ?? [], end = sc.durationSec; let at = 0, was = 0; const go = (s: number) => { at += (s - was) * k(was / end); was = s; return Math.round(at * 1000) / 1000; }, words = w.map((x) => ({ ...x, start: go(x.start), end: go(x.end) })); return { ...sc, words, durationSec: go(end) }; }) } as SceneTimeline, now = retimeShots(longer), plays = secondsOf(longer);
        (now.staging as Staging).shots.forEach((sh, i) => { for (const c of sh.cues ?? []) { const w = c.word === undefined ? undefined : longer.scenes[i].words?.[c.word]; if (!w) continue; const off = Math.abs(c.t * plays[i] /* the length it is played in, not the one asked for */ - w.start - (c.dt ?? 0)); sum.off = Math.max(sum.off, off); ok(off <= 0.1, `${tag}: ${how}: scene ${i + 1}: a deed is ${off.toFixed(2)} s from its word`); 
          const m = fx.musts.find((x) => x.scene === i && x.strict && !x.says && x.deed === c.deed), live = sh.cam.filter((x) => !x.lens?.skip), k = live.findLastIndex((x) => x.t <= c.t + 1e-6); if (!m || k < 0) continue;
          const was = kept.has(`${i} ${m.what}`), q = pictured(now, now.staging as Staging, i, live, k, Math.min(Math.round(plays[i] * meta.fps) - 1, Math.round(c.t * plays[i] * meta.fps)), people); if (was) ok(m.who.every((w) => q?.bodies.some((b) => b.who === w && b.inside >= 0.6)), `${tag}: ${how}: scene ${i + 1}: ${m.what} is no longer whole in ${live[k].lens?.setup} [${live[k].lens?.frame}]`); } }); } }
    console.log(`${id.padEnd(16)} ${String(Math.round((100 * sum.seen) / Math.max(1, sum.line))).padStart(5)}%  ${String(sum.framed).padStart(3)} of ${sum.deeds}  ${String(sum.gone).padStart(14)}  ${((30 * sum.keys) / sum.sec).toFixed(1).padStart(13)}  ${sum.off.toFixed(3).padStart(14)} s`); }
  let same = 0, all = 0; for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) { const p = looks[ids[a]] ?? [], q = looks[ids[b]] ?? []; let h = 0; const n = Math.min(p.length, q.length); for (let k = 0; k < n; k++) if (p[k] === q[k]) h++; same += h; all += n; if (n) ok(h / n <= 0.4, `musts: ${ids[a]} and ${ids[b]} show the same picture ${Math.round((100 * h) / n)}% of the time`); }
  if (all) { console.log(`the same picture at the same second in two styles: ${((100 * same) / all).toFixed(1)}%`); ok(same / all <= 0.13, `musts: two styles show the same picture ${((100 * same) / all).toFixed(1)}% of the time`); }
}

async function main(): Promise<void> {
  if (process.argv[2] === "carried") { const wrong: string[] = []; await carried((y, x) => { if (!y) wrong.push(x); }, process.argv[3]); console.log(wrong.length ? `${wrong.length} wrong:\n${wrong.join("\n")}` : "all right"); process.exitCode = wrong.length ? 1 : 0; return; }
  if (process.argv[2] === "musts") { const wrong: string[] = []; await musted((y, x) => { if (!y) wrong.push(x); }, process.argv[3], process.argv[4]); console.log(wrong.length ? `${wrong.length} wrong:\n${wrong.join("\n")}` : "all right"); process.exitCode = wrong.length ? 1 : 0; return; }
  const [only, onlyStyle] = process.argv.slice(2), bad: string[] = [], say = (x: string) => bad.push(x); let checks = 0; const ok = (y: boolean, x: string) => { checks++; if (!y) say(x); };
  // before anything is planned: each director can show every purpose in two ways at least
  const PURPOSES = ["hook", "place", "deed", "talk", "listen", "look", "turn", "contact", "thing", "scale", "crowd", "ride", "result", "close-out"] as const;
  for (const id of STYLES) { const p = DIRECTORS[id], c = candidatesOf(p); for (const q of PURPOSES) ok(c.filter((x) => (x.serves[q] ?? 0) >= 0.6).length >= 2, `${id}: fewer than two set-ups for ${q}`);
    for (const x of [...p.openings, ...p.endings, ...Object.values(p.idioms).flatMap((l) => l!.map(([y]) => y)), ...Object.values(p.feel).flat()]) ok(c.some((y) => y.id === x), `${id}: ${x} is not one of his set-ups`);
    for (const [what, sh] of [["sizes", p.sizes], ["angles", p.angles], ["moves", p.moves], ["joins", p.joins]] as const) { const sum = Object.values(sh).reduce((a: number, b) => a + (b ?? 0), 0); ok(Math.abs(sum - 100) <= 2, `${id}: ${what} add up to ${sum}`); }
    for (const x of Object.keys(p.moves)) ok(!p.never.includes(x), `${id}: moves with ${x}, which he never does`); }
  ok(new Set(SETUPS.map((s) => s.id)).size === SETUPS.length, "two set-ups with one id");
  if (!only) { await nonsense(ok); await studio(ok, onlyStyle); await carried(ok, onlyStyle); await musted(ok, onlyStyle); }
  console.log("style            set-ups/30s  shown/30s  alike   plain  own   move    worst script");
  for (const id of STYLES.filter((x) => !onlyStyle || x === onlyStyle)) {
    const p = DIRECTORS[id], cands = candidatesOf(p), flat = isFlat(p.projection), sums = { cuts: 0, alike: 0, keys: 0, plain: 0, sec: 0, shown: 0, own: 0, move: 0 }; let least = Infinity, worst = ""; const sizes: Record<string, number> = {}, angles: Record<string, number> = {};
    for (const s of SCRIPTS.filter((x) => !only || x.name === only)) {
      const tag = `${id}/${s.name}`, { t, staging, plan } = await planOf(s, id), reel = savedOf(t, staging, plan), shown = shownOf(reel), sec = shown.at(-1)?.b ?? 1, facts = factsOf(t, staging);
      ok(plan.shots.length === staging.shots.length && plan.shots.every((x) => x.cam.length > 0 && x.cam.length <= 12), `${tag}: a shot without a camera, or with more than 12 keys`);
      ok(shown.every((q) => q.b - q.a > 0.45), `${tag}: a picture under half a second`);
      ok(shown.every((q) => !p.never.includes(q.v.setup) && (!q.v.move || !p.never.includes(q.v.move.kind))), `${tag}: uses what he never does`);
      const per30 = (new Set(shown.map((q) => q.v.setup)).size / Math.max(sec, 1)) * 30, want = flat ? 5 : 7; if (per30 < least) { least = per30; worst = s.name; } ok(per30 >= want, `${tag}: ${per30.toFixed(1)} different set-ups per 30 s, wanted ${want}`);
      sums.sec += sec; sums.shown += shown.length; sums.keys += plan.keys; sums.plain += plan.fallbacks; ok(plan.fallbacks * 10 <= plan.keys, `${tag}: ${plan.fallbacks} of ${plan.keys} ended as the plain wide`);
      shown.forEach((q, n) => { const c = cands.find((x) => x.id === q.v.setup); if (c) { sizes[c.size] = (sizes[c.size] ?? 0) + q.b - q.a; angles[c.angle] = (angles[c.angle] ?? 0) + q.b - q.a; } if (c?.own || !c) sums.own += q.b - q.a; if (q.v.move) sums.move++; const m = shown[n - 1]; if (!m || m.scene !== q.scene && facts[q.scene].newPlace) return; const a = usedOf(m.v, cands), b = usedOf(q.v, cands); if (!a || !b) return; sums.cuts++; if (tooAlike(a, b)) { sums.alike++; if (process.env.SHOW) say(`${tag}: alike ${m.v.setup} then ${q.v.setup} at ${q.a.toFixed(1)}`); } });
      // what the story needs seen, from the moments that are the same for everybody
      for (const m of momentsOf(t, staging, readLedger(t))) { if (!m.must) continue; const f = facts[m.scene]; if (f.locked) continue; const a = f.from + m.t0 * f.sec, b = f.from + m.t1 * f.sec, over = shown.filter((q) => q.scene === m.scene && Math.min(q.b, b) - Math.max(q.a, a) > 0.15);
        if (isStrict(m)) { const need = m.frame!.filter((w) => f.here.includes(w) || f.vehicles.includes(w)); const mid = m.cue?.act !== undefined ? f.from + f.shot.actions![m.cue.act].t * f.sec : (a + b) / 2, at = over.find((q) => q.a <= mid && q.b > mid); ok(!!at && need.every((w) => at.v.frame.includes(w)) && !isEmpty(at.v.by), `${tag}: scene ${m.scene + 1} ${m.purpose} (${need.join(", ")}) is not shown whole: ${at?.v.setup} ${at?.v.frame}`); }
        else ok(over.some((q) => !q.v.by || p.telling.shows.includes(q.v.by) || q.v.by === "person"), `${tag}: scene ${m.scene + 1} ${m.purpose} is shown by nothing he counts`); }
      // who speaks is seen, or stood for by something he counts, for most of the line; and a new place is understood in time
      facts.forEach((f) => { if (f.locked || !f.say || !f.here.includes(f.say)) return; const mine = shown.filter((q) => q.scene === f.i), seen = mine.reduce((a, q) => a + (q.v.frame.includes(f.say!) || q.v.by && q.v.by !== "person" && !isEmpty(q.v.by) ? q.b - q.a : 0), 0); ok(seen / f.sec >= 0.55, `${tag}: scene ${f.i + 1}: ${f.say} speaks and is seen for ${Math.round((seen / f.sec) * 100)}%`);
        if (f.newPlace) ok(mine.some((q) => q.a - f.from < 3.5 && (["est", "wide", "scale", "two"].includes(cands.find((c) => c.id === q.v.setup)?.size ?? "wide") || cands.find((c) => c.id === q.v.setup)?.own)), `${tag}: scene ${f.i + 1}: a new place nobody sees within 3.5 s`); });
      for (const x of faultsOf(t, staging, plan.shots, p)) say(`${tag}: shot ${x.shot + 1} key ${x.key + 1} ${plan.shots[x.shot].cam[x.key].lens!.setup}: ${x.what}`); checks++;
      // same in, same out; and the voices may be shorter or longer than thought
      ok(JSON.stringify((await planOf(s, id)).plan) === JSON.stringify(plan), `${tag}: the same seed gave another plan`);
      for (const k of [0.8, 1, 1.2]) { const longer: SceneTimeline = { ...reel, scenes: reel.scenes.map((x) => ({ ...x, durationSec: Math.max(2, Math.min(15, x.durationSec * k)) })) }, r = retimeShots(longer), order = (q: SceneTimeline) => (q.staging as Staging).shots.map((x) => x.cam.map((c) => c.lens?.setup));
        ok(JSON.stringify(order(r)) === JSON.stringify(order(reel)), `${tag}: ${k}: set-ups or order changed`); ok(JSON.stringify(retimeShots(r)) === JSON.stringify(r), `${tag}: ${k}: twice is not once`); ok((r.staging as Staging).shots.every((x) => x.cam.every((c, n) => c.t >= 0 && c.t <= 1 && (!n || c.t >= x.cam[n - 1].t))), `${tag}: ${k}: keys out of order`); ok(shownOf(r).every((q) => q.b - q.a > 0.42), `${tag}: ${k}: a picture under half a second`);
        // there and back again is where it was
        if (k !== 1) ok(JSON.stringify(retimeShots({ ...r, scenes: reel.scenes }).staging) === JSON.stringify(retimeShots(reel).staging), `${tag}: ${k} and back is not the same reel`); }
      if (process.env.SHOW) { console.log(`\n${tag}: ${sec.toFixed(1)} s`); for (const q of shown) console.log(`  ${q.a.toFixed(1).padStart(5)} ${(q.b - q.a).toFixed(1)} s${q.scene + 1} ${q.v.why.padEnd(9)} ${(q.v.by ?? "").padEnd(10)} ${q.v.setup.padEnd(18)} ${q.v.move?.kind ?? ""} [${q.v.frame}] ${q.v.near?.kind ?? ""}${q.v.stage ? " restaged" : ""}`); plan.notes.forEach((x) => console.log(`  - ${x}`)); }
    }
    const pc = (x: number) => `${Math.round(x * 100)}%`; ok(sums.alike / Math.max(1, sums.cuts) < 0.03, `${id}: ${sums.alike} of ${sums.cuts} cuts look alike`);
    console.log(`${id.padEnd(16)} ${least.toFixed(1).padStart(6)}      ${((sums.shown / sums.sec) * 30).toFixed(1).padStart(5)}    ${pc(sums.alike / Math.max(1, sums.cuts)).padStart(4)}   ${pc(sums.plain / sums.keys).padStart(4)}  ${pc(sums.own / sums.sec).padStart(4)}  ${pc(sums.move / sums.shown).padStart(4)}          ${worst}`);
    if (process.env.SHARES) for (const [n, w, g] of [["sizes", p.sizes, sizes], ["angles", p.angles, angles]] as const) console.log(`   ${n}: ${Object.keys({ ...w, ...g }).map((k) => `${k} ${Math.round(((g[k] ?? 0) / sums.sec) * 100)}/${(w as Record<string, number>)[k] ?? 0}`).join("  ")}`);
  }
  if (bad.length) { console.log(`\n${bad.length} of ${checks} wrong:`); bad.slice(0, Number(process.env.MOST ?? 60)).forEach((x) => console.log(`  ${x}`)); process.exitCode = 1; } else console.log(`\nall ${checks} checks right`);
}
if (/check-direction\.ts$/.test(process.argv[1] ?? "")) void main();
