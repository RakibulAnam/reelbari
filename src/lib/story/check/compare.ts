import { freeOfAll } from "./cover";
import { HALTS } from "../stage/vehicles";
import type { SceneTimeline } from "../../../remotion/schema";
import { gameDraws } from "../stage/contest";
import type { Shot, Staging } from "../../../remotion/stage/types";
import { pieceId } from "../../studio/brief";
import { nowOf } from "../play";
import { clockOf } from "../recut";
import { isMob, teamOf } from "../stage/spots";
import type { Do, Fault, Look, Mark, Pose, Rec, Seen, SeenBody, Told } from "../types";

/** the families a pose may be drawn as */
export const LIKE: Partial<Record<Pose, RegExp>> = { stand: /stand|crouch/, sit: /sit|ride|crouch/, lie: /lie/, kneel: /kneel|crouch|sit/, crouch: /crouch|kneel|sit|crawl/, crawl: /crawl|lie|kneel/, hang: /hang/, climb: /climb|stand/, swim: /swim|float/, float: /float|swim/, ride: /ride|sit|stand/ };
/** deeds of a hand at somebody or something: it has to get there */
const HANDS: ReadonlySet<Do> = new Set(["touch", "take", "give", "pull", "push", "lift", "open", "close", "wipe", "catch"]);
/** deeds that happen once and can be counted in the staging */
const ONCE: Partial<Record<Do, string>> = { throw: "throw", shoot: "throw", kick: "kick", drop: "drop", give: "give" };
/** how close is there, metres; and what a line and a deed need of a body */
export const NEAR = 0.12, LINE = 0.6, BODY = 0.6, DEAD = 3;

/** seconds at which something visibly changes in a scene */
export function stirs(sh: Shot | undefined, sec: number, looks: readonly Look[]): number[] {
  if (!sh) return [0]; const out = [0], at = (u: number, d = 0) => { out.push(u * sec); if (d) out.push((u + d) * sec); };
  for (const l of Object.values(sh.actors ?? {})) for (const k of l) at(k.t);
  for (const s of sh.steps ?? []) { at(s.t, s.d); /* (again and again: it goes on all the while) */ if ((s as { n?: number }).n! > 1) for (let q = s.t * sec; q < (s.t + s.d) * sec; q++) out.push(q); } for (const l of [sh.actions, sh.wears, sh.lays, sh.lights, sh.fx, sh.setKeys, sh.cam] as ({ t: number }[] | undefined)[]) for (const x of l ?? []) at(x.t);
  for (const b of sh.binds ?? []) at(b.t, b.d); for (const s of sh.world?.supports ?? []) { at(s.t); for (const p of s.path ?? []) at(p.t); }
  // (a lens on its way, a walk, a storm, a swim: the picture is never still)
  const alive = !!sh.travel || !!sh.routine || !!sh.combat || !!sh.weather || !!sh.world?.forces?.length || (sh.world?.supports ?? []).some((s) => s.move !== "still"); if (alive) for (let s = 0; s < sec; s++) out.push(s);
  sh.cam.forEach((k, i) => { if (k.lens?.move) for (let s = k.t * sec; s < (sh.cam[i + 1]?.t ?? 1) * sec; s++) out.push(s); });
  for (const l of looks) if (l.bodies.some((b) => b.moving && b.inside > 0.3)) out.push(l.t); return out.sort((a, b) => a - b);
}

/** what a place of the record has by itself, so that nobody has to tell of it */
const OF_PLACE = { flood: /water|sea|river|lake|pond|pool|boat|beach|flood|canal|harbou?r/, rain: /rain|storm|monsoon|wet|shower/, snow: /snow|winter|ice|mountain/, fire: /fire|stove|burn|kitchen|candle|forge|flame/ } as const;
const STATE: Record<string, RegExp> = { sit: /^(?:sit|ride)$/, stand: /^stand$/, kneel: /^kneel$/, lie: /^lie$/, ride: /^ride$/ }, NAMED = /^(?:take|give|hug|hit|kick|throw|catch|fall|call|slip|search|run|ride|drive|row|lift|jump|dance|cut|cook|climb|crawl|swim|blow|write|wear|takeoff|open)$/;
/** The deeds of people that the picture does not show, for the log only: a state is read off the body, a deed off what is played; a deed the measuring has no name for is not judged */
export function unplayed(told: Told, seen: Seen, t: SceneTimeline, rec: Rec): Told["deeds"][number][] {
  const C = clockOf(t, rec), start: number[] = [], people = new Set((t.characters ?? []).map((c) => c.id)); t.scenes.reduce((a, _, i) => { start[i] = a; return a + C.sec(i); }, 0);
  return told.deeds.filter((d) => {
    if (isMob(d.who, rec)) return false; const who = (teamOf(d.who, rec) ?? [d.who]).filter((x) => people.has(x)), q = C.at(d.at), s = start[q.scene] + q.u * C.sec(q.scene), pose = STATE[d.do]; if (!who.length) return false;
    if (pose || d.do === "hold") return !seen.looks.some((l) => l.t >= s - 0.3 && l.t <= s + 2.2 && l.bodies.some((b) => who.includes(b.who) && (pose ? pose.test(b.pose) : b.holds.length > 0)));
    return NAMED.test(d.do) && !seen.deeds.some((x) => who.includes(x.who) && x.do === d.do && x.a <= s + 1.6 && x.b >= s - 1);
  });
}
/** What the picture shows against what the record says (STORY 7, C1 to C14). Pure; it never throws. `filmed`: there is a camera, so C1, C10 and C14 can be asked. */
export function compare(told: Told, seen: Seen, t: SceneTimeline, rec: Rec, filmed = true): Fault[] {
  const C = clockOf(t, rec), start: number[] = []; t.scenes.reduce((a, _, i) => { start[i] = a; return a + C.sec(i); }, 0);
  const shots = (t.staging as Staging | undefined)?.shots ?? [], when = (m: Mark) => { const q = C.at(m); return start[q.scene] + q.u * C.sec(q.scene); }, sceneOf = (s: number) => { let i = 0; while (i < start.length - 1 && start[i + 1] <= s + 1e-6) i++; return i; };
  const out: Fault[] = seen.faults.map((f) => ({ ...f, scene: f.scene ?? seen.looks.find((l) => l.t >= f.t - 0.01)?.scene }));
  const inScene = new Map<number, Look[]>(); for (const l of seen.looks) inScene.set(l.scene, [...(inScene.get(l.scene) ?? []), l]);
  const lookAt = (s: number, scene: number) => inScene.get(scene)?.find((l) => l.t >= s) ?? inScene.get(scene)?.at(-1), find = (l: { bodies: SeenBody[] } | undefined, w: string) => l?.bodies.find((b) => b.who === w);
  const oneOf = (id: string): string | null => (isMob(id, rec) ? null : teamOf(id, rec)?.[0] ?? (rec.cast.some((c) => c.id === id) ? id : null)), drawn = new Set((t.things ?? []).map((x) => pieceId(x.id))), has = (text: string, id: string) => ` ${text.toLowerCase()} `.includes(` ${id.toLowerCase()} `) || text.toLowerCase().startsWith(id.toLowerCase()) || /* ("fishing net" is the fishing-net) */ pieceId(text) === id;

  // ── C2, C3, C5, C12: how and where everybody is
  for (const c of rec.cast) {
    if (isMob(c.id, rec)) continue;
    // (whoever leaves has a while to get out; after that they are in no picture of the place, scene by scene)
    for (const who of teamOf(c.id, rec) ?? [c.id]) for (const { a, b, v } of told.is[c.id] ?? []) { if (v.pose !== "gone") continue; const s0 = when(a), s1 = when(b); for (const [scene, all] of inScene) { /* (who does something is there while doing it, whatever they are before and after) */ const acts = told.deeds.filter((d) => d.who === c.id || d.to === c.id).map((d) => when(d.at)), l = all.filter((x) => x.t > s0 + (s0 > 0.1 ? 1.6 : 0) && x.t < s1 - 0.4 && !acts.some((q) => x.t > q - 2.2 && x.t < q + 3)), there = l.filter((x) => { const q = find(x, who); return !!q && q.inside > 0.3 && !q.moving; }); if (there.length > 1 && there.length > l.length * 0.6) out.push({ code: "C12", t: there[0].t, who: [who], why: `${who} is gone and still in the picture`, scene, s: C.from(scene).s }); } }
    for (const who of teamOf(c.id, rec) ?? [c.id]) for (const { a, b, v } of told.is[c.id] ?? []) {
      const s0 = when(a), s1 = when(b); if (s1 - s0 < 0.9 || v.pose === "fly") continue; const scene = C.at(a).scene, from = nowOf(told.is[c.id], { ...a, k: a.k - 0.01 }), l = lookAt(Math.min(s0 + /* (out from under something first, then up) */ (from?.rel === "under" ? 2.2 : 0.8), s1 - 0.1), scene), body = find(l, who); if (!l || l.t > s1) continue;
      if (v.pose === "gone" || /* (whoever drives up here sits on it from the first) */ v.pose === "stand" && !v.of && told.is[c.id].some((x) => x.a.s === a.s && x.a.k > a.k && /^(?:ride|sit)$/.test(x.v.pose) && told.deeds.some((d) => d.at.s === a.s && HALTS.test(d.how ?? "")))) continue;
      const settled = (inScene.get(scene) ?? []).filter((x) => x.t >= l.t && x.t <= Math.min(Math.max(l.t + 0.01, s0 + (from?.pose === "hang" ? 2.5 : /* (up on something takes a walk and a climb) */ v.of && /^(?:on|in)$/.test(`${v.rel}`) ? 2.9 : 1.9)), s1 - 0.05)).flatMap((x) => find(x, who) ?? []); if (body && ![body, ...settled].some((x) => LIKE[v.pose]?.test(x.pose) || /* (who stands on a ladder holds on to it) */ v.pose === "stand" && v.rel === "on" && x.pose === "climb" || /* (the driver of a tram stands at the wheel: in their place in it is what was told) */ v.pose === "sit" && !!v.of && /^(?:stand|float)$/.test(x.pose) && !!x.on?.startsWith(`${v.of}.`))) out.push({ code: s0 > 0.1 && /hang|crawl|lie|ride/.test(body.pose) ? "C5" : "C2", t: l.t, who: [who], why: `${who} should ${v.pose}, the picture has ${body.pose}`, scene, s: a.s });
      if (!body && !seen.looks.some((x) => x.t >= s0 && x.t <= s1 && find(x, who))) out.push({ code: "C3", t: l.t, who: [who], why: `${who} should ${v.pose} here and is never seen`, scene, s: a.s });
    }
  }
  // ── C1, C4, C13: the deeds
  const counted = new Map<string, number>();
  for (const d of told.deeds) {
    const who = oneOf(d.who); if (!who) continue; const s = when(d.at), scene = C.at(d.at).scene, near = (inScene.get(scene) ?? []).filter((x) => Math.abs(x.t - s) < 0.7), base = { who: [who], scene, s: d.at.s, deed: d.n };
    if (d.key && filmed && near.length && !near.some((x) => { const b = find(x, who); return (b?.inside ?? 0) >= BODY && (b ? freeOfAll(b) : 1) >= 0.45; })) { const b = near.map((x) => find(x, who)).find(Boolean); out.push({ code: "C1", t: s, ...base, why: `${who} ${d.do}: ${b && b.inside >= BODY ? `behind ${b.behind} when it happens` : "not in the picture when it happens"}` }); }
    if (HANDS.has(d.do) && d.to && oneOf(d.to) !== who) {
      const to = pieceId(oneOf(d.to) ?? d.to), touch = (inScene.get(scene) ?? []).filter((x) => x.t > s - 0.6 && x.t < s + 1.6).flatMap((x) => { const b = find(x, who); return b?.touches && pieceId(b.touches) === to && b.gap !== undefined ? [b.gap] : []; });
      if (touch.length && Math.min(...touch) > NEAR) out.push({ code: "C4", t: s, ...base, who: [who, ...(oneOf(d.to) ? [oneOf(d.to)!] : [])], why: `${who} ${d.do} ${d.to}: the hand stays ${Math.round(Math.min(...touch) * 100)} cm away` });
    }
    const kind = ONCE[d.do]; if (kind) counted.set(`${scene}|${who}|${kind}`, (counted.get(`${scene}|${who}|${kind}`) ?? 0) + 1);
  }
  shots.forEach((sh, scene) => {
    const by = new Map<string, number[]>(); for (const a of sh.actions ?? []) if (a.who) by.set(`${scene}|${a.who}|${a.kind}`, [...(by.get(`${scene}|${a.who}|${a.kind}`) ?? []), a.t]);
    for (const [k, l] of by) { const [, who, kind] = k.split("|"), n = counted.get(k) ?? 0, mine = told.deeds.filter((d) => ONCE[d.do] === kind && oneOf(d.who) === who && C.at(d.at).scene === scene); if (n && l.length > n) out.push({ code: "C13", t: start[scene] + l[l.length - 1] * C.sec(scene), who: [who], why: `${who} does the ${kind} ${l.length} times, the story has it ${n === 1 ? "once" : `${n} times`}`, scene, ...(mine[0] ? { s: mine[0].at.s, deed: mine[0].n } : {}) });
      else l.sort((p, q) => p - q).forEach((u, i) => { const d = mine[i]; if (d && Math.abs(u * C.sec(scene) - (when(d.at) - start[scene])) > 1.2) out.push({ code: "C13", t: start[scene] + u * C.sec(scene), who: [who], why: `the ${kind} of ${who} comes ${Math.abs(u * C.sec(scene) - (when(d.at) - start[scene])).toFixed(1)} s off its word`, scene, s: d.at.s, deed: d.n }); }); }
  });
  // ── C6: what is held is in that hand, what lies there lies there
  for (const { a, b, v } of told.holds) {
    const who = oneOf(v.who), id = pieceId(v.thing), s0 = when(a), s1 = when(b); if (!who || !/^hands?$/.test(v.at) || !drawn.has(id) || s1 - s0 < 1.2) continue;
    for (let i = sceneOf(s0); i <= sceneOf(s1 - 0.05); i++) { if (shots[i] && gameDraws(shots[i], v.thing)) continue; const l0 = Math.max(s0, start[i]) + 0.9, l1 = Math.min(s1, start[i] + C.sec(i)) - 0.3, l = (inScene.get(i) ?? []).filter((x) => x.t >= l0 && x.t <= l1), mine = l.flatMap((x) => find(x, who) ?? []); if (mine.length < 2) continue; if (!mine.some((x) => x.holds.some((h) => has(h, id)) || pieceId(x.touches ?? "") === id) && !l.some((x) => x.bodies.some((q) => pieceId(q.who) === id))) out.push({ code: "C6", t: l[0].t, who: [who], why: `${v.thing} should be in the hand of ${who} and is not`, scene: i, s: a.s, thing: v.thing }); }
  }
  for (const [thing, l] of Object.entries(told.lies)) if (drawn.has(pieceId(thing))) for (const { a, b, v } of l) {
    const s0 = when(a), s1 = when(b), i = sceneOf(s1 - 0.05), look = (inScene.get(i) ?? []).filter((x) => x.t >= Math.max(s0 + 1.2, start[i]) && x.t < s1); if (s1 - s0 < 1.6 || !look.length || shots[i]?.world?.arena /* (the ball of a game is where the game has it) */) continue;
    const holder = look.flatMap((x) => x.bodies.filter((q) => q.holds.some((h) => has(h, pieceId(thing))))); if (holder.length === look.length && /* (a pancake in the pan somebody holds is where it should be) */ !holder.every((q) => q.holds.some((h) => has(h, pieceId(v.of ?? ""))))) out.push({ code: "C6", t: look[0].t, who: [holder[0].who], why: `${thing} should lie ${v.rel} ${v.of} and is still in the hand of ${holder[0].who}`, scene: i, s: a.s, thing });
  }
  // ── C7: water, fire, dark and weather where they are told, and nowhere else
  const places = (i: number) => rec.beats.filter((x) => x.s <= C.from(i).s).pop()?.place;
  for (const { a, b, v } of told.world) {
    if (!/^(?:rain|storm|fog|snow|flood|fire|smoke|dark)$/.test(v.what)) continue; const s0 = when(a), s1 = when(b); if (s1 - s0 < 1.2) continue;
    for (let i = sceneOf(s0); i <= sceneOf(s1 - 0.05); i++) { if (v.place && places(i) !== v.place) continue; const l = (inScene.get(i) ?? []).filter((x) => x.t >= s0 + 0.8 && x.t <= s1 - 0.1); if (l.length > 1 && !l.some((x) => x.world.includes(v.what))) out.push({ code: "C7", t: l[0].t, who: [], why: `${v.what} is told and is not there`, scene: i, s: a.s, what: v.what }); }
  }
  for (const [i, l] of inScene) for (const what of ["flood", "fire", "rain", "snow"] as const) { const n = l.filter((x) => x.world.includes(what)); if (n.length < l.length * 0.6 || !n.length) continue; if (!told.world.some((w) => (w.v.what === what || what === "rain" && w.v.what === "storm") && when(w.a) < n.at(-1)!.t && when(w.b) > n[0].t) && !OF_PLACE[what].test(JSON.stringify(rec.places.find((p) => p.id === places(i)) ?? "")) && !(what === "flood" && told.deeds.some((d) => /^(?:swim|row)$/.test(d.do)))) out.push({ code: "C7", t: n[0].t, who: [], why: `${what} is there and nobody told of it`, scene: i, what }); }
  if (!filmed) return out;
  // ── C10: whoever says a line is seen saying it
  for (const l of seen.lines) { const who = oneOf(l.who); if (!who || l.share >= LINE || nowOf(told.is[l.who], C.from(sceneOf(l.a)))?.pose === "gone" && !(told.is[l.who] ?? []).some((x) => x.v.pose !== "gone" && when(x.a) < l.b && when(x.b) > l.a)) continue; const scene = sceneOf(l.a + 0.01), b = (inScene.get(scene) ?? []).flatMap((x) => find(x, who) ?? []).find((x) => !x.face); out.push({ code: "C10", t: l.a, who: [who], why: `${who} speaks and is seen for ${Math.round(l.share * 100)} % of it${b?.behind ? ` (${b.behind} is before them)` : ""}`, scene, s: C.from(scene).s, d: l.b - l.a }); }
  // ── C14: a voice over a picture in which nothing happens
  t.scenes.forEach((sc, i) => { if (!sc.voiceover?.trim()) return; const sec = Math.min(C.sec(i), (sc.words?.at(-1)?.end ?? C.sec(i)) + 0.3) /* (while the voice is there) */, st = [...stirs(shots[i], sec, (inScene.get(i) ?? []).map((l) => ({ ...l, t: l.t - start[i] }))).filter((x) => x < sec), sec]; for (let k = 1; k < st.length; k++) if (st[k] - st[k - 1] > DEAD) { out.push({ code: "C14", t: start[i] + st[k - 1], who: [], why: `nothing changes for ${(st[k] - st[k - 1]).toFixed(1)} s`, scene: i, s: C.from(i).s, d: st[k] - st[k - 1] }); } });
  return out;
}
