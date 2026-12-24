import { bodiesIn, bytesOf, clamp, isStrict, ROOM, type Pic, type Sc } from "./kit";

/**
 * The three styles without a lens (cloth, drum, ruled page) say here where everybody is ON THE PICTURE, in px of 1080 x 1920:
 * feet at (x, y), h px high. So "low", "high", "top", "near" and "far" are made by place and size, each style in its own way,
 * and nobody has to turn a flat drawing. A vehicle is one body with its riders on it (`on`), so nobody is torn from a seat.
 */
/** from where it is told: low = it towers over us, high = it is made small, top = a map, near = a thing or a face alone, far = small in a great empty place */
export type Eye = "level" | "low" | "high" | "top" | "near" | "far";
/** as: how it is drawn. ghost = outline only (gone, remembered, wished), past = where they were a moment ago, hat = seen from straight above */
export type Put = { who: string; x: number; y: number; h: number; on?: string[]; as?: "ghost" | "past" | "hat"; face?: 1 | -1 };
export type Unit = { who: string; on: string[]; /** room units */ x: number; w: number; h: number; face: 1 | -1 };

/** what a picture shows, as bodies that are placed as a whole. everybody: also those the picture is not about */
export function unitsOf(s: Sc, p: Pic, everybody = false): Unit[] {
  const { bodies, vehicles } = bodiesIn(s, p.t * s.sec, (p.t + p.d) * s.sec), want = new Set(everybody || !p.v.frame.length ? bodies.map((b) => b.who) : p.v.frame), gone = new Set(everybody ? [] : p.v.stage?.drop ?? []), used = new Set<string>(), out: Unit[] = [];
  for (const v of vehicles) { const on = bodies.filter((b) => s.f.aboard[b.who] === v.who && !gone.has(b.who)); if (!want.has(v.who) && !on.some((b) => want.has(b.who))) continue; on.forEach((b) => used.add(b.who)); const l = Math.min(v.at[0] - v.half, ...on.map((b) => b.at[0] - b.half)), r = Math.max(v.at[0] + v.half, ...on.map((b) => b.at[0] + b.half)); out.push({ who: v.who, on: on.map((b) => b.who), x: (l + r) / 2, w: r - l, h: Math.max(v.h, ...on.map((b) => b.at[1] + b.h)), face: (s.f.shot.travel?.dir ?? 1) < 0 ? -1 : 1 }); }
  const folk = new Set((s.c.t.characters ?? []).map((c) => c.id));
  for (const b of bodies) if (!used.has(b.who) && want.has(b.who) && !gone.has(b.who)) out.push({ who: b.who, on: [], x: b.at[0], w: Math.min(b.half * 2, folk.has(b.who) ? b.h * 0.46 : b.half * 2), h: b.h, face: b.heading < 0 ? -1 : 1 });
  return out.sort((a, b) => a.x - b.x);
}
const int = Math.round;
/** Everybody on one line, left stays left. man: px of a grown man; touch: what they do to each other needs the distance they really have */
export function row(units: readonly Unit[], o: { l: number; r: number; y: number; man: number; gap?: number; touch?: boolean; most?: number; as?: Put["as"]; align?: "l" | "m" | "r" }): Put[] {
  if (!units.length) return []; const gap = o.gap ?? 70, wide = o.r - o.l, most = o.most ?? 2000; let k = o.man / 5.4;
  for (const u of units) k = Math.min(k, most / u.h); if (!o.touch) k = Math.min(k, (wide - gap * (units.length - 1)) / units.reduce((a, u) => a + u.w, 0)); k = Math.max(k, 8);
  const put = (u: Unit, x: number): Put => ({ who: u.who, x: int(x), y: int(o.y), h: int(u.h * k), face: u.face, ...(u.on.length ? { on: u.on } : {}), ...(o.as ? { as: o.as } : {}) });
  if (o.touch) { const lo = Math.min(...units.map((u) => u.x - u.w / 2)), hi = Math.max(...units.map((u) => u.x + u.w / 2)); k = Math.min(k, wide / (hi - lo)); const m = (o.l + o.r) / 2 - ((lo + hi) / 2) * k; return units.map((u) => put(u, m + u.x * k)); }
  const sum = units.reduce((a, u) => a + u.w * k, 0), free = wide - sum, g = units.length > 1 ? Math.min(free / (units.length - 1), Math.max(gap, free * 0.42)) : 0, all = sum + g * (units.length - 1); let x = o.align === "l" ? o.l : o.align === "r" ? o.r - all : o.l + (wide - all) / 2;
  return units.map((u) => { const q = put(u, x + (u.w * k) / 2); x += u.w * k + g; return q; });
}
/**
 * The ordinary pictures of a ride, so that no two of them are the same drawing: beside each other and small with road ahead;
 * the leader big at our feet and the others small behind; or one behind the other up the page, as if they came at us.
 */
export function rideRow(units: readonly Unit[], p: Pic, o: { l: number; r: number; y: number; man: number; line?: (y: number) => number }): Put[] | null {
  if (units.length < 2 || !units.some((u) => u.on.length)) return null; const y = o.line ?? ((v: number) => v), i = Math.max(0, units.findIndex((u) => u.who === p.v.frame[0] || u.on.includes(p.v.frame[0]))), lead = units[i], rest = units.filter((u) => u !== lead), left = i < units.length / 2, wide = o.r - o.l;
  if (/low/.test(p.id) || p.v.pitch <= -8) return [...row(rest, { l: left ? o.l + wide * 0.5 : o.l, r: left ? o.r : o.r - wide * 0.5, y: y(o.y - 640), man: o.man * 0.38 }), ...row([lead], { l: o.l, r: o.r, y: y(o.y + 60), man: o.man * 1.25, align: left ? "l" : "r" })];
  if (/front|lead|behind|turn/.test(p.id)) return [...row(rest, { l: o.l + wide * 0.2, r: o.r - wide * 0.2, y: y(o.y - 620), man: o.man * 0.42 }), ...row([lead], { l: o.l + wide * 0.1, r: o.r - wide * 0.1, y: y(o.y), man: o.man })];
  return row(units, { l: o.l, r: o.r, y: y(o.y - 60), man: o.man * 0.55, gap: 170 });
}
/** what they do to each other in this picture needs their true distance */
export const touching = (p: Pic): boolean => !!p.m && isStrict(p.m) && (p.m.purpose === "contact" || p.m.purpose === "thing") && (p.m.frame?.length ?? 0) > 1;
export function eyeOf(p: Pic): Eye { const v = p.v; return v.pitch >= 55 ? "top" : v.pitch <= -8 ? "low" : v.pitch >= 18 ? "high" : v.by === "thing" || v.by === "hands" || v.share >= 1 ? "near" : v.share <= 0.16 ? "far" : "level"; }

/** a picture as the flat styles keep it; the rest of it belongs to the style */
export type FlatPic = { t: number; d: number; id: string; n?: number; eye: Eye; put: Put[]; /** left out after the voices were recorded; it comes back when there is room */ off?: 1 };
/** Places stay as they were planned; after the voices only the times move. Never more than a saved shot may hold: passers-by go first, then the fine print */
export function sheet<P extends FlatPic, O extends { pics: P[] }>(s: Sc, pics: readonly Pic[], had: unknown, keys: number[] | null, make: (p: Pic, i: number) => P, rest: (l: P[]) => Omit<O, "pics">): O {
  const old = keys && had && typeof had === "object" && Array.isArray((had as O).pics) ? (had as O).pics : null; let l: P[];
  if (old) { l = old.map((q) => { const { off: _o, ...x } = q; void _o; return { ...x, off: 1 } as P; }); pics.forEach((p, i) => { const k = keys![i], q = l[k]; if (!q) return; const { off: _o, ...x } = q; void _o; l[k] = { ...x, t: p.t, d: p.d } as P; }); }
  else l = pics.map(make);
  const whole = (): O => ({ ...rest(l.filter((q) => !q.off)), pics: l }) as O; let out = whole(); const first = new Set([s.f.say, ...pics.flatMap((p) => [p.m?.who, p.m?.to, ...(p.m?.frame ?? [])])]);
  for (let n = 0; bytesOf(out) > ROOM && n < 8; n++) { const cut = Math.max(2, 7 - n); l = l.map((q) => ({ ...q, put: q.put.length > cut ? [...q.put].sort((a, b) => +first.has(b.who) - +first.has(a.who)).slice(0, cut) : q.put })); out = whole(); }
  return out;
}
/** the space a body takes, px; for the checks and for whoever writes beside it */
export const widthOf = (u: Unit, q: Put): number => (u.w / u.h) * q.h;
export { clamp };
