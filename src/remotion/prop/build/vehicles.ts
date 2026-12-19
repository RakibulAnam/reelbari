import { box, cloth, ellipse, f, line, pattern, rrect, rrectD, smoothD, stick, wheel, type Pt } from "../geom";
import type { Prim } from "../types";
import { PAL, dark } from "../vary";
import type { Builder } from "./vessels";

/**
 * SMALL VEHICLES (05 §7, the Wheeled and Boat recipes): seen from the side, facing right (PropDraw flips them).
 * Each names its ride spots (`ride` the driver's, `seat`/`seat2` the passengers') at the height the rig sits at,
 * and its wheels spin when it moves (state `on`). Rickshaw art is a seeded set of painted panels and hood colours,
 * never a copy of a real artist's panel.
 */
const spin = (c: { s: { on?: boolean } }) => (c.s.on ? 24 : 0);
const art = (v: Parameters<Builder>[0], x: number, y: number, w: number, h: number): Prim[] => {
  const d = rrectD(x, y, w, h, 6), bg = v.col("artbg", ["#f2c230", "#3aa060", "#2f6fb8", "#e8343a", "#fbf8f0"]);
  const motif = v.pick("motif", ["floral", "alpona", "dots", "stripes"]);
  return [{ d, fill: bg, role: "detail", hint: { shape: "rect", cx: x + w / 2, cy: y + h / 2, w, h } }, ...pattern(d, motif, v.col("artfg", ["#e8343a", "#2f6fb8", "#3aa060", "#e05a9a"]), { x, y, w, h }, 4)];
};

export const VEHICLES: Record<string, Builder> = {
  rickshaw: (v, c) => {
    const hood = v.main("c", ["#2a2e3a", "#8a1a2a", "#2a4a8a", "#1a6a4a", "#6a2a6a"]), frame = v.col("fr", ["#2f6fb8", "#3aa060", "#c83a3a", "#f2c230"]), seatC = v.col("seat", PAL.cloth), sp = spin(c), down = c.s.folded ?? false;
    const out: Prim[] = [];
    // frame: rear axle to the front fork, the chain line and the footboard
    out.push(line([[-170, -90], [140, -100], [250, -90]], frame, 8), line([[-60, -110], [150, -240]], frame, 8), line([[150, -240], [250, -90]], frame, 7), line([[240, -300], [250, -90]], "#3a3d48", 7));
    out.push(rrect(-90, -130, 150, 14, 3, "#8a6a3a", { role: "wood" }));
    out.push(...wheel(-170, -80, 80, { spokes: 16, spin: sp }), ...wheel(250, -70, 70, { spokes: 14, spin: sp }));
    // passenger seat and back
    out.push(...box(-170, -180, 170, 70, 40, frame), rrect(-250, -270, 60, 100, 14, seatC, { role: "cloth" }), rrect(-255, -210, 170, 36, 14, seatC, { role: "cloth" }));
    out.push(...art(v, -256, -175, 160, 56));
    // hood: up (a dome of oilcloth on bamboo ribs) or folded back
    if (!down) {
      const hd = "M-300 -190C-312 -420 -240 -484 -130 -484C-50 -484 -28 -420 -30 -250L-62 -250C-64 -320 -110 -352 -170 -352L-248 -352L-262 -190Z";
      out.push({ d: hd, fill: hood, role: "cloth", hint: { shape: "dome", cx: -165, cy: -340, w: 250, h: 280 } }, ...pattern(hd, "bands", v.col("hb", ["#e8343a", "#f2c230", "#fbf8f0", "#3aa060"]), { x: -300, y: -480, w: 260, h: 280 }, 3), { d: "M-60 -440q10 -20 24 -10", stroke: "#f2c230", sw: 6, role: "detail" });
    } else out.push({ d: "M-300 -200Q-310 -270 -240 -270Q-200 -260 -200 -220Z", fill: hood, role: "cloth" });
    // driver's saddle and handlebar; tassels
    out.push(ellipse(150, -250, 30, 10, "#2b2d3a"), line([[210, -300], [270, -310]], "#3a3d48", 8), line([[270, -310], [278, -320]], "#3a3d48", 6));
    for (let i = 0; i < 4; i++) out.push(line([[220 + i * 14, -306], [222 + i * 14, -276]], v.col(`ts${i}`, ["#e8343a", "#f2c230", "#3aa060", "#e05a9a"]), 4, { fx: { k: "sway", cx: 220 + i * 14, cy: -306, amp: 3, phase: i } }));
    return { prims: out, w: 640, h: down ? 330 : 490, sockets: { ride: { x: 150, y: -255 }, seat: { x: -200, y: -215 }, seat2: { x: -130, y: -215 }, handle: { x: 270, y: -310 }, hide: { x: -165, y: -330, w: 240, h: 260 } } };
  },
  cng: (v, c) => {
    const body = v.main("c", ["#2f8a4a", "#2a7a3a", "#3a9a5a"]), sp = spin(c);
    const out: Prim[] = [...wheel(-160, -50, 50, { solid: true, rim: "#c9ccd4", spin: sp }), ...wheel(210, -50, 50, { solid: true, rim: "#c9ccd4", spin: sp })];
    const d = "M-250 -60V-300Q-250 -380 -160 -380H170Q230 -380 250 -300L280 -110Q284 -60 250 -60Z";
    out.push({ d, fill: body, role: "body", hint: { shape: "round", cx: 15, cy: -220, w: 530, h: 320, round: 0.3 } }, { d: "M150 -360Q220 -360 236 -300L254 -200H150Z", fill: "#bfe2f2", role: "glass" });
    out.push(rrect(-230, -330, 360, 200, 8, dark(body, 0.15), { role: "detail" }), ...pattern(rrectD(-230, -330, 360, 200, 8), "checks", "#c9ccd4", { x: -230, y: -330, w: 360, h: 200 }, 6), rrect(-250, -140, 500, 18, 4, dark(body, 0.25), { role: "detail" }), ellipse(262, -150, 14, 14, "#fff4b0", { role: "glass" }), rrect(-120, -120, 70, 14, 3, "#fbf8f0", { role: "detail" }));
    return { prims: out, w: 560, h: 390, sockets: { ride: { x: 150, y: -170 }, seat: { x: -150, y: -170 }, seat2: { x: -60, y: -170 }, hide: { x: 0, y: -220, w: 400, h: 260 } } };
  },
  bicycle: (v, c) => {
    const col = v.main("c", ["#2b2d3a", "#c83a3a", "#2f6fb8", "#3aa060", "#e8e4dc"]), sp = spin(c), basket = v.yes("basket", 0.35), carrier = v.yes("carrier", 0.5);
    const out: Prim[] = [...wheel(-130, -76, 76, { spokes: 16, spin: sp }), ...wheel(140, -76, 76, { spokes: 16, spin: sp })];
    out.push(line([[-130, -76], [-20, -80], [-50, -220], [-130, -76]], col, 7), line([[-20, -80], [110, -210], [-50, -220]], col, 7), line([[110, -210], [140, -76]], col, 6), line([[110, -210], [104, -250], [140, -262]], "#3a3d48", 6), ellipse(-56, -232, 26, 8, "#2b2d3a"), ellipse(-20, -80, 14, 14, "#5a5e6e"));
    if (carrier) out.push(line([[-56, -220], [-150, -160], [-130, -76]], "#5a5e6e", 4), rrect(-170, -166, 90, 8, 2, "#5a5e6e", { role: "metal" }));
    if (basket) out.push(rrect(140, -270, 60, 40, 6, "#c89a52", { role: "body" }), ...pattern(rrectD(140, -270, 60, 40, 6), "weave", "#8a6a32", { x: 140, y: -270, w: 60, h: 40 }, 3));
    if (v.yes("bell", 0.6)) out.push(ellipse(126, -258, 7, 6, "#c9ccd4"));
    return { prims: out, w: 440, h: 280, sockets: { ride: { x: -56, y: -236 }, handle: { x: 132, y: -258 }, seat: { x: -115, y: -170 } } };
  },
  motorbike: (v, c) => {
    const col = v.main("c", ["#c83a3a", "#2b2d3a", "#2f6fb8", "#3a3d48", "#e8e4dc"]), sp = spin(c);
    const out: Prim[] = [...wheel(-150, -70, 70, { solid: false, spokes: 8, rim: "#8a8d96", spin: sp }), ...wheel(170, -70, 70, { spokes: 8, rim: "#8a8d96", spin: sp })];
    out.push(stick([-150, -70], [-20, -130], 12, "#3a3d48"), stick([170, -70], [120, -240], 10, "#8a8d96", { role: "metal" }), rrect(-60, -170, 120, 70, 20, "#5a5e6e"), { d: "M-30 -200Q20 -250 110 -220L100 -180H-30Z", fill: col, role: "body", hint: { shape: "round", cx: 40, cy: -210, w: 140, h: 60, round: 0.5 } }, rrect(-140, -210, 130, 26, 12, "#2b2d3a", { role: "cloth" }), stick([-80, -100], [-220, -120], 14, "#c9ccd4", { role: "metal" }), ellipse(140, -228, 18, 16, "#fff4b0", { role: "glass" }), line([[100, -256], [150, -262]], "#2b2d3a", 7), rrect(140, -110, 50, 14, 6, col));
    return { prims: out, w: 470, h: 270, sockets: { ride: { x: -40, y: -214 }, seat: { x: -110, y: -214 }, handle: { x: 140, y: -260 } } };
  },
  rickshaw_van: (v, c) => {
    const col = v.main("c", PAL.wood), frame = v.col("fr", ["#2f6fb8", "#3aa060", "#c83a3a"]), sp = spin(c);
    const out: Prim[] = [...wheel(-150, -60, 60, { spokes: 12, spin: sp }), ...wheel(260, -66, 66, { spokes: 14, spin: sp }), ...box(-110, -110, 300, 22, 60, col), line([[40, -110], [170, -250], [260, -66]], frame, 7), line([[255, -300], [260, -66]], "#3a3d48", 7), ellipse(170, -260, 28, 9, "#2b2d3a"), line([[225, -300], [285, -308]], "#3a3d48", 8)];
    if (v.yes("load", 0.5)) out.push(...box(-160, -132, 80, 50, 30, v.col("ld", ["#c8a070", "#e8e0cc"])), ...box(-70, -132, 70, 60, 30, v.col("ld2", ["#c8b080", "#d8c090"])));
    return { prims: out, w: 600, h: 320, sockets: { ride: { x: 170, y: -265 }, seat: { x: -190, y: -136 }, seat2: { x: -60, y: -136 }, top: { x: -110, y: -132, w: 280 } } };
  },
  bullock_cart: (v, c) => {
    const col = v.main("c", PAL.wood), sp = spin(c) * 0.4, hood = v.yes("hood", 0.6);
    const out: Prim[] = [stick([60, -150], [380, -170], 12, dark(col, 0.1)), stick([340, -180], [370, -110], 9, col), ...wheel(-20, -110, 110, { spokes: 10, tyre: "#5a3a22", rim: col, hub: "#3a2a1a", spin: sp }), ...box(-40, -170, 340, 26, 70, col)];
    out.push(...[-190, -110, -30, 50, 110].map((x) => stick([x, -196], [x, -230], 7, dark(col, 0.1))));
    if (hood) { const d = "M-200 -196Q-200 -340 -40 -340Q120 -340 120 -196Z"; out.push({ d, fill: v.col("hc", ["#c8a060", "#a88a50", "#d8b878"]), role: "cloth", hint: { shape: "dome", cx: -40, cy: -268, w: 320, h: 144 } }, ...pattern(d, "weave", "#8a6a3a", { x: -200, y: -340, w: 320, h: 144 }, 6)); }
    return { prims: out, w: 620, h: hood ? 345 : 240, sockets: { ride: { x: 120, y: -200 }, seat: { x: -120, y: -200 }, seat2: { x: -40, y: -200 }, top: { x: -40, y: -196, w: 320 } } };
  },
  dingi: (v) => {
    const col = v.main("c", ["#6a4a2a", "#5a3a22", "#7a5a3a", "#3a5a6a"]), L = v.n("len", 520, 640), chhoi = v.yes("chhoi", 0.5);
    const hull = `M${f(-L / 2)} -110Q${f(-L * 0.42)} -40 ${f(-L * 0.25)} -10H${f(L * 0.25)}Q${f(L * 0.42)} -40 ${f(L / 2)} -110Q${f(L * 0.3)} -70 0 -70Q${f(-L * 0.3)} -70 ${f(-L / 2)} -110Z`;
    const out: Prim[] = [{ d: hull, fill: col, role: "wood", hint: { shape: "lens", cx: 0, cy: -60, w: L, h: 100 } }, { d: `M${f(-L * 0.42)} -60Q0 -30 ${f(L * 0.42)} -60`, stroke: dark(col, 0.25), sw: 3, role: "detail" }, { d: `M${f(-L * 0.36)} -38Q0 -14 ${f(L * 0.36)} -38`, stroke: dark(col, 0.25), sw: 3, role: "detail" }];
    if (v.yes("eye", 0.4)) out.push(ellipse(L * 0.4, -86, 8, 6, "#fbf8f0"), ellipse(L * 0.4, -86, 3, 3, "#1d1b2e", { ink: 0 }));
    if (chhoi) { const d = `M${f(-L * 0.2)} -76Q${f(-L * 0.2)} -200 ${f(0)} -200Q${f(L * 0.2)} -200 ${f(L * 0.2)} -76Z`; out.push({ d, fill: v.col("hc", ["#c8a060", "#a88a50"]), role: "cloth", hint: { shape: "dome", cx: 0, cy: -138, w: L * 0.4, h: 124 } }, ...pattern(d, "weave", "#8a6a3a", { x: -L * 0.2, y: -200, w: L * 0.4, h: 124 }, 5)); }
    return { prims: out, w: L, h: chhoi ? 205 : 115, sockets: { ride: { x: -L * 0.36, y: -84 }, seat: { x: L * 0.3, y: -84 }, seat2: { x: -L * 0.05, y: -76 }, hide: { x: 0, y: -138, w: L * 0.4, h: 124 } } };
  },
  push_cart: (v, c) => {
    const col = v.main("c", [...PAL.paint, ...PAL.wood]), sp = spin(c), what = v.pick("goods", ["fruit", "jhalmuri", "veg", "tea"]);
    const out: Prim[] = [stick([150, -150], [260, -110], 9, PAL.wood[0]), ...wheel(-90, -60, 60, { spokes: 10, spin: sp }), ...wheel(90, -60, 60, { spokes: 10, spin: sp }), ...box(0, -110, 300, 70, 40, col), rrect(-150, -190, 300, 10, 2, "#c9ccd4", { role: "metal" })];
    if (what === "fruit" || what === "veg") for (let i = 0; i < 9; i++) out.push(ellipse(-120 + i * 30, -190 - (i % 2) * 14, 16, 15, v.col(`g${i}`, what === "fruit" ? ["#f2c230", "#e0662f", "#7ab040", "#d83a2a"] : ["#7ab040", "#c83a5a", "#5a8a3a", "#e8c040"]), { role: "content" }));
    if (what === "jhalmuri") out.push(...[-90, -30, 30].map((x, i) => rrect(x - 22, -250, 44, 60, 6, i === 1 ? "#e6f3f8" : "#c9ccd4", { role: "glass" })), ellipse(90, -210, 34, 16, "#f2d890", { role: "content" }));
    if (what === "tea") out.push(stick([-130, -190], [-130, -330], 6, "#8a6a3a"), stick([130, -190], [130, -330], 6, "#8a6a3a"), ...cloth(0, -320, 300, 30, "spread", v.col("aw", PAL.cloth)), ellipse(-60, -214, 30, 24, "#c9ccd4"), ...[0, 40, 80].map((x) => rrect(x, -214, 18, 24, 2, "#e6f3f8", { role: "glass" })));
    return { prims: out, w: 430, h: what === "tea" ? 340 : 270, sockets: { handle: { x: 255, y: -112 }, top: { x: 0, y: -190, w: 300 } } };
  },
  wheelbarrow: (v, c) => {
    const col = v.main("c", ["#3a7a5a", "#c83a3a", "#8a8d96", "#f2c230"]);
    return { prims: [stick([-40, -90], [180, -120], 8, "#6a4a2a"), stick([0, -40], [-20, 0], 7, "#3a3d48"), stick([60, -60], [70, 0], 7, "#3a3d48"), { d: "M-130 -150H80L60 -60H-80Z", fill: col, role: "body", hint: { shape: "trapezoid", cx: -25, cy: -105, w: 210, h: 90, taper: 1.5 } }, ...wheel(-110, -40, 40, { spokes: 6, spin: spin(c) })], w: 330, h: 155, sockets: { handle: { x: 175, y: -118 }, inside: { x: -25, y: -150, w: 200 } } };
  },
  car: (v, c) => {
    const col = v.main("c", PAL.vehicle), shape = v.pick("shape", ["sedan", "hatch", "micro"]), sp = spin(c), L = shape === "sedan" ? 760 : shape === "hatch" ? 640 : 700;
    const cab: Pt[] = shape === "micro" ? [[-L / 2 + 10, -150], [-L / 2 + 20, -330], [L * 0.2, -330], [L / 2 - 30, -170]] : shape === "hatch" ? [[-L / 2 + 20, -160], [-L / 2 + 50, -290], [L * 0.1, -300], [L * 0.28, -170]] : [[-L * 0.32, -160], [-L * 0.2, -290], [L * 0.14, -290], [L * 0.3, -170]];
    const out: Prim[] = [{ d: smoothD(cab) + "Z", fill: col, role: "body" }, rrect(-L / 2, -180, L, 110, 40, col)];
    out.push({ d: smoothD(cab.map(([x, y]) => [x * 0.86 + (x < 0 ? 4 : -4), y * 0.9 - 6] as Pt)) + "Z", fill: "#bfe2f2", role: "glass" }, line([[cab[1][0] * 0.4 + cab[2][0] * 0.6, -290], [cab[1][0] * 0.4 + cab[2][0] * 0.6, -170]], col, 10));
    out.push(...wheel(-L * 0.3, -60, 56, { solid: true, rim: "#c9ccd4", spin: sp }), ...wheel(L * 0.3, -60, 56, { solid: true, rim: "#c9ccd4", spin: sp }), ellipse(L / 2 - 16, -150, 14, 12, "#fff4b0", { role: "glass" }), rrect(-L / 2 + 4, -150, 16, 24, 4, "#e04848", { role: "detail" }), line([[-60, -150], [-30, -150]], dark(col, 0.3), 4), line([[120, -150], [150, -150]], dark(col, 0.3), 4));
    return { prims: out, w: L + 20, h: 340, sockets: { ride: { x: L * 0.06, y: -170 }, seat: { x: -L * 0.16, y: -170 }, handle: { x: -30, y: -150 }, hide: { x: 0, y: -60, w: L, h: 120 } } };
  },
};
