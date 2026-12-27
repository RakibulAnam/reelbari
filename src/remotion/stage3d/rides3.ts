import * as THREE from "three";
import { coarser } from "./coarser";
import { mix, placeLight, shade } from "../place/light";
import { placeFor } from "../place/plan";
import { FLOOR } from "../stage/catalog";
import { bedOf, bedPhase, BED_PERIOD, CARRIER_RIDE, carrierAnchor, fleetOf, type Region, type Travel, type TravelNow } from "../stage/travel";
import { Bench, Px } from "./cast3";
import type { Hour3, Look3 } from "./look3";
import { BUILT, THINGS, TREES, type BCtx, type Builder } from "./parts3";
import { TOWN } from "./town3";
import { CABIN, cabinForm } from "./happen3";
import { barShift } from "../stage/styles/figure/ride";
import { depthAt, pxAt, stand } from "./space3";

/**
 * TRAVELLING IN 3D: the vehicles, modelled round the very hubs, saddles and pedals the 2D stage seats its riders on
 * (stage/travel.ts CARRIER_RIDE), and the roadside that goes by. What passes and where is stage/travel.ts's, so a ride
 * has the same trees at the same moment in every style; here each of them is a form made once and moved.
 */
const INK = "#26232e", GOLD = "#eab43c", WIN = "#bfe2ee", BUS = ["#d8402f", "#2f8f6b", "#2f6fb0", "#e39a2f"];
/** a vehicle facing right, the middle of its base at 0, 1 unit = 100 px; its wheels are children named "wheel" (radius in userData.r, px) */
/** pedals brought up to a rider's short legs: how far (px), and the size of the crank there */
export type CrankFit = { up: number; r: number; /** foot pegs of a motorbike, px over the road */ peg?: { x: number; y: number }; /** how far the bar has come back to its rider, px */ bar?: number };
export function vehicleForm(look: Look3, kind: string, v = 0.4, fit: CrankFit = { up: 0, r: 1 }): THREE.Group {
  const bx = fit.bar ?? 0, p = new Px(look, 0), g = new THREE.Group(), wheels: [number, number, number, number][] = [], crank: number[][] = [];
  const wheel = (x: number, y: number, r: number, z = 0) => wheels.push([x, y, r, z]), F = "#2b2b36";
  if (kind === "rickshaw") {
    const c = v < 0.5 ? "#d8342a" : "#2f8f6b"; wheel(-60, -95, 95, -62); wheel(-60, -95, 95, 62); wheel(285, -70, 70); p.roll([[-60, -95, -66], [-60, -95, 66]], 7, "#8b93a0");
    p.box(-150, -178, 200, 34, c, { t: 104 }); for (let i = 0; i < 4; i++) p.ball(-126 + i * 50, -160, 13, 13, i % 2 ? GOLD : "#f4efe0", { z: 53, rz: 5 }); p.box(-148, -208, 180, 32, "#2f74c4", { t: 98 }); p.box(-160, -330, 30, 140, "#2f74c4", { t: 98 }); p.box(20, -112, 96, 14, "#9a5a34", { t: 96 });
    // the hood is folded down behind the seat, so nobody's face is ever under it
    for (let i = 0; i < 5; i++) p.box(-196 - i * 5, -336 + i * 27, 62, 30, i % 2 ? GOLD : c, { t: 124 - i * 3, rot: -24 + i * 7 }); for (const z of [-62, 62]) p.ball(-160, -222, 13, 13, GOLD, { z, rz: 7 });
    { const b = -102 - fit.up; p.roll([[40, -150], [150, b], [172, -226]], 7, F); p.roll([[150, b], [262, -222]], 7, F); } p.roll([[172, -218], [262, -226], [285, -70]], 7, F); p.roll([[262, -226], [268 + bx, -282]], 7, F); p.roll([[254 + bx, -277, -46], [268 + bx, -282, 0], [254 + bx, -277, 46]], 6, "#b9c0cc", "metal"); for (const z of [-46, 46]) p.ball(252 + bx, -276, 11, 9, INK, { z });
    p.box(146, -243, 58, 18, "#6d3a24", { t: 40 }); p.ball(282, -262, 13, 13, "#ffe08a", { z: 4 }); crank.push([150, -102 - fit.up, 28 * fit.r]);
  } else if (kind === "cycle" || kind === "bicycle") {
    wheel(-110, -85, 85); wheel(150, -85, 85); const c = "#d94a4a"; { const b = -88 - fit.up; p.roll([[-110, -85], [-10, b], [60, -200], [-50, -200], [-10, b]], 8, c); } p.roll([[-50, -200], [-110, -85]], 7, c); p.roll([[60, -200], [150, -85]], 8, c); p.roll([[-50, -200], [-60, -225]], 7, c); p.roll([[60, -200], [68 + bx * 0.6, -258], [92 + bx, -256]], 7, F); p.roll([[88 + bx, -256, -44], [92 + bx, -257, 0], [88 + bx, -256, 44]], 6, "#b9c0cc", "metal");
    p.box(-90, -243, 62, 18, INK, { t: 40 }); p.box(-196, -156, 88, 10, "#8b93a0", { t: 34 }); p.roll([[-150, -152], [-112, -86]], 5, "#8b93a0"); for (const z of [-44, 44]) p.ball(84 + bx, -256, 11, 9, INK, { z }); crank.push([-10, -88 - fit.up, 30 * fit.r]);
  } else if (kind === "motorbike") {
    const c = "#c8382c"; wheel(-140, -68, 68); wheel(160, -68, 68); for (const z of [-15, 15]) p.roll([[160, -68, z], [104, -232, z]], 7, "#b9c0cc", "metal"); p.roll([[-140, -68], [-30, -96], [70, -150]], 11, F); p.box(-42, -130, 92, 72, "#7d8592", { t: 46 }); p.roll([[-40, -56, 26], [-190, -56, 26]], 9, "#b9c0cc", "metal");
    p.ball(56, -178, 58, 34, c, { rz: 30 }); p.box(-182, -178, 190, 30, F, { t: 44 }); p.roll([[-206, -140], [-140, -154], [-84, -112]], 11, c); if (bx) p.roll([[106, -234], [108 + bx, -241]], 7, F); p.roll([[104 + bx, -246, -52], [110 + bx, -240, 0], [104 + bx, -246, 52]], 7, "#b9c0cc", "metal"); for (const z of [-52, 52]) p.ball(104 + bx, -246, 12, 10, INK, { z }); p.ball(130, -206, 20, 20, "#ffe08a", { rz: 14 });
    if (fit.peg) p.roll([[fit.peg.x, fit.peg.y + 10, -44], [fit.peg.x, fit.peg.y + 10, 44]], 6, INK);
  } else if (kind === "cng") {
    const c = "#2f9a5a"; wheel(-120, -55, 55, 50); wheel(160, -55, 55, 0); p.box(-190, -126, 420, 74, c, { t: 130 }); p.box(-196, -118, 432, 20, GOLD, { t: 136 }); p.box(-196, -310, 380, 40, c, { t: 138 }); p.box(-196, -290, 34, 190, c, { t: 130 }); p.roll([[182, -280, 50], [222, -120, 50]], 11, c); p.roll([[182, -280, -50], [222, -120, -50]], 11, c); p.roll([[10, -280, 58], [10, -120, 58]], 8, c);
    for (let i = 0; i < 4; i++) p.roll([[-140 + i * 44, -276, 60], [-140 + i * 44, -122, 60]], 4, INK); p.box(-150, -166, 120, 34, "#7a4a2a", { t: 100 }); p.ball(226, -96, 15, 15, "#ffe9a8", { z: 40 }); p.roll([[196, -196, -40], [196, -196, 40]], 6, INK); p.roll([[196, -196], [214, -110]], 6, INK);
  } else if (kind === "car") {
    const c = ["#e45b5b", "#f0e9d8", "#3fa3d8", "#f0a83c"][Math.floor(v * 4) % 4]; wheel(-130, -58, 56, 66); wheel(135, -58, 56, 66); p.box(-212, -152, 428, 98, c, { t: 160 }); p.box(-140, -244, 236, 30, c, { t: 138 }); for (const x of [-134, -22, 84]) p.roll([[x, -226, 62], [x + (x > 50 ? 48 : x < -100 ? -18 : 0), -146, 62]], 9, c); for (const x of [-134, 84]) p.roll([[x, -226, -62], [x + (x > 50 ? 48 : -18), -146, -62]], 9, c); p.box(-120, -220, 220, 72, WIN, { t: 8, z: -66, on: "glass" }); p.box(-222, -84, 448, 20, "#8b93a0", { t: 166 }); p.ball(212, -118, 15, 15, "#ffe9a8", { z: 50 }); p.ball(-212, -118, 11, 11, "#c8302a", { z: 50 });
  } else if (kind === "bus") {
    const c = BUS[Math.floor(v * 4) % 4]; wheel(-300, -70, 72, 86); wheel(300, -70, 72, 86); p.box(-450, -200, 900, 130, c, { t: 200 }); p.box(-450, -446, 900, 54, c, { t: 200 }); p.box(-450, -170, 902, 22, "#fff4dc", { t: 206 }); for (let i = 0; i < 7; i++) p.box(-450 + i * 136 + (i === 6 ? 44 : 0), -400, 22, 210, c, { t: 22, z: 88 }); p.box(-440, -400, 880, 206, mix(WIN, "#5a7a90", 0.35), { t: 12, z: -86 }); for (let i = 0; i < 6; i++) p.box(-404 + i * 130, -262, 60, 68, "#7a4a6a", { t: 80, z: -20 }); p.ball(446, -128, 18, 18, "#ffe9a8", { z: 60 }); p.roll([[332, -306, -30], [332, -306, 30]], 8, INK);
    for (let i = 0; i < 3; i++) p.box(-300 + i * 220, -486, 150, 40, ["#c9a060", "#8a5a34", "#5a7a9a"][i], { t: 110 });
  } else if (kind === "truck") {
    wheel(-230, -60, 60, 70); wheel(-90, -60, 60, 70); wheel(230, -60, 60, 70); p.box(-330, -330, 460, 256, "#e39a2f", { t: 180 }); for (let i = 0; i < 3; i++) p.box(-326, -306 + i * 70, 452, 18, "#d94a4a", { t: 186 }); p.box(140, -170, 184, 100, "#2f6fb0", { t: 170 }); p.box(140, -286, 130, 124, "#2f6fb0", { t: 160 }); p.box(164, -262, 86, 72, WIN, { t: 164 }); p.ball(322, -112, 16, 16, "#ffe9a8", { z: 54 });
  } else if (kind === "train") {
    for (let c = -1; c <= 1; c++) { const x0 = c * 1060 - 520, col = "#2f7f66"; p.box(x0, -200, 1040, 106, col, { t: 200 }); p.box(x0, -526, 1040, 70, col, { t: 210 }); p.box(x0, -214, 1040, 22, GOLD, { t: 206 }); for (let j = 0; j < 9; j++) p.box(x0 + j * 127, -470, 26, 270, col, { t: 24, z: 88 }); p.box(x0 + 10, -470, 1020, 260, "#8fb8bc", { t: 12, z: -88 }); for (const x of [200, 300, 740, 840]) wheel(x0 + x, -50, 48, 70); }
  } else if (kind === "boat" || kind === "launch") {
    const big = kind === "launch", c = big ? "#f2ecdc" : "#8a5230"; 
    p.b.on().add(hull(7.2, big ? 1.5 : 1.7, big ? 1.1 : 0.9), c, 0, big ? 0.35 : 0.2, 0); p.b.on().add(hull(7.36, big ? 1.56 : 1.78, 0.16), big ? "#c8402f" : GOLD, 0, big ? 0.38 : 0.23, 0);
    p.box(-236, -74, 472, 16, "#b8804a", { t: 120 });
    if (big) { p.box(-250, -170, 470, 110, "#f2ecdc", { t: 110 }); p.box(-230, -286, 420, 100, "#e6f0ee", { t: 96 }); p.box(-262, -190, 500, 18, "#2f74c4", { t: 126 }); p.box(-250, -304, 470, 18, "#c8402f", { t: 120 }); for (let i = 0; i < 5; i++) { p.ball(-190 + i * 90, -118, 20, 20, "#5aa0c0", { z: 56, rz: 8 }); p.ball(-180 + i * 84, -238, 18, 18, "#5aa0c0", { z: 49, rz: 8 }); } p.cyl(60, -300, 84, 24, 28, GOLD); }
    else { if (v !== 0.4) for (let i = 0; i < 6; i++) { const x = -160 + i * 56; for (let k = 0; k < 7; k++) { const a = (k / 6) * Math.PI; p.ball(x, -56 - Math.sin(a) * 168, 34, 26, (i + k) % 2 ? "#d9b060" : "#c89a4a", { z: Math.cos(a) * 66, rz: 26 }); } } p.roll([[-200, -330, 20], [-430, 70, 20]], 8, "#8a5a34"); p.box(-462, 40, 44, 70, "#8a5a34", { t: 10, z: 20, rot: 30 }); }
  } else { p.box(-160, -160, 320, 110, "#e45b5b", { t: 120 }); wheel(-100, -50, 50, 50); wheel(100, -50, 50, 50); }
  g.add(p.build(kind.length * 17 + Math.floor(v * 4)));
  for (const [x, y, r, z] of wheels) { const w = wheelForm(look, r, kind === "rickshaw" || kind === "cycle" || kind === "motorbike" || kind === "bicycle"); w.position.set(x / 100, -y / 100, z / 100); w.name = "wheel"; w.userData.r = r; g.add(w); }
  for (const [x, y, r] of crank) { const c = new Px(look, 0); c.ball(0, 0, 15, 15, "#8b93a0", { rz: 6 }); for (const s of [1, -1]) { c.roll([[0, 0, s * 8], [0, s * r, s * 12]], 5, "#8b93a0"); c.box(-15, s * r - 5, 30, 10, INK, { t: 26, z: s * 26 }); } const w = c.build(3, "small"); w.position.set(x / 100, -y / 100, 0); w.name = "wheel"; w.userData.r = 90; w.userData.crank = true; g.add(w); }
  return g;
}
/** a boat's hull, gunwale at y 0.6 amidships and rising to both ends, `h` deep */
function hull(L: number, w: number, h: number): THREE.BufferGeometry {
  const p: number[] = [], idx: number[] = [], N = 22, K = 9; for (let i = 0; i <= N; i++) { const u = (i / N) * 2 - 1, a = Math.abs(u), up = 0.5 + Math.pow(a, 2.6) * 0.85, k = Math.max(0.04, Math.sqrt(1 - Math.pow(a, 2.4))); for (let j = 0; j <= K; j++) { const t = (j / K) * Math.PI; p.push((u * L) / 2, up - Math.sin(t) * h * (0.35 + 0.65 * k), Math.cos(t) * (w / 2) * k); } }
  for (let i = 0; i < N; i++) { for (let j = 0; j < K; j++) { const a = i * (K + 1) + j, b = a + K + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } const a = i * (K + 1), b = a + K + 1; idx.push(a, b, a + K, b, b + K, a + K); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function wheelForm(look: Look3, r: number, spoked: boolean): THREE.Group {
  const p = new Px(look, 0); if (spoked) p.wheel(0, 0, r, "#2b2b36", { spokes: 9, tyre: 9 }); else { p.ball(0, 0, r, r, "#2b2b36", { rz: 24 }); p.ball(0, 0, r * 0.55, r * 0.55, "#c9ccd2", { rz: 30 }); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; p.ball(Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32, 6, 6, INK, { z: 24, rz: 5 }); } }
  return p.build(Math.round(r), "small");
}
export const rollWheels = (g: THREE.Object3D, dist: number) => g.traverse((o) => { if (o.name === "wheel") o.rotation.z = -dist / o.userData.r; });

// ───────────── the roadside ─────────────
const own: Record<string, (p: Px, v: number) => void> = {
  pole: (p) => { p.cyl(0, 0, 640, 11, 15, "#8a8f98"); p.box(-70, -610, 140, 14, "#6d727c", { t: 16 }); for (const x of [-56, 0, 56]) p.ball(x, -622, 9, 12, "#f0e9d8"); },
  lamp: (p) => { p.cyl(0, 0, 520, 9, 14, "#3b4256"); p.roll([[0, -515], [70, -540]], 8, "#3b4256"); p.ball(84, -532, 24, 16, "#ffe9a8", { rz: 18 }); },
  sign: (p, v) => { p.cyl(0, 0, 210, 9, 11, "#8a8f98"); p.box(-76, -310, 152, 104, v < 0.5 ? "#2f7fc4" : "#2f8f5b", { t: 16 }); p.ball(0, -258, 26, 26, "#fff4dc", { z: 9, rz: 5 }); },
  kmpost: (p) => { p.box(-34, -96, 68, 96, "#f4ecd8", { t: 34 }); p.box(-35, -98, 70, 30, "#eab43c", { t: 36 }); },
  fence: (p) => { for (let i = 0; i < 6; i++) p.cyl(-100 + i * 40, 0, 104, 8, 9, "#b8804a"); p.roll([[-110, -74], [110, -70]], 7, "#a06a3a"); p.roll([[-110, -34], [110, -36]], 7, "#a06a3a"); },
  post: (p) => { p.cyl(0, 20, 190, 10, 13, "#8a5a34"); }, netpole: (p) => { p.cyl(0, 20, 260, 8, 10, "#8a5a34"); p.roll([[0, -230], [120, -130]], 6, "#8a5a34"); },
  billboard: (p, v) => { for (const x of [-110, 110]) p.cyl(x, 0, 260, 10, 13, "#6d727c"); p.box(-190, -470, 380, 220, ["#e8743b", "#2f8fb0", "#b5487c"][Math.floor(v * 3)], { t: 22 }); p.ball(-80, -360, 54, 54, "#fff4dc", { z: 12, rz: 8 }); p.box(0, -400, 140, 22, "#fff4dc", { t: 10, z: 13 }); p.box(0, -350, 110, 18, "#fff4dc", { t: 10, z: 13 }); },
  gate: (p) => { for (const x of [-170, 170]) p.cyl(x, 0, 520, 22, 28, "#d8402f"); p.box(-220, -570, 440, 70, "#eab43c", { t: 50 }); for (let i = 0; i < 6; i++) p.ball(-170 + i * 68, -490, 18, 24, i % 2 ? "#d8402f" : "#2f8f6b"); },
  bridge: (p) => { p.box(-220, -90, 440, 26, "#c9b79a", { t: 40 }); for (let i = 0; i < 6; i++) p.cyl(-200 + i * 80, 0, 80, 13, 15, "#d8c8aa"); },
  factory: (p) => { p.box(-200, -240, 400, 240, "#b8674a", { t: 200 }); for (const x of [-120, 30]) p.cyl(x, -230, 250, 26, 36, "#c98a6a"); for (let i = 0; i < 4; i++) p.box(-160 + i * 90, -160, 50, 60, "#5a7a90", { t: 12, z: 100 }); },
  egret: (p) => { p.ball(0, -70, 34, 22, "#fffaf0"); p.roll([[24, -80], [40, -126]], 7, "#fffaf0"); p.ball(44, -132, 13, 11, "#fffaf0"); p.roll([[52, -132], [80, -128]], 4, "#eab43c"); p.roll([[0, -54], [0, 0]], 4, INK); },
  scarecrow: (p) => { p.cyl(0, 0, 200, 8, 9, "#8a5a34"); p.box(-34, -170, 68, 84, "#d8402f", { t: 34 }); p.roll([[-90, -150], [90, -150]], 9, "#d8402f"); p.ball(0, -210, 34, 36, "#e0b878"); p.b.on().cone(0.5, 0.36, "#c89a4a", 0, 2.36, 0); },
  pond: (p) => { p.b.on("water").ball(1.6, "#4fa8cc", 0, 0.02, 0, { sy: 0.04, sz: 0.5 }); }, mosque: (p) => { p.box(-150, -200, 300, 200, "#f2ecdc", { t: 200 }); p.b.on().dome(1.1, "#2f9f7a", 0, 2, 0); for (const x of [-180, 180]) { p.cyl(x, 0, 380, 20, 26, "#f2ecdc"); p.b.on().cone(0.3, 0.5, "#2f9f7a", x / 100, 3.8, 0); } },
  tower: (p, v) => { p.box(-60, -420 - v * 120, 120, 420 + v * 120, ["#c98a9a", "#8fb8c8", "#d9b878"][Math.floor(v * 3)], { t: 100 }); for (let i = 0; i < 8; i++) p.box(-40 + (i % 2) * 46, -390 + (i >> 1) * 84, 30, 44, "#ffe9b8", { t: 8, z: 50 }); },
  skyline: (p, v) => { for (let i = 0; i < 4; i++) { const h = 180 + ((v * 97 + i * 53) % 1.7) * 130; p.box(-150 + i * 78, -h, 82, h, ["#c98a9a", "#8fb8c8", "#d9b878", "#a89ac8"][(i + Math.floor(v * 9)) % 4], { t: 70, z: (i % 2) * 26 }); for (let q = 0; q < 6; q++) p.box(-138 + i * 78 + (q % 2) * 32, -h + 24 + (q >> 1) * 50, 18, 24, "#ffe9b8", { t: 6, z: 36 + (i % 2) * 26 }); } },
  treeline: (p, v) => { for (let i = 0; i < 4; i++) p.ball(-130 + i * 86, -52 - ((v * 31 + i * 7) % 3) * 12, 74, 62, i % 2 ? "#5fa650" : "#4a9048", { rz: 50 }); }, flat: (p) => { p.ball(0, -14, 150, 26, "#8fbf5a", { rz: 40 }); }, hill: (p) => { p.ball(0, -10, 230, 130, "#7fb573", { rz: 60 }); },
  sea: (p) => { p.b.on("water").box(3, 0.1, 1, "#3f9cc4", 0, 0, 0); }, fields: (p) => { p.ball(0, -10, 170, 20, "#a8c456", { rz: 40 }); },
  reeds: (p) => { for (let i = 0; i < 9; i++) p.roll([[-70 + i * 17, 10, (i % 3) * 14], [-74 + i * 19, -110 - ((i * 37) % 60), (i % 3) * 14]], 5, i % 2 ? "#6fae4e" : "#8fbf5a"); }, stall: (p, v) => { p.box(-110, -100, 220, 100, "#a5623a", { t: 90 }); for (const x of [-100, 100]) p.cyl(x, 0, 250, 8, 9, "#8a5230"); for (let i = 0; i < 5; i++) p.box(-130 + i * 52, -276, 52, 34, i % 2 ? "#fff4dc" : v < 0.5 ? "#d8402f" : "#2f8f6b", { t: 130, rx: 0.2 }); for (let i = 0; i < 5; i++) p.ball(-76 + i * 38, -112, 19, 19, i % 2 ? "#eab43c" : "#d8402f", { z: 10 }); },
  launch: () => {}, boat: () => {},
};
const PLACE_PART: Record<string, [Builder, number]> = {
  tree: [TREES.tree_broad, 0.62], palm: [TREES.palm_coconut, 0.62], banana: [TREES.banana, 0.9], bush: [TREES.bush, 1], grass: [TREES.grass_tufts, 1.2], hut: [BUILT.house_thatch, 0.6], haystack: [BUILT.haystack, 0.7], building: [TOWN.apartment, 0.62], shop: [TOWN.shop_row, 0.55], cow: [THINGS.cow, 0.9], paddy: [TREES.grass_tufts, 1], ghat: [THINGS.jetty_bamboo, 0.8],
};
let ctx: BCtx | null = null;
/** the parts want a place to take their colours from: a plain village in the rains */
const ctxNow = (): BCtx => { if (!ctx) { const plan = placeFor("village", { seed: 7 }); ctx = { plan, L: placeLight(plan, 12), layer: "mid", night: false, frame: 0 }; } return ctx; };
/** one thing of the roadside, made once per kind and variant; its foot at 0 */
export function sideForm(look: Look3, kind: string, v: number, paint?: (h: string) => string): THREE.Group {
  if (kind === "boat" || kind === "launch") return vehicleForm(look, kind, v);
  const q = PLACE_PART[kind];
  if (q) { const b = new Bench(look, paint), u = { part: kind, x: 0, y: 0, s: 1, v }; q[0](b.on(), u as never, ctxNow()); const g = b.build({ size: 1 / q[1], seed: Math.round(v * 90) }); if (look.lite) coarser(g, 0.26); g.scale.setScalar(q[1]); const w = new THREE.Group(); w.add(g); return w; }
  const p = new Px(look, 0); (own[kind] ?? own.treeline)(p, v); return p.build(Math.round(v * 90) + kind.length);
}
export const REGION_GROUND: Record<Region, string> = { city: "#c9a78a", village: "#8fbe58", field: "#a3c650", river: "#8fbe58", highway: "#a8b85a", forest: "#6fa84a", beach: "#ecca88", sky: "#8fbe58", roofs: "#b9a58e" };
/** the strip the wheels run on, longer than the picture by one period so that it can slide without an end */
export function bedForm(look: Look3, bed: ReturnType<typeof bedOf>, roof = false): THREE.Group {
  const P = BED_PERIOD[bed] / 100, b = new Bench(look), m = b.on("ground"), y1 = FLOOR + 560, y0 = FLOOR + 262, d0 = depthAt(y0), d1 = depthAt(y1), mid = (d0 + d1) / 2, deep = d0 - d1, N = Math.ceil(24 / P) + 2;
  // (on a flat roof: bare slabs with a joint between them)
  if (roof) for (let i = 0; i < N; i++) m.box(P - 0.05, 0.14, deep, shade("#c3b8a6", i % 2 ? 0 : -0.04), (i - N / 2) * P, -0.07, -mid);
  else if (bed === "road" || bed === "path") { const road = bed === "road" ? "#77727f" : "#c8935c"; for (let i = 0; i < N; i++) { const x = (i - N / 2) * P; m.box(P + 0.02, 0.14, deep, i % 2 ? road : shade(road, 0.02), x, -0.07, -mid); if (bed === "road") { m.box(P * 0.55, 0.1, 0.16, "#f4e3b0", x, 0.0, -mid + 0.2); } for (const z of [-d0, -d1]) m.box(P * 0.94, 0.26, 0.34, bed === "road" ? "#d9c7a4" : "#a87848", x, -0.04, z); } }
  else if (bed === "rail") { for (let i = 0; i < N; i++) m.box(0.34, 0.14, deep * 0.8, "#8a5a3a", (i - N / 2) * P, 0, -mid); m.box(30, 0.1, deep, "#a89a86", 0, -0.08, -mid); for (const z of [-mid - deep * 0.25, -mid + deep * 0.25]) b.on("metal").box(30, 0.16, 0.14, "#b9c0cc", 0, 0.14, z); }
  return b.build({ seed: 5, shadow: false });
}
export type RideForms = { form: (key: string, make: () => THREE.Object3D) => THREE.Object3D; look: Look3; add: (o: THREE.Object3D) => void; hour: Hour3 };
/** the whole passing world at this moment, and the carrier under its riders */
export function rideNow(r: RideForms, tr: Travel, now: TravelNow, sec: number, fits?: Record<string, CrankFit & { phase: number }>): void {
  const bed = bedOf(tr), S = bed === "water", far = (h: string) => mix(h, r.hour.hor, 0.24 * (1 - r.hour.dark * 0.6));
  // looking out from inside: the world goes past beyond the wall, nothing of it is in the cabin
  const inside = tr.view === "window" || tr.carrier === "plane";
  if (inside) { const o = r.form(`cabin|${tr.carrier === "plane"}`, () => cabinForm(r.look, tr.carrier === "plane")); stand(o, 0, FLOOR, CABIN); r.add(o); }
  for (const it of now.items) {
    if (inside && it.layer === "front") continue;
    const q = Math.floor(it.v * 4) / 4 + 0.1, stageY = it.layer === "front" ? 1900 : it.y, d = it.layer === "far" ? depthAt(FLOOR - 30) + 2 : inside ? Math.max(33, depthAt(stageY)) : depthAt(stageY); if (it.layer === "sky") { if (it.kind !== "cloud") continue; const o = r.form(`cl|${q}`, () => { const p = new Px(r.look, 0); for (let i = 0; i < 5; i++) p.ball((i - 2) * 62, i % 2 ? -26 : 0, 62 + (i === 2 ? 26 : 0), 46 + (i === 2 ? 22 : 0), mix("#ffffff", r.hour.hor, 0.2)); return p.build(7); }); stand(o, it.x, it.y, 70, it.s); r.add(o); continue; }
    if (it.layer === "front" && it.kind !== "grass" && it.kind !== "reeds") continue; // (nothing tall between the viewer and the riders)
    const o = r.form(`sd|${it.kind}|${q}|${it.layer === "far"}`, () => sideForm(r.look, it.kind, q, it.layer === "far" ? far : undefined)), k = it.s * (it.layer === "far" ? 0.9 : it.kind === "boat" || it.kind === "launch" ? 0.45 : it.layer === "front" ? 0.8 : 1); stand(o, it.x, stageY + (it.layer === "far" ? 26 : 0) + (it.sink ?? 0), d, k); r.add(o);
  }
  if (inside) return;
  if (!S && bed !== "air") { const roof = tr.through[0] === "roofs", o = r.form(`bed|${bed}|${roof}`, () => bedForm(r.look, bed, roof)), mid = (depthAt(FLOOR + 262) + depthAt(FLOOR + 560)) / 2; o.position.set((-tr.dir * bedPhase(now, bed) * pxAt(mid) * 1), 0.03, 0); o.scale.setScalar(1); r.add(o); }
  for (const c of now.others) { const o = r.form(`ve|${c.kind}|${Math.floor(c.v * 4)}`, () => vehicleForm(r.look, c.kind, c.v)); rollWheels(o, now.dist * 0.6 + sec * 300); stand(o, c.x, c.y, depthAt(c.y), c.s); o.scale.x *= c.face; r.add(o); }
  if (tr.carrier === "feet") return;
  fleetOf(tr).forEach((v, i) => vehicleNow(r, v, now, i, fits?.[v.id ?? v.carrier]));
}
/** one vehicle of the ride under its riders */
function vehicleNow(r: RideForms, tr: Travel, now: TravelNow, i: number, fit0?: CrankFit & { phase: number }): void {
  // (cut to its driver, figure/ride.ts measured: the bracket and the pegs are where the 2D stage has them)
  const g = tr.geo, c0 = CARRIER_RIDE[tr.carrier]?.crank, bar = barShift(tr), fit = g?.crank && c0 ? { up: (fit0?.up ?? 0) + c0.y - g.crank.y, r: ((fit0?.r ?? 1) * g.crank.r) / c0.r, phase: fit0?.phase ?? 0, bar } : g?.rest ? { up: 0, r: 1, phase: 0, peg: g.rest, bar } : fit0;
  const a = carrierAnchor(tr), o = r.form(`ve|${tr.carrier}|${fit?.up ?? 0}${g?.rest ? `p${g.rest.y}` : g ? `r${Math.round((fit?.r ?? 1) * 100)}` : ""}${bar ? `b${bar}` : ""}${i ? `|${i}` : ""}`, () => vehicleForm(r.look, tr.carrier, 0.4, fit)); rollWheels(o, now.dist / (tr.big ?? 1)); if (fit) o.traverse((q) => { if (q.userData.crank) q.rotation.z = -(fit.phase + 0.25) * Math.PI * 2; }); stand(o, a.x, a.y - now.bob, depthAt(a.y), tr.big ?? 1); o.scale.x *= tr.dir; o.rotation.z = (-now.sway * tr.dir * Math.PI) / 180; r.add(o);
}
