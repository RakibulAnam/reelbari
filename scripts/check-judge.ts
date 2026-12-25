/**
 * The final check (STORY.md 7) on trial: good reels are broken by hand in fourteen ways, and the check has to find each
 * and the mending has to put it right. The records and sets are those of live answers (fixtures/judge).
 *   npm run check:judge            every story, a drawn style and a 3D one
 *   npm run check:judge -- en C8   only these stories / faults
 * A fault is put in at the FIRST place where the story allows it; a story without such a place is counted as "no place".
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import "../src/remotion/stage/styles/index";
import "../src/lib/studio/core";
import type { SceneTimeline } from "../src/remotion/schema";
import { keepingRows } from "../src/remotion/stage/shotframe";
import type { Shot, Staging } from "../src/remotion/stage/types";
import { pieceId } from "../src/lib/studio/brief";
import { play } from "../src/lib/story/play";
import { clockOf } from "../src/lib/story/recut";
import { measure } from "../src/lib/story/check";
import { filmStory, judge, righted, stageStory } from "../src/lib/story/check/loop";
import { playedLook } from "../src/remotion/sports/seen";
import { fromRecord } from "../src/lib/story/check/rescue";
import type { Order } from "../src/lib/story/stage";
import type { Rec, Seen, Told } from "../src/lib/story/types";

type Case = { rec: Rec; t: SceneTimeline; sets: Order["sets"]; layouts: Order["layouts"]; film?: { seed?: number } };
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const here = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures/judge"), args = process.argv.slice(2), say = console.log;
const names = fs.readdirSync(here).map((f) => f.replace(".json", "")).filter((n) => !args.some((a) => !/^C\d/.test(a)) || args.includes(n)), asked = args.filter((a) => /^C\d/.test(a));
console.info = console.warn = () => undefined;

/** one way to break a reel: false when the story has no place for it */
type Break = (st: Any, told: Told, rec: Rec, t: SceneTimeline, seen: Seen) => boolean;
const people = (rec: Rec) => new Set(rec.cast.filter((c) => !(c as Any).group && !(c as Any).many).map((c) => c.id));
const states = (told: Told, rec: Rec) => [...people(rec)].flatMap((who) => (told.is[who] ?? []).map((q) => ({ who, ...q })));
/** nobody is taken out of a boat or a car by a camera, and a stage with water moves by itself */
const calm = (sh: Any) => !sh?.travel && !sh?.world?.assemblies?.length && !sh?.world?.medium;
const inPlay = (sh: Shot | undefined, who: string) => !!sh?.actors?.[who]?.some((k) => k.at && !/^off/.test(k.at)) && !sh?.world?.arena;
/** the seconds of a mark: its scene, the second in it, the second of the reel */
const clock = (t: SceneTimeline, rec: Rec) => { const C = clockOf(t, rec), from = t.scenes.map((_, i) => t.scenes.slice(0, i).reduce((a, _s, n) => a + C.sec(n), 0)); return { C, at: (m: Any) => { const q = C.at(m); return { scene: q.scene, s: q.u * C.sec(q.scene), abs: from[q.scene] + q.u * C.sec(q.scene) }; } }; };
const without = (sh: Any, who: string) => { sh.steps = (sh.steps ?? []).filter((x: Any) => x.who !== who); sh.binds = (sh.binds ?? []).filter((x: Any) => !x.who?.includes(who) && !String(x.on).startsWith(who)); if (sh.world?.supports) sh.world.supports = sh.world.supports.filter((x: Any) => x.who !== who); };
const dropped = (sh: Any, who: string) => { for (const k of sh.cam) if (k.lens) k.lens.stage = { ...(k.lens.stage ?? {}), drop: [...(k.lens.stage?.drop ?? []), who] }; };
const BREAKS: Record<string, Break> = {
  /* whoever acts is not in the picture */ C1: (st, told, rec, t) => { const { C } = clock(t, rec), d = told.deeds.find((x) => x.key && people(rec).has(x.who) && calm(st.shots[C.at(x.at).scene]) && inPlay(st.shots[C.at(x.at).scene], x.who)); if (!d) return false; dropped(st.shots[C.at(d.at).scene], d.who); return true; },
  /* sits instead of standing, stands instead of sitting */ C2: (st, told, rec, t) => { const { at } = clock(t, rec), q = states(told, rec).find((x) => /^(?:sit|stand)$/.test(x.v.pose) && at(x.b).abs - at(x.a).abs > 2.5 && inPlay(st.shots[at(x.a).scene], x.who)); if (!q) return false; const sh = st.shots[at(q.a).scene]; without(sh, q.who); sh.actors[q.who] = [{ t: 0, at: "@560,1610", pose: q.v.pose === "sit" ? "stand" : "sit" }]; return true; },
  /* never there */ C3: (st, told, rec, t) => { const { at } = clock(t, rec), q = states(told, rec).find((x) => x.v.pose !== "gone" && at(x.b).abs - at(x.a).abs > 1.5 && inPlay(st.shots[at(x.a).scene], x.who)); if (!q) return false; for (let i = 0; i <= at(q.b).scene; i++) if (st.shots[i]?.actors) { without(st.shots[i], q.who); delete st.shots[i].actors[q.who]; } return true; },
  /* the hand does not get there */ C4: (st, told, rec, t) => { const { C } = clock(t, rec); for (const d of told.deeds) { const sh = st.shots[C.at(d.at).scene], s = d.to && people(rec).has(d.to) && inPlay(sh, d.who) && inPlay(sh, d.to) ? sh.steps?.find((x: Any) => x.who === d.who && x.target?.startsWith(`${d.to}.`)) : null; if (!s) continue; for (const k of sh.actors[d.to!]) if (k.at) k.at = "@1010,1610"; for (const k of sh.actors[d.who]) if (k.at) k.at = "@90,1610"; return true; } return false; },
  /* does not get up (or down) when the story says so */ C5: (st, told, rec, t) => { const { at } = clock(t, rec), q = states(told, rec).find((x) => /^(?:sit|stand)$/.test(x.v.pose) && at(x.a).s > 0.4 && at(x.b).abs - at(x.a).abs > 2.5 && inPlay(st.shots[at(x.a).scene], x.who)); if (!q) return false; const sh = st.shots[at(q.a).scene]; without(sh, q.who); sh.actors[q.who] = [{ t: 0, at: "@560,1610", pose: "lie" }]; return true; },
  /* the thing is not in the hand */ C6: (st, told, rec, t) => { const { at } = clock(t, rec), own = new Set((t.things ?? []).map((x) => pieceId(x.id))); for (const h of told.holds) { const i = at(h.a).scene, sh = st.shots[i]; if (!people(rec).has(h.v.who) || !/^hands?$/.test(h.v.at) || !own.has(pieceId(h.v.thing)) || at(h.b).abs - at(h.a).abs < 2.5 || !inPlay(sh, h.v.who) || sh.actions?.some((x: Any) => pieceId(x.thing ?? "") === pieceId(h.v.thing))) continue; for (const k of sh.actors[h.v.who]) if (k.hold) k.hold = null; sh.steps = (sh.steps ?? []).filter((x: Any) => pieceId(String(x.target ?? "")) !== pieceId(h.v.thing)); return true; } return false; },
  /* rain nobody told of */ C7: (st, told) => { if (told.world.some((w) => /rain|storm/.test(w.v.what))) return false; const sh = st.shots.find((x: Any) => !x.world?.arena && !x.weather); if (!sh) return false; sh.weather = "rain"; return true; },
/* somebody who does not play stands on a player's post (anywhere else the stage itself parts two people). The row is found by where the feet are, not by what the check says */
  C8: (st, told, rec, t, seen) => {
    for (const [i, sh] of st.shots.entries()) {
      if (!sh.world?.arena) continue; const plays = new Set(Object.keys(playedLook(sh.world, 0.3, 4)?.pose ?? {})), l = seen.looks.filter((x) => x.scene === i)[1]?.bodies ?? [], who = l.find((b) => people(rec).has(b.who) && !plays.has(b.who) && sh.actors?.[b.who]?.some((k: Any) => k.at)); if (!who) continue;
      without(sh, who.who); const had = sh.actors[who.who];
      for (const on of l.filter((b) => plays.has(b.who) && b.pose === "stand")) for (let y = 1480; y <= 2080; y += 40) {
        let x = 540 + on.at[0] * 357; for (let k = 0; k < 3; k++) { sh.actors[who.who] = [{ t: 0, at: `@${Math.round(x)},${y}`, pose: "stand" }]; const n = measure({ ...t, staging: structuredClone(st) } as SceneTimeline, 3, { was: seen, only: new Set([i]) }).looks.filter((q) => q.scene === i)[1]?.bodies, a = n?.find((b) => b.who === who.who), b = n?.find((q) => q.who === on.who); if (!a || !b || Math.abs(a.at[2] - b.at[2]) > 0.15) break; if (Math.abs(a.at[0] - b.at[0]) < 0.15) return true; x += (b.at[0] - a.at[0]) * 357; }
      }
      sh.actors[who.who] = had;
    } return false;
  },
  /* gone from the picture they stood or sat in */ C9: (st, told, rec) => { for (const sh of st.shots) { const w = Object.keys(sh.actors ?? {}).find((x) => people(rec).has(x) && x !== sh.say && inPlay(sh, x) && sh.actors[x].filter((k: Any) => k.at).length === 1); if (!w || Object.keys(sh.actors).length < 2 || !sh.cam[0].lens || !calm(sh)) continue; const k = structuredClone(sh.cam[0]); k.lens.frame = Object.keys(sh.actors).slice(0, 3); k.lens.share = 0.3; k.size = "wide"; delete k.lens.stage; delete k.lens.near; const cut = structuredClone(k); cut.t = 0.5; cut.lens.stage = { drop: [w] }; cut.lens.frame = cut.lens.frame.filter((x: string) => x !== w); sh.cam = [k, cut]; return true; } return false; },
  /* the speaker is not seen */ C10: (st, told, rec, t) => { const i = st.shots.findIndex((sh: Any, n: number) => sh.say && people(rec).has(sh.say) && inPlay(sh, sh.say) && !!t.scenes[n].voiceover?.trim()); if (i < 0) return false; dropped(st.shots[i], st.shots[i].say); return true; },
/* a flight of steps through the whole room, and somebody half way up on it */ C11: (st, told, rec) => { for (const sh of st.shots) { const w = Object.keys(sh.actors ?? {}).find((x) => people(rec).has(x) && inPlay(sh, x)); if (!w || !calm(sh) || sh.world?.surfaces?.length) continue; without(sh, w); sh.actors[w] = [{ t: 0, at: "@620,1610", pose: "stand" }]; sh.world = { ...(sh.world ?? {}), surfaces: [{ id: "ground", kind: "steps", mat: "stone", grip: 0.8, L: 0.3, from: [-2.5, 0], to: [2.5, 2.8] }], supports: [...(sh.world?.supports ?? []), { who: w, t: 0, by: "feet", turn: { pitch: 0 }, move: "still" }] }; return true; } return false; },
  /* still there after they have gone */ C12: (st, told, rec, t) => { const { at } = clock(t, rec), q = states(told, rec).find((x) => x.v.pose === "gone" && at(x.b).abs - at(x.a).abs > 2.6 && /* (whoever does something is let in for it: there has to be time without that) */ Array.from({ length: Math.floor((at(x.b).abs - at(x.a).abs - 2) * 4) }, (_, i) => at(x.a).abs + 1.6 + i / 4).filter((y) => !told.deeds.some((d) => (d.who === x.who || d.to === x.who) && y > at(d.at).abs - 2.2 && y < at(d.at).abs + 3)).length > 2); if (!q) return false; for (let i = at(q.a).scene; i <= at(q.b).scene; i++) { const sh = st.shots[i]; if (sh?.actors) { without(sh, q.who); sh.actors[q.who] = [{ t: 0, at: "@860,1610", pose: "stand" }]; for (const k of sh.cam) if (k.lens) { k.lens.frame = [...new Set([...k.lens.frame, q.who])]; k.lens.share = Math.min(k.lens.share, 0.35); } } } return true; },
  /* done twice */ C13: (st) => { for (const sh of st.shots) { const a = sh.actions?.find((x: Any) => x.who && /^(?:kick|throw|hit|shove|slap|give)$/.test(x.kind)); if (a) { sh.actions = [...sh.actions, { ...a, t: Math.min(0.95, a.t + 0.25) }]; return true; } } return false; },
  /* a voice over a still picture */ C14: (st, told, rec, t) => { const { C } = clock(t, rec), i = st.shots.findIndex((sh: Any, n: number) => t.scenes[n].voiceover?.trim() && C.sec(n) > 4 && !sh.world?.arena && calm(sh)); if (i < 0) return false; const sh = st.shots[i]; for (const k of ["steps", "actions", "cues", "fx", "binds", "events"]) delete sh[k]; for (const w of Object.keys(sh.actors ?? {})) sh.actors[w] = [sh.actors[w][0]]; const { move: _m, ...lens } = sh.cam[0].lens ?? {}; void _m; sh.cam = [{ ...sh.cam[0], ...(sh.cam[0].lens ? { lens } : {}) }]; return true; },
};

const tally: Record<string, { n: number; found: number; right: number; no: number }> = {}, wrong: string[] = []; let slow = 0;
for (const style of ["notebookDoodle", "clay"]) for (const name of names) {
  const c = JSON.parse(fs.readFileSync(path.join(here, `${name}.json`), "utf8")) as Case, told = play(c.rec), order: Order = { rec: c.rec, sets: c.sets, layouts: c.layouts }, t = { ...c.t, template: style } as SceneTimeline;
  const t0 = process.cpuUsage(), made = stageStory(told, t, order), good = filmStory(told, made.timeline, order, { seed: c.film?.seed ?? 1 }).timeline, cpu = process.cpuUsage(t0), sec = (cpu.user + cpu.system) / 1e6; slow = Math.max(slow, sec);
  keepingRows(60, () => {
    const src = good.staging as Staging, base = judge(told, good, c.rec, 3, true, []), key = (f: { code: string; who: string[]; scene?: number }) => `${f.code} ${f.who.join("+")} ${f.scene}`, had = new Set(base.faults.map(key));
    // a good reel comes out as it went in
    if (!base.faults.length && righted(told, order, { timeline: good, ...base, did: [] }, src, []).timeline !== good) wrong.push(`${name} ${style}: a good reel was changed`);
    const line: string[] = [];
    for (const code of Object.keys(BREAKS)) {
      if (asked.length && !asked.includes(code)) continue; const q = (tally[code] ??= { n: 0, found: 0, right: 0, no: 0 }), st = structuredClone(src);
      if (!BREAKS[code](st, told, c.rec, good, base.seen!)) { q.no++; continue; }
      const bad = { ...good, staging: st } as SceneTimeline, j = judge(told, bad, c.rec, 3, true, []), fresh = (l: typeof j.faults) => l.filter((f) => f.code === code && !had.has(key(f))), found = fresh(j.faults).length > 0; q.n++; if (found) q.found++;
      const after = righted(told, order, { timeline: bad, ...j, did: [] }, src, []), right = found && !fresh(after.faults).length; if (right) q.right++;
      if (!right) line.push(`${code} ${found ? `not mended: ${fresh(after.faults).map((f) => f.why)[0]}` : `NOT FOUND (${j.faults.map((f) => f.code).join(" ") || "nothing"})`}`);
    }
    say(`${name.padEnd(7)} ${style.padEnd(15)} good reel: ${base.faults.length ? base.faults.map((f) => `${f.code} ${f.why}`).join("; ") : "no fault"}; made in ${sec.toFixed(1)} s of processor${line.map((x) => `\n     ${x}`).join("")}`);
  });
  // a row that throws: the reel is there all the same
  if (!asked.length) { const h = fromRecord({ told, rec: c.rec, t: { ...t, staging: undefined } as unknown as SceneTimeline }, { seed: 1 }); if (!h || (h.timeline.staging as Staging).shots.length !== t.scenes.length) wrong.push(`${name} ${style}: no reel from the record alone`); }
}
say(""); let n = 0, found = 0, right = 0; for (const [k, q] of Object.entries(tally)) { n += q.n; found += q.found; right += q.right; say(`${k.padEnd(4)} found ${q.found} of ${q.n}, mended ${q.right} of ${q.n}${q.no ? `   (no place for it in ${q.no})` : ""}`); if (q.right < q.n) wrong.push(`${k}: ${q.n - q.right} of ${q.n} left`); if (!q.n) wrong.push(`${k}: never tried`); }
say(`\n${found} of ${n} found, ${right} of ${n} mended; slowest reel ${slow.toFixed(1)} s of processor`); for (const w of wrong) say(`FAIL ${w}`);
process.exit(wrong.length ? 1 : 0);
