import { bail, box, cyl, ellipse, f, flame, glowHalo, lathe, line, pattern, poly, rrect, rrectD, screen, sheet, stick, textP, trap, wheel } from "../geom";
import type { Prim } from "../types";
import { PAL, dark, light } from "../vary";
import type { Builder, Ctx } from "./vessels";

/**
 * ELECTRONICS (the Device recipe: a body + a screen + buttons + an antenna), LIGHTS (a body + a flame or a glow +
 * a chimney or a shade), PAPER (a sheet + a text slot + a fold) and CONTAINERS carried by hand. Era decides the
 * model where one object changed over time (a CRT before 2005, a rotary dial before 1985); the catalogue's swap
 * table decides which object (a landline before mobile phones).
 */
const ui = (c: Ctx, dflt: "chat" | "video" | "call" | "news") => {
  const t = (c.text ?? "").toLowerCase();
  return /call|ফোন|কল/.test(t) ? "call" : /video|ভিডিও/.test(t) ? "video" : /news|খবর/.test(t) ? "news" : /map|ম্যাপ/.test(t) ? "map" : /game|গেম/.test(t) ? "game" : /code/.test(t) ? "code" : dflt;
};
const isOn = (c: Ctx, d: boolean) => c.s.on ?? d;
const isLit = (c: Ctx) => c.s.lit ?? c.s.on ?? true;

export const DEVICES: Record<string, Builder> = {
  smartphone: (v, c) => {
    const col = v.main("c", ["#20222e", "#2c2f3a", "#e8e8ec", "#3a4a6a", "#8a2a3a", "#c8b0a0"]), w = v.n("w", 34, 40), h = w * 2.05, on = isOn(c, true);
    const out: Prim[] = [rrect(-w / 2, -h, w, h, w * 0.16, col), ...screen(-w / 2 + 3, -h + 4, w - 6, h - 8, ui(c, v.pick("ui", ["chat", "video", "call"])), on).map((p) => (p.role === "screen" && p.fill === "#1c2230" ? { ...p, d: rrectD(-w / 2 + 3, -h + 4, w - 6, h - 8, w * 0.12) } : p))];
    out.push(ellipse(0, -h + 6, 2, 2, "#5a5e6e", { ink: 0 }));
    if (c.s.broken) out.push(line([[-w * 0.3, -h * 0.8], [0, -h * 0.55], [-w * 0.1, -h * 0.4], [w * 0.3, -h * 0.25]], "#ffffff", 1.6), line([[0, -h * 0.55], [w * 0.35, -h * 0.65]], "#ffffff", 1.6));
    return { prims: out, w, h, sockets: { grip: { x: 0, y: -h * 0.3 }, screen: { x: 0, y: -h / 2, w: w - 6, h: h - 8 } } };
  },
  keypad_phone: (v, c) => {
    const col = v.main("c", ["#2c2f3a", "#3a4a6a", "#c9ccd4", "#8a2a3a", "#2f6a8a"]), w = v.n("w", 30, 34), h = w * 2.4, on = isOn(c, true);
    const out: Prim[] = [rrect(-w / 2, -h, w, h, w * 0.3, col), rrect(-w / 2 + 4, -h + 8, w - 8, h * 0.32, 2, on ? "#b8e0a0" : "#4a5a40", { role: "screen", glow: on })];
    const keys: string[] = [];
    for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) keys.push(rrectD(-w / 2 + 4 + k * ((w - 8) / 3) + 1, -h * 0.5 + r * h * 0.11, (w - 8) / 3 - 2, h * 0.08, 2));
    out.push({ d: keys.join(""), fill: light(col, 0.35), role: "detail", ink: 0.4 }, rrect(-w * 0.2, -h * 0.6, w * 0.4, h * 0.07, 3, light(col, 0.2), { role: "detail", ink: 0.4 }));
    return { prims: out, w, h, sockets: { grip: { x: 0, y: -h * 0.3 }, screen: { x: 0, y: -h * 0.8, w: w - 8, h: h * 0.32 } } };
  },
  landline: (v, c) => {
    const old = (c.year ?? 1990) < 1985, col = v.main("c", old ? ["#1d1b2e", "#2b2d3a", "#8a1a1a"] : ["#e8e4dc", "#c83a3a", "#2b2d3a", "#f0e0c0"]);
    const out: Prim[] = [trap(0, 0, 110, 80, 50, col), ...[-1, 1].map((s) => ellipse(s * 40, -62, 18, 10, col)), stick([-40, -66], [40, -66], 14, col)];
    if (old) { out.push(ellipse(0, -26, 22, 16, light(col, 0.2), { role: "detail" })); for (let i = 0; i < 10; i++) { const a = -Math.PI * 0.85 + (i / 9) * Math.PI * 1.7; out.push(ellipse(Math.cos(a) * 14, -26 + Math.sin(a) * 10, 3, 2.5, "#fbf8f0", { ink: 0.3 })); } }
    else { const k: string[] = []; for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) k.push(rrectD(-18 + q * 13, -40 + r * 10, 10, 7, 2)); out.push({ d: k.join(""), fill: light(col, 0.3), role: "detail", ink: 0.4 }); }
    out.push(line([[-56, -20], [-80, 0], [-60, 20], [-90, 30]], "#2b2d3a", 2.5, { smooth: true, role: "string" }));
    return { prims: out, w: 190, h: 76, sockets: { grip: { x: 0, y: -66 }, top: { x: 0, y: -50, w: 80 } } };
  },
  radio: (v, c) => {
    const valve = (c.year ?? 1980) < 1958, col = v.main("c", valve ? PAL.darkwood : ["#3a4a5a", "#8a3a2a", "#2b2d3a", "#c8a060", "#3a6a5a"]);
    if (valve) {
      const d = "M-80 0V-90Q-80 -150 0 -150Q80 -150 80 -90V0Z";
      return { prims: [{ d, fill: col, role: "wood", hint: { shape: "dome", cx: 0, cy: -75, w: 160, h: 150 } }, { d: "M-56 -40V-90Q-56 -124 0 -124Q56 -124 56 -90V-40Z", fill: "#e8d8b0", role: "cloth" }, ...pattern("M-56 -40V-90Q-56 -124 0 -124Q56 -124 56 -90V-40Z", "stripes", dark(col, 0.2), { x: -56, y: -124, w: 112, h: 84 }, 5), rrect(-56, -32, 112, 18, 3, "#f0e0a0", { role: "screen", glow: isOn(c, false) }), ellipse(-40, -12, 7, 7, "#d4a63a"), ellipse(40, -12, 7, 7, "#d4a63a")], w: 170, h: 152, sockets: { top: { x: 0, y: -150, w: 100 }, handle: { x: 40, y: -12 } } };
    }
    const w = v.n("w", 130, 160), h = v.n("h", 80, 96);
    const out: Prim[] = [line([[w * 0.35, -h], [w * 0.55, -h - 90]], "#c9ccd4", 3), ellipse(w * 0.55, -h - 90, 3, 3, "#c9ccd4"), rrect(-w / 2, -h, w, h, 12, col), ellipse(-w * 0.2, -h * 0.5, h * 0.32, h * 0.32, dark(col, 0.25), { role: "detail" })];
    out.push(...pattern(out[3].d, "dots", "#1d1b2e", { x: -w * 0.2 - h * 0.32, y: -h * 0.82, w: h * 0.64, h: h * 0.64 }, 5), rrect(w * 0.08, -h * 0.75, w * 0.34, h * 0.22, 3, "#f0e0a0", { role: "screen", glow: isOn(c, false) }), ellipse(w * 0.18, -h * 0.3, 8, 8, "#c9ccd4"), ellipse(w * 0.36, -h * 0.3, 8, 8, "#c9ccd4"), bail(-w * 0.3, w * 0.3, -h, 20, dark(col, 0.2), 5));
    return { prims: out, w: w + 20, h: h + 94, sockets: { grip: { x: 0, y: -h - 24 }, top: { x: 0, y: -h, w }, handle: { x: w * 0.18, y: -h * 0.3 } } };
  },
  tv: (v, c) => {
    const crt = (c.year ?? 2020) < 2008 || (c.year === undefined ? false : (c.year ?? 0) < 2012 && v.yes("crt", 0.5)) || /\bboxy\b|\bcrt\b|\bold(?:-fashioned)? (?:tv|television|set)|পুরনো|পুরোনো/i.test(c.words ?? ""), on = isOn(c, !/dark|black screen|blank|switched off|cut wire|\bdead\b|কালো পর্দা|বন্ধ/i.test(c.words ?? "")), u = c.s.broken ? "static" : ui(c, v.pick("ui", ["news", "video", "news"]) as "news");
    if (crt) {
      const col = v.main("c", ["#2b2d3a", "#8a6a4a", "#c9c4b8", "#3a3d48"]), w = v.n("w", 180, 220), h = w * 0.8;
      const out: Prim[] = [...box(0, 0, w, h, 70, col, { r: 12 }), ...screen(-w / 2 + 14, -h + 14, w * 0.72, h - 28, u as never, on), ellipse(w * 0.36, -h * 0.7, 9, 9, dark(col, 0.3)), ellipse(w * 0.36, -h * 0.45, 9, 9, dark(col, 0.3))];
      if ((c.year ?? 1990) < 2000) out.unshift(line([[0, -h - 18], [-50, -h - 100]], "#8a8d96", 3), line([[0, -h - 18], [50, -h - 100]], "#8a8d96", 3));
      return { prims: out, w: w + 40, h: h + ((c.year ?? 1990) < 2000 ? 100 : 26), sockets: { screen: { x: -w * 0.14, y: -h / 2, w: w * 0.72, h: h - 28 }, top: { x: 0, y: -h, w } } };
    }
    const w = v.n("w", 260, 340), h = w * 0.58;
    const out: Prim[] = [rrect(-w / 2, -h - 30, w, h, 6, "#1d1b2e"), ...screen(-w / 2 + 6, -h - 24, w - 12, h - 12, u as never, on), trap(0, 0, 90, 24, 30, "#2b2d3a")];
    return { prims: out, w, h: h + 30, sockets: { screen: { x: 0, y: -h / 2 - 30, w: w - 12, h: h - 12 }, hang: { x: 0, y: -h - 30 } } };
  },
  laptop: (v, c) => {
    const col = v.main("c", ["#c9ccd4", "#2b2d3a", "#3a3d48", "#e8e8ec", "#8a8d96"]), w = v.n("w", 150, 180), open = c.s.open ?? 1, on = isOn(c, open > 0.5);
    const out: Prim[] = [{ d: `M${f(-w / 2)} 0H${f(w / 2)}L${f(w * 0.42)} -14H${f(-w * 0.42)}Z`, fill: dark(col, 0.06), role: "body", hint: { shape: "trapezoid", cx: 0, cy: -7, w, h: 14, taper: 0.84 } }];
    if (open > 0.2) {
      const lh = w * 0.62 * open;
      out.push(rrect(-w * 0.42, -14 - lh, w * 0.84, lh, 6, col), ...screen(-w * 0.38, -10 - lh, w * 0.76, lh - 8, ui(c, v.pick("ui", ["chat", "video", "code"]) as "chat"), on));
    } else out.push(rrect(-w * 0.42, -20, w * 0.84, 7, 3, col));
    return { prims: out, w, h: 14 + w * 0.62 * Math.max(open, 0.1), sockets: { screen: { x: 0, y: -14 - w * 0.31 * open, w: w * 0.76, h: w * 0.55 }, grip2: { x: 0, y: -7, w }, handle: { x: 0, y: -10 }, lid: { x: 0, y: -14 } } };
  },
  desktop: (v, c) => {
    const crt = (c.year ?? 2020) < 2006, on = isOn(c, true), col = crt ? "#e0dcd0" : v.main("c", ["#2b2d3a", "#c9ccd4"]);
    const out: Prim[] = [];
    if (crt) out.push(...box(0, -20, 150, 130, 80, col, { r: 10 }), ...screen(-62, -140, 124, 100, ui(c, "chat") === "chat" ? "code" : ui(c, "chat"), on), rrect(-30, -20, 60, 20, 4, dark(col, 0.1)));
    else out.push(rrect(-110, -170, 220, 136, 6, "#1d1b2e"), ...screen(-104, -164, 208, 124, ui(c, v.pick("ui", ["chat", "code", "video"]) as "chat"), on), stick([0, -34], [0, -8], 16, "#5a5e6e"), ellipse(0, -6, 40, 6, "#5a5e6e"));
    out.push(...box(-40, 24, 150, 14, 40, "#e8e8ec").map((p) => ({ ...p, tf: "translate(0 -24)" })), ...box(130, 0, 60, 160, 70, crt ? "#e0dcd0" : "#2b2d3a"));
    return { prims: out, w: 340, h: 180, sockets: { screen: { x: 0, y: -100, w: 200, h: 120 }, handle: { x: -40, y: -14 } } };
  },
  camera: (v, c) => {
    const film = (c.year ?? 2020) < 2004, col = v.main("c", film ? ["#2b2d3a", "#c9ccd4"] : ["#2b2d3a", "#3a3d48", "#c9ccd4", "#c83a3a"]);
    const out: Prim[] = [rrect(-60, -66, 120, 66, 10, col), rrect(-60, -50, 120, 26, 0, film ? "#3a3d48" : dark(col, 0.15), { role: "detail", ink: 0.4 }), ellipse(6, -34, 26, 26, "#5a5e6e", { role: "metal" }), ellipse(6, -34, 17, 17, "#1d2a40", { role: "glass" }), ellipse(0, -40, 5, 5, "#8fc8ff", { ink: 0 }), rrect(-50, -78, 26, 12, 3, dark(col, 0.2))];
    if (film) out.push(rrect(28, -82, 20, 16, 2, "#c9ccd4", { role: "detail" }));
    return { prims: out, w: 124, h: 82, sockets: { grip: { x: 0, y: -34 }, grip2: { x: 0, y: -34, w: 110 }, tip: { x: 6, y: -34, axis: 90 } } };
  },
  cassette_player: (v, c) => {
    const col = v.main("c", ["#2b2d3a", "#c9ccd4", "#8a3a2a", "#3a4a5a"]), w = v.n("w", 200, 240), h = 100;
    const out: Prim[] = [rrect(-w / 2, -h, w, h, 10, col), ellipse(-w * 0.32, -h * 0.5, 32, 32, dark(col, 0.3)), ellipse(w * 0.32, -h * 0.5, 32, 32, dark(col, 0.3)), rrect(-40, -h * 0.75, 80, 46, 4, "#5a5e6e", { role: "glass" })];
    out.push(...pattern(out[1].d, "dots", "#1d1b2e", { x: -w * 0.32 - 32, y: -h * 0.5 - 32, w: 64, h: 64 }, 5), ...pattern(out[2].d, "dots", "#1d1b2e", { x: w * 0.32 - 32, y: -h * 0.5 - 32, w: 64, h: 64 }, 5));
    const spin = isOn(c, false) ? { k: "spin" as const, cx: -16, cy: -h * 0.75 + 23, speed: 30 } : undefined;
    out.push({ ...ellipse(-16, -h * 0.75 + 23, 9, 9, "#fbf8f0"), ...(spin ? { fx: spin } : {}) }, { ...ellipse(16, -h * 0.75 + 23, 9, 9, "#fbf8f0"), ...(spin ? { fx: { ...spin, cx: 16 } } : {}) }, ...Array.from({ length: 5 }, (_, i) => rrect(-40 + i * 17, -h - 8, 14, 10, 2, "#c9ccd4", { role: "detail" })), bail(-w * 0.3, w * 0.3, -h - 6, 24, dark(col, 0.2), 6));
    return { prims: out, w: w + 6, h: h + 36, sockets: { grip: { x: 0, y: -h - 30 }, top: { x: 0, y: -h, w } } };
  },
  microphone: (v) => {
    const col = v.main("c", ["#2b2d3a", "#c9ccd4", "#3a3d48"]);
    return { prims: [rrect(-9, -70, 18, 70, 7, col), ellipse(0, -84, 18, 20, "#8a8d96", { role: "metal" }), ...pattern("M-18 -84a18 20 0 1 0 36 0a18 20 0 1 0 -36 0Z", "checks", "#5a5e6e", { x: -18, y: -104, w: 36, h: 40 }, 4)], w: 40, h: 104, sockets: { grip: { x: 0, y: -24 }, tip: { x: 0, y: -100 } } };
  },
  loudspeaker: (v) => {
    const col = v.main("c", ["#c9ccd4", "#8a8d96", "#e8e4dc"]);
    return { prims: [stick([0, 0], [0, -320], 10, "#8a6a3a"), { d: "M0 -300L80 -340V-250L0 -290Z", fill: col, role: "metal", hint: { shape: "trapezoid", cx: 40, cy: -295, w: 80, h: 90 } }, ellipse(80, -295, 10, 45, dark(col, 0.25)), { d: "M0 -300L-80 -320V-260L0 -286Z", fill: col, role: "metal" }, ellipse(-80, -290, 8, 30, dark(col, 0.25))], w: 190, h: 344, sockets: { top: { x: 0, y: -320 } } };
  },
  headphones: (v) => {
    const col = v.main("c", ["#2b2d3a", "#e8e8ec", "#c83a3a", "#2f6fb8"]);
    return { prims: [{ d: "M-40 -20Q-44 -90 0 -92Q44 -90 40 -20", stroke: col, sw: 9, role: "detail" }, rrect(-54, -40, 24, 42, 10, col), rrect(30, -40, 24, 42, 10, col)], w: 110, h: 96, sockets: { wear: { x: 0, y: -92 }, grip: { x: 0, y: -92 } } };
  },
  remote: (v) => {
    const col = v.main("c", ["#2b2d3a", "#c9ccd4", "#3a3d48"]);
    const k: string[] = [];
    for (let r = 0; r < 4; r++) for (let q = 0; q < 3; q++) k.push(rrectD(-12 + q * 9, -64 + r * 12, 6, 7, 2));
    return { prims: [rrect(-17, -100, 34, 100, 10, col), ellipse(0, -84, 6, 6, "#e04848"), { d: k.join(""), fill: light(col, 0.35), role: "detail", ink: 0.3 }], w: 36, h: 100, sockets: { grip: { x: 0, y: -30 } } };
  },
  calculator: (v) => {
    const col = v.main("c", ["#2b2d3a", "#c9ccd4", "#e8e0cc"]);
    const k: string[] = [];
    for (let r = 0; r < 5; r++) for (let q = 0; q < 4; q++) k.push(rrectD(-26 + q * 13.5, -64 + r * 12, 11, 9, 2));
    return { prims: [rrect(-32, -110, 64, 110, 8, col), rrect(-26, -102, 52, 26, 2, "#b8d0a0", { role: "screen" }), { d: k.join(""), fill: light(col, 0.3), role: "detail", ink: 0.3 }], w: 66, h: 110, sockets: { grip: { x: 0, y: -40 }, screen: { x: 0, y: -89, w: 52, h: 26 } } };
  },
  ring_light: (v, c) => {
    const on = isOn(c, true), r = v.n("r", 56, 70);
    return { prims: [line([[0, 0], [-50, 0]], "#2b2d3a", 5), line([[0, 0], [50, 0]], "#2b2d3a", 5), stick([0, 0], [0, -300], 8, "#2b2d3a", { role: "metal" }), ...glowHalo(0, -300 - r, r * 1.8, "#fffbe8", "on"), { d: `M${f(-r)} ${f(-300 - r)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`, stroke: on ? "#fffbe8" : "#c9ccd4", sw: 14, role: "glow", glow: on }, rrect(-12, -326 - r, 24, 46, 4, "#2b2d3a")], w: r * 2 + 30, h: 300 + r * 2 + 10, sockets: { screen: { x: 0, y: -300 - r }, top: { x: 0, y: -300 - r * 2 } } };
  },
  walkie_talkie: (v) => {
    const col = v.main("c", ["#24252e", "#3a4a3a", "#f2c230"]);
    return { prims: [stick([10, -90], [10, -136], 6, "#24252e"), rrect(-16, -96, 32, 96, 6, col), ...pattern(rrectD(-12, -84, 24, 36, 3), "bands", "#5a5e6e", { x: -12, y: -84, w: 24, h: 36 }, 4), rrect(-10, -40, 20, 14, 2, "#8fd08a", { role: "screen" })], w: 40, h: 136, sockets: { grip: { x: 0, y: -40 }, mouth: { x: 0, y: -70 } } };
  },
  typewriter: (v) => {
    const col = v.main("c", ["#2b2d3a", "#3a5a4a", "#8a2a2a"]);
    const k: string[] = [];
    for (let r = 0; r < 3; r++) for (let q = 0; q < 9; q++) k.push(`M${f(-72 + q * 18 + r * 4)} ${f(-24 - r * 12)}h0.1`);
    return { prims: [...sheet(0, -70, 90, 70, "#fbf8f0", { lines: 3 }), stick([-110, -72], [110, -72], 14, "#3a3d48"), { d: "M-100 0H100L86 -64H-86Z", fill: col, role: "body", hint: { shape: "trapezoid", cx: 0, cy: -32, w: 200, h: 64, taper: 0.86 } }, { d: k.join(""), stroke: "#fbf8f0", sw: 10, role: "detail" }], w: 230, h: 140, sockets: { top: { x: 0, y: -72, w: 180 }, handle: { x: 0, y: -30 } } };
  },
};

export const LIGHTS: Record<string, Builder> = {
  hurricane: (v, c) => {
    const col = v.main("c", ["#c83a3a", "#2f6a4a", "#c9ccd4", "#3a4a6a", "#d4a63a"]), lit = isLit(c);
    const out: Prim[] = [...glowHalo(0, -70, 120, "#ffd27a", "lit"), ...cyl(0, 0, 70, 64, 28, col, null)];
    out.push(lathe(0, [[18, -116], [30, -102], [34, -70], [26, -40], [20, -30]], lit ? "#fff2c4" : "#e4ecf0", { role: "glass", glow: lit }));
    if (lit) out.push(...flame(0, -50, 34, { when: "lit" }));
    out.push({ d: "M-30 -32L-24 -112M30 -32L24 -112M-34 -72H34", stroke: dark(col, 0.25), sw: 3, role: "metal" }, ...cyl(0, -112, 46, 30, 18, col, dark(col, 0.2)), bail(-24, 24, -130, 40, "#3a3d48", 4), stick([30, -12], [42, -12], 6, "#c9ccd4"));
    return { prims: out, w: 100, h: 184, sockets: { grip: { x: 0, y: -178 }, hang: { x: 0, y: -178 }, handle: { x: 42, y: -12 } } };
  },
  kupi: (v, c) => {
    const col = v.main("c", ["#c9ccd4", "#a8aab0", "#d4a63a"]), lit = isLit(c);
    const out: Prim[] = [...glowHalo(0, -60, 70, "#ffd27a", "lit"), lathe(0, [[6, -46], [8, -40], [20, -30], [22, -6], [18, 0]], col), rrect(-4, -54, 8, 10, 2, "#3a3d48", { role: "detail" })];
    if (lit) out.push(...flame(0, -54, 26, { when: "lit" }));
    return { prims: out, w: 50, h: 90, sockets: { grip: { x: 0, y: -18 } } };
  },
  candle: (v, c) => {
    const col = v.main("c", ["#fbf8f0", "#f8e0a0", "#e8343a", "#8fc8ff"]), h = v.n("h", 50, 90) * (1 - (c.s.wear ?? 0) * 0.5), lit = isLit(c);
    const out: Prim[] = [...glowHalo(0, -h - 14, 60, "#ffd27a", "lit"), ellipse(0, -4, 24, 6, "#c9ccd4", { role: "detail" }), rrect(-11, -h, 22, h - 4, 4, col), { d: `M-11 ${f(-h + 6)}q4 10 0 16M6 ${f(-h + 4)}q-3 8 2 14`, stroke: light(col, 0.3), sw: 4, role: "detail" }, line([[0, -h], [0, -h - 8]], "#2b2d3a", 2)];
    if (lit) out.push(...flame(0, -h - 6, 24, { when: "lit" }));
    return { prims: out, w: 50, h: h + 30, sockets: { grip: { x: 0, y: -h * 0.4 } } };
  },
  bulb: (v, c) => {
    const lit = isLit(c), L = v.n("len", 80, 140), col = v.pick("tone", ["#fff3c0", "#fffbe8", "#ffe0a0"]);
    return { prims: [line([[0, -L - 50], [0, -50]], "#2b2d3a", 2.5, { role: "string" }), ...glowHalo(0, -20, 100, col, "lit"), rrect(-8, -54, 16, 16, 3, "#3a3d48"), lathe(0, [[7, -38], [9, -32], [20, -18], [18, -4], [8, 6]], lit ? col : "#e8eef2", { role: "glass", glow: lit }), line([[-4, -32], [-2, -12], [2, -18], [4, -32]], lit ? "#f2a030" : "#8a8d96", 1.6)], w: 44, h: L + 56, sockets: { hang: { x: 0, y: -L - 50 } } };
  },
  tube_light: (v, c) => {
    const lit = isLit(c), w = v.n("w", 200, 260);
    return { prims: [rrect(-w / 2 - 8, -26, w + 16, 14, 4, "#e8e8ec"), ...glowHalo(0, -20, w * 0.6, "#f0fbff", "lit"), rrect(-w / 2, -16, w, 12, 6, lit ? "#f6fdff" : "#dfe6ea", { role: "glass", glow: lit })], w: w + 20, h: 30, sockets: { hang: { x: 0, y: -26 } } };
  },
  prodip: (v, c) => {
    const col = v.main("c", PAL.clay), lit = isLit(c);
    return { prims: [...glowHalo(0, -24, 60, "#ffd27a", "lit"), { d: "M-26 -14Q-24 6 0 6Q24 6 30 -10L44 -16L26 -18Q0 -22 -26 -14Z", fill: col, role: "body", hint: { shape: "dome", cx: 0, cy: -6, w: 70, h: 24, rot: 180 } }, ellipse(0, -15, 24, 4, dark(col, 0.3)), ...(lit ? flame(40, -18, 22, { when: "lit" }) : [])], w: 80, h: 44, sockets: { grip: { x: 0, y: -4 } } };
  },
  desk_lamp: (v, c) => {
    const col = v.main("c", ["#2f6fb8", "#2b2d3a", "#f2c230", "#3aa060", "#e8e8ec"]), lit = isLit(c);
    return { prims: [ellipse(0, -6, 40, 9, col), stick([0, -8], [-24, -110], 7, "#5a5e6e", { role: "metal" }), stick([-24, -110], [30, -150], 7, "#5a5e6e", { role: "metal" }), ...glowHalo(52, -100, 90, "#ffe08a", "lit"), { d: "M14 -168L70 -136L50 -112L4 -150Z", fill: col, role: "body", hint: { shape: "trapezoid", cx: 37, cy: -140, w: 60, h: 50, rot: 30 } }, ellipse(60, -124, 10, 6, lit ? "#fff4c0" : "#e8eef2", { glow: lit, role: "glass" })], w: 150, h: 170, sockets: { top: { x: 0, y: -10 } } };
  },
};

export const PAPER: Record<string, Builder> = {
  book: (v, c) => {
    const col = v.main("c", PAL.cover), w = v.n("w", 76, 96), h = w * 1.32, open = c.s.open ?? 0;
    if (open > 0.4) {
      const out: Prim[] = [rrect(-w - 4, -h * 0.8 - 4, w * 2 + 8, h * 0.8 + 8, 4, col), ...sheet(-w / 2, 0, w, h * 0.8, "#fbf8f0", { lines: 6 }), ...sheet(w / 2, 0, w, h * 0.8, "#fbf8f0", { lines: 6 }), line([[0, -h * 0.8], [0, 0]], "#b8bcc8", 2)];
      return { prims: out, w: w * 2 + 8, h: h * 0.8 + 4, sockets: { grip2: { x: 0, y: -h * 0.4, w: w * 2 }, grip: { x: -w, y: -h * 0.4 }, screen: { x: 0, y: -h * 0.4, w: w * 2, h: h * 0.8 } } };
    }
    const out: Prim[] = [rrect(-w / 2 + 6, -h + 4, w - 4, h - 4, 2, "#fbf8f0", { role: "paper" }), rrect(-w / 2, -h, w - 4, h, 4, col), rrect(-w / 2, -h, 12, h, 3, dark(col, 0.15), { role: "detail" })];
    const deco = v.pick("deco", ["label", "band", "title", "plain"]);
    if (deco === "label") out.push(rrect(-w * 0.25, -h * 0.75, w * 0.6, h * 0.22, 2, "#fbf8f0", { role: "detail" }));
    if (deco === "band") out.push(rrect(-w / 2 + 12, -h * 0.35, w - 16, h * 0.1, 0, v.col("bd", ["#f2c230", "#fbf8f0"]), { role: "detail", ink: 0.4 }));
    if (deco === "title" || c.text) out.push(textP(4, -h * 0.55, Math.max(10, w * 0.16), (c.text ?? v.pick("t", ["গল্প", "কবিতা", "Story", "অংক", "History"])).slice(0, 10), "#fbf8f0"));
    return { prims: out, w, h, sockets: { grip: { x: 0, y: -h * 0.3 }, grip2: { x: 0, y: -h * 0.5, w } } };
  },
  khata: (v, c) => {
    const col = v.main("c", ["#e8b040", "#8fc8ff", "#f8c8d8", "#a8e0a0", "#f4efe2"]), w = 80, h = 108, open = c.s.open ?? 0;
    if (open > 0.4) return { prims: [...sheet(-w / 2, 0, w, h, "#fbf8f0", { lines: 8, ruled: true }), ...sheet(w / 2, 0, w, h, "#fbf8f0", { lines: 6, ruled: true }), line([[0, -h], [0, 0]], "#d8c8b0", 2.5), line([[-w + 12, -h], [-w + 12, 0]], "#e88a8a", 1.5)], w: w * 2, h, sockets: { grip2: { x: 0, y: -h / 2, w: w * 2 }, screen: { x: 0, y: -h / 2, w: w * 2, h } } };
    return { prims: [rrect(-w / 2, -h, w, h, 3, col, { role: "paper" }), rrect(-w * 0.32, -h * 0.7, w * 0.64, h * 0.3, 2, "#fbf8f0", { role: "detail" }), line([[-w * 0.24, -h * 0.6], [w * 0.24, -h * 0.6]], "#8a8d96", 1.5), line([[-w * 0.24, -h * 0.5], [w * 0.14, -h * 0.5]], "#8a8d96", 1.5), ...(c.text ? [textP(0, -h * 0.25, 13, c.text, dark(col, 0.6))] : [])], w, h, sockets: { grip: { x: 0, y: -h * 0.3 } } };
  },
  newspaper: (v, c) => {
    const w = v.n("w", 130, 160), h = w * 1.2, paper = v.main("c", ["#efeadb", "#f4f0e2", "#e8e2d0"]), folded = c.s.folded ?? v.yes("fold", 0.4);
    const hh = folded ? h * 0.55 : h;
    const out: Prim[] = [rrect(-w / 2, -hh, w, hh, 1, paper, { role: "paper" })];
    out.push(textP(0, -hh + 22, Math.min(22, (w * 1.4) / Math.max(5, (c.text ?? "").length || 8)), c.text ?? v.pick("head", ["দৈনিক খবর", "সংবাদ", "The Daily", "সকালের খবর"]), "#1d1b2e"));
    out.push(line([[-w / 2 + 8, -hh + 30], [w / 2 - 8, -hh + 30]], "#1d1b2e", 2), rrect(-w / 2 + 8, -hh + 38, w * 0.45, hh * 0.3, 1, "#9aa8b8", { role: "detail", ink: 0.4 }));
    const segs: string[] = [];
    for (let i = 0; i < Math.floor(hh / 12) - 4; i++) { const y = -hh + 44 + i * 10; if (y > -10) break; segs.push(`M${f(i < 4 ? w * 0.02 : -w / 2 + 8)} ${f(y)}H${f(w / 2 - 8)}`); }
    out.push({ d: segs.join(""), stroke: "#7a7e8a", sw: 2, role: "text" });
    return { prims: out, w, h: hh, sockets: { grip2: { x: 0, y: -hh * 0.6, w }, grip: { x: -w * 0.4, y: -hh * 0.6 }, screen: { x: 0, y: -hh / 2, w, h: hh } } };
  },
  letter: (v, c) => {
    const paper = v.main("c", ["#fbf8f0", "#f4ecd8", "#e8f0f8", "#f8e8f0"]), w = 80, h = 104;
    const out: Prim[] = [...sheet(0, 0, w, h, paper, { lines: 7, ink2: v.col("ink", ["#2f4aa0", "#1d1b2e", "#3a6a3a"]), fold: v.yes("fold", 0.5) })];
    if (c.text) out.push(textP(-w * 0.32, -h + 20, 11, c.text.slice(0, 12), "#2f4aa0", "start", 500));
    return { prims: out, w, h, sockets: { grip: { x: 0, y: -h * 0.2 }, screen: { x: 0, y: -h / 2, w, h } } };
  },
  envelope: (v, c) => {
    const col = v.main("c", ["#f4ecd8", "#fbf8f0", "#e8d8b0", "#f8e0e8"]), w = 110, h = 64, open = c.s.open ?? 0;
    const out: Prim[] = [rrect(-w / 2, -h, w, h, 2, col, { role: "paper" }), { d: `M${f(-w / 2)} 0L0 ${f(-h * 0.45)}L${f(w / 2)} 0`, stroke: dark(col, 0.2), sw: 2, role: "detail" }];
    out.push(open > 0.4 ? poly([[-w / 2, -h], [w / 2, -h], [0, -h - h * 0.5]], dark(col, 0.06), { role: "paper" }) : { d: `M${f(-w / 2)} ${f(-h)}L0 ${f(-h * 0.4)}L${f(w / 2)} ${f(-h)}`, stroke: dark(col, 0.25), sw: 2, role: "detail" });
    out.push(rrect(w * 0.26, -h + 6, 18, 20, 1, v.col("st", ["#c8323a", "#3aa060", "#2f6fb8"]), { role: "detail", ink: 0.4 }));
    if (c.text) out.push(textP(0, -h * 0.25, 10, c.text, "#2f4aa0", "middle", 500));
    return { prims: out, w, h: h + (open > 0.4 ? h * 0.5 : 0), sockets: { grip: { x: -w * 0.3, y: -h * 0.5 } } };
  },
  exam_paper: (v, c) => {
    const w = 96, h = 130, out: Prim[] = [...sheet(0, 0, w, h, "#fbf8f0", { lines: 9, ink2: "#2f4aa0" })];
    const grade = c.text ?? v.pick("mark", ["A+", "৮০", "৩৩", "F", "95"]);
    out.push({ d: `M${f(w * 0.12)} ${f(-h + 8)}a18 14 0 1 0 36 0a18 14 0 1 0 -36 0`, stroke: "#d83a3a", sw: 2.5, role: "detail" }, textP(w * 0.12 + 18, -h + 14, 14, grade, "#d83a3a"), { d: `M${f(-w * 0.3)} ${f(-h * 0.5)}l5 6l10 -12M${f(-w * 0.3)} ${f(-h * 0.3)}l5 6l10 -12`, stroke: "#d83a3a", sw: 2.5, role: "detail" });
    return { prims: out, w, h, sockets: { grip: { x: 0, y: -h * 0.2 }, screen: { x: 0, y: -h / 2, w, h } } };
  },
  slate: (v, c) => {
    const col = v.main("c", PAL.wood), w = 110, h = 80;
    const out: Prim[] = [rrect(-w / 2, -h, w, h, 4, col, { role: "wood" }), rrect(-w / 2 + 8, -h + 8, w - 16, h - 16, 2, "#3a4a48", { role: "body" })];
    if (c.text) out.push(textP(0, -h / 2 + 6, 18, c.text, "#f2f2ea"));
    else out.push({ d: v.pick("chalk", ["M-30 -50h16M-22 -58v16M0 -50h20M0 -42h20", "M-34 -52q10 -10 20 0t20 0M-30 -34h50", "M-30 -40l10 -16l10 16M0 -56v16h14"]), stroke: "#f2f2ea", sw: 3, role: "text" });
    return { prims: out, w, h, sockets: { grip: { x: 0, y: -h * 0.3 }, screen: { x: 0, y: -h / 2, w, h } } };
  },
  blackboard: (v, c) => {
    const w = v.n("w", 260, 320), h = w * 0.62, col = v.main("c", ["#2f4a3a", "#2a3a3a", "#3a3a40"]);
    const out: Prim[] = [stick([-w * 0.4, -h - 20], [-w * 0.5, 0], 9, "#8a6a3a"), stick([w * 0.4, -h - 20], [w * 0.5, 0], 9, "#8a6a3a"), rrect(-w / 2, -h - 60, w, h, 4, "#8a6a3a", { role: "wood" }), rrect(-w / 2 + 10, -h - 50, w - 20, h - 20, 2, col)];
    out.push(textP(0, -h * 0.55 - 40, Math.min(34, w / Math.max(4, (c.text ?? "").length * 0.6 || 6)), c.text ?? v.pick("w", ["অ আ ক খ", "২ + ২ = ৪", "A B C", "আজকের পড়া"]), "#f2f2ea"));
    return { prims: out, w: w + 10, h: h + 60, sockets: { screen: { x: 0, y: -h / 2 - 60, w, h }, top: { x: 0, y: -h - 60 } } };
  },
  file_folder: (v) => {
    const col = v.main("c", ["#e0c36a", "#8fc8ff", "#f8a8a8", "#a8e0a0", "#e8e0cc"]), n = v.i("n", 1, 4), out: Prim[] = [];
    for (let i = n - 1; i >= 0; i--) { const c2 = i ? v.col(`f${i}`, ["#e0c36a", "#8fc8ff", "#f8a8a8", "#e8e0cc"]) : col; out.push(rrect(-50 + i * 3, -70 - i * 8, 100, 70, 3, c2, { role: "paper" }), rrect(-50 + i * 3, -76 - i * 8, 36, 8, 2, c2, { role: "paper" })); }
    out.push(line([[-36, -50], [20, -50]], "#7a6a3a", 2), line([[-36, -38], [10, -38]], "#7a6a3a", 2));
    return { prims: out, w: 110, h: 76 + n * 8, sockets: { grip: { x: 0, y: -30 }, top: { x: 0, y: -70 - n * 8, w: 100 } } };
  },
  taka: (v, c) => {
    // a bundle of notes: plain coloured paper with a band and a number, never a real banknote design
    const col = v.main("c", ["#8fcf8a", "#e8a8c8", "#a8c8e8", "#e8d080"]), n = Math.max(1, Math.round(v.i("n", 2, 6) * (c.s.fill ?? 1))), out: Prim[] = [];
    for (let i = 0; i < n; i++) out.push(rrect(-38 + (i % 2) * 2, -40 - i * 4, 76, 36, 2, i % 2 ? col : light(col, 0.1), { role: "paper", ink: 0.6 }));
    out.push(rrect(-38, -40 - (n - 1) * 4, 76, 36, 2, col, { role: "paper" }), ellipse(0, -22 - (n - 1) * 4, 10, 10, dark(col, 0.15), { role: "detail" }), textP(-24, -12 - (n - 1) * 4, 10, v.pick("val", ["৫০০", "১০০", "১০০০", "৫০"]), dark(col, 0.5)), rrect(-8, -44 - (n - 1) * 4, 16, 44 + (n - 1) * 4, 1, "#fbf8f0", { role: "detail", ink: 0.4 }));
    return { prims: out, w: 80, h: 40 + n * 4, sockets: { grip: { x: 0, y: -20 } } };
  },
  wallet: (v) => {
    const col = v.main("c", ["#5a3a22", "#2b2d3a", "#8a3a2a", "#c8a060"]);
    return { prims: [rrect(-40, -50, 80, 50, 6, col), rrect(-40, -50, 80, 18, 6, dark(col, 0.12), { role: "detail" }), line([[-34, -6], [34, -6]], light(col, 0.2), 1.5), rrect(-30, -58, 40, 12, 1, "#8fcf8a", { role: "paper", ink: 0.5 })], w: 84, h: 60, sockets: { grip: { x: 0, y: -25 } } };
  },
  school_bag: (v) => {
    const col = v.main("c", ["#2f6fb5", "#c8323a", "#3aa060", "#e05a9a", "#f2c230", "#2b2d3a"]), w = 110, h = 140;
    return { prims: [{ d: "M-36 -140Q0 -170 36 -140", stroke: dark(col, 0.25), sw: 8, role: "handle" }, rrect(-w / 2, -h, w, h, 22, col), rrect(-w * 0.36, -h * 0.5, w * 0.72, h * 0.42, 12, dark(col, 0.1), { role: "detail" }), line([[-w * 0.3, -h * 0.5], [w * 0.3, -h * 0.5]], "#f2c230", 3), ellipse(w * 0.28, -h * 0.5, 4, 4, "#c9ccd4")], w, h: h + 24, sockets: { grip: { x: 0, y: -h - 22 }, shoulder: { x: 0, y: -h }, inside: { x: 0, y: -h, w } } };
  },
  pen: (v) => {
    const col = v.main("c", ["#2a4fb0", "#1d1b2e", "#c83a3a", "#3aa060", "#e8e8ec"]);
    return { prims: [rrect(-4, -66, 8, 66, 3, col), poly([[-4, -66], [4, -66], [0, -80]], "#c9ccd4"), rrect(3, -56, 3, 24, 1, "#c9ccd4", { role: "detail", ink: 0.4 })], w: 12, h: 80, sockets: { grip: { x: 0, y: -14 }, tip: { x: 0, y: -80 } } };
  },
  pencil: (v) => {
    const col = v.main("c", ["#f2c230", "#c83a3a", "#2f6fb8", "#3aa060"]);
    return { prims: [rrect(-4, -66, 8, 66, 1, col), rrect(-4, -6, 8, 8, 1, "#e8a0a0", { role: "detail" }), poly([[-4, -66], [4, -66], [0, -82]], "#e8c8a0"), poly([[-1.5, -76], [1.5, -76], [0, -82]], "#2b2d3a")], w: 12, h: 82, sockets: { grip: { x: 0, y: -16 }, tip: { x: 0, y: -82 } } };
  },
  chalk: () => ({ prims: [rrect(-4, -34, 8, 34, 2, "#fbfbf6")], w: 10, h: 34, sockets: { grip: { x: 0, y: -8 }, tip: { x: 0, y: -34 } } }),
  certificate: (v, c) => {
    const w = 140, h = 100, col = v.main("c", ["#fbf3e2", "#f4ecd8"]), out: Prim[] = [rrect(-w / 2, -h, w, h, 2, col, { role: "paper" })];
    out.push({ d: rrectD(-w / 2 + 6, -h + 6, w - 12, h - 12, 2), stroke: v.col("bd", ["#d4a63a", "#2f6fb8", "#3a7a5a"]), sw: 3, role: "detail" }, textP(0, -h + 30, 14, c.text ?? v.pick("t", ["সনদপত্র", "Certificate", "পুরস্কার"]), "#1d1b2e"), line([[-w * 0.3, -h * 0.45], [w * 0.3, -h * 0.45]], "#8a8d96", 1.5), line([[-w * 0.25, -h * 0.33], [w * 0.25, -h * 0.33]], "#8a8d96", 1.5), ellipse(w * 0.3, -18, 12, 12, "#d83a3a"));
    return { prims: out, w, h, sockets: { grip2: { x: 0, y: -h / 2, w }, screen: { x: 0, y: -h / 2, w, h } } };
  },
  map: (v) => {
    const w = 150, h = 110, out: Prim[] = [rrect(-w / 2, -h, w, h, 2, "#f0e8c8", { role: "paper" })];
    out.push(...[0, 1, 2].map((i) => blobP(v.n(`x${i}`, -50, 30), v.n(`y${i}`, -90, -30), v.n(`s${i}`, 14, 26), v.col(`g${i}`, ["#a8d090", "#c8b080", "#90c0a0"]))));
    out.push({ d: `M-60 -20Q-20 -60 10 -40T60 -80`, stroke: "#d83a3a", sw: 2.5, role: "detail" }, { d: "M-50 -110V0M-25 -110V0M0 -110V0M25 -110V0M50 -110V0", stroke: "#d8cca8", sw: 1.5, role: "detail" }, { d: "M54 -86l6 10l-12 0Z", fill: "#d83a3a", role: "detail" });
    return { prims: out, w, h, sockets: { grip2: { x: 0, y: -h / 2, w }, screen: { x: 0, y: -h / 2, w, h } } };
  },
  placard: (v, c) => {
    const col = v.main("c", ["#fbf8f0", "#f2c230", "#fbe0e0", "#e0f0fb"]), w = v.n("w", 190, 230), h = w * 0.62;
    const words = c.text ?? v.pick("t", ["আমাদের দাবি", "ন্যায় চাই", "WE WANT", "স্বাগতম", "জয়"]);
    return { prims: [stick([0, 0], [0, -200], 9, "#8a6a3a"), rrect(-w / 2, -200 - h, w, h, 4, col, { role: "paper" }), textP(0, -200 - h / 2 + 8, Math.min(28, (w * 1.6) / Math.max(4, words.length)), words, v.col("ink", ["#c8323a", "#1d1b2e", "#2f6fb8"]))], w, h: 200 + h, sockets: { grip: { x: 0, y: -70 }, grip2: { x: 0, y: -120 } } };
  },
  banner: (v, c) => {
    const col = v.main("c", ["#c8323a", "#2f6fb8", "#3aa060", "#f2c230", "#fbf8f0"]), w = v.n("w", 360, 460), h = 110;
    const words = c.text ?? v.pick("t", ["শুভ জন্মদিন", "স্বাগতম", "বিজয় মিছিল", "WELCOME", "ঈদ মোবারক"]);
    const ink = lumHex(col) > 0.62 ? "#c8323a" : "#fbf8f0";
    const d = `M${f(-w / 2)} ${f(-300)}Q0 ${f(-290)} ${f(w / 2)} ${f(-300)}V${f(-300 + h)}Q0 ${f(-300 + h + 10)} ${f(-w / 2)} ${f(-300 + h)}Z`;
    return { prims: [stick([-w / 2 - 6, 0], [-w / 2 - 6, -320], 9, "#8a6a3a"), stick([w / 2 + 6, 0], [w / 2 + 6, -320], 9, "#8a6a3a"), { d, fill: col, role: "cloth", hint: { shape: "rect", cx: 0, cy: -300 + h / 2, w, h }, fx: { k: "sway", cx: 0, cy: -300, amp: 1.5 } }, ...pattern(d, "border", ink, { x: -w / 2, y: -300, w, h }), textP(0, -300 + h / 2 + 12, Math.min(44, (w * 1.5) / Math.max(5, words.length)), words, ink)], w: w + 30, h: 320, sockets: { grip: { x: -w / 2 - 6, y: -120 }, grip2: { x: w / 2 + 6, y: -120 } } };
  },
  gift_box: (v, c) => {
    const col = v.main("c", PAL.toy), rib = v.col("rib", ["#f2c230", "#fbf8f0", "#c8323a", "#2f6fb8"]), w = v.n("w", 80, 110), h = w * v.n("hk", 0.6, 0.9), open = c.s.open ?? 0;
    const out: Prim[] = [...box(0, 0, w, h, 40, col), rrect(-8, -h, 16, h, 1, rib, { role: "detail" })];
    if (open > 0.4) out.push(rrect(-w / 2 - 20, -h - 50, w + 10, 22, 3, col, { role: "lid", tf: `rotate(-25 ${f(-w / 2)} ${f(-h)})` }));
    else out.push(rrect(-w / 2 - 4, -h - 14, w + 8, 16, 3, light(col, 0.08), { role: "lid" }), rrect(-8, -h - 14, 16, 16, 1, rib, { role: "detail" }), ellipse(-14, -h - 22, 14, 9, rib, { role: "detail" }), ellipse(14, -h - 22, 14, 9, rib, { role: "detail" }));
    return { prims: out, w: w + 30, h: h + 34, sockets: { grip2: { x: 0, y: -h / 2, w }, top: { x: 0, y: -h - 14, w }, inside: { x: 0, y: -h, w } } };
  },
  delivery_box: (v) => {
    const col = v.main("c", ["#c8a070", "#d8b080", "#b89060"]), w = v.n("w", 110, 150), h = w * v.n("hk", 0.55, 0.8);
    return { prims: [...box(0, 0, w, h, 60, col), rrect(-w / 2, -h - 2, w, 12, 0, "#c8b898", { role: "detail", ink: 0.4 }), rrect(w * 0.1, -h * 0.5, w * 0.3, h * 0.22, 1, "#fbf8f0", { role: "paper", ink: 0.5 }), line([[w * 0.14, -h * 0.42], [w * 0.36, -h * 0.42]], "#5a5e6e", 1.5), { d: `M${f(-w * 0.35)} ${f(-h * 0.3)}l8 -8l8 8M${f(-w * 0.35 + 8)} ${f(-h * 0.38)}v14`, stroke: "#5a4a3a", sw: 2, role: "detail" }], w: w + 30, h: h + 20, sockets: { grip2: { x: 0, y: -h / 2, w }, top: { x: 15, y: -h - 18, w }, head: { x: 0, y: 0 } } };
  },
  shopping_bag: (v) => {
    const kind = v.pick("kind", ["paper", "plastic", "cloth"]), col = kind === "paper" ? v.main("c", ["#c8a070", "#fbf8f0", "#e8343a"]) : kind === "plastic" ? v.main("c", ["#fbf8f0", "#8fc8ff", "#e8343a", "#3aa060"]) : v.main("c", PAL.cloth);
    const w = 90, h = 100, out: Prim[] = [{ d: "M-24 -100Q-24 -140 0 -140Q24 -140 24 -100", stroke: kind === "paper" ? dark(col, 0.3) : col, sw: 6, role: "handle" }, trap(0, 0, w, w * 0.92, h, col, { role: kind === "cloth" ? "cloth" : "paper" })];
    if (v.yes("veg", 0.5)) out.unshift(ellipse(-16, -104, 12, 12, "#7ab040", { role: "content" }), { d: "M8 -96L20 -150L28 -148L18 -96Z", fill: "#e8a030", role: "content" });
    if (kind === "cloth") out.push(...pattern(out[out.length - 1].d, "floral", v.col("p", ["#fbf8ee", "#f2c230"]), { x: -w / 2, y: -h, w, h }));
    return { prims: out, w, h: 152, sockets: { grip: { x: 0, y: -140 }, inside: { x: 0, y: -h, w } } };
  },
  suitcase: (v, c) => {
    const old = (c.year ?? 2020) < 1990 || v.yes("old", 0.25), col = old ? v.main("c", ["#6a4a2a", "#5a3a22", "#8a6a4a"]) : v.main("c", ["#2b2d3a", "#c8323a", "#2f6fb8", "#8a8d96", "#3a7a5a"]), w = v.n("w", 150, 190), h = w * 0.72;
    const out: Prim[] = [rrect(-w / 2, -h, w, h, old ? 8 : 16, col), bail(-24, 24, -h, 22, dark(col, 0.3), 7)];
    if (old) out.push(rrect(-w / 2 + 20, -h, 12, h, 1, "#3a2a1a", { role: "detail" }), rrect(w / 2 - 32, -h, 12, h, 1, "#3a2a1a", { role: "detail" }), rrect(-10, -h + 6, 20, 12, 2, "#d4a63a", { role: "metal" }));
    else out.push(...pattern(rrectD(-w / 2, -h, w, h, 16), "stripes", dark(col, 0.08), { x: -w / 2, y: -h, w, h }, 4), ...wheel(-w * 0.35, 4, 8, { solid: true, rim: "#3a3d48" }), ...wheel(w * 0.35, 4, 8, { solid: true, rim: "#3a3d48" }));
    if (v.yes("tag", 0.3)) out.push(rrect(20, -h - 6, 16, 22, 2, "#f2c230", { role: "paper", tf: "rotate(12 28 -100)" }));
    return { prims: out, w, h: h + 30, sockets: { grip: { x: 0, y: -h - 24 }, top: { x: 0, y: -h, w }, head: { x: 0, y: 0 }, seat: { x: 0, y: -h } } };
  },
  briefcase: (v) => {
    const col = v.main("c", ["#2b2d3a", "#5a3a22", "#3a2a24"]), w = 150, h = 100;
    return { prims: [rrect(-w / 2, -h, w, h, 8, col), line([[-w / 2, -h * 0.7], [w / 2, -h * 0.7]], light(col, 0.15), 2), rrect(-40, -h * 0.76, 12, 12, 2, "#d4a63a", { role: "metal" }), rrect(28, -h * 0.76, 12, 12, 2, "#d4a63a", { role: "metal" }), bail(-22, 22, -h, 18, dark(col, 0.2), 7)], w, h: h + 22, sockets: { grip: { x: 0, y: -h - 18 }, top: { x: 0, y: -h, w } } };
  },
};
/** how light a #rrggbb colour is, 0..1 (picks a readable ink for words on it) */
const lumHex = (c: string) => { const n = parseInt(c.slice(1, 7), 16); return Number.isFinite(n) ? (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 : 0.5; };
const blobP = (x: number, y: number, s: number, col: string): Prim => ({ d: `M${f(x - s)} ${f(y)}Q${f(x - s)} ${f(y - s)} ${f(x)} ${f(y - s * 0.8)}Q${f(x + s * 1.4)} ${f(y - s)} ${f(x + s)} ${f(y + s * 0.4)}Q${f(x)} ${f(y + s)} ${f(x - s)} ${f(y)}Z`, fill: col, role: "detail", ink: 0.5 });
