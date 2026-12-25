import React from "react";
import type { P2 } from "../../../recipe";
import type { ActorNow } from "../../play";
import type { FaceBox } from "../../screenfit";
import type { ShotFrame } from "../../shotframe";
import type { StylePage } from "../common";
import { FIELD, now, type Own, type Pic } from "./cloth";
import { Cloth, airAt, hour } from "./world";
import { CLOTH, GOLD, GREEN, INDIGO, INK, MAGENTA, RED, along, sew, threadOf } from "./thread";

/**
 * One cloth, and where things lie on it (shot.own.nakshiKantha). There is no lens: what matters is sewn larger, what is over stays
 * upstairs in its own row, a chase runs back and forth down one folded road, people stand round a place that is laid out flat, and at
 * the end the whole quilt is held up. The picture in each part is the stage's own.
 */
const W = 1080, H = 1920, f1 = (v: number) => (Math.round(v * 10) / 10).toString(), clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (u: number) => { const x = clamp(u); return x * x * (3 - 2 * x); }, none = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
type Box = [number, number, number, number]; type At = { s: number; tx: number; ty: number }; type Draw = NonNullable<ReturnType<StylePage["at"]>>["draw"];
const FULL: Box = [34, 132, 1012, 1656], BASE: At = { s: FIELD.w / W, tx: FIELD.x, ty: FIELD.y - 74 };
const put = (f: FaceBox, q: At): FaceBox => ({ ...f, x: f.x * q.s + q.tx, y: f.y * q.s + q.ty, r: f.r * q.s });

/** a picture put into a row of the cloth: everybody in it whole if there is room, else from the knees up, nobody cut at a side */
function into(l: ShotFrame[], [x, y, w, h]: Box, most = 1.15): At {
  const all = l.flatMap((q) => q.faces.filter((f) => f.r > 12 && f.x > -f.r && f.x < W + f.r)), top = Math.max(0, ...all.map((f) => f.r)), seen = all.filter((f) => f.r > top * 0.5); if (!seen.length) { const s = Math.max(w / W, h / H); return { s, tx: x + (w - W * s) / 2, ty: y + h / 2 - H * s * 0.55 }; }
  const R = Math.max(...seen.map((f) => f.r)), x0 = Math.min(...seen.map((f) => f.x - f.r * 2.4)), x1 = Math.max(...seen.map((f) => f.x + f.r * 2.4)), y0 = Math.min(...seen.map((f) => f.y - f.r * 1.9)), y1 = Math.min(H, Math.max(...seen.map((f) => f.y + f.r * 8.2)));
  const s = clamp(Math.min(w / (x1 - x0), h / (y1 - y0)), Math.max(w / (W + 160), h / H, (h * 0.13) / R > most ? most : 0), most), cx = clamp((x0 + x1) / 2, w / 2 / s - 80, W + 80 - w / 2 / s); return { s, tx: x + w / 2 - cx * s, ty: y - (y0 - 6) * s + Math.max(0, (h - (y1 - y0) * s) * 0.5) };
}
const band = (y: number, c: string, h = 22) => { const t = threadOf(c); return <g><rect x={FIELD.x} y={y} width={FIELD.w} height={h} fill={t.base} /><path d={sew([[[34, y], [1046, y], [1046, y + h], [34, y + h]]], { x: 0, y, rot: 0 }, { gap: 7, len: 26, rest: 4 }).join("")} {...none} stroke={t.tints[0]} strokeWidth={6} /><path d={along([[34, y], [1046, y]], false, 18, 5) + along([[34, y + h], [1046, y + h]], false, 18, 5)} {...none} stroke={INK} strokeWidth={4} /></g>; };
const loop = (x: number, y: number, a: number, b: number, n = 72): P2[] => Array.from({ length: n }, (_, i) => { const q = (i / n) * Math.PI * 2, c = Math.cos(q), s = Math.sin(q); return [x + Math.sign(c) * Math.abs(c) ** 0.72 * a, y + Math.sign(s) * Math.abs(s) ** 0.72 * b]; });
const ripples = new Map<string, string>();
/** quilting that echoes outwards from what matters; `grow`: rows are sewn one after the other, the needle at the end of the last */
const Echo: React.FC<{ x: number; y: number; a: number; b: number; grow: number; dark: boolean; n?: number; step?: number }> = ({ x, y, a, b, grow, dark, n = 5, step = 46 }) => {
  const cols = dark ? ["#e8c25a", "#7d8fd0", "#a9b6e6"] : [RED, "#d98f78", "#7fa886"]; return <g {...none} strokeWidth={6}>{Array.from({ length: n }, (_, i) => { const u = clamp(grow * n - i); if (u <= 0) return null; const key = `${f1(a)}|${f1(b)}|${i}|${step}|${Math.round(u * 24)}`; let d = ripples.get(key); if (!d) { const l = loop(0, 0, a + i * step, b + i * step, 72), m = Math.max(2, Math.round(l.length * u)); d = along(u < 1 ? l.slice(0, m) : l, u >= 1, 19, 13 + i * 3); if (ripples.size > 400) ripples.clear(); ripples.set(key, d); } return <path key={i} d={d} transform={`translate(${f1(x)} ${f1(y)})`} stroke={cols[i % 3]} opacity={1 - i * 0.12} />; })}</g>;
};
/** somebody taken off the stage and sewn on bare cloth: only who stands by himself, with nothing under or against him */
const free = (sf: ShotFrame) => { const p = sf.pl as unknown as { actors: (ActorNow & { spot: string; lift?: unknown; ride?: unknown; layer: string })[]; touch?: object; act?: { loose?: unknown[] }; shot: { world?: unknown; travel?: unknown } }; return !p.shot.world && !p.shot.travel && !Object.keys(p.touch ?? {}).length && p.actors.length > 0 && p.actors.every((a) => !a.lift && !a.ride && a.layer === "floor" && !/\.(?:sit|lie|seat)/.test(a.spot)); };
type Spot = { who: string; x: number; y: number; k: number };
function standAt(sf: ShotFrame, lay: "map" | "bigsmall" | "bare" | "tree", lead?: string): Spot[] | null {
  const l = sf.pl.actors.flatMap((a) => { const f = sf.faces.find((q) => q.who === a.who); return f && f.r > 8 && f.y < a.y ? [{ a, f, tall: a.y - (f.y - f.r * 1.3) }] : []; }).sort((a, b) => a.a.x - b.a.x); if (l.length < (lay === "bigsmall" ? 2 : 1) || l.length > 6) return null;
  const max = Math.max(...l.map((q) => q.tall));
  if (lay === "bigsmall") { const big = l.find((q) => q.a.who === lead) ?? l[0], rest = l.filter((q) => q !== big), left = big.a.x <= rest[0].a.x; return [{ who: big.a.who, x: left ? 370 : 710, y: 1700, k: 1290 / big.tall }, ...rest.map((q, i) => ({ who: q.a.who, x: left ? 850 - i * 150 : 230 + i * 150, y: 1690, k: (400 / max) }))]; }
  if (lay === "tree") { if (l.length !== 2) return null; const k = 860 / max; return l.map((q, i) => ({ who: q.a.who, x: i ? 806 : 274, y: 1500, k })); }
  if (lay === "bare") { const k = Math.min(620 / max, 1), w = Math.min(330, 860 / l.length); return l.map((q, i) => ({ who: q.a.who, x: 540 + (i - (l.length - 1) / 2) * w, y: 1500, k })); }
  const low = Math.ceil(l.length / 2), k = 440 / max; return l.map((q, i) => { const down = i < low, n = down ? low : l.length - low, j = down ? i : i - low; return { who: q.a.who, x: 540 + (j - (n - 1) / 2) * Math.min(420, 820 / n) + (n === 1 ? (down ? -250 : 250) : 0), y: down ? 1650 : 730, k }; });
}
const people = (sf: ShotFrame, spots: Spot[], one: Parameters<Draw>[0]) => spots.map((s) => { const a = sf.pl.actors.find((q) => q.who === s.who); return a ? <g key={s.who} transform={`translate(${f1(s.x - a.x * s.k)} ${f1(s.y - a.y * s.k)}) scale(${s.k.toFixed(4)})`}>{one(a, s.k)}</g> : null; });
const facesOn = (sf: ShotFrame, spots: Spot[]) => spots.flatMap((s) => { const a = sf.pl.actors.find((q) => q.who === s.who), f = sf.faces.find((q) => q.who === s.who); return a && f ? [{ ...f, x: s.x + (f.x - a.x) * s.k, y: s.y + (f.y - a.y) * s.k, r: f.r * s.k }] : []; });
/** a place laid out flat like a carpet: one great lotus in rings of thread */
const Carpet: React.FC<{ y: number; grow: number; c: string }> = ({ y, grow, c }) => { const pet = (n: number, r: number, l: number, w: number) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, co = Math.cos(a), s = Math.sin(a), p = (u: number, v: number) => `${f1(co * u - s * v)} ${f1(s * u + co * v)}`; return `M${p(r, 0)}Q${p(r + l * 0.5, -w)} ${p(r + l, 0)}Q${p(r + l * 0.5, w)} ${p(r, 0)}Z`; }).join(""), t = threadOf(c), k = 0.6 + 0.4 * ease(grow);
  return <g transform={`translate(540 ${y}) scale(${(1.16 * k).toFixed(3)} ${(0.92 * k).toFixed(3)}) rotate(${f1((1 - ease(grow)) * -20)})`}><circle r={352} fill={t.tints[0]} /><circle r={352} {...none} stroke={INK} strokeWidth={6} strokeDasharray="20 6" /><g {...none} strokeWidth={6} stroke="#fffaf0"><circle r={330} strokeDasharray="17 12" /><circle r={118} strokeDasharray="17 12" /></g><path d={pet(12, 128, 188, 52)} fill={RED} stroke={INK} strokeWidth={5} /><path d={pet(12, 150, 130, 26)} {...none} stroke="#f0b06a" strokeWidth={6} strokeDasharray="14 8" /><path d={pet(8, 26, 84, 30)} fill={GOLD} stroke={INK} strokeWidth={5} /><circle r={22} fill={MAGENTA} stroke={INK} strokeWidth={5} /></g>; };
const clip = (id: string, [x, y, w, h]: Box) => <clipPath id={id}><rect x={x} y={y} width={w} height={h} /></clipPath>;

export const pageOf: StylePage["at"] = (sf, dur, _fps, more) => {
  now.dur = dur; const own = more?.own as Own | null | undefined, m = more as { look?: (f: number) => ShotFrame } | undefined, look = m?.look; if (!look || sf.pl.blackout > 0.6) return null;
  const frame = Math.round(sf.pl.shotT * dur), i = own ? Math.max(0, own.pics.findLastIndex((q) => q.t * dur <= frame + 1e-6)) : 0, p: Pic = own?.pics[i] ?? { t: 0, d: 1, id: "", n: 0, lay: "field", now: 0 }, a = Math.max(0, Math.ceil(p.t * dur - 1e-6)), b = Math.min(dur - 1, Math.max(a, Math.round((p.t + p.d) * dur) - 1)), grow = (frame - a) / 26, air = airAt(sf), dark = air.night; hour.night = dark;
  const span = (f0: number, f1_: number) => [0.05, 0.5, 0.95].map((u) => look(Math.round(f0 + (f1_ - f0) * u))), /* upstairs is what was before the two storeys began, not their own first half */ first = own ? own.pics.slice(0, i + 1).reduce((k, q, j) => (q.lay === "storeys" && k >= 0 && own.pics[k].lay === "storeys" ? k : j), -1) : 0, before = first > 0 ? { a: Math.ceil(own!.pics[first - 1].t * dur), b: Math.round(own!.pics[first].t * dur) - 2 } : null, lead = sf.pl.speaker?.who ?? p.thread;
  const page = (faces: FaceBox[], draw: Draw, crown?: number) => ({ faces, ...(crown !== undefined ? { crown } : {}), pics: true, draw });
  /** pictures laid on one another, each on a sheet of its own: what stands still upstairs is not read again for every picture downstairs (common.tsx `sheets`) */
  type Sheets = NonNullable<NonNullable<ReturnType<StylePage["at"]>>["sheets"]>; const laid = (faces: FaceBox[], sheets: Sheets, crown?: number) => ({ ...page(faces, (one, uid, pic) => { if (!pic) return null; const { under, over } = sheets(one, uid, pic); return <g>{under.map((q) => <React.Fragment key={q.key}>{q.node}</React.Fragment>)}{over}</g>; }, crown), sheets });
  const field = (q: At) => page(sf.faces.map((f) => put(f, q)), (_one, _uid, pic) => pic ? <g transform={`translate(${f1(q.tx)} ${f1(q.ty)}) scale(${q.s.toFixed(4)})`}>{pic(frame, "f")}</g> : null, sf.crown !== undefined ? sf.crown * q.s + q.ty : undefined);
  // (a second picture of a full street costs a phone as much as the first: there the cloth stays one field, and the border tells it)
  const said = sf.pl.shot as { crowds?: unknown[]; world?: { formations?: unknown[] } }, busy = !!said.crowds?.length || !!said.world?.formations?.length || sf.pl.actors.length > 5;
  if (busy && /^(?:storeys|lanes|medal|tree)$/.test(p.lay)) return field(BASE);
  // ── upstairs what has been, downstairs what is
  if (p.lay === "storeys" && before && before.b - before.a > 8) {
    const f0 = [0.9, 0.6, 0.3].map((u) => Math.round(before.a + (before.b - before.a) * u)).find((f) => { const l = look(f); return l.pl.actors.length > 0 && l.faces.some((q) => q.r > 14 && q.x > 0 && q.x < W && q.y > 0 && q.y < H); }); if (f0 === undefined) return field(BASE); const up: Box = [34, 132, 1012, 560], low: Box = [34, 714, 1012, 1074], top = into([look(f0)], up, 0.8), q = into(span(a, b), low), u = ease((frame - a + 1) / 9), rise = (1 - u) * 700, mine = sf.faces.map((f) => put(f, q)), to = mine.find((f) => f.who === lead) ?? mine[0], x = to?.x ?? 540;
    return laid(mine, (_one, uid, pic) => ({ under: [
      { key: "lo", node: <><defs>{clip(`${uid}lo`, [low[0], low[1], low[2], low[3]])}</defs>
      <g clipPath={`url(#${uid}lo)`}><g transform={`translate(${f1(q.tx)} ${f1(q.ty)}) scale(${q.s.toFixed(4)})`}>{pic(frame, "f")}</g></g></> },
      { key: "up", node: <><defs>{clip(`${uid}up`, up)}</defs><g clipPath={`url(#${uid}up)`}><g transform={`translate(${f1(top.tx)} ${f1(top.ty + rise)}) scale(${top.s.toFixed(4)})`}>{pic(f0, "u")}</g><rect x={34} y={132} width={1012} height={560} fill={dark ? "#2b3a70" : CLOTH} opacity={0.34} /></g></> }], over: <g>
      <path d={along(loop(540, 412, 478, 254), true, 20, 13)} {...none} stroke={dark ? GOLD : RED} strokeWidth={7} />
      {band(692, GREEN)}
      <path d={along([[x + 150, 676], [x + 168, 720], [x + 150, 770], [x + 110, Math.max(780, (to?.y ?? 900) - (to?.r ?? 90) * 1.7)]], false, 18, 9)} {...none} stroke={RED} strokeWidth={7} />
    </g> }), Math.max(760, Math.min(...mine.map((f) => f.y - f.r * 1.6), 1200)));
  }
  // ── one road that folds back on itself: where they were stays on the cloth, where they are now runs
  if (p.lay === "lanes") {
    // the lane they run in now is the tall one; where they ran before is pushed up under the border as it stood, and the thread between them goes on
    const n = Math.min(2, own!.pics.slice(0, i).filter((q) => q.lay === "lanes").length), lanes = own!.pics.filter((q) => q.lay === "lanes").slice(0, n + 1), e = n ? ease((frame - a) / 9) : 1, old = n === 2 ? 336 : 500, top = (k: number) => 132 + k * (old + 24), live0 = n ? 132 + (n - 1) * (old + 24) + (old + 24) * e : 132, now0: Box = [34, live0, 1012, 1788 - live0], goal: Box = n ? [34, top(n), 1012, 1788 - top(n)] : FULL;
    if (!n) return field(BASE);
    const live = into(span(a, b), goal, 1.05), was = lanes.slice(0, n).map((q, k) => { const f0 = Math.round((q.t + q.d * 0.55) * dur), bx: Box = [34, top(k), 1012, old]; return { f0, k, bx, at: into([look(f0)], bx, 0.95) }; });
    return laid(sf.faces.map((f) => put(f, live)), (_one, uid, pic) => ({ under: [{ key: "bed", node: <Cloth uid={uid} air={air.air} /> },
      ...was.map((q) => ({ key: `l${q.k}`, node: <g><defs>{clip(`${uid}l${q.k}`, q.bx)}</defs><g clipPath={`url(#${uid}l${q.k})`}><g transform={`translate(${f1(q.at.tx)} ${f1(q.at.ty)}) scale(${q.at.s.toFixed(4)})`}>{pic(q.f0, `l${q.k}`)}</g></g></g> })),
      { key: "ln", node: <><defs>{clip(`${uid}ln`, now0)}</defs><g clipPath={`url(#${uid}ln)`}><g transform={`translate(${f1(live.tx)} ${f1(live.ty)}) scale(${live.s.toFixed(4)})`}>{pic(frame, "f")}</g></g></> }], over: <g>
      {was.map((q) => <g key={`b${q.k}`}>{band((q.k === n - 1 ? live0 : top(q.k + 1)) - 24, "#8a5a6a", 24)}</g>)}
    </g> }), top(n) + 20);
  }
  // ── people taken off the stage and set on bare cloth
  const two = [...sf.pl.actors].filter((q) => (sf.faces.find((f) => f.who === q.who)?.r ?? 0) > 12).sort((q, w) => q.x - w.x);
  if ((p.lay === "tree" || p.lay === "map" || p.lay === "bigsmall" || p.lay === "bare" || p.lay === "column") && free(sf) && free(look(a)) && free(look(b))) {
    const lay = p.lay === "column" ? "bare" : p.lay, spots = standAt(look(a), lay, lead); 
    if (spots) return page(facesOn(sf, spots), (one, uid) => { const x = spots.reduce((s, q) => s + q.x, 0) / spots.length, wide = (Math.max(...spots.map((q) => q.x)) - Math.min(...spots.map((q) => q.x))) / 2; return <g><Cloth uid={uid} air={air.air} />
      {lay === "tree" ? <Tree x={540} y={1500} grow={grow} night={dark} /> : lay === "map" ? <Carpet y={1000} grow={grow} c={dark ? INDIGO : "#5f8f8a"} /> : lay === "bare" ? <Echo x={x} y={1170} a={wide + 210} b={410} grow={grow} dark={dark} /> : <Echo x={spots[0].x} y={1060} a={330} b={690} grow={grow} dark={dark} n={3} />}
      {lay === "map" ? null : <Ground y={spots[0].y - 12} dark={dark} />}{people(sf, spots, one)}
    </g>; });
  }
  // ── two who talk: a round for each, larger for whoever speaks, and a thread between them
  /* (only while one of them speaks: who pulls, lifts or gives is seen whole) */
  if ((p.lay === "medal" || p.lay === "tree") && two.length === 2 && !sf.pl.shot.travel && !!sf.pl.speaker) {
    const l = span(a, b), say = sf.pl.speaker?.who ?? lead, big = two.findIndex((q) => q.who === say), R = two.map((_, j) => (big < 0 ? 400 : big === j ? 450 : 340)), mid = [{ x: 44 + R[0], y: 152 + R[0] }, { x: 1036 - R[1], y: 1768 - R[1] }];
    // (one stands always up on the left, the other down on the right: as they stand in the room)
    const q = two.map((w, j): At | null => { const near = l.filter((m) => m.faces.some((v) => v.who === w.who)), all = near.flatMap((m) => m.faces.filter((v) => v.who === w.who)), now = sf.faces.filter((v) => v.who === w.who), f = now.length ? now : all; if (!f.length) return null; const r = Math.max(...all.map((v) => v.r), 1), s = clamp((R[j] * 0.34) / r, 0.5, 2.1), x = f.reduce((m, v) => m + v.x, 0) / f.length, y = f.reduce((m, v) => m + v.y, 0) / f.length; return { s, tx: mid[j].x - x * s, ty: mid[j].y - R[j] * 0.2 - y * s }; });
    if (q[0] && q[1]) { const faces = two.flatMap((w, j) => sf.faces.filter((f) => f.who === w.who).map((f) => put(f, q[j]!))); return page(faces, (_one, uid, pic) => pic ? <g><Cloth uid={uid} air={air.air} />
      <path d={along(curve([mid[0].x + 40, mid[0].y + R[0] + 6], [mid[0].x + 60, mid[1].y - 60], [mid[1].x - R[1] - 130, mid[1].y + 40], [mid[1].x - R[1] - 14, mid[1].y]), false, 22, 11)} {...none} stroke={RED} strokeWidth={9} />
      {two.map((w, j) => <g key={w.who}><Echo x={mid[j].x} y={mid[j].y} a={R[j] + 26} b={R[j] + 26} grow={grow} dark={dark} n={big === j ? 3 : 1} step={30} /><clipPath id={`${uid}md${j}`}><circle cx={mid[j].x} cy={mid[j].y} r={R[j]} /></clipPath><g clipPath={`url(#${uid}md${j})`}><g transform={`translate(${f1(q[j]!.tx)} ${f1(q[j]!.ty)}) scale(${q[j]!.s.toFixed(4)})`}>{pic(frame, `m${j}`)}</g></g><circle cx={mid[j].x} cy={mid[j].y} r={R[j]} fill="none" stroke={INK} strokeWidth={9} strokeDasharray="22 6" /></g>)}
    </g> : null, Math.min(...faces.map((f) => f.y - f.r * 1.6))); }
  }
  // ── the whole quilt is held up: the picture it ends on is one patch of many
  if (p.lay === "quilt") {
    const u = ease((frame - a) / 22), s = BASE.s * (1 - 0.42 * u), q: At = { s, tx: 540 - 540 * s, ty: 980 - 960 * s }, w = W * s, h = 1700 * s, x0 = 540 - w / 2, y0 = 980 - h / 2;
    return page(sf.faces.map((f) => put(f, q)), (_one, uid, pic) => pic ? <g><Cloth uid={uid} air={air.air} /><Medallions u={u} dark={dark} /><defs>{clip(`${uid}q`, [x0, y0, w, h])}</defs><g clipPath={`url(#${uid}q)`}><g transform={`translate(${f1(q.tx)} ${f1(q.ty)}) scale(${q.s.toFixed(4)})`}>{pic(frame, "f")}</g></g><path d={along([[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]], true, 20, 7)} {...none} stroke={RED} strokeWidth={9} /></g> : null);
  }
  // ── what counts gets a patch of its own
  if (p.lay === "patch") {
    const box: Box = [110, 330, 860, 1180], q = into(span(a, b), box, 1.3);
    return page(sf.faces.map((f) => put(f, q)), (_one, uid, pic) => pic ? <g><Cloth uid={uid} air={air.air} /><Echo x={540} y={920} a={462} b={622} grow={grow} dark={dark} n={3} step={40} /><defs>{clip(`${uid}p`, box)}</defs><g clipPath={`url(#${uid}p)`}><g transform={`translate(${f1(q.tx)} ${f1(q.ty)}) scale(${q.s.toFixed(4)})`}>{pic(frame, "f")}</g></g><path d={along([[box[0], box[1]], [box[0] + box[2], box[1]], [box[0] + box[2], box[1] + box[3]], [box[0], box[1] + box[3]]], true, 22, 8)} {...none} stroke={RED} strokeWidth={10} />{[[110, 330], [970, 330], [110, 1510], [970, 1510]].map(([x, y]) => <path key={`${x}${y}`} d={`M${x - 16} ${y - 16}l32 32M${x + 16} ${y - 16}l-32 32`} {...none} stroke={INK} strokeWidth={8} />)}</g> : null);
  }
  return field(BASE);
};
const curve = (a: P2, b: P2, c: P2, d: P2): P2[] => Array.from({ length: 40 }, (_, i) => { const t = i / 39, u = 1 - t; return [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]) as P2; });
/** the tree of life of every quilt: it grows leaf by leaf while they talk */
const Tree: React.FC<{ x: number; y: number; grow: number; night: boolean }> = ({ x, y, grow, night }) => { const g = clamp(grow * 1.2), n = 9, leaf = (s: number, l: number) => `M0 0Q${f1(s * l * 0.46)} ${f1(-l * 0.44)} ${f1(s * l)} ${f1(-l * 0.24)}Q${f1(s * l * 0.56)} ${f1(l * 0.2)} 0 0Z`; return <g transform={`translate(${x} ${y})`}>
  <path d={`M-20 0Q-9 -200 -10 ${f1(-690 * g)}H10Q9 -200 20 0Z`} fill="#8d6142" stroke={INK} strokeWidth={5} strokeLinejoin="round" /><path d={`M-4 -10V${f1(-670 * g)}M7 -26V${f1(-600 * g)}`} {...none} stroke="#b98a5e" strokeWidth={5} strokeDasharray="22 7" />
  {Array.from({ length: n }, (_, i) => { const s = i % 2 ? 1 : -1, at = 170 + i * 58, k = ease((g * 690 - at) / 90), l = 128 - i * 5; if (k <= 0) return null; const c = i % 3 ? "#4f8f56" : "#2f7560"; return <g key={i} transform={`translate(0 ${-at}) scale(${k.toFixed(3)})`}><path d={leaf(s, l)} fill={night ? "#3b6d5c" : c} stroke={INK} strokeWidth={5} strokeLinejoin="round" /><path d={`M${s * 14} -5Q${f1(s * l * 0.5)} ${f1(-l * 0.18)} ${f1(s * l * 0.86)} ${f1(-l * 0.23)}`} {...none} stroke="#e2d58a" strokeWidth={5} strokeDasharray="13 6" /></g>; })}
  {g > 0.96 ? <path d="M0 -680Q44 -740 0 -806Q-44 -740 0 -680Z" fill={RED} stroke={INK} strokeWidth={5} strokeLinejoin="round" /> : null}</g>; };
const Ground: React.FC<{ y: number; dark: boolean }> = ({ y, dark }) => { const t = threadOf(dark ? "#4d6a86" : "#c98b52"); return <g><rect x={34} y={y} width={1012} height={1800 - y} fill={t.tints[0]} /><path d={sew([[[34, y], [1046, y], [1046, 1800], [34, 1800]]], { x: 0, y, rot: 0 }, { gap: 15, len: 40, rest: 8 }).join("")} {...none} stroke={t.tints[2]} strokeWidth={6} /><path d={along([[34, y], [1046, y]], false, 22, 5)} {...none} stroke={INK} strokeWidth={6} /></g>; };
const Medallions: React.FC<{ u: number; dark: boolean }> = ({ u, dark }) => <g opacity={u}>{[[150, 300], [540, 260], [930, 300], [130, 720], [950, 720], [130, 1180], [950, 1180], [150, 1620], [540, 1680], [930, 1620]].map(([x, y], i) => <g key={i} transform={`translate(${x} ${y}) scale(${f1(0.7 + 0.5 * u)})`} {...none}><path d={Array.from({ length: 12 }, (_, j) => { const q = (j / 12) * 6.283; return `M${f1(Math.cos(q) * 30)} ${f1(Math.sin(q) * 30)}L${f1(Math.cos(q) * 62)} ${f1(Math.sin(q) * 62)}`; }).join("")} stroke={[RED, GREEN, MAGENTA, INDIGO][i % 4]} strokeWidth={10} /><circle r={17} stroke={GOLD} strokeWidth={10} /><circle r={78} stroke={dark ? "#a9b6e6" : "#8a4a52"} strokeWidth={5} strokeDasharray="14 9" /></g>)}</g>;
