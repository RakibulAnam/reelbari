import React from "react";
import type { ActorDraw } from "../../rig";
import { lapped, type LimbNow, type P2 } from "../../../recipe";
import { alone, Held, WornOn, figureAt, inShape, scan, soft, type Fig, type FigGroup, type FigNow, type Region } from "../figure";
import { lum, parse } from "../../restyle";
import { BONE, INK, blend, dark, line, living, poster } from "./ink";
import { POSES, type Pose } from "../../rig";
import { kick, pulse, show, take } from "./show";
import { Aura, Drip, OWN, Tresses, spiritOf } from "./spirit";

/**
 * Everybody on hoses. The body comes from the recipe (figure.tsx); here an arm or a leg is one bent tube with no elbow,
 * a sleeve is a wider piece of tube over it, hands are three-fingered mitts in the owner's own skin, shoes are fat and
 * shiny, eyes are tall with a slice cut out of the pupil. The trunk bobs on the beat over feet that stay where they are,
 * and the legs give: the bounce is in the hoses, not in the floor.
 */
const f1 = (v: number) => v.toFixed(1);
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const penFor = (tall: number) => clamp(2.4 + tall * 0.0062, 3.2, 7.4);

// ───────────── the hose ─────────────
type Hose = { pts: P2[]; at: number[]; long: number };
const measure = (pts: P2[]): Hose => { const at = [0]; for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, at, long: at[at.length - 1] || 1 }; };
/** one soft bend through where the elbow would be; a straight limb still hangs a little, as rubber does */
function bend(p: P2[], slack: number, side: number, give = 0.1, sway = 0.022): Hose {
  const a = p[0], z = p[p.length - 1], n = 16, out: P2[] = [];
  if (p.length > 3) { // a tentacle, a tail: through all of its joints
    for (let i = 0; i < p.length - 1; i++) { const q = (j: number) => p[clamp(j, 0, p.length - 1)], [b, c, d, e] = [q(i - 1), q(i), q(i + 1), q(i + 2)]; for (let k = 0; k < 4; k++) { const t = k / 4, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((m) => 0.5 * (2 * c[m] + (d[m] - b[m]) * t + (2 * b[m] - 5 * c[m] + 4 * d[m] - e[m]) * t2 + (3 * c[m] - b[m] - 3 * d[m] + e[m]) * t3)) as P2); } }
    out.push(z); return measure(out);
  }
  const m: P2 = p.length > 2 ? p[1] : [(a[0] + z[0]) / 2, (a[1] + z[1]) / 2], dx = z[0] - a[0], dy = z[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  const off = (m[0] - (a[0] + z[0]) / 2) * nx + (m[1] - (a[1] + z[1]) / 2) * ny, s = Math.abs(off) > l * 0.05 ? Math.sign(off) : side, bow = off * 1.04 + s * (slack + l * give) * Math.max(0, 1 - Math.abs(off) / (l * 0.3)), along = (m[0] - a[0]) * (dx / l) + (m[1] - a[1]) * (dy / l), cx = a[0] + (dx / l) * (2 * along - l / 2) + nx * bow * 2, cy = a[1] + (dy / l) * (2 * along - l / 2) + ny * bow * 2, wav = s * l * sway;
  for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, w = Math.sin(t * Math.PI * 2) * wav; out.push([u * u * a[0] + 2 * u * t * cx + t * t * z[0] + nx * w, u * u * a[1] + 2 * u * t * cy + t * t * z[1] + ny * w]); }
  return measure(out);
}
/** the hose from `s0` to `s1` px along it (below 0: a little further back, into the body) */
function run(h: Hose, s0: number, s1: number): string {
  const on = (s: number): P2 => { if (s <= 0) { const [a, b] = h.pts, l = h.at[1] || 1; return [a[0] + ((b[0] - a[0]) / l) * s, a[1] + ((b[1] - a[1]) / l) * s]; } let i = 1; while (i < h.at.length - 1 && h.at[i] < s) i++; const t = (s - h.at[i - 1]) / (h.at[i] - h.at[i - 1] || 1), a = h.pts[i - 1], b = h.pts[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  const mid = h.pts.filter((_, i) => h.at[i] > Math.max(0, s0) + 2 && h.at[i] < s1 - 2);
  return soft([on(s0), ...mid, on(s1)], false);
}
/** a tube that thins towards its end, as one closed shape */
function taper(h: Hose, r0: number, r1: number): { fill: string; ink: string } {
  const L: P2[] = [], R: P2[] = [], N = h.pts.length;
  for (let i = 0; i < N; i++) { const a = h.pts[Math.max(0, i - 1)], b = h.pts[Math.min(N - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, r = r0 + (r1 - r0) * (h.at[i] / h.long), p = h.pts[i]; L.push([p[0] + nx * r, p[1] + ny * r]); R.push([p[0] - nx * r, p[1] - ny * r]); }
  const z = h.pts[N - 1], y = h.pts[N - 2], l = Math.hypot(z[0] - y[0], z[1] - y[1]) || 1, all: P2[] = [...L, [z[0] + ((z[0] - y[0]) / l) * r1, z[1] + ((z[1] - y[1]) / l) * r1], ...R.reverse()];
  return { fill: soft(all), ink: soft(all, false) };
}

// ───────────── hands and feet ─────────────
/** a mitt: the wrist at (0, 0), the fingers along +x, its size 1 */
const FIST = "M-0.62 -0.52C-0.3 -1.02 0.7 -1.06 0.98 -0.44C1.16 0.02 1.04 0.74 0.46 0.92C-0.1 1.06 -0.66 0.72 -0.7 0.2Z", FIST_IN = "M0.98 -0.36Q0.5 -0.44 0.22 -0.3M1.06 0.08Q0.56 -0.02 0.22 0.1M0.92 0.5Q0.5 0.36 0.2 0.46";
const OPEN = "M-0.62 -0.42C-0.36 -0.72 -0.1 -0.86 0.14 -1.36C0.3 -1.68 0.74 -1.52 0.62 -1.12C0.56 -0.9 0.5 -0.8 0.52 -0.7C0.84 -0.96 1.2 -1.2 1.52 -1.0C1.8 -0.8 1.6 -0.46 1.3 -0.36C1.62 -0.36 1.96 -0.24 1.92 0.08C1.88 0.36 1.56 0.34 1.24 0.24C1.52 0.42 1.62 0.72 1.38 0.9C1.12 1.06 0.8 0.82 0.52 0.74C0.0 0.92 -0.6 0.7 -0.7 0.2Z";
const POINT = "M-0.62 -0.52C-0.3 -0.98 0.3 -0.98 0.62 -0.72L1.96 -0.66C2.3 -0.62 2.3 -0.16 1.96 -0.14L0.98 -0.1C1.16 0.3 0.96 0.8 0.46 0.92C-0.1 1.06 -0.66 0.72 -0.7 0.2Z";
const size = (d: string, k: number) => d.replace(/-?\d+(?:\.\d+)?/g, (v) => f1(Number(v) * k));
/** a path of absolute points, `kx` wide and `ky` high */
const scaled = (d: string, kx: number, ky: number) => { let i = 0; return d.replace(/-?\d+(?:\.\d+)?/g, (v) => f1(Number(v) * (i++ % 2 ? ky : kx))); };
const Mitt: React.FC<{ kind: "fist" | "open" | "point"; r: number; at: P2; turn: number; flip: boolean; fill: string; w: number }> = ({ kind, r, at, turn, flip, fill, w }) => (
  <g transform={`translate(${f1(at[0])} ${f1(at[1])}) rotate(${f1(turn)}) scale(1 ${flip ? -1 : 1})`}>
    <path d={size(kind === "open" ? OPEN : kind === "point" ? POINT : FIST, r)} fill={fill} {...{ stroke: INK, strokeWidth: w, strokeLinejoin: "round" }} />
    {kind === "open" ? <path d={size("M-0.02 0.34Q0.3 0.4 0.42 0.1", r)} {...line(w * 0.6)} /> : <path d={size(kind === "point" ? "M0.98 0.2Q0.56 0.1 0.26 0.2M0.88 0.54Q0.5 0.42 0.22 0.5" : FIST_IN, r)} {...line(w * 0.62)} />}
  </g>
);
/** a shoe or a bare foot seen from its side: the ankle at (0, 0), the toe along +x, the sole at y = `sole` */
const Shoe: React.FC<{ at: P2; turn: number; flip: boolean; long: number; r: number; sole: number; fill: string; bare: boolean; w: number }> = ({ at, turn, flip, long, r, sole, fill, bare, w }) => {
  const b = -r * 0.85, t = long - r * 0.55, y = sole, h = r * (bare ? 1.25 : 1.5);
  return (
    <g transform={`translate(${f1(at[0])} ${f1(at[1])}) scale(${flip ? -1 : 1} 1) rotate(${f1(turn)})`}>
      <path d={`M${f1(b)} ${f1(y - h * 0.45)}C${f1(b)} ${f1(y - h * 1.1)} ${f1(r * 0.5)} ${f1(y - h * 1.15)} ${f1(r * 0.8)} ${f1(y - h * 0.86)}C${f1(t * 0.7)} ${f1(y - h * 1.12)} ${f1(t + r * 0.62)} ${f1(y - h * 0.95)} ${f1(t + r * 0.6)} ${f1(y - h * 0.4)}C${f1(t + r * 0.55)} ${f1(y + 1)} ${f1(t)} ${f1(y)} ${f1(t * 0.6)} ${f1(y)}L${f1(b * 0.5)} ${f1(y)}C${f1(b * 1.05)} ${f1(y)} ${f1(b)} ${f1(y - h * 0.2)} ${f1(b)} ${f1(y - h * 0.45)}Z`} fill={fill} stroke={INK} strokeWidth={w} strokeLinejoin="round" />
      {bare ? <path d={`M${f1(t + r * 0.1)} ${f1(y - h * 0.12)}q${f1(-r * 0.12)} ${f1(-h * 0.2)} ${f1(r * 0.05)} ${f1(-h * 0.34)}M${f1(t - r * 0.3)} ${f1(y - h * 0.1)}q${f1(-r * 0.12)} ${f1(-h * 0.2)} ${f1(r * 0.05)} ${f1(-h * 0.36)}`} {...line(w * 0.55)} />
        : <path d={`M${f1(t * 0.72)} ${f1(y - h * 0.76)}Q${f1(t)} ${f1(y - h * 0.84)} ${f1(t + r * 0.26)} ${f1(y - h * 0.62)}`} {...line(w * 0.62, dark(fill) ? "#cdbb9c" : blend(fill, BONE, 0.6))} opacity={0.9} />}
    </g>
  );
};

// ───────────── what a region is painted with ─────────────
const alive = (r: Region) => r.part.layer === 0 && /^(?:skin|fur|feather|scale)$/.test(r.part.mat) && !r.part.of;
/** whatever is worn dark is worn black: the ink that holds a cel together (jeans, a grey suit, a navy coat) */
const inkCloth = (r: Region) => { if (r.part.what !== "garment" || r.part.pattern && r.part.pattern !== "none") return false; const c = parse(r.part.color); return !!c && lum(c) < (r.part.id && /leg|trouser|pant|bottom|short|jean/i.test(r.part.id) ? 0.44 : 0.37); };
const paintOf = (r: Region) => (OWN.has(r.part.color) ? r.part.color : alive(r) || (r.part.what === "nose" && /skin|fur/.test(r.part.mat)) || r.part.mat === "skin" || r.part.mat === "fur" || r.part.mat === "feather" ? living(r.part.color) : inkCloth(r) ? INK : poster(r.part.color));
function pattern(r: Region, fill: string, w: number): React.ReactNode {
  const k = r.part.pattern; if (!k || k === "none" || r.size < 26) return null;
  const c2 = r.part.color2 ? poster(r.part.color2) : dark(fill) ? BONE : INK, col = c2 === fill ? (dark(fill) ? BONE : INK) : c2, { x, y, rot } = r.grain, gap = clamp(r.size * 0.16, 13, 30);
  const lines = (a: number, g: number) => scan(r.line, a, g, x, y).map(([p, q]) => `M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}`).join("");
  if (k === "dots" || k === "flowers") { const out: React.ReactNode[] = []; scan(r.line, rot, gap * 1.15, x, y).forEach(([a, b], i) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let u = gap * (i % 2 ? 0.6 : 1.25); u < l - gap * 0.35 && out.length < 44; u += gap * 1.35) { const cx = a[0] + ((b[0] - a[0]) * u) / l, cy = a[1] + ((b[1] - a[1]) * u) / l; out.push(<circle key={out.length} cx={f1(cx)} cy={f1(cy)} r={f1(gap * 0.25)} />); } }); return <g fill={col}>{out}</g>; }
  if (k === "checks") return <path d={lines(rot, gap) + lines(rot + 90, gap)} {...line(w * 0.7, col)} opacity={0.85} />;
  if (k === "patches") return <path d={lines(rot + 45, gap * 1.7)} {...line(w * 0.6, col)} strokeDasharray="9 8" />;
  if (k === "scales") return <path d={lines(rot + 30, gap)} {...line(w * 0.4)} opacity={0.35} />;
  return <path d={lines(rot, gap)} {...line(gap * 0.34, col)} strokeLinecap="butt" />;
}
/** the light on hair and other black things: one curl of cream */
function shine(r: Region, w: number, head: Fig["head"]): React.ReactNode {
  let y = Infinity; for (const l of r.line) for (const p of l) if (p[1] < y) y = p[1];
  const x = head.x - head.r * 0.34, top = Math.max(y, head.y - head.r * 1.7) + w * 2.6; if (head.y - top < head.r * 0.45) return null;
  return <path d={`M${f1(x - head.r * 0.26)} ${f1(top + head.r * 0.24)}Q${f1(x - head.r * 0.06)} ${f1(top + head.r * 0.02)} ${f1(x + head.r * 0.24)} ${f1(top)}`} {...line(w * 0.85, "#d9c6a4")} opacity={0.85} />;
}
function region(r: Region, w: number, solo: boolean, head: Fig["head"]): React.ReactNode {
  const p = r.part, fill = paintOf(r); if (p.what === "glasses") return null;
  if (r.mark) return <path key={r.key} d={r.d} fill={blend(poster(p.color), living(p.color), 0.5)} />;
  if (r.behind) return <path key={r.key} d={r.d} fill={blend(fill, INK, 0.28)} stroke={INK} strokeWidth={w} strokeLinejoin="round" />;
  const bare = p.layer === 0 && /^(?:limb|body|neck|head)$/.test(p.what), fine = r.size < 30;
  return (
    <g key={r.key}>
      <path d={r.d} fill={fill} fillRule="evenodd" />
      {pattern(r, fill, w)}
      {p.what === "hair" && dark(fill) && r.size > 40 ? shine(r, w, head) : null}
      {solo || bare ? null : <path d={r.d} {...line(p.signature && !fine ? w * 0.9 : w * 0.78)} />}
    </g>
  );
}

// ───────────── the face ─────────────
const span = (p: P2[]) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, y] of p) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return { x: (a + c) / 2, y: (b + d) / 2, rx: (c - a) / 2, ry: (d - b) / 2 }; };
/** a pupil with its slice cut out, pointing up and to the side it looks at */
function pie(x: number, y: number, rx: number, ry: number, way: number): string {
  const a = way > 0 ? -0.95 : Math.PI + 0.33, b = way > 0 ? -0.33 : Math.PI + 0.95, p = (t: number) => `${f1(x + Math.cos(t) * rx)} ${f1(y + Math.sin(t) * ry)}`;
  return `M${f1(x)} ${f1(y + ry * 0.06)}L${p(b)}A${f1(rx)} ${f1(ry)} 0 1 1 ${p(a)}Z`;
}
/** a nose, a moustache of a person: drawn here and not from the body, so they always sit under the big eyes */
const NOSES: Record<string, { w: number; h: number; d?: string }> = { button: { w: 0.135, h: 0.125 }, small: { w: 0.075, h: 0.062 }, wide: { w: 0.21, h: 0.12 }, long: { w: 0.26, h: 0.125 }, hook: { w: 0.17, h: 0.14, d: "M-0.08 -0.15C0.08 -0.17 0.24 -0.0 0.21 0.1C0.17 0.19 -0.1 0.19 -0.15 0.08C-0.18 0.0 -0.16 -0.12 -0.08 -0.15Z" } };
const TASH: Record<string, { h: number; d: string }> = {
  thin: { h: 0.07, d: "M0 -0.03C0.2 -0.09 0.6 -0.05 1 0.05C0.6 0.05 0.2 0.05 0 0.02C-0.2 0.05 -0.6 0.05 -1 0.05C-0.6 -0.05 -0.2 -0.09 0 -0.03Z" },
  thick: { h: 0.13, d: "M0 -0.06C0.24 -0.17 0.78 -0.12 1 0.1C0.7 0.17 0.24 0.17 0 0.05C-0.24 0.17 -0.7 0.17 -1 0.1C-0.78 -0.12 -0.24 -0.17 0 -0.06Z" },
  handlebar: { h: 0.12, d: "M0 -0.04C0.3 -0.15 0.6 0.04 0.84 0.02C1 0 1.04 -0.14 0.93 -0.18C1.16 -0.2 1.22 0.06 1 0.13C0.7 0.2 0.24 0.17 0 0.05C-0.24 0.17 -0.7 0.2 -1 0.13C-1.22 0.06 -1.16 -0.2 -0.93 -0.18C-1.04 -0.14 -1 0 -0.84 0.02C-0.6 0.04 -0.3 -0.15 0 -0.04Z" },
  walrus: { h: 0.18, d: "M0 -0.1C0.3 -0.2 0.86 -0.06 1 0.24C0.7 0.2 0.3 0.24 0 0.1C-0.3 0.24 -0.7 0.2 -1 0.24C-0.86 -0.06 -0.3 -0.2 0 -0.1Z" },
};
/** somebody with a human face: two eyes, a nose of their own, a mouth */
const human = (fig: Fig): boolean => fig.body.form === "upright" && !fig.body.head.onBody && fig.body.recipe.face.nose.kind in NOSES && fig.body.recipe.face.eyes.kind !== "visor" && fig.body.recipe.face.eyes.kind !== "one";
/** this face looks out of the picture far enough to show both eyes: then its nose and moustache are drawn by `face` */
const drawsNose = (g: FigGroup, fig: Fig): boolean => human(fig) && ["-1", "1"].every((i) => g.marks.some((m) => m.id === `eye${i}` || m.id === `eye${i}l`));
const isTash = (r: Region, fig: Fig) => r.part.what === "beard" && fig.body.recipe.face.beard.kind === "none";
function face(g: FigGroup, fig: Fig, w0: number, skin: string): React.ReactNode {
  const w = Math.min(w0, fig.head.r * 0.078), S = fig.frame.face, hb = fig.frame.bones.head, h0 = fig.at(hb.p), h1 = fig.at([hb.p[0] + hb.y[0], hb.p[1] + hb.y[1], hb.p[2] + hb.y[2]]), lean = Math.hypot(h1[0] - h0[0], h1[1] - h0[1]) > fig.px * 0.35 ? Math.atan2(h1[0] - h0[0], h0[1] - h1[1]) : 0, tipped = Math.abs(lean) > 0.04, turn = (p: P2, a: number): P2 => { const c = Math.cos(a), s = Math.sin(a), x = p[0] - fig.head.x, y = p[1] - fig.head.y; return [fig.head.x + x * c - y * s, fig.head.y + x * s + y * c]; },
    // a tipped head: the face is worked out as if it stood upright, then turned with the head
    M = tipped ? g.marks.map((m) => { const pts = m.pts.map((p) => turn(p, -lean)); return { ...m, pts, c: turn(m.c, -lean), d: soft(pts, m.closed) }; }) : g.marks, kind = fig.body.recipe.face.eyes.kind, glasses = g.regions.find((r) => r.part.what === "glasses"), night = dark(skin), pen = night ? BONE : INK;
  type Eye = { id: string; x: number; y: number; rx: number; ry: number; px: number; py: number; white: boolean; shut: boolean; up: number };
  const eyes: Eye[] = [], R = fig.head.r, mouth0 = M.find((m) => m.what === "mouth")?.c[1]; let mouthY = mouth0;
  for (const side of ["-1", "0", "1"]) {
    const white = M.find((m) => m.id === `eye${side}` && m.what === "white"), dot = M.find((m) => m.id === `eye${side}` && m.what === "pupil"), shut = M.find((m) => (m.id === `eye${side}l` || m.id === `eye${side}`) && m.what === "lid" && !m.closed), base = white ?? dot ?? shut; if (!base) continue;
    const s = span(base.pts), pup = M.find((m) => m.id === `eye${side}p`);
    const round = kind !== "dot" && kind !== "button", rx = round ? Math.max(s.rx * 0.98, R * 0.17) : Math.max(3.4, s.rx * 1.35), ry0 = shut ? s.rx * 1.05 : s.ry / (round ? 1 : 1 - S.lid * 0.5), ry = round ? Math.min(Math.max(ry0 * 1.46, rx * 1.42), R * 0.54) : Math.max(5.4, ry0 * 2.05);
    eyes.push({ id: side, x: s.x, y: s.y - (ry - ry0) * 0.55, rx, ry, px: pup ? pup.c[0] - s.x : 0, py: pup ? pup.c[1] - s.y : 0, white: round, shut: !!shut, up: (ry - ry0) * 1.35 });
  }
  // a person's face, laid out from the top down: two tall eyes side by side in the middle of it, the nose under them, the
  // moustache under the nose, then the mouth. What does not fit moves the mouth towards the chin first and the eyes up after
  const own = eyes.length === 2 && mouthY !== undefined && drawsNose(g, fig), fc = fig.body.recipe.face, nk = NOSES[fc.nose.kind] ?? NOSES.button, ns = clamp(fc.nose.size / 0.2, 0.85, 1.25) * R * 0.92, tash = own && fc.moustache.kind !== "none" && fc.beard.kind === "none" ? TASH[fc.moustache.kind] : null; let down = 0, edge = Infinity, noseY = 0, tashY = 0, midX = 0;
  if (own && mouthY !== undefined) {
    const [a, b] = eyes[0].x < eyes[1].x ? eyes : [eyes[1], eyes[0]], rx = a.white ? clamp((a.rx + b.rx) / 2, R * 0.19, R * 0.26) : Math.max(a.rx, b.rx), ry = a.white ? clamp((a.ry + b.ry) / 2, rx * 1.4, R * 0.46) : Math.max(a.ry, b.ry), gap = a.white ? rx * 2.02 + (glasses ? rx * 0.42 + w : 0) : Math.max(rx * 3, (b.x - a.x) * 0.8);
    let hx = -Infinity, chin = -Infinity; for (const l of g.line) for (const q of l) { const p = tipped ? turn(q, -lean) : q; hx = Math.max(hx, p[0]); chin = Math.max(chin, p[1]); }
    midX = Math.min((a.x + b.x) / 2 - R * 0.05, hx - R * 0.09 - gap / 2 - rx); a.x = midX - gap / 2; b.x = midX + gap / 2; const y = (a.y + b.y) / 2; for (const e of [a, b]) { e.y = y; e.rx = rx; e.ry = ry; }
    edge = hx; const nh = nk.h * ns * 2, th = tash ? tash.h * R * 2 : 0, wants = y + ry - nh * 0.3 + nh + th * 0.8 + R * 0.13, room = Math.max(0, chin - R * (fc.beard.kind === "none" ? 0.27 : 0.4) - mouthY), short = Math.max(0, wants - mouthY); down = Math.min(short, room, R * 0.24); const rest = short - down;
    for (const e of [a, b]) { e.y -= rest * 0.72; e.ry -= rest * 0.28; } mouthY += down; noseY = a.y + a.ry + nh * 0.2; tashY = noseY + nh * 0.4 + th * 0.32;
  } else if (eyes.length === 2) { const d = Math.abs(eyes[0].x - eyes[1].x); for (const e of eyes) e.rx = Math.min(e.rx, d * 0.54); }
  if (!own && mouthY !== undefined) for (const e of eyes) { const over = e.y + e.ry - (mouthY - R * 0.12); if (over > 0 && over < e.ry) { e.ry -= over * 0.3; e.y -= over * 0.7; } }
  const lid = blend(skin, INK, 0.16), rosy = blend(skin, "#c23c26", night ? 0.35 : 0.42), lift = Math.min(R * 0.2, Math.max(0, ...eyes.map((e) => e.up)));
  // the open mouth of a drawing laughs of itself (flat above, round below): only somebody glad has that one. A flat word is a plain oval, a sad or a cross one has its corners down
  const glum = human(fig) && !/^(?:happy|shock|love|excited|proud)$/.test(S.mood), low = /^(?:sad|angry|tired|nervous|scared)$/.test(S.mood), flat = (m: FigGroup["marks"][number]): string => { if (!glum || m.id !== "mouth") return m.d; const q = span(m.pts), rx = q.rx * (low ? 0.9 : 0.74), ry = Math.max(q.ry, w * 0.7); return low ? `M${f1(q.x - rx)} ${f1(q.y + ry)}C${f1(q.x - rx * 0.86)} ${f1(q.y - ry * 1.5)} ${f1(q.x + rx * 0.86)} ${f1(q.y - ry * 1.5)} ${f1(q.x + rx)} ${f1(q.y + ry)}Q${f1(q.x)} ${f1(q.y + ry * 0.35)} ${f1(q.x - rx)} ${f1(q.y + ry)}Z` : `M${f1(q.x - rx)} ${f1(q.y + ry * 0.2)}C${f1(q.x - rx * 0.8)} ${f1(q.y - ry * 1.15)} ${f1(q.x + rx * 0.8)} ${f1(q.y - ry * 1.15)} ${f1(q.x + rx)} ${f1(q.y + ry * 0.2)}C${f1(q.x + rx * 0.7)} ${f1(q.y + ry * 1.1)} ${f1(q.x - rx * 0.7)} ${f1(q.y + ry * 1.1)} ${f1(q.x - rx)} ${f1(q.y + ry * 0.2)}Z`; };
  const smile = M.find((m) => m.id === "mouth" && !m.closed), mx = own ? midX + R * 0.06 : 0, mouth1 = M.find((m) => m.what === "mouth"), slide = own && mouth1 ? `translate(${f1(mx - mouth1.c[0])} ${f1(down)})` : undefined;
  return (
    <g transform={tipped ? `rotate(${f1((lean * 180) / Math.PI)} ${f1(fig.head.x)} ${f1(fig.head.y)})` : undefined}>
      {mouthY !== undefined && eyes.length === 2 && kind !== "visor" && fig.body.recipe.face.nose.kind !== "beak" ? eyes.map((e) => { const o = eyes[0] === e ? eyes[1] : eyes[0], out = Math.sign(e.x - o.x), rr = Math.min(R * 0.15, e.rx * 0.9) * (e.rx / (Math.max(eyes[0].rx, eyes[1].rx) || 1)), cx = e.x + out * e.rx * 0.5, cy = Math.min(e.y + e.ry + rr * 0.9, mouthY + rr * 0.2); return !inShape(g.line, ...turn([cx + out * (rr + w), cy], tipped ? lean : 0)) ? null : <ellipse key={`c${e.id}`} cx={f1(cx)} cy={f1(cy)} rx={f1(rr)} ry={f1(rr * 0.66)} fill={rosy} opacity={/^(?:love|sh)/.test(S.feel) ? 1 : S.mood === "happy" || S.mood === "nervous" ? 0.75 : 0.45} />; }) : null}
      {eyes.map((e) => {
        if (e.shut) return <path key={e.id} d={`M${f1(e.x - e.rx)} ${f1(e.y + e.ry * 0.28)}Q${f1(e.x)} ${f1(e.y + e.ry * (S.arch > 0.5 ? -0.62 : 0.86))} ${f1(e.x + e.rx)} ${f1(e.y + e.ry * 0.28)}`} {...line(w * 0.95, pen)} />;
        if (!e.white) { const low = 1 - S.lid * 0.6; return <path key={e.id} d={pie(e.x + e.px * 0.5, e.y, e.rx, e.ry * low, 1)} fill={pen} />; }
        const small = S.wide > 1.2 ? 0.66 : show().mood === "danger" || show().mood === "fear" ? 0.8 : 1, pr = e.rx * 0.56 * small, pq = e.ry * 0.6 * small, px = e.x + clamp(e.px * 1.35, -(e.rx - pr), e.rx - pr) * 0.86, py = e.y + clamp(e.py * 1.35 + e.ry * 0.1 + S.lid * e.ry * 0.3, -(e.ry - pq), e.ry - pq) * 0.86, cut = clamp(1 - 2 * S.lid, -0.9, 1), a = Math.asin(clamp(-cut, -1, 1)), X = Math.cos(a) * e.rx, Y = e.y - cut * e.ry;
        return (
          <g key={e.id}>
            <ellipse cx={f1(e.x)} cy={f1(e.y)} rx={f1(e.rx)} ry={f1(e.ry)} fill="#fffaea" />
            <path d={pie(px, py, pr, pq, e.px >= -1 ? 1 : -1)} fill={INK} />
            {S.lid > 0.04 ? <path d={`M${f1(e.x - X)} ${f1(Y)}A${f1(e.rx)} ${f1(e.ry)} 0 ${cut < 0 ? 1 : 0} 1 ${f1(e.x + X)} ${f1(Y)}Q${f1(e.x)} ${f1(Y + e.ry * 0.14)} ${f1(e.x - X)} ${f1(Y)}Z`} fill={lid} stroke={INK} strokeWidth={w * 0.6} strokeLinejoin="round" /> : null}
            <ellipse cx={f1(e.x)} cy={f1(e.y)} rx={f1(e.rx)} ry={f1(e.ry)} {...line(w * 0.56)} />
          </g>
        );
      })}
      {glasses ? <g>{eyes.map((e) => <ellipse key={e.id} cx={f1(e.x)} cy={f1(e.y + e.ry * 0.06)} rx={f1(e.rx * 1.22 + w * 0.5)} ry={f1(Math.max(e.rx * 1.22, e.ry * 1.06) + w * 0.5)} {...line(w * 0.6, poster(glasses.part.color) === INK ? INK : blend(poster(glasses.part.color), INK, 0.35))} fill={BONE} fillOpacity={e.white ? 0 : 0.34} />)}{eyes.length === 2 ? <path d={`M${f1(Math.min(eyes[0].x + (eyes[0].x < eyes[1].x ? eyes[0].rx * 1.2 : 0), 1e5) + (eyes[0].x < eyes[1].x ? 0 : -eyes[0].rx * 1.2))} ${f1(eyes[0].y - 2)}Q${f1((eyes[0].x + eyes[1].x) / 2)} ${f1(eyes[0].y - eyes[0].ry * 0.4)} ${f1(eyes[1].x + (eyes[1].x < eyes[0].x ? 1 : -1) * eyes[1].rx * 1.2)} ${f1(eyes[1].y - 2)}`} {...line(w * 0.72)} /> : null}</g> : null}
      {M.map((m) => {
        switch (m.what) {
          case "brow": { if (eyes.length === 1 && human(fig) && Math.abs(m.c[0] - eyes[0].x) > R * 0.34) return null; /* (from the side the far brow has no eye under it) */ const c = m.color && poster(m.color) !== INK && !night ? blend(poster(m.color), INK, 0.25) : pen; const e = eyes.length ? eyes.reduce((x, y) => (Math.abs(y.x - m.c[0]) < Math.abs(x.x - m.c[0]) ? y : x)) : null, bw = clamp(m.w * 0.85, w * 0.85, w * 1.6), low = Math.max(...m.pts.map((p) => p[1])), up = e ? clamp(low + bw * 0.6 - (e.y - e.ry * (S.brow > 0.3 ? 0.72 : 0.96)), 0, R * 0.42) : lift; return <path key={m.id} d={m.d} transform={`translate(${f1(own && e ? (m.c[0] < M.filter((q) => q.what === "brow").reduce((s, q) => s + q.c[0] / 2, 0) ? Math.min(eyes[0].x, eyes[1].x) : Math.max(eyes[0].x, eyes[1].x)) - m.c[0] : 0)} ${f1(-up)})`} {...line(bw, c)} />; }
          case "mouth": return m.closed ? <path key={m.id} d={flat(m)} transform={slide} fill={m.id === "beak" ? poster(m.color) : S.grit > 0.5 ? "#fffaea" : "#54201a"} stroke={INK} strokeWidth={w * 0.72} strokeLinejoin="round" /> : <path key={m.id} d={m.d} transform={slide} {...line(clamp(m.w * 0.8, w * 0.72, w), pen)} />;
          case "teeth": if (glum) { const q = M.find((v) => v.id === "mouth"), b = q && span(q.pts); if (!q || !b) return null; const x = b.x, y = b.y - b.ry * 0.25, rx = b.rx * 0.6, u = Math.max(b.ry * 0.55, w); return <path key={m.id} transform={slide} d={`M${f1(x - rx)} ${f1(y + u * 0.5)}Q${f1(x)} ${f1(y - u * 0.5)} ${f1(x + rx)} ${f1(y + u * 0.5)}M${f1(x - rx * 0.45)} ${f1(y - u * 0.5)}v${f1(u * 1.3)}M${f1(x)} ${f1(y - u * 0.7)}v${f1(u * 1.4)}M${f1(x + rx * 0.45)} ${f1(y - u * 0.5)}v${f1(u * 1.3)}`} {...line(w * 0.45)} />; } return <path key={m.id} d={m.d} transform={slide} fill="#fffaea" />;
          case "tongue": return m.id === "tongue" && glum ? null : <path key={m.id} d={m.d} transform={slide} fill="#cf5a44" />;
          case "tear": return <path key={m.id} d={m.d} fill="#9fd0e6" stroke={INK} strokeWidth={w * 0.5} strokeLinejoin="round" />;
          case "visor": return <g key={m.id}><path d={m.d} fill={poster(m.color)} stroke={INK} strokeWidth={w * 0.8} /></g>;
          default: return null;
        }
      })}
      {/* a smile ends in two small creases */}
      {smile && S.smile > 0.15 && smile.pts.length > 4 ? <path d={[smile.pts[0], smile.pts[smile.pts.length - 1]].map((p, i) => { const s = (p[0] < smile.c[0] ? -1 : 1) * R * 0.07; return `M${f1(p[0] - s * 0.6 + (i ? 0 : 0))} ${f1(p[1] - R * 0.05)}q${f1(s * 1.3)} ${f1(-R * 0.01)} ${f1(s)} ${f1(R * 0.1)}`; }).join("")} transform={slide} {...line(w * 0.62, pen)} /> : null}
      {tash ? <path d={scaled(tash.d, Math.min(clamp(fc.moustache.width, 0.5, 0.85) * R * 0.72, (edge - mx - w) / 1.12), R)} transform={`translate(${f1(mx)} ${f1(tashY)})`} fill={poster(fig.body.recipe.hair.color)} stroke={INK} strokeWidth={w * 0.5} strokeLinejoin="round" /> : null}
      {own ? <path d={nk.d ? scaled(nk.d, ns, ns) : `M${f1(-nk.w * ns)} 0A${f1(nk.w * ns)} ${f1(nk.h * ns)} 0 1 1 ${f1(nk.w * ns)} 0A${f1(nk.w * ns)} ${f1(nk.h * ns)} 0 1 1 ${f1(-nk.w * ns)} 0Z`} transform={`translate(${f1(midX + R * 0.07)} ${f1(noseY)})${fc.nose.kind === "long" ? " rotate(14)" : ""}`} fill={fc.nose.color ? living(fc.nose.color) : blend(skin, "#c23c26", 0.16)} stroke={INK} strokeWidth={w * 0.66} strokeLinejoin="round" /> : null}
    </g>
  );
}

// ───────────── somebody ─────────────
const HOSED = /^(?:arm|leg|tentacle|rod|peg|paw|hoof|bird|claw)$/;
type Bob = { dy: number; sx: number; sy: number; hip: number };
/**
 * The trunk as this style cuts it: a pear, narrow in the shoulders; its bottom drawn up so that there is leg to dance on;
 * and nobody so wide that they push their neighbour out of the picture. One map for the cloth, the hips and the
 * shoulders, so whatever grows out of the trunk stays on it.
 */
type Cut = { x: number; top: number; low: number; k: number; slim: number; short: number };
const NO_CUT: Cut = { x: 0, top: 0, low: 1, k: 0, slim: 1, short: 1 };
function cutOf(fig: Fig, tall: number): Cut {
  const g = fig.groups.find((q) => q.kind === "torso"); if (!g || fig.body.form !== "upright" || fig.body.head.onBody || !g.line.length) return NO_CUT;
  // on all fours the trunk lies on its side: the pear and the flare would open it like a bell, and a big belly stops at the ground
  const b = span(g.line.flat()); if (fig.head.y > b.y - b.ry * 0.35) return { ...NO_CUT, x: b.x, top: b.y - b.ry, low: b.y + b.ry, k: 1e-6, short: b.y + b.ry > 0 ? clamp((b.ry - b.y) / (2 * b.ry), 0.55, 1) : 1 };
  const up = fig.frame.post === "stand" && fig.frame.limbs.some((q) => q.limb.use === "leg" && /^(?:leg|peg|hoof|paw)$/.test(q.limb.kind)), strong = fig.body.recipe.torso.shape === "triangle";
  return { x: b.x, top: b.y - b.ry, low: b.y + b.ry, k: strong ? -0.02 : 0.16, slim: Math.min(1, (tall * (fig.frame.post === "ride" ? 0.185 : 0.235)) / b.rx), short: up ? 0.87 : fig.frame.post === "ride" ? 0.8 : 1 };
}
const cutOn = (c: Cut, p: P2): P2 => { if (!c.k) return p; const v = (p[1] - c.top) / Math.max(1, c.low - c.top), u = clamp(v, 0, 1); return [c.x + (p[0] - c.x) * c.slim * (1 - c.k * Math.pow(1 - u, 1.5) + c.k * 0.35 * u), v > 0 ? c.top + (p[1] - c.top) * c.short : p[1]]; };
/** the whole trunk, squashed and stretched about the hips and let down into the knees */
const lower = (b: Bob, p: P2): P2 => [p[0] * b.sx, b.hip + b.dy + (p[1] - b.hip) * b.sy];

/** the arm that points: the one that reaches furthest from its shoulder, sideways or up */
const pointer = (fig: Fig): string | undefined => { let best = 0, id: string | undefined; for (const q of fig.frame.limbs) if (q.limb.use === "arm") { const a = fig.at(q.points[0]), z = fig.at(q.points[q.points.length - 1]), s = Math.abs(z[0] - a[0]) * 1.2 + Math.max(0, a[1] - z[1]); if (s > best) { best = s; id = q.limb.id; } } return id; };
function limbArt(g: FigGroup, q: LimbNow, fig: Fig, w: number, b: Bob, n: FigNow, clear: { x: number; y: number; r: number } | null, up: { nk: P2; grow: number }, cut0: Cut): { art: React.ReactNode; /** the round of the shoulder: seen only where it stands out of the trunk */ cap?: React.ReactNode } {
  const { limb } = q, px = fig.px, H = fig.body.H, leg = limb.use === "leg", soft0 = limb.kind === "tentacle", side = limb.side || 1;
  const p2 = q.points.map((p) => fig.at(p));
  /* (somebody who just stands stands on straight legs: only the beat gives a little in the knees) */
  // the limb starts where the trunk was cut to; an arm that only hangs or waves comes along whole, a working hand stays at its work
  { const was = p2[0], now = cutOn(cut0, was), dx = now[0] - was[0], dy = now[1] - was[1], work = leg || (n.reach ?? []).some((c) => c.k > 0.02) || fig.frame.post === "ride"; p2[0] = now; for (let i = 1; i < p2.length; i++) { const k = work ? 1 - i / (p2.length - 1) : 1; p2[i] = [p2[i][0] + dx * k, p2[i][1] + dy * k]; } }
  if (leg) p2[0] = lower(b, p2[0]);
  // seen from the front the feet stand a little apart, toes out, as cartoon feet do; from the side there is nothing to part
  if (leg && fig.frame.post === "stand") { const s = clamp((p2[0][0] - fig.at(fig.frame.joints.contacts.hip.at)[0]) * 0.7, -limb.end * px * 0.9, limb.end * px * 0.9), l = p2.length - 1; p2[l] = [p2[l][0] + s, p2[l][1]]; }
  if (leg && p2.length === 3) p2[1] = [p2[1][0], p2[1][1] + b.dy * 0.4];
  // the head has grown from the neck: a hand brought to it (a phone at the ear, a cup at the lips) goes up with it, and takes what it holds along
  let held: React.ReactNode = <Held of={g} />;
  if (!leg && up.grow > 1.01 && g.held.length && !(n.reach ?? []).some((c) => c.k > 0.02)) { const l = p2.length - 1, t = p2[l], R = fig.head.r, k = clamp(2.1 - Math.hypot(t[0] - fig.head.x, t[1] - fig.head.y) / R, 0, 1) * (up.grow - 1), dx = (t[0] - up.nk[0]) * k, dy = (t[1] - up.nk[1]) * k; if (k > 0) { p2[l] = [t[0] + dx, t[1] + dy]; held = <g transform={`translate(${f1(dx)} ${f1(dy)})`}><Held of={g} /></g>; } }
  // a rubber arm stretches the last bit to somebody else's ear
  const far = !leg && g.held.length ? (n.reach ?? []).find((c) => c.beside && c.k > 0.02 && c.by === (limb.id === "arm0" ? 0 : 1)) : undefined;
  if (far) { const l = p2.length - 1, ex = far.beside!.x - far.at.x, ey = far.beside!.y - far.at.y, m = Math.min(1, (0.34 * H * px) / Math.max(1, Math.hypot(ex, ey))) * far.k; p2[l] = [p2[l][0] + ex * m, p2[l][1] + ey * m]; held = <g transform={`translate(${f1(ex * m)} ${f1(ey * m)})`}><Held of={g} /></g>; }
  // a phone lies along the cheek of the head as it is drawn, from the ear down; the hand holds its lower end
  const call = !leg && g.held.length ? (n.reach ?? []).find((c) => c.ear && c.k > 0.02 && c.by === (limb.id === "arm0" ? 0 : 1)) : undefined;
  if (call) { const l = p2.length - 1, t = p2[l], R = fig.head.r * up.grow, hx = up.nk[0] + (fig.head.x - up.nk[0]) * up.grow, hy = up.nk[1] + (fig.head.y - up.nk[1]) * up.grow, dx = (hx - R * 0.55 - t[0]) * call.k, dy = (hy + R * 0.95 - t[1]) * call.k, o = g.held[0], lies = call.k > 0.5; p2[l] = [t[0] + dx, t[1] + dy]; held = <g transform={lies ? `translate(${f1(hx - R * 0.5 - o.x)} ${f1(hy + R * 0.42 - o.y)})` : `translate(${f1(dx)} ${f1(dy)})`}><Held of={g} /></g>; }
  // an empty hand raised to the head is laid beside the big eyes, not over them
  if (!leg && clear && !g.held.length) { const l = p2.length - 1, t = p2[l], dx = t[0] - clear.x + Math.sign(p2[0][0] - clear.x || side) * clear.r * 0.45, dy = t[1] - clear.y, m = Math.hypot(dx, dy) || 1, k = clear.r * 1.02 + limb.end * px * 1.1 - Math.hypot(t[0] - clear.x, dy); if (k > 0) p2[l] = [t[0] + (dx / m) * k, t[1] + (dy / m) * k]; }
  // a plate, a tray, a folded cloth is carried level in front of the chest, also on the run: the arm that has it does not swing
  if (!leg && g.held.length && fig.body.form === "upright" && fig.frame.post !== "lie" && /plate|tray|bowl|dish|panjabi|shirt|folded|থালা|প্লেট|বাটি|পাঞ্জাবি/i.test(String(n.a.held ?? ""))) {
    const o = g.held[0], l = p2.length - 1, t = p2[l], arm = limb.seg.reduce((s, v) => s + v, 0) * px, k = 1 - Math.min(1, Math.max(0, ...(n.reach ?? []).filter((c) => c.by === (limb.id === "arm0" ? 0 : 1)).map((c) => c.k))), dx = (p2[0][0] + arm * 0.62 - t[0]) * k, dy = (p2[0][1] + arm * 0.5 - t[1]) * k;
    p2[l] = [t[0] + dx, t[1] + dy]; if (p2.length === 3) p2[1] = [p2[1][0] + (p2[0][0] + arm * 0.12 - p2[1][0]) * k, p2[1][1] + (p2[0][1] + arm * 0.5 - p2[1][1]) * k];
    held = <g transform={`translate(${f1(dx)} ${f1(dy)}) rotate(${f1(-o.rot * 0.9)} ${f1(o.x)} ${f1(o.y)})`}><Held of={g} /></g>;
  }
  // an arm that goes up goes up beside the head: the elbow swings out and the hose bows round the face
  if (!leg && clear && p2.length === 3) { const t = p2[2], a = p2[0]; if (t[1] < clear.y + clear.r * 0.9) { const s0 = Math.sign(t[0] - clear.x) || Math.sign(a[0] - clear.x) || side, wants = clear.x + s0 * clear.r * 1.5; if (Math.abs(t[0] - clear.x) < clear.r * 1.3 && t[1] > clear.y - clear.r * 2.3) p2[2] = [wants, t[1]]; p2[1] = [s0 > 0 ? Math.max(p2[1][0], wants + clear.r * 0.35) : Math.min(p2[1][0], wants - clear.r * 0.35), (a[1] + p2[2][1]) / 2]; } }
  // on the run the arms go like the rods of an engine: each far out against its own leg, and the hose lags behind the hand
  if (!leg && Math.abs(show().run) > 6 && fig.body.form === "upright" && fig.frame.post === "stand" && p2.length === 3 && !g.held.length && !(n.reach ?? []).some((c) => c.k > 0.02)) {
    const legs = fig.frame.limbs.filter((x) => x.limb.use === "leg"), mine = legs[limb.id === "arm0" ? 0 : 1], hipX = fig.at(fig.frame.joints.contacts.hip.at)[0];
    if (mine) { const len = limb.seg.reduce((s, v) => s + v, 0) * px, u = clamp((fig.at(mine.points[mine.points.length - 1])[0] - hipX) / (0.24 * H * px), -1, 1), a = p2[0], hx = a[0] - u * len * 1.02, hy = a[1] + len * (0.62 - 0.5 * u * u); p2[2] = [hx, hy]; p2[1] = [a[0] - u * len * 0.36, a[1] + len * (0.5 + 0.12 * Math.abs(u))]; }
  }
  // the end of a chase: the one has the other by the wrist, and keeps it
  const S1 = show(), grab = !leg && S1.caught && limb.id === "arm0" && p2.length === 3 && (S1.caught.by === n.a.who || S1.caught.who === n.a.who) ? S1.caught : null;
  if (grab) { const me = S1.faces.find((q) => q.who === n.a.who), o = S1.faces.find((q) => q.who === (grab.by === n.a.who ? grab.who : grab.by)); if (me && o) { const k = grab.k, u = fig.head.r / me.r, side1 = o.x > me.x ? 1 : -1, X = (me.x + o.x) / 2 + (grab.by === n.a.who ? 0 : side1 * me.r * 0.3), Y = (me.y + o.y) / 2 + (me.r + o.r) * 1.32, t: P2 = [fig.head.x + (X - me.x) * u * (n.a.face < 0 ? -1 : 1), fig.head.y + (Y - me.y) * u]; p2[2] = [p2[2][0] + (t[0] - p2[2][0]) * k, p2[2][1] + (t[1] - p2[2][1]) * k]; const mid: P2 = [(p2[0][0] + p2[2][0]) / 2, (p2[0][1] + p2[2][1]) / 2 + limb.seg[0] * px * 0.3]; p2[1] = [p2[1][0] + (mid[0] - p2[1][0]) * k, p2[1][1] + (mid[1] - p2[1][1]) * k]; } }
  // somebody slips over there and the arm goes after them, as long as it has to be
  const goes = !leg && !grab && S1.link && S1.link.by === n.a.who && limb.id === "arm0" && p2.length === 3 ? S1.link : null;
  if (goes) { const me = S1.faces.find((q) => q.who === n.a.who), o = S1.faces.find((q) => q.who === goes.who); if (me && o && Math.hypot(o.x - me.x, o.y - me.y) > (me.r + o.r) * 1.25) { const u = fig.head.r / me.r, side1 = o.x > me.x ? 1 : -1, t: P2 = [fig.head.x + (o.x - side1 * o.r * 0.7 - me.x) * u * (n.a.face < 0 ? -1 : 1), fig.head.y + (clamp(o.y + o.r * 1.4, me.y + me.r * 1.3, me.y + me.r * 2) - me.y) * u]; p2[2] = [p2[2][0] + (t[0] - p2[2][0]) * goes.k, p2[2][1] + (t[1] - p2[2][1]) * goes.k]; p2[1] = [(p2[0][0] + p2[2][0]) / 2, (p2[0][1] + p2[2][1]) / 2 + limb.seg[0] * px * 0.12]; } }
  const busyHand = !!grab || (n.reach ?? []).some((c) => c.k > 0.02) || g.held.length > 0;
  // a cup is held up in front of the fingers, not behind them, and drunk from its rim: the hand stays under the lips
  const cup = !leg && g.held.length > 0 && n.a.held === "cup"; if (cup) { const l = p2.length - 1, t = p2[l], R = fig.head.r, near = clamp(1.5 - Math.hypot(t[0] - fig.mouth[0], t[1] - fig.mouth[1]) / R, 0, 1), dx = R * 0.42 * near, dy = R * 0.86 * near; p2[l] = [t[0] + dx, t[1] + dy]; const o = g.held[0]; held = <g transform={`translate(${f1(p2[l][0] - 6)} ${f1(p2[l][1] - 6)}) rotate(${f1(26 * near)}) scale(-1.35 1.35) translate(${f1(-o.x)} ${f1(-o.y)}) rotate(${f1(-o.rot)} ${f1(o.x)} ${f1(o.y)})`}><Held of={g} /></g>; }
  const h = bend(p2, leg ? Math.max(0, b.dy) * 0.7 : 0, leg ? (p2[0][0] < 0 ? 1 : -1) : side, leg ? (fig.frame.post === "stand" ? 0.012 : 0.06) : busyHand ? 0.16 + (S1.pic?.gag?.what === "long-arm" && S1.pic.gag.who === n.a.who ? 0.5 * kick(S1) : 0) : 0.3, leg ? 0.02 : 0.05), thin = (r: number) => Math.max(4.6, (r * 0.34 + 0.0098 * H) * px), r = thin((limb.r0 + limb.r1) / 2);
  const base = g.regions.find((x) => x.part.what === "limb"), skin = base ? paintOf(base) : "#e2b184", total = limb.seg.reduce((s, v) => s + v, 0) || 1, id = limb.id;
  if (soft0) { const t = taper(h, limb.r0 * px * 0.9, Math.max(3.4, limb.r1 * px * 0.85)); return { art: <g><path d={t.fill} fill={skin} /><path d={t.ink} {...line(w)} /><Held of={g} /></g> }; }
  // sleeves, trouser legs, boots: from where to where along the hose, and how wide
  const tubes: { from: number; to: number; r: number; fill: string; reg: Region }[] = [], rest: Region[] = [], ends: Region[] = [];
  for (const x of g.regions) {
    const s = x.part.shape; if (x === base || x.part.what === "limb") continue;
    if (x.part.what === "hand" || x.part.what === "foot" || (s.kind === "solid" && s.bone === `${id}.e`) || (s.kind === "loft" && s.rings.every((k) => k.bone === `${id}.e`))) { ends.push(x); continue; }
    if (s.kind === "loft" && !x.mark && s.rings.every((k) => k.bone === `${id}.0` || k.bone === `${id}.1` || k.bone === `${id}.e`)) {
      let a = Infinity, z = 0, rr = 0; for (const k of s.rings) { const at = (k.bone.endsWith(".0") ? 0 : k.bone.endsWith(".1") ? limb.seg[0] : total) + k.y; a = Math.min(a, at); z = Math.max(z, at); rr += k.rx / s.rings.length; }
      tubes.push({ from: a / total, to: Math.min(1, z / total), r: Math.max(r + w * 0.55, Math.min(thin(rr) * 1.06, r * 1.55)), fill: paintOf(x), reg: x }); continue;
    }
    rest.push(x);
  }
  const L = h.long, tip = h.pts[h.pts.length - 1], back = h.pts[Math.max(0, h.pts.length - 3)], grow = r + w, natural = ends.filter((x) => x.part.what === "hand" || x.part.what === "foot"), last = ends.length ? ends[ends.length - 1] : undefined, endFill = last ? paintOf(last) : skin;
  let end: React.ReactNode = null;
  if (leg && natural.length && !/^(?:bird|hoof|peg)$/.test(limb.kind)) {
    const e = fig.frame.bones[`${id}.e`], o = fig.at(e.p), t = fig.at([e.p[0] + e.z[0], e.p[1] + e.z[1], e.p[2] + e.z[2]]), dx = (t[0] - o[0]) / px, dy = (t[1] - o[1]) / px, fr = Math.max(limb.end * px * 1.04, r * 1.5), flip = dx < -0.12, far = Math.abs(dx);
    end = <Shoe at={tip} turn={clamp((Math.atan2(dy, Math.max(0.3, far)) * 180) / Math.PI, -70, 75)} flip={flip} long={fr * (1.6 + 1.05 * Math.min(1, far * 1.15))} r={fr} sole={Math.max(limb.end * px * 0.6, 3)} fill={endFill} bare={last ? /skin|fur/.test(last.part.mat) : true} w={w} />;
  } else if (!leg && natural.length && limb.kind !== "claw") {
    const dir = Math.atan2(tip[1] - back[1], tip[0] - back[0]), points = pointer(fig) === id, hr = Math.max(limb.end * px * 0.88, r * 1.42) * ((n.reach ?? []).some((c) => c.face && c.k > 0.25 && c.by === (id === "arm0" ? 0 : 1)) ? 0.8 : 1), G = fig.frame.joints.graspers[id === "arm0" ? 0 : 1], pose = n.a.pose as { finger?: number } | undefined, busy = g.held.length > 0 || fig.frame.held.some((x) => fig.frame.joints.graspers[x.grasper] === G) || fig.body.carried.some((c) => c.grasper === (id === "arm0" ? 0 : 1) && !fig.frame.hidden.size);
    const kind = grab ? (grab.by === n.a.who ? "fist" : "open") : (n.reach ?? []).some((c) => c.face && c.k > 0.25 && c.by === (id === "arm0" ? 0 : 1)) && !g.held.length ? "point" : busy || fig.frame.post === "ride" ? "fist" : points && (pose?.finger ?? 0) > 0.6 ? "point" : Math.sin(dir) < -0.35 ? "open" : "fist";
    end = <Mitt kind={kind} r={hr} at={[tip[0] + Math.cos(dir) * hr * 0.45, tip[1] + Math.sin(dir) * hr * 0.45]} turn={(dir * 180) / Math.PI} flip={Math.cos(dir) < 0} fill={endFill} w={w} />;
  } else if (ends.length) end = ends.map((x) => region(x, w, false, fig.head));
  const cut = natural.length ? L : L + r * 0.4, worn = Math.max(0, ...tubes.filter((t) => t.from < 0.12).map((t) => Math.min(0.9, t.to) * L - r - w * 2));
  const cap = leg ? undefined : <circle cx={f1(h.pts[0][0])} cy={f1(h.pts[0][1])} r={f1(Math.max(r, ...tubes.filter((t) => t.from < 0.12).map((t) => t.r)) + w)} fill={INK} />;
  return { cap, art: (
    <g>
      <path d={run(h, worn, cut)} {...line(grow * 2)} />
      <path d={run(h, worn || -w * 1.6, cut)} {...line(r * 2, skin)} />
      {tubes.map((t) => { const a = t.from * L, z = Math.min(t.to * L, L - (leg ? r * 0.2 : r * 0.5)), open = t.from < 0.12; return <g key={t.reg.key}><path d={run(h, open ? 0 : a - w, z + w)} {...line((t.r + w) * 2)} strokeLinecap="butt" /><path d={run(h, open ? -w * 1.4 : a, z)} {...line(t.r * 2, t.fill)} strokeLinecap="butt" />{open ? <circle cx={f1(h.pts[0][0])} cy={f1(h.pts[0][1])} r={f1(t.r)} fill={t.fill} /> : null}</g>; })}
      {rest.map((x) => region(x, w, false, fig.head))}
      {cup ? null : held}
      {end}
      {cup ? held : null}
    </g>
  ) };
}

/** corners of a coat or a belly run round, as a body stuffed with air does */
function plump(l: P2[]): P2[] {
  const out: P2[] = [], N = l.length; if (N < 8) return l;
  for (let i = 0; i < N; i++) { const a = l[i], b = l[(i + 1) % N], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9)); for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); }
  let q = out; const M = q.length; for (let t = 0; t < 7; t++) { const r = q; q = r.map((p, i) => { const a = r[(i + M - 2) % M], b = r[(i + 2) % M]; return [p[0] * 0.5 + (a[0] + b[0]) * 0.25, p[1] * 0.5 + (a[1] + b[1]) * 0.25]; }); }
  return q.filter((_, i) => i % 2 === 0);
}
const rounder = new WeakMap<FigGroup["line"], FigGroup>();
/** the trunk and the skirt, plumped; kept as long as the drawing is */
function plumped(g: FigGroup, c: Cut): FigGroup {
  const had = rounder.get(g.line); if (had) return { ...had, held: g.held, worn: g.worn, marks: g.marks };
  // the waist goes up with the trunk, the hem stays as far down the legs as the cloth is long
  const sk = g.kind === "skirt" && c.k && c.short < 1 ? span(g.line.flat()) : null, cutAt = (k: Cut, p: P2): P2 => { const q = cutOn(k, p); if (!sk) return q; const u = clamp((p[1] - sk.y + sk.ry) / Math.max(1, 2 * sk.ry), 0, 1); return [q[0], q[1] + (p[1] - q[1]) * u]; };
  const all = g.kind === "skirt" ? span(g.line.flat()) : null, flare = (l: P2[]): P2[] => (all && c.k !== 1e-6 && all.ry > all.rx * 0.6 ? l.map(([x, y]) => [all.x + (x - all.x) * (1.02 + 0.13 * ((y - all.y) / all.ry)), y]) : l);
  const j = g.joint, regions = g.regions.map((r) => { if (r.mark || r.size < 60 || r.part.layer === 3 || !/^(?:body|garment)$/.test(r.part.what)) { if (!c.k) return r; const l = r.line.map((q) => q.map((p) => cutAt(c, p))); return { ...r, line: l, d: l.map((q) => soft(q)).join("") }; } const l = r.line.map((q) => flare(plump(q)).map((p) => cutAt(c, p))); return { ...r, line: l, d: l.map((q) => soft(q)).join("") }; }), l = g.line.map((q) => flare(plump(q)).map((p) => cutAt(c, p)));
  const next = { ...g, regions, line: l, d: l.map((q) => soft(q)).join(""), ink: l.map((pts) => ({ pts, closed: true })), inkD: l.map((q) => soft(q)).join(""), joint: j }; rounder.set(g.line, next); return next;
}

/** the head of a person without the nose and moustache of the body: `face` draws those where they belong */
const shaven = new WeakMap<FigGroup["line"], FigGroup>();
function noseless(g: FigGroup, fig: Fig): FigGroup {
  if (!drawsNose(g, fig)) return g; const had = shaven.get(g.line); if (had) return { ...had, held: g.held, worn: g.worn };
  const off = g.regions.filter((r) => r.part.what === "nose" || isTash(r, fig) || (r.part.what === "ear" && fig.head.rot < 40 && fig.head.rot > -40 && span(r.line.flat()).x > fig.head.x + fig.head.r * 0.35)); if (!off.length) return g;
  // where one of them stood out of the outline, that stretch of the line is left out and the cheek closes over it
  const regions = g.regions.filter((r) => !off.includes(r)), near = (ls: P2[][], p: P2) => { let m = Infinity; for (const l of ls) for (const q of l) { const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; if (d < m) m = d; } return m; };
  const kept = regions.filter((r) => !r.mark && !r.behind).flatMap((r) => r.line), gone = off.map((r) => ({ l: r.line, b: span(r.line.flat()) })), out = (p: P2) => gone.some((o) => Math.abs(p[0] - o.b.x) < o.b.rx + 6 && Math.abs(p[1] - o.b.y) < o.b.ry + 6 && near(o.l, p) < near(kept, p));
  let next = { ...g, regions }; const line = g.line.map((l) => l.filter((p) => !out(p))).filter((l) => l.length > 7);
  if (line.length && line.reduce((n, l) => n + l.length, 0) < g.line.reduce((n, l) => n + l.length, 0)) { const j = g.joint, ink = line.map((pts) => (j ? opened(pts, j) : { pts, closed: true })); next = { ...next, line, d: line.map((q) => soft(q)).join(""), ink, inkD: ink.map((l) => soft(l.pts, l.closed)).join("") }; }
  shaven.set(g.line, next); return next;
}
/** tea on a white shirt: a blot with a darker rim that ran down in two tongues, on the cloth and never past its edge */
function spilt(g: FigGroup, c: Cut): React.ReactNode {
  // high on the front, where the hand that hangs at the side does not hide it, and big enough for a phone
  const s = g.stain!, b = span(g.line.flat()), at: P2 = [b.x + b.rx * 0.32, b.y - b.ry * 0.3], k = Math.min(b.rx * 0.6, Math.max(s.r * c.slim, b.ry * 0.3)), hit = (q: string) => inShape(g.line, at[0] + Number(q), at[1]); if (!hit("0")) return null;
  const d = scaled("M-0.78 -0.3C-0.9 -0.78 -0.3 -0.94 -0.02 -0.7C0.3 -1.0 0.92 -0.7 0.76 -0.24C1.0 0.0 0.8 0.34 0.6 0.3C0.6 0.62 0.62 0.92 0.46 0.96C0.3 0.96 0.34 0.6 0.26 0.4C0.12 0.46 0.0 0.44 -0.08 0.4C-0.1 0.8 -0.08 1.3 -0.26 1.32C-0.44 1.3 -0.38 0.8 -0.42 0.36C-0.86 0.4 -1.0 -0.04 -0.78 -0.3Z", k, k);
  return <g transform={`translate(${f1(at[0])} ${f1(at[1])})`}><path d={d} fill="#a5673a" stroke="#6d4022" strokeWidth={3.4} strokeLinejoin="round" /><path d={scaled("M-0.5 -0.34C-0.4 -0.6 -0.1 -0.56 0.06 -0.44", k, k)} {...line(3.4, "#d29a62")} /></g>;
}
/** a closed line without the stretch inside the neck */
function opened(l: P2[], j: { x: number; y: number; r: number }): { pts: P2[]; closed: boolean } {
  const cut = l.map((p) => Math.hypot(p[0] - j.x, p[1] - j.y) < j.r), N = l.length, a = cut.findIndex((c, i) => c && !cut[(i + 1) % N]); if (a < 0) return { pts: l, closed: true };
  const pts: P2[] = []; for (let k = 1; k <= N; k++) { const i = (a + k) % N; if (!cut[i]) pts.push(l[i]); } return { pts, closed: false };
}

/** big tears that spring from behind the hands of somebody who cries and fall in two arcs */
const TEAR = "M0 -1.5C0.5 -0.6 0.86 -0.2 0.86 0.28C0.86 0.78 0.46 1.1 0 1.1C-0.46 1.1 -0.86 0.78 -0.86 0.28C-0.86 -0.2 -0.5 -0.6 0 -1.5Z";
const Tears: React.FC<{ x: number; y: number; r: number; sec: number; w: number }> = ({ x, y, r, sec, w }) => <g>{[0, 1, 2, 3, 4, 5].map((i) => { const s = i % 2 ? 1 : -1, u = (sec * 0.95 + (i >> 1) / 3 + (i % 2) * 0.16) % 1, dx = s * r * (0.72 + 0.85 * u), dy = r * (-0.05 - 1.5 * u + 3.6 * u * u), k = r * 0.17 * Math.min(1, u * 5) * (1 - 0.3 * u), turn = (Math.atan2(-s * 0.85, -1.5 + 7.2 * u) * 180) / Math.PI; return k < 1 ? null : <path key={i} d={TEAR} transform={`translate(${f1(x + dx)} ${f1(y + dy)}) rotate(${f1(turn)}) scale(${f1(k)})`} fill="#9fd6e8" stroke={INK} strokeWidth={(w * 0.7) / k} opacity={Math.min(1, (1 - u) * 5)} />; })}</g>;
export const FigArt: React.FC<{ fig: Fig; n: FigNow }> = ({ fig, n }) => {
  const tall = fig.body.H * fig.px, w = penFor(tall), post = fig.frame.post, sk = fig.body.recipe.colors.skin, ghost = spiritOf(n.recipe)?.look, skin = OWN.has(sk) ? sk : living(sk);
  // the beat: full on one's feet, a nod when seated, nothing for a rider, a sleeper or a hand that has to stay where it is
  const S = show(), me = n.a.who, free = 1 - Math.min(1, Math.max(0, ...(n.reach ?? []).map((q) => q.k))), dances = S.bounce * (S.lead && S.pic?.gag?.who === me || (n.talk ?? 0) > 0.02 ? 1 : 0.62), much = (post === "stand" ? 1 : post === "sit" || post === "ground" ? 0.45 : 0) * (0.4 + 0.6 * free) * (n.a.lift ? 0.3 : 1), k = pulse(0, S) * much * 1.45 * dances;
  // a take: whoever is hit by what they see goes down like a spring and up out of their own collar, before they do anything about it
  const own0 = n.a.act && /shock|startl|recoil|gasp|scared|cheer|surpris/i.test(n.a.act.name) ? S.g - n.a.act.at : -1, gagged = /^(?:edge-bird|sun-looks|knees-knock)$/.test(S.pic?.gag?.what ?? "") ? S.hit : -1, jolt = (S.mood === "real" || S.mood === "grief" ? 0 : take(own0 >= 0 && own0 < 27 ? own0 : gagged)) * (post === "ride" || post === "lie" ? 0.3 : 1) * free, said = (n.talk ?? 0) * 0.03 * much, wide = fig.frame.face.wide > 1.2 ? 0.035 * much : 0;
  /** knees that knock */
  const quake = S.mood === "fear" && S.alive && post === "stand" && !n.a.walking ? Math.sin(S.g * 2.1) * tall * 0.004 * (S.pic?.gag?.what === "knees-knock" ? 1 + 2.6 * Math.abs(kick(S)) : 1) : 0;
  const hip = -fig.frame.joints.contacts.hip.at[1] * fig.px, b: Bob = { hip, dy: post === "stand" && fig.body.form !== "fish" && fig.frame.limbs.some((l) => l.limb.use === "leg") ? k * tall * 0.034 - Math.min(0, jolt) * tall * 0.03 : 0, sy: 1 - 0.05 * k + said + wide + 0.012 * much + jolt * (jolt > 0 ? 0.13 : 0.16), sx: 1 + 0.045 * k - said * 0.7 - wide * 0.7 - jolt * (jolt > 0 ? 0.08 : 0.15) }, bob = `matrix(${b.sx.toFixed(4)} 0 0 ${b.sy.toFixed(4)} ${quake.toFixed(2)} ${(b.hip + b.dy - b.hip * b.sy).toFixed(2)})`;
  // a head too small for a cartoon grows, from the neck up
  const grow = fig.body.form === "upright" && !fig.body.head.onBody ? clamp((tall * 0.128) / fig.head.r, 1, 1.22) : 1, nk = fig.at((fig.frame.bones.n0 ?? fig.frame.bones.head).p), big = grow > 1.01 ? ` translate(${f1(nk[0])} ${f1(nk[1])}) scale(${grow.toFixed(3)}) translate(${f1(-nk[0])} ${f1(-nk[1])})` : "";
  // two heads that would lie over each other give way, each from its own neck, as rubber does
  const mine = S.faces.find((q) => q.who === me), apart = mine && fig.body.form === "upright" && !fig.body.head.onBody ? S.faces.reduce((s, q) => { if (q === mine) return s; const dx = mine.x - q.x, sum = (mine.r + q.r) * 1.5, over = Math.abs(mine.y - q.y) < sum * 0.62 ? sum - Math.abs(dx) : 0; return over > 0 ? s + (dx === 0 ? (String(me) < q.who ? -1 : 1) : Math.sign(dx)) * Math.min(over / 2, mine.r * 0.85) : s; }, 0) / mine.r : 0, give = clamp(apart, -0.7, 0.7) * (n.a.face < 0 ? -1 : 1) /* (a body that faces left is drawn mirrored) */, 
    // the joke of the neck: the head goes up out of its collar, a little, more, and right up; the joke of the echo: one tilts, the next one copies it, then all of them
    at0 = S.faces.findIndex((q) => q.who === me), jest = S.mood === "glad" && fig.body.form === "upright" && !fig.body.head.onBody && !fig.frame.held.length ? S.pic?.gag : undefined, pops = jest?.what === "head-pops" && jest.who === me ? kick(S) * free * 1.5 : 0, copies = jest?.what === "echo" && S.step >= 0 && (S.step === 2 || at0 % 2 === S.step) ? kick(S) * free * 15 * (n.a.face < 0 ? -1 : 1) * (S.step === 2 && at0 % 2 ? -1 : 1) : 0,
    bent = pops ? ` translate(0 ${f1(-pops * fig.head.r)})` : copies ? ` rotate(${f1(copies)} ${f1(nk[0])} ${f1(nk[1])})` : Math.abs(give) > 0.02 ? ` translate(${f1(give * fig.head.r)} 0) rotate(${f1(give * 14)} ${f1(nk[0])} ${f1(nk[1])})` : "";
  const cut = cutOf(fig, tall);
  // the arm that holds a phone to the ear is in front of the head, whichever arm it is: a call is seen
  const calls = (n.reach ?? []).filter((c) => c.ear && c.k > 0.3).map((c) => `arm${c.by}`), order = calls.length && fig.frame.held.length ? [...fig.groups.filter((g) => !calls.includes(g.name)), ...fig.groups.filter((g) => calls.includes(g.name))] : fig.groups;
  const busy = fig.frame.held.length > 0 || fig.body.carried.length > 0 || (n.reach ?? []).some((q) => q.k > 0.02), clear = fig.body.form === "upright" && !fig.body.head.onBody && !busy ? { x: nk[0] + (fig.head.x - nk[0]) * grow, y: nk[1] + (fig.head.y - nk[1]) * grow, r: fig.head.r * grow } : null;
  const limbs = new Map(fig.groups.flatMap((g) => { const q = g.kind === "arm" || g.kind === "leg" ? fig.frame.limbs.find((x) => x.limb.id === g.name && HOSED.test(x.limb.kind)) : undefined; return q ? [[g.name, { leg: q.limb.use === "leg", ...limbArt(g, q, fig, w, b, n, clear, { nk, grow }, cut) }] as const] : []; })), trunk = fig.groups.findIndex((g) => g.kind === "torso");
  const crying = fig.body.form === "upright" && fig.frame.face.mood === "sad" && fig.frame.limbs.filter((q) => { if (q.limb.use !== "arm") return false; const z = fig.at(q.points[q.points.length - 1]); return Math.hypot(z[0] - fig.head.x, z[1] - fig.head.y) < fig.head.r * 1.25; }).length > 1;
  // a skirt over folded legs lies on them
  const heap = fig.groups.find((g) => g.kind === "skirt"), lap = heap && (lapped(fig.frame) || fig.frame.squats || (!!fig.body.recipe.build && post === "sit" && fig.frame.settle > 0.5)) ? heap : null, seq = lap ? order.flatMap((g) => (g === lap ? [] : g === order.filter((q) => q.kind === "leg").at(-1) ? [g, lap] : [g])) : order;
  return (
    <g>
      {ghost ? <Aura fig={fig} look={ghost} sec={n.sec} /> : null}
      {fig.shadow && !ghost ? <ellipse cx={f1(fig.shadow.x)} cy={f1(fig.shadow.y + 3)} rx={f1(fig.shadow.rx * (0.4 + 0.6 * cut.slim) * (1 + 0.05 * k))} ry={f1(fig.shadow.ry * 0.85)} fill="#3a2417" opacity={0.3} /> : null}
      {seq.map((g0) => {
        const at = fig.groups.indexOf(g0);
        if (ghost && g0.kind === "leg") return null;
        const g = fig.body.form === "upright" && !fig.body.head.onBody && /^(?:torso|skirt|back|other)$/.test(g0.kind) ? plumped(g0, g0 === lap ? { ...cut, short: 1 } : cut) : g0.kind === "head" ? noseless(g0, fig) : g0, limb = limbs.get(g.name);
        if (limb) return <g key={g.name} transform={limb.leg ? undefined : bob}>{at < trunk ? limb.cap : null}{limb.art}<WornOn of={g} /></g>;
        const solo = g.regions.length === 1;
        return (
          <g key={g.name} transform={g.kind === "leg" ? undefined : g.kind === "head" ? `${bob}${bent}${big}` : bob}>
            {ghost && g.kind === "head" ? <Tresses fig={fig} look={ghost} sec={n.sec} w={w} /> : null}
            {at === trunk ? fig.groups.slice(at + 1).map((q) => <React.Fragment key={q.name}>{limbs.get(q.name)?.cap}</React.Fragment>) : null}
            {/* the neck is a hose as well: it reaches after the head */}
            {g.kind === "head" && pops > 0.05 ? [w * 2, 0].map((o) => <path key={`np${o}`} d={`M${f1(nk[0])} ${f1(nk[1] - fig.head.r * 0.1)}Q${f1(nk[0] + fig.head.r * 0.2 * Math.sin(S.g))} ${f1(nk[1] + pops * fig.head.r * 0.5)} ${f1(nk[0])} ${f1(nk[1] + pops * fig.head.r + 4)}`} fill="none" stroke={o ? INK : skin} strokeWidth={f1(fig.head.r * 0.34 + o)} strokeLinecap="round" />) : null}
            {g.kind === "head" && !pops && Math.abs(give) > 0.12 && !ghost ? [w * 2, 0].map((o) => <path key={`nk${o}`} d={`M${f1(nk[0])} ${f1(nk[1])}Q${f1(nk[0])} ${f1(nk[1] - fig.head.r * 0.02)} ${f1(nk[0] - give * fig.head.r * 0.9)} ${f1(nk[1] + fig.head.r * 0.06)}`} fill="none" stroke={o ? INK : skin} strokeWidth={f1(fig.head.r * 0.3 + o)} strokeLinecap="round" />) : null}
            <Held of={g} />
            {g.regions.map((r) => region(r, w, solo, fig.head))}
            {g.stain ? spilt(g, cut) : null}
            <path d={g.inkD} {...line(w)} />
            {ghost && (g.kind === "skirt" || g.kind === "torso") ? <Drip line={g.line} look={ghost} sec={n.sec} w={w} hem={g.kind === "skirt"} /> : null}
            {g.marks.length ? face(g, fig, w, skin) : null}
            <WornOn of={g} />
          </g>
        );
      })}
      {crying ? <Tears x={nk[0] + (fig.head.x - nk[0]) * grow} y={nk[1] + (fig.head.y - nk[1]) * grow} r={fig.head.r * grow} sec={n.sec} w={w} /> : null}
    </g>
  );
};

/** nobody smiles who is running for it, whatever face the shot came with */
const FLEES = /^(?:chase|flood)$/;
/** who has been caught hangs their head; who caught them stands tall with a fist on the hip */
const SHAME: Pose = { ...POSES.stand, lean: 9, head: 26, armF: [-14, 8] } as Pose, PROUD: Pose = { ...POSES.handsHips, lean: -5 } as Pose;
const toPose = (a: Pose, b: Pose, k: number): Pose => Object.fromEntries(Object.entries(a).map(([q, v]) => { const w = (b as unknown as Record<string, unknown>)[q]; return [q, typeof v === "number" && typeof w === "number" ? v + (w - v) * k : Array.isArray(v) && Array.isArray(w) ? v.map((x, i) => x + ((w[i] ?? x) - x) * k) : v]; })) as unknown as Pose;
/** whoever lies on their back keeps the head on the pillow, so that the face is seen and not the chin from below, and the arms beside them */
const lies = (p: Pose): Pose => { const k = clamp((-p.lean - 55) / 25, 0, 1), arm = (q: [number, number], w: [number, number]): [number, number] => (q[0] < -60 && q[1] < -60 ? [q[0] + (w[0] - q[0]) * k, q[1] + (w[1] - q[1]) * k] : q); return k <= 0 ? p : { ...p, head: Math.max(p.head, p.head + (66 - p.head) * k), armN: arm(p.armN, [64, 104]), armF: arm(p.armF, [70, 96]) }; };
/** the face and the stance the story gives them here, where the shot says something else */
function felt(m: FigNow): Partial<FigNow["a"]> | null {
  const s = show(), who = m.a.who, mood = m.a.mood, happy = /^(?:happy|love|excited|proud)$/.test(mood), c = s.caught;
  if (c && (c.who === who || c.by === who)) return { mood: c.who === who ? "sad" : "angry", pose: toPose(m.a.pose, c.who === who ? SHAME : PROUD, c.k) };
  // nobody smiles on the run from somebody, in the water, or over a grave; nobody mourns who carries the winner
  if (happy && ((FLEES.test(s.is) && s.mood === "danger") || (Math.abs(s.run) > 6 && s.mood !== "glad") || (s.mood === "grief" && s.is === "flood"))) return { mood: "nervous" };
  if (s.bear && who !== s.weeps && /^(?:sad|nervous)$/.test(mood)) return { mood: "happy" };
  return !happy && mood === "neutral" && (s.mood === "danger" || (s.mood === "worry" && Math.abs(s.run) > 6)) ? { mood: "nervous" } : null;
}
export const Actor: React.FC<{ d: ActorDraw }> = ({ d }) => { const m = d.now ?? alone(d), sp = spiritOf(m.recipe), n: FigNow = { ...m, ...(sp ? { recipe: sp.recipe } : {}), headYaw: 32 }, f = felt(m), up = show().moved[m.a.who]; if (f) n.a = { ...m.a, ...f }; n.a = { ...n.a, pose: lies(n.a.pose) }; const one = <FigArt fig={figureAt(n)} n={n} />; if (!up) return one;
  const mine = show().faces.find((q) => q.who === m.a.who); if (!mine) return one; const [dx, dy] = up, fig = figureAt(n), u = fig.head.r / mine.r; return <g transform={`translate(${f1(dx * u * (m.a.face < 0 ? -1 : 1))} ${f1(dy * u)})`}>{one}</g>; };
