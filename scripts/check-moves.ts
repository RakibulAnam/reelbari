/**
 * Every way a body changes place (src/lib/story/stage/moves.ts, spots.ts, vehicles.ts), staged from records in English ids only.
 *
 *   npm run check:moves                     all named cases, then 400 made-up ones
 *   npm run check:moves -- chase stairs     only these named ones            --style clay   in this style
 *   … --save <dir>                         keeps each reel there, to be looked at
 *   npm run check:moves -- --made [n]       only the 400 made-up ones, or number n of them
 *   … --facts                              what every body does, look by look
 *
 * A row is a small story. "a|b": two deeds in one sentence. A deed is `who do [to X] [with Y] [how some-words] [= state] [> who state]`,
 * "who: …" speaks, "@place" plays there from now on. What must be seen stands in `see`: [sentence, who, state | deed words | rule].
 */
import fs from "node:fs";
import * as mod from "node:module";
import { CharacterSchema, SceneTimelineSchema, type SceneTimeline } from "../src/remotion/schema";
import type { Layout } from "../src/remotion/stage/catalog";
import type { Shot } from "../src/remotion/stage/types";
import type { Deed, Is, Look, Mark, Rec, Seen, SeenBody } from "../src/lib/story/types";
import type { Going } from "../src/lib/story/stage/motion";

// (the studio is server code: outside of the server its guard is an empty module)
const req = mod.createRequire(import.meta.url), mark = req.resolve("server-only"); req.cache[mark] = { id: mark, filename: mark, loaded: true, exports: {} } as unknown as NodeJS.Module;

type Case = { id: string; places: Record<string, string>; cast: string; start?: Record<string, string>; things?: Record<string, string>; tell: string[]; see: [number, string, string][] };
const COUNT = "one two three four five six seven eight nine ten".split(" ");
const isOf = (s: string): Is => { const [pose, rel, of] = s.trim().split(/\s+/); return { pose, ...(rel ? { rel, of } : {}) } as Is; };
function deedOf(text: string, word: string): Deed {
  const [head, ...rest] = text.split(">"), [act, end] = head.split("="), w = act.trim().split(/\s+/), take = (k: string) => { const i = w.indexOf(k); return i > 0 ? w[i + 1] : undefined; }, then = rest.length ? Object.fromEntries(rest.map((r) => { const [who, ...st] = r.trim().split(/\s+/); return [who, isOf(st.join(" "))]; })) : undefined;
  return { who: w[0], do: w[1] as Deed["do"], word, ...(take("to") ? { to: take("to") } : {}), ...(take("with") ? { with: take("with") } : {}), ...(take("how") ? { how: take("how")!.replace(/-/g, " ") } : {}), ...(end ? { end: isOf(end) } : {}), ...(then ? { then } : {}), key: true };
}
/** the record of a case, and the reel it is told in: a scene for each sentence */
export function tell(c: Case, style: string): SceneTimeline {
  const names = c.cast.split(" "), places = Object.entries(c.places).map(([id, v]) => { const [what, has = ""] = v.split("|"); return { id, what: what.replace(/^in /, ""), in: what.startsWith("in "), has: has.trim().split(/\s+/).filter(Boolean) }; }); let place = places[0].id;
  const sentences: Rec["sentences"] = [], beats: Rec["beats"] = [], text = COUNT.slice(0, 8).join(" ") + ".";
  c.tell.forEach((line, i) => { let l = line.trim(); if (l.startsWith("@")) { const [p, ...r] = l.split(/\s+/); place = p.slice(1); l = r.join(" "); } const say = /^(\w+):/.exec(l)?.[1]; if (say) l = l.slice(say.length + 1).trim(); const deeds = l.split("|").map((x) => x.trim()).filter(Boolean); sentences.push({ n: i + 1, text, ...(say ? { says: say } : {}), scene: i, from: 0, to: 7 }); beats.push({ s: i + 1, place, deeds: deeds.map((d, k) => deedOf(d, COUNT[deeds.length === 1 ? 2 : Math.round(1 + (k * 5) / Math.max(1, deeds.length - 1))])) }); });
  const rec: Rec = { v: 1, by: "ai", sentences, places, cast: names.map((id) => ({ id, what: "" })), start: Object.fromEntries(names.map((n) => [n, isOf(c.start?.[n] ?? "stand")])), things: c.things ?? {}, beats };
  return SceneTimelineSchema.parse({ title: "moves", template: style, language: "en", characters: names.map((id, k) => CharacterSchema.parse({ id, name: id, gender: k % 2 ? "male" : "female" })), scenes: sentences.map((s) => ({ id: `s${s.n}`, headline: "x", voiceover: text, speaker: s.says ?? "", narrated: !s.says, durationSec: 3.9 })), story: rec }) as SceneTimeline;
}

const CASES: Case[] = [
  { id: "chase", places: { roof: "flat roof at night|chimney", "next-roof": "the roof across the gap" }, cast: "mira dev", start: { mira: "gone", dev: "gone" }, tell: ["@roof mira run = stand on roof", "dev run to mira = stand behind mira", "dev:", "mira jump to next-roof = stand on next-roof"], see: [[1, "mira", "run"], [2, "dev", "run"], [2, "mira", "run"], [2, "dev", "closer mira"], [4, "mira", "stand on next-roof"]] },
  { id: "street-chase", places: { street: "a street in the old town" }, cast: "mira dev", start: { mira: "gone", dev: "gone" }, tell: ["mira run = stand", "dev follow to mira = stand behind mira", "dev catch to mira", "mira run = gone"], see: [[1, "mira", "run"], [2, "dev", "run"], [2, "mira", "run"], [2, "dev", "closer mira"], [4, "mira", "gone"]] },
  { id: "roof-long", places: { roof: "flat roof of a town at night", "next-roof": "the roof across the gap" }, cast: "mira dev", start: { mira: "gone", dev: "gone" }, tell: ["@roof mira run = stand on roof", "dev follow to mira = stand on roof", "dev:", "mira jump to next-roof = stand on next-roof", "@next-roof mira run", "mira:"], see: [[1, "mira", "run"], [2, "dev", "run"], [2, "mira", "run"], [3, "dev", "run"], [3, "mira", "run"], [4, "mira", "stand on next-roof"], [5, "mira", "run"]] },
  { id: "street-long", places: { street: "a street in the old town" }, cast: "mira dev", tell: ["mira take to dev", "mira run", "dev follow to mira", "dev:", "mira look to dev", "dev run how faster", "dev catch to mira"], see: [[2, "mira", "run"], [3, "dev", "run"], [3, "mira", "run"], [4, "dev", "run"], [4, "mira", "run"], [5, "mira", "run"], [5, "dev", "run"], [6, "dev", "run"], [6, "mira", "run"]] },
  { id: "forest-long", places: { forest: "a deep forest in the evening|tree" }, cast: "mira dev", start: { mira: "gone", dev: "gone" }, tell: ["mira run = stand", "dev follow to mira = stand", "mira:", "dev:", "mira hide to tree = crouch behind tree", "dev:"], see: [[1, "mira", "run"], [2, "dev", "run"], [2, "mira", "run"], [3, "mira", "run"], [3, "dev", "run"], [4, "dev", "run"], [4, "mira", "run"]] },
  { id: "walk-talk", places: { road: "a road through the village" }, cast: "mira dev", tell: ["mira go|dev go", "mira:", "dev:", "mira stand"], see: [[1, "mira", "go"], [2, "mira", "go"], [2, "dev", "go"], [3, "dev", "go"]] },
  { id: "ride-long", places: { road: "a road through the village" }, cast: "mira dev", start: { mira: "ride on scooter", dev: "ride on scooter" }, tell: ["mira drive with scooter", "dev:", "mira:", "dev point", "mira stand = stand beside scooter|dev stand = stand beside scooter"], see: [[1, "mira", "ride on scooter"], [1, "mira", "ride"], [2, "mira", "ride"], [2, "dev", "ride"], [3, "mira", "ride"], [4, "dev", "ride"], [5, "mira", "stand"]] },
  { id: "row-long", places: { river: "a wide river at dawn" }, cast: "mira dev", start: { mira: "sit in boat", dev: "sit in boat" }, tell: ["dev row with boat", "mira:", "dev:"], see: [[1, "dev", "row"], [2, "dev", "row"], [3, "dev", "row"], [3, "mira", "sit in boat"]] },
  { id: "run-away", places: { field: "an open field" }, cast: "mira dev", tell: ["mira run to dev = stand beside dev", "mira run = gone", "dev run to mira = gone"], see: [[2, "mira", "gone"], [3, "dev", "gone"]] },
  { id: "stairs", places: { hall: "in stairwell of a house|stairs" }, cast: "mira dev", start: { mira: "stand", dev: "gone" }, tell: ["mira climb to stairs = stand on stairs", "mira:", "dev come = stand", "dev climb to stairs = stand on stairs", "mira go to stairs how down-the-stairs = stand", "dev sit to stairs = sit on stairs"], see: [[1, "mira", "stand on stair"], [2, "mira", "stand on stair"], [5, "mira", "stand on ground"], [6, "dev", "sit on stair"]] },
  { id: "sit-stairs", places: { hall: "in stairwell of a house|stairs" }, cast: "mira dev", start: { mira: "sit on stairs", dev: "sit on stairs" }, tell: ["mira:", "dev:", "mira stand = stand", "mira leave = gone"], see: [[1, "mira", "sit on stair"], [1, "dev", "sit on stair"], [4, "mira", "gone"], [4, "dev", "sit on stair"]] },
  { id: "leave-past", places: { office: "in an office|desk chair" }, cast: "mira dev omar", start: { mira: "stand", dev: "stand", omar: "stand" }, tell: ["mira:", "mira leave = gone", "omar leave = gone", "dev:"], see: [[2, "mira", "gone"], [3, "omar", "gone"], [4, "dev", "stand"]] },
  { id: "boat", places: { river: "a wide river at dawn|bank" }, cast: "mira dev", start: { mira: "stand on bank", dev: "stand on bank" }, tell: ["dev sit to boat = sit in boat", "mira climb to boat = sit in boat", "dev row with boat", "mira:", "mira climb to bank = stand on bank"], see: [[1, "dev", "sit in boat"], [2, "mira", "sit in boat"], [3, "dev", "row"], [5, "mira", "stand"], [5, "dev", "sit in boat"]] },
  { id: "sits-on", places: { room: "in a living room|sofa table", yard: "a yard behind the house|bench" }, cast: "mira dev", start: { mira: "sit on sofa", dev: "stand" }, tell: ["mira:", "dev sit to sofa = sit on sofa", "@yard mira sit to bench = sit on bench", "mira stand = stand", "@room dev:", "dev stand = stand"], see: [[2, "dev", "sit on sofa"], [2, "mira", "sit on sofa"], [3, "mira", "sit on bench"], [4, "mira", "stand"], [5, "dev", "sit on sofa"], [6, "dev", "stand"]] },
  { id: "scooter", places: { street: "a narrow street" }, cast: "mira dev", start: { mira: "stand", dev: "stand" }, tell: ["mira sit to scooter = ride on scooter", "dev sit to scooter = ride on scooter", "mira ride with scooter", "dev stand to scooter = stand beside scooter", "mira ride with scooter = gone", "dev:"], see: [[1, "mira", "ride on scooter"], [2, "dev", "ride on scooter"], [3, "mira", "ride on scooter"], [4, "dev", "stand"], [4, "mira", "ride on scooter"], [5, "mira", "gone"], [6, "dev", "stand"]] },
  { id: "rickshaw", places: { road: "a road through the village" }, cast: "mira dev", start: { mira: "ride on rickshaw", dev: "ride on rickshaw" }, tell: ["dev ride with rickshaw", "mira:", "mira stand = stand beside rickshaw", "mira:", "dev ride with rickshaw = gone"], see: [[1, "mira", "ride on rickshaw"], [1, "dev", "ride on rickshaw"], [3, "mira", "stand"], [4, "mira", "stand"], [5, "dev", "gone"]] },
  { id: "side-by-side", places: { park: "a park|bench tree" }, cast: "mira dev", start: { mira: "gone", dev: "gone" }, tell: ["mira come = stand", "mira sit to bench = sit on bench", "dev come = sit on bench", "dev:", "mira:"], see: [[2, "mira", "sit on bench"], [3, "dev", "sit on bench"], [4, "mira", "whole"], [4, "dev", "whole"], [5, "dev", "whole"]] },
  { id: "slip", places: { hall: "in a hall" }, cast: "mira dev", tell: ["mira slip", "dev run to mira", "mira run"], see: [[1, "mira", "fall|slip|drop"], [1, "mira", "stand"], [2, "dev", "run"], [3, "mira", "run"]] },
  { id: "run-in", places: { street: "a street" }, cast: "mira dev", start: { dev: "gone" }, tell: ["mira:", "dev run", "dev run to mira = stand beside mira", "dev run = gone"], see: [[2, "dev", "run"], [3, "dev", "run"], [3, "dev", "stand"], [4, "dev", "gone"]] },
  { id: "railing", places: { deck: "river launch deck in a storm|railing" }, cast: "mira dev", start: { mira: "hang on railing" }, tell: ["mira:", "dev pull to mira > mira stand on railing"], see: [[1, "mira", "hang"], [1, "dev", "stand"], [2, "mira", "stand"]] },
  { id: "shed", places: { gate: "a gate in the rain|bookshelf" }, cast: "mira dev", start: { mira: "stand under bookshelf" }, tell: ["mira:", "dev run to mira = stand beside mira", "dev run to mira = stand beside mira", "mira lie to bookshelf = lie under bookshelf"], see: [[1, "mira", "stand"], [2, "dev", "run"], [3, "dev", "run"], [4, "mira", "lie"]] },
  { id: "side-by-side-floor", places: { roof: "flat roof at night" }, cast: "mira dev", tell: ["mira sit = sit beside dev|dev sit = sit beside mira", "mira:", "dev:"], see: [[1, "mira", "sit"], [1, "dev", "sit"], [2, "dev", "whole"], [3, "mira", "whole"]] },
  { id: "cross-run", places: { field: "a football field" }, cast: "mira dev", tell: ["mira run", "mira run how across-the-field", "dev:"], see: [[1, "mira", "run"], [2, "mira", "run"], [3, "dev", "stand"]] },
  { id: "under-bed", places: { room: "in a bedroom|bed" }, cast: "mira dev", tell: ["mira hide to bed = crawl under bed", "dev come to bed = stand beside bed", "mira crawl to bed = stand beside bed", "mira:"], see: [[1, "mira", "crawl under bed"], [2, "mira", "crawl under bed"], [3, "mira", "stand"], [4, "mira", "stand"]] },
  { id: "rescue", places: { roof: "flat roof at night", "next-roof": "the roof across the gap" }, cast: "mira dev", tell: ["mira jump to next-roof = stand on next-roof", "dev jump to next-roof = fly|dev slip = hang on next-roof", "dev:", "mira kneel to dev = kneel on next-roof", "mira pull to dev = kneel on next-roof > dev sit on next-roof", "mira:"], see: [[2, "dev", "hang"], [3, "dev", "hang"], [5, "dev", "sit"], [6, "dev", "sit"]] },
  { id: "lie-sleep", places: { room: "in a bedroom|bed chair" }, cast: "mira dev", start: { mira: "lie on bed", dev: "sit on chair" }, tell: ["dev:", "mira sit to bed = sit on bed", "mira stand = stand", "mira run = gone"], see: [[1, "mira", "lie on bed"], [2, "mira", "sit on bed"], [3, "mira", "stand"], [4, "mira", "gone"], [4, "dev", "sit on chair"]] },
  { id: "swim", places: { lake: "a lake|water" }, cast: "mira dev", start: { mira: "swim in water", dev: "gone" }, tell: ["mira swim = swim in water", "mira:", "mira climb = stand"], see: [[1, "mira", "swim"], [2, "mira", "swim|float"], [3, "mira", "stand"]] },
  { id: "bus", places: { stand: "a bus stand on a main road" }, cast: "mira dev", start: { mira: "stand", dev: "ride on bus" }, tell: ["dev:", "mira climb to bus = stand in bus", "mira:", "mira stand = stand beside bus", "dev ride with bus = gone"], see: [[1, "dev", "sit|ride on bus"], [2, "mira", "stand|ride|sit in bus"], [4, "mira", "stand"], [5, "dev", "gone"]] },
];

const args = process.argv.slice(2), opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined), WITH = ["--style", "--save", "--made"], named = args.filter((a, i) => !a.startsWith("--") && !WITH.includes(args[i - 1]));
let bad = 0, asked = 0, right = 0; const say = console.log, fail = (s: string) => { bad++; say(`  ✗ ${s}`); };

const text = (b: SeenBody) => `${b.pose} ${b.rel ?? ""} ${b.on ?? "ground"}`;
const looksOf = (n: number, seen: Seen, at: number[]): Look[] => seen.looks.filter((l) => l.t >= at[n - 1] && l.t <= at[n] - 0.05);
/** a state holds at the end of its sentence; a deed happens in it; "whole": in the picture, face and body, most of the time; "closer X": the way between them changes */
function holds([n, who, what]: [number, string, string], seen: Seen, at: number[]): boolean {
  const l = looksOf(n, seen, at), last = l.slice(-3), mine = (q: Look[]) => q.map((x) => x.bodies.find((b) => b.who === who)).filter((b): b is SeenBody => !!b), [w, ...rest] = what.split(" ");
  if (what === "gone") return !mine(last.slice(-1)).some((b) => b.inside > 0.3); if (what === "whole") return mine(l).filter((b) => b.inside > 0.75 && b.face).length >= l.length * 0.6;
  if (w === "closer") { /* (a chase goes on over the next sentence) */ const d = [...l, ...(n + 1 < at.length ? looksOf(n + 1, seen, at) : [])].flatMap((x) => { const a = x.bodies.find((b) => b.who === who), o = x.bodies.find((b) => b.who === rest[0]); return a && o ? [Math.abs(a.at[0] - o.at[0])] : []; }); return d.length > 3 && Math.max(...d) - Math.min(...d) > 0.35; }
  if (/^(?:go|ride|run|climb|row|jump|fall\|slip\|drop)$/.test(w) && !rest.length) return seen.deeds.some((d) => d.who === who && new RegExp(w === "run" ? "^run|follow$" : w === "go" ? "^(?:go|run)$" : w).test(d.do) && d.b > at[n - 1] && d.a < at[n]) && (!/^fall/.test(w) || /* (and they are seen down there) */ mine(l).some((b) => /^(?:sit|lie|kneel)$/.test(b.pose)));
  const [rel, of] = rest, /* (sitting in it, riding on it: one picture) */ rx = new RegExp(`^(?:${/ride|sit/.test(w) ? `${w}|sit|ride` : w})$`); return mine(last).some((b) => rx.test(b.pose) && (!of || new RegExp(of).test(`${b.on ?? "ground"} ${/farroof/.test(b.on ?? "") ? "next-roof" : ""}`) || l.some((x) => x.lies.some((y) => y.piece && new RegExp(of).test(y.thing) && rel === "under" && Math.abs(y.at[0] - b.at[0]) < 1))));
}
const was = ([n, who]: [number, string, string], seen: Seen, at: number[]) => looksOf(n, seen, at).slice(-3).map((l) => { const b = l.bodies.find((x) => x.who === who); return b ? `${text(b)} in ${Math.round(b.inside * 100)}` : "not in the picture"; }).join(" / ");

/**
 * MOTION IS A STATE: of all the pictures in which the record has somebody running, walking or riding and they are seen, in how
 * many are they on the move; of all the pictures of a chase, in how many are both there; and is a leap over a gap seen in the air.
 */
type Share = { told: number; moving: number; chase: number; both: number; leaps: number; air: number; /** the longest one of a chase is out of the picture, seconds */ alone: number };
function motionOf(t: SceneTimeline, rec: Rec, seen: Seen, at: number[], spans: Going[], clock: (m: Mark) => { scene: number; sec: number }, sum: Share): Share {
  const one: Share = { told: 0, moving: 0, chase: 0, both: 0, leaps: 0, air: 0, alone: 0 }, sec = (m: Mark) => { const c = clock(m); return (at[c.scene] ?? at.at(-1)!) + c.sec; }, who = (id: string) => rec.cast.find((c) => c.id === id)?.id ?? id;
  for (const g of spans) { const a = sec(g.a) + 0.3, b = (g.open ? at.at(-1)! : sec(g.b) - 0.5 /* (coming to a stop) */) - 0.1, prey = g.after ? spans.find((q) => q.who === g.after && sec(q.a) <= a) : undefined;
    const gone: Record<string, number> = {}; for (const l of seen.looks) { if (l.t < a || l.t > b) continue; const me = l.bodies.find((x) => x.who === who(g.who) && x.inside > 0.3), it = g.after ? l.bodies.find((x) => x.who === who(g.after!) && x.inside > 0.3) : undefined;
      if (me) { one.told++; if (me.moving || seen.deeds.some((d) => d.who === me.who && /^(?:run|follow|go|ride|drive|row|jump)$/.test(d.do) && d.a <= l.t && d.b >= l.t)) one.moving++; } if (prey) { one.chase++; if (me && it) one.both++; for (const [w, x] of [["me", me], ["it", it]] as const) { if (x) delete gone[w]; else { gone[w] ??= l.t; one.alone = Math.max(one.alone, l.t - gone[w]); } } } } }
  // (a leap goes over the edge at a third of a second)
  t.staging!.shots.forEach((s: unknown, i: number) => { for (const [w, keys] of Object.entries((s as Shot).actors ?? {})) for (const k of keys) if (k.by === "leap") { one.leaps++; const u = at[i] + k.t * (at[i + 1] - at[i]) + 0.33, l = [...seen.looks].sort((p, q) => Math.abs(p.t - u) - Math.abs(q.t - u))[0]; if (l?.bodies.some((b) => b.who === w && b.inside > 0.6)) one.air++; } });
  for (const k of Object.keys(sum) as (keyof Share)[]) sum[k] = k === "alone" ? Math.max(sum[k], one[k]) : sum[k] + one[k]; return one;
}
const shares = (s: Share) => `on the move ${s.moving} of ${s.told} (${Math.round((100 * s.moving) / Math.max(1, s.told))} %), both in the chase ${s.both} of ${s.chase} (${Math.round((100 * s.both) / Math.max(1, s.chase))} %), one of them away for ${s.alone.toFixed(1)} s at most, leaps seen in the air ${s.air} of ${s.leaps}`;

// ───────────── made-up stories: any row after any row, two people, one place ─────────────
/** what can happen in a place: `who` does it, `other` is the second one. A row begins where the last one ended, whatever that was */
const ROWS: Record<string, { places: Case["places"]; rows: string[]; start?: string[] }> = {
  room: { places: { room: "in a bedroom|bed chair" }, rows: ["W lie to bed = lie on bed", "W sit to chair = sit on chair", "W sit to bed = sit on bed", "W stand = stand", "W go = gone", "W come = stand", "W hide to bed = crawl under bed", "W go to bed = stand beside bed", "W kneel = kneel", "W sit = sit", "W run = gone", "W follow to O = stand beside O", "W crawl = crawl", "O:"] },
  park: { places: { park: "a park|bench tree" }, rows: ["W sit to bench = sit on bench", "W stand = stand", "W run", "W follow to O", "W go to tree = stand beside tree", "W hide to tree = stand behind tree", "W come = stand", "W leave = gone", "W go", "W fall = lie", "W kneel = kneel", "W sit = sit beside O", "O:"] },
  hall: { places: { hall: "in a hall with a staircase|stairs" }, rows: ["W climb to stairs = stand on stairs", "W sit to stairs = sit on stairs", "W go = stand", "W run to stairs = stand on stairs", "W come = stand", "W leave = gone", "W sit = sit", "W stand = stand on stairs", "W follow to O", "O:"] },
  road: { places: { road: "a road through the village|scooter" }, rows: ["W climb to scooter = ride on scooter", "W ride with scooter", "W stand = stand beside scooter", "W run", "W leave = gone", "W come = stand", "W follow to O", "O:"] },
  lake: { places: { lake: "a lake|water boat bank" }, rows: ["W climb to boat = sit in boat", "W row with boat", "W climb to bank = stand on bank", "W sit = sit on bank", "W run", "W leave = gone", "W come = stand on bank", "O:"] },
  roof: { places: { roof: "flat roof at night", "next-roof": "the roof across the gap" }, rows: ["W run", "W follow to O", "W jump to next-roof = stand on next-roof", "W kneel = kneel", "W sit = sit", "W stand = stand", "O:"] },
};
/** the same numbers every time */
const dice = (seed: number) => () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
export function madeUp(n: number): Case { const r = dice(n * 7919 + 17), keys = Object.keys(ROWS), id = keys[n % keys.length], q = ROWS[id], tell = Array.from({ length: 6 }, () => { const w = r() < 0.5 ? "mira" : "dev", o = w === "mira" ? "dev" : "mira", l = q.rows[Math.floor(r() * q.rows.length)]; return l.replace(/\bW\b/g, w).replace(/\bO\b/g, o); }); return { id: `${id}-${n}`, places: q.places, cast: "mira dev", tell, see: [] }; }
type At = { x: number; y: number; pose: string; off: boolean; carried: string; moves: boolean };
/** where the keys have somebody at a second, at the pace play.ts gives a gait. Metres and stage rows */
function walkOf(shot: Shot, layout: Layout, who: string, sec: number, metres: (x: number, y: number) => number): (s: number) => At | null {
  const keys = shot.actors?.[who]; if (!keys?.length) return () => null; const spot = (at: string): [number, number] | null => { const q = /^@(-?\d+),(\d+)/.exec(at); return q ? [+q[1], +q[2]] : at === "off" ? null : at === "offLeft" ? [-220, 1610] : at === "offRight" ? [1300, 1610] : layout.spots[at] ? [layout.spots[at].x, layout.spots[at].y] : null; };
  const sups = (shot.world?.supports ?? []).filter((q) => q.who === who), tr = shot.travel as { driver?: string; riders?: string[]; drift?: Record<string, number>; roadside?: string[]; speed: number } | undefined, rolls = !!tr && (tr.driver === who || !!tr.riders?.includes(who));
  return (s) => { let p: [number, number] | null = null, from: [number, number] | null = null, a = 0, b = 0, pose = "stand", at = ""; const here = (u: number): [number, number] | null => { if (!p || !from || u >= b) return p; const k = Math.max(0, (u - a) / (b - a)); return [from[0] + (p[0] - from[0]) * k, from[1] + (p[1] - from[1]) * k]; };
    for (const k of keys) { const u = k.t * sec; if (u > s + 1e-6) break; if (k.pose) pose = k.pose; if (k.at === undefined || k.at === at) continue; const now = here(u), to = spot(k.at), d = now && to ? Math.hypot(to[0] - now[0], to[1] - now[1]) : 0; from = now; p = to; a = u; at = k.at; b = u + (!now || k.by === "cut" ? 0 : k.by === "leap" ? 0.67 : k.by === "climb" || k.by === "pulled" ? Math.max(0.8, Math.min(1.8, d / 270)) : k.walk ? Math.max(0.33, d / (k.by === "run" ? 630 : 330)) : 0.37); }
    const q = here(s), sup = sups.filter((x) => x.t * sec <= s + 1e-6).pop(); if (!q) return null; return { x: metres(q[0] + ((tr?.drift?.[who] ?? 0) * s) / sec - (tr?.roadside?.includes(who) ? tr.speed * s : 0), q[1]), y: q[1], pose, off: q[0] < -90 || q[0] > 1170, carried: rolls ? "travel" : sup && !/^(?:feet)$/.test(sup.by) ? String(sup.on ?? sup.by) : "", moves: s < b }; };
}
async function madeUps(from: number, to: number): Promise<void> {
  const { runStudio } = await import("../src/lib/studio"), { memoryStore } = await import("../src/lib/freshness/memory"), { compile } = await import("../src/lib/story/stage"), { play, nowOf } = await import("../src/lib/story/play"), { layoutSet } = await import("../src/remotion/stage/catalog"), { metres } = await import("../src/lib/story/stage/spots");
  const base = new Map<string, SceneTimeline>(), i0 = console.info, w0 = console.warn; let n0 = 0, wrong = 0; const why = new Map<string, number>();
  for (let n = from; n < to; n++) {
    const c = madeUp(n), id = c.id.split("-")[0]; n0++; if (!base.has(id)) { console.info = console.warn = () => undefined; try { base.set(id, (await runStudio(tell({ ...c, tell: ROWS[id].rows.filter((r) => /to|with/.test(r)).slice(0, 6).map((r) => r.replace(/\bW\b/g, "mira").replace(/\bO\b/g, "dev")) }, "rubberHose"), null, { page: "moves", reuse: true, freshness: memoryStore() } as never)).timeline as SceneTimeline); } finally { console.info = i0; console.warn = w0; } }
    const b = base.get(id)!, t = { ...tell(c, "rubberHose"), staging: b.staging, builds: b.builds, things: b.things } as SceneTimeline, rec = t.story as Rec, told = play(rec), layouts = (b.staging!.sets as Parameters<typeof layoutSet>[0][]).map((s) => layoutSet(s, {}, b.builds)), done = compile(told, t, { rec, sets: [{ place: rec.places[0].id }], layouts }), shots = done.staging.shots, faults: string[] = done.notes.map((x) => `broken: ${x}`), secs = t.scenes.map((s) => Math.max(s.durationSec, s.audioDurationSec ?? 0));
    let last: Record<string, At | null> = {}; const gap = (s: Shot | undefined) => (s?.world?.surfaces ?? []).some((q) => q.id === "farroof" && (q.from?.[0] ?? 9) < 2);
    shots.forEach((shot, k) => {
      const ways = ["mira", "dev"].map((w) => ({ w, f: walkOf(shot, layouts[0], w, secs[k], metres) }));
      for (const { w, f } of ways) { const a = f(0), z = last[w]; if (a && z && /* (a picture that goes along has places of its own) */ !shot.travel && !shots[k - 1]?.travel && !a.off && !z.off && !a.carried && !z.carried && Math.abs(a.x - z.x) > 0.3 && /* (the roof they ran along now ends at the gap: a new view) */ !(gap(shot) && !gap(shots[k - 1]))) faults.push(`jump: s${k + 1} ${w} from ${z.x.toFixed(2)} to ${a.x.toFixed(2)} in the cut`);
        const e = f(secs[k] - 0.05), is = nowOf(told.is[w], { s: k + 1, k: 1 }), /* (whoever ran is on their feet, whatever they did before) */ went = [k, k + 1].some((q) => rec.beats[q - 0]?.s === k + 1 && rec.beats[q].deeds.some((d) => (d.who === w || d.to === w) && /^(?:run|follow|go)$/.test(d.do) && !d.end)), want = is?.pose === "gone" || is?.place !== rec.places[0].id && !/roof/.test(is?.place ?? "") ? "gone" : is!.pose, /* (they leave with what they sit in) */ ride = (shot.world?.supports ?? []).find((x) => x.who === e?.carried.split(".")[0])?.path, got = !e || e.off || ride && ride.length > 1 && Math.abs(ride.at(-1)!.at[0] - ride[0].at[0]) > 3 && want === "gone" ? "gone" : e.carried ? "carried" : /ground|sit/.test(e.pose) ? "sit" : /lie|sleep/.test(e.pose) ? "lie" : /kneel/.test(e.pose) ? "kneel" : "stand"; if ((want === "gone") !== (got === "gone") || got !== "carried" && got !== "gone" && /^(?:sit|lie|kneel|stand)$/.test(want) && got !== want && !went) faults.push(`state: s${k + 1} ${w} should ${want}, has ${got}`); }
      let deep = 0; for (let s = 0; s < secs[k]; s += 0.1) { const [p, q] = ways.map((x) => x.f(s)); if (!p || !q || p.off || q.off || p.carried || q.carried) { deep = 0; continue; } const near = Math.abs(p.x - q.x) < (p.moves || q.moves ? 0.25 : 0.4) && Math.abs(p.y - q.y) < 60 && /* (on stairs they squeeze past) */ !(p.y < 1420 && q.y < 1420 && p.y > 1380 && (p.moves || q.moves)); deep = near ? deep + 1 : 0; if (deep === 2) faults.push(`${p.moves || q.moves ? "through" : "in"} each other: s${k + 1} at ${s.toFixed(1)}, x ${p.x.toFixed(2)} and ${q.x.toFixed(2)}`); }
      last = Object.fromEntries(ways.map(({ w, f }) => [w, f(secs[k])]));
    });
    if (args.includes("--facts")) for (const s of shots) say(JSON.stringify(s.actors));
    if (faults.length) { wrong++; for (const f of faults) why.set(f.split(":")[0], (why.get(f.split(":")[0]) ?? 0) + 1); if (wrong <= 25) { say(`${c.id}: ${c.tell.join(" ; ")}`); for (const f of faults) say(`    ${f}`); } }
  }
  say(`\nmade up: ${n0 - wrong} of ${n0} clean (${[...why].map(([k, v]) => `${k} ${v}`).join(", ")})`); bad += wrong;
}

(async () => {
  if (args.includes("--made")) { const k = +(opt("--made") ?? NaN); await madeUps(Number.isFinite(k) ? k : 0, Number.isFinite(k) ? k + 1 : 400); process.exit(bad ? 1 : 0); }
  const { runStudio } = await import("../src/lib/studio"), { memoryStore } = await import("../src/lib/freshness/memory"), { measure, compare } = await import("../src/lib/story/check"), { play } = await import("../src/lib/story/play"), { computeTimelineMeta } = await import("../src/remotion/meta");
  const quiet = async <T,>(fn: () => Promise<T>): Promise<T> => { const w = console.warn, i = console.info; console.warn = console.info = () => undefined; try { return await fn(); } finally { console.warn = w; console.info = i; } };
  const styles = (opt("--style") ?? "rubberHose").split(",");
  const { goings } = await import("../src/lib/story/stage/motion"), total: Record<string, Share> = {};
  for (const c of CASES) for (const style of styles) {
    if (named.length && !named.includes(c.id)) continue;
    const t0 = tell(c, style), r = await quiet(() => runStudio(t0, null, { page: "moves", reuse: true, freshness: memoryStore() } as never)), t = r.timeline as SceneTimeline, rec = t.story as Rec; if (opt("--save")) fs.writeFileSync(`${opt("--save")}/${c.id}-${style}.json`, JSON.stringify(t));
    const seen = measure(t), m = computeTimelineMeta(t, null), at = [0]; for (const n of m.sceneFrames) at.push(at.at(-1)! + n / m.fps); const hard = compare(play(rec), seen, t, rec), miss = c.see.filter((x) => { asked++; const ok = holds(x, seen, at); if (ok) right++; return !ok; });
    say(`${c.id.padEnd(20)} ${style.padEnd(14)} ${c.see.length - miss.length}/${c.see.length}  ${hard.map((f) => `${f.code}@${f.t.toFixed(1)}`).join(" ")}`); for (const x of miss) fail(`${c.id} ${style}: s${x[0]} ${x[1]} ${x[2]}  <- ${was(x, seen, at)}`); for (const f of hard) fail(`${c.id} ${style}: ${f.code} ${f.t.toFixed(1)} s ${f.why}`); for (const n of r.notes.filter((q) => /staged as it ends|not measured|safety/.test(q))) fail(`${c.id} ${style}: ${n}`);
    const beat = (m: Mark) => { const i = Math.min(t.scenes.length - 1, m.s - 1); return m.s > t.scenes.length ? { scene: t.scenes.length, sec: 0 } : { scene: i, sec: m.k >= 1 ? (at[i + 1] - at[i]) : m.k * (at[i + 1] - at[i]) }; }, told = play(rec), spans = goings(told, rec), sh = motionOf(t, rec, seen, at, spans, beat, (total[style] ??= { told: 0, moving: 0, chase: 0, both: 0, leaps: 0, air: 0, alone: 0 }));
    // (what a viewer calls "people who only stand there")
    if (sh.told > 5 && sh.moving < sh.told * 0.75) fail(`${c.id} ${style}: told to be on the way, moving in ${sh.moving} of ${sh.told} pictures`); /* (both in the picture, or the cut goes from one running to the other: nobody is lost for long) */ if (sh.alone > 4 || sh.chase > 8 && sh.both < sh.chase * 0.25) fail(`${c.id} ${style}: a chase, both seen in ${sh.both} of ${sh.chase} pictures, one of them away for ${sh.alone.toFixed(1)} s`); if (sh.leaps > sh.air) fail(`${c.id} ${style}: ${sh.leaps - sh.air} leap(s) not seen in the air`);
    if (args.includes("--facts")) say(`   ${spans.map((g) => `${g.who} ${g.by} ${JSON.stringify(g.a)}-${g.open ? "end" : JSON.stringify(g.b)}${g.after ? ` after ${g.after}` : ""}`).join("; ")}`);
    if (args.includes("--facts")) for (const l of seen.looks) say(`   ${l.t.toFixed(2)} s${l.scene + 1}  ${l.bodies.map((b) => `${b.who} ${b.pose} ${b.rel ?? ""} ${b.on ?? ""} x${b.at[0].toFixed(2)} y${b.at[1].toFixed(2)} in${Math.round(b.inside * 100)}${b.moving ? " moves" : ""}`).join(" | ")}`);
  }
  for (const [k, v] of Object.entries(total)) say(`motion ${k}: ${shares(v)}`);
  if (!named.length) await madeUps(0, 400);
  say(`\nseen ${right} of ${asked} (${((100 * right) / Math.max(1, asked)).toFixed(1)} %), ${bad} faults`); process.exit(bad ? 1 : 0);
})();
