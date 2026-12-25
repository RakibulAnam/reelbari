import React from "react";
import type { ActorDraw } from "../../rig";
import { type P2 } from "../../../recipe";
import { alone, Held, WornOn, figureAt, seenOnly, inShape, type Fig, type FigGroup, type FigNow, type Region } from "../figure";
import { CLOTH, GOLD, INK, RED, along, hexMix, sew, sewAlong, threadOf, type Grain, type SewOptions, type Stitches } from "./thread";
import { Outline, Threads } from "./sew";

/**
 * People and animals, embroidered. Every region of the recipe's body is a patch of dark cloth under rows of its own
 * thread; the rows run along an arm and bend at its elbow, down a skirt, round a head of hair. A plum back stitch goes
 * round each lump of the body. Clothes get what a kantha gets: a sewn border at the hem, buti flowers, stripes.
 */
const f1 = (v: number) => v.toFixed(1), none = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
/** the thread for a body this tall, px: a child is sewn a little finer, never so fine that it closes up on a phone */
const needleFor = (tall: number) => { const k = Math.max(0.74, Math.min(1.16, 0.45 + tall * 0.00125)); return { gap: 8.2 * k, len: 21 * k, rest: 3.6 * k, w: 7.1 * k, line: Math.max(3.1, 4.7 * k) }; };
type Needle = ReturnType<typeof needleFor>;

const SKIN = new Set(["skin", "fur", "feather", "scale"]);
/** a tone of skin, a little warmer and richer than life, as cotton is dyed */
const yarn = (r: Region) => threadOf(r.color);
const seedOf = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973; return h; };

/** the bent line a group's threads follow, px, and half as wide as they go; null: they are straight */
function axisOf(fig: Fig, g: FigGroup): { pts: P2[]; wide: number } | null {
  const px = fig.px, limb = fig.frame.limbs.find((l) => l.limb.id === g.name);
  if (limb) return { pts: limb.points.map((p) => fig.at(p)), wide: Math.max(limb.limb.r0, limb.limb.r1, limb.limb.end) * px * 2.1 + 6 };
  return null;
}
function fill(r: Region, g: Grain, axis: { pts: P2[]; wide: number } | null, o: SewOptions): Stitches {
  return axis ? sewAlong(r.line, axis.pts, axis.wide, o) : sew(r.line, g, o);
}
/** which way the rows of a region run, from its own up */
function turn(r: Region): number {
  const p = r.part;
  if (p.what === "hair" || p.what === "beard") return 68; if (p.what === "head" || p.mat === "skin") return 8;
  if (p.what === "hat" || p.what === "worn") return 0; if (SKIN.has(p.mat)) return 14; if (p.what === "foot") return 0;
  return 90; // cloth hangs: its threads go down
}
/** the box of a region in its own turned frame */
function span(r: Region): { u0: number; u1: number; v0: number; v1: number; to: (u: number, v: number) => P2 } {
  const a = (r.grain.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), b = { u0: Infinity, u1: -Infinity, v0: Infinity, v1: -Infinity };
  for (const l of r.line) for (const [x, y] of l) { const dx = x - r.grain.x, dy = y - r.grain.y, u = dx * c + dy * s, v = -dx * s + dy * c; b.u0 = Math.min(b.u0, u); b.u1 = Math.max(b.u1, u); b.v0 = Math.min(b.v0, v); b.v1 = Math.max(b.v1, v); }
  return { ...b, to: (u, v) => [r.grain.x + u * c - v * s, r.grain.y + u * s + v * c] };
}
const star = (x: number, y: number, r: number, n = 4, a0 = 0) => { let d = ""; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * Math.PI, c = Math.cos(a) * r, s = Math.sin(a) * r; d += `M${f1(x - c)} ${f1(y - s)}L${f1(x - c * 0.3)} ${f1(y - s * 0.3)}M${f1(x + c * 0.3)} ${f1(y + s * 0.3)}L${f1(x + c)} ${f1(y + s)}`; } return d; };

/** what is sewn ON the cloth: its pattern, or a border and a few buti when it has none */
function trim(r: Region, n: Needle, tall: number, hem = true): React.ReactNode {
  const p = r.part, k = p.pattern && p.pattern !== "none" ? p.pattern : null, cloth = p.mat === "cloth" || p.what === "garment" || p.what === "sleeve" || p.what === "leg-cloth"; if ((!cloth && !k) || r.size < 46) return null;
  const t = threadOf(r.color), c2 = p.color2 ? threadOf(p.color2).tints[0] : t.light > 0.72 ? RED : t.light > 0.4 ? hexMix(CLOTH, "#ffffff", 0.3) : GOLD, b = span(r), inR = (q: P2) => inShape(r.line, q[0], q[1]), out: React.ReactNode[] = [];
  const row = (v: number, step: number, tooth: number) => { let d = ""; const i0 = Math.ceil(b.u0 / step), i1 = Math.floor(b.u1 / step); for (let i = i0; i < i1; i++) { const a = b.to(i * step, v + (i % 2 ? tooth : -tooth)), e = b.to((i + 0.8) * step, v + (i % 2 ? -tooth : tooth)); if (inR(a) && inR(e)) d += `M${f1(a[0])} ${f1(a[1])}L${f1(e[0])} ${f1(e[1])}`; } return d; };
  const lines = (every: number, across: boolean) => { let d = ""; const [lo, hi, l0, l1] = across ? [b.v0, b.v1, b.u0, b.u1] : [b.u0, b.u1, b.v0, b.v1], st = 13; for (let q = Math.ceil(lo / every); q * every < hi; q++) for (let i = Math.ceil(l0 / st); (i + 1) * st < l1; i++) { const a = across ? b.to(i * st, q * every) : b.to(q * every, i * st), e = across ? b.to((i + 0.76) * st, q * every) : b.to(q * every, (i + 0.76) * st); if (inR(a) && inR(e)) d += `M${f1(a[0])} ${f1(a[1])}L${f1(e[0])} ${f1(e[1])}`; } return d; };
  const w = n.w * 0.86, gap = Math.max(17, Math.min(34, tall * 0.052));
  if (k === "stripes") out.push(<path key="s" d={lines(gap, true)} stroke={c2} strokeWidth={w} />);
  else if (k === "checks") out.push(<path key="s" d={lines(gap * 1.25, true) + lines(gap * 1.25, false)} stroke={c2} strokeWidth={w * 0.85} />);
  else if (k === "dots" || k === "flowers" || (r.size > tall * 0.2 && p.of?.list === "garments" && t.light < 0.8)) {
    let d = "", mid = ""; const g = k === "dots" ? gap : gap * (k ? 1.5 : 2.1), R = k === "dots" ? gap * 0.2 : gap * (k ? 0.42 : 0.3);
    for (let j = Math.ceil(b.v0 / g); j * g < b.v1; j++) for (let i = Math.ceil(b.u0 / g) - 1; i * g < b.u1; i++) { const q = b.to((i + (j % 2 ? 0.5 : 0)) * g, j * g); if (!inR(q) || !inR([q[0] - R, q[1]]) || !inR([q[0] + R, q[1]]) || !inR([q[0], q[1] + R])) continue; if (k === "dots") d += `M${f1(q[0] - R * 0.5)} ${f1(q[1])}l${f1(R)} 0`; else { d += star(q[0], q[1], R, 3, 0.52); mid += `M${f1(q[0])} ${f1(q[1])}l.1 0`; } }
    out.push(<path key="d" d={d} stroke={c2} strokeWidth={k === "dots" ? w * 1.25 : w * 0.62} />, mid ? <path key="m" d={mid} stroke={GOLD} strokeWidth={w * 0.8} /> : null);
  }
  // the hem: a row of slanted stitches and a line under it, as on the edge of every quilt
  if (hem && p.of?.list === "garments" && b.v1 - b.v0 > 60 && p.what !== "sleeve") out.push(<path key="h" d={row(b.v1 - n.gap * 2.1, n.len * 0.62, n.gap * 0.42)} stroke={c2} strokeWidth={w * 0.8} />);
  return out.length ? <g {...none}>{out}</g> : null;
}

function regionArt(r: Region, n: Needle, axis: ReturnType<typeof axisOf>, tall: number, into?: FigGroup): React.ReactNode {
  const t = yarn(r), p = r.part;
  if (p.what === "glasses") return null; // sewn round the eyes, in face()
  if (r.mark) return <path key={r.key} d={r.d} fill={t.tints[0]} />;
  if (r.behind) return <g key={r.key}><path d={r.d} fill={hexMix(t.base, INK, 0.25)} fillRule="evenodd" /><Threads st={sew(r.line, { ...r.grain, rot: r.grain.rot + 90 }, { gap: n.gap, len: n.len, rest: n.rest })} t={{ ...t, tints: [t.tints[2], t.tints[2], t.base] }} w={n.w} plain /></g>;
  const small = r.size < 20, fine = r.size < 44 ? 0.72 : r.size < 80 ? 0.88 : 1, edge = into ? parts(r.line, true, into) : r.line.map((pts) => ({ pts, closed: true })), own = axis && p.what !== "hand" && p.what !== "foot" && p.what !== "held";
  const bareEdge = p.layer === 0 && (p.what === "limb" || p.what === "body" || p.what === "neck");
  return (
    <React.Fragment key={r.key}>
      <path d={r.d} fill={small ? t.tints[0] : t.base} fillRule="evenodd" {...(bareEdge || into ? {} : { stroke: hexMix(t.base, INK, 0.6), strokeWidth: n.line * 0.5 })} />
      {small ? null : <Threads st={fill(r, { ...r.grain, rot: r.grain.rot + turn(r) }, own ? axis : null, { gap: n.gap * fine, len: n.len * (p.mat === "skin" ? 0.86 : 1) * fine, rest: n.rest, seed: seedOf(p.id) })} t={t} w={n.w * fine} plain={r.size < 80} dull={r.size < 150} capped />}
      {own ? null : trim(r, n, tall, !into)}
      {bareEdge ? null : <path fill="none" d={edge.map((l) => along(l.pts, l.closed, 11 * fine, 3, { x: r.grain.x, y: r.grain.y, dx: Math.sin((r.grain.rot * Math.PI) / 180), dy: -Math.cos((r.grain.rot * Math.PI) / 180) })).join("")} stroke={hexMix(t.base, INK, 0.7)} strokeWidth={n.line * (p.what === "nose" || small ? 0.55 : 0.72)} />}
    </React.Fragment>
  );
}

/** a scar the story turns on: a pale crescent with three stitches across it, over the beard too */
function scar(g: FigGroup, n: Needle, says: string): React.ReactNode {
  const mouth = g.marks.find((m) => m.what === "mouth"), eyes = g.marks.filter((m) => m.what === "white"); if (!mouth || !eyes.length) return null;
  const ex = eyes.reduce((s, m) => s + m.c[0], 0) / eyes.length, ey = eyes.reduce((s, m) => s + m.c[1], 0) / eyes.length, up = mouth.c[1] - ey, k = /forehead/.test(says) ? -0.75 : /cheek/.test(says) ? 0.55 : 1.72, x = ex + (mouth.c[0] - ex) * (k > 1 ? 0.8 : Math.max(0, k)) + (/cheek/.test(says) ? up * 0.5 : 0), y = ey + up * k, R = Math.max(9, Math.abs(up) * 0.26);
  return <g {...none}><path d={`M${f1(x - R)} ${f1(y - R * 0.35)}Q${f1(x)} ${f1(y + R * 0.75)} ${f1(x + R)} ${f1(y - R * 0.35)}`} stroke="#f0b9a4" strokeWidth={n.line * 1.15} /><path d={[-0.5, 0, 0.5].map((q) => `M${f1(x + q * R)} ${f1(y - R * 0.22)}v${f1(R * 0.62)}`).join("")} stroke="#8d2f2f" strokeWidth={n.line * 0.5} /></g>;
}

/** the lines of a face on the deepest skins: in ink they would sink into it, so a shut eye, a brow and lips are sewn in light thread */
const faceLine = (g: FigGroup, fig: Fig, ink: string): string => { const c = (g.regions.find((r) => r.part.what === "head") ?? fig.groups.flatMap((q) => q.regions).find((r) => r.part.what === "head"))?.part.color; return c && threadOf(c).light < 0.24 ? "#dba878" : ink; };
/** the long eye of the quilts, seen from the front in a face seen from the side: an almond as long as half the face, the pupil hanging from its upper lid */
function longEye(g: FigGroup, n: Needle, fig: Fig): React.ReactNode {
  const { x, y, r, rot } = fig.head, m = g.marks.filter((q) => q.what === "white"), p = g.marks.find((q) => q.what === "pupil"), shut = g.marks.some((q) => q.what === "lid" && q.closed && !m.length) || !m.length;
  const ys = m[0]?.pts.map((q) => q[1]) ?? [0], open = Math.max(0.55, Math.min(1.5, (Math.max(...ys) - Math.min(...ys)) / (r * 0.44))), L = r * 0.41, h = r * 0.23 * open, look = p && m[0] ? Math.max(-0.4, Math.min(0.4, (p.c[0] - m[0].c[0]) / (r * 0.3))) : 0.15, w = n.line;
  const lid = `M${f1(-L)} ${f1(h * 0.12)}Q${f1(-L * 0.1)} ${f1(-h * 1.75)} ${f1(L)} 0`, low = `Q${f1(-L * 0.05)} ${f1(h * 1.35)} ${f1(-L)} ${f1(h * 0.12)}Z`;
  return <g transform={`translate(${f1(x)} ${f1(y)}) rotate(${f1(rot)}) translate(${f1(r * 0.44)} ${f1(-r * 0.02)})`}>{shut ? <path d={`M${f1(-L)} 0Q0 ${f1(h * 1.1)} ${f1(L)} 0`} {...none} stroke={faceLine(g, fig, INK)} strokeWidth={w * 1.2} /> : <><path d={lid + low} fill="#fffaf0" stroke={INK} strokeWidth={w * 0.7} strokeLinejoin="round" /><circle cx={f1(L * (0.05 + look * 0.8))} cy={f1(-h * 0.2)} r={f1(Math.min(h * 0.72, r * 0.17))} fill="#1f1226" /><path d={`${lid}`} {...none} stroke={INK} strokeWidth={w * 1.35} /></>}</g>;
}
function face(g: FigGroup, n: Needle, mood: string, fig: Fig): React.ReactNode {
  const folk = fig.body.form === "upright" && !fig.body.head.onBody && fig.view.yaw < 60 && !g.marks.some((m) => m.what === "visor") && g.marks.some((m) => m.what === "mouth" || m.what === "white" || m.what === "lid");
  const w = n.line, mouth = g.marks.find((m) => m.what === "mouth"), glad = mood === "happy" || mood === "nervous";
  // spectacles are one round of couched thread about each eye, a bridge between and an arm to the ear
  const eyes = g.regions.some((r) => r.part.what === "glasses") ? g.marks.filter((m) => m.what === "white").map((m) => { const xs = m.pts.map((p) => p[0]), ys = m.pts.map((p) => p[1]); return { x: m.c[0], y: m.c[1], rx: (Math.max(...xs) - Math.min(...xs)) / 2 + w * 0.95, ry: (Math.max(...ys) - Math.min(...ys)) / 2 + w * 0.95 }; }).sort((a, b) => a.x - b.x) : [];
  const specs = eyes.length ? <g {...none} stroke={INK} strokeWidth={w * 0.72}>{eyes.map((e, i) => <ellipse key={i} cx={f1(e.x)} cy={f1(e.y)} rx={f1(e.rx)} ry={f1(Math.max(e.ry, e.rx * 0.86))} />)}{eyes.length > 1 && eyes[1].x - eyes[1].rx > eyes[0].x + eyes[0].rx ? <path d={`M${f1(eyes[0].x + eyes[0].rx)} ${f1(eyes[0].y)}L${f1(eyes[1].x - eyes[1].rx)} ${f1(eyes[1].y)}`} /> : null}</g> : null;
  return <g>
    {mouth && glad ? g.marks.filter((m) => m.what === "pupil").map((m) => { const x = m.c[0] + (m.c[0] - mouth.c[0]) * 0.4, y = mouth.c[1] + (m.c[1] - mouth.c[1]) * 0.26, s = Math.max(3.4, Math.abs(m.c[1] - mouth.c[1]) * 0.17); return <path key={`b${m.id}`} d={star(x, y, s, 3)} {...none} stroke={RED} strokeWidth={Math.max(2, w * 0.55)} opacity={0.85} />; }) : null}
    {folk ? longEye(g, n, fig) : null}
    {g.marks.map((m) => {
      if (folk && /^(?:white|pupil|glint|lid)$/.test(m.what)) return null;
      switch (m.what) {
        // a white of satin stitch: spokes of thread from the edge
        case "white": { const R = Math.max(...m.pts.map((p) => Math.hypot(p[0] - m.c[0], p[1] - m.c[1]))); return <g key={m.id}><path d={m.d} fill="#fffaf0" stroke={INK} strokeWidth={w * 0.78} strokeLinejoin="round" />{R > 9 ? <path d={m.pts.filter((_, i) => i % 2 === 0).map((p) => `M${f1(m.c[0] + (p[0] - m.c[0]) * 0.84)} ${f1(m.c[1] + (p[1] - m.c[1]) * 0.84)}L${f1(m.c[0] + (p[0] - m.c[0]) * 0.5)} ${f1(m.c[1] + (p[1] - m.c[1]) * 0.5)}`).join("")} {...none} stroke="#d8cbb4" strokeWidth={1.3} /> : null}</g>; }
        case "pupil": return <path key={m.id} d={m.d} fill="#1f1226" />;
        case "glint": return <path key={m.id} d={m.d} fill="#fff" />;
        case "lid": return m.closed ? <g key={m.id}><path d={m.d} fill={threadOf(m.color).tints[2]} stroke={INK} strokeWidth={w * 0.5} strokeLinejoin="round" /></g> : <path key={m.id} d={m.d} {...none} stroke={faceLine(g, fig, INK)} strokeWidth={Math.max(w * 0.8, m.w * 0.8)} />;
        case "brow": return <path key={m.id} d={m.d} {...none} stroke={faceLine(g, fig, "#2a1722")} strokeWidth={Math.max(w * 1.15, m.w)} />;
        case "mouth": return m.closed ? <path key={m.id} d={m.d} fill={m.id === "beak" ? GOLD : "#6d1f2a"} stroke={INK} strokeWidth={w * 0.7} strokeLinejoin="round" /> : <path key={m.id} d={m.d} {...none} stroke={faceLine(g, fig, "#5a1a26")} strokeWidth={Math.max(w * 0.9, m.w * 0.85)} />;
        case "teeth": return <path key={m.id} d={m.d} fill="#fffaf0" />;
        case "tongue": return <path key={m.id} d={m.d} fill="#d8574e" />;
        case "visor": return <path key={m.id} d={m.d} fill={threadOf(m.color).tints[0]} stroke={INK} strokeWidth={w * 0.7} />;
      }
    })}
    {specs}
  </g>;
}

type Lines = { pts: P2[]; closed: boolean };
const pen = (l: Lines) => l.pts.map((p, i) => `${i ? "L" : "M"}${f1(p[0])} ${f1(p[1])}`).join("") + (l.closed ? "Z" : "");
/** what is left of some lines outside a group: a long shirt is one piece of cloth, so its upper half has no edge where it runs on into the skirt of it */
function parts(lines: P2[][], closed: boolean, g: FigGroup): Lines[] {
  return lines.flatMap((l) => {
    const out = l.map((p) => !g.line.some((q) => inShape([q], p[0], p[1]))); if (out.every(Boolean)) return [{ pts: l, closed }]; if (!out.some(Boolean)) return [];
    const from = closed ? out.findIndex((v, i) => v && !out[(i + l.length - 1) % l.length]) : 0, res: Lines[] = []; let run: P2[] = [];
    for (let i = 0; i < l.length; i++) { const k = (from + i) % l.length; if (out[k]) run.push(l[k]); else { if (run.length > 1) res.push({ pts: run, closed: false }); run = []; } }
    if (run.length > 1) res.push({ pts: run, closed: false }); return res;
  });
}
/** the body itself ends a little lower than the cloth over it: a region without the part of it that lies on the skirt */
function above(r: Region, g: FigGroup): Region {
  if (r.part.of?.list === "garments" || r.behind || !r.line.some((l) => l.some((p) => g.line.some((q) => inShape([q], p[0], p[1]))))) return r;
  const line = r.line.map((l) => l.filter((p) => !g.line.some((q) => inShape([q], p[0], p[1])))).filter((l) => l.length > 2); return { ...r, line, d: line.map((pts) => pen({ pts, closed: true })).join("") };
}
const wears = (g?: FigGroup) => new Set(g?.regions.filter((r) => r.part.of?.list === "garments" && r.part.what === "garment" && !r.behind).map((r) => r.part.of!.i));
/** one finger, straight up from the fist, whipped round with its own thread */
const Finger: React.FC<{ q: NonNullable<FigGroup["finger"]>; n: Needle }> = ({ q, n }) => {
  const t = threadOf(q.color), W = q.w * 0.95, l = q.l * 0.9, x = q.w * 1.05, d = `M${f1(-W)} 0L${f1(-W * 0.88)} ${f1(-l + W)}Q${f1(-W * 0.8)} ${f1(-l)} 0 ${f1(-l)}Q${f1(W * 0.85)} ${f1(-l)} ${f1(W * 0.92)} ${f1(-l + W)}L${f1(W)} 0`;
  let rows = ""; for (let y = n.gap * 0.4; y < l - W * 0.5; y += n.gap * 0.62) rows += `M${f1(-W * 0.5)} ${f1(-y)}L${f1(W * 0.5)} ${f1(-y - n.gap * 0.18)}`;
  return <g transform={`translate(${f1(q.x)} ${f1(q.y)}) rotate(${f1(q.rot)})`}><g transform={`translate(${f1(x)} 0)`}><path d={d} fill={t.base} stroke={INK} strokeWidth={n.line} strokeLinejoin="round" strokeLinecap="round" /><path d={rows} {...none} stroke={t.tints[0]} strokeWidth={n.w * 0.62} /></g><path d={`M${f1(-q.w * 1.5)} ${f1(q.w * 0.5)}Q${f1(-q.w * 0.4)} ${f1(-q.w * 0.9)} ${f1(q.w * 1.2)} ${f1(q.w * 0.1)}`} {...none} stroke={INK} strokeWidth={q.w * 1.7} /><path d={`M${f1(-q.w * 1.5)} ${f1(q.w * 0.5)}Q${f1(-q.w * 0.4)} ${f1(-q.w * 0.9)} ${f1(q.w * 1.2)} ${f1(q.w * 0.1)}`} {...none} stroke={t.tints[0]} strokeWidth={q.w * 1.7 - n.line * 1.7} /></g>;
};
/** spilt tea: a brown patch darned onto the cloth, darker round its edge, two drops running from it */
function spilt(s: NonNullable<FigGroup["stain"]>, n: Needle): React.ReactNode {
  const blob: P2[] = Array.from({ length: 26 }, (_, i) => { const a = (i / 26) * Math.PI * 2, k = s.r * (1 + 0.16 * Math.sin(a * 3 + 1) + 0.1 * Math.sin(a * 5)); return [s.x + Math.cos(a) * k * 0.9, s.y + Math.sin(a) * k * 1.12]; }), t = threadOf("#8a4a1c");
  const drop = (dx: number, l: number) => `M${f1(s.x + dx)} ${f1(s.y + s.r * 0.95)}v${f1(l)}`;
  return <g><path d={pen({ pts: blob, closed: true })} fill={t.base} /><Threads st={sew([blob], { x: s.x, y: s.y, rot: 0 }, { gap: n.gap * 0.8, len: n.len * 0.7, rest: n.rest, seed: 5 })} t={t} w={n.w * 0.8} plain /><path d={along(blob, true, n.len * 0.5, 2.6, { x: s.x, y: s.y, dx: 0, dy: -1 })} {...none} stroke="#4a2008" strokeWidth={n.line * 0.8} /><path d={drop(-s.r * 0.35, s.r * 0.8) + drop(s.r * 0.3, s.r * 0.5)} {...none} stroke={t.tints[2]} strokeWidth={n.w} strokeDasharray={`${f1(n.len * 0.4)} ${f1(n.w * 1.3)}`} /></g>;
}

/** the far side of long loose hair hangs behind the shoulders, not down the front of the dress */
const fallen = (r: Region) => r.behind && r.part.what === "hair";
/** a knot of hair at the back of a head that looks at us is behind that head, whoever drew it (a game brings its own people, with no camera of theirs) */
const nape = (g: FigGroup, fig: Fig, n: Needle): React.ReactNode => {
  // whoever turns their back shows hair down to the collar: a bare round there reads as a face without eyes
  if (g.name !== "head" || g.marks.length) return null; const h = g.regions.find((r) => r.part.what === "hair" && !r.behind), s = g.regions.find((r) => r.part.what === "head"); if (!h || !s || /bald/.test(fig.body.recipe.hair.style)) return null;
  const ys = s.line.flat().map((p) => p[1]), y0 = Math.min(...ys), low = y0 + (Math.max(...ys) - y0) * 0.86, cut = s.line.map((l) => l.map((p): P2 => [p[0], Math.min(p[1], low)])), t = yarn(h);
  return <g><path d={cut.map((pts) => `M${pts.map((p) => `${f1(p[0])} ${f1(p[1])}`).join("L")}Z`).join("")} fill={t.base} /><Threads st={sew(cut, { ...h.grain, rot: h.grain.rot + 84 }, { gap: n.gap, len: n.len, rest: n.rest, seed: 11 })} t={t} w={n.w} /></g>;
};
/** (see fallen) */
const knot = (r: Region, fig: Fig) => fallen(r) || (r.part.what === "worn" && r.part.mat === "hair" && Math.abs(fig.view.yaw) < 100);
/** an outline in whole pixels, every third point: under a rim this wide nobody sees the difference, and it is a tenth of the text */
const rough = (l: P2[]): string => { let d = "", x = 0, y = 0; l.forEach((p, i) => { if (i % 3 && i !== l.length - 1) return; const X = Math.round(p[0]), Y = Math.round(p[1]); d += d ? `l${X - x} ${Y - y}` : `M${X} ${Y}`; x = X; y = Y; }); return `${d}Z`; };
/** a figure is a patch of its own: a rim of bare cloth and one round of running stitch that follows it wherever it goes */
const Rim: React.FC<{ fig: Fig; n: Needle; dark?: boolean }> = ({ fig, n, dark }) => {
  const d = fig.groups.map((g) => g.line.map(rough).join("")).join(""), w = n.w * 1.5;
  return <g fill="none" strokeLinejoin="round"><path d={d} stroke={dark ? "#8fa2dc" : "#b4574a"} strokeWidth={w * 2 + n.line * 2.1} strokeDasharray={`${f1(n.len * 0.8)} ${f1(n.len * 0.5)}`} /><path d={d} stroke={dark ? "#33437e" : CLOTH} strokeWidth={w * 2} /></g>;
};
export const FigArt: React.FC<{ fig: Fig; mood?: string; dark?: boolean }> = ({ fig, mood = "neutral", dark }) => {
  const tall = fig.body.H * fig.px, n = needleFor(tall), skirt = fig.groups.find((g) => g.name === "skirt"), hung = wears(skirt);
  // the torso's half of a garment that runs on into the skirt; and the seat of the trousers beneath it, which nobody sees
  const shared = (r: Region) => r.part.what === "garment" && r.part.of?.list === "garments" && hung.has(r.part.of.i), under = (r: Region) => r.part.what === "garment" && r.part.of?.list === "garments" && !hung.has(r.part.of.i) && fig.body.recipe.garments[r.part.of.i]?.slot === "bottom";
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      {fig.shadow ? <path d={ground(fig.shadow, n)} {...none} stroke={dark ? "#a9b6e6" : "#8a4a52"} strokeWidth={n.w * 0.8} /> : null}
      <Rim fig={fig} n={n} dark={dark} />
      {fig.groups.flatMap((g) => g.regions.filter((r) => knot(r, fig)).map((r) => <g key={`f${g.name}${r.key}`}><path d={r.d} {...none} stroke={INK} strokeWidth={n.line * 1.6} />{regionArt(r, n, null, tall)}</g>))}
      {fig.groups.map((g) => {
        const art = (): React.ReactNode => {
          const axis = axisOf(fig, g), o = g.regions[0]?.grain ?? { x: 0, y: 0, rot: 0 }, tip = axis?.pts, end = tip && tip.length > 1 ? tip[tip.length - 1] : null, a = (o.rot * Math.PI) / 180;
          const was = end && tip ? tip.slice(0, -1).reverse().find((q) => Math.hypot(q[0] - end[0], q[1] - end[1]) > 4) : null, both = g.name === "torso" && skirt && g.regions.some(shared) ? skirt : null, ink: Lines[] = both ? g.ink.flatMap((l) => parts([l.pts], l.closed, both)) : g.ink, ray = end && was ? { x: was[0], y: was[1], dx: end[0] - was[0], dy: end[1] - was[1] } : { x: o.x, y: o.y, dx: Math.sin(a), dy: -Math.cos(a) };
          return <>
            <path d={both ? g.regions.filter((r) => !under(r) && !r.behind).map((r) => above(r, both).d).join("") : g.d} fill={threadOf((both && g.regions.find(shared) || g.regions[0])?.color).base} fillRule={both ? "nonzero" : "evenodd"} />
            {(both ? g.regions.map((r) => above(r, both)) : g.regions).map((r) => (knot(r, fig) || (both && under(r)) ? null : regionArt(r, n, axis, tall, both && shared(r) ? both : undefined)))}
            {nape(g, fig, n)}{g.marks.length ? face(g, n, mood, fig) : null}{g.marks.length ? fig.body.recipe.face.marks.filter((m) => /scar/.test(m)).map((m) => <React.Fragment key={m}>{scar(g, n, m)}</React.Fragment>) : null}
            {g.stain ? spilt(g.stain, n) : null}
            <Outline under={both ? ink.map(pen).join("") : g.inkD} d={ink.map((l) => along(l.pts, l.closed, n.len * 0.74, 2.8, ray)).join("")} w={n.line} />
            {g.finger ? <Finger q={g.finger} n={n} /> : null}
          </>;
        };
        return <g key={g.name}><Held of={g} />{art()}<WornOn of={g} /></g>;
      })}
    </g>
  );
};
/** the ground under somebody: two short rows of indigo stitches */
function ground(s: NonNullable<Fig["shadow"]>, n: Needle): string {
  let d = ""; const per = n.len + n.rest * 2; for (const [j, k] of [[0, 1], [1, 0.72]] as const) { const R = s.rx * k, y = s.y + 3 + j * n.gap * 1.2; for (let i = Math.ceil(-R / per); (i + 0.7) * per < R; i++) d += `M${f1(s.x + (i + j * 0.5) * per)} ${f1(y)}l${f1(n.len)} 0`; } return d;
}

/** a pose that stands is the same Fig (figureAt), and so the same drawing: its tree is not worked out again */
const Still = React.memo(FigArt);
/** how the old quilts turn a body: the face from the side, the chest nearly to us, the feet the way they go. Whoever is seen from behind stays so */
const TURN = { head: 48, trunk: 24, legs: 78 };
export const Actor: React.FC<{ d: ActorDraw }> = ({ d }) => {
  const m = d.now ?? alone(d), yaw = Math.abs((m.a as { seen?: { yaw: number } }).seen?.yaw ?? 45), n: FigNow = yaw > 105 || m.a.ride ? m : { ...m, turn: TURN };
  return <Still fig={figureAt(seenOnly(n, d.win))} mood={n.a.mood} dark={d.dark} />;
};
