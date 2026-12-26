/**
 * Does the body reach what the record says of it? For every sentence: each state a deed ends in (`end`, and `then` for others) that nothing
 * later in the same sentence replaces, against where the staged body is as the sentence ends. Places are measured in metres, not read off names.
 *   npx tsx scripts/check-ends.ts <folder|file...>     (V=1: every state that is missed; REC=<folder>: judged by the records of the same names there)
 */
import nodeFs from "node:fs";
import nodeOs from "node:os";
import nodePath from "node:path";
process.env.FRESHNESS_FILE ??= nodePath.join(nodeOs.tmpdir(), `check-ends-${process.pid}.json`);
import type { SceneTimeline } from "../src/remotion/schema";
import { LIKE } from "../src/lib/story/check/compare";
import { measure } from "../src/lib/story/check/measure";
import { play } from "../src/lib/story/play";
import { clockOf } from "../src/lib/story/recut";
import { VEHICLE } from "../src/lib/story/repair";
import { carLong } from "../src/lib/story/stage/vehicles";
import { isMob, teamOf } from "../src/lib/story/stage/spots";
import type { Is, Look, Rec, SeenBody } from "../src/lib/story/types";

const say = console.log; console.info = console.warn = () => undefined;
const flat = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
/** the ground by one of its names, or a whole place: whoever is there at all is on it */
const GROUND = /(?:^|-)(?:floor|ground|road|street|yard|courtyard|field|grass|deck|shore|bank|beach|pitch|path|lane|line|spot|hall|hallway|corridor|room|area)$/;
/** what lies flat on the ground: on it is no height */
const FLATS = /(?:^|-)(?:puddle|mud|towel|mat|rug|carpet|blanket|sheet|surf|leaf|grass|sand)$/;
const files = process.argv.slice(2).flatMap((a) => (nodeFs.statSync(a).isFile() ? [a] : nodeFs.readdirSync(a).filter((x) => x.endsWith(".json")).map((x) => nodePath.join(a, x)))).sort();
let all = 0, good = 0, open = 0; const kinds = new Map<string, [number, number]>();
for (const f of files) {
  const t = JSON.parse(nodeFs.readFileSync(f, "utf8")) as SceneTimeline & { story?: Rec }; if (!t.story) continue;
  const same = process.env.REC && nodePath.join(process.env.REC, nodePath.basename(f)), rec: Rec = same && nodeFs.existsSync(same) ? (JSON.parse(nodeFs.readFileSync(same, "utf8")) as { story: Rec }).story : t.story, told = play(rec), seen = measure(t, 4), C = clockOf(t, rec), start: number[] = []; t.scenes.reduce((a, _, i) => { start[i] = a; return a + C.sec(i); }, 0);
  const when = (s: number, k: number) => { const q = C.at({ s, k }); return start[q.scene] + q.u * C.sec(q.scene); }, cast = new Set(rec.cast.map((c) => c.id)), places = new Set(rec.places.map((p) => p.id)); let n = 0, y = 0;
  for (const b of rec.beats) {
    const last = new Map<string, Is>(); for (const d of b.deeds) { for (const [w, v] of Object.entries(d.then ?? {})) if (typeof v !== "string" && cast.has(w)) last.set(w, v); if (d.end && cast.has(d.who)) last.set(d.who, d.end); }
    const scene = C.at({ s: b.s, k: 0.98 }).scene, until = when(b.s, 0.98), looks = seen.looks.filter((l) => l.scene === scene && l.t <= until + 0.45 && l.t >= until - 0.3); const look = looks.at(-1) ?? seen.looks.filter((l) => l.scene === scene).at(-1); if (!look) continue;
    for (const [id, is] of last) {
      if (isMob(id, rec)) continue; const who = (teamOf(id, rec) ?? [id])[0]; let r = reached(look, looks, who, is, (x) => (teamOf(x, rec) ?? [x]), cast, places, !!is.of && last.get(is.of)?.pose === "gone", (t.staging?.shots?.[scene]?.actors ?? {}) as Record<string, { at?: string }[]>, ((t.staging?.shots?.[scene] as { world?: { supports?: { who: string; t: number; by: string; on?: string }[] } } | undefined)?.world?.supports ?? []).filter((q) => q.t <= C.at({ s: b.s, k: 0.98 }).u + 0.01)); /* (carried away means both are gone: nobody is back on the floor when the one who carries them has left the picture) */ if (is.rel === "on" && is.of && cast.has(is.of) && b === rec.beats.at(-1)) { const l = (t.staging?.shots?.[scene]?.actors ?? {}) as Record<string, { at?: string }[]>, ends = (w: string) => `${l[w]?.filter((k) => k.at).at(-1)?.at ?? ""}`, by = (teamOf(is.of, rec) ?? [is.of])[0]; /* (read from the keys: the measure takes the carried one out of the picture with the carrier, the player does not) */ if (/^off/.test(ends(by)) && ends(who) && !/^off/.test(ends(who))) r = `left behind by ${is.of}`; }
      if (r === null) { open++; continue; }
      n++; const kind = is.pose === "gone" ? "gone" : is.rel && is.of ? `${is.rel} ${cast.has(is.of) ? "somebody" : "something"}` : `just ${is.pose}`, k = kinds.get(kind) ?? [0, 0]; k[1]++; if (r === true) { y++; k[0]++; } else if (process.env.V) say(`   ${nodePath.basename(f, ".json")} s${b.s} ${look.t.toFixed(1)}s ${id} {${[is.pose, is.rel, is.of].filter(Boolean).join(" ")}}: ${r}`); kinds.set(kind, k);
    }
  }
  void told; all += n; good += y; say(`${nodePath.basename(f).replace(/\.(?:timeline\.)?json$/, "").padEnd(6)} ${t.template.padEnd(14)} ${y} of ${n}`);
}
for (const [k, [a, b]] of [...kinds].sort((p, q) => q[1][1] - p[1][1])) say(`  ${k.padEnd(20)} ${a} of ${b}`);
say(`ends reached: ${good} of ${all} (${((good / Math.max(1, all)) * 100).toFixed(1)} %), ${open} not judged`); process.exit(0);

/** true: it is so; a text: what is there instead; null: this cannot be read off the stage */
function reached(l: Look, near: Look[], who: string, is: Is, team: (id: string) => string[], cast: Set<string>, places: Set<string>, left: boolean, keys: Record<string, { at?: string }[]>, sups: { who: string; by: string; on?: string }[]): true | string | null {
  const find = (x: Look, w: string) => x.bodies.find((b) => b.who === w), me = find(l, who);
  // (a small animal in somebody's arms is drawn as what they hold)
  const held = l.bodies.find((b) => b.who !== who && b.holds.some((h) => flat(h).startsWith(flat(who))));
  if (is.pose === "gone") return !me || me.inside < 0.35 || !!me.moving || (me.clear ?? 1) < 0.3 ? true : "still in the picture";
  // (a horse or an elephant that is ridden is drawn like a vehicle: who sits on it says so in what holds them; how it stands is not read here)
  const machine = (w: string) => !find(l, w) && sups.some((q) => q.who === w), on1 = sups.filter((q) => q.who === who).at(-1)?.on; if (!me && machine(who)) return null; if (is.of && cast.has(is.of) && machine(is.of)) return is.rel === "on" ? (on1?.startsWith(is.of) ? true : `not on ${is.of}`) : null;
  // (whoever is on somebody who leaves is gone with them; and one the camera does not show at that second is not judged)
  if (!me && !held && left && is.rel === "on") return true;
  if (!me && !held) { const at = keys[who]?.filter((k) => k.at).at(-1)?.at; return at && !/^off/.test(at) ? null : "not on the stage"; } const p: SeenBody = me ?? held!;
  /* (a small one is moved along a path: on the cake, in the water) */ const path = me?.pose === "fly" && (is.pose === "swim" && me.at[1] < 1 || is.rel === "on" && me.at[1] > 0.1), board = !!is.of && /surf|board/.test(is.of) && /^(?:swim|float)$/.test(is.pose) && /lie|stand|crouch|kneel/.test(me?.pose ?? "");
  if (me && !path && !board && is.pose !== "fly" && LIKE[is.pose] && !near.some((x) => { const b = find(x, who); return b && LIKE[is.pose]!.test(b.pose); }) && !(is.pose === "stand" && is.rel === "at" && /kneel|crouch/.test(me.pose)) && !(is.pose === "stand" && is.rel === "on" && /climb|ride|sit/.test(me.pose))) return `the body is ${me.pose}`;
  if (me && is.pose === "fly" && me.at[1] < 0.3 && me.pose !== "fly") return `on the ground (${me.pose})`;
  if (!is.rel || !is.of || places.has(is.of) || GROUND.test(is.of)) return me && is.pose === "stand" && (me.sunk ?? 0) < 0.05 && me.on && /water/.test(me.on) ? "stands on water" : true;
  if (cast.has(is.of)) {
    const c = team(is.of).map((w) => find(l, w)).find(Boolean); if (!c) return team(is.of).some((w) => { const at = keys[w]?.filter((k) => k.at).at(-1)?.at; return at && !/^off/.test(at); }) ? null : `${is.of} is not on the stage`; const dx = Math.abs(p.at[0] - c.at[0]);
    if (held) return team(is.of).includes(held.who) ? true : `held by ${held.who}`;
    if (is.rel === "on") { const up = p.at[1] - c.at[1], low = c.thing ? 0.12 : c.pose === "lie" ? 0.05 : c.h * 0.3; return dx < 0.6 + c.half && (up > low || !!p.on && flat(p.on).startsWith(flat(c.who)) || p.pose === "ride") ? true : `${up.toFixed(2)} m over and ${dx.toFixed(1)} m beside ${is.of}`; }
    return dx < 1.7 + c.half ? true : `${dx.toFixed(1)} m from ${is.of}`;
  }
  const key = flat(is.of), piece = l.lies.find((q) => q.thing.split(" ").some((w) => flat(w) === key) || flat(q.thing).includes(key)), pic = (l.pics ?? []).find((q) => flat(`${q.id}${q.name}`).includes(key)), on = flat(p.on ?? "").includes(key);
  if (on && (is.rel === p.rel || is.rel === "on" || is.rel === "at")) return true; if (!piece && !(pic?.at)) return on ? `${p.rel} ${is.of}` : null;
  const at = piece?.at ?? pic!.at!, half = VEHICLE.test(is.of.replace(/-/g, " ")) ? Math.max(piece?.half ?? 0, carLong(is.of) / 2) : piece?.half ?? 0.4, dx = Math.abs(p.at[0] - at[0]);
  if (is.rel === "on") return dx < half + 0.3 && (p.at[1] > 0.15 || FLATS.test(is.of)) ? true : `beside ${is.of}: ${p.at[1].toFixed(2)} m up, ${dx.toFixed(1)} m off`;
  if (is.rel === "in") return on || dx < half + 0.1 && (p.rel === "in" || p.at[1] > 0.05 || (p.at[2] < at[2] + 0.12)) ? true : `outside ${is.of}, ${dx.toFixed(1)} m off`;
  if (is.rel === "under") return dx < half + 0.25 ? true : `${dx.toFixed(1)} m from under ${is.of}`;
  return dx < half + 1.3 ? true : `${dx.toFixed(1)} m from ${is.of}`;
}
