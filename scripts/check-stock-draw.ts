/**
 * Every action, prop and change of the stock scripts, checked against what the stage would really draw. The scripts go
 * through the studio's planning with no AI call, and the finished staging is asked for evidence: the right doer, the
 * right thing, the right target, at a moment inside the shot. A close-up standing in for something is counted as a
 * stand-in (timeline.gaps), never as drawn.
 *   npm run check:stock-draw                    ids and kinds of everything missing; fails on the stage's own abilities
 *   ... -- --only S30-004,S70-010               some scripts
 *   (a full run also looks at every held thing, in this style and in clay: is it seen, do both hands get to it)
 *   ... -- --write <dir> [--style rubberHose]  the staged timelines too, for stills
 * docs/script-stock is private: this prints ids and kinds only, never a story's words.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import * as nodeModule from "node:module";
import path from "node:path";
import { computeTimelineMeta } from "../src/remotion/meta";
import { type SceneAct, type SceneTimeline } from "../src/remotion/schema";
import { playScene, castAt } from "../src/remotion/stage/play";
import type { ActorKey, Shot, Staging } from "../src/remotion/stage/types";
import { runStudio } from "../src/lib/studio";
import { readPicture } from "../src/lib/studio/picture";
import type { StockScript } from "../src/lib/stock/format";

type Stock = StockScript;
/** the app's own mapping (src/lib/stock/timeline.ts); it is marked server-only, which outside Next is an empty module */
let reader: typeof import("../src/lib/stock/timeline").fromStock | undefined;
export async function stockReader() {
  if (reader) return reader;
  const hooks = nodeModule as unknown as { registerHooks?: (h: { resolve: (s: string, c: unknown, next: (s: string, c: unknown) => unknown) => unknown }) => void };
  hooks.registerHooks?.({ resolve: (s, c, next) => (s === "server-only" ? { url: "data:text/javascript,", format: "module", shortCircuit: true } : next(s, c)) });
  return (reader = (await import("../src/lib/stock/timeline")).fromStock);
}
export const readStock = (file = "docs/script-stock/stock.json"): Stock[] => {
  const raw = JSON.parse(readFileSync(file, "utf8")) as unknown;
  const l = (Array.isArray(raw) ? raw : (raw as { scripts?: unknown[] }).scripts ?? []) as (Stock & { script?: Stock })[];
  return l.map((x) => ({ ...(x.script ?? x), id: x.id }));
};

// ───────────── evidence ─────────────
export type Miss = { id: string; scene: number; ability: 0 | 1 | 2 | 3 | 7 | 8 | 9 | 10; kind: string; why: string };
const GONE = (s?: string) => !!s && (s.startsWith("off") || s.endsWith(".outside"));
const POSES_FOR: Partial<Record<string, RegExp>> = { wave: /wave/, point: /point|fingerUp|stop/, dance: /cheer|clap|swing|handsHips/, drink: /drink/, eat: /drink|think/, call: /phone/i, type: /phone|read/i };
type S2 = Shot & { wears?: { who: string; on: boolean; thing?: string }[]; lights?: { t: number; on: boolean; source?: string }[] };

type S3 = S2 & { lays?: { thing: string }[] };
/** what an action left on its shot; null when nothing of it is drawn */
function drawn(a: SceneAct, sh: S2, sitting: boolean, had?: string | null): string | null {
  const ks: ActorKey[] = sh.actors?.[a.who] ?? [];
  const steps = (sh.steps ?? []).filter((x) => x.who === a.who);
  const act = (k: string, need = true) => (sh.actions ?? []).find((x) => x.kind === k && x.who === a.who && (!need || ((!a.thing || x.thing === a.thing) && (!a.to || x.to === a.to))));
  const holds = (who: string) => (who === a.who && !!had && (!a.thing || had === a.thing)) || (sh.actors?.[who] ?? []).some((k) => typeof k.hold === "string" && (!a.thing || k.hold === a.thing));
  const moves = ks.some((k) => k.at && (k.t > 0.01 || k.walk) && !GONE(k.at) && (k.walk || k.by));
  const step = (re: RegExp) => steps.find((x) => re.test(x.do) && (!a.to || !x.target || x.target.split(".")[0] === a.to || steps.some((y) => y.target?.split(".")[0] === a.to)));
  const pose = (re?: RegExp) => !!re && ks.some((k) => k.t > 0.01 && !!k.pose && re.test(k.pose));
  switch (a.do) {
    case "enter": return ks.some((k) => GONE(k.at)) && moves ? "walks in" : null;
    case "exit": return ks.some((k) => k.t > 0.01 && GONE(k.at) && k.walk) ? "walks out" : null;
    case "walk": case "run": return moves || ks.some((k) => k.t > 0.01 && GONE(k.at) && k.walk) ? "moves" : null;
    case "sit": return ks.some((k) => k.pose && /^sit|^ground/.test(k.pose)) || (sitting && step(/press|move/)) ? "sits" : null;
    case "stand": return ks.some((k) => (k.at && k.t > 0.01) || (k.pose && k.t > 0.01 && !/^sit|^ground|^lie/.test(k.pose))) ? "stands" : null;
    case "jump": return step(/jump/) || ks.some((k) => k.by === "leap") ? "jumps" : null;
    case "fall": return ks.some((k) => k.pose === "lie") || act("fall", false) || step(/press/) ? "falls" : null;
    case "give": { const g = (sh.actions ?? []).find((x) => x.kind === "give" && x.who === a.who && (!a.thing || x.thing === a.thing) && (!a.to || x.to === a.to)); return g ? "hands over" : ((sh as S3).lays as { thing: string; at?: string }[] | undefined)?.some((l) => l.thing === a.thing && !!l.at && !l.at.startsWith("@")) && steps.some((x) => !!x.target?.endsWith(".mouth")) ? "put before them" : steps.some((x) => a.to && x.target === `${a.to}.pocket`) ? "into their pocket" : null; }
    case "throw": return act("throw") ? "throws" : null;
    case "drop": return act("drop") || (step(/reach/) && (sh as S3).lays?.some((l) => l.thing === a.thing)) ? "drops" : null;
    case "kick": return act("kick") ? "kicks" : null;
    case "hit": return act("hit") || step(/press|pull|push/) ? "hits" : null;
    case "pick-up": return steps.some((x) => /reach|grip/.test(x.do)) && (holds(a.who) || ks.some((k) => k.hold === "handset")) ? "picks up" : null;
    case "hold": return a.thing ? (/* (a flame is lit where it stands: their own hand is on it, and it does come on) */ (steps.some((x) => /reach|hold/.test(x.do) && x.target?.split(".")[0] === a.thing) && sh.lights?.some((l) => l.source === a.thing && l.on)) || holds(a.who) && (!a.to || step(/hold|reach|move/) || /বিছি|spread/.test(a.text ?? "") && steps.some((x) => x.do === "wipe") || (sh as S3).lays?.some((l) => l.thing === a.thing)) ? "holds" : null) : a.to ? (step(/hold|grip|reach|wipe|pull/) ? "holds them" : null) : holds(a.who) || steps.length ? "holds" : null;
    case "look": return step(/look|lean|kneel|move|turn/) ? "looks" : null;
    case "knock": return step(/press/) || (sh.setKeys ?? []).some((k) => k.knock) ? "knocks" : null;
    case "hide": return ks.some((k) => /\.(hide|under)$/.test(k.at ?? "")) || steps.length ? "hides" : null;
    case "hug": return steps.some((x) => x.part === "graspers" && x.target?.split(".")[0] === a.to) ? "hugs" : null;
    case "other": return steps.length ? "steps" : null;
    default: return pose(POSES_FOR[a.do]) || steps.length ? a.do : null;
  }
}
const WEAR_WORDS = /পরচুলা\S* খুলে|হেলমেট খুলে|চশমা.*(?:চোখে|খুলে)|takes? off (?:his|her|the) (?:wig|helmet|glasses|hat)|puts? on/i;
const DARK_WORDS = /সুইচ নামিয়ে|অন্ধকার হয়ে|পুরো .{0,12}অন্ধকার|হঠাৎ .{0,10}অন্ধকার|আলো (?:জ্বলে|নিভে)|মোমবাতি.*জ্বালা|torch|টর্চ|lights? (?:go|goes) (?:out|off|on)/i;
const UP_WORDS = /(?:টেবিল|বেঞ্চ|চেয়ার|গাছ|ধাপ)(?:ের|ে)?\s*(?:ওপর|উপর|উপরে|ওপরে)?\s*(?:উঠে|ওঠেন|ওঠে|লাফিয়ে ওঠ)/;

export async function one(s: Stock, template: string): Promise<{ t: SceneTimeline; miss: Miss[]; n: number; gaps: number }> {
  const r = await runStudio((await stockReader())(s, template as SceneTimeline["template"], () => "bn-BD-NabanitaNeural"), null, {});
  const t = r.timeline, st = t.staging as Staging, miss: Miss[] = [];
  const gaps = (t as { gaps?: { scene: number; who?: string; do?: string }[] }).gaps ?? [];
  const meta = computeTimelineMeta(t, null), starts: number[] = [];
  meta.sceneFrames.reduce((a, n, i) => { starts[i] = a; return a + n; }, 0);
    let n = 0;
  t.scenes.forEach((sc, i) => {
    const sh = st.shots[i] as S2;
    const say = (ability: Miss["ability"], kind: string, why: string) => miss.push({ id: s.id, scene: i + 1, ability, kind, why });
    const g0 = starts[i];
    for (const a of sc.acts ?? []) {
      n++;
      const before = castAt(t, i, g0 + 1).actors0.find((x) => x.who === a.who);
      if (gaps.some((g) => g.scene === i && g.who === a.who && g.do === a.do)) { say(a.do === "other" ? 2 : 1, a.do, "a close-up stands in"); continue; }
      if (!sh || !drawn(a, sh, before?.pose.legN[0] !== undefined && before.pose.legN[0] > 60, before?.held)) { say(a.do === "other" ? 2 : 1, a.do, `${a.thing ? `with ${a.thing} ` : ""}${a.to ? `to ${a.to} ` : ""}not on the shot`); continue; }
      const txt = a.text ?? "";
      if (WEAR_WORDS.test(txt) && !(sh.wears?.length)) say(3, a.do, "something worn does not change");
      if (UP_WORDS.test(txt) && !Object.values(sh.actors ?? {}).flat().some((k) => /\.(top|branch|roof|step)$/.test(k.at ?? ""))) say(9, a.do, "nobody goes up");
    }
    const seen = `${/* (a picture that goes on is quoted in brackets) */ sc.shot !== t.scenes[i - 1]?.shot ? (sc.shot ?? "").replace(/^\([^)]*\)/, "") : ""} ${(sc.acts ?? []).map((a) => a.text).join(" ")}`;
    // (a torch used in a room that is dark already has no new key; a lamp that goes out, or on, always has one)
    const down = () => /^(?:torch|টর্চ)$/i.test(DARK_WORDS.exec(seen)?.[0] ?? "") && playScene(t, sc, i, 2, meta.sceneFrames[i], g0).blackout > 0.2;
    if (DARK_WORDS.test(seen) && !sh?.lights?.length && !down()) say(10, "light", "the light does not change");
    // hands really get there: at the end of every reach, the hand is at what it reaches for
    for (const k of sh?.steps ?? []) {
      if (!/^(?:reach|grip|press|hold|wipe)$/.test(k.do) || !k.target || /^(?:ahead|up|down|away)$/.test(k.target) || k.part === "foot" || (/reach|hold/.test(k.do) && k.amount === 0)) continue; // (amount 0: a finger pointing across the stage, an arm coming up to be met)
      const f = Math.min(meta.sceneFrames[i] - 1, Math.round((k.t + k.d) * meta.sceneFrames[i]) - 1);
      const p = playScene(t, sc, i, f, meta.sceneFrames[i], g0) as unknown as { touch?: Record<string, { gap: number }>; actors: { who: string; thingPx?: number }[] };
      const me = p.actors.find((x) => x.who === k.who), gap = p.touch?.[k.who]?.gap;
      if (me && !me.thingPx && gap !== undefined && gap > 60) say(1, k.do, `the hand of ${k.who} stops ${Math.round(gap)} px short of ${k.target}`);
    }
  });
  // the picture itself: who is in it, how it finds them, and nobody sitting on air
  t.scenes.forEach((sc, i) => {
    const say = (kind: string, why: string) => miss.push({ id: s.id, scene: i + 1, ability: 8, kind, why }), n0 = meta.sceneFrames[i], acts = sc.acts ?? [];
    const at = (k: number) => playScene(t, sc, i, Math.min(n0 - 1, Math.round(n0 * k)), n0, starts[i]).actors, on = [0.03, 0.5, 0.97].map(at), seen = new Set(on.flat().filter((a) => a.x > -40 && a.x < 1120 && !GONE(a.spot)).map((a) => a.who));
    if (sc.present && acts.length + (sc.present.length ?? 0)) {
      const cap = sc.present.slice(0, 5), busy = new Set(acts.flatMap((a) => [a.who, a.to ?? ""]));
      for (const w of cap) if (!seen.has(w)) say("present", `${w} should be in the picture`);
      // two who may be there without being listed: an animal of the story that was in the picture before (it is only sent away when it never comes back), and the sleeper the words of the picture name
      const stays = (w: string) => w === "dozer" || !!t.things?.some((x) => x.id === w) && t.scenes.slice(0, i).some((q) => q.present?.includes(w));
      for (const w of seen) if (!sc.present.includes(w) && !stays(w) && !busy.has(w) && sc.speaker !== w) say("present", `${w} is not in this picture`);
    }
    for (const a of on.flat()) if (!a.thingPx && !a.walking && a.pose.legN[0] > 60 && a.pose.hip < 60 && !a.lift) { const sp = castAt(t, i, starts[i]).layout.spots[a.spot]; if (sp && sp.kind !== "sit" && !/:g$|\.lie$/.test(a.spot)) say("seat", `${a.who} sits on nothing`); }
    if (!sc.shot || sc.shot === t.scenes[i - 1]?.shot || sc.shot.startsWith("(")) return;
    let own = sc.shot; for (const a of acts) for (const x of (a.text ?? "").match(/[^।.!?]+[।.!?]*/g) ?? []) if (x.trim().length > 3) own = own.replace(x.trim(), " ");
    for (const p of readPicture(own.replace(/(?:Heard|On screen):.*$/s, ""), [...(t.characters ?? []).map((c) => ({ id: c.id, name: c.name ?? c.id, age: c.age })), ...(sc.present ?? []).filter((w) => !(t.characters ?? []).some((c) => c.id === w)).map((w) => ({ id: w, name: "", age: undefined }))], sc.present ?? [...seen])) {
      n++; const a = on[0].find((x) => x.who === p.who), sect = t.scenes.slice(i).filter((_, k, l) => l.slice(0, k + 1).every((q, z) => !z || q.shot === l[0].shot || !q.shot || q.shot.startsWith("("))).flatMap((q) => q.acts ?? []).filter((x) => x.who === p.who), moved = /^(?:enter|sit|jump|run|walk|hug|fall|hide)$/.test(sect[0]?.do ?? "") || sect.some((x) => x.do === "sit"); if (!a || a.thingPx || moved) continue;
      const how = p.pose === "sleep" ? Math.abs(a.pose.lean) > 45 : p.pose === "sit" ? a.pose.hip < 60 : p.pose === "kneel" ? a.pose.hip < 170 : p.pose === "up" ? /\.top$/.test(a.spot) : p.pose === "under" ? /\.(?:under|hide)$/.test(a.spot) : true;
      if (!how && !gaps.some((g) => g.scene === i && g.do === "picture" && g.who === p.who)) say("found", `${p.who} is not found as the picture says (${p.pose}${p.at ? ` ${p.at}` : ""}; now ${a.spot})`);
    }
  });
  // what the props are drawn from
  for (const p of s.props ?? []) { const th = (t.things ?? []).find((x) => x.id === p.id); n++; if (!th?.parts.length && !th?.prop) miss.push({ id: s.id, scene: 0, ability: 7, kind: "prop", why: `${p.id} has no drawing` }); else if (!th.prop && !(th as { worn?: string }).worn && th.parts.length <= 2 && th.parts[0].pattern === "ribbon") miss.push({ id: s.id, scene: 0, ability: 7, kind: "prop", why: `${p.id} is a plain parcel` }); }
  return { t, miss, n, gaps: gaps.length };
}

if (/check-stock-draw/.test(process.argv[1] ?? "")) (async () => {
  if (!existsSync("docs/script-stock/stock.json")) { console.log("no stock here (docs/script-stock is private): nothing to check"); return; }
  const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
  const only = arg("--only")?.split(","), dir = arg("--write"), style = arg("--style") ?? "rubberHose";
  const quiet = console.info; console.info = () => {}; const warn = console.warn; console.warn = () => {};
  const all: Miss[] = []; let n = 0, stands = 0;
  for (const s of readStock().filter((x) => !only || only.includes(x.id))) {
    const r = await one(s, style);
    all.push(...r.miss); n += r.n; stands += r.gaps;
    if (dir) { mkdirSync(dir, { recursive: true }); writeFileSync(path.join(dir, `${s.id}.json`), JSON.stringify(r.t)); }
  }
  console.info = quiet; console.warn = warn;
  for (const m of all) console.log(`${m.id} scene ${m.scene} [${m.ability}] ${m.kind}: ${m.why}`);
  const by = (a: number) => all.filter((m) => m.ability === a).length;
  const mine = all.filter((m) => m.ability !== 7).length;
  console.log(`\n${n} actions and props; not drawn: actions ${by(1)}, small actions ${by(2)}, worn ${by(3)}, heights ${by(9)}, lights ${by(10)}, props ${by(7)}, pictures ${by(8)}; stand-in close-ups ${stands}`);
  console.log(mine ? `FAIL ${mine} of the stage's own` : "ok   everything the stage is asked to do is on the stage");
  // what somebody holds is seen, in a drawn style and a modelled one (watch-contact.ts looks at the frames)
  let lost = 0; if (!only && !dir) { const { contactReport } = await import("./watch-contact"), r = await contactReport([{ style, what: "stock", step: 1, held: true }, /* (the other pens lay the whole arm over what is held) */ ...(style === "nakshiKantha" ? [] : [{ style: "nakshiKantha", what: "stock" as const, step: 1.5, held: true }]), { style: "clay", what: "stock", step: 1.5, held: true }]), bad = r.told.filter((q) => !q.why); lost = bad.length + r.broke.length; for (const q of r.told) console.log(`${q.why ? "note" : "FAIL"} ${q.line}${q.why ? ` (${q.why})` : ""}`); for (const q of r.broke) console.log(`FAIL the look at ${q} did not finish`); if (!lost) console.log(`ok   whatever is held is seen, meets both hands as it goes over and lies at the ear it is held to (${r.looks} looks, ${r.told.length} explained)`); }
  process.exit(mine || lost ? 1 : 0);
})();
