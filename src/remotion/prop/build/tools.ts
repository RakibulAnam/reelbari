import { bail, blade, box, cloth, cyl, dome, ellipse, f, flame, heap, lathe, line, pattern, poly, rrect, rrectD, smoothD, stick, strings, trap, wheel, type Pt } from "../geom";
import type { Prim } from "../types";
import { PAL, dark, light } from "../vary";
import type { Builder } from "./vessels";

/**
 * INSTRUMENTS, TOOLS (the Long tool recipe: a stick + a head), comic-safe WEAPONS, TOYS, NATURE items, the
 * religious objects (drawn only when named, never with scripture text), MEDICAL kit and things WORN or carried as
 * cloth. Hand-held ones put their grip where a hand closes and their working end up (−y), as the grip system
 * expects.
 */
const bambooKnots = (x: number, y0: number, y1: number, n: number, col: string): Prim => {
  const segs: string[] = [];
  for (let i = 1; i <= n; i++) { const y = y0 + ((y1 - y0) * i) / (n + 1); segs.push(`M${f(x - 5)} ${f(y)}H${f(x + 5)}`); }
  return { d: segs.join(""), stroke: dark(col, 0.3), sw: 3, role: "detail" };
};

export const INSTRUMENTS: Record<string, Builder> = {
  harmonium: (v, c) => {
    const col = v.main("c", PAL.darkwood), w = v.n("w", 220, 260), h = v.n("h", 80, 96), open = c.s.open ?? 0.5;
    const out: Prim[] = [];
    // bellows at the back, folding open as it is played
    const bh = 16 + open * 30;
    out.push(rrect(-w / 2 + 6, -h - bh, w - 12, bh, 4, "#3a2a24", { role: "cloth" }));
    out.push({ d: Array.from({ length: 4 }, (_, i) => `M${f(-w / 2 + 6)} ${f(-h - (bh * (i + 1)) / 5)}H${f(w / 2 - 6)}`).join(""), stroke: "#8a6a5a", sw: 2, role: "detail" });
    out.push(...box(0, 0, w, h, 50, col, { r: 4 }), rrect(-w / 2 + 12, -h * 0.55, w - 24, h * 0.32, 2, "#fbf8f0", { role: "detail" }));
    const keys: string[] = [], blacks: string[] = [];
    const n = 16, kw = (w - 24) / n;
    for (let i = 1; i < n; i++) keys.push(`M${f(-w / 2 + 12 + i * kw)} ${f(-h * 0.55)}V${f(-h * 0.23)}`);
    for (let i = 0; i < n; i++) if ([0, 1, 3, 4, 5].includes(i % 7)) blacks.push(rrectD(-w / 2 + 12 + (i + 0.65) * kw, -h * 0.55, kw * 0.6, h * 0.18, 1));
    out.push({ d: keys.join(""), stroke: "#5a5e6e", sw: 1.4, role: "detail" }, { d: blacks.join(""), fill: "#1d1b2e", role: "detail", ink: 0 });
    for (let i = 0; i < 6; i++) out.push(ellipse(-w / 2 + 26 + i * 18, -h * 0.82, 5, 5, "#e8e0cc", { role: "detail" }));
    return { prims: out, w: w + 30, h: h + bh + 16, sockets: { grip2: { x: 0, y: -h * 0.5, w }, handle: { x: -w * 0.3, y: -h - bh }, top: { x: 0, y: -h, w } } };
  },
  ektara: (v) => {
    const col = v.main("c", PAL.bamboo), gourd = v.col("g", ["#c9a26a", "#b8904a", "#d8b070"]), L = v.n("len", 170, 200);
    const out: Prim[] = [stick([-14, -50], [0, -L], 7, col), stick([14, -50], [0, -L], 7, col), lathe(0, [[18, -60], [30, -48], [30, -12], [14, 0]], gourd), line([[0, -8], [0, -L + 4]], "#4a4030", 1.6, { role: "string" }), rrect(-6, -L - 10, 12, 14, 3, "#6b4524", { role: "detail" })];
    if (v.yes("tassel", 0.5)) out.push(line([[0, -L], [10, -L + 30]], v.col("ts", ["#c8323a", "#f2c230"]), 4));
    return { prims: out, w: 70, h: L + 10, sockets: { grip: { x: 0, y: -L * 0.55 }, strike: { x: 0, y: -40 } } };
  },
  dotara: (v) => {
    const col = v.main("c", [...PAL.wood, ...PAL.darkwood]), L = v.n("len", 200, 240);
    const out: Prim[] = [stick([0, -60], [0, -L], 14, dark(col, 0.1)), lathe(0, [[14, -96], [34, -76], [38, -36], [24, 0]], col), ellipse(0, -44, 22, 20, "#f4e8d0", { role: "detail" }), strings([0, -20], [0, -L + 10], 4, 3, "#e8e0cc", 1.2)];
    out.push({ d: `M0 ${f(-L)}Q18 ${f(-L - 30)} 6 ${f(-L - 44)}Q-6 ${f(-L - 30)} 0 ${f(-L)}Z`, fill: light(col, 0.1), role: "detail" });
    return { prims: out, w: 80, h: L + 44, sockets: { grip: { x: 0, y: -L * 0.6 }, strike: { x: 0, y: -44 } } };
  },
  dhol: (v) => {
    const col = v.main("c", ["#c8323a", "#8a3a2a", "#2f6fb8", "#d4a63a", "#3a7a5a"]), w = v.n("w", 110, 140), h = v.n("h", 74, 90);
    const out: Prim[] = [ellipse(-w / 2, -h / 2, 12, h / 2, "#f4e8d0", { role: "detail" }), rrect(-w / 2, -h, w, h, h * 0.4, col)];
    const zig: Pt[] = [];
    for (let i = 0; i <= 10; i++) zig.push([-w / 2 + 6 + ((w - 12) * i) / 10, i % 2 ? -6 : -h + 6]);
    out.push(line(zig, "#f4e8d0", 2.5, { role: "string" }));
    out.push(ellipse(w / 2, -h / 2, 12, h / 2, "#f4e8d0", { role: "detail" }), line([[-w / 2, -h], [-w * 0.2, -h - 40], [w * 0.2, -h - 40], [w / 2, -h]], "#3a3d48", 3, { role: "string" }));
    return { prims: out, w: w + 26, h: h + 40, sockets: { grip: { x: 0, y: -h - 40 }, strike: { x: w / 2, y: -h / 2 } } };
  },
  tabla: (v) => {
    const col = v.main("c", PAL.wood), metal = v.col("m", ["#c9ccd4", "#c0703a", "#d4a63a"]);
    const out: Prim[] = [...cyl(-36, 0, 50, 44, 66, col, "#f4e8d0"), ellipse(-36, -66, 10, 3.5, "#1d1b2e", { ink: 0 }), dome(42, 0, 76, 56, metal, false), ellipse(42, -56, 32, 7, "#f4e8d0", { role: "detail" }), ellipse(46, -56, 12, 3.5, "#1d1b2e", { ink: 0 })];
    return { prims: out, w: 170, h: 70, sockets: { strike: { x: -36, y: -66 }, top: { x: 0, y: -66, w: 140 } } };
  },
  bashi: (v) => {
    const col = v.main("c", PAL.bamboo), L = v.n("len", 150, 180);
    const holes: string[] = [];
    for (let i = 0; i < 6; i++) holes.push(`M${f(-L * 0.25 + i * 12)} -6h0.1`);
    return { prims: [stick([-L / 2, -6], [L / 2, -6], 12, col), { d: holes.join(""), stroke: "#3a2a1a", sw: 5, role: "detail" }, ellipse(L * 0.36, -6, 4, 4, "#3a2a1a", { ink: 0 })], w: L + 12, h: 14, sockets: { grip: { x: -L * 0.1, y: -6 }, grip2: { x: L * 0.2, y: -6 }, mouth: { x: L * 0.36, y: -6 } } };
  },
  guitar: (v) => {
    const col = v.main("c", ["#c8803a", "#8a3a2a", "#2b2d3a", "#c8323a", "#e8c080"]), L = v.n("len", 280, 320);
    const body: Pt[] = [[0, -170], [44, -160], [40, -120], [58, -70], [50, -16], [0, 0], [-50, -16], [-58, -70], [-40, -120], [-44, -160]];
    const out: Prim[] = [stick([0, -150], [0, -L + 30], 16, "#5a3a22"), rrect(-14, -L, 28, 40, 6, "#3a2a1a"), { d: smoothD([...body, body[0], body[1]]) + "Z", fill: col, role: "body", hint: { shape: "ellipse", cx: 0, cy: -85, w: 116, h: 170 } }, ellipse(0, -100, 18, 18, "#1d1b2e", { ink: 0.5 }), rrect(-18, -44, 36, 8, 2, "#3a2a1a"), strings([0, -42], [0, -L + 10], 6, 2.2, "#e8e0cc", 1)];
    return { prims: out, w: 130, h: L, sockets: { grip: { x: 0, y: -L * 0.65 }, strike: { x: 0, y: -80 } } };
  },
  violin: (v) => {
    const col = v.main("c", ["#a84a1a", "#8a3a1a", "#c8602a"]), L = 200;
    const body: Pt[] = [[0, -120], [30, -112], [26, -80], [36, -40], [26, -6], [0, 0], [-26, -6], [-36, -40], [-26, -80], [-30, -112]];
    return { prims: [stick([0, -110], [0, -L + 20], 10, "#2b2d3a"), ellipse(0, -L + 12, 8, 12, "#5a3a22"), { d: smoothD([...body, body[0], body[1]]) + "Z", fill: col, role: "body", hint: { shape: "ellipse", cx: 0, cy: -60, w: 72, h: 120 } }, { d: "M-12 -70q-4 10 0 22M12 -70q4 10 0 22", stroke: "#1d1b2e", sw: 2.5, role: "detail" }, strings([0, -30], [0, -L + 20], 4, 2, "#e8e0cc", 1)], w: 80, h: L + 4, sockets: { grip: { x: 0, y: -L * 0.7 }, strike: { x: 0, y: -50 } } };
  },
  keyboard: (v) => {
    const col = v.main("c", ["#2b2d3a", "#3a3d48", "#e8e8ec"]), w = v.n("w", 300, 360);
    const out: Prim[] = [line([[-w * 0.35, 0], [w * 0.35, -150]], "#3a3d48", 7), line([[w * 0.35, 0], [-w * 0.35, -150]], "#3a3d48", 7), ...box(0, -150, w, 40, 40, col, { r: 4 }), rrect(-w / 2 + 10, -172, w - 20, 22, 1, "#fbf8f0", { role: "detail" })];
    const n = 20, kw = (w - 20) / n, bl: string[] = [], ln: string[] = [];
    for (let i = 1; i < n; i++) ln.push(`M${f(-w / 2 + 10 + i * kw)} -172V-150`);
    for (let i = 0; i < n; i++) if ([0, 1, 3, 4, 5].includes(i % 7)) bl.push(rrectD(-w / 2 + 10 + (i + 0.65) * kw, -172, kw * 0.6, 13, 1));
    out.push({ d: ln.join(""), stroke: "#5a5e6e", sw: 1.2, role: "detail" }, { d: bl.join(""), fill: "#1d1b2e", ink: 0, role: "detail" }, ellipse(-w / 2 + 30, -182, 5, 4, "#e04848", { role: "detail", glow: true }));
    return { prims: out, w: w + 40, h: 210, sockets: { top: { x: 0, y: -190, w }, handle: { x: 0, y: -165 } } };
  },
  trumpet: (v) => {
    const col = v.main("c", PAL.brass), L = 130;
    return { prims: [stick([-L / 2, -20], [L / 2 - 20, -20], 8, col, { role: "metal" }), { d: `M${f(L / 2 - 24)} -26L${f(L / 2 + 6)} -44V4L${f(L / 2 - 24)} -14Z`, fill: col, role: "metal" }, rrect(-20, -44, 40, 16, 6, dark(col, 0.1), { role: "metal" }), line([[-10, -44], [-10, -56]], col, 5), line([[4, -44], [4, -56]], col, 5)], w: L + 20, h: 60, sockets: { grip: { x: 0, y: -24 }, mouth: { x: -L / 2, y: -20 } } };
  },
  hand_bell: (v) => {
    const col = v.main("c", PAL.brass);
    return { prims: [stick([0, -46], [0, -84], 9, "#8a5a2b"), ellipse(0, -3, 6, 6, "#3a3d48"), lathe(0, [[5, -50], [13, -45], [18, -28], [22, -12], [32, -4]], col)], w: 64, h: 88, sockets: { grip: { x: 0, y: -70 } } };
  },
  drum: (v) => {
    const col = v.main("c", ["#c8323a", "#2f6fb8", "#e8e8ec", "#3aa060"]), w = v.n("w", 110, 130);
    return { prims: [...cyl(0, 0, w, w, 64, col, "#f4f0e8"), ...pattern(rrectD(-w / 2, -60, w, 56, 0), "border", "#c9ccd4", { x: -w / 2, y: -60, w, h: 56 }), stick([-20, -70], [-40, -120], 5, "#d8b878"), stick([20, -70], [44, -116], 5, "#d8b878")], w, h: 120, sockets: { strike: { x: 0, y: -64 }, top: { x: 0, y: -64, w } } };
  },
  mandira: (v) => {
    const col = v.main("c", PAL.brass);
    return { prims: [line([[-24, -50], [-10, -80], [10, -80], [24, -50]], "#c8323a", 2.5, { smooth: true, role: "string" }), dome(-24, -40, 34, 10, col), dome(24, -40, 34, 10, col)], w: 90, h: 84, sockets: { grip: { x: 0, y: -80 } } };
  },
};

export const TOOLS: Record<string, Builder> = {
  hand_fan: (v) => {
    const kind = v.pick("kind", ["palm", "palm", "cloth", "bamboo"]), col = kind === "palm" ? v.main("c", ["#d8c080", "#e0c890", "#c8b070"]) : kind === "bamboo" ? v.main("c", PAL.bamboo) : v.main("c", PAL.cloth), r = v.n("r", 48, 60);
    const out: Prim[] = [stick([0, 0], [0, -r * 1.2], 7, "#8a5a2b"), ellipse(0, -r * 1.6, r, r * 0.92, col)];
    out.push(...pattern(out[1].d, kind === "cloth" ? v.pick("pk", ["floral", "alpona", "border"]) : kind === "bamboo" ? "weave" : "stripes", kind === "cloth" ? v.col("p2", ["#fbf8ee", "#f2c230"]) : dark(col, 0.2), { x: -r, y: -r * 2.5, w: r * 2, h: r * 1.84 }, 5));
    out.push({ d: rrectD(-r, -r * 2.52, r * 2, r * 1.86, r), stroke: v.col("rim", ["#c8323a", "#2f6fb8", "#3aa060"]), sw: 5, role: "detail", clip: out[1].d });
    return { prims: out, w: r * 2, h: r * 2.55, sockets: { grip: { x: 0, y: -r * 0.4 } } };
  },
  umbrella: (v, c) => {
    const col = v.main("c", ["#26262e", "#26262e", "#2f3a6a", "#8a1a2a", "#3a7a5a", "#e05a9a", "#f2c230"]), open = c.s.open ?? 1, R = v.n("r", 110, 130), L = 260;
    const out: Prim[] = [stick([0, -20], [0, -L], 6, "#2b2d3a", { role: "metal" }), { d: `M0 -20Q0 0 -16 -4`, stroke: v.col("hd", ["#8a5a2b", "#2b2d3a"]), sw: 7, role: "handle" }];
    if (open < 0.3) {
      out.push({ d: `M0 ${-L + 10}L14 ${-L * 0.45}Q0 ${-L * 0.38} -14 ${-L * 0.45}Z`, fill: col, role: "cloth", hint: { shape: "triangle", cx: 0, cy: -L * 0.7, w: 28, h: L * 0.55 } }, line([[-8, -L * 0.5], [8, -L * 0.55]], dark(col, 0.3), 3));
      return { prims: out, w: 40, h: L, sockets: { grip: { x: 0, y: -14 }, tip: { x: 0, y: -L } } };
    }
    const r = R * (0.5 + open * 0.5), top = -L - 4, rim = top + R * 0.62 * (0.4 + 0.6 * open), scal: string[] = [];
    const n = 6;
    for (let i = n; i >= 0; i--) { const x = -r + (2 * r * i) / n; scal.push(i === n ? `L${f(x)} ${f(rim)}` : `Q${f(x + r / n)} ${f(rim - 14)} ${f(x)} ${f(rim)}`); }
    const d = `M${f(-r)} ${f(rim)}Q${f(-r * 0.9)} ${f(top - 20)} 0 ${f(top - 26)}Q${f(r * 0.9)} ${f(top - 20)} ${f(r)} ${f(rim)}` + scal.join("") + "Z";
    out.push({ d, fill: col, role: "cloth", hint: { shape: "dome", cx: 0, cy: (rim + top) / 2, w: r * 2, h: rim - top + 26 } });
    if (v.yes("pat", 0.35)) out.push(...pattern(d, v.pick("pk", ["dots", "stripes", "checks"]), v.col("p2", ["#fbf8ee", "#f2c230", "#e8343a"]), { x: -r, y: top - 26, w: r * 2, h: rim - top + 26 }, 5));
    out.push({ d: [-0.66, -0.33, 0, 0.33, 0.66].map((k) => `M0 ${f(top - 24)}Q${f(r * k * 0.7)} ${f(top - 16)} ${f(r * k)} ${f(rim - 4)}`).join(""), stroke: dark(col, 0.35), sw: 2, role: "detail" }, ellipse(0, top - 28, 4, 4, "#c9ccd4"));
    return { prims: out, w: r * 2 + 10, h: L + 34, sockets: { grip: { x: 0, y: -14 }, tip: { x: 0, y: top - 28 }, hide: { x: 0, y: rim, w: r * 2 } } };
  },
  lathi: (v) => {
    const col = v.main("c", [...PAL.bamboo, ...PAL.wood]), L = v.n("len", 300, 360), bamboo = v.yes("bamboo", 0.6);
    const out: Prim[] = [stick([0, 0], [0, -L], 11, col)];
    if (bamboo) out.push(bambooKnots(0, 0, -L, 4, col));
    else out.push(rrect(-7, -L * 0.2, 14, 16, 3, v.col("band", ["#c8323a", "#2b2d3a", "#c9ccd4"]), { role: "detail" }));
    return { prims: out, w: 16, h: L, sockets: { grip: { x: 0, y: -L * 0.15 }, grip2: { x: 0, y: -L * 0.5 }, tip: { x: 0, y: -L } } };
  },
  broom: (v) => {
    const kind = v.pick("kind", ["phool", "shola", "plastic"]), col = kind === "phool" ? v.main("c", ["#d8b45a", "#c8a04a"]) : kind === "shola" ? v.main("c", ["#c8a868", "#b89858"]) : v.main("c", PAL.plastic);
    if (kind === "shola") return { prims: [rrect(-10, -160, 20, 30, 4, v.col("tie", ["#c8323a", "#2f6fb8"]), { role: "detail" }), { d: Array.from({ length: 14 }, (_, i) => `M${f(-6 + i * 0.9)} -150L${f(-34 + i * 5)} 0`).join(""), stroke: col, sw: 2.4, role: "detail" }, stick([0, -150], [0, -190], 14, col)], w: 80, h: 190, sockets: { grip: { x: 0, y: -170 } } };
    return { prims: [stick([0, -60], [0, -200], 8, kind === "plastic" ? "#2b2d3a" : "#a87a3a"), { d: "M-8 -60L-34 0H34L8 -60Z", fill: col, role: "body", hint: { shape: "trapezoid", cx: 0, cy: -30, w: 68, h: 60, taper: 0.24 } }, { d: "M-18 -2L-4 -58M0 0V-58M18 -2L4 -58", stroke: dark(col, 0.2), sw: 1.8, role: "detail" }, rrect(-10, -70, 20, 14, 3, v.col("tie", ["#c8323a", "#2f6fb8", "#3aa060"]), { role: "detail" })], w: 72, h: 200, sockets: { grip: { x: 0, y: -170 }, grip2: { x: 0, y: -110 }, tip: { x: 0, y: 0 } } };
  },
  bothi: (v) => {
    const col = v.main("c", PAL.wood), L = v.n("len", 110, 130);
    return { prims: [rrect(-L * 0.6, -14, L * 1.1, 14, 4, col, { role: "wood" }), blade(L * 0.2, -14, L, 22, -8, 0.5, "#b8bcc6"), stick([L * 0.2, -14], [L * 0.2, -30], 10, "#6a6e76", { role: "metal" })], w: L * 1.3, h: L + 14, sockets: { seat: { x: -L * 0.4, y: -14 }, handle: { x: L * 0.2, y: -L * 0.6 } } };
  },
  knife: (v) => {
    const col = v.main("c", ["#2b2d3a", "#8a5a2b", "#c8323a"]), L = v.n("len", 90, 110);
    return { prims: [rrect(-7, -36, 14, 40, 5, col, { role: "handle" }), blade(0, -36, L - 36, 18, 0, 0.15, "#c9ccd4")], w: 30, h: L, sockets: { grip: { x: 0, y: -16 }, tip: { x: 0, y: -L } } };
  },
  sickle: (v) => {
    const col = v.main("c", PAL.wood);
    return { prims: [stick([0, 4], [0, -34], 12, col), { d: "M-3 -30Q-12 -100 52 -112Q86 -112 98 -88Q70 -102 44 -94Q8 -80 7 -30Z", fill: "#b8bcc6", role: "blade", hint: { shape: "moon", cx: 40, cy: -70, w: 100, h: 84 } }], w: 110, h: 116, sockets: { grip: { x: 0, y: -14 }, tip: { x: 96, y: -88 } } };
  },
  kodal: (v) => {
    const col = v.main("c", PAL.wood), L = v.n("len", 240, 280);
    return { prims: [stick([0, 0], [0, -L], 12, col), { d: `M-6 ${f(-L + 10)}L-60 ${f(-L + 30)}L-66 ${f(-L + 80)}L-4 ${f(-L + 50)}Z`, fill: "#8a8d96", role: "blade", hint: { shape: "trapezoid", cx: -34, cy: -L + 45, w: 60, h: 70 } }, rrect(-10, -L - 6, 20, 30, 4, "#6a6e76", { role: "metal" })], w: 150, h: L + 6, sockets: { grip: { x: 0, y: -L * 0.15 }, grip2: { x: 0, y: -L * 0.55 }, tip: { x: -64, y: -L + 80 } } };
  },
  plough: (v) => {
    const col = v.main("c", PAL.wood);
    return { prims: [stick([0, -6], [120, -170], 12, col), stick([0, -6], [-90, -40], 14, col), { d: "M-90 -40L-120 -10L-96 -24Z", fill: "#8a8d96", role: "blade" }, stick([90, -150], [140, -150], 9, col), line([[120, -170], [220, -230]], col, 10)], w: 360, h: 240, sockets: { grip: { x: 130, y: -152 }, grip2: { x: 150, y: -150 }, handle: { x: 220, y: -230 } } };
  },
  shovel: (v) => {
    const col = v.main("c", PAL.wood), L = v.n("len", 240, 270);
    return { prims: [stick([0, -60], [0, -L], 10, col), { d: `M-26 -64H26V-20Q26 8 0 14Q-26 8 -26 -20Z`, fill: "#8a8d96", role: "blade", hint: { shape: "round", cx: 0, cy: -26, w: 52, h: 78, round: 0.5 } }, { d: `M-16 ${f(-L)}H16`, stroke: col, sw: 10, role: "handle" }], w: 60, h: L, sockets: { grip: { x: 0, y: -L + 6 }, grip2: { x: 0, y: -L * 0.5 }, tip: { x: 0, y: 14 } } };
  },
  hammer: (v) => {
    const col = v.main("c", PAL.wood);
    return { prims: [stick([0, 0], [0, -110], 11, col), rrect(-30, -128, 60, 24, 5, "#5a5e6e", { role: "metal" }), poly([[30, -126], [44, -120], [44, -110], [30, -106]], "#5a5e6e", { role: "metal" })], w: 90, h: 130, sockets: { grip: { x: 0, y: -20 }, tip: { x: -30, y: -116 } } };
  },
  axe: (v) => {
    const col = v.main("c", PAL.wood);
    return { prims: [stick([0, 0], [0, -170], 12, col), { d: "M-10 -166L14 -166Q34 -172 56 -192Q70 -148 56 -104Q34 -126 14 -132L-10 -132Z", fill: "#a8acb6", role: "blade", hint: { shape: "trapezoid", cx: 30, cy: -145, w: 56, h: 70 } }], w: 90, h: 186, sockets: { grip: { x: 0, y: -20 }, grip2: { x: 0, y: -80 }, tip: { x: 58, y: -140 } } };
  },
  saw: (v) => {
    const col = v.main("c", PAL.wood);
    const teeth: string[] = [];
    for (let i = 0; i < 12; i++) teeth.push(`L${f(-40 + i * 12)} ${i % 2 ? -10 : -2}`);
    return { prims: [{ d: `M-46 -2${teeth.join("")}L100 -10L100 -40L-46 -50Z`, fill: "#c9ccd4", role: "blade", hint: { shape: "trapezoid", cx: 27, cy: -26, w: 146, h: 48 } }, rrect(-90, -62, 48, 62, 16, col, { role: "handle" }), rrect(-78, -46, 22, 30, 8, "#f4f1ea", { role: "detail" })], w: 200, h: 64, sockets: { grip: { x: -66, y: -30 } } };
  },
  wrench: (v) => {
    const col = v.main("c", PAL.steel);
    return { prims: [stick([0, 0], [0, -90], 12, col, { role: "metal" }), { d: "M-16 -88Q-20 -118 0 -122Q20 -118 16 -88L6 -96V-112H-6V-96Z", fill: col, role: "metal" }], w: 40, h: 122, sockets: { grip: { x: 0, y: -20 }, tip: { x: 0, y: -116 } } };
  },
  screwdriver: (v) => {
    const col = v.main("c", ["#c8323a", "#f2c230", "#2f6fb8"]);
    return { prims: [rrect(-9, -44, 18, 44, 7, col, { role: "handle" }), stick([0, -44], [0, -100], 5, "#c9ccd4", { role: "metal" })], w: 22, h: 100, sockets: { grip: { x: 0, y: -22 }, tip: { x: 0, y: -100 } } };
  },
  fishing_net: (v, c) => {
    const col = v.main("c", ["#cfc6a8", "#d8d0b8", "#bfb498"]), open = c.s.open ?? 0;
    if (open < 0.2) return { prims: [{ d: "M-36 -100Q0 -150 36 -100L40 0Q0 14 -40 0Z", fill: col, role: "cloth", hint: { shape: "round", cx: 0, cy: -60, w: 80, h: 130, round: 0.4 } }, ...pattern("M-36 -100Q0 -150 36 -100L40 0Q0 14 -40 0Z", "checks", dark(col, 0.25), { x: -40, y: -140, w: 80, h: 150 }, 6), line([[0, -130], [0, -170]], dark(col, 0.3), 3)], w: 90, h: 170, sockets: { grip: { x: 0, y: -160 }, shoulder: { x: 0, y: -100 } } };
    const r = 120 + open * 140;
    const d = `M0 ${f(-r * 1.1)}C${f(-r * 0.25)} ${f(-r * 0.9)} ${f(-r)} ${f(-r * 0.35)} ${f(-r)} 0Q0 30 ${f(r)} 0C${f(r)} ${f(-r * 0.35)} ${f(r * 0.25)} ${f(-r * 0.9)} 0 ${f(-r * 1.1)}Z`;
    return { prims: [{ d, fill: col, op: 0.5, role: "cloth", ink: 0 }, ...pattern(d, "checks", dark(col, 0.3), { x: -r, y: -r * 1.1, w: r * 2, h: r * 1.1 + 30 }, 8), { d, stroke: dark(col, 0.3), sw: 3, role: "string" }, ...Array.from({ length: 7 }, (_, i) => ellipse(-r + (2 * r * i) / 6, 6 + Math.sin((i / 6) * Math.PI) * 14, 5, 5, "#6a6e76"))], w: r * 2 + 10, h: r * 1.1 + 30, sockets: { grip: { x: 0, y: -r * 1.1 } } };
  },
  fishing_rod: (v) => {
    const col = v.main("c", PAL.bamboo), L = v.n("len", 300, 360);
    return { prims: [stick([0, 0], [0, -L], 7, col), bambooKnots(0, 0, -L, 5, col), line([[0, -L], [30, -L + 40], [40, -L * 0.3]], "#5a5e6e", 1.4, { smooth: true, role: "string" }), ellipse(40, -L * 0.3, 5, 7, "#e8343a"), ellipse(0, -40, 12, 12, "#5a5e6e", { role: "metal" })], w: 90, h: L, sockets: { grip: { x: 0, y: -30 }, tip: { x: 0, y: -L } } };
  },
  oar: (v) => {
    const col = v.main("c", PAL.wood), L = v.n("len", 300, 340);
    return { prims: [stick([0, 0], [0, -L * 0.7], 10, col), { d: `M-6 ${f(-L * 0.68)}Q-26 ${f(-L * 0.8)} -16 ${f(-L)}Q0 ${f(-L - 10)} 16 ${f(-L)}Q26 ${f(-L * 0.8)} 6 ${f(-L * 0.68)}Z`, fill: col, role: "wood", hint: { shape: "lens", cx: 0, cy: -L * 0.84, w: 44, h: L * 0.34 } }, rrect(-10, -8, 20, 14, 6, dark(col, 0.15), { role: "handle" })], w: 50, h: L + 10, sockets: { grip: { x: 0, y: -20 }, grip2: { x: 0, y: -L * 0.4 }, tip: { x: 0, y: -L } } };
  },
  bamboo_pole: (v) => {
    const col = v.main("c", PAL.bamboo), L = v.n("len", 380, 460);
    return { prims: [stick([0, 0], [0, -L], 13, col), bambooKnots(0, 0, -L, 6, col)], w: 18, h: L, sockets: { grip: { x: 0, y: -L * 0.3 }, grip2: { x: 0, y: -L * 0.55 }, tip: { x: 0, y: 0 } } };
  },
  scale: (v) => {
    const col = v.main("c", PAL.brass), w = v.n("w", 150, 180);
    return { prims: [line([[0, 0], [0, -14]], "#5a5e6e", 3), stick([-w / 2, -14], [w / 2, -14], 7, "#6a6e76", { role: "metal" }), line([[-w / 2, -14], [-w / 2 - 18, 60], [-w / 2 + 18, 60], [-w / 2, -14]], "#5a5e6e", 1.6), line([[w / 2, -14], [w / 2 - 18, 60], [w / 2 + 18, 60], [w / 2, -14]], "#5a5e6e", 1.6), dome(-w / 2, 58, 50, 14, col, true), dome(w / 2, 58, 50, 14, col, true)].map((p) => ({ ...p, tf: "translate(0 -76)" })), w: w + 60, h: 86, sockets: { grip: { x: 0, y: -76 }, top: { x: -w / 2, y: -20, w: 40 } } };
  },
  rope: (v) => {
    const col = v.main("c", ["#c8a868", "#b89858", "#d8b878"]), r = v.n("r", 46, 56), loops: string[] = [];
    for (let i = 0; i < 5; i++) loops.push(`M${f(-r + i * 4)} ${f(-r)}a${f(r - i * 4)} ${f(r * 0.4 - i)} 0 1 0 ${f(2 * (r - i * 4))} 0a${f(r - i * 4)} ${f(r * 0.4 - i)} 0 1 0 ${f(-2 * (r - i * 4))} 0`);
    return { prims: [{ d: loops.join(""), stroke: dark(col, 0.25), sw: 9, role: "string" }, { d: loops.join(""), stroke: col, sw: 6, role: "string" }, line([[r, -r], [r + 20, 0]], col, 6, { smooth: true })], w: r * 2 + 30, h: r * 1.5, sockets: { grip: { x: 0, y: -r * 1.4 }, shoulder: { x: 0, y: -r } } };
  },
  mop: (v) => {
    const col = v.main("c", PAL.plastic);
    return { prims: [stick([0, -30], [0, -230], 8, col), rrect(-30, -36, 60, 12, 4, dark(col, 0.2)), { d: Array.from({ length: 9 }, (_, i) => `M${f(-26 + i * 6.5)} -28Q${f(-28 + i * 7)} -10 ${f(-30 + i * 7.5)} 0`).join(""), stroke: "#e8e4d8", sw: 4, role: "cloth" }], w: 70, h: 230, sockets: { grip: { x: 0, y: -210 }, grip2: { x: 0, y: -140 } } };
  },
  iron: (v, c) => {
    const coal = (c.year ?? 2020) < 1965 || v.yes("coal", 0.15), col = coal ? "#3a3d48" : v.main("c", ["#e8e8ec", "#2f6fb8", "#c8323a", "#8fc8ff"]);
    const out: Prim[] = [{ d: "M-50 0H50Q48 -40 10 -48H-50Z", fill: col, role: "body", hint: { shape: "trapezoid", cx: 0, cy: -24, w: 100, h: 48 } }];
    out.push({ d: "M-36 -48Q-30 -80 0 -80Q24 -78 22 -50", stroke: coal ? "#8a5a2b" : dark(col, 0.2), sw: 9, role: "handle" });
    if (coal) out.push(ellipse(-10, -40, 4, 4, "#e8603a", { glow: true, ink: 0 }), ellipse(6, -38, 3, 3, "#f2a030", { glow: true, ink: 0 }));
    else out.push(line([[-50, -20], [-80, -10], [-90, 30]], "#2b2d3a", 3, { smooth: true }));
    return { prims: out, w: 150, h: 84, sockets: { grip: { x: -4, y: -80 } } };
  },
  sewing_machine: (v) => {
    const col = v.main("c", ["#1d1b2e", "#2b2d3a", "#3a5a6a"]);
    const out: Prim[] = [...box(0, 0, 260, 22, 50, v.col("t", PAL.wood)), { d: "M-90 -22V-120Q-90 -140 -70 -140H80Q100 -140 100 -120V-80H70V-110H-60V-22Z", fill: col, role: "body", hint: { shape: "rect", cx: 0, cy: -80, w: 190, h: 118 } }, stick([84, -80], [84, -40], 6, "#c9ccd4", { role: "metal" }), wheel(-110, -90, 28, { spokes: 5, tyre: "#3a3d48", rim: "#c9ccd4" })[0], line([[-20, -128], [40, -128]], "#d4a63a", 3)];
    return { prims: out, w: 300, h: 150, sockets: { handle: { x: -110, y: -90 }, top: { x: 0, y: -22, w: 240 } } };
  },
  walking_stick: (v) => {
    const col = v.main("c", [...PAL.wood, ...PAL.darkwood]), L = v.n("len", 230, 260);
    return { prims: [stick([0, 0], [0, -L], 9, col), { d: `M0 ${f(-L)}Q0 ${f(-L - 30)} 26 ${f(-L - 30)}Q46 ${f(-L - 30)} 44 ${f(-L - 10)}`, stroke: col, sw: 9, role: "handle" }, ellipse(0, -4, 6, 4, "#3a3d48")], w: 60, h: L + 36, sockets: { grip: { x: 30, y: -L - 28 }, tip: { x: 0, y: 0 } } };
  },
  ladder: (v) => {
    const col = v.main("c", [...PAL.bamboo, ...PAL.wood]), h = v.n("h", 500, 600), n = Math.round(h / 70);
    const out: Prim[] = [stick([-50, 0], [-40, -h], 12, col), stick([50, 0], [40, -h], 12, col)];
    for (let i = 1; i < n; i++) out.push(stick([-48 + (i / n) * 8, -(h * i) / n], [48 - (i / n) * 8, -(h * i) / n], 8, dark(col, 0.06)));
    return { prims: out, w: 120, h, sockets: { grip: { x: 0, y: -h * 0.5 }, top: { x: 0, y: -h }, handle: { x: 0, y: -h * 0.3 } } };
  },
  torch: (v, c) => {
    const col = v.main("c", ["#2b2d3a", "#c8323a", "#c9ccd4", "#2f6fb8"]), on = c.s.on ?? c.s.lit ?? false;
    const out: Prim[] = [];
    if (on) out.push({ d: "M0 -92L-70 -300H70Z", fill: "#fff4b0", op: 0.35, role: "glow", glow: true, ink: 0 });
    out.push(rrect(-12, -80, 24, 80, 8, col), trap(0, -80, 24, 38, 18, light(col, 0.1)), ellipse(0, -98, 19, 5, on ? "#fff4b0" : "#c8d8e8", { glow: on, role: "glass" }), rrect(-6, -56, 12, 14, 3, "#c9ccd4", { role: "detail" }));
    return { prims: out, w: on ? 140 : 40, h: on ? 300 : 104, sockets: { grip: { x: 0, y: -40 }, tip: { x: 0, y: -100 } } };
  },
  matchbox: (v, c) => {
    const col = v.main("c", ["#e8b040", "#c83a3a", "#3a6ab0"]), open = c.s.open ?? 0;
    const out: Prim[] = [...box(0, 0, 50, 34, 20, col), rrect(-25, -26, 6, 18, 2, "#6a3a2a", { role: "detail" })];
    if (open > 0.3) out.push(...box(26, 0, 46, 14, 16, "#e8dcc0"), ...Array.from({ length: 5 }, (_, i) => ellipse(10 + i * 7, -16, 3, 3, "#c8323a", { ink: 0.3 })));
    if (c.s.lit) out.push(stick([30, -40], [60, -70], 3, "#e8d8b0"), ...flame(62, -72, 20));
    return { prims: out, w: 90, h: 50, sockets: { grip: { x: 0, y: -17 } } };
  },
  scissors: (v) => {
    const col = v.main("c", ["#c8323a", "#2f6fb8", "#2b2d3a"]);
    return { prims: [blade(-3, -24, 60, 9, -6, 0.05, "#c9ccd4"), blade(3, -24, 60, 9, 6, 0.05, "#c9ccd4"), { d: "M-4 -24a12 12 0 1 0 -2 26a12 12 0 1 0 2 -26Z", stroke: col, sw: 6, role: "handle" }, { d: "M4 -24a12 12 0 1 1 2 26a12 12 0 1 1 -2 -26Z", stroke: col, sw: 6, role: "handle" }], w: 60, h: 90, sockets: { grip: { x: 0, y: -4 }, tip: { x: 0, y: -84 } } };
  },
  key: (v) => {
    const col = v.main("c", PAL.brass);
    return { prims: [{ d: "M0 -56a14 14 0 1 0 0.1 0Z", stroke: col, sw: 7, role: "metal" }, stick([0, -30], [0, 10], 6, col, { role: "metal" }), rrect(0, 0, 10, 5, 1, col), rrect(0, -8, 8, 5, 1, col)], w: 36, h: 72, sockets: { grip: { x: 0, y: -42 }, tip: { x: 0, y: 10 } } };
  },
  padlock: (v, c) => {
    const col = v.main("c", [...PAL.brass, ...PAL.steel]), open = c.s.open ?? 0;
    return { prims: [{ d: `M-14 ${f(-40 - open * 14)}V${f(-58 - open * 14)}a14 14 0 0 1 28 0V-40`, stroke: "#c9ccd4", sw: 7, role: "metal" }, rrect(-24, -42, 48, 42, 8, col, { role: "metal" }), ellipse(0, -24, 4, 6, "#2b2d3a", { ink: 0 })], w: 52, h: 76 + open * 14, sockets: { grip: { x: 0, y: -20 } } };
  },
  paint_brush: (v) => {
    const col = v.main("c", ["#c8323a", "#2f6fb8", "#e8b040", "#8a5a2b"]), paint = v.col("paint", PAL.toy);
    return { prims: [stick([0, 0], [0, -70], 8, col), rrect(-7, -90, 14, 22, 2, "#c9ccd4", { role: "metal" }), { d: "M-7 -90Q-8 -112 0 -122Q8 -112 7 -90Z", fill: paint, role: "detail" }], w: 20, h: 122, sockets: { grip: { x: 0, y: -24 }, tip: { x: 0, y: -122 } } };
  },
  paint_pot: (v) => {
    const paint = v.main("c", PAL.toy);
    return { prims: [...cyl(0, 0, 60, 60, 56, "#c9ccd4", paint), { d: "M-30 -40Q-34 -20 -28 -12", stroke: paint, sw: 6, role: "detail" }, bail(-30, 30, -50, 26, "#6a6e76", 3), rrect(-30, -40, 60, 20, 2, v.col("lab", ["#fbf8f0", "#f2c230"]), { role: "detail", ink: 0.4 })], w: 70, h: 86, sockets: { grip: { x: 0, y: -86 }, inside: { x: 0, y: -56, w: 60 } } };
  },
  basket: (v, c) => {
    const kind = v.pick("kind", ["jhuri", "tukri", "dala"]), col = v.main("c", PAL.cane), w = v.n("w", 120, 150), h = kind === "dala" ? 30 : kind === "tukri" ? 50 : 70;
    const d = `M${f(-w / 2)} ${f(-h)}H${f(w / 2)}L${f(w * 0.36)} 0H${f(-w * 0.36)}Z`;
    const out: Prim[] = [{ d, fill: col, role: "body", hint: { shape: "trapezoid", cx: 0, cy: -h / 2, w, h, taper: 1.38 } }, ...pattern(d, "weave", dark(col, 0.25), { x: -w / 2, y: -h, w, h }, 5), ellipse(0, -h, w / 2, 8, light(col, 0.08), { role: "detail" })];
    const what = v.pick("in", ["fruit", "veg", "fish", "rice", "none"]);
    if (fillOf(c) > 0.1 && what !== "none") {
      if (what === "rice") out.push({ ...ellipse(0, -h - 4, w * 0.44, 14, "#fbf8ee"), role: "content" });
      else for (let i = 0; i < 5; i++) out.push(what === "fish" ? ellipse(-w * 0.3 + i * w * 0.15, -h - 8 - (i % 2) * 5, 18, 6, "#c8ccd8", { role: "content" }) : ellipse(-w * 0.3 + i * w * 0.15, -h - 10 - (i % 2) * 8, 14, 13, v.col(`f${i}`, what === "fruit" ? ["#e0662f", "#f2c230", "#7ab040", "#d83a2a"] : ["#7ab040", "#5a8a3a", "#c83a5a", "#e8c040"]), { role: "content" }));
    }
    if (kind === "jhuri" && v.yes("hndl", 0.6)) out.push(bail(-w * 0.45, w * 0.45, -h, h * 0.9, dark(col, 0.1), 6));
    return { prims: out, w, h: h + 30, sockets: { grip2: { x: 0, y: -h * 0.6, w }, grip: { x: 0, y: -h * 1.6 }, head: { x: 0, y: 0 }, inside: { x: 0, y: -h, w }, hip: { x: -w * 0.4, y: -h * 0.4 } } };
  },
  kula: (v) => {
    const col = v.main("c", PAL.cane), w = v.n("w", 130, 160);
    const d = `M${f(-w / 2)} -6Q${f(-w * 0.5)} -40 ${f(-w * 0.3)} -42H${f(w * 0.3)}Q${f(w * 0.56)} -24 ${f(w / 2)} -6Q0 6 ${f(-w / 2)} -6Z`;
    return { prims: [{ d, fill: col, role: "body", hint: { shape: "round", cx: 0, cy: -22, w, h: 44, round: 0.5 } }, ...pattern(d, "weave", dark(col, 0.25), { x: -w / 2, y: -44, w, h: 50 }, 6), heap(-w * 0.1, -12, w * 0.5, 14, "#e8d080", 6)], w, h: 44, sockets: { grip2: { x: 0, y: -20, w }, grip: { x: w * 0.4, y: -20 }, top: { x: 0, y: -20, w } } };
  },
  sack: (v, c) => {
    const col = v.main("c", ["#c8b080", "#d8c090", "#e8e0cc", "#b8a070"]), w = v.n("w", 110, 140), h = v.n("h", 130, 160) * (0.6 + 0.4 * fillOf(c));
    const d = `M${f(-w * 0.38)} ${f(-h)}Q${f(-w * 0.6)} ${f(-h * 0.5)} ${f(-w / 2)} -6Q0 6 ${f(w / 2)} -6Q${f(w * 0.6)} ${f(-h * 0.5)} ${f(w * 0.38)} ${f(-h)}Q0 ${f(-h - 12)} ${f(-w * 0.38)} ${f(-h)}Z`;
    const out: Prim[] = [{ d, fill: col, role: "cloth", hint: { shape: "round", cx: 0, cy: -h / 2, w, h, round: 0.4 } }, ...pattern(d, "weave", dark(col, 0.12), { x: -w / 2, y: -h, w, h }, 6), { d: `M${f(-w * 0.3)} ${f(-h * 0.9)}Q0 ${f(-h * 0.82)} ${f(w * 0.3)} ${f(-h * 0.9)}`, stroke: "#8a6a3a", sw: 4, role: "string" }];
    if (v.yes("stamp", 0.5)) out.push(rrect(-w * 0.2, -h * 0.55, w * 0.4, h * 0.2, 2, "#3a6ab0", { role: "detail", op: 0.85, ink: 0 }));
    return { prims: out, w, h: h + 6, sockets: { grip2: { x: 0, y: -h * 0.6, w }, head: { x: 0, y: 0 }, shoulder: { x: 0, y: -h * 0.5 } } };
  },
  rickshaw_seat: (v) => {
    const col = v.main("c", ["#c8323a", "#2f6fb8", "#3aa060"]);
    return { prims: [rrect(-80, -60, 160, 60, 20, col, { role: "cloth" }), ...pattern(rrectD(-80, -60, 160, 60, 20), "floral", "#f2c230", { x: -80, y: -60, w: 160, h: 60 })], w: 160, h: 60, sockets: { seat: { x: 0, y: -40 } } };
  },
};
const fillOf = (c: { s: { fill?: number } }) => Math.max(0, Math.min(1, c.s.fill ?? 1));

export const WEAPONS_COMIC: Record<string, Builder> = {
  wooden_sword: (v) => {
    const col = v.main("c", ["#c8a060", "#d8b878", "#b89050"]), L = v.n("len", 180, 220);
    return { prims: [stick([0, 0], [0, -40], 12, "#8a3a2a"), stick([-26, -44], [26, -44], 10, dark(col, 0.2)), { d: `M-10 -50L-10 ${f(-L + 20)}L0 ${f(-L)}L10 ${f(-L + 20)}L10 -50Z`, fill: col, role: "wood", hint: { shape: "rect", cx: 0, cy: -L / 2, w: 20, h: L - 50 } }], w: 60, h: L, sockets: { grip: { x: 0, y: -20 }, tip: { x: 0, y: -L } } };
  },
  shield: (v) => {
    const col = v.main("c", ["#c8323a", "#2f6fb8", "#d4a63a", "#8a8d96"]), r = v.n("r", 70, 84), round = v.yes("round", 0.5);
    const d = round ? `M${f(-r)} ${f(-r)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z` : `M${f(-r)} ${f(-r * 1.8)}H${f(r)}V${f(-r * 0.9)}Q${f(r)} ${f(-r * 0.2)} 0 0Q${f(-r)} ${f(-r * 0.2)} ${f(-r)} ${f(-r * 0.9)}Z`;
    return { prims: [{ d, fill: col, role: "body", hint: { shape: round ? "ellipse" : "round", cx: 0, cy: -r, w: r * 2, h: r * 1.9 } }, ...pattern(d, v.pick("pk", ["border", "band", "stripes"]), v.col("p2", ["#f2c230", "#fbf8ee", "#c9ccd4"]), { x: -r, y: -r * 2, w: r * 2, h: r * 2 }, 2), ellipse(0, -r, r * 0.2, r * 0.2, "#c9ccd4", { role: "metal" })], w: r * 2, h: r * 2, sockets: { grip: { x: 0, y: -r } } };
  },
  bow: (v) => {
    const col = v.main("c", PAL.wood), L = 200;
    return { prims: [{ d: `M0 0Q60 ${-L / 2} 0 ${-L}`, stroke: dark(col, 0.25), sw: 12, role: "wood" }, { d: `M0 0Q60 ${-L / 2} 0 ${-L}`, stroke: col, sw: 8, role: "wood" }, line([[0, 0], [0, -L]], "#e8e0cc", 1.6, { role: "string" }), stick([-30, -L / 2], [70, -L / 2], 4, "#d8b878"), poly([[70, -L / 2 - 7], [86, -L / 2], [70, -L / 2 + 7]], "#8a8d96"), rrect(28, -L / 2 - 14, 10, 28, 3, "#2b2d3a", { role: "handle" })], w: 130, h: L, sockets: { grip: { x: 32, y: -L / 2 } } };
  },
  water_gun: (v) => {
    const col = v.main("c", ["#3aa060", "#f08a2a", "#2f6fb8", "#e05a9a"]);
    return { prims: [rrect(-10, -40, 26, 44, 8, dark(col, 0.1), { role: "handle" }), rrect(-20, -70, 100, 30, 14, col), ...cyl(18, -66, 34, 34, 34, "#8fc8ff", null, { role: "glass" }), rrect(76, -62, 20, 12, 5, "#f2c230")], w: 130, h: 104, sockets: { grip: { x: 2, y: -20 }, tip: { x: 96, y: -56 } } };
  },
  slingshot: (v) => {
    const col = v.main("c", PAL.wood);
    return { prims: [stick([0, 0], [0, -50], 10, col), stick([0, -50], [-24, -96], 9, col), stick([0, -50], [24, -96], 9, col), line([[-24, -92], [0, -70], [24, -92]], v.col("rb", ["#c8323a", "#2b2d3a"]), 3)], w: 64, h: 100, sockets: { grip: { x: 0, y: -24 } } };
  },
  magic_wand: (v, c) => {
    const col = v.main("c", ["#2b2d3a", "#5a3a8a", "#8a5a2b"]), glowing = c.s.glowing ?? false;
    const out: Prim[] = [stick([0, 0], [0, -130], 7, col), stick([0, -110], [0, -130], 8, "#fbf8f0")];
    const star = Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 7 : 17, a = (i / 10) * Math.PI * 2 - Math.PI / 2; return [Math.cos(a) * r, -146 + Math.sin(a) * r] as Pt; });
    if (glowing) out.push({ d: `M-40 -146a40 40 0 1 0 80 0a40 40 0 1 0 -80 0Z`, fill: "#fff4a0", op: 0.3, role: "glow", glow: true, ink: 0 });
    out.push({ ...poly(star, "#f2c230"), glow: glowing, ...(glowing ? { fx: { k: "blink" as const, cx: 0, cy: -146, speed: 6 } } : {}) });
    return { prims: out, w: 40, h: 166, sockets: { grip: { x: 0, y: -24 }, tip: { x: 0, y: -146 } } };
  },
  handcuffs: () => ({ prims: [{ d: "M-30 -30a18 18 0 1 0 0.1 0Z", stroke: "#c9ccd4", sw: 6, role: "metal" }, { d: "M30 -30a18 18 0 1 0 0.1 0Z", stroke: "#c9ccd4", sw: 6, role: "metal" }, line([[-14, -26], [14, -26]], "#8a8d96", 4)], w: 100, h: 50, sockets: { grip: { x: 0, y: -26 } } }),
  crown: (v) => {
    const col = v.main("c", PAL.brass), w = v.n("w", 110, 130), pts = v.i("pts", 3, 5);
    const p: Pt[] = [[-w / 2, 0], [w / 2, 0], [w / 2, -50]];
    for (let i = pts; i >= 0; i--) { const x = -w / 2 + (w * i) / pts; p.push([x, -50]); if (i) p.push([x - w / pts / 2, -24]); }
    const out: Prim[] = [poly(p, col)];
    for (let i = 0; i <= pts; i++) out.push(ellipse(-w / 2 + (w * i) / pts, -54, 6, 6, i % 2 ? "#e83a5a" : "#3a8ae8", { role: "detail" }));
    out.push(rrect(-w / 2, -16, w, 14, 2, dark(col, 0.12), { role: "detail" }));
    return { prims: out, w: w + 12, h: 62, sockets: { wear: { x: 0, y: 0 }, grip: { x: 0, y: -10 } } };
  },
};

export const TOYS: Record<string, Builder> = {
  football: (v) => {
    const r = v.n("r", 28, 34), col = v.main("c", ["#fbf8f0", "#f2c230", "#e8e8ec"]);
    const out: Prim[] = [ellipse(0, -r, r, r, col)];
    const pent = (cx: number, cy: number, s: number): Pt[] => Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; return [cx + Math.cos(a) * s, cy + Math.sin(a) * s]; });
    out.push({ d: [pent(0, -r, r * 0.3), pent(-r * 0.7, -r * 1.4, r * 0.24), pent(r * 0.7, -r * 1.35, r * 0.24), pent(-r * 0.6, -r * 0.35, r * 0.24), pent(r * 0.65, -r * 0.4, r * 0.24)].map((q) => `M${q.map((x) => `${f(x[0])} ${f(x[1])}`).join("L")}Z`).join(""), fill: "#1d1b2e", role: "detail", ink: 0, clip: out[0].d });
    return { prims: out, w: r * 2, h: r * 2, sockets: { grip: { x: 0, y: -r } } };
  },
  cricket_bat: (v) => {
    const col = v.main("c", ["#e8d0a0", "#d8c090", "#f0dcb0"]), grip = v.col("g", ["#2b2d3a", "#c8323a", "#2f6fb8", "#3aa060"]);
    const blade: Prim = { d: "M-20 -70H20V-250Q20 -262 0 -264Q-20 -262 -20 -250Z", fill: col, role: "wood", hint: { shape: "round", cx: 0, cy: -167, w: 40, h: 194, round: 0.3 } };
    return { prims: [rrect(-6, -70, 12, 70, 5, grip, { role: "handle" }), blade, line([[0, -90], [0, -240]], dark(col, 0.15), 3)], w: 44, h: 264, sockets: { grip: { x: 0, y: -24 }, grip2: { x: 0, y: -50 }, tip: { x: 0, y: -264 } } };
  },
  cricket_ball: (v) => {
    const col = v.main("c", ["#c8202a", "#b01c28"]);
    return { prims: [ellipse(0, -16, 16, 16, col), { d: "M-6 -31Q-12 -16 -6 -1M-2 -31Q-8 -16 -2 -1", stroke: "#fbf8f0", sw: 1.5, role: "detail" }], w: 34, h: 32, sockets: { grip: { x: 0, y: -16 } } };
  },
  stumps: (v) => {
    const col = v.main("c", ["#e8d0a0", "#f2c230"]);
    return { prims: [...[-22, 0, 22].map((x) => stick([x, 0], [x, -150], 8, col)), rrect(-26, -158, 24, 6, 3, col), rrect(2, -158, 24, 6, 3, col)], w: 64, h: 160, sockets: { top: { x: 0, y: -158, w: 50 } } };
  },
  kite: (v) => {
    const col = v.main("c", PAL.toy), c2 = v.col("c2", PAL.toy), s = v.n("s", 70, 90);
    const d = `M0 ${f(-s * 2)}L${f(s * 0.8)} ${f(-s)}L0 0L${f(-s * 0.8)} ${f(-s)}Z`;
    const out: Prim[] = [{ d, fill: col, role: "paper", hint: { shape: "poly", cx: 0, cy: -s, w: s * 1.6, h: s * 2 } }, { d: `M0 ${f(-s * 2)}L${f(s * 0.8)} ${f(-s)}L0 ${f(-s)}Z`, fill: c2, role: "paper", ink: 0.4 }, line([[0, -s * 2], [0, 0]], dark(col, 0.3), 2), line([[-s * 0.8, -s], [s * 0.8, -s]], dark(col, 0.3), 2)];
    out.push({ d: `M0 0Q-14 20 0 40Q14 60 0 80`, stroke: c2, sw: 3, role: "string", fx: { k: "sway", cx: 0, cy: 0, amp: 8 } }, line([[0, -s * 0.9], [s * 1.4, s * 0.6]], "#5a5e6e", 1.2, { role: "string" }));
    return { prims: out, w: s * 3, h: s * 2 + 80, sockets: { grip: { x: s * 1.4, y: s * 0.6 }, hang: { x: 0, y: -s } } };
  },
  marbles: (v) => {
    const n = v.i("n", 4, 7), out: Prim[] = [];
    for (let i = 0; i < n; i++) { const x = (i - n / 2) * 15 + v.n(`dx${i}`, -3, 3), c = v.col(`m${i}`, ["#3a8ae8", "#e83a5a", "#3aa060", "#f2c230", "#8fd0ff"]); out.push(ellipse(x, -7, 7, 7, c), ellipse(x - 2, -9, 2, 2, "#ffffff", { ink: 0 })); }
    return { prims: out, w: n * 16, h: 14, sockets: { grip: { x: 0, y: -7 } } };
  },
  lattu: (v, c) => {
    const col = v.main("c", PAL.toy);
    const p: Prim = { ...lathe(0, [[3, -60], [3, -52], [26, -44], [20, -20], [2, 0]], col), ...(c.s.on ? { fx: { k: "sway" as const, cx: 0, cy: 0, amp: 6, speed: 8 } } : {}) };
    return { prims: [p, ...pattern(p.d, "bands", v.col("b2", PAL.toy), { x: -26, y: -52, w: 52, h: 40 }, 2)], w: 56, h: 60, sockets: { grip: { x: 0, y: -40 } } };
  },
  doll: (v) => {
    const dress = v.main("c", PAL.cloth), skin = v.col("sk", ["#f0c8a0", "#c8946a", "#a8744a"]);
    return { prims: [trap(0, 0, 56, 22, 60, dress, { role: "cloth" }), ellipse(0, -76, 18, 18, skin), dome(0, -80, 40, 16, v.col("hair", ["#1d1b2e", "#6a3a1a"]), false), ellipse(-6, -76, 2, 2, "#1d1b2e", { ink: 0 }), ellipse(6, -76, 2, 2, "#1d1b2e", { ink: 0 }), stick([-14, -50], [-26, -30], 6, skin), stick([14, -50], [26, -30], 6, skin)], w: 60, h: 96, sockets: { grip: { x: 0, y: -40 } } };
  },
  balloon: (v, c) => {
    const col = v.main("c", PAL.toy), n = /balloons|বেলুনগুলো|কতগুলো|bunch/i.test(c.words ?? "") ? 3 : 1, out: Prim[] = [];
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 34, y = -200 - (i % 2) * 24, cc = i ? v.col(`b${i}`, PAL.toy) : col; out.push(line([[0, 0], [x, y + 36]], "#5a5e6e", 1.4, { smooth: true, role: "string" }), { ...ellipse(x, y, 26, 34, cc), fx: { k: "sway" as const, cx: 0, cy: 0, amp: 3, phase: i } }, poly([[x - 5, y + 38], [x + 5, y + 38], [x, y + 32]], cc), ellipse(x - 9, y - 12, 5, 8, "#ffffff", { op: 0.8, ink: 0 })); }
    return { prims: out, w: n * 34 + 60, h: 260, sockets: { grip: { x: 0, y: 0 } } };
  },
  toy_car: (v) => {
    const col = v.main("c", PAL.toy);
    return { prims: [rrect(-50, -40, 100, 26, 10, col), { d: "M-26 -40Q-20 -64 6 -64H18Q32 -62 36 -40Z", fill: light(col, 0.1), role: "body" }, rrect(-16, -58, 20, 16, 4, "#bfe2f2", { role: "glass" }), ...wheel(-28, -12, 12, { solid: true, rim: "#c9ccd4" }), ...wheel(28, -12, 12, { solid: true, rim: "#c9ccd4" })], w: 110, h: 66, sockets: { grip: { x: 0, y: -50 } } };
  },
  carrom: (v) => {
    const col = v.main("c", ["#e8d0a0", "#f0dcb0"]), w = 240;
    const out: Prim[] = [...box(0, 0, w, 14, 120, "#5a3a22"), { d: `M${f(-w / 2 + 12)} -14L${f(-w / 2 + 12 + 50)} -50H${f(w / 2 - 12 + 50)}L${f(w / 2 - 12)} -14Z`, fill: col, role: "body" }];
    for (const [x, y] of [[-w / 2 + 22, -18], [w / 2 - 2, -18], [-w / 2 + 70, -46], [w / 2 + 46, -46]] as Pt[]) out.push(ellipse(x, y, 7, 3, "#1d1b2e", { ink: 0 }));
    for (let i = 0; i < 7; i++) out.push(ellipse(10 + Math.cos(i) * 18 + 25, -32 + Math.sin(i) * 6, 5, 2.4, i % 2 ? "#fbf8f0" : "#1d1b2e", { ink: 0.4 }));
    out.push(ellipse(35, -32, 5, 2.4, "#e83a5a", { ink: 0.4 }));
    return { prims: out, w: w + 60, h: 52, sockets: { top: { x: 25, y: -32, w } } };
  },
  ludo: (v) => {
    const w = 140, cols = ["#e83a3a", "#3aa060", "#f2c230", "#2f6fb8"];
    const out: Prim[] = [rrect(-w / 2, -w * 0.4, w, w * 0.4, 2, "#fbf8f0")];
    cols.forEach((c, i) => out.push(rrect(-w / 2 + (i % 2) * (w * 0.62), -w * 0.4 + Math.floor(i / 2) * w * 0.25, w * 0.38, w * 0.15, 1, c, { role: "detail", ink: 0.4 })));
    out.push(...box(w * 0.42, 0, 14, 14, 8, "#fbf8f0"), ellipse(w * 0.42, -7, 2, 2, "#1d1b2e", { ink: 0 }));
    void v;
    return { prims: out, w: w + 30, h: w * 0.4 + 6, sockets: { top: { x: 0, y: -w * 0.4, w } } };
  },
};

export const NATURE: Record<string, Builder> = {
  potted_plant: (v) => {
    const pot = v.main("c", [...PAL.clay, "#fbf8f0", "#3a6ab0"]), kind = v.pick("kind", ["leafy", "tulsi", "cactus", "flower"]), leaf = v.col("lf", PAL.leaf);
    const out: Prim[] = [trap(0, 0, 50, 70, 60, pot), rrect(-38, -66, 76, 12, 4, dark(pot, 0.1), { role: "detail" })];
    if (kind === "cactus") out.push(rrect(-14, -170, 28, 110, 14, "#5a9a4a", { role: "leaf" }), rrect(10, -140, 30, 14, 7, "#5a9a4a", { role: "leaf" }), rrect(26, -160, 14, 34, 7, "#5a9a4a", { role: "leaf" }));
    else for (let i = 0; i < 7; i++) { const a = -150 + i * 20, L = v.n(`l${i}`, 60, 100), x = Math.cos((a * Math.PI) / 180) * L, y = -66 + Math.sin((a * Math.PI) / 180) * L; out.push(line([[0, -66], [x * 0.6, y * 0.9]], dark(leaf, 0.2), 3), { ...ellipse(x * 0.7, y, 16, 9, i % 2 ? leaf : dark(leaf, 0.08), { role: "leaf" }), tf: `rotate(${f(a)} ${f(x * 0.7)} ${f(y)})` }); }
    if (kind === "flower") for (let i = 0; i < 3; i++) out.push(ellipse(-30 + i * 30, -150 + (i % 2) * 20, 12, 12, v.col(`fl${i}`, PAL.flower), { role: "detail" }), ellipse(-30 + i * 30, -150 + (i % 2) * 20, 4, 4, "#f2c230", { ink: 0 }));
    return { prims: out, w: 150, h: 180, sockets: { grip2: { x: 0, y: -30, w: 70 }, top: { x: 0, y: -66, w: 70 } } };
  },
  shapla: (v) => {
    const col = v.main("c", ["#f8a8c8", "#fbf8f0", "#e85a8a"]);
    const out: Prim[] = [ellipse(0, -6, 70, 12, "#3a8a4a", { role: "leaf" })];
    for (let i = 0; i < 7; i++) { const a = -160 + i * 23; out.push({ ...ellipse(Math.cos((a * Math.PI) / 180) * 18, -36 + Math.sin((a * Math.PI) / 180) * 18, 9, 22, i % 2 ? col : light(col, 0.15), { role: "leaf" }), tf: `rotate(${f(a + 90)} ${f(Math.cos((a * Math.PI) / 180) * 18)} ${f(-36 + Math.sin((a * Math.PI) / 180) * 18)})` }); }
    out.push(ellipse(0, -32, 9, 7, "#f2c230"));
    return { prims: out, w: 140, h: 70, sockets: { grip: { x: 0, y: -10 } } };
  },
  rose: (v) => {
    const col = v.main("c", ["#d8203a", "#f8a8c8", "#f2c230", "#fbf8f0"]);
    return { prims: [stick([0, 0], [0, -110], 5, "#3a8a3a", { role: "leaf" }), { ...ellipse(12, -60, 14, 7, "#3a9a4a", { role: "leaf" }), tf: "rotate(-30 12 -60)" }, ellipse(0, -124, 18, 18, col), { d: "M-8 -128q8 -10 16 0q-8 10 -16 0M-12 -118q12 6 24 0", stroke: dark(col, 0.3), sw: 2.5, role: "detail" }], w: 44, h: 144, sockets: { grip: { x: 0, y: -40 } } };
  },
  garland: (v) => {
    const col = v.main("c", ["#f08a1a", "#f2c230", "#fbf8f0", "#d8203a"]), c2 = v.col("c2", ["#f2c230", "#d8203a", "#fbf8f0"]), r = 80, out: Prim[] = [];
    for (let i = 0; i < 16; i++) { const a = Math.PI * (i / 15), x = -Math.cos(a) * r * 0.62, y = -r * 1.4 + Math.sin(a) * r * 1.35; out.push(ellipse(x, y, 11, 10, i % 4 === 0 ? c2 : col, { role: "leaf" })); }
    out.push(ellipse(0, -r * 0.05, 14, 14, c2, { role: "leaf" }));
    return { prims: out, w: r * 1.6, h: r * 1.5, sockets: { wear: { x: 0, y: -r * 1.4 }, grip: { x: -r * 0.62, y: -r * 1.4 } } };
  },
  firewood: (v) => {
    const col = v.main("c", PAL.wood), n = v.i("n", 5, 8), out: Prim[] = [];
    for (let i = 0; i < n; i++) { const y = -10 - (i % 3) * 18 - Math.floor(i / 3) * 6, x = (i % 3 - 1) * 8; out.push(stick([-70 + x, y], [70 + x, y - (i % 2) * 6], 17, i % 2 ? col : dark(col, 0.1)), ellipse(70 + x, y - (i % 2) * 6, 8.5, 8.5, light(col, 0.2), { role: "wood" })); }
    out.push(line([[-30, -64], [-30, 4]], "#8a6a3a", 4), line([[30, -64], [30, 4]], "#8a6a3a", 4));
    return { prims: out, w: 170, h: 70, sockets: { head: { x: 0, y: 0 }, grip2: { x: 0, y: -30, w: 140 }, shoulder: { x: 0, y: -30 } } };
  },
  rock: (v) => {
    const col = v.main("c", ["#8a8a84", "#9a9488", "#7a7a76", "#a8a090"]), w = v.n("w", 80, 160), h = w * v.n("hk", 0.5, 0.8), p: Pt[] = [];
    for (let i = 0; i <= 8; i++) { const a = Math.PI + (i / 8) * Math.PI; p.push([Math.cos(a) * w / 2 * v.n(`r${i}`, 0.85, 1.05), Math.min(0, Math.sin(a) * h * v.n(`q${i}`, 0.85, 1.1))]); }
    return { prims: [{ d: smoothD(p) + "Z", fill: col, role: "body", hint: { shape: "dome", cx: 0, cy: -h / 2, w, h } }, line([[-w * 0.2, -h * 0.6], [-w * 0.05, -h * 0.45]], dark(col, 0.2), 3)], w, h: h * 1.1, sockets: { seat: { x: 0, y: -h * 0.9 }, top: { x: 0, y: -h, w: w * 0.6 }, grip2: { x: 0, y: -h / 2, w } } };
  },
  haystack: (v) => {
    const col = v.main("c", ["#e8c060", "#d8b050", "#f0d070"]), w = v.n("w", 260, 340), h = w * 1.05;
    const d = `M${f(-w / 2)} 0Q${f(-w / 2)} ${f(-h * 0.7)} 0 ${f(-h)}Q${f(w / 2)} ${f(-h * 0.7)} ${f(w / 2)} 0Z`;
    return { prims: [{ d, fill: col, role: "body", hint: { shape: "dome", cx: 0, cy: -h / 2, w, h } }, { d: Array.from({ length: 9 }, (_, i) => `M${f(-w * 0.4 + i * w * 0.1)} ${f(-h * 0.1)}l${f(6 - (i % 3) * 4)} ${f(-h * 0.25)}`).join(""), stroke: dark(col, 0.2), sw: 2.5, role: "detail" }, stick([0, -h], [0, -h - 40], 8, "#8a6a3a")], w, h: h + 40, sockets: { hide: { x: 0, y: -h / 2, w, h } } };
  },
  paddy_bundle: (v) => {
    const col = v.main("c", ["#e0c050", "#d8b848", "#c8d050"]);
    return { prims: [{ d: Array.from({ length: 12 }, (_, i) => `M${f(-4 + i * 0.7)} -40L${f(-30 + i * 5)} 0M${f(-4 + i * 0.7)} -40Q${f(-20 + i * 4)} -90 ${f(-40 + i * 7)} -110`).join(""), stroke: col, sw: 3, role: "leaf" }, rrect(-8, -50, 16, 14, 4, "#8a6a3a", { role: "string" }), ...Array.from({ length: 6 }, (_, i) => ellipse(-36 + i * 13, -108 + (i % 2) * 6, 4, 7, "#c8a030", { ink: 0.3 }))], w: 110, h: 118, sockets: { grip: { x: 0, y: -44 }, head: { x: 0, y: 0 } } };
  },
  banana_leaf: (v) => {
    const col = v.main("c", PAL.leaf), w = v.n("w", 150, 190);
    return { prims: [{ d: `M${f(-w / 2)} -6Q0 -60 ${f(w / 2)} -10Q0 20 ${f(-w / 2)} -6Z`, fill: col, role: "leaf", hint: { shape: "lens", cx: 0, cy: -14, w, h: 50 } }, line([[-w / 2, -6], [w / 2, -10]], light(col, 0.2), 3), { d: Array.from({ length: 6 }, (_, i) => `M${f(-w * 0.35 + i * w * 0.14)} -8l10 -20M${f(-w * 0.35 + i * w * 0.14)} -8l10 14`).join(""), stroke: dark(col, 0.15), sw: 1.5, role: "detail" }], w, h: 50, sockets: { top: { x: 0, y: -12, w: w * 0.8 } } };
  },
  log: (v) => {
    const col = v.main("c", PAL.wood), w = v.n("w", 220, 300);
    return { prims: [stick([-w / 2 + 20, -24], [w / 2 - 20, -24], 48, col), ellipse(w / 2 - 20, -24, 18, 24, light(col, 0.25), { role: "wood" }), { d: `M${f(w / 2 - 28)} -24a8 12 0 1 0 16 0a8 12 0 1 0 -16 0`, stroke: dark(col, 0.2), sw: 2, role: "detail" }], w, h: 48, sockets: { seat: { x: 0, y: -44 }, grip2: { x: 0, y: -24, w } } };
  },
};

export const RELIGIOUS: Record<string, Builder> = {
  tasbih: (v) => {
    const col = v.main("c", ["#6b2f3a", "#3a2a1a", "#2a5a4a", "#c8a060"]), out: Prim[] = [];
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; out.push(ellipse(Math.cos(a) * 18, -40 + Math.sin(a) * 22, 4, 4, col, { role: "detail" })); }
    out.push(line([[0, -18], [0, 0]], "#c79a32", 3), ellipse(0, 2, 4, 6, "#c79a32"));
    return { prims: out, w: 50, h: 66, sockets: { grip: { x: 0, y: -62 } } };
  },
  rehal: (v) => {
    const col = v.main("c", [...PAL.wood, ...PAL.darkwood]), cover = v.col("cv", ["#2a5a3a", "#6a1a2a", "#2a2e5a"]);
    // a folding book stand holding a closed book: no writing is ever drawn on it
    return { prims: [poly([[-60, 0], [0, -50], [60, 0], [44, 0], [0, -36], [-44, 0]], col, { role: "wood" }), poly([[-56, -46], [0, -76], [56, -46], [0, -24]], cover, { role: "paper" }), ...pattern("M-56 -46L0 -76L56 -46L0 -24Z", "border", "#d4a63a", { x: -56, y: -76, w: 112, h: 52 })], w: 124, h: 80, sockets: { top: { x: 0, y: -50, w: 100 } } };
  },
};

export const MEDICAL: Record<string, Builder> = {
  stethoscope: () => ({ prims: [{ d: "M-22 -120Q-28 -60 0 -46Q28 -60 22 -120", stroke: "#2b2d3a", sw: 5, role: "detail" }, line([[0, -46], [0, -20]], "#2b2d3a", 4), ellipse(0, -12, 10, 10, "#c9ccd4", { role: "metal" }), ellipse(-22, -122, 4, 4, "#c9ccd4"), ellipse(22, -122, 4, 4, "#c9ccd4")], w: 60, h: 130, sockets: { wear: { x: 0, y: -120 }, grip: { x: 0, y: -12 } } }),
  syringe: () => ({ prims: [line([[0, -100], [0, -116]], "#8a8d96", 2), rrect(-7, -100, 14, 60, 3, "#e6f3f8", { role: "glass" }), rrect(-5, -70, 10, 28, 1, "#8fd0ff", { role: "liquid", ink: 0 }), stick([0, -40], [0, -8], 4, "#c9ccd4"), rrect(-12, -10, 24, 6, 2, "#c9ccd4")], w: 30, h: 116, sockets: { grip: { x: 0, y: -40 }, tip: { x: 0, y: -116 } } }),
  thermometer: () => ({ prims: [stick([0, -6], [0, -80], 9, "#e6f3f8", { role: "glass" }), line([[0, -10], [0, -50]], "#e83a3a", 3), ellipse(0, -6, 6, 6, "#e83a3a")], w: 16, h: 86, sockets: { grip: { x: 0, y: -60 }, tip: { x: 0, y: -2 } } }),
  medicine: (v) => {
    const kind = v.pick("kind", ["bottle", "strip", "box"]), col = v.main("c", ["#c8783a", "#fbf8f0", "#3a6ab0", "#3aa060"]);
    if (kind === "strip") return { prims: [rrect(-40, -26, 80, 26, 3, "#c9ccd4", { role: "metal" }), ...Array.from({ length: 8 }, (_, i) => ellipse(-30 + (i % 4) * 20, -19 + Math.floor(i / 4) * 12, 6, 4, col, { ink: 0.4 }))], w: 84, h: 28, sockets: { grip: { x: 30, y: -13 } } };
    if (kind === "box") return { prims: [...box(0, 0, 60, 40, 20, "#fbf8f0"), rrect(-30, -30, 60, 10, 0, col, { role: "detail", ink: 0.4 }), rrect(-6, -18, 12, 12, 1, "#e83a3a", { ink: 0 })], w: 74, h: 48, sockets: { grip: { x: 0, y: -20 } } };
    return { prims: [...cyl(0, 0, 32, 32, 50, col, null, { role: "glass" }), rrect(-17, -62, 34, 14, 4, "#fbf8f0", { role: "lid" }), rrect(-16, -38, 32, 18, 1, "#fbf8f0", { role: "detail", ink: 0.4 })], w: 36, h: 62, sockets: { grip: { x: 0, y: -25 }, lid: { x: 0, y: -50 } } };
  },
  first_aid: (v) => {
    const col = v.main("c", ["#fbf8f0", "#c8323a", "#3aa060"]), red = col === "#fbf8f0" ? "#d83a3a" : "#fbf8f0";
    // a plus sign, not a red-cross emblem (the emblem is protected)
    return { prims: [...box(0, 0, 110, 80, 30, col, { r: 6 }), bail(-26, 26, -80, 18, "#3a3d48", 6), rrect(-8, -62, 16, 44, 2, red, { ink: 0 }), rrect(-22, -48, 44, 16, 2, red, { ink: 0 })], w: 130, h: 106, sockets: { grip: { x: 0, y: -100 }, lid: { x: 0, y: -80 } } };
  },
};

export const WEARABLES: Record<string, Builder> = {
  gamchha: (v, c) => {
    const col = v.main("c", ["#c8323a", "#2f6fb8", "#3aa060", "#e8a020", "#8a3aa0"]), w = 70, h = 200;
    if (c.s.folded) return { prims: cloth(0, 0, 90, 30, "fold", col), w: 90, h: 30, sockets: { grip: { x: 0, y: -15 }, shoulder: { x: 0, y: -30 } } };
    const out = cloth(0, 0, w, h, "hang", col);
    out.push(...pattern(out[0].d, "checks", "#f4f2ec", { x: -w / 2, y: -h, w, h }, 5));
    return { prims: out, w, h, sockets: { grip: { x: 0, y: -h }, shoulder: { x: 0, y: -h * 0.8 }, hang: { x: 0, y: -h } } };
  },
  towel: (v) => {
    const col = v.main("c", ["#fbf8f0", "#8fc8ff", "#f8c8d8", "#f2c230"]);
    const out = cloth(0, 0, 90, 150, "hang", col, { wave: 3 });
    out.push(...pattern(out[0].d, "band", v.col("b", ["#2f6fb8", "#c8323a", "#3aa060"]), { x: -45, y: -40, w: 90, h: 30 }));
    return { prims: out, w: 90, h: 150, sockets: { grip: { x: 0, y: -150 }, shoulder: { x: 0, y: -120 }, hang: { x: 0, y: -150 } } };
  },
  clothes_line: (v) => {
    const w = v.n("w", 500, 640), n = v.i("n", 3, 5), out: Prim[] = [stick([-w / 2, 0], [-w / 2, -280], 10, "#8a6a3a"), stick([w / 2, 0], [w / 2, -280], 10, "#8a6a3a"), line([[-w / 2, -270], [0, -250], [w / 2, -270]], "#5a5e6e", 2.5, { smooth: true, role: "string" })];
    for (let i = 0; i < n; i++) { const x = -w / 2 + ((i + 0.6) * w) / (n + 0.2), kind = v.pick(`k${i}`, ["sari", "shirt", "gamchha", "lungi"]), col = v.col(`c${i}`, PAL.cloth), y = -262 + Math.abs(x / w) * 16; const ww = kind === "sari" ? 110 : kind === "gamchha" ? 50 : 80, hh = kind === "sari" ? 180 : kind === "shirt" ? 90 : 120; const cl = cloth(x, y + hh, ww, hh, "hang", col, { fx: { k: "sway", cx: x, cy: y, amp: 2, phase: i } }); out.push(...cl); if (kind === "lungi" || kind === "gamchha") out.push(...pattern(cl[0].d, "checks", dark(col, 0.25), { x: x - ww / 2, y, w: ww, h: hh }, 4)); if (kind === "sari") out.push(...pattern(cl[0].d, "border", v.col(`bd${i}`, ["#f2c230", "#c8323a", "#3aa060"]), { x: x - ww / 2, y, w: ww, h: hh })); }
    return { prims: out, w: w + 20, h: 290, sockets: { hang: { x: 0, y: -250 } } };
  },
  clothes_stack: (v) => {
    const out: Prim[] = [], n = v.i("n", 3, 6);
    for (let i = 0; i < n; i++) out.push(rrect(-60 + (i % 2) * 4, -(i + 1) * 16, 120, 16, 6, v.col(`c${i}`, [...PAL.cloth, ...PAL.cotton]), { role: "cloth" }));
    return { prims: out, w: 130, h: n * 16, sockets: { grip2: { x: 0, y: -n * 8, w: 120 }, top: { x: 0, y: -n * 16, w: 120 } } };
  },
  spectacles: (v) => {
    const col = v.main("c", ["#2b2d3a", "#8a5a2b", "#d4a63a"]), round = v.yes("round", 0.5);
    const lens = (x: number) => (round ? ellipse(x, -14, 16, 14, "#e6f3f8", { role: "glass" }) : rrect(x - 17, -28, 34, 26, 6, "#e6f3f8", { role: "glass" }));
    return { prims: [lens(-22), lens(22), { d: "M-6 -16Q0 -22 6 -16", stroke: col, sw: 3, role: "detail" }, { ...lens(-22), fill: undefined, stroke: col, sw: 3.5 }, { ...lens(22), fill: undefined, stroke: col, sw: 3.5 }], w: 80, h: 30, sockets: { wear: { x: 0, y: -14 }, grip: { x: 38, y: -14 } } };
  },
  wristwatch: (v) => {
    const col = v.main("c", ["#2b2d3a", "#8a5a2b", "#c9ccd4", "#d4a63a"]);
    return { prims: [rrect(-8, -50, 16, 50, 4, col, { role: "cloth" }), ellipse(0, -25, 14, 14, "#c9ccd4", { role: "metal" }), ellipse(0, -25, 10, 10, "#fbf8f0"), line([[0, -25], [0, -32]], "#2b2d3a", 2), line([[0, -25], [5, -25]], "#2b2d3a", 2)], w: 30, h: 50, sockets: { wear: { x: 0, y: -25 } } };
  },
  helmet: (v) => {
    const col = v.main("c", ["#c8323a", "#2b2d3a", "#fbf8f0", "#2f6fb8", "#f2c230"]);
    return { prims: [dome(0, -10, 120, 90, col), rrect(-60, -18, 120, 18, 6, dark(col, 0.15)), { d: "M-40 -30Q0 -50 50 -34L48 -16H-40Z", fill: "#3a4a5a", role: "glass", op: 0.95 }], w: 124, h: 100, sockets: { wear: { x: 0, y: 0 }, grip: { x: 0, y: -50 } } };
  },
  bag_jute: (v) => {
    const col = v.main("c", ["#c8a868", "#d8b878", "#a8884a"]), w = 110, h = 100;
    const out: Prim[] = [rrect(-w / 2, -h, w, h, 8, col, { role: "cloth" }), ...pattern(rrectD(-w / 2, -h, w, h, 8), "weave", dark(col, 0.15), { x: -w / 2, y: -h, w, h }, 5), bail(-w * 0.3, w * 0.3, -h, 46, dark(col, 0.2), 7)];
    if (v.yes("print", 0.5)) out.push(...pattern(rrectD(-w * 0.3, -h * 0.75, w * 0.6, h * 0.5, 4), "floral", v.col("pr", ["#c8323a", "#3aa060", "#2f6fb8"]), { x: -w * 0.3, y: -h * 0.75, w: w * 0.6, h: h * 0.5 }));
    return { prims: out, w, h: h + 50, sockets: { grip: { x: 0, y: -h - 50 }, shoulder: { x: 0, y: -h - 46 }, inside: { x: 0, y: -h, w } } };
  },
};
