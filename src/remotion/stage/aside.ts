import type { ActorNow } from "./play";

/**
 * Making room as a person does it. figure/where.ts decides frame by frame how far aside somebody is drawn so nobody stands
 * inside anybody; when somebody falls, lifts an arm or comes past, that answer changes from one frame to the next and
 * people would jump across the floor. Here the whole scene's answers are read once and told again as somebody would act
 * them: whoever stands keeps their place, moves only when it matters, and then with their feet, a step to the side; whoever
 * walks bends their way gently. Nobody shuffles about because another one has fallen down.
 */
/** one frame of one person: where the stage has them, where the row has them */
type Row = { raw: readonly ActorNow[]; put: readonly ActorNow[] };
export type Aside = { dx: number; dy: number; /** a step to the side: the whole way (px, to the right) and how much of it is done */ step?: { d: number; u: number } };
type At = { x: number; y: number; walk: boolean; lies: boolean; free: boolean; tol: number; spot: string; /** on the floor: how far they have to come in to be in the picture whole */ over: (x: number) => number };
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (t: number) => { const u = clamp(t); return u * u * (3 - 2 * u); };
/** how far off their own feet somebody may stand before they take a step (of their height), and how many frames of a walk are looked at together */
const TOL = 0.05, SPAN = 8;

export function asides(rows: readonly Row[]): Map<string, (Aside | undefined)[]> {
  const n = rows.length, out = new Map<string, (Aside | undefined)[]>(), all = new Map<string, (At | undefined)[]>();
  rows.forEach(({ raw, put }, f) => { const by = new Map(raw.map((a) => [a.who, a])); for (const a of put) { const r = by.get(a.who); if (!r) continue; let l = all.get(a.who); if (!l) all.set(a.who, (l = new Array(n).fill(undefined))); l[f] = { x: a.x - r.x, y: a.y - r.y, walk: a.walking, lies: Math.abs(a.pose.lean) > 40, free: a.layer === "floor" && !a.lift && !a.ride && !a.spot.startsWith("off"), tol: TOL * (a.at ? Math.max(160, -a.at.top.y) : 430 * a.scale), spot: a.spot, over: (dx) => { const b = a.at?.box, k = smooth((Math.abs(a.pose.lean) - 30) / 35); return b && k ? -k * clamp(Math.max(0, r.x + dx + b.r - 1050) - Math.max(0, 30 - r.x - dx - b.l), -110, 110) : 0; } }; } });
  // while somebody who stood lies on the floor the others stay where they are: the room they made is still wanted
  const fell = rows.map((_, f) => [...all.values()].some((l) => l[f]?.lies && l.some((q, g) => g < f && q && !q.lies)));
  for (const [who, l] of all) {
    // nothing jumps: as it is
    if (!l.some((q, f) => f > 0 && q && l[f - 1] && Math.max(Math.abs(q.x - l[f - 1]!.x), Math.abs(q.y - l[f - 1]!.y)) > q.tol * 0.18)) continue;
    const o: (Aside | undefined)[] = new Array(n).fill(undefined); out.set(who, o);
    const runs: { a: number; b: number; walk: boolean }[] = []; for (let f = 0; f < n; f++) { const q = l[f]; if (!q?.free) continue; const r = runs[runs.length - 1]; if (r && r.b === f && r.walk === q.walk && (q.walk || l[f - 1]!.spot === q.spot)) r.b = f + 1; else runs.push({ a: f, b: f + 1, walk: q.walk }); }
    // what it comes to in the next half second, not what it is on the way there
    const soon = (f: number, b: number, k: "x" | "y") => { const v = l.slice(f, Math.min(b, f + 16)).map((q) => q![k]).sort((p, q) => p - q); return v[v.length >> 1]; };
    for (const r of runs) if (!r.walk) {
      let hx = soon(r.a, r.b, "x"), hy = soon(r.a, r.b, "y");
      for (let f = r.a; f < r.b; f++) {
        const q = l[f]!, /* (but whoever would now stand over the one on the floor goes round behind them) */ off = !!fell[f] && !q.lies && Math.min(Math.abs(soon(f, r.b, "y") - hy), Math.abs(q.y - hy)) > q.tol * 2, to = q.lies || (fell[f] && !off) ? hx : soon(f, r.b, "x"), d = to - hx;
        if (!off && (q.lies || Math.abs(d) <= q.tol || Math.abs(q.x - hx) <= q.tol)) { o[f] = { dx: hx + q.over(hx), dy: hy }; continue; }
        // a step to the side: it takes as long as it is far
        const long = Math.round(Math.min(r.b - f, 11 + ((off ? Math.hypot(d, soon(f, r.b, "y") - hy) : Math.abs(d)) / (q.tol / TOL)) * 26)), y1 = soon(f, r.b, "y"); if (long < 8) { o[f] = { dx: hx, dy: hy }; continue; }
        for (let j = 0; j < long; j++) { const u = (j + 1) / long, e = smooth(u); o[f + j] = { dx: hx + d * e, dy: hy + (y1 - hy) * e, step: { d, u: e } }; }
        hx = to; hy = y1; f += long - 1;
      }
    }
    for (const r of runs) if (r.walk) {
      const w = (f: number, k: "x" | "y") => { let s = 0, m = 0; for (let j = -SPAN; j <= SPAN; j++) { const q = l[Math.max(r.a, Math.min(r.b - 1, f + j))]!, c = SPAN + 1 - Math.abs(j); s += q[k] * c; m += c; } return s / m; };
      const near = (g: number) => (g >= 0 && g < n ? o[g] : undefined), p = near(r.a - 1), q = near(r.b), long = Math.min(18, Math.max(1, (r.b - r.a) * 0.45)), first = r.a === 0 ? { dx: l[0]!.x, dy: l[0]!.y } : p, e0 = first ? [first.dx - w(r.a, "x"), first.dy - w(r.a, "y")] : [0, 0], e1 = q ? [q.dx - w(r.b - 1, "x"), q.dy - w(r.b - 1, "y")] : [0, 0];
      for (let f = r.a; f < r.b; f++) { const a = 1 - smooth((f - r.a) / long), b = smooth((f - (r.b - 1 - long)) / long); o[f] = { dx: w(f, "x") + e0[0] * a + e1[0] * b, dy: w(f, "y") + e0[1] * a + e1[1] * b }; }
    }
  }
  return out;
}
/** an arm that lets go of something sinks, and one that takes something comes up: neither is there from one frame to the next */
const GRIP = 9;
function gripOf(rows: (f: number) => Row, who: string, f: number): ActorNow["grip"] {
  const held = (g: number) => { const a = g < 0 ? undefined : rows(g).put.find((q) => q.who === who); return a ? (typeof a.held === "string" ? a.held : a.held ? "thing" : "") : undefined; }, now = held(f); if (now === undefined) return undefined;
  for (let j = 1; j <= GRIP; j++) { const was = held(f - j); if (was === undefined) return undefined; if (!!was !== !!now) return now ? { what: now, k: smooth(j / (GRIP + 1)) } : { what: was, k: 1 - smooth(j / (GRIP + 1)) }; }
  return undefined;
}
export const gripped = (rows: (f: number) => Row, l: ActorNow[], f: number): ActorNow[] => { let any = false; const out = l.map((a) => { const g = gripOf(rows, a.who, f); if (!g) return a; any = true; return { ...a, grip: g }; }); return any ? out : l; };
/** the row of this frame, with everybody where they have come to on their own feet */
export function stepped(row: Row, m: Map<string, (Aside | undefined)[]>, f: number): ActorNow[] {
  if (!m.size) return row.put as ActorNow[]; const by = new Map(row.raw.map((a) => [a.who, a]));
  return row.put.map((a) => { const s = m.get(a.who)?.[f], r = by.get(a.who); if (!s || !r) return a; return { ...a, x: r.x + s.dx, y: r.y + s.dy, ...(s.step ? { aside: { d: s.step.d * a.face, u: s.step.u } } : {}) }; });
}
