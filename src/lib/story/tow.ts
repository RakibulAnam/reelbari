import type { Scene } from "./stage/scene"; import { r4 } from "./stage/scene"; import { carLong } from "./stage/vehicles";
import type { Mark, Rec, Told } from "./types";
/** TWO MACHINES ON ONE ROPE: a chain that somebody ties to the bus and then drives off with goes tight, and the bus rolls after the truck, as far and as fast. */
const LINE = /(?:^|-)(?:chain|rope|cable|tow-?(?:rope|bar|line)|strap|hook)$/;
export type Tow = { pulls: string; after: string; line: string; at: Mark };
export function towOf(told: Told, rec: Rec, cars: readonly string[]): Tow | undefined {
  const cast = new Set(rec.cast.map((c) => c.id)), tie = told.deeds.find((d) => d.with && LINE.test(d.with) && d.to && cars.includes(d.to) && /^(?:throw|put|tie|hang|other|wear|work|pull|take|hold)$/.test(d.do)); if (!tie) return undefined;
  const go = told.deeds.find((d) => cast.has(d.who) && /^(?:drive|ride|go|pull|run)$/.test(d.do) && (d.at.s > tie.at.s || d.at.s === tie.at.s && d.at.k > tie.at.k) && [d.with, d.to, d.end?.of].some((x) => x && x !== tie.to && cars.includes(x))); if (!go) return undefined;
  return { pulls: [go.with, go.to, go.end?.of].find((x) => x && x !== tie.to && cars.includes(x))!, after: tie.to!, line: tie.with!, at: go.at };
}
/** both roll on from the word on, the first a little sooner than the second; true: this one is taken care of */
export function towed(S: Scene, id: string, x: number, z: number): boolean {
  const t = towOf(S.told, S.o.rec, [...S.mem.cars.keys()]); if (!t || id !== t.pulls && id !== t.after) return false; /* (one before the other in one lane, the gap between them in the middle) */ if (!S.mem.tr.mount) { z = -3.4; x = 1.2 + carLong(t.pulls) / 2 - (id === t.after ? (carLong(t.pulls) + carLong(id)) / 2 + 1.4 : 0); } const s0 = S.at(t.at); if (s0 > S.sec - 0.4) return false;
  const again = S.told.deeds.find((d) => d.who === t.after && /^(?:go|run|come|drive)$/.test(d.do) && S.at(d.at) > 0 && S.at(d.at) < S.sec), s = Math.max(0.1, s0 > 0 ? s0 : again ? S.at(again.at) - 0.3 : 0.1) + (id === t.after ? 0.25 : 0), far = Math.min(2.4, Math.max(0.8, (S.sec - s) * 0.55)), back = s0 > 0 ? 0 : far * 0.7, e = Math.min(S.sec, s + 3.6), P = (q: number, m: number) => ({ t: S.T(q), at: [r4(m), 0, z] as [number, number, number] });
  S.cars.push({ who: id, t: 0, by: "none", effort: 1, move: "glide", turn: { pitch: 0, yaw: 90 }, path: [P(0, x - back), P(s, x - back), P(Math.min(S.sec, s + 0.5), x - back + 0.12), P(e, x - back + far), ...(e < S.sec - 0.1 ? [P(S.sec, x - back + far)] : [])] }); S.mem.cars.set(id, r4(x - back + far));
  return true;
}
/** the line itself, tight between the two from the word on that ties it: it goes where the first one goes */
export function lineOf(S: Scene): void {
  const t = towOf(S.told, S.o.rec, [...S.mem.cars.keys()]); if (!t) return; const tie = S.told.deeds.find((d) => d.with === t.line && d.to === t.after), a = tie ? S.at(tie.at) + 0.5 : 0, p = S.cars.find((c) => c.who === t.pulls)?.path, q = S.cars.find((c) => c.who === t.after)?.path; if (a > S.sec - 0.3 || !p?.length || !q?.length || Math.abs(p[0].at[2] - q[0].at[2]) > 0.5) return;
  const mid = (l: typeof p, s: number) => { const k = l.findIndex((z) => z.t >= s); return k <= 0 ? l[k < 0 ? l.length - 1 : 0].at : (() => { const A = l[k - 1], B = l[k], u = (s - A.t) / Math.max(1e-6, B.t - A.t); return [A.at[0] + (B.at[0] - A.at[0]) * u, 0, A.at[2]] as [number, number, number]; })(); };
  const at = (s: number): [number, number, number] => { const [f, b] = [mid(p, s), mid(q, s)]; return [r4((f[0] - carLong(t.pulls) / 2 + b[0] + carLong(t.after) / 2) / 2), 0, f[2] + 0.2]; }, ts = [...new Set([0, ...p.map((k) => k.t), ...q.map((k) => k.t)])].sort((x, y) => x - y).slice(0, 10), under = (v: [number, number, number]): [number, number, number] => [v[0], -30, v[2]];
  S.cars.push({ who: "tow-line", t: 0, by: "none", move: "glide", turn: { pitch: 0, yaw: 90 }, path: a > 0.05 ? [{ t: 0, at: under(at(0)) }, { t: S.T(a), at: under(at(S.T(a))) }, { t: S.T(a + 0.04), at: at(S.T(a + 0.04)) }, ...ts.filter((k) => k > S.T(a + 0.1)).map((k) => ({ t: k, at: at(k) }))] : ts.map((k) => ({ t: k, at: at(k) })) });
}
