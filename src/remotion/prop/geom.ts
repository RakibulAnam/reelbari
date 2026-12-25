import { mix, shade } from "../place/light";
import type { Hint, Prim, PrimRole } from "./types";

/**
 * The BASE PARTS (05 §10a, "the alphabet"): parameterised drawers that every family builds from. Each returns
 * plain marks (Prim[]) in the prop's frame (origin at the base, up = −y). They are pure: the same numbers give the
 * same marks. Each mark carries a hint of its shape so the studio can rebuild it as Thing parts.
 *
 * Parts: ellipse, rrect, trap, cyl (cylinder with a rim), lathe (any turned body: kolshi, hari, bottle, glass, vase,
 * bell, from a half profile), bowl, dome, box (a box with a top and a side face), slab, stick, line, blade, wheel,
 * handle (loop, bail, bar, knob), lid, spout, sheet (paper with lines), cloth (hanging, folded, draped), screen, strings,
 * flame, glow, heap (a mound of food), pattern (stripes, dots, checks, floral, alpona, border, weave), legs, text.
 */

/** one decimal, enough for a 1080-wide stage and short paths */
export const f = (n: number) => (Number.isFinite(n) ? Math.round(n * 10) / 10 : 0).toString();
export type Pt = [number, number];
const pts = (p: Pt[]) => p.map(([x, y]) => `${f(x)} ${f(y)}`);

export const INK = "#1d1b2e";
export { mix, shade };

// ───────────── paths ─────────────
export const ellD = (cx: number, cy: number, rx: number, ry: number) =>
  `M${f(cx - rx)} ${f(cy)}A${f(rx)} ${f(ry)} 0 1 0 ${f(cx + rx)} ${f(cy)}A${f(rx)} ${f(ry)} 0 1 0 ${f(cx - rx)} ${f(cy)}Z`;
export function rrectD(x: number, y: number, w: number, h: number, r = 0): string {
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  if (!k) return `M${f(x)} ${f(y)}H${f(x + w)}V${f(y + h)}H${f(x)}Z`;
  return `M${f(x + k)} ${f(y)}H${f(x + w - k)}Q${f(x + w)} ${f(y)} ${f(x + w)} ${f(y + k)}V${f(y + h - k)}Q${f(x + w)} ${f(y + h)} ${f(x + w - k)} ${f(y + h)}H${f(x + k)}Q${f(x)} ${f(y + h)} ${f(x)} ${f(y + h - k)}V${f(y + k)}Q${f(x)} ${f(y)} ${f(x + k)} ${f(y)}Z`;
}
export const polyD = (p: Pt[]) => (p.length ? `M${pts(p).join("L")}Z` : "");
export const lineD = (p: Pt[]) => (p.length ? `M${pts(p).join("L")}` : "");

/** a smooth curve through the points (Catmull-Rom as cubic Béziers); `move` starts a new subpath */
export function smoothD(p: Pt[], move = true): string {
  if (p.length < 2) return "";
  let d = move ? `M${f(p[0][0])} ${f(p[0][1])}` : `L${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] ?? p[i], b = p[i], c = p[i + 1], e = p[i + 2] ?? c;
    const c1: Pt = [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6];
    const c2: Pt = [c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6];
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(c[0])} ${f(c[1])}`;
  }
  return d;
}
const rad = (d: number) => (d * Math.PI) / 180;
export const rot = (p: Pt, deg: number, o: Pt = [0, 0]): Pt => {
  const c = Math.cos(rad(deg)), s = Math.sin(rad(deg)), x = p[0] - o[0], y = p[1] - o[1];
  return [o[0] + x * c - y * s, o[1] + x * s + y * c];
};

// ───────────── marks ─────────────
type Opt = { role?: PrimRole; ink?: number; op?: number; tf?: string; clip?: string; when?: Prim["when"]; glow?: boolean; fx?: Prim["fx"] };
const pick = (o: Opt): Partial<Prim> => {
  const out: Partial<Prim> = {};
  if (o.role) out.role = o.role;
  if (o.ink !== undefined) out.ink = o.ink;
  if (o.op !== undefined) out.op = o.op;
  if (o.tf) out.tf = o.tf;
  if (o.clip) out.clip = o.clip;
  if (o.when) out.when = o.when;
  if (o.glow) out.glow = o.glow;
  if (o.fx) out.fx = o.fx;
  return out;
};
export const fillP = (d: string, fill: string, hint?: Hint, o: Opt = {}): Prim => ({ d, fill, ...(hint ? { hint } : {}), role: "body", ...pick(o) });
export const strokeP = (d: string, color: string, sw: number, hint?: Hint, o: Opt = {}): Prim => ({ d, stroke: color, sw, ...(hint ? { hint } : {}), role: "detail", ...pick(o) });

export const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: string, o: Opt = {}): Prim =>
  fillP(ellD(cx, cy, rx, ry), fill, { shape: "ellipse", cx, cy, w: rx * 2, h: ry * 2 }, o);
export const rrect = (x: number, y: number, w: number, h: number, r: number, fill: string, o: Opt = {}): Prim =>
  fillP(rrectD(x, y, w, h, r), fill, { shape: r > 0 ? "round" : "rect", cx: x + w / 2, cy: y + h / 2, w, h, ...(r > 0 ? { round: Math.min(1, (r * 2) / Math.max(1, Math.min(w, h))) } : {}) }, o);
/** a trapezoid standing on y (bottom width wb, top width wt) */
export const trap = (cx: number, y: number, wb: number, wt: number, h: number, fill: string, o: Opt = {}): Prim =>
  fillP(polyD([[cx - wb / 2, y], [cx + wb / 2, y], [cx + wt / 2, y - h], [cx - wt / 2, y - h]]), fill, { shape: "trapezoid", cx, cy: y - h / 2, w: Math.max(wb, wt), h, taper: wt / Math.max(1, wb) }, o);
export const poly = (p: Pt[], fill: string, o: Opt = {}): Prim => {
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return fillP(polyD(p), fill, { shape: p.length === 3 ? "triangle" : "round", cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, round: 0.1 }, o);
};
/** a closed smooth blob through the points */
export const blob = (p: Pt[], fill: string, o: Opt = {}): Prim => {
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return fillP(smoothD([...p, p[0], p[1]]) + "Z", fill, { shape: "ellipse", cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 }, o);
};
/** a straight or bent line, stroked (a string, a spoke, a crack) */
export const line = (p: Pt[], color: string, sw: number, o: Opt & { smooth?: boolean } = {}): Prim => {
  const [a, b] = [p[0], p[p.length - 1]];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const hint: Hint | undefined = p.length >= 2 ? { shape: "line", cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, w: Math.max(1, len), h: sw, rot: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI, thick: sw } : undefined;
  return strokeP(o.smooth ? smoothD(p) : lineD(p), color, sw, hint, o);
};

/**
 * A cylinder seen a little from above: a body that may taper (wt/wb) with a curved bottom, and the top rim as an
 * ellipse (its own colour: the inside of a cup, a lid, a can top; null = no rim drawn).
 */
export function cyl(cx: number, y: number, wb: number, wt: number, h: number, fill: string, rim: string | null, o: Opt & { e?: number } = {}): Prim[] {
  const e = o.e ?? 0.13, eb = (wb / 2) * e * 1.4, et = (wt / 2) * e * 1.4;
  const d = `M${f(cx - wb / 2)} ${f(y - eb)}A${f(wb / 2)} ${f(eb)} 0 0 0 ${f(cx + wb / 2)} ${f(y - eb)}L${f(cx + wt / 2)} ${f(y - h)}A${f(wt / 2)} ${f(et)} 0 0 1 ${f(cx - wt / 2)} ${f(y - h)}Z`;
  const out: Prim[] = [fillP(d, fill, { shape: "cylinder", cx, cy: y - h / 2, w: Math.max(wb, wt), h, turned: true }, o)];
  if (rim) out.push(fillP(ellD(cx, y - h, wt / 2, et), rim, { shape: "ellipse", cx, cy: y - h, w: wt, h: et * 2 }, { ...o, role: "detail" }));
  return out;
}

/**
 * A turned body from its half profile: [halfWidth, y] pairs from the top (the lip) down to the base. The sides are
 * smooth curves through the points; the lip and the base are straight. One function draws a kolshi, a hari, a
 * bottle, a vase, a glass chimney or a bell.
 */
export function lathe(cx: number, prof: Pt[], fill: string, o: Opt = {}): Prim {
  if (prof.length < 2) return ellipse(cx, -10, 10, 10, fill, o);
  const right = prof.map(([hw, y]) => [cx + hw, y] as Pt);
  const left = [...prof].reverse().map(([hw, y]) => [cx - hw, y] as Pt);
  const d = `M${f(cx - prof[0][0])} ${f(prof[0][1])}` + smoothD(right, false) + smoothD(left, false) + "Z";
  const w = Math.max(...prof.map((p) => p[0])) * 2, y0 = Math.min(...prof.map((p) => p[1])), y1 = Math.max(...prof.map((p) => p[1]));
  return fillP(d, fill, { shape: "ellipse", cx, cy: (y0 + y1) / 2, w, h: y1 - y0, turned: true }, o);
}

/** a half-ellipse: a bowl (down) under a rim line, or a dome (up) on a base line */
export function dome(cx: number, y: number, w: number, h: number, fill: string, down = false, o: Opt = {}): Prim {
  const d = `M${f(cx - w / 2)} ${f(y)}A${f(w / 2)} ${f(h)} 0 0 ${down ? 0 : 1} ${f(cx + w / 2)} ${f(y)}Z`;
  return fillP(d, fill, { shape: "dome", cx, cy: down ? y + h / 2 : y - h / 2, w, h, ...(down ? { rot: 180 } : {}) }, o);
}
/** a bowl: the body under the rim and the rim's opening */
export function bowl(cx: number, rimY: number, w: number, depth: number, fill: string, inside: string | null, o: Opt & { foot?: number } = {}): Prim[] {
  const e = w * 0.12;
  const body = `M${f(cx - w / 2)} ${f(rimY)}Q${f(cx - w / 2)} ${f(rimY + depth)} ${f(cx)} ${f(rimY + depth)}Q${f(cx + w / 2)} ${f(rimY + depth)} ${f(cx + w / 2)} ${f(rimY)}A${f(w / 2)} ${f(e)} 0 0 1 ${f(cx - w / 2)} ${f(rimY)}Z`;
  const out: Prim[] = [];
  if (o.foot) out.push(trap(cx, rimY + depth + o.foot * 0.2, w * 0.36, w * 0.3, o.foot, shade(fill, -0.12), { role: "detail" }));
  out.push(fillP(body, fill, { shape: "dome", cx, cy: rimY + depth / 2, w, h: depth, rot: 180, turned: true }, o));
  if (inside) out.push(fillP(ellD(cx, rimY, w / 2, e), inside, { shape: "ellipse", cx, cy: rimY, w, h: e * 2 }, { ...o, role: "detail" }));
  return out;
}

/**
 * A box seen front-on with its top and right side showing (an oblique view): the front face, a lighter top and a
 * darker side. `d` is the depth; 0 draws the front only.
 */
export function box(cx: number, y: number, w: number, h: number, d: number, fill: string, o: Opt & { r?: number; top?: string; side?: string } = {}): Prim[] {
  const x = cx - w / 2, dx = d * 0.5, dy = d * 0.32;
  const out: Prim[] = [];
  if (d > 0) {
    out.push(fillP(polyD([[x, y - h], [x + dx, y - h - dy], [x + w + dx, y - h - dy], [x + w, y - h]]), o.top ?? shade(fill, 0.18), undefined, { ...o, role: o.role ?? "body" }));
    out.push(fillP(polyD([[x + w, y - h], [x + w + dx, y - h - dy], [x + w + dx, y - dy], [x + w, y]]), o.side ?? shade(fill, -0.18), undefined, { ...o, role: o.role ?? "body" }));
  }
  out.push(rrect(x, y - h, w, h, o.r ?? 0, fill, o));
  return out;
}
/** a slab: a flat board seen from the front with its top edge (a table top, a shelf, a seat) */
export const slab = (cx: number, y: number, w: number, t: number, d: number, fill: string, o: Opt = {}): Prim[] => box(cx, y, w, t, d, fill, o);

/** a stick as a filled bar with round ends (it takes an outline in every style, unlike a bare stroke) */
export function stick(a: Pt, b: Pt, w: number, fill: string, o: Opt = {}): Prim {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / len * (w / 2), ny = (b[0] - a[0]) / len * (w / 2);
  const d = `M${f(a[0] + nx)} ${f(a[1] + ny)}L${f(b[0] + nx)} ${f(b[1] + ny)}A${f(w / 2)} ${f(w / 2)} 0 0 0 ${f(b[0] - nx)} ${f(b[1] - ny)}L${f(a[0] - nx)} ${f(a[1] - ny)}A${f(w / 2)} ${f(w / 2)} 0 0 0 ${f(a[0] + nx)} ${f(a[1] + ny)}Z`;
  return fillP(d, fill, { shape: "capsule", cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, w: len + w, h: w, rot: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI }, { role: "wood", ...o });
}

/** a blade from its heel (x, y), `len` long along angle `ang` (0 = up), `curve` > 0 bends it like a sickle */
export function blade(x: number, y: number, len: number, wid: number, ang: number, curve: number, fill: string, o: Opt = {}): Prim {
  const tip: Pt = [0, -len], back: Pt[] = [[-wid / 2, 0], [-wid / 2 + curve * len * 0.3, -len * 0.5], tip];
  const edge: Pt[] = [tip, [wid / 2 + curve * len * 0.45, -len * 0.45], [wid / 2, 0]];
  const all = [...back, ...edge.slice(1)].map((p) => rot(p, ang)).map(([px, py]) => [px + x, py + y] as Pt);
  const d = smoothD(all.slice(0, 3)) + smoothD(all.slice(2), false) + "Z";
  const c = rot([0, -len / 2], ang);
  return fillP(d, fill, { shape: "lens", cx: x + c[0], cy: y + c[1], w: wid, h: len, rot: ang }, { role: "blade", ...o });
}

/** a wheel: tyre, rim, spokes and hub; spins when the prop moves */
export function wheel(cx: number, cy: number, r: number, o: { spokes?: number; tyre?: string; rim?: string; hub?: string; solid?: boolean; spin?: number } = {}): Prim[] {
  const tyre = o.tyre ?? "#2a2a30", rim = o.rim ?? "#c9ccd4", n = o.spokes ?? 10;
  const fx = o.spin ? { k: "spin" as const, cx, cy, speed: o.spin } : undefined;
  const out: Prim[] = [ellipse(cx, cy, r, r, tyre, { role: "wheel" })];
  if (o.solid) { out.push(ellipse(cx, cy, r * 0.72, r * 0.72, rim, { role: "wheel" })); out.push(ellipse(cx, cy, r * 0.2, r * 0.2, o.hub ?? shade(rim, -0.3), { role: "wheel" })); return out; }
  out.push(ellipse(cx, cy, r * 0.8, r * 0.8, "#f4f1ea", { role: "wheel", ink: 0.6 }));
  const sp: string[] = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; sp.push(`M${f(cx)} ${f(cy)}L${f(cx + Math.cos(a) * r * 0.8)} ${f(cy + Math.sin(a) * r * 0.8)}`); }
  out.push({ d: sp.join(""), stroke: rim, sw: Math.max(1.5, r * 0.05), role: "wheel", ...(fx ? { fx } : {}) });
  out.push(ellipse(cx, cy, Math.max(3, r * 0.14), Math.max(3, r * 0.14), o.hub ?? "#6a6e76", { role: "wheel" }));
  return out;
}

/** handles: a C loop on a side (cup), a bail arching over the top (bucket, kettle), a bar, a knob */
export function handleLoop(x: number, y0: number, y1: number, out: number, side: 1 | -1, color: string, sw: number): Prim {
  const d = `M${f(x)} ${f(y0)}C${f(x + side * out * 1.2)} ${f(y0 - 2)} ${f(x + side * out * 1.2)} ${f(y1 + 2)} ${f(x)} ${f(y1)}`;
  return { d, stroke: color, sw, role: "handle", hint: { shape: "ring", cx: x + (side * out) / 2, cy: (y0 + y1) / 2, w: out, h: Math.abs(y1 - y0), thick: sw } };
}
export function bail(x0: number, x1: number, y: number, h: number, color: string, sw: number): Prim {
  const d = `M${f(x0)} ${f(y)}C${f(x0)} ${f(y - h * 1.3)} ${f(x1)} ${f(y - h * 1.3)} ${f(x1)} ${f(y)}`;
  return { d, stroke: color, sw, role: "handle", hint: { shape: "dome", cx: (x0 + x1) / 2, cy: y - h / 2, w: Math.abs(x1 - x0), h } };
}
export const knob = (cx: number, cy: number, r: number, fill: string): Prim => ellipse(cx, cy, r, r * 0.8, fill, { role: "handle" });

/** a spout: a tapering tube from (x0, y0) to its tip (x1, y1) */
export function spout(x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, fill: string): Prim {
  const len = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
  const p: Pt[] = [[x0 + nx * w0 / 2, y0 + ny * w0 / 2], [x1 + nx * w1 / 2, y1 + ny * w1 / 2], [x1 - nx * w1 / 2, y1 - ny * w1 / 2], [x0 - nx * w0 / 2, y0 - ny * w0 / 2]];
  return { ...poly(p, fill), role: "spout", hint: { shape: "capsule", cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: len, h: (w0 + w1) / 2, rot: (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI } };
}

/** a lid on a rim at (cx, y), width w: flat, a dome, or a cone, with a knob */
export function lid(cx: number, y: number, w: number, kind: "flat" | "dome" | "cone", fill: string, o: Opt & { knob?: string } = {}): Prim[] {
  const out: Prim[] = [];
  if (kind === "dome") out.push(dome(cx, y, w, w * 0.28, fill, false, { role: "lid", ...o }));
  else if (kind === "cone") out.push({ ...trap(cx, y, w, w * 0.25, w * 0.22, fill, o), role: "lid" });
  else out.push({ ...rrect(cx - w / 2, y - w * 0.08, w, w * 0.1, w * 0.04, fill, o), role: "lid" });
  const top = kind === "dome" ? w * 0.28 : kind === "cone" ? w * 0.22 : w * 0.08;
  out.push({ ...knob(cx, y - top - w * 0.03, w * 0.07, o.knob ?? shade(fill, -0.3)), ...(o.tf ? { tf: o.tf } : {}), role: "lid" });
  return out;
}

/** paper: a sheet with ruled or written lines, a folded corner and a little curl */
export function sheet(cx: number, y: number, w: number, h: number, fill: string, o: Opt & { lines?: number; ink2?: string; fold?: boolean; curl?: number; ruled?: boolean } = {}): Prim[] {
  const x = cx - w / 2, top = y - h, c = o.curl ?? 0;
  const d = `M${f(x)} ${f(top)}L${f(x + w - (o.fold ? w * 0.18 : 0))} ${f(top)}L${f(x + w)} ${f(top + (o.fold ? w * 0.18 : 0))}L${f(x + w)} ${f(y)}Q${f(cx)} ${f(y + c)} ${f(x)} ${f(y)}Z`;
  const out: Prim[] = [fillP(d, fill, { shape: "rect", cx, cy: y - h / 2, w, h }, { role: "paper", ...o })];
  if (o.fold) out.push(fillP(polyD([[x + w - w * 0.18, top], [x + w - w * 0.18, top + w * 0.18], [x + w, top + w * 0.18]]), shade(fill, -0.12), undefined, { role: "paper" }));
  const n = o.lines ?? 0;
  if (n > 0) {
    const gap = (h * 0.78) / (n + 1), segs: string[] = [];
    for (let i = 1; i <= n; i++) { const yy = top + h * 0.12 + gap * i; const len = i === n ? 0.5 : 0.78 - (i % 3) * 0.07; segs.push(`M${f(x + w * 0.12)} ${f(yy)}H${f(x + w * (0.12 + len))}`); }
    out.push({ d: segs.join(""), stroke: o.ink2 ?? (o.ruled ? "#8fb0e0" : "#5a5e6e"), sw: Math.max(1.5, h * 0.012), role: "text" });
  }
  return out;
}

/** cloth: hanging (a towel on a line, a curtain), folded (a stack), or draped over something */
export function cloth(cx: number, y: number, w: number, h: number, kind: "hang" | "fold" | "drape" | "spread", fill: string, o: Opt & { wave?: number } = {}): Prim[] {
  const x = cx - w / 2, wv = o.wave ?? 6;
  if (kind === "fold") {
    const n = Math.max(2, Math.min(5, Math.round(h / 10))), t = h / n, out: Prim[] = [];
    for (let i = 0; i < n; i++) out.push(rrect(x + (i % 2) * 2, y - (i + 1) * t, w - 2, t, t * 0.45, i % 2 ? shade(fill, -0.06) : fill, { role: "cloth" }));
    return out;
  }
  if (kind === "spread") return [fillP(`M${f(x)} ${f(y)}L${f(x + w * 0.08)} ${f(y - h)}H${f(x + w * 0.92)}L${f(x + w)} ${f(y)}Z`, fill, { shape: "trapezoid", cx, cy: y - h / 2, w, h, taper: 0.84 }, { role: "cloth" })];
  // hanging and draped: a top edge, sides that fall, and a wavy hem
  const top = y - h, hem: Pt[] = [];
  const k = Math.max(3, Math.round(w / 22));
  for (let i = k; i >= 0; i--) hem.push([x + (w * i) / k, y + (i % 2 ? wv : -wv * 0.4)]);
  const sideBulge = kind === "drape" ? w * 0.06 : 0;
  const d = `M${f(x)} ${f(top)}H${f(x + w)}Q${f(x + w + sideBulge)} ${f(top + h * 0.5)} ${f(hem[0][0])} ${f(hem[0][1])}` + smoothD(hem, false).slice(0) + `Q${f(x - sideBulge)} ${f(top + h * 0.5)} ${f(x)} ${f(top)}Z`;
  const folds: string[] = [];
  for (let i = 1; i < k; i += 2) folds.push(`M${f(x + (w * i) / k)} ${f(top + h * 0.15)}Q${f(x + (w * i) / k + 3)} ${f(top + h * 0.6)} ${f(x + (w * i) / k)} ${f(y - 2)}`);
  return [fillP(d, fill, { shape: "rect", cx, cy: y - h / 2, w, h }, { role: "cloth", ...(o.fx ? { fx: o.fx } : {}) }), { d: folds.join(""), stroke: shade(fill, -0.22), sw: Math.max(1.5, w * 0.012), role: "cloth", op: 0.8 }];
}

/** a screen: dark glass, lit with a picture or an interface when on */
export function screen(x: number, y: number, w: number, h: number, ui: "chat" | "video" | "call" | "news" | "code" | "map" | "game" | "blank" | "static", on: boolean, o: { tint?: string } = {}): Prim[] {
  const out: Prim[] = [rrect(x, y, w, h, Math.min(w, h) * 0.06, "#1c2230", { role: "screen" })];
  if (!on) { out.push({ d: `M${f(x + w * 0.15)} ${f(y + h * 0.2)}L${f(x + w * 0.35)} ${f(y + h * 0.08)}`, stroke: "#5a6680", sw: Math.max(1.5, w * 0.03), role: "glass", op: 0.8 }); return out; }
  const bg = o.tint ?? (ui === "news" ? "#c8e0f8" : ui === "video" ? "#8fd0ff" : ui === "code" ? "#203040" : ui === "game" ? "#ffd86a" : ui === "static" ? "#b8bcc8" : "#e8f4ff");
  const ix = x + w * 0.07, iy = y + h * 0.06, iw = w * 0.86, ih = h * 0.88;
  out.push(rrect(ix, iy, iw, ih, Math.min(iw, ih) * 0.04, bg, { role: "screen", glow: true, ink: 0, when: "on" }));
  const bars: Prim[] = [];
  const bar = (bx: number, by: number, bw: number, bh: number, c: string) => bars.push(rrect(bx, by, bw, bh, bh * 0.45, c, { role: "screen", ink: 0, when: "on" }));
  if (ui === "chat") { for (let i = 0; i < 4; i++) { const me = i % 2 === 1; bar(me ? ix + iw * 0.38 : ix + iw * 0.06, iy + ih * (0.12 + i * 0.2), iw * 0.56, ih * 0.12, me ? "#7fd18a" : "#ffffff"); } }
  else if (ui === "call") { out.push(ellipse(ix + iw / 2, iy + ih * 0.35, iw * 0.18, iw * 0.18, "#f0c89a", { ink: 0.5, when: "on" })); bar(ix + iw * 0.2, iy + ih * 0.72, iw * 0.24, ih * 0.1, "#e04848"); bar(ix + iw * 0.56, iy + ih * 0.72, iw * 0.24, ih * 0.1, "#40b060"); }
  else if (ui === "news") { bar(ix, iy + ih * 0.72, iw, ih * 0.14, "#c82828"); bar(ix + iw * 0.06, iy + ih * 0.1, iw * 0.4, ih * 0.46, "#5a8ac0"); }
  else if (ui === "video") { out.push(fillP(polyD([[ix + iw * 0.42, iy + ih * 0.32], [ix + iw * 0.62, iy + ih * 0.5], [ix + iw * 0.42, iy + ih * 0.68]]), "#ffffff", undefined, { role: "screen", ink: 0.5, when: "on" })); bar(ix + iw * 0.05, iy + ih * 0.86, iw * 0.9, ih * 0.05, "#e04848"); }
  else if (ui === "code") { for (let i = 0; i < 5; i++) bar(ix + iw * (0.06 + (i % 3) * 0.06), iy + ih * (0.1 + i * 0.16), iw * (0.4 + ((i * 37) % 30) / 100), ih * 0.07, i % 2 ? "#7fe0a0" : "#8fc8ff"); }
  else if (ui === "map") { out.push({ d: `M${f(ix)} ${f(iy + ih * 0.6)}Q${f(ix + iw * 0.5)} ${f(iy + ih * 0.3)} ${f(ix + iw)} ${f(iy + ih * 0.5)}`, stroke: "#5a8ac0", sw: Math.max(2, iw * 0.06), role: "screen", when: "on" }); out.push(ellipse(ix + iw * 0.55, iy + ih * 0.42, iw * 0.06, iw * 0.06, "#e04848", { when: "on" })); }
  else if (ui === "game") { bar(ix + iw * 0.1, iy + ih * 0.7, iw * 0.8, ih * 0.08, "#3a9a4a"); out.push(ellipse(ix + iw * 0.4, iy + ih * 0.55, iw * 0.08, iw * 0.08, "#e04848", { when: "on" })); }
  else if (ui === "static") { for (let i = 0; i < 6; i++) bar(ix, iy + ih * (0.08 + i * 0.15), iw, ih * 0.05, i % 2 ? "#ffffff" : "#5a5e6e"); }
  out.push(...bars);
  return out;
}

/** strings stretched between two lines (an ektara, a guitar, a net's mesh lines) */
export function strings(a: Pt, b: Pt, n: number, gap: number, color = "#3a3428", sw = 1.4): Prim {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len, seg: string[] = [];
  for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * gap; seg.push(`M${f(a[0] + nx * o)} ${f(a[1] + ny * o)}L${f(b[0] + nx * o)} ${f(b[1] + ny * o)}`); }
  return { d: seg.join(""), stroke: color, sw, role: "string" };
}

/** a flame standing on (cx, y), `s` tall: an outer and an inner tongue, flickering */
export function flame(cx: number, y: number, s: number, o: { when?: Prim["when"]; phase?: number; colors?: [string, string] } = {}): Prim[] {
  const [outer, inner] = o.colors ?? ["#ff9a2a", "#ffe27a"];
  const fx = { k: "flicker" as const, cx, cy: y, phase: o.phase ?? 0 };
  const tongue = (k: number, c: string): Prim => ({
    d: `M${f(cx)} ${f(y - s * k)}C${f(cx + s * 0.32 * k)} ${f(y - s * 0.55 * k)} ${f(cx + s * 0.34 * k)} ${f(y)} ${f(cx)} ${f(y)}C${f(cx - s * 0.34 * k)} ${f(y)} ${f(cx - s * 0.32 * k)} ${f(y - s * 0.55 * k)} ${f(cx)} ${f(y - s * k)}Z`,
    fill: c, role: "flame", glow: true, ink: k < 1 ? 0 : 0.6, fx, hint: { shape: "drop", cx, cy: y - (s * k) / 2, w: s * 0.6 * k, h: s * k },
    ...(o.when ? { when: o.when } : {}),
  });
  return [tongue(1, outer), tongue(0.6, inner)];
}
/** a soft light around a lamp (drawn under the lamp; the pen styles leave faint marks out) */
export const glowHalo = (cx: number, cy: number, r: number, color: string, when?: Prim["when"]): Prim[] => [
  { d: ellD(cx, cy, r, r), fill: color, op: 0.18, role: "glow", glow: true, ink: 0, ...(when ? { when } : {}) },
  { d: ellD(cx, cy, r * 0.55, r * 0.55), fill: color, op: 0.28, role: "glow", glow: true, ink: 0, ...(when ? { when } : {}) },
];

/** a mound of food on a plate (rice, muri, a heap of fruit): a bumpy top over a flat base */
export function heap(cx: number, y: number, w: number, h: number, fill: string, bumps = 5, o: Opt = {}): Prim {
  const p: Pt[] = [[cx - w / 2, y]];
  for (let i = 0; i <= bumps; i++) { const t = i / bumps, a = Math.sin(t * Math.PI); p.push([cx - w / 2 + w * t, y - h * (0.25 + 0.75 * a) - (i % 2 ? h * 0.08 : 0)]); }
  p.push([cx + w / 2, y]);
  const d = smoothD(p) + "Z";
  return fillP(d, fill, { shape: "dome", cx, cy: y - h / 2, w, h }, { role: "content", ...o });
}

/** a pattern inside a shape: stripes, bands, dots, checks, a floral or alpona motif, a border, a weave */
export function pattern(clip: string, kind: string, color: string, bx: { x: number; y: number; w: number; h: number }, n = 4): Prim[] {
  return patternRaw(clip, kind, color, bx, n).map((p) => ({ ...p, pat: kind }));
}
function patternRaw(clip: string, kind: string, color: string, bx: { x: number; y: number; w: number; h: number }, n: number): Prim[] {
  const { x, y, w, h } = bx, segs: string[] = [], out: Prim[] = [];
  const sw = Math.max(1.5, Math.min(w, h) * 0.045);
  switch (kind) {
    case "stripes": for (let i = 1; i <= n * 2; i += 2) { const xx = x + (w * i) / (n * 2 + 1); segs.push(`M${f(xx)} ${f(y - 2)}V${f(y + h + 2)}`); } return [{ d: segs.join(""), stroke: color, sw: (w / (n * 2 + 1)) * 0.9, role: "detail", clip }];
    case "bands": for (let i = 1; i <= n * 2; i += 2) { const yy = y + (h * i) / (n * 2 + 1); segs.push(`M${f(x - 2)} ${f(yy)}H${f(x + w + 2)}`); } return [{ d: segs.join(""), stroke: color, sw: (h / (n * 2 + 1)) * 0.8, role: "detail", clip }];
    case "band": return [{ d: `M${f(x - 2)} ${f(y + h * 0.5)}H${f(x + w + 2)}`, stroke: color, sw: h * 0.22, role: "detail", clip }];
    case "border": return [{ d: `M${f(x - 2)} ${f(y + h * 0.88)}H${f(x + w + 2)}M${f(x - 2)} ${f(y + h * 0.12)}H${f(x + w + 2)}`, stroke: color, sw: h * 0.09, role: "detail", clip }];
    case "checks": for (let i = 1; i < n * 2; i += 2) { segs.push(`M${f(x + (w * i) / (n * 2))} ${f(y - 2)}V${f(y + h + 2)}`); segs.push(`M${f(x - 2)} ${f(y + (h * i) / (n * 2))}H${f(x + w + 2)}`); } return [{ d: segs.join(""), stroke: color, sw: (Math.min(w, h) / (n * 2)) * 0.8, role: "detail", clip, op: 0.85 }];
    case "weave": for (let i = 1; i < n * 3; i++) { segs.push(`M${f(x + (w * i) / (n * 3))} ${f(y - 2)}V${f(y + h + 2)}`); } for (let i = 1; i < n * 2; i++) segs.push(`M${f(x - 2)} ${f(y + (h * i) / (n * 2))}H${f(x + w + 2)}`); return [{ d: segs.join(""), stroke: color, sw: sw * 0.7, role: "detail", clip }];
    case "dots": {
      const r = Math.min(w, h) / (n * 3.2);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const cx = x + (w * (i + 0.5 + (j % 2) * 0.5)) / n, cy = y + (h * (j + 0.5)) / n; segs.push(ellD(cx, cy, r, r)); }
      return [{ d: segs.join(""), fill: color, role: "detail", clip, ink: 0 }];
    }
    case "floral": case "alpona": {
      const cx = x + w / 2, cy = y + h / 2, R = Math.min(w, h) * 0.3, petals = kind === "alpona" ? 8 : 5;
      for (let i = 0; i < petals; i++) { const a = (i / petals) * Math.PI * 2, px = cx + Math.cos(a) * R * 0.55, py = cy + Math.sin(a) * R * 0.55; segs.push(ellD(px, py, R * 0.32, R * 0.32)); }
      out.push({ d: segs.join(""), fill: color, role: "detail", clip, ink: 0.4 });
      out.push({ d: ellD(cx, cy, R * 0.25, R * 0.25), fill: kind === "alpona" ? "#ffffff" : "#ffd84a", role: "detail", clip, ink: 0.4 });
      if (kind === "alpona") out.push({ d: ellD(cx, cy, R * 1.05, R * 1.05), stroke: color, sw, role: "detail", clip });
      return out;
    }
    default: return [];
  }
}

/** n legs under a top from x0 to x1 at height y (straight, turned, or splayed) */
export function legs(xs: number[], top: number, bottom: number, wid: number, fill: string, style: "straight" | "turned" | "splay" = "straight"): Prim[] {
  return xs.map((x, i) => {
    if (style === "splay") { const out = (i < xs.length / 2 ? -1 : 1) * wid * 0.8; return stick([x, top], [x + out, bottom], wid, fill, { role: "wood" }); }
    if (style === "turned") {
      const h = bottom - top, d = `M${f(x - wid / 2)} ${f(top)}H${f(x + wid / 2)}Q${f(x + wid)} ${f(top + h * 0.3)} ${f(x + wid * 0.4)} ${f(top + h * 0.5)}L${f(x + wid * 0.35)} ${f(bottom)}H${f(x - wid * 0.35)}L${f(x - wid * 0.4)} ${f(top + h * 0.5)}Q${f(x - wid)} ${f(top + h * 0.3)} ${f(x - wid / 2)} ${f(top)}Z`;
      return fillP(d, fill, { shape: "rect", cx: x, cy: (top + bottom) / 2, w: wid, h }, { role: "wood" });
    }
    return rrect(x - wid / 2, top, wid, bottom - top, wid * 0.2, fill, { role: "wood" });
  });
}

/** words on a prop (a sign, a cover, a label): Bangla allowed; the styles redraw it in their own ink */
export const textP = (x: number, y: number, size: number, str: string, fill: string, anchor: "start" | "middle" | "end" = "middle", weight = 700): Prim =>
  ({ d: "", fill, role: "text", text: { x, y, size, str: str.slice(0, 24), anchor, weight }, hint: { shape: "rect", cx: x, cy: y - size / 2, w: size * Math.min(12, str.length) * 0.55, h: size } });

/** a shadow on the floor under a standing prop */
export const floorShadow = (w: number): Prim => ({ d: ellD(0, 0, w * 0.55, Math.max(4, w * 0.06)), fill: "#000000", op: 0.16, role: "shadow", ink: 0 });

/** a palette colour shifted a little, so two props of one palette are never quite the same */
export const jitter = (c: string, k: number) => (k >= 0 ? mix(c, "#ffffff", Math.min(0.3, k)) : mix(c, "#000000", Math.min(0.3, -k)));
