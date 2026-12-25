import { isWeak } from "./mood";
import React from "react";
import type { ActorDraw } from "../../rig";
import { type P2 } from "../../../recipe";
import { lum, parse } from "../../restyle";
import { useQuality } from "../../quality";
import { spiritOf, type Spirit } from "../../spirit";
import { alone, Held, WornOn, figureAt, seenOnly, scan, soft, type Fig, type FigGroup, type Region } from "../figure";
import { INK, LX, LY, PAPER, atNight, blend, boxOf, dotsIn, flesh, outside, pen, print, rowsOf, shadeOf, shineOf, strip, swell, type Page } from "./ink";

/**
 * People and animals as an inker draws them: a brush line that swells away from the light, one flat colour per thing
 * laid down a hair off its line, a hard shadow whose edge breaks into dots, and solid black wherever it is dark: hair,
 * black cloth, the underside of a hat, the ground at their feet. The dots are the page's, so they stay where they are
 * when somebody walks through them.
 */
const f1 = (v: number) => v.toFixed(1);
const inkFor = (tall: number) => Math.max(3, Math.min(8, 2 + tall * 0.0086));
const darkOf = (c: string) => lum(parse(c) ?? [128, 128, 128]);
type Look = { w: number; at: Page; gap: number; night: boolean; /** for a weak device or a small panel: one pass of ink where there are three */ lean?: boolean; /** far away on a weak device: flat colour and a line, nothing inside */ far?: boolean };

function pattern(r: Region, w: number, col: string): React.ReactNode {
  const k = r.part.pattern; if (!k || k === "none" || r.size < 30) return null;
  const { x, y, rot } = r.grain, gap = Math.max(13, r.size * 0.13), run = (a: number, g: number) => scan(r.line, a, g, x, y).map(([p, q]) => `M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}`).join("");
  if (k === "dots" || k === "flowers") {
    let d = "", n = 0; scan(r.line, rot, gap, x, y).forEach(([a, b], i) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let u = gap * (i % 2 ? 0.45 : 0.95); u < l - 5 && n < 60; u += gap * 1.25, n++) d += `M${f1(a[0] + ((b[0] - a[0]) * u) / l)} ${f1(a[1] + ((b[1] - a[1]) * u) / l)}h.01`; });
    return <path d={d} {...pen(gap * 0.42, col)} />;
  }
  if (k === "checks") return <path d={run(rot, gap) + run(rot + 90, gap)} {...pen(w * 0.95, col)} />;
  return <path d={run(rot, gap)} {...pen(gap * 0.4, col)} strokeLinecap="butt" />;
}

/** a part's own line, left open where the limb grows out of the trunk: sleeve and coat are one cloth */
function openLine(r: Region, j: FigGroup["joint"]): string {
  if (!j) return r.d; const R = j.r * 1.25, out: string[] = []; for (const l of r.line) {
    const n = l.length, off = l.map(([x, y]) => Math.hypot(x - j.x, y - j.y) > R); if (off.every(Boolean)) { out.push(`M${l.map((p) => p.map(f1).join(" ")).join("L")}Z`); continue; }
    const s = off.findIndex((q, i) => q && !off[(i + n - 1) % n]); let run: string[] = []; if (s < 0) continue;
    for (let i = 0; i <= n; i++) { const q = (s + i) % n; if (off[q] && i < n) run.push(l[q].map(f1).join(" ")); else { if (run.length > 1) out.push(`M${run.join("L")}`); run = []; } }
  } return out.join("");
}
/** where cloth is pulled: strokes of the brush that run out from the inside of a bent elbow or knee, and from the armpit across the chest */
function folds(fig: Fig, g: FigGroup, w: number): string {
  const px = fig.px, cloth = g.regions.find((r) => r.part.layer > 0 && !r.behind && !r.mark && r.part.what === "garment"); if (!cloth || cloth.size < 40) return "";
  const cut = (x: number, y: number, a: number, l: number, q: number) => { const c = Math.cos(a), s = Math.sin(a); return `M${f1(x - s * q)} ${f1(y + c * q)}Q${f1(x + c * l * 0.5 - s * l * 0.16)} ${f1(y + s * l * 0.5 + c * l * 0.16)} ${f1(x + c * l)} ${f1(y + s * l)}Q${f1(x + c * l * 0.5 - s * l * 0.02)} ${f1(y + s * l * 0.5 + c * l * 0.02)} ${f1(x + s * q)} ${f1(y - c * q)}Z`; };
  if (g.kind === "arm" || g.kind === "leg") {
    const l = fig.frame.limbs.find((q) => q.limb.id === g.name); if (!l || l.points.length !== 3) return ""; const [a, b, c] = l.points.map((p) => fig.atOf(g.name, p)), r = ((l.limb.r0 + l.limb.r1) / 2) * px, u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]], lu = Math.hypot(u[0], u[1]) || 1, lv = Math.hypot(v[0], v[1]) || 1, m = [u[0] / lu + v[0] / lv, u[1] / lu + v[1] / lv], bend = Math.hypot(m[0], m[1]);
    // a sleeve that ends above the elbow has nothing to fold there
    if (!cloth.line.some((q) => { let n = 0; for (const p of q) if (Math.hypot(p[0] - b[0], p[1] - b[1]) < r * 2.2) n++; return n > 3; })) return "";
    const len = r * 1.5, q = w * 0.62; if (bend < 0.35) { const x = Math.atan2(v[1], v[0]); return cut(b[0] - Math.cos(x + 1.57) * r * 0.85, b[1] - Math.sin(x + 1.57) * r * 0.85, x + 1.15, len * 0.9, q); }
    const dir = Math.atan2(m[1], m[0]), x = b[0] + (m[0] / bend) * r * 0.92, y = b[1] + (m[1] / bend) * r * 0.92; return [-0.62, 0.05, 0.7].map((e, i) => cut(x, y, dir + Math.PI + e, len * [1.05, 0.75, 1.15][i], q)).join("");
  }
  if (g.kind !== "torso") return "";
  const b = cloth.whole ?? boxOf(cloth.line), W = b.x1 - b.x0, H = b.y1 - b.y0; if (W < 40) return "";
  return cut(b.x0 + W * 0.16, b.y0 + H * 0.36, 0.55, W * 0.3, w * 0.6) + cut(b.x1 - W * 0.14, b.y0 + H * 0.4, 2.5, W * 0.34, w * 0.7) + cut(b.x1 - W * 0.1, b.y1 - H * 0.24, 2.75, W * 0.4, w * 0.7) + cut(b.x0 + W * 0.12, b.y1 - H * 0.2, 0.3, W * 0.26, w * 0.6);
}

function regionArt(r: Region, k: Look, solo: boolean, joint: FigGroup["joint"] = null): React.ReactNode {
  const p = r.part, body = p.layer === 0 && (p.mat === "skin" || p.mat === "fur" || p.mat === "feather" || p.mat === "scale"), hair = p.mat === "hair" || p.what === "hair" || p.what === "beard", { w, at, gap, lean } = k;
  const raw = body ? flesh(p.color) : print(p.color), base = k.night ? blend(raw, atNight(raw), 0.22) : raw, y = darkOf(p.color), /* (skin is never the black plate: a face without its lines is nobody) */ black = !(body && p.mat === "skin") && y < 0.2 || (hair && y < 0.36);
  if (p.what === "nose") return <Nose key={r.key} r={r} w={w} fill={base} tone={shadeOf(base)} black={black} />;
  if (p.what === "glasses") return null; // (Rims)
  if (r.mark) return <path key={r.key} d={r.d} fill={y < 0.2 ? INK : base} />;
  // what is seen behind somebody (the inside of a skirt, long hair at the back) is simply black
  if (r.behind) return <path key={r.key} d={r.d} fill={black ? INK : blend(shadeOf(base), INK, 0.45)} stroke={INK} strokeWidth={w * 0.9} strokeLinejoin="round" />;
  const small = r.size < 26 || !!k.far, line = solo || (p.layer === 0 && (p.what === "limb" || p.what === "body" || p.what === "neck")) ? null : <path d={joint && p.layer > 0 ? openLine(r, joint) : r.d} {...pen(p.what === "ear" || p.what === "hand" ? w * 0.62 : w * 0.8)} />;
  if (black) {
    // solid black, with the light combed along its lit side
    const g = Math.max(4, w) * (lean ? 1.7 : 1), rows = small ? [] : rowsOf(r.line, g, at), hot = shineOf(p.color), wide = Math.min(r.size * 0.24, 30);
    const shine = strip(rows, g, at, (a, b, n) => { const l = b - a; if (l < g * 4) return null; const s = a + Math.min(l * 0.16, 12), tooth = n % 3 === 0 ? 0.35 : n % 3 === 1 ? 1 : 0.66; return [s, s + Math.min(l * 0.3, wide) * (hair ? tooth : 0.8)]; });
    return <g key={r.key}><path d={r.d} fill={INK} fillRule="evenodd" />{shine ? <path d={shine} fill={hot} /> : null}{pattern(r, w, p.color2 ? print(p.color2) : hot)}</g>;
  }
  const dark = shadeOf(base), rows = small ? [] : rowsOf(r.line, gap, at), edgy = lean ? 9 : 5, fine = small ? [] : gap > edgy ? rowsOf(r.line, edgy, at) : rows;
  const clean = p.what === "head" || p.what === "ear", deep = (l: number) => Math.min(l * (clean ? 0.17 : 0.3), 15 + r.size * 0.07), hard = strip(fine, Math.min(edgy, gap), at, (a, b) => [b - deep(b - a), b]);
  const g5 = Math.min(edgy, gap), core = !small && p.what === "garment" && r.size > 60 ? strip(fine, g5, at, (a, b, n) => { const l = b - a; return l < 26 ? null : [b - deep(l) * (0.42 + 0.16 * Math.sin(n * 0.55)), b]; }) : "";
  /* after dark a lamp draws the lit edge of everybody, whatever the colour of their skin */
  const rim = k.night && !small && !hair ? strip(fine, g5, at, (a, b) => (b - a < 16 ? null : [a + w * 0.3, a + w * 0.3 + Math.max(3, Math.min(9, (b - a) * 0.07))])) : "";
  // (a face drawn small has no dots: a few coarse ones on a cheek are a rash)
  const mid = lean && clean ? [] : dotsIn(rows, gap, at, (u, a, b) => { const l = b - a, s = b - deep(l), run = Math.min(l * (clean ? 0.22 : 0.42), gap * (clean ? 3 : lean ? 2.6 : 5.5)); return u > s ? 0 : 0.95 * (1 - (s - u) / run); }, lean ? 3 : 7);
  // (one closed shape: its colour and its line are one path)
  const one = lean && !!line && !(joint && p.layer > 0) && !r.behind;
  return (
    <g key={r.key}>
      <path d={r.d} fill={small || lean ? base : PAPER} fillRule="evenodd" {...(one ? { stroke: INK, strokeWidth: p.what === "ear" || p.what === "hand" ? w * 0.62 : w * 0.8, strokeLinejoin: "round" as const } : {})} />
      {small || lean ? null : <path d={r.d} fill={base} fillRule="evenodd" transform={joint ? undefined : `translate(${f1(at.flip ? -w * 0.42 : w * 0.42)} ${f1(w * 0.36)})`} />}
      {pattern(r, w, p.color2 ? (darkOf(p.color2) < 0.2 ? INK : print(p.color2)) : dark)}
      {hard ? <path d={hard} fill={dark} /> : null}
      {mid.map((q) => <path key={q.w} d={q.d} {...pen(q.w, dark)} />)}
      {/* the far edge of cloth goes over into solid black: that is what gives a body its weight */}
      {core ? <path d={core} fill={INK} /> : null}
      {rim ? <path d={rim} fill={clean ? "#ffd98a" : "#8fb4ff"} /> : null}
      {/* pale hair and fur get a few strokes of the brush */}
      {hair && !small ? <path d={strip(fine, g5, at, (a, b, n) => { const l = b - a; if (n % 4 || l < 14) return null; return [a + l * 0.45, a + l * 0.5]; })} fill={INK} /> : null}
      {one ? null : line}
    </g>
  );
}

/** A nose is an open hook: skin all over, one line round its tip and under it, and a little shade on the far side. */
const Nose: React.FC<{ r: Region; w: number; fill: string; tone: string; black: boolean }> = ({ r, w, fill, tone, black }) => {
  const l = r.line.reduce((a, b) => (b.length > a.length ? b : a), r.line[0] ?? []), b = boxOf([l]), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2; if (l.length < 4) return null;
  if (black) return <path d={r.d} fill={INK} />;
  // from the bridge in front, round the tip, to just past the far nostril: the rest of its outline stays open
  const n = l.length, ang = l.map(([x, y]) => (Math.atan2((y - cy) / Math.max(1, b.y1 - b.y0), (x - cx) / Math.max(1, b.x1 - b.x0)) * 180) / Math.PI), on = ang.map((a) => a > -28 && a < 158), first = on.findIndex((q, i) => q && !on[(i + n - 1) % n]), run: P2[] = [];
  for (let k = 0; first >= 0 && k < n && on[(first + k) % n]; k++) run.push(l[(first + k) % n]);
  return <g><path d={r.d} fill={fill} stroke={fill} strokeWidth={Math.max(3, (b.y1 - b.y0) * 0.16)} strokeLinejoin="round" /><path d={`M${f1(b.x0 + (b.x1 - b.x0) * 0.2)} ${f1(b.y1 - (b.y1 - b.y0) * 0.2)}Q${f1(cx)} ${f1(b.y1)} ${f1(b.x1 - (b.x1 - b.x0) * 0.16)} ${f1(b.y1 - (b.y1 - b.y0) * 0.24)}Q${f1(cx)} ${f1(b.y1 - (b.y1 - b.y0) * 0.24)} ${f1(b.x0 + (b.x1 - b.x0) * 0.2)} ${f1(b.y1 - (b.y1 - b.y0) * 0.2)}Z`} fill={tone} />{run.length > 2 ? <path d={soft(run, false)} {...pen(Math.max(2, w * 0.6))} /> : null}</g>;
};
/** which side of a turned face is round the corner (its eye would be a sliver, its brow and its lens loose strokes in the air), or 0 */
const farSide = (fig: Fig): number => { const h = fig.frame.bones.head, y = (fig.view.yaw * Math.PI) / 180, up = Math.sin(y), c = Math.cos(y); if (!h || fig.view.pitch) return 0; return fig.body.face.eyes.find((e) => e.side && [0, 1, 2].map((i) => h.x[i] * e.n[0] + h.y[i] * e.n[1] + h.z[i] * e.n[2]).reduce((z, v, i) => z + v * [-up, 0, c][i], 0) < (fig.body.recipe.face.eyes.glasses ? /* (a lens stands off the face, and is a loose ring beside it sooner) */ 0.54 : 0.36))?.side ?? 0; };
/** Glasses: two thin rims round the eyes with a bridge, true circles on the turned head; the eyes and the skin show through them, lighter than the face around: dark rings on a dark face are a mask. */
const Rims: React.FC<{ fig: Fig; w: number; far: number }> = ({ fig, w, far }) => {
  const b = fig.body, h = fig.frame.bones.head, face = b.recipe.face.eyes; if (!face.glasses || !h || !b.face.eyes.length || (fig.view.real && Math.cos((fig.view.yaw * Math.PI) / 180) < 0 /* the back of a head has no spectacles */)) return null;
  const on = (p: readonly number[]) => fig.at([0, 1, 2].map((i) => h.p[i] + h.x[i] * p[0] + h.y[i] * p[1] + h.z[i] * p[2]) as [number, number, number]);
  const rims = b.face.eyes.filter((e) => !far || e.side !== far).map((e) => { const r = e.r * 1.4, z = e.at[2] + e.r * 0.5; return { at: [e.at[0], e.at[1], z], r, line: [...Array(20)].map((_, i) => { const a = (i / 20) * Math.PI * 2; return on([e.at[0] + Math.cos(a) * r, e.at[1] + Math.sin(a) * r * (face.glasses === "square" ? 0.8 : 1), z]); }) }; }).sort((p, q) => p.at[0] - q.at[0]);
  const [l, r] = rims;
  // from the side: one lens, a stub of the bridge over the nose and the arm back to the ear
  if (far) { const e = l.at, s = Math.sign(e[0]) || -1, arm = [on([e[0] + s * l.r, e[1] + l.r * 0.12, e[2]]), on([s * b.head.rx * 0.98, e[1] + l.r * 0.2, 0])], stub = [on([e[0] - s * l.r, e[1] + l.r * 0.15, e[2]]), on([0, e[1] + l.r * 0.1, e[2] + l.r * 0.35])]; return <path d={soft(l.line) + [arm, stub].map((q) => `M${q.map((p) => p.map(f1).join(" ")).join("L")}`).join("")} {...pen(Math.max(2, w * 0.6))} />; }
  const bridge = l && r ? [on([l.at[0] + l.r, l.at[1] + l.r * 0.15, l.at[2]]), on([r.at[0] - r.r, r.at[1] + r.r * 0.15, r.at[2]])] : null;
  return <path d={rims.map((q) => soft(q.line)).join("") + (bridge && l.at[0] + l.r < r.at[0] - r.r ? `M${bridge.map((q) => q.map(f1).join(" ")).join("L")}` : "")} {...pen(Math.max(2, w * 0.45))} fill="#ffffff" fillOpacity={0.34} />;
};
/** One finger up from a closed hand: it grows from the thumb's edge of the fist, the other three lie curled beside it with the thumb across them, so nobody can read it as anything else. */
const Finger: React.FC<{ q: NonNullable<FigGroup["finger"]>; w: number }> = ({ q, w }) => {
  const c = flesh(q.color), R = q.w / 0.36, W = R * 0.31, x = R * 0.62, l = R * 2.05, s = shadeOf(c), o = { fill: c, stroke: INK, strokeWidth: w * 0.72, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  return (
    <g transform={`translate(${f1(q.x)} ${f1(q.y)}) rotate(${f1(q.rot)})`}>
      <path d={`M${f1(x - W)} ${f1(R * 0.1)}L${f1(x - W * 0.92)} ${f1(-l + W)}Q${f1(x - W * 0.85)} ${f1(-l)} ${f1(x)} ${f1(-l)}Q${f1(x + W * 0.9)} ${f1(-l)} ${f1(x + W * 0.95)} ${f1(-l + W)}L${f1(x + W)} ${f1(R * 0.25)}`} {...o} />
      <path d={`M${f1(x + W * 0.48)} ${f1(-l * 0.86)}L${f1(x + W * 0.52)} ${f1(-R * 0.1)}`} {...pen(W * 0.42, s)} strokeLinecap="butt" />
      {[-0.86, -0.4, 0.06].map((u, i) => <path key={u} d={`M${f1((u - 0.23) * R)} ${f1(R * 0.12)}V${f1(-R * (0.62 + i * 0.09))}Q${f1((u - 0.2) * R)} ${f1(-R * (0.92 + i * 0.09))} ${f1(u * R)} ${f1(-R * (0.94 + i * 0.09))}Q${f1((u + 0.2) * R)} ${f1(-R * (0.92 + i * 0.09))} ${f1((u + 0.23) * R)} ${f1(-R * (0.62 + i * 0.09))}V${f1(R * 0.12)}`} {...o} />)}
      <path d={`M${f1(R * 0.95)} ${f1(R * 0.42)}C${f1(R * 0.9)} ${f1(-R * 0.16)} ${f1(R * 0.2)} ${f1(-R * 0.3)} ${f1(-R * 0.36)} ${f1(-R * 0.14)}C${f1(-R * 0.62)} ${f1(R * 0.02)} ${f1(-R * 0.5)} ${f1(R * 0.26)} ${f1(-R * 0.24)} ${f1(R * 0.24)}C${f1(R * 0.1)} ${f1(R * 0.24)} ${f1(R * 0.3)} ${f1(R * 0.4)} ${f1(R * 0.4)} ${f1(R * 0.7)}`} {...o} />
    </g>
  );
};
/** An open hand laid against somebody's cheek: the fingers up along the jaw, the thumb to the side. It is drawn over the fist the arm ends in. */
const Palm: React.FC<{ x: number; y: number; r: number; color: string; w: number }> = ({ x, y, r, color, w }) => {
  const c = flesh(color), o = { fill: c, stroke: INK, strokeWidth: w * 0.7, strokeLinejoin: "round" as const, strokeLinecap: "round" as const }, q = (v: number) => f1(v * r);
  return <g transform={`translate(${f1(x)} ${f1(y)}) rotate(-8)`}>
    {[[-0.62, 1.32], [-0.2, 1.62], [0.22, 1.66], [0.62, 1.42]].map(([u, l]) => <path key={u} d={`M${q(u - 0.21)} ${q(-0.3)}V${q(-l + 0.2)}Q${q(u - 0.2)} ${q(-l)} ${q(u)} ${q(-l)}Q${q(u + 0.2)} ${q(-l)} ${q(u + 0.21)} ${q(-l + 0.2)}V${q(-0.3)}`} {...o} />)}
    <path d={`M${q(-0.83)} ${q(-0.46)}C${q(-1.02)} ${q(0.2)} ${q(-0.8)} ${q(0.92)} ${q(-0.1)} ${q(0.95)}C${q(0.5)} ${q(0.95)} ${q(0.8)} ${q(0.5)} ${q(0.83)} ${q(-0.46)}`} {...o} /><path d={`M${q(-0.76)} ${q(0.42)}C${q(-1.2)} ${q(0.22)} ${q(-1.42)} ${q(-0.2)} ${q(-1.36)} ${q(-0.56)}C${q(-1.26)} ${q(-0.84)} ${q(-0.98)} ${q(-0.72)} ${q(-0.94)} ${q(-0.44)}C${q(-0.88)} ${q(-0.16)} ${q(-0.7)} ${q(-0.06)} ${q(-0.5)} ${q(-0.02)}`} {...o} />
    <path d={`M${q(-0.8)} ${q(-0.44)}H${q(0.8)}`} fill="none" stroke={c} strokeWidth={f1(w * 1.1)} />
  </g>;
};
const BLOT = "M-40 -6C-44 -26 -24 -30 -14 -26C-6 -40 18 -36 22 -24C38 -26 46 -8 36 2C44 14 26 24 16 20L13 44C12 52 4 52 4 44L2 22C-10 30 -26 26 -27 14C-40 14 -44 4 -40 -6Z";
/** what was spilled on their clothes: a brown plate, darker dots in it, drops round it and one run down */
const Blot: React.FC<{ x: number; y: number; r: number; w: number }> = ({ x, y, r, w }) => { const k = r / 40; return <g transform={`translate(${f1(x)} ${f1(y)}) scale(${k.toFixed(2)})`}><path d={BLOT} fill="#9a4a14" stroke={INK} strokeWidth={(w * 0.6) / k} strokeLinejoin="round" /><path d="M-22 -8h.01M-12 -16h.01M-2 -8h.01M8 -16h.01M18 -8h.01M-12 0h.01M8 0h.01M-2 8h.01M18 8h.01M-20 8h.01M8 16h.01M28 -2h.01" {...pen(6.4, "#5a2208")} /><path d="M-52 -22a5 6 0 1 0 .1 0M46 -26a4 5 0 1 0 .1 0M44 18a5 6 0 1 0 .1 0M-40 28a4 5 0 1 0 .1 0" fill="#9a4a14" stroke={INK} strokeWidth={(w * 0.4) / k} /></g>; };

/** the shadow one lump throws on what is behind it: a head on a chest, an arm on a coat */
function thrown(on: FigGroup, by: { x: number; y: number; r: number }, k: Look): string {
  const at = k.at, s = at.flip ? -1 : 1, cx = at.x + s * by.x, cy = at.y + by.y, cu = cx * LX + cy * LY, cv = -cx * LY + cy * LX, g = 5;
  return strip(rowsOf(on.line, g, at), g, at, (a, b, n) => { const h = by.r * by.r - (n * g - cv) ** 2; if (h <= 0) return null; const q = Math.sqrt(h), lo = Math.max(a, cu - q), hi = Math.min(b, cu + q); return hi > lo ? [lo, hi] : null; });
}

function face(g: FigGroup, w: number, mood: string, far = 0): React.ReactNode {
  const eye = Math.max(...g.marks.filter((m) => m.what === "white").map((m) => { const b = boxOf([m.pts]); return b.x1 - b.x0; }), 0);
  return <g>{g.marks.map((m) => {
    if (far && m.id.replace(/^(?:eye|brow)|[a-z]+$/g, "") === String(far) && /^(?:eye|brow)/.test(m.id)) return null;
    switch (m.what) {
      case "white": return <g key={m.id}><path d={m.d} fill="#ffffff" stroke={INK} strokeWidth={Math.max(1.6, w * 0.42)} /><path d={upper(m.pts)} {...pen(Math.max(2.2, w * 0.8))} /></g>;
      case "pupil": return <path key={m.id} d={m.d} fill={INK} stroke={INK} strokeWidth={eye ? w * 0.15 : w * 0.6} />;
      case "glint": return <path key={m.id} d={m.d} fill="#ffffff" stroke="#ffffff" strokeWidth={1} />;
      case "lid": return m.closed ? <g key={m.id}><path d={m.d} fill={shadeOf(flesh(m.color))} /><path d={edge(m.pts)} {...pen(w * 0.75)} /></g> : <path key={m.id} d={m.d} {...pen(Math.max(w * 0.8, m.w * 0.8))} />;
      case "brow": return <path key={m.id} d={brow(m.pts, Math.max(w * 0.85, m.w * 0.85), mood === "angry" || mood === "stern")} fill={INK} transform={`translate(0 ${f1(-eye * (mood === "angry" || mood === "stern" ? 0.06 : 0.17))})`} />;
      case "mouth": return m.closed ? <path key={m.id} d={m.d} fill={m.id === "beak" ? "#ffb21a" : "#4a0d22"} stroke={INK} strokeWidth={w * 0.6} strokeLinejoin="round" /> : <path key={m.id} d={m.d} {...pen(Math.max(w * 0.75, m.w * 0.75))} />;
      case "teeth": return <path key={m.id} d={m.d} fill="#ffffff" />;
      case "tongue": return <path key={m.id} d={m.d} fill="#f03a52" />;
      case "tear": return <path key={m.id} d={m.d} fill="#a6e0ff" stroke={INK} strokeWidth={w * 0.5} strokeLinejoin="round" />;
      case "visor": return <path key={m.id} d={m.d} fill={print(m.color)} stroke={INK} strokeWidth={w * 0.7} />;
    }
  })}</g>;
}
/** the upper half of an eye, where the lashes make the line heavy */
function upper(p: P2[]): string { const b = boxOf([p]), y = (b.y0 + b.y1) / 2, q = p.filter((v) => v[1] <= y).sort((a, c) => a[0] - c[0]); return q.length > 1 ? soft(q, false) : ""; }
function edge(p: P2[]): string { const a = p[0], b = p[p.length - 1], t = p[Math.floor(p.length / 2)], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; return `M${f1(a[0])} ${f1(a[1])}Q${f1(mx + (t[0] - mx) * 0.4)} ${f1(my + (t[1] - my) * 0.4)} ${f1(b[0])} ${f1(b[1])}`; }
/** a brow is one stroke of the brush: fat in the middle (or at the nose, when it frowns) and gone at the ends */
function brow(p: P2[], w: number, cross: boolean): string {
  const n = p.length, a: string[] = [], b: string[] = []; if (n < 2) return ""; for (let i = 0; i < n; i++) { const u = p[Math.max(0, i - 1)], v = p[Math.min(n - 1, i + 1)], tx = v[0] - u[0], ty = v[1] - u[1], l = Math.hypot(tx, ty) || 1, t = i / (n - 1), h = (w / 2) * (cross ? 0.75 + 0.5 * Math.sin(Math.PI * t) : 0.35 + 0.95 * Math.sin(Math.PI * Math.min(1, t * 0.85 + 0.1))); a.push(`${f1(p[i][0] + (ty / l) * h)} ${f1(p[i][1] - (tx / l) * h)}`); b.push(`${f1(p[i][0] - (ty / l) * h)} ${f1(p[i][1] + (tx / l) * h)}`); }
  return `M${a.join("L")}L${b.reverse().join("L")}Z`;
}

/** the ground at somebody's feet: a slab of black thrown away from the light, breaking up at its far end */
function cast(s: NonNullable<Fig["shadow"]>, flip: boolean): React.ReactNode {
  const q = flip ? -1 : 1, rx = s.rx * 1.05, ry = Math.max(7, s.ry * 0.8), x = s.x, y = s.y + 3, far = rx * 1.15; let d = "";
  for (let i = 0; i < 6; i++) { const u = i / 6; d += `M${f1(x + q * (rx * 0.9 + far * 0.75 * u))} ${f1(y + ry * (0.1 + 0.5 * u))}h.01`; }
  return <g><path d={`M${f1(x - q * rx)} ${f1(y)}C${f1(x - q * rx * 0.9)} ${f1(y - ry)} ${f1(x + q * rx * 0.6)} ${f1(y - ry)} ${f1(x + q * (rx + far * 0.5))} ${f1(y + ry * 0.25)}L${f1(x + q * (rx * 0.55 + far * 0.2))} ${f1(y + ry * 0.45)}L${f1(x + q * (rx * 0.9 + far * 0.1))} ${f1(y + ry * 0.8)}C${f1(x + q * rx * 0.2)} ${f1(y + ry * 1.25)} ${f1(x - q * rx * 0.8)} ${f1(y + ry)} ${f1(x - q * rx)} ${f1(y)}Z`} fill={INK} /></g>;
}

/** the ear on the side turned away from us */
const backEar = (r: Region) => r.part.what === "ear" && r.part.id === "ear1";
export const FigArt: React.FC<{ fig: Fig; mood?: string; at?: Page; night?: boolean; /** how close the camera is: a pen keeps its weight on the page, so close up its line is finer on the body */ zoom?: number; /** the arm whose open hand lies on somebody's face */ palm?: 0 | 1; /** in a small panel: the dots stay as big on the page as anywhere */ small?: boolean; /** on a branch, a roof, a wall: nothing under the feet to throw a shadow on */ aloft?: boolean }> = ({ fig, mood = "neutral", at = { x: 0, y: 0 }, night = false, zoom = 1, palm, aloft, small }) => {
  const tall = fig.body.H * fig.px, near = Math.pow(Math.max(1, zoom), 0.62), w = inkFor(tall) / near, k: Look = { w, at, night, lean: small, far: !!small && isWeak() && tall < 460, gap: Math.max(4, Math.min(9, tall * 0.0155) / near) * (small ? 1.8 : 1) }, hd = fig.head, headAt = fig.groups.findIndex((g) => g.name === "head"), far = farSide(fig);
  return (
    <g>
      {/* solid black shows any gap: the shadow lies right under whatever touches the ground, a knee, a back, a shoe */}
      {!aloft && !fig.shadow && fig.frame.post === "sit" && fig.frame.settle > 0.6 ? cast({ x: (fig.box.x0 + fig.box.x1) / 2, y: fig.box.y1 - 2, rx: (fig.box.x1 - fig.box.x0) * 0.4, ry: 13 }, !!at.flip) : null}
      {fig.shadow && !aloft ? cast({ ...fig.shadow, y: Math.min(fig.shadow.y, fig.box.y1 - 4) }, !!at.flip) : null}
      {fig.groups.map((g, i) => {
        const solo = g.regions.length === 1 && !g.more, out = outside(g.line), lit = at.flip ? -1 : 1;
        const under = g.kind === "torso" && headAt > i && !fig.body.head.onBody && !k.far ? thrown(g, { x: hd.x + lit * hd.r * 0.16, y: hd.y + hd.r * 0.34, r: hd.r * 0.98 }, k) : "";
        const fold = k.far ? "" : folds(fig, g, w), col = g.regions.find((r) => !r.behind && !r.mark && r.part.what !== "neck")?.color;
        return (
          <g key={g.name}>
            <Held of={g} />
            {/* (the ear round the far side goes under the head, or it is a loose ring beside the eye; the nose lies over a moustache, with a rim of skin between the two) */}
            {g.regions.filter((r) => backEar(r)).map((r) => regionArt(r, k, solo))}{g.regions.filter((r) => r.part.what !== "nose" && !backEar(r)).map((r) => regionArt(r, k, solo, g.joint))}{g.regions.filter((r) => r.part.what === "nose").map((r) => regionArt(r, k, solo))}
            {fold ? <path d={fold} fill={INK} /> : null}
            {under ? <path d={under} fill={col && darkOf(col) > 0.24 ? blend(shadeOf(print(col)), INK, 0.35) : INK} /> : null}
            {g.marks.length ? face(g, w, mood, far) : null}{g.name === (fig.body.head.onBody ? "torso" : "head") ? <Rims fig={fig} w={w} far={far} /> : null}
            {g.stain ? <Blot {...g.stain} w={w} /> : null}
            <path d={g.inkD} {...pen(small ? w * 1.2 : w)} />{small ? null : <path d={swell(g.ink, w * 1.15, !!at.flip, out)} fill={INK} />}
            {g.finger ? <Finger q={g.finger} w={w} /> : null}
            {palm !== undefined && g.name === `arm${palm}` && !g.held.length ? (() => { const j = fig.frame.joints.graspers[palm], l = fig.frame.limbs.find((q) => q.limb.id === g.name); if (!j || !l) return null; const [x, y] = fig.at(j.at); return <Palm x={x} y={y} r={l.limb.end * fig.px * 0.92} color={g.regions.find((q) => q.part.what === "hand")?.color ?? fig.body.recipe.colors.skin} w={w} />; })() : null}
            <WornOn of={g} />
          </g>
        );
      })}
    </g>
  );
};

const SPIRIT: Record<Spirit, { fill: string; deep: string; rim: string }> = { water: { fill: "#3cc9f0", deep: "#0b63c4", rim: "#ffffff" }, light: { fill: "#ffd83a", deep: "#ef7a12", rim: "#fffbe6" }, smoke: { fill: "#cfd3f2", deep: "#6a63b8", rim: "#ffffff" } };
const DROP = "M0 -15Q10 1 0 9Q-10 1 0 -15Z";
/** Somebody made of rain, light or smoke: one colour in dots inside a white rim, no feet but what they are made of running down, and a burst of light behind. `k` 0..1: still gathering, only the drops of the shape are there. */
const SpiritArt: React.FC<{ fig: Fig; kind: Spirit; mood: string; at: Page; frame: number; k: number; zoom: number }> = ({ fig, kind, mood, at, frame, k, zoom }) => {
  const c = SPIRIT[kind], tall = fig.body.H * fig.px, near = Math.pow(Math.max(1, zoom), 0.62), w = inkFor(tall) / near, gap = Math.max(5, Math.min(10, tall * 0.017) / near), full = k > 0.8, t = Math.floor(frame / 2) * 2, u = tall / 100;
  const parts = fig.groups.filter((g) => g.kind !== "leg"), hem = Math.max(...parts.filter((g) => g.kind === "torso" || g.kind === "skirt").flatMap((g) => g.line.flatMap((l) => l.map((p) => p[1]))), -tall * 0.42), trunk = parts.filter((g) => g.kind === "torso" || g.kind === "skirt").flatMap((g) => g.line.flat()).filter((p) => p[1] > hem - tall * 0.08).map((p) => p[0]), x0 = Math.min(...trunk), x1 = Math.max(...trunk), r = (i: number, q: number) => { const v = Math.sin(i * 12.9898 + q * 78.233) * 43758.5453; return v - Math.floor(v); };
  // what she is made of runs down from the hem: strands that thin out, and drops that never stop falling
  const strands = [...Array(7)].map((_, i) => { const a = x0 + ((x1 - x0) * i) / 7, b = a + ((x1 - x0) / 7) * 1.25, m = (a + b) / 2 + Math.sin(t / 13 + i * 1.7) * 2.2 * u, low = hem * (0.16 + 0.5 * r(i, 1)); return `M${f1(a)} ${f1(hem - 3 * u)}C${f1(a)} ${f1(hem * 0.7)} ${f1(m - u)} ${f1(low - 8 * u)} ${f1(m)} ${f1(low)}C${f1(m + u)} ${f1(low - 8 * u)} ${f1(b)} ${f1(hem * 0.7)} ${f1(b)} ${f1(hem - 3 * u)}Z`; });
  const drops = [...Array(16)].map((_, i) => { const q = (r(i, 3) + t * 0.017 * (0.7 + r(i, 4) * 0.6)) % 1; return { x: x0 + (x1 - x0) * (0.02 + 0.96 * r(i, 2)), y: hem * 0.62 * (1 - q), s: u * (0.17 + 0.12 * r(i, 5)) * (q > 0.9 ? (1 - q) * 10 : 1) }; }), cx = (fig.box.x0 + fig.box.x1) / 2, cy = -tall * 0.58, R = tall * 0.44;
  const rays = [...Array(16)].map((_, i) => { const a = (i / 16) * Math.PI * 2 + 0.1, b = a + 0.11, m = R * (i % 2 ? 1.42 : 1.68) * (1 + 0.03 * Math.sin(t / 16 + i)); return `M${f1(cx + Math.cos(a - 0.07) * R)} ${f1(cy + Math.sin(a - 0.07) * R * 1.15)}L${f1(cx + Math.cos((a + b) / 2) * m)} ${f1(cy + Math.sin((a + b) / 2) * m * 1.12)}L${f1(cx + Math.cos(b + 0.07) * R)} ${f1(cy + Math.sin(b + 0.07) * R * 1.15)}Z`; }).join("");
  return (
    <g>
      {full && zoom < 1.35 ? <g><path d={rays} fill={c.rim} /><ellipse cx={f1(cx)} cy={f1(cy)} rx={f1(R * 1.06)} ry={f1(R * 1.22)} fill={c.rim} /><ellipse cx={f1(cx)} cy={f1(cy)} rx={f1(R)} ry={f1(R * 1.15)} fill={blend(c.fill, c.rim, 0.62)} /></g> : null}
      {[1.5, 0.85].map((q) => <ellipse key={q} cx={f1((x0 + x1) / 2)} cy={2} rx={f1((x1 - x0) * 0.5 * q)} ry={f1((x1 - x0) * 0.09 * q)} fill={q > 1 ? c.deep : c.fill} stroke={c.rim} strokeWidth={f1(w * 0.6)} />)}
      {full ? <g fill={c.fill} stroke={c.rim} strokeWidth={f1(w * 1.2)} strokeLinejoin="round">{strands.map((d, i) => <path key={i} d={d} />)}</g> : null}
      {parts.map((g) => {
        const rows = rowsOf(g.line, gap, at), wet = dotsIn(rows, gap, at, (q, a, b) => (full ? Math.max(0, 0.98 * (1 - (b - q) / Math.max(gap * 3, (b - a) * 0.72))) : 0.45 + 0.75 * k)), hair = g.regions.filter((q) => q.part.mat === "hair" || q.part.what === "hair");
        return <g key={g.name}>
          {full ? <><path d={g.d} fill={c.fill} stroke={c.rim} strokeWidth={f1(w * 3.1)} strokeLinejoin="round" /><path d={g.d} fill={c.fill} />{hair.map((q) => <path key={q.key} d={q.d} fill={blend(c.fill, c.deep, 0.62)} />)}</> : null}
          {wet.map((q) => <path key={q.w} d={q.d} {...pen(q.w, full ? blend(c.fill, c.deep, 0.62) : blend(c.fill, c.rim, 0.5))} />)}
          {full ? <>{g.regions.filter((q) => !q.behind && !q.mark && (q.part.what === "head" || q.part.what === "garment")).map((q) => <path key={q.key} d={q.d} {...pen(w * 0.5, c.deep)} />)}{g.marks.length ? face(g, w * 0.9, mood, farSide(fig)) : null}</> : null}
        </g>;
      })}
      <g fill={c.fill} stroke={c.rim} strokeWidth={4}>{drops.map((q, i) => <path key={i} transform={`translate(${f1(q.x)} ${f1(q.y)}) scale(${q.s.toFixed(2)})`} d={DROP} />)}</g>
    </g>
  );
};

/** a pose that stands is the same Fig (figureAt), and so the same drawing; the place on the page comes as plain numbers, or it would be new every time */
const Still = React.memo(({ x, y, flip, ...p }: Omit<React.ComponentProps<typeof FigArt>, "at"> & { x: number; y: number; flip: boolean }) => <FigArt {...p} at={{ x, y, flip }} />);
Still.displayName = "Still";

export const Actor: React.FC<{ d: ActorDraw }> = ({ d }) => {
  const small = useQuality().lite, n = d.now ?? alone(d), a = n.a, spirit = spiritOf(d.char as { look?: string });
  if (spirit) return <SpiritArt fig={figureAt(n)} kind={spirit} mood={a.mood} at={{ x: a.x, y: a.y, flip: a.face < 0 }} frame={d.frame} k={a.tune?.alpha ?? 1} zoom={d.zoom ?? 1} />;
  return <Still fig={figureAt(seenOnly(n, d.win))} mood={a.mood} night={!!d.dark} zoom={d.zoom} small={small} aloft={/\.branch/.test(a.spot)} palm={n.reach?.find((q) => q.face && q.k > 0.6)?.by} x={a.x} y={a.y} flip={a.face < 0} />;
};
