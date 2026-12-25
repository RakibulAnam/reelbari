import { bail, bowl, box, cyl, dome, ellipse, f, flame, handleLoop, heap, lathe, lid, line, pattern, poly, rrect, spout, stick, trap as slope, type Pt } from "../geom";
import type { Built, Prim, PropState } from "../types";
import { PAL, Vary, dark, light } from "../vary";
/** a cup, a tumbler, a jar: wider above than below, and round */
const trap = (...a: Parameters<typeof slope>): Prim => { const q = slope(...a); return q.hint ? { ...q, hint: { ...q.hint, turned: true } } : q; };

/**
 * The VESSELS and FOOD families (05 §1b, §2a): a container is a body (a cylinder, a turned profile or a bowl), an
 * optional handle, lid and spout, and its content at a fill level. Food is a container plus what is on or in it.
 * Material is a seeded choice where life offers one (a kolshi in clay, brass, aluminium or plastic), and so are
 * proportions, handle shapes, patterns and what sits beside it (a cup with or without its saucer).
 */
export type Ctx = { s: PropState; year?: number; text?: string; /** the phrase it was asked for by, for what no state says ("an old boxy television with a dark screen") */ words?: string };
export type Builder = (v: Vary, c: Ctx) => Built;

const TEA = "#b9743a", MILKTEA = "#c8925a", WATER = "#bfe2f2", MILK = "#fbfbf4", CURRY = "#d8901a", DAL = "#e8c040";
const fillOf = (c: Ctx, d: number) => Math.max(0, Math.min(1, c.s.fill ?? d));
const GLASS = "#e6f3f8";

/** a liquid level inside a straight or tapered body seen from the front (a glass, a jar) */
function liquidIn(cx: number, y: number, wb: number, wt: number, h: number, k: number, color: string): Prim[] {
  if (k <= 0.02) return [];
  const lh = h * k * 0.92, wl = wb + (wt - wb) * (lh / h);
  return [{ ...trap(cx, y - 2, wb * 0.9, wl * 0.9, lh - 2, color, { role: "liquid", ink: 0.4 }) }, ellipse(cx, y - lh, wl * 0.45, wl * 0.07, light(color, 0.15), { role: "liquid", ink: 0.3 })];
}
/** the surface of what is in an opaque vessel, seen through its mouth */
const surface = (cx: number, y: number, rx: number, color: string, k: number): Prim[] => (k > 0.15 ? [ellipse(cx, y + rx * 0.05 * (1 - k), rx * (0.7 + 0.25 * k), rx * 0.11 * (0.7 + 0.25 * k), color, { role: "liquid", ink: 0.3 })] : []);
const kolshiMat = ["clay", "brass", "alu", "plastic"] as const;
const matCol = (v: Vary, key: string, m: string) => v.main(key, m === "clay" ? PAL.clay : m === "brass" ? PAL.brass : m === "alu" ? PAL.alu : m === "steel" ? PAL.steel : m === "copper" ? PAL.copper : PAL.plastic);

/** a plate seen a little from above: rim, well and a soft shadow line */
function plate(cx: number, y: number, w: number, col: string): Prim[] {
  return [ellipse(cx, y - w * 0.09, w / 2, w * 0.12, dark(col, 0.1), { role: "body" }), ellipse(cx, y - w * 0.11, w * 0.38, w * 0.085, col, { role: "body", ink: 0.5 })];
}

export const VESSELS: Record<string, Builder> = {
  cha_cup: (v, c) => {
    const w = v.n("w", 34, 42), h = v.n("h", 28, 36), col = v.main("c", ["#fbf8f0", "#f4efe2", "#e8f0f8", "#f8e8e0", "#3a6ab0", "#c8323a"]);
    const sauc = v.yes("saucer", 0.75), k = fillOf(c, 0.85), milk = v.yes("milk", 0.7);
    const y0 = sauc ? -6 : 0, out: Prim[] = [];
    out.push(handleLoop(w * 0.42, y0 - h * 0.8, y0 - h * 0.3, w * 0.36, 1, col, 5));
    out.push(...cyl(0, y0, w * 0.72, w, h, col, dark(col, 0.25)));
    const band = v.pick("band", ["none", "band", "dots", "floral"]);
    if (band !== "none") out.push(...pattern(out[out.length - 2].d, band, v.col("b2", ["#c8323a", "#2f6fb8", "#e8b040", "#3aa060"]), { x: -w / 2, y: y0 - h, w, h }, 3));
    out.push(...surface(0, y0 - h, w / 2, milk ? MILKTEA : TEA, k));
    // (the saucer is under it: it stays on the table when the cup is in a hand, or falls)
    return { prims: out, ...(sauc ? { under: [ellipse(0, -3, w * 0.85, 7, col, { role: "body" })] } : {}), w: sauc ? w * 1.7 : w * 1.5, h: h + 10, sockets: { grip: { x: w * 0.6, y: y0 - h * 0.55 }, inside: { x: 0, y: y0 - h, w }, mouth: { x: -w * 0.3, y: y0 - h } } };
  },
  tea_glass: (v, c) => {
    const w = v.n("w", 26, 32), h = v.n("h", 34, 42), k = fillOf(c, 0.85), milk = v.yes("milk", 0.6);
    const out: Prim[] = [trap(0, 0, w * 0.78, w, h, GLASS, { role: "glass" })];
    out.push(...liquidIn(0, 0, w * 0.78, w, h, k, milk ? MILKTEA : TEA));
    out.push(line([[-w * 0.3, -h * 0.85], [-w * 0.24, -h * 0.2]], "#ffffff", 2.5, { role: "glass" }));
    if (v.yes("spoon", 0.4)) out.push(line([[w * 0.1, -h * 0.4], [w * 0.35, -h - 10]], "#c9ccd4", 3, { role: "metal" }));
    return { prims: out, w: w + 10, h: h + 10, sockets: { grip: { x: 0, y: -h * 0.45 }, inside: { x: 0, y: -h, w }, mouth: { x: -w * 0.3, y: -h } } };
  },
  glass: (v, c) => {
    const w = v.n("w", 30, 38), h = v.n("h", 46, 58), k = fillOf(c, 0.75), what = v.pick("drink", ["water", "water", "juice", "milk", "lassi"]);
    const col = what === "water" ? WATER : what === "juice" ? "#f0a030" : what === "milk" ? MILK : "#f4ecd0";
    const out: Prim[] = [trap(0, 0, w * 0.82, w, h, GLASS, { role: "glass" }), ...liquidIn(0, 0, w * 0.82, w, h, k, col)];
    out.push(line([[-w * 0.3, -h * 0.85], [-w * 0.26, -h * 0.2]], "#ffffff", 2.5, { role: "glass" }));
    return { prims: out, w: w + 6, h, sockets: { grip: { x: 0, y: -h * 0.45 }, inside: { x: 0, y: -h, w }, mouth: { x: -w * 0.3, y: -h } } };
  },
  mug: (v, c) => {
    const mat = v.pick("mat", ["plastic", "plastic", "steel", "ceramic"]);
    const w = v.n("w", 38, 50), h = v.n("h", 40, 54), col = mat === "steel" ? v.main("c", PAL.steel) : mat === "ceramic" ? v.main("c", ["#fbf8f0", "#f2c230", "#3a6ab0"]) : v.main("c", PAL.plastic);
    const out: Prim[] = [handleLoop(w * 0.45, -h * 0.85, -h * 0.2, w * 0.45, 1, col, 7), ...cyl(0, 0, w * 0.95, w, h, col, dark(col, 0.25))];
    out.push(...surface(0, -h, w / 2, mat === "ceramic" ? TEA : WATER, fillOf(c, 0.5)));
    return { prims: out, w: w * 1.6, h, sockets: { grip: { x: w * 0.68, y: -h * 0.5 }, inside: { x: 0, y: -h, w }, spout: { x: -w / 2, y: -h } } };
  },
  kettle: (v) => {
    const mat = v.pick("mat", ["alu", "alu", "steel", "enamel"]);
    const col = mat === "enamel" ? v.main("c", ["#3a7a5a", "#c83a3a", "#3a6ab0", "#e8e4dc"]) : matCol(v, "c", mat);
    const w = v.n("w", 64, 80), h = v.n("h", 48, 60), sx = v.n("spout", 0.8, 1.1);
    const prof: Pt[] = [[w * 0.22, -h], [w * 0.34, -h * 0.9], [w * 0.5, -h * 0.45], [w * 0.47, -h * 0.08], [w * 0.4, 0]];
    const out: Prim[] = [spout(w * 0.3, -h * 0.3, w * 0.5 + 22 * sx, -h * 0.9, 13, 7, col), lathe(0, prof, col), ...lid(0, -h, w * 0.44, "dome", light(col, 0.08))];
    const hk = v.pick("handle", ["bail", "bail", "loop"]);
    if (hk === "bail") out.push(bail(-w * 0.3, w * 0.3, -h * 0.92, h * 0.5, "#2b2d3a", 6));
    else out.push(handleLoop(-w * 0.45, -h * 0.85, -h * 0.25, w * 0.32, -1, "#2b2d3a", 7));
    const grip = hk === "bail" ? { x: 0, y: -h * 1.38 } : { x: -w * 0.66, y: -h * 0.55 };
    return { prims: out, w: w + 50, h: h * 1.45, sockets: { grip, spout: { x: w * 0.5 + 22 * sx, y: -h * 0.92, axis: 60 }, lid: { x: 0, y: -h } } };
  },
  teapot: (v) => {
    const col = v.main("c", ["#fbf8f0", "#e8e0cc", "#3a6ab0", "#c8962a", "#2f8a5a"]);
    const w = v.n("w", 60, 74), h = v.n("h", 42, 52);
    const prof: Pt[] = [[w * 0.2, -h], [w * 0.4, -h * 0.82], [w * 0.5, -h * 0.4], [w * 0.38, 0]];
    const out: Prim[] = [spout(w * 0.36, -h * 0.35, w * 0.72, -h * 0.95, 12, 7, col), handleLoop(-w * 0.45, -h * 0.82, -h * 0.25, w * 0.3, -1, col, 7), lathe(0, prof, col), ...lid(0, -h, w * 0.4, "dome", col)];
    if (v.yes("pat", 0.6)) out.push(...pattern(out[2].d, v.pick("pk", ["floral", "band", "dots"]), v.col("p2", ["#3a6ab0", "#c8323a", "#e8b040"]), { x: -w / 2, y: -h, w, h }, 3));
    return { prims: out, w: w * 1.5, h: h * 1.3, sockets: { grip: { x: -w * 0.62, y: -h * 0.55 }, spout: { x: w * 0.72, y: -h * 0.95, axis: 60 }, lid: { x: 0, y: -h } } };
  },
  hari: (v, c) => {
    const col = v.main("c", PAL.clay), w = v.n("w", 70, 96), h = v.n("h", 56, 74), mouth = v.n("mouth", 0.55, 0.7);
    const prof: Pt[] = [[w * mouth * 0.55, -h], [w * mouth * 0.5, -h * 0.9], [w * 0.5, -h * 0.5], [w * 0.4, -h * 0.12], [w * 0.22, 0]];
    const out: Prim[] = [lathe(0, prof, col)];
    out.push({ d: `M${f(-w * 0.46)} ${f(-h * 0.62)}Q0 ${f(-h * 0.56)} ${f(w * 0.46)} ${f(-h * 0.62)}`, stroke: dark(col, 0.25), sw: 2.5, role: "detail" });
    const covered = (c.s.open ?? 1) < 0.5 || v.yes("lid", 0.3);
    if (covered) out.push(...bowl(0, -h - 4, w * mouth * 1.1, 10, col, null, { role: "lid" }));
    else out.push(ellipse(0, -h, w * mouth * 0.55, w * mouth * 0.09, dark(col, 0.35), { role: "detail" }), ...surface(0, -h, w * mouth * 0.5, v.pick("in", [CURRY, "#fbf8ee", DAL]), fillOf(c, 0.7)));
    return { prims: out, w, h: h + 6, sockets: { grip2: { x: 0, y: -h * 0.55, w: w }, grip: { x: 0, y: -h * 0.55 }, inside: { x: 0, y: -h, w: w * mouth }, head: { x: 0, y: 0 } } };
  },
  patil: (v, c) => {
    const col = v.main("c", PAL.alu), w = v.n("w", 80, 104), h = v.n("h", 50, 66);
    const out: Prim[] = [...cyl(0, 0, w * 0.9, w, h, col, null), rrect(-w * 0.56, -h - 6, w * 1.12, 8, 4, light(col, 0.1), { role: "detail" })];
    out.push(handleLoop(-w * 0.55, -h * 0.85, -h * 0.55, 10, -1, dark(col, 0.3), 4), handleLoop(w * 0.55, -h * 0.85, -h * 0.55, 10, 1, dark(col, 0.3), 4));
    if ((c.s.open ?? 0.4) < 0.5) out.push(...lid(0, -h - 6, w * 1.02, "dome", light(col, 0.05)));
    else out.push(...surface(0, -h - 4, w / 2, v.pick("in", [CURRY, "#fbf8ee", DAL, "#f4ecd0"]), fillOf(c, 0.7)));
    return { prims: out, w: w + 24, h: h + 30, sockets: { grip2: { x: 0, y: -h * 0.7, w: w * 1.1 }, grip: { x: 0, y: -h * 0.7 }, inside: { x: 0, y: -h, w }, lid: { x: 0, y: -h - 6 } } };
  },
  korai: (v, c) => {
    const col = v.main("c", ["#3a3d48", "#4a4e5a", "#5a4a3a"]), w = v.n("w", 100, 130), d = v.n("d", 26, 34);
    const out: Prim[] = [handleLoop(-w * 0.5, -d * 0.1, -d * 0.6 + 4, 14, -1, col, 5), handleLoop(w * 0.5, -d * 0.1, -d * 0.6 + 4, 14, 1, col, 5), ...bowl(0, -d, w, d, col, dark(col, 0.2))];
    const food = v.pick("food", ["curry", "fry", "egg", "fish"]);
    if (fillOf(c, 0.6) > 0.2) {
      if (food === "curry") out.push(ellipse(0, -d + 3, w * 0.38, 6, CURRY, { role: "content", ink: 0.4 }));
      else if (food === "egg") out.push(ellipse(0, -d + 1, 22, 9, "#fbfbf4", { role: "content", ink: 0.4 }), ellipse(2, -d - 1, 8, 5, "#f2b820", { role: "content", ink: 0.4 }));
      else if (food === "fish") out.push(poly([[-30, -d], [-6, -d - 8], [24, -d - 2], [34, -d - 9], [34, -d + 4], [24, -d + 1], [-6, -d + 6]], "#d8a860", { role: "content" }));
      else for (let i = 0; i < 6; i++) out.push(ellipse(-30 + i * 12, -d + 1 - (i % 2) * 3, 7, 4, "#d8a040", { role: "content", ink: 0.4 }));
    }
    return { prims: out, w: w + 30, h: d + 8, sockets: { grip2: { x: 0, y: -d * 0.4, w: w + 20 }, grip: { x: w * 0.58, y: -d * 0.4 }, inside: { x: 0, y: -d, w } } };
  },
  kolshi: (v, c) => {
    const mat = v.pick("mat", kolshiMat), col = matCol(v, "c", mat), w = v.n("w", 76, 96), h = v.n("h", 86, 106);
    const neck = v.n("neck", 0.26, 0.34);
    const prof: Pt[] = [[w * neck * 0.62, -h], [w * neck * 0.5, -h * 0.92], [w * neck * 0.5, -h * 0.84], [w * 0.42, -h * 0.66], [w * 0.5, -h * 0.4], [w * 0.38, -h * 0.08], [w * 0.2, 0]];
    const out: Prim[] = [lathe(0, prof, col)];
    out.push({ d: `M${f(-w * 0.47)} ${f(-h * 0.46)}Q0 ${f(-h * 0.38)} ${f(w * 0.47)} ${f(-h * 0.46)}`, stroke: mat === "clay" ? "#f2c94c" : dark(col, 0.25), sw: 3, role: "detail" });
    if (mat === "clay" && v.yes("paint", 0.5)) out.push({ d: `M${f(-w * 0.42)} ${f(-h * 0.56)}Q0 ${f(-h * 0.48)} ${f(w * 0.42)} ${f(-h * 0.56)}`, stroke: "#fbf3e2", sw: 2.5, role: "detail" });
    out.push(ellipse(0, -h, w * neck * 0.6, w * neck * 0.12, dark(col, 0.4), { role: "detail" }), ...surface(0, -h, w * neck * 0.55, WATER, fillOf(c, 0.8) > 0.9 ? 1 : 0));
    return { prims: out, w, h, sockets: { grip: { x: -w * 0.3, y: -h * 0.55 }, inside: { x: 0, y: -h, w: w * neck }, spout: { x: w * neck * 0.6, y: -h, axis: 80 }, head: { x: 0, y: 0 } } };
  },
  bucket: (v, c) => {
    const mat = v.pick("mat", ["plastic", "plastic", "tin"]), col = mat === "tin" ? v.main("c", PAL.alu) : v.main("c", PAL.plastic);
    const w = v.n("w", 64, 80), h = v.n("h", 64, 80);
    const out: Prim[] = [...cyl(0, 0, w * 0.78, w, h, col, dark(col, 0.3))];
    out.push(...surface(0, -h, w / 2, WATER, fillOf(c, 0.6)));
    out.push(rrect(-w * 0.52, -h - 2, w * 1.04, 7, 3, light(col, 0.1), { role: "detail" }), bail(-w * 0.5, w * 0.5, -h * 0.9, h * 0.55, mat === "tin" ? "#6a6e76" : dark(col, 0.2), 4));
    if (v.yes("mug", 0.4)) out.push(...cyl(w * 0.62, 0, 22, 24, 22, v.col("mc", PAL.plastic), "#3a3d48"), handleLoop(w * 0.62 + 12, -18, -6, 8, 1, "#3a3d48", 3));
    return { prims: out, w: w * 1.5, h: h * 1.5, sockets: { grip: { x: 0, y: -h * 1.62 }, inside: { x: 0, y: -h, w }, spout: { x: -w / 2, y: -h, axis: -80 } } };
  },
  bodna: (v) => {
    const col = v.main("c", [...PAL.plastic.slice(0, 4), "#3a9a8a"]), w = v.n("w", 44, 54), h = v.n("h", 50, 62);
    const prof: Pt[] = [[w * 0.26, -h], [w * 0.22, -h * 0.85], [w * 0.5, -h * 0.5], [w * 0.4, -h * 0.1], [w * 0.3, 0]];
    return { prims: [spout(w * 0.3, -h * 0.35, w * 0.72, -h * 0.85, 9, 6, col), lathe(0, prof, col), handleLoop(-w * 0.4, -h * 0.85, -h * 0.3, w * 0.3, -1, col, 5)], w: w * 1.5, h, sockets: { grip: { x: -w * 0.6, y: -h * 0.55 }, spout: { x: w * 0.72, y: -h * 0.85, axis: 60 } } };
  },
  jug: (v, c) => {
    const mat = v.pick("mat", ["glass", "plastic", "steel"]), col = mat === "glass" ? GLASS : mat === "steel" ? v.main("c", PAL.steel) : v.main("c", PAL.plastic);
    const w = v.n("w", 50, 62), h = v.n("h", 70, 86);
    const prof: Pt[] = [[w * 0.42, -h], [w * 0.38, -h * 0.8], [w * 0.5, -h * 0.35], [w * 0.42, 0]];
    const out: Prim[] = [handleLoop(-w * 0.42, -h * 0.85, -h * 0.25, w * 0.32, -1, mat === "glass" ? "#cfe0e8" : col, 7), lathe(0, prof, col), poly([[w * 0.3, -h], [w * 0.56, -h * 1.06], [w * 0.4, -h * 0.88]], col)];
    if (mat === "glass") out.push(...liquidIn(0, 0, w * 0.82, w * 0.82, h * 0.95, fillOf(c, 0.7), WATER));
    return { prims: out, w: w * 1.4, h: h * 1.06, sockets: { grip: { x: -w * 0.6, y: -h * 0.55 }, spout: { x: w * 0.56, y: -h * 1.04, axis: 70 }, inside: { x: 0, y: -h, w } } };
  },
  plate: (v) => {
    const mat = v.pick("mat", ["steel", "steel", "china", "melamine"]), col = mat === "steel" ? v.main("c", PAL.steel) : mat === "china" ? v.main("c", ["#fbf8f0", "#f4efe2"]) : v.main("c", ["#f2e0a0", "#c8e0f0", "#f0c8c8"]);
    const w = v.n("w", 90, 110);
    return { prims: plate(0, 0, w, col), w, h: w * 0.24, sockets: { grip2: { x: 0, y: -w * 0.1, w }, grip: { x: w * 0.4, y: -w * 0.1 }, top: { x: 0, y: -w * 0.11, w: w * 0.76 } } };
  },
  bati: (v, c) => {
    const col = v.main("c", [...PAL.steel, "#fbf8f0", "#c8962a"]), w = v.n("w", 46, 60), d = v.n("d", 18, 24);
    return { prims: [...bowl(0, -d, w, d, col, dark(col, 0.2), { foot: 4 }), ...surface(0, -d, w / 2, v.pick("in", [DAL, CURRY, WATER, "#fbf8ee"]), fillOf(c, 0.7))], w, h: d + 8, sockets: { grip: { x: 0, y: -d * 0.4 }, inside: { x: 0, y: -d, w } } };
  },
  tiffin: (v) => {
    const col = v.main("c", [...PAL.steel, "#3a6ab0", "#c83a3a"]), n = v.i("tiers", 3, 4), w = v.n("w", 46, 56), t = v.n("t", 20, 26);
    const out: Prim[] = [];
    for (let i = 0; i < n; i++) out.push(...cyl(0, -i * t, w, w, t - 2, i % 2 ? light(col, 0.06) : col, null), rrect(-w * 0.52, -i * t - t + 1, w * 1.04, 4, 2, dark(col, 0.15), { role: "detail" }));
    out.push(...lid(0, -n * t + 1, w, "dome", col));
    out.push(stick([-w * 0.56, -6], [-w * 0.56, -n * t - 22], 4, dark(col, 0.3), { role: "metal" }), stick([w * 0.56, -6], [w * 0.56, -n * t - 22], 4, dark(col, 0.3), { role: "metal" }), bail(-w * 0.56, w * 0.56, -n * t - 20, 16, dark(col, 0.3), 5));
    return { prims: out, w: w * 1.2, h: n * t + 46, sockets: { grip: { x: 0, y: -n * t - 38 }, top: { x: 0, y: -n * t } } };
  },
  pressure_cooker: (v) => {
    const col = v.main("c", PAL.alu), w = v.n("w", 70, 86), h = v.n("h", 52, 64);
    const out: Prim[] = [...cyl(0, 0, w, w, h, col, null), rrect(-w * 0.52, -h - 6, w * 1.04, 10, 4, light(col, 0.08), { role: "lid" })];
    out.push(rrect(w * 0.45, -h - 6, w * 0.75, 12, 6, "#2b2d3a", { role: "handle" }), trap(0, -h - 6, 12, 8, 12, "#2b2d3a", { role: "detail" }), ellipse(0, -h - 20, 6, 5, "#2b2d3a", { role: "detail" }));
    return { prims: out, w: w * 2, h: h + 26, sockets: { grip: { x: w * 0.95, y: -h }, lid: { x: 0, y: -h - 6 }, spout: { x: 0, y: -h - 24, axis: 0 } } };
  },
  bottle: (v, c) => {
    const col = v.main("c", ["#bfe2f2", "#d8f0e0", "#e8e8f4"]), w = v.n("w", 26, 34), h = v.n("h", 78, 100), cap = v.col("cap", ["#2f6fb8", "#3aa060", "#d8383a", "#f2c230"]);
    const prof: Pt[] = [[w * 0.2, -h], [w * 0.2, -h * 0.88], [w * 0.5, -h * 0.66], [w * 0.5, -h * 0.05], [w * 0.46, 0]];
    const out: Prim[] = [lathe(0, prof, col, { role: "glass" }), ...liquidIn(0, 0, w * 0.9, w * 0.9, h * 0.66, fillOf(c, 0.8), WATER), rrect(-w * 0.24, -h - 9, w * 0.48, 11, 3, cap, { role: "lid" })];
    out.push(rrect(-w / 2, -h * 0.5, w, h * 0.2, 0, v.col("lab", ["#2f6fb8", "#3aa060", "#f4efe2"]), { role: "detail", ink: 0.5 }));
    return { prims: out, w: w + 4, h: h + 9, sockets: { grip: { x: 0, y: -h * 0.35 }, mouth: { x: 0, y: -h - 9 }, spout: { x: 0, y: -h - 9, axis: 0 } } };
  },
  soft_drink: (v, c) => {
    const drink = v.pick("drink", ["#3a1a10", "#f08a2a", "#a8e060", "#d8383a"]), w = v.n("w", 26, 30), h = v.n("h", 80, 92);
    const prof: Pt[] = [[w * 0.18, -h], [w * 0.2, -h * 0.82], [w * 0.48, -h * 0.6], [w * 0.4, -h * 0.4], [w * 0.5, -h * 0.2], [w * 0.46, 0]];
    const out: Prim[] = [lathe(0, prof, GLASS, { role: "glass" }), ...liquidIn(0, 0, w * 0.88, w * 0.8, h * 0.7, fillOf(c, 0.85), drink), rrect(-w * 0.2, -h - 7, w * 0.4, 9, 2, "#c83a3a", { role: "lid" })];
    out.push(rrect(-w * 0.5, -h * 0.48, w, h * 0.14, 2, v.col("lab", ["#c83a3a", "#2f6fb8", "#f2c230", "#3aa060"]), { role: "detail", ink: 0.4 }));
    return { prims: out, w: w + 4, h: h + 7, sockets: { grip: { x: 0, y: -h * 0.35 }, mouth: { x: 0, y: -h - 7 } } };
  },
  jar: (v, c) => {
    const w = v.n("w", 44, 58), h = v.n("h", 52, 70), what = v.pick("in", ["#d8701a", "#c83a2a", "#e8b040", "#7a3a1a"]);
    const out: Prim[] = [...cyl(0, 0, w, w * 0.9, h, GLASS, null, { role: "glass" })];
    const k = fillOf(c, 0.75);
    if (k > 0.05) for (let i = 0; i < 7; i++) out.push(ellipse(-w * 0.3 + (i % 4) * w * 0.2, -6 - Math.floor(i / 4) * 12 - (i % 2) * 4, 8, 6, i % 3 ? what : light(what, 0.2), { role: "content", ink: 0.4 }));
    if (k > 0.05) out.push(trap(0, -2, w * 0.86, w * 0.82, h * k * 0.8, what, { role: "content", op: 0.55, ink: 0 }));
    out.push(...lid(0, -h, w * 0.92, "flat", v.col("lid", ["#d8383a", "#c9ccd4", "#2f6fb8", "#e8b040"])));
    return { prims: out, w, h: h + 12, sockets: { grip: { x: 0, y: -h * 0.5 }, lid: { x: 0, y: -h }, inside: { x: 0, y: -h, w } } };
  },
  flask: (v) => {
    const col = v.main("c", ["#c83a3a", "#3a6ab0", "#c9ccd4", "#3a7a5a", "#2b2d3a"]), w = v.n("w", 32, 40), h = v.n("h", 90, 110);
    const out: Prim[] = [...cyl(0, 0, w, w, h, col, null), ...cyl(0, -h, w * 0.86, w * 0.92, 20, light(col, 0.1), dark(col, 0.2)), rrect(-w / 2, -h * 0.55, w, 8, 2, "#c9ccd4", { role: "detail", ink: 0.5 })];
    return { prims: out, w: w + 4, h: h + 22, sockets: { grip: { x: 0, y: -h * 0.45 }, lid: { x: 0, y: -h - 20 } } };
  },
  degh: (v, c) => {
    const col = v.main("c", [...PAL.copper, ...PAL.alu]), w = v.n("w", 180, 230), h = v.n("h", 130, 160);
    const prof: Pt[] = [[w * 0.36, -h], [w * 0.34, -h * 0.92], [w * 0.5, -h * 0.5], [w * 0.42, -h * 0.1], [w * 0.3, 0]];
    const out: Prim[] = [lathe(0, prof, col), handleLoop(-w * 0.48, -h * 0.72, -h * 0.5, 14, -1, dark(col, 0.3), 6), handleLoop(w * 0.48, -h * 0.72, -h * 0.5, 14, 1, dark(col, 0.3), 6)];
    if ((c.s.open ?? 0) < 0.5) out.push(dome(0, -h, w * 0.76, 18, light(col, 0.1), false, { role: "lid" }), { d: `M${f(-w * 0.38)} ${f(-h + 2)}H${f(w * 0.38)}`, stroke: "#e8d8b0", sw: 7, role: "detail" });
    else out.push(...surface(0, -h, w * 0.36, "#e8a030", fillOf(c, 0.8)));
    return { prims: out, w: w + 30, h: h + 20, sockets: { inside: { x: 0, y: -h, w: w * 0.7 }, lid: { x: 0, y: -h }, grip2: { x: 0, y: -h * 0.6, w } } };
  },
  frying_pan: (v, c) => {
    const col = v.main("c", ["#2b2d3a", "#3a3d48", "#5a4a3a"]), w = v.n("w", 90, 110), d = 14;
    const out: Prim[] = [stick([w * 0.45, -d * 0.6], [w * 1.15, -d * 1.4], 10, "#2b2d3a"), ...bowl(0, -d, w, d, col, dark(col, 0.25))];
    if (fillOf(c, 0.5) > 0.2) out.push(ellipse(-4, -d + 1, 22, 8, "#fbfbf4", { role: "content", ink: 0.4 }), ellipse(-2, -d - 1, 8, 5, "#f2b820", { role: "content", ink: 0.4 }));
    return { prims: out, w: w * 2.3, h: d * 2.4, sockets: { grip: { x: w * 1.05, y: -d * 1.3 }, inside: { x: 0, y: -d, w } } };
  },
  milk_can: (v) => {
    const col = v.main("c", PAL.alu), w = v.n("w", 60, 74), h = v.n("h", 100, 124);
    const prof: Pt[] = [[w * 0.26, -h], [w * 0.26, -h * 0.84], [w * 0.5, -h * 0.66], [w * 0.5, 0]];
    return { prims: [lathe(0, prof, col), ...lid(0, -h, w * 0.6, "flat", light(col, 0.1)), bail(-w * 0.28, w * 0.28, -h * 0.82, 22, "#6a6e76", 5), rrect(-w / 2, -h * 0.3, w, 6, 2, dark(col, 0.15), { role: "detail" })], w, h: h + 10, sockets: { grip: { x: 0, y: -h * 0.82 - 28 }, lid: { x: 0, y: -h } } };
  },
  ladle: (v) => {
    const col = v.main("c", [...PAL.steel, "#9a6a35"]), L = v.n("len", 120, 150);
    return { prims: [stick([0, 0], [0, -L], 7, col, { role: "metal" }), ...bowl(0, -L, 34, 16, col, dark(col, 0.25))], w: 40, h: L + 4, sockets: { grip: { x: 0, y: -10 }, tip: { x: 0, y: -L }, inside: { x: 0, y: -L, w: 30 } } };
  },
  spoon: (v) => {
    const col = v.main("c", PAL.steel), L = v.n("len", 54, 66);
    return { prims: [stick([0, 0], [0, -L * 0.7], 4, col, { role: "metal" }), ellipse(0, -L * 0.82, 8, 12, col, { role: "metal" })], w: 18, h: L, sockets: { grip: { x: 0, y: -8 }, tip: { x: 0, y: -L } } };
  },
  rolling_pin: (v) => {
    const col = v.main("c", PAL.wood), L = v.n("len", 130, 160);
    return { prims: [stick([-L / 2, -12], [L / 2, -12], 8, dark(col, 0.1)), rrect(-L * 0.35, -24, L * 0.7, 24, 12, col, { role: "wood" })], w: L + 8, h: 24, sockets: { grip: { x: L * 0.42, y: -12 }, grip2: { x: -L * 0.42, y: -12 } } };
  },
};

/** FOOD: what is served, on the containers above (21 recipes on ~8 containers, 05 §10d) */
export const FOOD: Record<string, Builder> = {
  rice_plate: (v, c) => {
    const w = v.n("w", 100, 120), col = v.main("c", PAL.steel), k = fillOf(c, 1) * (c.s.eaten ? 0.3 : 1);
    const out: Prim[] = [...plate(0, 0, w, col)];
    if (k > 0.05) out.push(heap(-w * 0.08, -w * 0.1, w * 0.5 * (0.5 + k * 0.5), w * 0.2 * k, "#fbf8ee", 6));
    const side = v.pick("side", ["dal", "fish", "egg", "veg", "none"]);
    if (k > 0.05 && side === "fish") out.push(poly([[w * 0.1, -w * 0.12], [w * 0.22, -w * 0.18], [w * 0.36, -w * 0.13], [w * 0.3, -w * 0.08], [w * 0.14, -w * 0.08]], CURRY, { role: "content" }));
    if (k > 0.05 && side === "egg") out.push(ellipse(w * 0.24, -w * 0.12, 12, 9, "#fbfbf4", { role: "content", ink: 0.4 }), ellipse(w * 0.24, -w * 0.12, 6, 5, "#f2b820", { role: "content", ink: 0.3 }));
    if (k > 0.05 && side === "veg") out.push(heap(w * 0.24, -w * 0.08, w * 0.24, w * 0.08, "#5aa040", 4));
    if (side === "dal") out.push(...bowl(w * 0.46, -18, 34, 14, col, dark(col, 0.2)), ellipse(w * 0.46, -18, 14, 3, DAL, { role: "liquid", ink: 0.3 }));
    return { prims: out, w: w + (side === "dal" ? 40 : 0), h: w * 0.34, sockets: { top: { x: 0, y: -w * 0.11, w: w * 0.7 }, grip2: { x: 0, y: -w * 0.1, w } } };
  },
  dal_bowl: (v, c) => VESSELS.bati(new Vary(v.seed, v.salt + "d", v.tint, { in: DAL }), c),
  fish_curry: (v, c) => {
    const col = v.main("c", PAL.steel), w = v.n("w", 62, 76), d = v.n("d", 22, 28);
    const out: Prim[] = [...bowl(0, -d, w, d, col, dark(col, 0.2), { foot: 4 })];
    if (fillOf(c, 1) > 0.1) { out.push(ellipse(0, -d, w * 0.42, w * 0.07, CURRY, { role: "liquid", ink: 0.3 })); for (let i = 0; i < 2; i++) out.push(rrect(-w * 0.26 + i * w * 0.24, -d - 8, w * 0.22, 12, 5, "#e8c080", { role: "content" })); }
    return { prims: out, w, h: d + 14, sockets: { grip: { x: 0, y: -d * 0.4 }, inside: { x: 0, y: -d, w } } };
  },
  hilsa: (v) => {
    const L = v.n("len", 120, 150), body = v.main("c", ["#d8dce4", "#c8ccd8", "#e0e4ea"]);
    const out: Prim[] = [poly([[L * 0.36, -L * 0.1], [L * 0.52, -L * 0.24], [L * 0.52, L * 0.02]], dark(body, 0.15), { role: "body" })];
    out.push({ d: `M${f(-L / 2)} ${f(-L * 0.1)}Q${f(-L * 0.2)} ${f(-L * 0.34)} ${f(L * 0.38)} ${f(-L * 0.1)}Q${f(-L * 0.2)} ${f(L * 0.08)} ${f(-L / 2)} ${f(-L * 0.1)}Z`, fill: body, role: "body", hint: { shape: "lens", cx: 0, cy: -L * 0.1, w: L * 0.88, h: L * 0.26 } });
    out.push({ d: `M${f(-L * 0.3)} ${f(-L * 0.16)}Q${f(0)} ${f(-L * 0.24)} ${f(L * 0.3)} ${f(-L * 0.12)}`, stroke: "#8a90a0", sw: 2, role: "detail" }, ellipse(-L * 0.38, -L * 0.12, 4, 4, "#1d1b2e", { role: "detail" }), { d: `M${f(-L * 0.3)} ${f(-L * 0.2)}Q${f(-L * 0.26)} ${f(-L * 0.12)} ${f(-L * 0.3)} ${f(-L * 0.04)}`, stroke: "#c86a5a", sw: 2.5, role: "detail" });
    return { prims: out, w: L * 1.05, h: L * 0.3, sockets: { grip: { x: L * 0.3, y: -L * 0.1 }, grip2: { x: 0, y: -L * 0.1, w: L * 0.6 } } };
  },
  biryani: (v, c) => {
    const w = v.n("w", 100, 120), col = v.main("c", [...PAL.steel, "#fbf8f0"]), k = fillOf(c, 1);
    const out: Prim[] = [...plate(0, 0, w, col)];
    if (k > 0.05) {
      out.push(heap(0, -w * 0.1, w * 0.62, w * 0.24 * k, "#f0c050", 7));
      for (let i = 0; i < 6; i++) out.push(ellipse(-w * 0.2 + i * w * 0.08, -w * 0.18 - (i % 2) * 6, 3, 2, i % 2 ? "#fbf8ee" : "#e0901a", { role: "content", ink: 0 }));
      out.push(ellipse(w * 0.12, -w * 0.2, 14, 10, "#8a4a2a", { role: "content", ink: 0.5 }));
      if (v.yes("egg", 0.6)) out.push(ellipse(-w * 0.16, -w * 0.17, 11, 8, "#fbfbf4", { role: "content", ink: 0.4 }));
      if (v.yes("potato", 0.8)) out.push(ellipse(w * 0.02, -w * 0.25, 10, 9, "#f2d070", { role: "content", ink: 0.4 }));
    }
    return { prims: out, w, h: w * 0.38, sockets: { top: { x: 0, y: -w * 0.11, w: w * 0.7 } } };
  },
  egg: (v) => {
    const n = v.i("n", 1, 3), boiled = v.yes("half", 0.5), out: Prim[] = [];
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 30;
      if (boiled) out.push(ellipse(x, -10, 14, 10, "#fbfbf4", { role: "content" }), ellipse(x, -11, 7, 6, "#f2b820", { role: "content", ink: 0.4 }));
      else out.push(ellipse(x, -16, 12, 16, v.col("shell", ["#fbf3e2", "#e8c8a0", "#f4e8d8"]), { role: "content" }));
    }
    return { prims: out, w: n * 30 + 10, h: 34, sockets: { grip: { x: 0, y: -14 } } };
  },
  ruti_stack: (v, c) => {
    const w = v.n("w", 90, 110), n = Math.max(1, Math.round(v.i("n", 3, 6) * fillOf(c, 1))), col = v.main("c", PAL.steel), por = v.yes("porota", 0.4);
    const out: Prim[] = [...plate(0, 0, w + 20, col)];
    for (let i = 0; i < n; i++) out.push(ellipse(i % 2 ? 2 : -2, -w * 0.13 - i * 4, w * 0.38, w * 0.08, por ? "#e8b860" : "#f0d8a0", { role: "content", ink: 0.5 }));
    out.push(ellipse(-w * 0.1, -w * 0.13 - n * 4, 6, 3, "#a8703a", { role: "detail", ink: 0 }), ellipse(w * 0.12, -w * 0.12 - n * 4, 5, 2.5, "#a8703a", { role: "detail", ink: 0 }));
    return { prims: out, w: w + 20, h: w * 0.24 + n * 4, sockets: { top: { x: 0, y: -w * 0.13 - n * 4, w } } };
  },
  fuchka: (v, c) => {
    const w = v.n("w", 100, 120), col = v.main("c", ["#e8e0cc", PAL.steel[0], "#c8a060"]), n = Math.max(0, Math.round(6 * fillOf(c, 1)));
    const out: Prim[] = [...plate(0, 0, w, col)];
    for (let i = 0; i < n; i++) { const x = -w * 0.27 + (i % 3) * w * 0.27, y = -w * 0.14 - Math.floor(i / 3) * 12; out.push(ellipse(x, y, 13, 11, "#e8b860", { role: "content" }), ellipse(x, y - 4, 5, 3, "#8a5a2a", { role: "detail", ink: 0 })); }
    out.push(...bowl(w * 0.55, -12, 30, 12, "#c9ccd4", "#8ac060"));
    return { prims: out, w: w + 40, h: w * 0.32, sockets: { top: { x: 0, y: -w * 0.11, w: w * 0.7 } } };
  },
  jhalmuri: (v, c) => {
    const paper = v.main("c", ["#f4ecd8", "#e8e0c8", "#f0e4c0"]), h = v.n("h", 70, 84), w = v.n("w", 50, 60);
    const out: Prim[] = [poly([[0, 0], [w / 2, -h], [-w / 2, -h]], paper, { role: "paper" }), line([[-w * 0.2, -h * 0.5], [w * 0.15, -h * 0.75]], "#5a5e6e", 1.5, { role: "text" })];
    if (fillOf(c, 1) > 0.1) out.push(heap(0, -h, w * 0.95, 18, "#f2d890", 6), ellipse(-8, -h - 8, 3, 2, "#3a9a4a", { ink: 0, role: "content" }), ellipse(8, -h - 10, 3, 2, "#d83a2a", { ink: 0, role: "content" }), ellipse(2, -h - 14, 2, 2, "#d83a2a", { ink: 0, role: "content" }));
    return { prims: out, w, h: h + 18, sockets: { grip: { x: 0, y: -h * 0.35 }, inside: { x: 0, y: -h, w } } };
  },
  singara: (v, c) => {
    const w = v.n("w", 100, 120), col = v.main("c", ["#f4efe2", ...PAL.steel]), n = Math.max(0, Math.round(v.i("n", 3, 5) * fillOf(c, 1)));
    const out: Prim[] = [...plate(0, 0, w, col)];
    for (let i = 0; i < n; i++) { const x = -w * 0.25 + (i % 3) * w * 0.25, y = -w * 0.12 - Math.floor(i / 3) * 14; out.push(poly([[x - 16, y], [x + 16, y], [x, y - 26]], "#d8a040", { role: "content" })); }
    return { prims: out, w, h: w * 0.4, sockets: { top: { x: 0, y: -w * 0.11, w: w * 0.7 } } };
  },
  jilapi: (v, c) => {
    const w = v.n("w", 100, 120), col = v.main("c", PAL.steel), n = Math.max(0, Math.round(3 * fillOf(c, 1)));
    const out: Prim[] = [...plate(0, 0, w, col)];
    for (let i = 0; i < n; i++) {
      const cx = -w * 0.22 + i * w * 0.22, cy = -w * 0.15 - (i % 2) * 6, s: string[] = [];
      let d = `M${f(cx)} ${f(cy)}`;
      for (let k = 1; k < 22; k++) { const a = k * 0.6, r = k * 0.75; d += `L${f(cx + Math.cos(a) * r)} ${f(cy + Math.sin(a) * r * 0.55)}`; }
      s.push(d);
      out.push({ d: s.join(""), stroke: "#f08a1a", sw: 5, role: "content" });
    }
    return { prims: out, w, h: w * 0.34, sockets: { top: { x: 0, y: -w * 0.11, w: w * 0.7 } } };
  },
  mishti: (v, c) => {
    const kind = v.pick("kind", ["roshogolla", "kalojam", "chomchom", "sandesh"]), col = v.main("c", [...PAL.steel, "#fbf8f0"]), w = v.n("w", 70, 86), d = 22;
    const sw = kind === "roshogolla" ? "#fbf8ee" : kind === "kalojam" ? "#4a2418" : kind === "chomchom" ? "#f0a8b8" : "#f4e0a8";
    const out: Prim[] = [...bowl(0, -d, w, d, col, dark(col, 0.2), { foot: 4 })];
    const n = Math.round(4 * fillOf(c, 1));
    for (let i = 0; i < n; i++) out.push(kind === "chomchom" ? ellipse(-w * 0.24 + i * w * 0.16, -d - 6 - (i % 2) * 4, 9, 13, sw, { role: "content" }) : ellipse(-w * 0.24 + i * w * 0.16, -d - 5 - (i % 2) * 4, 11, 10, sw, { role: "content" }));
    return { prims: out, w, h: d + 22, sockets: { grip: { x: 0, y: -d * 0.4 }, inside: { x: 0, y: -d, w } } };
  },
  mishti_box: (v, c) => {
    const col = v.main("c", ["#fbf3e2", "#f8d8e0", "#fbe8b0", "#e8f0f8"]), w = v.n("w", 80, 96), h = v.n("h", 34, 42);
    const out: Prim[] = [...box(0, 0, w, h, 34, col)];
    out.push({ d: `M${f(-w / 2)} ${f(-h * 0.55)}H${f(w / 2)}L${f(w / 2 + 17)} ${f(-h * 0.55 - 11)}M0 ${f(-h)}V0M0 ${f(-h)}L17 ${f(-h - 11)}`, stroke: v.col("str", ["#c8323a", "#2f6fb8"]), sw: 2.5, role: "string" });
    out.push(textP2(w, h, c.text ?? v.pick("label", ["মিষ্টি", "মিষ্টান্ন", "Sweets"]), dark(col, 0.6)));
    return { prims: out, w: w + 20, h: h + 14, sockets: { grip: { x: 8, y: -h - 6 }, top: { x: 8, y: -h - 6, w } } };
  },
  mango: (v) => {
    const ripe = v.pick("ripe", ["green", "yellow", "mixed"]), col = ripe === "green" ? "#7ab040" : ripe === "yellow" ? "#f2b830" : "#c8b030";
    return { prims: [{ d: `M-14 -2Q-26 -30 -6 -44Q16 -54 22 -30Q26 -6 4 0Q-6 2 -14 -2Z`, fill: col, role: "body", hint: { shape: "drop", cx: 0, cy: -24, w: 46, h: 48 } }, line([[6, -46], [10, -54]], "#5a3a22", 3, { role: "wood" }), { d: "M10 -52Q24 -60 30 -50Q20 -46 10 -52Z", fill: "#3a9a4a", role: "leaf" }], w: 60, h: 56, sockets: { grip: { x: 0, y: -22 } } };
  },
  banana: (v) => {
    const n = v.i("n", 3, 6), col = v.main("c", ["#f6d42c", "#f2c81e"]), out: Prim[] = [];
    for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 9; out.push({ d: `M${f(-40 + o * 0.3)} ${f(-50 + o)}Q${f(-10 + o)} ${f(-4 + o)} ${f(40 + o * 0.3)} ${f(-30 + o)}Q${f(-8 + o)} ${f(-16 + o)} ${f(-36 + o * 0.3)} ${f(-56 + o)}Z`, fill: i % 2 ? col : dark(col, 0.06), role: "body", hint: { shape: "moon", cx: o, cy: -30, w: 80, h: 30 } }); }
    out.push(stick([-42, -54], [-48, -64], 7, "#6a5a2a"));
    return { prims: out, w: 100, h: 70, sockets: { grip: { x: -44, y: -58 } } };
  },
  jackfruit: (v) => {
    const w = v.n("w", 90, 110), h = v.n("h", 120, 150), col = v.main("c", ["#9ab040", "#a8b848", "#8aa038"]);
    const out: Prim[] = [ellipse(0, -h / 2, w / 2, h / 2, col)];
    out.push(...pattern(out[0].d, "dots", dark(col, 0.18), { x: -w / 2, y: -h, w, h }, 6), stick([0, -h], [0, -h - 16], 8, "#6a5a2a"));
    return { prims: out, w, h: h + 16, sockets: { grip2: { x: 0, y: -h / 2, w }, head: { x: 0, y: 0 } } };
  },
  coconut: (v) => {
    const green = v.yes("green", 0.6), w = v.n("w", 60, 76), col = green ? v.main("c", ["#5a9a3a", "#6aa848"]) : "#7a4a2a";
    const out: Prim[] = [ellipse(0, -w * 0.48, w / 2, w * 0.48, col)];
    if (green && v.yes("straw", 0.5)) out.push(ellipse(0, -w * 0.9, 9, 4, "#f4efe2", { role: "detail" }), line([[2, -w * 0.9], [10, -w * 1.3]], "#e8343a", 4, { role: "detail" }));
    else out.push(ellipse(-8, -w * 0.7, 3, 3, "#3a2a1a", { ink: 0 }), ellipse(6, -w * 0.72, 3, 3, "#3a2a1a", { ink: 0 }));
    return { prims: out, w, h: w * 1.3, sockets: { grip: { x: 0, y: -w * 0.48 }, mouth: { x: 6, y: -w * 1.3 } } };
  },
  apple: (v) => {
    const col = v.main("c", [...PAL.fruitRed, "#8ac040"]), r = v.n("r", 18, 22);
    return { prims: [{ d: `M0 ${f(-r * 1.7)}Q${f(r * 1.2)} ${f(-r * 2.2)} ${f(r * 1.1)} ${f(-r * 0.9)}Q${f(r)} 0 0 0Q${f(-r)} 0 ${f(-r * 1.1)} ${f(-r * 0.9)}Q${f(-r * 1.2)} ${f(-r * 2.2)} 0 ${f(-r * 1.7)}Z`, fill: col, role: "body", hint: { shape: "ellipse", cx: 0, cy: -r, w: r * 2.2, h: r * 2 } }, line([[0, -r * 1.7], [3, -r * 2.2]], "#5a3a22", 3), { d: `M3 ${f(-r * 2)}Q12 ${f(-r * 2.5)} 16 ${f(-r * 2)}Q10 ${f(-r * 1.8)} 3 ${f(-r * 2)}Z`, fill: "#3a9a4a", role: "leaf" }], w: r * 2.4, h: r * 2.5, sockets: { grip: { x: 0, y: -r } } };
  },
  watermelon: (v) => {
    const w = v.n("w", 90, 110), slice = v.yes("slice", 0.5);
    if (slice) return { prims: [dome(0, 0, w, w * 0.5, "#3a8a3a", false), dome(0, 0, w * 0.9, w * 0.43, "#f4f0d8", false, { ink: 0 }), dome(0, 0, w * 0.84, w * 0.39, "#e84a4a", false, { ink: 0.4 }), ...[0, 1, 2, 3, 4].map((i) => ellipse(-w * 0.24 + i * w * 0.12, -w * 0.18 - (i % 2) * 8, 2.5, 4, "#1d1b2e", { ink: 0 }))], w, h: w * 0.5, sockets: { grip: { x: 0, y: -w * 0.2 } } };
    const out: Prim[] = [ellipse(0, -w * 0.4, w / 2, w * 0.4, "#3a8a3a")];
    out.push(...pattern(out[0].d, "stripes", "#2a6a2a", { x: -w / 2, y: -w * 0.8, w, h: w * 0.8 }, 4));
    return { prims: out, w, h: w * 0.8, sockets: { grip2: { x: 0, y: -w * 0.4, w } } };
  },
  cake: (v, c) => {
    const col = v.main("c", ["#f8d0e0", "#fbf3e2", "#6a3a2a", "#c8e8f8", "#f8e8a0"]), w = v.n("w", 110, 140), tiers = v.i("tiers", 1, 2), t = v.n("t", 44, 56);
    const out: Prim[] = [ellipse(0, -4, w * 0.62, 10, "#e8e8ec", { role: "detail" })];
    let top = -6, tw = w;
    for (let i = 0; i < tiers; i++) { out.push(...cyl(0, top, tw, tw, t, i ? light(col, 0.08) : col, light(col, 0.2))); out.push({ d: `M${f(-tw / 2)} ${f(top - t + 6)}Q${f(-tw / 4)} ${f(top - t + 18)} 0 ${f(top - t + 8)}Q${f(tw / 4)} ${f(top - t + 18)} ${f(tw / 2)} ${f(top - t + 6)}`, stroke: "#ffffff", sw: 5, role: "detail" }); top -= t; tw *= 0.66; }
    const nC = v.i("candles", 1, 5);
    for (let i = 0; i < nC; i++) { const x = (i - (nC - 1) / 2) * Math.min(18, tw / nC); out.push(rrect(x - 3, top - 22, 6, 22, 2, v.col(`cc${i}`, PAL.toy), { role: "detail" }), ...flame(x, top - 24, 14, { when: "lit", phase: i })); }
    if (c.text) out.push(textP2(w, -top / 2 + 6, c.text, "#c8323a"));
    return { prims: out, w: w * 1.26, h: -top + 40, sockets: { top: { x: 0, y: top, w: tw } } };
  },
  pitha: (v, c) => {
    const w = v.n("w", 100, 120), col = v.main("c", ["#c8a060", "#e8e0cc", ...PAL.steel]), kind = v.pick("kind", ["puli", "bhapa", "chitoi"]), n = Math.round(4 * fillOf(c, 1));
    const out: Prim[] = [...plate(0, 0, w, col)];
    for (let i = 0; i < n; i++) { const x = -w * 0.27 + i * w * 0.18, y = -w * 0.13 - (i % 2) * 6; out.push(kind === "puli" ? { d: `M${f(x - 14)} ${f(y)}Q${f(x)} ${f(y - 22)} ${f(x + 14)} ${f(y)}Z`, fill: "#f4e0b0", role: "content", hint: { shape: "dome", cx: x, cy: y - 6, w: 28, h: 14 } } : kind === "bhapa" ? ellipse(x, y - 6, 13, 9, "#fbf8ee", { role: "content" }) : ellipse(x, y - 4, 14, 7, "#f0d8a0", { role: "content" })); }
    return { prims: out, w, h: w * 0.34, sockets: { top: { x: 0, y: -w * 0.11, w: w * 0.7 } } };
  },
  ice_cream: (v) => {
    const sc = v.main("c", ["#f8c8d8", "#fbf3e2", "#a8e0c0", "#6a3a2a", "#f8e8a0"]);
    return { prims: [poly([[0, 0], [16, -50], [-16, -50]], "#d8a860", { role: "body" }), ...pattern(polyD3(), "checks", "#b8884a", { x: -16, y: -50, w: 32, h: 50 }, 3), ellipse(0, -60, 20, 17, sc, { role: "content" }), ellipse(6, -76, 5, 5, "#d83a2a", { role: "detail" })], w: 44, h: 82, sockets: { grip: { x: 0, y: -18 } } };
  },
  bread: (v) => {
    const w = v.n("w", 100, 130), col = v.main("c", ["#d8a050", "#c8904a", "#e0b060"]);
    return { prims: [{ d: `M${f(-w / 2)} 0V${f(-w * 0.25)}Q${f(-w / 2)} ${f(-w * 0.48)} ${f(-w * 0.25)} ${f(-w * 0.45)}Q0 ${f(-w * 0.56)} ${f(w * 0.25)} ${f(-w * 0.45)}Q${f(w / 2)} ${f(-w * 0.48)} ${f(w / 2)} ${f(-w * 0.25)}V0Z`, fill: col, role: "body", hint: { shape: "round", cx: 0, cy: -w * 0.25, w, h: w * 0.5, round: 0.6 } }, { d: `M${f(-w * 0.25)} ${f(-w * 0.42)}l10 -6M0 ${f(-w * 0.46)}l10 -6M${f(w * 0.22)} ${f(-w * 0.42)}l10 -6`, stroke: dark(col, 0.25), sw: 3, role: "detail" }], w, h: w * 0.52, sockets: { grip: { x: 0, y: -w * 0.25 } } };
  },
  chotpoti: (v, c) => {
    const col = v.main("c", ["#c8a060", "#e8e0cc", ...PAL.steel]), w = v.n("w", 66, 80), d = 22;
    const out: Prim[] = [...bowl(0, -d, w, d, col, dark(col, 0.2), { foot: 4 })];
    if (fillOf(c, 1) > 0.1) out.push(heap(0, -d + 2, w * 0.8, 14, "#e8c060", 7), ellipse(-10, -d - 8, 8, 5, "#fbfbf4", { role: "content", ink: 0.4 }), ellipse(-10, -d - 8, 4, 3, "#f2b820", { ink: 0 }), ellipse(10, -d - 10, 4, 3, "#3a9a4a", { ink: 0 }), ellipse(16, -d - 6, 3, 2, "#c8323a", { ink: 0 }));
    return { prims: out, w, h: d + 20, sockets: { grip: { x: 0, y: -d * 0.4 }, inside: { x: 0, y: -d, w } } };
  },
};

/** a label across a box's front face */
function textP2(w: number, h: number, str: string, color: string): Prim {
  const size = Math.max(10, Math.min(h * 0.42, (w * 1.6) / Math.max(3, str.length)));
  return { d: "", fill: color, role: "text", text: { x: 0, y: -h * 0.3, size, str: str.slice(0, 18), anchor: "middle", weight: 700 }, hint: { shape: "rect", cx: 0, cy: -h * 0.4, w: w * 0.8, h: size } };
}
const polyD3 = () => "M0 0L16 -50L-16 -50Z";
