import React from "react";
import type { FaceBox } from "../../screenfit";
import type { StylePage } from "../common";
import { H, W } from "../../catalog";
import { put, readOwn, take, type Hose, type Show } from "./show";

/**
 * The picture itself as a thing: a strip of film in a gate. It tips like a seesaw under whoever talks, a face is blown up like a
 * balloon until it nearly fills the house, and on a hit the strip jumps out of its gate and back. What is shown is always the
 * stage's own whole picture (shot.own.rubberHose, planned in looks/direction/own/rubberHose.ts). Most frames need none of it.
 */
type At = { x: number; y: number; s: number; sy: number; a: number; px: number; py: number };
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), RAD = Math.PI / 180, f3 = (v: number) => v.toFixed(4);
function where(s: Show, speaker: string | undefined): { at: At; jump: number } | null {
  const p = s.pic; if (!p || s.mood === "real") return null; const o: At = { x: 0, y: 0, s: 1, sy: 1, a: 0, px: W / 2, py: 1420 }; let on = false, jump = 0;
  if (p.lay === "seesaw" && s.faces.length > 1 && s.mood !== "grief") {
    // whoever speaks goes up; it tips over the beat and swings out
    const q = s.faces.find((f) => f.who === (speaker ?? p.up)) ?? s.faces[0], side = q.x < W / 2 ? 1 : -1, u = clamp(s.age / 14), v = 1 - Math.exp(-u * 4.2) * Math.cos(u * 8.5), out = clamp((s.long - s.age) / 5);
    o.a = side * 4.2 * v * out; o.s = 1 + 0.085 * Math.abs(o.a / 4.2); on = true;
  }
  if (p.lay === "balloon" && s.faces.length) {
    const q = [...s.faces].sort((a, b) => b.r - a.r)[0], puffs = Math.min(3, Math.floor(s.age / 4) + 1), blow = [0, 0.05, 0.12, 0.21][puffs] + (puffs === 3 ? 0.05 * Math.exp(-(s.age - 8) / 5) * Math.cos((s.age - 8) / 1.7) : 0), room = clamp((430 - q.r) / 130, 0, 1), end = clamp((s.long - s.age) / 4);
    o.s = 1 + blow * room * end; o.sy = 1 + 0.018 * Math.sin(s.g / 4) * room; o.px = clamp(q.x, 330, 750); o.py = clamp(q.y, 500, 1100); on = room > 0;
  }
  // the hit: the strip slips a third of a picture and is caught again
  if (s.pic?.gag && s.hit >= 0 && s.hit < 4 && (s.mood === "glad" || s.is === "chase") && /^(?:houses-hop|door-swells|knees-knock)$/.test(s.pic.gag.what)) jump = [150, -70, 26, -8][s.hit];
  if (s.hit >= 0 && s.hit < 14 && s.pic?.gag) { o.s *= 1 + 0.02 * Math.max(0, take(s.hit)); on = true; }
  return on || jump ? { at: o, jump } : null;
}
const go = (o: At, f: FaceBox): FaceBox => { const c = Math.cos(o.a * RAD), n = Math.sin(o.a * RAD), x = (f.x - o.px) * o.s, y = (f.y - o.py) * o.s * o.sy; return { ...f, x: o.px + x * c - y * n + o.x, y: o.py + x * n + y * c + o.y, r: f.r * o.s }; };
export const page: StylePage = { at: (sf, dur, _fps, more) => {
  const own = (more?.own as Hose | null | undefined) ?? readOwn(null), s = put(sf, dur, own); if (!more || sf.pl.blackout > 0) return null;
  const w0 = where(s, sf.pl.talking ? sf.pl.speaker?.who : undefined), shift = Object.keys(s.moved).length > 0; if (!w0 && !shift && s.crown === undefined) return null;
  const { at: o, jump } = w0 ?? { at: { x: 0, y: 0, s: 1, sy: 1, a: 0, px: 0, py: 0 }, jump: 0 }, faces = sf.faces.map((f0) => { const m = s.moved[f0.who], f = m ? { ...f0, x: f0.x + m[0], y: f0.y + m[1] } : f0, q = go(o, f); return { ...q, y: q.y + jump }; });
  s.faces = s.faces.map((f) => faces.find((q) => q.who === f.who) ?? f); if (s.lead) { const l = s.lead as FaceBox; s.lead = faces.find((q) => q.who === l.who) ?? l; }
  return { faces, crown: s.crown ?? null, pics: true, draw: (_one: unknown, uid: string, pic?: (frame: number, key: string, small?: boolean) => React.ReactNode) => { if (!pic) return null; const one = <g transform={`translate(${f3(o.x + o.px)} ${f3(o.y + o.py)}) rotate(${f3(o.a)}) scale(${f3(o.s)} ${f3(o.s * o.sy)}) translate(${f3(-o.px)} ${f3(-o.py)})`}>{pic(s.f, "p0")}</g>; return <g><rect width={W} height={H} fill="#120c0a" />{jump ? <><clipPath id={`${uid}sc`}><rect width={W} height={H} /></clipPath><g id={`${uid}st`} transform={`translate(0 ${jump})`}><g clipPath={`url(#${uid}sc)`}>{one}</g></g><use href={`#${uid}st`} transform={`translate(0 ${jump > 0 ? -H - 26 : H + 26})`} /></> : one}</g>; } };
} };
