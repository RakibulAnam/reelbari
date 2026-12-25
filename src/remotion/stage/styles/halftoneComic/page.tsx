import React from "react";
import type { ShotFrame } from "../../shotframe";
import type { FaceBox } from "../../screenfit";
import type { StylePage } from "../common";
import { GUTTER, INK } from "./ink";
import { isWeak, setInks, setWeak } from "./mood";
import { Dots } from "./world";
import { FULL, LAYS, boxesAt, type Box, type Lay } from "./panels";

/**
 * The comic's own way of telling (shot.own.halftoneComic): a scene is a page that fills up. A picture that is over does
 * not go away: it stands still on its last drawing and makes room, and the next one is laid down beside it, larger. What
 * is shown in a panel is the stage's own picture of that moment, cut to the people in it. Pure: everything comes from the frame.
 */
const W = 1080, H = 1920, f1 = (v: number) => v.toFixed(1), clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a: number, b: number, u: number) => a + (b - a) * u;
/** a panel lands hard: it is there after six frames and gives a little */
const land = (u: number) => { const x = clamp(u); return 1 - (1 - x) ** 3; };
/** a panel that hangs by one corner: it falls, swings and stays crooked */
const swing = (f: number) => 9 * (1 - Math.exp(-f / 7) * Math.cos(f / 3.2));
type OwnPanel = { /** the same picture once more, only the face of whoever it is about */ near?: 1; /** it stands for long: that picture comes after it */ long?: 1; t: number; gutter: number; slant: number; out?: 1 };
export type OwnPage = { id: string; t: number; d: number; lay: Lay; from: "left" | "right" | "below"; gap: "paper" | "black"; panels: OwnPanel[]; wrong?: 1; inks?: string };
export type Own = { pages: OwnPage[] };
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
export function readOwn(v: unknown): Own | null {
  const l = (v as Own | null)?.pages; if (!Array.isArray(l)) return null;
  const pages = l.filter((p) => p && num(p.t) && num(p.d) && LAYS.includes(p.lay) && Array.isArray(p.panels) && p.panels.length > 0 && p.panels.every((q) => q && num(q.t))); return pages.length ? { pages } : null;
}

type Pt = [number, number];
/** a page whose last picture stands for long gets one panel more, 2.2 seconds later: the face alone. Planned pictures stay the camera's own */
const answered = new WeakMap<OwnPage, Map<number, OwnPage>>();
function answer(p: OwnPage, dur: number, fps: number): OwnPage {
  const last = p.panels.at(-1)!; if (!last.long) return p; let m = answered.get(p); if (!m) answered.set(p, (m = new Map())); const had = m.get(dur); if (had) return had;
  const d = p.t + p.d - last.t, sec = (d * dur) / fps, q: OwnPage = sec < 2.6 ? p : { ...p, lay: p.lay === "single" ? "tiers" : p.lay, panels: [...p.panels.map(({ out: _, ...x }) => x), { t: last.t + d * Math.min(0.6, 2.2 / sec), gutter: 24, slant: last.slant, near: 1 }] }; m.set(dur, q); return q;
}
type Panel = { key: string; frame: number; box: Box; poly: Pt[]; live: boolean; s: number; tx: number; ty: number };
/** what the ink over the picture (over.tsx) needs to know of the page it lies on */
export type PageNow = { live: Box; broke: boolean; /** from the stage's picture to the live panel */ s: number; tx: number; ty: number; /** a fast page: frames since the live panel landed, and whom it is about */ fast?: { age: number; x: number; y: number } };
const pages = new Map<string, PageNow>(), pageKey = (seed: number, frame: number) => `${seed}|${Math.round(frame)}`;
export const pageNow = (seed: number, frame: number): PageNow | undefined => pages.get(pageKey(seed, frame));
export const lineOf = (p: Pt[]) => `M${p.map((q) => q.map(f1).join(" ")).join("L")}Z`;

/** a box with its inner edges cut aslant; the page's own edge stays straight */
function polyOf([x, y, w, h]: Box, sl: number, free: boolean): Pt[] {
  const top = free || y > FULL[1] + 2 ? sl : 0, low = free || y + h < FULL[1] + FULL[3] - 2 ? sl : 0, u = (q: number) => (q - W / 2) / W;
  return [[x, y - top * u(x)], [x + w, y - top * u(x + w)], [x + w, y + h - low * u(x + w)], [x, y + h - low * u(x)]].map(([a, b]) => [a, b] as Pt);
}
type Look = { faces: FaceBox[]; lead?: string; talk?: boolean };
/** the part of a picture a panel shows: whoever it is about, with their hands while they act, small ones closer. The same for the whole life of the panel */
function cropOf(l: Look[], [x, y, w, h]: Box, live: boolean, out: boolean, near = false): { s: number; tx: number; ty: number } {
  const seen = l.flatMap((q) => q.faces.filter((f) => f.r > 14 && f.x > -f.r * 0.3 && f.x < W + f.r * 0.3 && f.y > 0 && f.y < H).map((f) => ({ ...f, lead: q.lead === f.who }))), whole = w / W;
  if (!seen.length) { const s = Math.max(whole, live ? 0.8 : h / 1500); return { s, tx: x + w / 2 - (W / 2) * s, ty: y + h / 2 - 960 * s }; }
  const big = Math.max(...seen.map((f) => f.r)), lead = seen.filter((f) => f.lead), main = lead.length ? lead : seen.filter((f) => f.r > big * 0.72), all = live ? seen.filter((f) => f.r > big * 0.45) : main;
  const x0 = Math.min(...all.map((f) => f.x - f.r * 1.7)), x1 = Math.max(...all.map((f) => f.x + f.r * 1.7)), y0 = Math.min(...all.map((f) => f.y - f.r * 1.6)), small = !live && big < 74, /* what was a wide picture stays one: a page of faces only says nothing */ y1 = Math.max(...all.map((f) => f.y + f.r * (live ? 9 : small ? 7 : 2.6))), r = Math.max(...main.map((f) => f.r));
  let s = live ? clamp(Math.min(w / (x1 - x0), (h * 0.86) / (Math.min(1900, y1) - y0)), Math.max(0.74, whole, h / H), 1.12) : clamp(Math.min((h * (small ? 0.15 : 0.27)) / r, w / (x1 - x0), (h * 0.94) / (y1 - y0)), Math.max(whole, h / H), 1.9);
  if (near && main.length) { const m = main.reduce((a, b) => (b.r > a.r ? b : a)), k = clamp(((live ? 0.115 : 0.25) * h) / m.r, Math.max(whole, h / H) * 1.3, live ? 2 : 2.4), vw = w / k, vh = h / k; return { s: k, tx: x + w / 2 - clamp(m.x, vw / 2 - 10, W + 10 - vw / 2) * k, ty: y - clamp(m.y - vh * 0.4, -10, H - vh) * k }; }
  if (live && w > 1000 && h > 1700) s = 1;
  if (s === 1 && w > 1000 && h > 1700) return { s: 1, tx: 0, ty: 0 };
  // no farther aside than the set is drawn
  const bleed = 10, vw = w / s, vh = h / s, cx = clamp((x0 + x1) / 2, vw / 2 - bleed, W + bleed - vw / 2), head = out ? -64 / s : live ? (l.some((q) => q.talk) ? Math.min(h * 0.32, 430) : Math.min(h * 0.24, 300)) / s : Math.max(0.03 * vh, (vh - (y1 - y0)) / 2), top = clamp(y0 - head, -bleed, Math.max(-bleed, H - vh));
  // a head is in the panel or out of it: of the places near by, the one that cuts the fewest
  const every = l.flatMap((q) => q.faces.filter((f) => f.r > 14)), cut = (k: number, u: number, t: number) => { const L = u - w / k / 2, T = t, R = u + w / k / 2, B = t + h / k; let c = 0; for (const f of every) { const r1 = f.r * 1.15, a = f.x - r1, b = f.x + r1, c0 = f.y - f.r * 1.35, d = f.y + r1; if (b < L || a > R || d < T || c0 > B) { if (main.some((m) => m.who === f.who)) c += 5; continue; } const over = Math.max(L - a, b - R, T - c0, d - B, 0) / (2 * r1); if (over > 0.04) c += (main.some((m) => m.who === f.who) ? 4 : 1.4) * Math.min(1, 0.5 + over); } return c; };
  let best = { c: cut(s, cx, top), s, cx, top }; if (best.c > 0.01) for (const z of [1, 0.9, 0.8, 1.12, 1.25]) { const k = z === 1 ? s : clamp(s * z, Math.max(whole, h / H), live ? 1.2 : 2.1), vw1 = w / k, vh1 = h / k; for (let i = -4; i <= 4; i++) for (let j = -2; j <= 2; j++) { const u = clamp(cx + (i / 4) * vw1 * 0.45, vw1 / 2 - bleed, Math.max(vw1 / 2 - bleed, W + bleed - vw1 / 2)), t = clamp(top + (j / 2) * vh1 * 0.22, -bleed, Math.max(-bleed, H - vh1)), c = cut(k, u, t) + Math.abs(i) * 0.05 + Math.abs(j) * 0.09 + Math.abs(z - 1) * 0.8; if (c < best.c - 1e-6) best = { c, s: k, cx: u, top: t }; } }
  return { s: best.s, tx: x + w / 2 - best.cx * best.s, ty: y - best.top * best.s };
}

type Kit = { look: (f: number) => ShotFrame; frame: number; dur: number; seed: number };
const looks = new WeakMap<object, Map<string, Look[]>>();
function looksOf(shot: object, k: Kit, a: number, b: number): Look[] {
  let m = looks.get(shot); if (!m) looks.set(shot, (m = new Map())); const key = `${a}|${b}|${k.dur}`, had = m.get(key); if (had) return had;
  const l = [0.06, 0.5, 0.96].map((u): Look => { const q = k.look(Math.round(mix(a, b, u))); return { faces: q.faces, lead: q.pl.speaker?.who, talk: !!q.pl.speaker }; }); m.set(key, l); return l;
}
function build(sf: ShotFrame, p: OwnPage, k: Kit): { panels: Panel[]; live: Panel; out: boolean } | null {
  const at = p.panels.map((q) => Math.max(0, Math.ceil(q.t * k.dur - 1e-6))), end = Math.min(k.dur, Math.round((p.t + p.d) * k.dur)), i = at.findLastIndex((f) => f <= k.frame); if (i < 0 || (i === 0 && p.lay !== "below")) return null;
  const n = p.panels.length, g = (j: number) => p.panels[Math.max(1, j)]?.gutter ?? 24, now = boxesAt(p.lay, n, i, g(i)), was = i ? boxesAt(p.lay, n, i - 1, g(i - 1)) : now, u = i ? land((k.frame - at[i] + 1) / 6) : 1, /* (a caption stands over the head, just where they would break out: only somebody who speaks does) */ outs = (j: number) => !!p.panels[j].out && !sf.pl.shot.weather && looksOf(sf.pl.shot, k, at[j], (at[j + 1] ?? end) - 1).every((q) => q.talk), out = outs(i) && k.frame - at[i] > 3;
  const panels = now.flatMap((box, j): Panel[] => {
    const from = was[j] ?? (p.from === "below" ? [box?.[0] ?? 0, H + 40, box?.[2] ?? W, box?.[3] ?? 400] : [(p.from === "left" ? -1 : 1) * (W + 60) + (box?.[0] ?? 0), box?.[1] ?? 0, box?.[2] ?? W, box?.[3] ?? 400]) as Box, live = j === i;
    if (!box) return [];
    const b = (live ? from : (was[j] ?? box)).map((v, q) => mix(v, box[q], u)) as Box, stop = (at[j + 1] ?? end) - 1, l = looksOf(sf.pl.shot, k, at[j], stop), c1 = cropOf(l, box, live, live && outs(j), !!p.panels[j].near);
    // (a panel that shrinks keeps its people in the middle all the way)
    const c0 = live || !was[j] ? { ...c1, tx: c1.tx + b[0] - box[0], ty: c1.ty + b[1] - box[1] } : cropOf(l, was[j]!, j === i - 1, false, !!p.panels[j].near), c = live || !was[j] ? c0 : { s: mix(c0.s, c1.s, u), tx: mix(c0.tx, c1.tx, u), ty: mix(c0.ty, c1.ty, u) };
    return [{ key: `p${j}`, frame: live ? k.frame : Math.max(at[j], stop - 1), box: b, poly: polyOf(b, p.panels[j].slant, p.lay === "inset" || p.lay === "corner" ? j !== (p.lay === "corner" ? i : 0) : false), live, ...c }];
  });
  // whoever is laid over the others comes last
  if (p.lay === "corner") panels.sort((a, b) => Number(b.live) - Number(a.live));
  const live = panels.find((q) => q.live); return live ? { panels, live, out } : null;
}

/** the words stand over the heads; where a head touches the top of the panel they go under the chins, never over the eyes */
const crownOf = (f: FaceBox[], [, y]: Box): number => { const top = Math.min(...f.map((q) => q.y - q.r * 1.5)); return top >= y + 215 ? Math.max(y + 250, top) : Math.max(...f.filter((q) => q.y - q.r * 1.5 < y + 260).map((q) => q.y + q.r * 1.5)) + 235; };

export const pageOf: StylePage["at"] = (sf, dur, fps, more) => {
  const own = more?.own as Own | null | undefined, look = (more as { look?: (frame: number) => typeof sf } | undefined)?.look; setInks(own?.pages[0]?.inks); setWeak((more?.q.step ?? 0) >= 4); if (!own || !look || sf.pl.blackout > 0) return null;
  const frame = Math.round(sf.pl.shotT * dur), p = answer(own.pages.findLast((q) => q.t * dur <= frame + 1e-6) ?? own.pages[0], dur, fps), seed = sf.pl.seed, made = build(sf, p, { look, frame, dur, seed }); if (!made) { pages.delete(pageKey(seed, frame)); return null; }
  const { panels, live, out } = made, put = (f: FaceBox, q: Panel): FaceBox => ({ ...f, x: f.x * q.s + q.tx, y: f.y * q.s + q.ty, r: f.r * q.s }), inside = (f: FaceBox, [x, y, w, h]: Box) => f.x > x - f.r * 0.3 && f.x < x + w + f.r * 0.3 && f.y > y - f.r * 1.2 && f.y < y + h;
  const mine = sf.faces.map((f) => put(f, live)).filter((f) => inside(f, live.box)), faces = [...mine, ...panels.filter((q) => !q.live).flatMap((q) => look(q.frame).faces.map((f) => put(f, q)).filter((f) => f.r > 12 && inside(f, q.box)).map((f) => ({ ...f, who: `~${q.key}${f.who}` })))];
  const nth = p.panels.findLastIndex((q) => q.t * dur <= frame + 1e-6), hang = p.wrong && !isWeak() /* (a panel that swings is no finished picture: too dear there) */ && nth === p.panels.length - 1 && nth > 1 ? frame - Math.ceil(p.panels[nth].t * dur) - 12 : -1, gap = p.gap === "black" ? INK : GUTTER, hero = out ? sf.pl.actors.filter((a) => mine.some((f) => f.who === a.who)).sort((a, b) => Math.max(...mine.filter((f) => f.who === b.who).map((f) => f.r)) - Math.max(...mine.filter((f) => f.who === a.who).map((f) => f.r)))[0] : undefined, head = hero && mine.find((f) => f.who === hero.who), broke = !!hero && !!head && head.r > 46 && head.y - head.r * 1.5 < live.box[1];
  if (pages.size > 90) pages.clear(); pages.set(pageKey(seed, frame), { live: live.box, broke, s: live.s, tx: live.tx, ty: live.ty, ...(p.inks === "hot" && mine[0] ? { fast: { age: frame - Math.ceil(p.panels[Math.max(0, nth)].t * dur - 1e-6), x: mine[0].x, y: mine[0].y } } : {}) });
  const sheets: NonNullable<NonNullable<ReturnType<StylePage["at"]>>["sheets"]> = (one, uid, pic) => ({
    under: [{ key: "bed", node: <>
      <rect width={W} height={H} fill={gap} />
      {/* the end: the last panel comes apart into dots on the white of the page */}
      {p.lay === "below" && live.box[1] + live.box[3] < 1800 ? <Dots box={{ x0: 40, y0: live.box[1] + live.box[3] + 20, x1: W - 40, y1: H - 30 }} gap={30} color={INK} tone={(_, y) => 0.8 * (1 - (y - live.box[1] - live.box[3]) / (H - 40 - live.box[1] - live.box[3])) ** 1.4} /> : null}
      </> }, ...panels.map((q) => ({ key: q.key, ...(q.live || (hang > 0 && q.key === "p1") ? {} : { slid: { pic: pic(q.frame, q.key, true), tx: q.tx, ty: q.ty, s: q.s, clip: q.poly, edge: <path d={lineOf(q.poly)} fill="none" stroke={gap === INK ? GUTTER : INK} strokeWidth={9} strokeLinejoin="miter" /> } }), node: <g transform={hang > 0 && q.key === "p1" ? `rotate(${swing(hang).toFixed(2)} ${f1(q.box[0] + 20)} ${f1(q.box[1] + 14)})` : undefined}>
        <clipPath id={`${uid}cp${q.key}`}><path d={lineOf(q.poly)} /></clipPath>
        <g clipPath={`url(#${uid}cp${q.key})`}><g transform={`translate(${q.tx.toFixed(2)} ${q.ty.toFixed(2)}) scale(${q.s.toFixed(4)})`}>{pic(q.frame, q.key, !q.live)}</g></g>
        <path d={lineOf(q.poly)} fill="none" stroke={gap === INK ? GUTTER : INK} strokeWidth={q.live ? 12 : 9} strokeLinejoin="miter" />
      </g> }))],
    over: broke ? <g><clipPath id={`${uid}cpo`}><rect x={0} y={live.box[1] - 150} width={W} height={150 + 30} /></clipPath><g clipPath={`url(#${uid}cpo)`}><g transform={`translate(${live.tx.toFixed(2)} ${live.ty.toFixed(2)}) scale(${live.s.toFixed(4)})`}>{one(hero!, live.s)}</g></g></g> : null,
  });
  return {
    faces, ...(mine.length ? { crown: crownOf(mine, live.box) } : {}), pics: true,
    draw: (one, uid, pic) => { if (!pic) return null; const { under, over } = sheets(one, uid, pic); return <g>{under.map((q) => <React.Fragment key={q.key}>{q.node}</React.Fragment>)}{over}</g>; }, sheets,
  };
};
