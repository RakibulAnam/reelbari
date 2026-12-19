import { box, cloth, dome, ellipse, f, glowHalo, knob, legs, line, pattern, rrect, rrectD, slab, stick, textP, trap } from "../geom";
import type { Prim, PropSocket } from "../types";
import { PAL, dark, light } from "../vary";
import type { Builder } from "./vessels";

/**
 * FURNITURE (05 §1a; Seat, Surface and Cabinet recipes of §10a): a seat is legs + seat + optional back and arms;
 * a surface is a slab on legs with optional drawers; a cabinet is a box with doors, drawers and an optional mirror.
 * Each exposes its sit, lie and top sockets at the true heights the rig sits at. Seeded: palette, proportions,
 * leg style, what is draped or stacked on it.
 */
const seatSock = (xs: number[], y: number): Record<string, PropSocket> => Object.fromEntries(xs.map((x, i) => [i ? `seat${i + 1}` : "seat", { x, y }]));
/** a quilt or bedsheet in a kantha-like pattern */
const quilt = (v: Parameters<Builder>[0], key: string) => v.main(key, PAL.cloth);

export const FURNITURE: Record<string, Builder> = {
  khat: (v, c) => {
    const w = v.n("w", 560, 640), h = v.n("h", 130, 160), col = v.main("c", PAL.wood), rope = v.col("rope", ["#d8c090", "#c8b080", "#e0cca0"]);
    const out: Prim[] = [...legs([-w / 2 + 14, w / 2 - 14], -h, 0, 22, dark(col, 0.08), "turned")];
    const frame = rrect(-w / 2, -h - 22, w, 26, 6, col, { role: "wood" });
    out.push(rrect(-w / 2 + 6, -h - 16, w - 12, 16, 3, rope, { role: "cloth" }), ...pattern(rrectD(-w / 2 + 6, -h - 16, w - 12, 16, 3), "weave", dark(rope, 0.25), { x: -w / 2, y: -h - 16, w, h: 16 }, 6), frame);
    const bedding = v.pick("bed", ["kantha", "pillow", "bare", "mat"]);
    if (bedding === "kantha" || bedding === "pillow") out.push(rrect(-w / 2 + 30, -h - 40, w * 0.7, 20, 10, quilt(v, "q"), { role: "cloth" }));
    if (bedding === "pillow") out.push(rrect(w / 2 - 130, -h - 46, 100, 26, 13, "#f4efe2", { role: "cloth" }));
    if (bedding === "mat") out.push(rrect(-w / 2 + 20, -h - 30, w - 40, 10, 4, "#d8b878", { role: "cloth" }));
    if (c.s.open !== undefined || v.yes("net", 0.15)) out.push(...netOver(w, h + 22, 0.6));
    return { prims: out, w: w + 20, h: h + 40, sockets: { ...seatSock([-w * 0.25, 0, w * 0.25], -h - 20), lie: { x: 0, y: -h - 20, w: w - 40 }, top: { x: 0, y: -h - 22, w }, hide: { x: 0, y: -h * 0.5, w, h } } };
  },
  chouki: (v) => {
    const w = v.n("w", 520, 600), h = v.n("h", 110, 140), col = v.main("c", PAL.wood);
    const out: Prim[] = [...legs([-w / 2 + 16, w / 2 - 16], -h, 0, 26, dark(col, 0.1)), ...slab(0, -h, w, 26, 40, col, { role: "wood" })];
    const top = v.pick("on", ["sheet", "mat", "bare"]);
    if (top === "sheet") out.push(rrect(-w / 2 + 10, -h - 34, w - 20, 10, 4, quilt(v, "q"), { role: "cloth" }));
    if (top === "mat") out.push(...pattern(rrectD(-w / 2 + 10, -h - 34, w - 20, 10, 2), "weave", "#a8884a", { x: -w / 2, y: -h - 34, w, h: 10 }, 8), rrect(-w / 2 + 10, -h - 34, w - 20, 10, 2, "#d8b878", { role: "cloth", op: 0.95 }));
    return { prims: out, w: w + 40, h: h + 46, sockets: { ...seatSock([-w * 0.25, 0, w * 0.25], -h - 26), lie: { x: 0, y: -h - 26, w }, top: { x: 0, y: -h - 26, w } } };
  },
  bed: (v, c) => {
    const w = v.n("w", 600, 680), h = v.n("h", 140, 170), col = v.main("c", PAL.darkwood), head = v.n("head", 160, 220);
    const out: Prim[] = [rrect(-w / 2, -h - head, 34, h + head, 8, col, { role: "wood" }), rrect(w / 2 - 28, -h - 70, 28, h + 70, 8, col, { role: "wood" })];
    out.push(rrect(-w / 2 + 20, -h - 10, w - 40, 40, 6, dark(col, 0.12), { role: "wood" }), rrect(-w / 2 + 30, -h - 40, w - 60, 34, 14, "#f4f0e8", { role: "cloth" }), rrect(-w / 2 + 40, -h - 70, 120, 30, 15, "#ffffff", { role: "cloth" }));
    out.push(rrect(-w / 2 + 170, -h - 48, w - 230, 30, 12, quilt(v, "q"), { role: "cloth" }));
    if (v.yes("carve", 0.5)) out.push(dome(-w / 2 + 17, -h - head, 50, 30, col, false, { role: "wood" }));
    if (c.s.open !== undefined || v.yes("net", 0.1)) out.push(...netOver(w, h + 40, 0.5));
    return { prims: out, w, h: h + head + 30, sockets: { ...seatSock([0, w * 0.25], -h - 30), lie: { x: 0, y: -h - 40, w: w - 60 }, top: { x: 0, y: -h - 40, w } } };
  },
  mosquito_net: (v, c) => {
    const w = v.n("w", 560, 640), h = v.n("h", 300, 360), open = c.s.open ?? 0;
    return { prims: netOver(w, 0, 1 - open * 0.5, h), w: w + 20, h, sockets: { hang: { x: 0, y: -h }, inside: { x: 0, y: -h / 2, w, h } } };
  },
  plastic_chair: (v, c) => {
    const col = v.main("c", ["#d8383a", "#2f6fb8", "#f0f0ec", "#3aa060", "#f2c230", "#5a5e6a"]), h = v.n("h", 290, 320), sh = h * 0.45, stack = c.s.folded ? 1 : v.yes("stack", 0.12) ? 3 : 1;
    const out: Prim[] = [];
    for (let i = stack - 1; i >= 0; i--) {
      const dy = -i * 22, cc = i ? dark(col, 0.06) : col;
      out.push(stick([-56, -sh + 4 + dy], [-72, dy], 12, dark(cc, 0.1), { role: "body" }), stick([56, -sh + 4 + dy], [72, dy], 12, dark(cc, 0.1), { role: "body" }));
      out.push({ d: `M-62 ${f(-h + dy)}Q0 ${f(-h - 18 + dy)} 62 ${f(-h + dy)}L56 ${f(-sh - 10 + dy)}H-56Z`, fill: cc, role: "body", hint: { shape: "trapezoid", cx: 0, cy: (-h - sh) / 2 + dy, w: 124, h: h - sh, taper: 1.1 } });
      out.push(...pattern(`M-62 ${f(-h + dy)}Q0 ${f(-h - 18 + dy)} 62 ${f(-h + dy)}L56 ${f(-sh - 10 + dy)}H-56Z`, "bands", dark(cc, 0.14), { x: -62, y: -h + dy, w: 124, h: h - sh - 20 }, 3));
      out.push(rrect(-74, -sh - 14 + dy, 148, 22, 9, cc, { role: "body" }), stick([-70, -sh + dy], [-68, -sh - 60 + dy], 9, cc), stick([70, -sh + dy], [68, -sh - 60 + dy], 9, cc));
    }
    return { prims: out, w: 160, h: h + 18 + (stack - 1) * 22, sockets: { seat: { x: 0, y: -sh - 8 }, top: { x: 0, y: -sh - 14, w: 140 } } };
  },
  wood_chair: (v) => {
    const col = v.main("c", PAL.wood), h = v.n("h", 300, 340), sh = h * 0.44, back = v.pick("back", ["slats", "panel", "cane", "spindles"]);
    const out: Prim[] = [...legs([-56, 56], -sh, 0, 14, dark(col, 0.1), v.pick("leg", ["straight", "turned"]) as "straight" | "turned")];
    out.push(rrect(-62, -h, 14, h - sh + 8, 4, col, { role: "wood" }), rrect(48, -h, 14, h - sh + 8, 4, col, { role: "wood" }));
    if (back === "panel") out.push(rrect(-50, -h + 10, 100, 70, 6, col, { role: "wood" }));
    else if (back === "cane") { out.push(rrect(-50, -h + 10, 100, 90, 8, "#d8b878", { role: "cloth" })); out.push(...pattern(rrectD(-50, -h + 10, 100, 90, 8), "weave", "#a8884a", { x: -50, y: -h + 10, w: 100, h: 90 }, 4)); }
    else if (back === "slats") out.push(rrect(-50, -h + 14, 100, 16, 5, col, { role: "wood" }), rrect(-50, -h + 50, 100, 16, 5, col, { role: "wood" }));
    else for (let i = 0; i < 4; i++) out.push(rrect(-38 + i * 24, -h + 14, 8, h - sh - 14, 3, col, { role: "wood" }));
    out.push(...slab(0, -sh, 140, 18, 30, col, { role: "wood" }));
    return { prims: out, w: 160, h: h + 10, sockets: { seat: { x: 0, y: -sh - 10 }, top: { x: 0, y: -sh - 18, w: 130 } } };
  },
  office_chair: (v) => {
    const col = v.main("c", ["#2b2d3a", "#3a4a6a", "#5a2a2a", "#3a3d48"]), h = v.n("h", 360, 420), sh = 150;
    const out: Prim[] = [line([[-60, -6], [60, -6]], "#3a3d48", 8), ellipse(-60, -6, 8, 6, "#1d1b2e"), ellipse(60, -6, 8, 6, "#1d1b2e"), ellipse(0, -6, 8, 6, "#1d1b2e"), stick([0, -10], [0, -sh + 10], 12, "#6a6e76", { role: "metal" })];
    out.push(rrect(-66, -sh - 20, 132, 30, 14, col, { role: "cloth" }), rrect(-56, -h, 112, h - sh - 30, 30, col, { role: "cloth" }), rrect(-80, -sh - 70, 16, 50, 6, dark(col, 0.2)), rrect(64, -sh - 70, 16, 50, 6, dark(col, 0.2)));
    return { prims: out, w: 170, h, sockets: { seat: { x: 0, y: -sh - 12 } } };
  },
  mora: (v) => {
    const col = v.main("c", PAL.cane), h = v.n("h", 120, 150), w = v.n("w", 90, 110);
    const d = `M${f(-w / 2)} 0L${f(-w * 0.22)} ${f(-h * 0.5)}L${f(-w / 2)} ${f(-h)}H${f(w / 2)}L${f(w * 0.22)} ${f(-h * 0.5)}L${f(w / 2)} 0Z`;
    const out: Prim[] = [{ d, fill: col, role: "body", hint: { shape: "rect", cx: 0, cy: -h / 2, w, h } }, ...pattern(d, "weave", dark(col, 0.25), { x: -w / 2, y: -h, w, h }, 4)];
    out.push(ellipse(0, -h, w / 2, 12, light(col, 0.1), { role: "cloth" }));
    if (v.yes("cush", 0.4)) out.push(ellipse(0, -h - 6, w * 0.44, 10, v.col("cc", PAL.cloth), { role: "cloth" }));
    return { prims: out, w, h: h + 14, sockets: { seat: { x: 0, y: -h - 6 }, top: { x: 0, y: -h, w } } };
  },
  piri: (v) => {
    const col = v.main("c", PAL.wood), w = v.n("w", 110, 140), h = v.n("h", 30, 40);
    const out: Prim[] = [...legs([-w * 0.36, w * 0.36], -h + 10, 0, 16, dark(col, 0.15)), ...slab(0, -h + 10, w, 14, 30, col, { role: "wood" })];
    if (v.yes("alpona", 0.4)) out.push(...pattern(rrectD(-w / 2, -h - 4, w, 14, 0), "alpona", "#fbf8ee", { x: -w / 2, y: -h - 4, w, h: 14 }));
    return { prims: out, w: w + 20, h: h + 14, sockets: { seat: { x: 0, y: -h - 2 } } };
  },
  stool: (v) => {
    const mat = v.pick("mat", ["wood", "plastic", "steel"]), col = mat === "wood" ? v.main("c", PAL.wood) : mat === "plastic" ? v.main("c", PAL.plastic) : v.main("c", PAL.steel), h = v.n("h", 150, 190);
    return { prims: [...legs([-36, 36], -h + 10, 0, 12, dark(col, 0.1), "splay"), ellipse(0, -h, 50, 14, col, { role: mat === "wood" ? "wood" : "body" })], w: 110, h: h + 14, sockets: { seat: { x: 0, y: -h - 6 }, top: { x: 0, y: -h, w: 90 } } };
  },
  bench: (v) => {
    const col = v.main("c", [...PAL.wood, ...PAL.paint.slice(0, 2)]), w = v.n("w", 420, 520), h = v.n("h", 140, 165), back = v.yes("back", 0.5);
    const out: Prim[] = [...legs([-w / 2 + 20, -w / 6, w / 6, w / 2 - 20].filter((_, i) => w > 470 || i % 3 === 0), -h, 0, 16, dark(col, 0.12))];
    if (back) out.push(rrect(-w / 2, -h - 120, w, 22, 5, col, { role: "wood" }), rrect(-w / 2 + 10, -h - 120, 14, 120, 4, dark(col, 0.1)), rrect(w / 2 - 24, -h - 120, 14, 120, 4, dark(col, 0.1)));
    out.push(...slab(0, -h, w, 22, 40, col, { role: "wood" }));
    const n = Math.max(2, Math.round(w / 160)), xs = Array.from({ length: n }, (_, i) => -w / 2 + (w / n) * (i + 0.5));
    return { prims: out, w: w + 20, h: h + (back ? 120 : 34), sockets: { ...seatSock(xs, -h - 12), top: { x: 0, y: -h - 22, w } } };
  },
  sofa: (v) => {
    const col = v.main("c", ["#8a3a3a", "#3a5a8a", "#5a7a4a", "#c8a060", "#7a5a8a", "#2a5a5a"]), n = v.i("seats", 2, 3), w = n * 170 + 60, h = 260, sh = 140;
    const out: Prim[] = [...legs([-w / 2 + 20, w / 2 - 20], -24, 0, 12, "#3a2a1a"), rrect(-w / 2 + 20, -h, w - 40, h - sh + 20, 30, dark(col, 0.06), { role: "cloth" }), rrect(-w / 2 + 30, -sh - 20, w - 60, sh - 4, 14, col, { role: "cloth" })];
    for (let i = 0; i < n; i++) out.push(rrect(-w / 2 + 40 + i * ((w - 80) / n), -sh - 30, (w - 80) / n - 6, 40, 16, light(col, 0.06), { role: "cloth" }));
    out.push(rrect(-w / 2, -sh - 70, 50, sh + 50, 22, dark(col, 0.1), { role: "cloth" }), rrect(w / 2 - 50, -sh - 70, 50, sh + 50, 22, dark(col, 0.1), { role: "cloth" }));
    if (v.yes("cush", 0.6)) out.push(rrect(-w / 2 + 60, -sh - 90, 70, 60, 20, v.col("cc", PAL.cloth), { role: "cloth", tf: `rotate(-12 ${f(-w / 2 + 95)} ${f(-sh - 60)})` }));
    const xs = Array.from({ length: n }, (_, i) => -w / 2 + 40 + ((w - 80) / n) * (i + 0.5));
    return { prims: out, w, h, sockets: seatSock(xs, -sh - 20) };
  },
  throne: (v) => {
    const col = v.main("c", ["#d4a63a", "#c8962a"]), cush = v.col("cu", ["#8a1a2a", "#2a3a8a", "#1a6a4a"]), h = 420, sh = 150;
    const out: Prim[] = [...legs([-80, 80], -sh, 0, 20, dark(col, 0.15), "turned"), { d: `M-90 ${-sh}V${-h + 60}Q-90 ${-h} 0 ${-h - 40}Q90 ${-h} 90 ${-h + 60}V${-sh}Z`, fill: col, role: "body", hint: { shape: "round", cx: 0, cy: -(h + sh) / 2, w: 180, h: h - sh, round: 0.4 } }];
    out.push(rrect(-66, -h + 40, 132, h - sh - 60, 20, cush, { role: "cloth" }), ...slab(0, -sh, 200, 24, 40, col), rrect(-80, -sh - 34, 160, 26, 12, cush, { role: "cloth" }), ellipse(0, -h - 20, 14, 14, "#e83a5a", { role: "detail" }));
    return { prims: out, w: 220, h: h + 54, sockets: { seat: { x: 0, y: -sh - 24 } } };
  },
  dining_table: (v) => {
    const col = v.main("c", PAL.wood), w = v.n("w", 460, 560), h = v.n("h", 210, 240), cl = v.yes("cloth", 0.5);
    const out: Prim[] = [...legs([-w / 2 + 24, w / 2 - 24], -h + 10, 0, 18, dark(col, 0.12), v.pick("leg", ["straight", "turned"]) as "straight" | "turned"), ...slab(0, -h + 10, w, 22, 60, col, { role: "wood" })];
    if (cl) { const cc = v.col("tc", ["#f4efe2", "#e8f0f8", "#c8323a", "#2f6fb8"]); out.push(trap(0, -h + 60, w + 20, w, 60, cc, { role: "cloth" })); out.push(...pattern(`M${f(-w / 2 - 10)} ${f(-h + 60)}H${f(w / 2 + 10)}L${f(w / 2)} ${f(-h)}H${f(-w / 2)}Z`, "checks", dark(cc, 0.12), { x: -w / 2 - 10, y: -h, w: w + 20, h: 60 }, 5)); }
    return { prims: out, w: w + 60, h: h + 30, sockets: { top: { x: 0, y: -h - 8, w: w - 20 } } };
  },
  desk: (v) => {
    const col = v.main("c", PAL.wood), w = v.n("w", 340, 400), h = v.n("h", 200, 230), drawers = v.i("drawers", 0, 3);
    const out: Prim[] = [...legs([-w / 2 + 16, w / 2 - 16], -h + 10, 0, 16, dark(col, 0.12))];
    if (drawers) { out.push(...box(w / 2 - 70, -40, 110, h - 50, 0, dark(col, 0.06))); for (let i = 0; i < drawers; i++) out.push(knob(w / 2 - 70, -h + 40 + i * ((h - 60) / drawers) + 20, 6, "#d4a63a")); }
    out.push(...slab(0, -h + 10, w, 20, 50, col, { role: "wood" }));
    const on = v.pick("on", ["books", "lamp", "both", "none"]);
    if (on === "books" || on === "both") for (let i = 0; i < 3; i++) out.push(rrect(-w * 0.38 + i * 4, -h - 18 - i * 16, 110 - i * 8, 16, 2, v.col(`b${i}`, PAL.cover), { role: "paper" }));
    if (on === "lamp" || on === "both") { out.push(line([[w * 0.3, -h - 10], [w * 0.3, -h - 90], [w * 0.2, -h - 120]], "#3a3e44", 6), trap(w * 0.2, -h - 104, 56, 24, 30, v.col("ls", ["#e8b040", "#2f6fb8", "#3aa060"]), { role: "body" }), ...glowHalo(w * 0.2, -h - 94, 80, "#ffe08a", "lit")); }
    return { prims: out, w: w + 50, h: h + 130, sockets: { top: { x: 0, y: -h - 8, w: w - 20 } } };
  },
  almirah: (v, c) => {
    const col = v.main("c", PAL.steelBox), w = v.n("w", 220, 260), h = v.n("h", 440, 500), mirror = v.yes("mirror", 0.6), open = c.s.open ?? 0;
    const out: Prim[] = [...box(0, 0, w, h, 40, col, { r: 6 })];
    if (open > 0.3) {
      out.push(rrect(-w / 2 + 8, -h + 10, w - 16, h - 20, 4, dark(col, 0.45), { role: "detail" }));
      for (let i = 1; i < 4; i++) out.push(rrect(-w / 2 + 8, -h + (h / 4) * i, w - 16, 8, 2, dark(col, 0.2), { role: "detail" }));
      for (let i = 0; i < 4; i++) out.push(rrect(-w / 2 + 16 + i * 46, -h + h / 4 - 40, 40, 32, 4, v.col(`cl${i}`, PAL.cloth), { role: "cloth" }));
      out.push(rrect(-w / 2 - w * 0.42 * open, -h, w * 0.42 * open, h, 4, light(col, 0.05), { role: "body" }), rrect(w / 2, -h, w * 0.42 * open, h, 4, light(col, 0.05), { role: "body" }));
    } else {
      out.push(line([[0, -h + 6], [0, -6]], dark(col, 0.25), 3), rrect(-12, -h * 0.52, 6, 34, 3, "#d8d8dc", { role: "handle" }), rrect(6, -h * 0.52, 6, 34, 3, "#d8d8dc", { role: "handle" }));
      if (mirror) out.push(rrect(18, -h + 40, w / 2 - 34, h * 0.42, 4, "#d8e8f0", { role: "glass" }), line([[30, -h + 70], [50, -h + 100]], "#ffffff", 4));
      if (v.yes("sticker", 0.3)) out.push(rrect(-w / 2 + 20, -h + 50, 50, 60, 2, v.col("st", ["#f2c230", "#e05a9a", "#7fd18a"]), { role: "paper", tf: "rotate(-6)" }));
    }
    return { prims: out, w: w + 30 + w * 0.84 * open, h: h + 14, sockets: { handle: { x: 0, y: -h * 0.5 }, inside: { x: 0, y: -h / 2, w, h }, hide: { x: 0, y: -h / 2, w, h }, top: { x: 0, y: -h, w } } };
  },
  showcase: (v) => {
    const col = v.main("c", PAL.darkwood), w = v.n("w", 300, 360), h = v.n("h", 360, 420);
    const out: Prim[] = [...box(0, 0, w, h, 34, col, { r: 4 }), rrect(-w / 2 + 14, -h + 14, w - 28, h * 0.62, 2, "#cfe4ee", { role: "glass" })];
    const sh = [-h + 14 + h * 0.31, -h + 14 + h * 0.62];
    for (const y of sh) out.push(rrect(-w / 2 + 14, y - 4, w - 28, 6, 1, dark(col, 0.1), { role: "detail" }));
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) { const x = -w / 2 + 40 + i * ((w - 80) / 3), y = sh[r] - 4; const k = v.pick(`o${r}${i}`, ["cup", "plate", "doll", "vase"]); out.push(k === "plate" ? ellipse(x, y - 24, 22, 22, v.col(`oc${r}${i}`, ["#fbf8f0", "#e8c060", "#8fc8ff"]), { role: "detail" }) : k === "vase" ? trap(x, y, 16, 26, 44, v.col(`oc${r}${i}`, PAL.cloth), { role: "detail" }) : k === "doll" ? ellipse(x, y - 22, 12, 22, v.col(`oc${r}${i}`, PAL.toy), { role: "detail" }) : trap(x, y, 16, 24, 22, "#fbf8f0", { role: "detail" })); }
    out.push(line([[-w / 2 + 40, -h + 30], [-w / 2 + 70, -h + 80]], "#ffffff", 4), line([[0, -h * 0.36], [0, -14]], dark(col, 0.3), 3), knob(-12, -h * 0.2, 6, "#d4a63a"), knob(12, -h * 0.2, 6, "#d4a63a"));
    return { prims: out, w: w + 30, h: h + 12, sockets: { top: { x: 0, y: -h, w }, inside: { x: 0, y: -h * 0.6, w, h: h * 0.6 } } };
  },
  bookshelf: (v) => {
    const col = v.main("c", PAL.wood), w = v.n("w", 240, 300), h = v.n("h", 400, 480), rows = v.i("rows", 3, 4);
    const out: Prim[] = [...box(0, 0, w, h, 30, col), rrect(-w / 2 + 12, -h + 12, w - 24, h - 24, 2, dark(col, 0.35), { role: "detail" })];
    const rh = (h - 24) / rows;
    for (let r = 0; r < rows; r++) {
      const base = -12 - r * rh;
      out.push(rrect(-w / 2 + 12, base - 8, w - 24, 8, 1, col, { role: "wood" }));
      let x = -w / 2 + 16;
      for (let i = 0; i < 14 && x < w / 2 - 30; i++) { const bw = v.n(`bw${r}.${i}`, 12, 22), bh = rh * v.n(`bh${r}.${i}`, 0.55, 0.85); if (v.yes(`gap${r}.${i}`, 0.12)) { x += bw; continue; } out.push(rrect(x, base - 8 - bh, bw, bh, 2, v.col(`bc${r}.${i}`, PAL.cover), { role: "paper", ink: 0.6 })); x += bw + 1; }
    }
    return { prims: out, w: w + 20, h: h + 10, sockets: { top: { x: 0, y: -h, w } } };
  },
  dressing_table: (v) => {
    const col = v.main("c", PAL.wood), w = v.n("w", 260, 300), h = 200;
    const out: Prim[] = [...box(0, 0, w, h, 30, col), rrect(-w * 0.32, -h - 260, w * 0.64, 250, 60, col, { role: "wood" }), rrect(-w * 0.28, -h - 245, w * 0.56, 230, 54, "#d8e8f0", { role: "glass" }), line([[-w * 0.12, -h - 200], [w * 0.02, -h - 150]], "#ffffff", 5)];
    for (let i = 0; i < 3; i++) out.push(trap(-w * 0.36 + i * 26, -h, 14, 10, 30 + i * 8, v.col(`bt${i}`, ["#e05a9a", "#f2c230", "#8fc8ff", "#fbf8f0"]), { role: "detail" }));
    out.push(knob(-w * 0.25, -h * 0.5, 6, "#d4a63a"), knob(w * 0.25, -h * 0.5, 6, "#d4a63a"));
    return { prims: out, w: w + 20, h: h + 265, sockets: { top: { x: 0, y: -h, w }, screen: { x: 0, y: -h - 130, w: w * 0.5, h: 230 } } };
  },
  cradle: (v) => {
    const col = v.main("c", [...PAL.wood, ...PAL.cane]), w = v.n("w", 200, 240);
    const out: Prim[] = [line([[-w / 2, -260], [0, -340], [w / 2, -260]], "#8a6a3a", 4), line([[-w / 2, -260], [-w / 2 + 10, -90]], "#8a6a3a", 3), line([[w / 2, -260], [w / 2 - 10, -90]], "#8a6a3a", 3)];
    out.push({ d: `M${f(-w / 2)} -100Q0 -10 ${f(w / 2)} -100Z`, fill: col, role: "body", hint: { shape: "dome", cx: 0, cy: -70, w, h: 60, rot: 180 } }, ...pattern(`M${f(-w / 2)} -100Q0 -10 ${f(w / 2)} -100Z`, "weave", dark(col, 0.25), { x: -w / 2, y: -100, w, h: 50 }, 4), rrect(-w * 0.35, -112, w * 0.7, 18, 9, v.col("q", PAL.cloth), { role: "cloth" }));
    return { prims: out, w: w + 10, h: 340, sockets: { hang: { x: 0, y: -340 }, inside: { x: 0, y: -100, w }, lie: { x: 0, y: -100, w: w * 0.7 } } };
  },
  mat: (v, c) => {
    const kind = v.pick("kind", ["pati", "madur", "kantha"]), col = kind === "kantha" ? v.main("c", PAL.cloth) : v.main("c", kind === "pati" ? ["#d8c890", "#c8b878"] : ["#c89a52", "#d4aa62"]);
    const w = v.n("w", 360, 440);
    if (c.s.folded) return { prims: [rrect(-60, -60, 120, 60, 26, col, { role: "cloth" }), ...pattern(rrectD(-60, -60, 120, 60, 26), kind === "kantha" ? "dots" : "weave", dark(col, 0.2), { x: -60, y: -60, w: 120, h: 60 }, 4)], w: 130, h: 64, sockets: { grip: { x: 0, y: -30 }, shoulder: { x: 0, y: -60 } } as Record<string, PropSocket> };
    const d = `M${f(-w / 2)} 0L${f(-w * 0.44)} -40H${f(w * 0.44)}L${f(w / 2)} 0Z`;
    return { prims: [{ d, fill: col, role: "cloth", hint: { shape: "trapezoid", cx: 0, cy: -20, w, h: 40, taper: 0.88 } }, ...pattern(d, kind === "kantha" ? "floral" : kind === "pati" ? "checks" : "weave", kind === "kantha" ? v.col("p", PAL.cloth) : dark(col, 0.25), { x: -w / 2, y: -40, w, h: 40 }, 6), ...pattern(d, "border", v.col("bd", ["#c8323a", "#2f6fb8", "#3aa060"]), { x: -w / 2, y: -40, w, h: 40 })], w, h: 42, sockets: { ...seatSock([-w * 0.25, w * 0.25], -6), lie: { x: 0, y: -6, w } } };
  },
  jainamaz: (v) => {
    const col = v.main("c", ["#2a6a4a", "#8a1a2a", "#2a3a6a", "#6a4a2a"]), w = 300;
    const d = `M${f(-w / 2)} 0L${f(-w * 0.44)} -46H${f(w * 0.44)}L${f(w / 2)} 0Z`;
    return { prims: [{ d, fill: col, role: "cloth", hint: { shape: "trapezoid", cx: 0, cy: -23, w, h: 46, taper: 0.88 } }, ...pattern(d, "border", "#e8c060", { x: -w / 2, y: -46, w, h: 46 }), { d: `M${f(w * 0.3)} -8L${f(w * 0.36)} -40L${f(w * 0.42)} -8Z`, fill: light(col, 0.15), role: "detail", ink: 0.5 }], w, h: 46, sockets: { seat: { x: -w * 0.1, y: -6 }, lie: { x: 0, y: -6, w } } };
  },
  pillow: (v) => {
    const col = v.main("c", ["#f4efe2", ...PAL.cloth]), w = v.n("w", 110, 140);
    const out: Prim[] = [rrect(-w / 2, -44, w, 44, 22, col, { role: "cloth" })];
    if (v.yes("emb", 0.5)) out.push(...pattern(rrectD(-w / 2, -44, w, 44, 22), v.pick("pk", ["border", "floral"]), v.col("e", ["#c8323a", "#2f6fb8", "#3aa060"]), { x: -w / 2, y: -44, w, h: 44 }));
    return { prims: out, w, h: 44, sockets: { grip: { x: 0, y: -22 }, top: { x: 0, y: -44, w } } };
  },
  quilt: (v, c) => {
    const col = v.main("c", PAL.cloth), w = v.n("w", 140, 170);
    if (c.s.folded === false) return { prims: cloth(0, 0, w * 2, 120, "spread", col), w: w * 2, h: 120 };
    const out = cloth(0, 0, w, 64, "fold", col);
    out.push(...pattern(rrectD(-w / 2, -64, w, 64, 10), "dots", v.col("p", ["#fbf8ee", "#f2c230"]), { x: -w / 2, y: -64, w, h: 64 }, 5));
    return { prims: out, w, h: 64, sockets: { grip2: { x: 0, y: -32, w }, head: { x: 0, y: 0 }, top: { x: 0, y: -64, w } } };
  },
  ceiling_fan: (v, c) => {
    const col = v.main("c", ["#f0ece4", "#c8ccd4", "#8a5a3a", "#3a3d48"]), r = v.n("r", 160, 190), on = c.s.on ?? false;
    const out: Prim[] = [stick([0, -220], [0, -150], 10, "#6a6e76", { role: "metal" }), ellipse(0, -134, 40, 22, col)];
    // blades drawn as seen from below (a circle), squashed into perspective; spinning turns them in their own plane
    const bl = [0, 120, 240].map((a) => { const A = (a * Math.PI) / 180, s = 0.12, t = 0.2; return `M${f(Math.cos(A - s) * 34)} ${f(-130 + Math.sin(A - s) * 34)}L${f(Math.cos(A - t) * r)} ${f(-130 + Math.sin(A - t) * r)}Q${f(Math.cos(A) * r * 1.04)} ${f(-130 + Math.sin(A) * r * 1.04)} ${f(Math.cos(A + t) * r)} ${f(-130 + Math.sin(A + t) * r)}L${f(Math.cos(A + s) * 34)} ${f(-130 + Math.sin(A + s) * 34)}Z`; }).join("");
    const blades: Prim = { d: bl, fill: col, role: "body", tf: "translate(0 -130) scale(1 0.24) translate(0 130)", hint: { shape: "ellipse", cx: 0, cy: -130, w: r * 2, h: r * 0.48 }, ...(on ? { fx: { k: "spin", cx: 0, cy: -130, speed: 40 } } : {}) };
    out.push(blades);
    return { prims: out, w: r * 2.1, h: 230, sockets: { hang: { x: 0, y: -220 } } };
  },
  table_fan: (v, c) => {
    const col = v.main("c", ["#f0ece4", "#3a6ab0", "#3aa060", "#c8ccd4"]), on = c.s.on ?? false;
    const out: Prim[] = [ellipse(0, -8, 50, 12, col), stick([0, -10], [0, -90], 14, col)];
    out.push({ d: [0, 1, 2].map((i) => { const a = (i / 3) * Math.PI * 2; return `M0 -140Q${f(Math.cos(a) * 60)} ${f(-140 + Math.sin(a) * 60 - 20)} ${f(Math.cos(a + 0.5) * 50)} ${f(-140 + Math.sin(a + 0.5) * 50)}Z`; }).join(""), fill: light(col, 0.2), role: "body", ...(on ? { fx: { k: "spin" as const, cx: 0, cy: -140, speed: 50 } } : {}) });
    out.push({ d: `${ellD2(0, -140, 66)}`, stroke: "#6a6e76", sw: 3, role: "metal" }, { d: `M-66 -140H66M0 -206V-74M-46 -186L46 -94M46 -186L-46 -94`, stroke: "#6a6e76", sw: 1.6, role: "metal" }, ellipse(0, -140, 12, 12, col));
    return { prims: out, w: 140, h: 210, sockets: { grip: { x: 0, y: -60 }, top: { x: 0, y: -210 } } };
  },
  wall_clock: (v, c) => {
    const col = v.main("c", ["#8a5a3a", "#2b2d3a", "#f0ece4", "#c83a3a", "#3a6ab0"]), r = v.n("r", 54, 70), round = v.yes("round", 0.7);
    const t = c.text ? parseFloat(c.text) : v.n("time", 1, 12);
    const out: Prim[] = [round ? ellipse(0, -r, r, r, col) : rrect(-r, -r * 2, r * 2, r * 2, r * 0.3, col), ellipse(0, -r, r * 0.82, r * 0.82, "#fbf8f0", { role: "detail" })];
    const ticks: string[] = [];
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ticks.push(`M${f(Math.cos(a) * r * 0.68)} ${f(-r + Math.sin(a) * r * 0.68)}L${f(Math.cos(a) * r * 0.76)} ${f(-r + Math.sin(a) * r * 0.76)}`); }
    out.push({ d: ticks.join(""), stroke: "#2b2d3a", sw: 3, role: "detail" });
    const ha = ((t % 12) / 12) * Math.PI * 2 - Math.PI / 2, ma = ((t % 1) * Math.PI * 2) - Math.PI / 2;
    out.push(line([[0, -r], [Math.cos(ha) * r * 0.42, -r + Math.sin(ha) * r * 0.42]], "#2b2d3a", 5), line([[0, -r], [Math.cos(ma) * r * 0.62, -r + Math.sin(ma) * r * 0.62]], "#2b2d3a", 3));
    if (c.s.broken) out.push(line([[-r * 0.5, -r * 1.5], [-r * 0.1, -r], [r * 0.3, -r * 0.8]], "#5a5e6e", 2));
    return { prims: out, w: r * 2, h: r * 2, sockets: { hang: { x: 0, y: -r * 2 } } };
  },
  calendar: (v, c) => {
    const col = v.main("c", ["#c83a3a", "#2f6fb8", "#3aa060", "#e8b040"]), w = v.n("w", 110, 140), h = w * 1.35;
    const out: Prim[] = [line([[-20, -h - 14], [0, -h - 30], [20, -h - 14]], "#3a3d48", 2), rrect(-w / 2, -h - 14, w, h * 0.42, 3, col, { role: "paper" }), rrect(-w / 2, -h * 0.6, w, h * 0.6, 2, "#fbf8f0", { role: "paper" })];
    const grid: string[] = [];
    for (let i = 1; i < 5; i++) grid.push(`M${f(-w / 2 + 6)} ${f(-h * 0.6 + (h * 0.6 * i) / 5)}H${f(w / 2 - 6)}`);
    for (let i = 1; i < 7; i++) grid.push(`M${f(-w / 2 + (w * i) / 7)} ${f(-h * 0.52)}V${f(-6)}`);
    out.push({ d: grid.join(""), stroke: "#b8bcc8", sw: 1.4, role: "text" }, textP(0, -h * 0.7, w * 0.16, c.text ?? v.pick("m", ["বৈশাখ", "January", "২০২৫", "আষাঢ়", "March"]), "#fbf8f0"));
    return { prims: out, w, h: h + 30, sockets: { hang: { x: 0, y: -h - 30 } } };
  },
  photo_frame: (v, c) => {
    const col = v.main("c", [...PAL.darkwood, "#d4a63a", "#2b2d3a"]), w = v.n("w", 90, 130), h = w * v.n("ar", 1.1, 1.35);
    const out: Prim[] = [rrect(-w / 2, -h, w, h, 4, col, { role: "wood" }), rrect(-w / 2 + 10, -h + 10, w - 20, h - 20, 2, v.col("bg", ["#c8e0f0", "#e8dcc8", "#d8e8d0"]), { role: "detail" })];
    out.push(ellipse(0, -h * 0.6, w * 0.16, w * 0.18, "#c8946a", { role: "detail" }), dome(0, -12, w * 0.5, h * 0.26, v.col("sh", PAL.cloth), false, { role: "detail" }));
    if (c.s.broken) out.push(line([[-w * 0.3, -h * 0.8], [0, -h * 0.5], [-w * 0.1, -h * 0.3], [w * 0.3, -h * 0.2]], "#ffffff", 2.5));
    return { prims: out, w, h, sockets: { hang: { x: 0, y: -h }, grip: { x: 0, y: -h * 0.2 } } };
  },
  mirror: (v, c) => {
    const col = v.main("c", [...PAL.wood, "#d4a63a"]), w = v.n("w", 110, 150), h = w * 1.4, oval = v.yes("oval", 0.5);
    const out: Prim[] = [oval ? ellipse(0, -h / 2, w / 2, h / 2, col) : rrect(-w / 2, -h, w, h, 8, col), oval ? ellipse(0, -h / 2, w / 2 - 10, h / 2 - 10, "#d8e8f0", { role: "glass" }) : rrect(-w / 2 + 10, -h + 10, w - 20, h - 20, 4, "#d8e8f0", { role: "glass" }), line([[-w * 0.2, -h * 0.75], [w * 0.05, -h * 0.5]], "#ffffff", 5)];
    if (c.s.broken) out.push(line([[0, -h * 0.5], [-w * 0.3, -h * 0.8]], "#5a6680", 2), line([[0, -h * 0.5], [w * 0.3, -h * 0.3]], "#5a6680", 2), line([[0, -h * 0.5], [w * 0.1, -h * 0.85]], "#5a6680", 2), line([[0, -h * 0.5], [-w * 0.25, -h * 0.25]], "#5a6680", 2));
    return { prims: out, w, h, sockets: { hang: { x: 0, y: -h }, screen: { x: 0, y: -h / 2, w, h } } };
  },
  tin_trunk: (v, c) => {
    const col = v.main("c", PAL.tin), w = v.n("w", 150, 190), h = v.n("h", 66, 84), open = c.s.open ?? 0;
    const out: Prim[] = [...box(0, 0, w, h, 50, col, { r: 4 })];
    out.push(...pattern(rrectD(-w / 2, -h, w, h, 4), "bands", dark(col, 0.18), { x: -w / 2, y: -h, w, h }, 2), rrect(-w * 0.32, -h, 10, h, 2, "#c9ccd4", { role: "metal" }), rrect(w * 0.32 - 10, -h, 10, h, 2, "#c9ccd4", { role: "metal" }));
    if (v.yes("flower", 0.5)) out.push(...pattern(rrectD(-w * 0.2, -h * 0.85, w * 0.4, h * 0.7, 4), "floral", v.col("fl", ["#e8343a", "#f2c230", "#fbf8ee"]), { x: -w * 0.2, y: -h * 0.85, w: w * 0.4, h: h * 0.7 }));
    if (open > 0.3) out.push(rrect(-w / 2, -h - h * 0.75 * open, w, h * 0.75 * open, 4, dark(col, 0.1), { role: "lid" }), rrect(-w / 2 + 8, -h - 4, w - 16, 10, 2, v.col("in", PAL.cloth), { role: "cloth" }));
    else out.push(rrect(-12, -h + 6, 24, 18, 3, "#d4a63a", { role: "handle" }), line([[-w * 0.5 - 6, -h * 0.5], [-w * 0.5 - 6, -h * 0.5 + 14]], "#6a6e76", 4));
    return { prims: out, w: w + 30, h: h + 20 + h * 0.75 * open, sockets: { grip: { x: 0, y: -h - 10 }, grip2: { x: 0, y: -h / 2, w }, lid: { x: 0, y: -h }, head: { x: 0, y: 0 }, top: { x: 0, y: -h, w }, inside: { x: 0, y: -h, w }, seat: { x: 0, y: -h - 6 } } };
  },
};

/** a mosquito net over a bed: a pale box of mesh from a frame above (open = one side tucked up) */
function netOver(w: number, base: number, op: number, h = 320): Prim[] {
  const top = -base - h + 40, d = `M${f(-w / 2 + 10)} ${f(-base)}L${f(-w / 2 + 30)} ${f(top)}H${f(w / 2 - 30)}L${f(w / 2 - 10)} ${f(-base)}Z`;
  return [
    { d, fill: "#f4f4f8", op: Math.max(0.2, op * 0.4), role: "cloth", ink: 0, hint: { shape: "trapezoid", cx: 0, cy: (top - base) / 2, w, h, taper: 0.9 } },
    { d, stroke: "#9a9cb0", sw: 3, role: "cloth" },
    { d: Array.from({ length: 8 }, (_, i) => `M${f(-w / 2 + 30 + ((w - 60) * i) / 7)} ${f(top)}L${f(-w / 2 + 10 + ((w - 20) * i) / 7)} ${f(-base)}`).join(""), stroke: "#b8bacb", sw: 1.6, role: "cloth", op: 0.9 },
  ];
}
const ellD2 = (cx: number, cy: number, r: number) => `M${f(cx - r)} ${f(cy)}A${f(r)} ${f(r)} 0 1 0 ${f(cx + r)} ${f(cy)}A${f(r)} ${f(r)} 0 1 0 ${f(cx - r)} ${f(cy)}Z`;
