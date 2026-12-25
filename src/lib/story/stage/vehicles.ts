import { UPWARD } from "../rules";
import type { WorldSupport } from "../../../remotion/world/types";
import type { Told } from "../types";
import { ground, walkTo } from "./moves";
import { r4, type Loc, type Scene } from "./scene";
import { words } from "./spots";
import { isBoat } from "./world";

/** a boat lies on the water behind the bank that people stand on */
const BANK_Z = -3.1;
/** as long as a house: it stands behind the people, and whoever gets off steps out of it towards us */
const BIG = /\b(?:train|tram|metro|bus|truck|lorry|van|plane|helicopter)\b/;
/** what goes up; a rocket goes straight up, and is as high as a house: far behind the people */
const AIRY = /\b(?:rocket|space ?(?:ship|craft)|helicopter|plane|hot air balloon)\b/, STRAIGHT = /\b(?:rocket|space ?(?:ship|craft)|hot air balloon)\b/;
/** when it comes and when it goes by the record: its own deeds and states, or those of whoever came with it. Seconds of this scene */
function hours(S: Scene, id: string): { comes?: number; goes?: number; away: boolean } {
  const own = S.told.is[id] ?? [], come = S.told.deeds.filter((d) => (d.do === "come" || /* (what stands somewhere from the start, and what goes up, sets out from here) */ !(id in S.o.rec.things) && !AIRY.test(words(id)) && /^(?:run|go|ride|drive)$/.test(d.do)) && d.who === id || d.do === "come" && d.with === id).map((d) => S.at(d.at)), was = own.filter((s) => S.at(s.a) <= 0.02 && S.at(s.b) > 0).pop(), here = (s: (typeof own)[number]) => s.v.pose !== "gone" && s.v.place === S.place;
  const first = own.length ? own.find((s) => here(s) && S.at(s.a) > 0.02) : undefined, startsGone = own.length ? !here(own[0]) : false, comes = first && (!was || !here(was)) ? S.at(first.a) : !own.length && come.length ? come[0] : undefined, left = own.find((s) => !here(s) && own.some((q) => here(q) && S.at(q.a) < S.at(s.a)));
  return { ...(comes !== undefined && comes > 0.02 && comes <= S.sec ? { comes } : {}), ...(left && S.at(left.a) > 0 && S.at(left.a) <= S.sec ? { goes: S.at(left.a) } : {}), away: own.length ? !!(was ? !here(was) : startsGone) && !(comes !== undefined && comes <= S.sec) : comes !== undefined && comes > S.sec };
}
/** Boats, bicycles, scooters: who sits where, from where to where. */
export function vehicles(S: Scene, deeds: Told["deeds"]) {
  ground(S);
  for (const [id, x] of S.mem.cars) {
    const name = id.replace(/-/g, " ");
    const ridden = Object.entries(S.told.is).flatMap(([who, l]) => l.filter((s) => s.v.of === id && s.v.place === S.place && /^(?:in|on)$/.test(s.v.rel ?? "on")).map((s) => ({ who, /* (from the start: also in a picture before the first word) */ a: s.a.s === 1 && !s.a.k ? -1e6 : S.at(s.a), b: S.at(s.b), last: s.b.s === S.o.rec.sentences.length && s.b.k >= 1 }))), any = ridden.filter((r) => r.b > 0 && r.a <= S.sec), first = Math.min(...ridden.map((r) => r.a)), boat = isBoat(id);
    const drives = deeds.filter((d) => /^(?:ride|row|drive|go|leave|come|follow|run|fly)$/.test(d.do) && any.some((r) => r.who === d.who)), bank = !!(S.mem.tr as { bank?: boolean }).bank, /* (to a bank it is not sent for: it lies there) */ arrive = boat && !bank && Number.isFinite(first) && first > 0 && first <= S.sec, unseen = boat && !bank && first > S.sec, over = !any.length && ridden.some((r) => r.b <= 0) && !boat && !S.lying(id); if (unseen || over) continue; const h = boat ? { away: false } as ReturnType<typeof hours> : hours(S, id); if (h.away) continue;
    const path: NonNullable<WorldSupport["path"]> = [], P = (s: number, m: number) => path.push({ t: S.T(s), at: [r4(m), 0, boat ? (bank ? BANK_Z : 0.2) : STRAIGHT.test(name) ? -9 : BIG.test(name) ? -3.4 : 0.4] }), out = drives.filter((d) => d.do !== "come").pop(), leaves = !!out && any.some((r) => { const next = r.who === out.who ? S.told.is[r.who].find((s) => S.at(s.a) > S.at(out.at) + 0.05 && s.v.of !== id) : null; return r.who === out.who && (r.last || !next || (next.v.pose === "gone" || next.v.place !== S.place) && S.at(next.a) <= S.sec + 0.99); });
    const side = boat && S.mem.tr.high ? -1 : 1; if (arrive) { P(0, -3.4); P(first, -3.2); P(Math.min(S.sec - 0.2, first + 2.6), x); } else if (h.comes !== undefined) { P(0, -9); P(Math.max(0.05, h.comes - 0.6), -9); P(Math.min(S.sec - 0.1, h.comes + 1.4), x); } else P(0, x);
    if (h.goes !== undefined) { const s = Math.min(h.goes, S.sec - 1.4); P(s, x); P(S.sec, x + Math.min(12, (S.sec - s) * 4)); }
    /* (they are gone after this: the camera may let them go, shots/plan.ts; whoever only rides stays about the picture) */ const forGood = (h.goes !== undefined || leaves && S.told.is[S.who(out!.who)[0]]?.some((q) => q.v.pose === "gone" && S.at(q.a) > S.at(out!.at) - 0.05 && S.at(q.a) <= S.sec + 0.99));
    let turns: { t: number; v: number }[] | undefined; if (leaves && !arrive && h.goes === undefined) { const aboard = Math.max(0, ...ridden.filter((r) => r.a > 0.05 && r.a < S.sec).map((r) => r.a + 1)), s = Math.min(Math.max(S.at(out!.at) + 0.15, aboard), S.sec - 1.2); /* (a boat that goes back the way it came turns round first: whoever sits in it stays where they sit) */ if (side < 0) turns = [{ t: 0, v: 90 }, { t: S.T(Math.max(0, s - 0.5)), v: 90 }, { t: S.T(s + 0.5), v: -90 }]; P(s, x); P(S.sec, x + side * (BIG.test(id) ? 14 : boat ? 4.2 : forGood ? 9 : 4) * Math.min(1, 0.15 + (S.sec - s) * 0.45)); }
    // who draws a cart walks ahead, and it comes after them at the same pace: from one side of the picture to the other
    const tug = boat || leaves || path.length > 1 || S.isOne(id) ? undefined : deeds.find((d) => d.do === "pull" && d.to === id && S.at(d.at) < S.sec), team = tug ? [...new Set(deeds.filter((d) => d.do === "pull" && d.to === id).flatMap((d) => S.who(d.who)))].filter((w) => S.mem.men.get(w)?.loc.kind === "floor" && S.keys[w]?.some((k) => k.t === 0 && k.at)) : [];
    if (tug && team.length) { const gap = S.alive(team[0]) ? 2.1 : 1.5, s = Math.max(0.05, Math.min(S.at(tug.at) - 0.5, S.sec - 2.6)); let e = s; for (const [n, w] of team.entries()) { const m = S.mem.men.get(w)!, row = n % 2 ? 1462 : 1560, spot = (q: number): Loc => ({ kind: "floor", x: q - n * 0.22, at: S.floor(q - n * 0.22, false, row), row }), k0 = S.keys[w].find((k) => k.t === 0 && k.at)!; k0.at = spot(-0.8).at; k0.face = 1; S.keys[w] = S.keys[w].filter((k) => k === k0 || !k.at); m.face = 1; e = Math.max(e, walkTo(S, w, s, spot(-0.8), spot(1.3), false, [])); m.loc = spot(1.3); } path.length = 0; P(0, -0.8 - gap); P(s, -0.8 - gap); P(e, 1.3 - gap); }
    // up it goes at its word: its own deed, or that of whoever flies it; in the next picture it is on its way
    if (AIRY.test(name)) {
      const own0 = S.told.is[id] ?? [], rises = (d: Told["deeds"][number]) => (/^(?:fly|go|leave|climb|jump|run|ride|drive)$/.test(d.do) || d.who === id && UPWARD.test(`${d.word} ${d.how ?? ""}`)) && (d.who === id || ridden.some((r) => r.who === d.who && r.a <= S.at(d.at) + 0.1 && r.b >= S.at(d.at)) || d.with === id), up = S.told.deeds.find((d) => rises(d) && S.at(d.at) <= S.sec), s = up ? S.at(up.at) : 1e9, down = S.told.deeds.some((d) => (d.who === id || d.with === id) && /^(?:fall|come|stop)$/.test(d.do) && S.at(d.at) > s);
      if (up && !down) { path.length = 0; const z = STRAIGHT.test(name) ? -9 : -3.4, a = Math.max(0.05, Math.min(s, S.sec - 2)); if (s < -0.5) { if (STRAIGHT.test(name)) path.push({ t: -3.4 / S.sec, at: [x, 0, z] }, { t: 1, at: [x, 40, z] }); else path.push({ t: 0, at: [x - 3, 5, z] }, { t: 1, at: [x + 4, 6.5, z] }); } else if (STRAIGHT.test(name)) path.push({ t: S.T(Math.max(0, a - 1.1)), at: [x, 0, z] }, { t: 1, at: [x, 30, z] }); else if (/* (what nobody saw on the ground comes flying) */ own0.length && own0.every((q) => q.v.pose === "gone" || S.at(q.a) > s - 0.1)) path.push({ t: 0, at: [x - 7, 4.2, z] }, { t: S.T(a + 0.6), at: [x - 1.2, 2.9, z] }, { t: S.T(Math.min(S.sec, a + 2.6)), at: [x + 0.6, 2.9, z] }, { t: 1, at: [x + 5, 3.8, z] }); else path.push({ t: 0, at: [x - 1, 0, z] }, { t: S.T(a), at: [x - 1, 0, z] }, { t: S.T(Math.min(S.sec, a + 1.4)), at: [x + (/plane/.test(name) ? 3 : -0.6), 1.6, z] }, { t: 1, at: [x + 6, 6, z] }); S.cars.push({ who: id, t: 0, by: "none", effort: 1, move: "glide", turn: { pitch: 0, yaw: 90 }, path }); continue; }
    }
    const fell = deeds.find((d) => d.who === id && d.do === "fall") ?? (S.told.deeds.some((d) => d.who === id && d.do === "fall" && S.at(d.at) < 0) ? "before" : undefined), roll = fell === "before" ? 78 : fell ? [{ t: 0, v: 0 }, { t: S.T(S.at(fell.at)), v: 0 }, { t: S.T(S.at(fell.at) + 0.6), v: 78 }] : 0;
    S.cars.push({ who: id, t: 0, by: "none", ...(forGood ? { effort: 1 } : {}), move: path.length > 1 ? "glide" : "still", turn: { pitch: 0, yaw: (turns ?? 90) as never, ...(roll ? { roll: roll as never } : {}) }, path });
  }
}
export function lying(S: Scene, id: string) { return (S.told.lies[id] ?? []).some((l) => S.at(l.b) > 0 && S.at(l.a) <= S.sec); }
