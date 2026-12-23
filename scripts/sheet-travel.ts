/**
 * A look at travelling sets, vehicle windows, props on paths and 2D set motion (MASTER §6 items 20–21), drawn
 * straight from the components (static SVG rasterised with sharp: no composition or browser needed), as contact
 * sheets of frames along each shot:
 *  - side.png     a bus from the city out onto the highway, a rickshaw in an old-Dhaka evening, a train through
 *                 fields, a country boat on the river into a village, a cycle at night: four frames each
 *  - window.png   the same world from inside a bus, a train, a launch, a CNG, a car and an aeroplane
 *  - looks.png    one rickshaw ride in Rubber Hose, Light and Shadow and Notebook Doodle looks
 *  - paths.png    a ball bouncing, a kite on its string, a boat crossing, a paper plane (traces of several frames)
 *  - deck.png     set motion P1 on a launch deck: a 16° list with a cup sliding to the rail and a vase toppling,
 *                 a quake (the shake and stumbles), people bracing with lean and crouch drawn as stick figures
 *   npx tsx scripts/sheet-travel.ts [outDir]
 */
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import { footingAt, looseAt, setAt, type LooseProp } from "../src/remotion/stage/setmotion";
import { carrierAnchor, readPropPath, readTravel, travelAt, type Travel } from "../src/remotion/stage/travel";
import { PathPropView, rideTransform, TRAVEL_LOOKS, TravelScene, type TravelLook } from "../src/remotion/stage/travelview";
import type { SetMotion } from "../src/remotion/stage/types";

const outDir = process.argv[2] || "test-videos/travel";
const W = 1080, H = 1920, SCALE = 0.25;
const h = React.createElement;

/** a stand-in rider for the sheet: a simple figure sitting or standing at a seat (the stage draws real actors) */
const rider = (x: number, y: number, sit: boolean, s: number, col: string, lean = 0, key = "") =>
  h("g", { key, transform: `translate(${x} ${y}) rotate(${lean}) scale(${s})` },
    h("path", { d: sit ? "M0 0 V-150 M0 0 H60 V90" : "M0 0 V-170 M0 0 L-30 120 M0 0 L30 120", stroke: "#1d1b2e", strokeWidth: 14, fill: "none", strokeLinecap: "round" }),
    h("rect", { x: -40, y: sit ? -170 : -190, width: 80, height: 130, rx: 30, fill: col, stroke: "#1d1b2e", strokeWidth: 5 }),
    h("circle", { cx: 0, cy: sit ? -230 : -250, r: 52, fill: "#e0ac83", stroke: "#1d1b2e", strokeWidth: 5 }));

async function still(node: React.ReactElement, file: string, label: string): Promise<Buffer> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * SCALE}" height="${H * SCALE}">${renderToStaticMarkup(h("svg", {}, node)).replace(/^<svg>|<\/svg>$/g, "")}<rect x="0" y="${H - 90}" width="${W}" height="90" fill="#000" opacity="0.55"/><text x="24" y="${H - 28}" font-family="Helvetica, Arial" font-size="54" fill="#fff">${label}</text></svg>`;
  const buf = await sharp(Buffer.from(svg)).png().toBuffer();
  if (file) fs.writeFileSync(file, buf);
  return buf;
}

async function sheet(name: string, cells: Buffer[], cols: number) {
  const cw = W * SCALE, ch = H * SCALE, rows = Math.ceil(cells.length / cols);
  const img = sharp({ create: { width: cw * cols + 8 * (cols - 1), height: ch * rows + 8 * (rows - 1), channels: 3, background: "#101018" } })
    .composite(cells.map((b, i) => ({ input: b, left: (i % cols) * (cw + 8), top: Math.floor(i / cols) * (ch + 8) })));
  const file = path.join(outDir, `${name}.png`);
  await img.png().toFile(file);
  console.log("sheet", file);
}

function rideScene(t: Travel, at: number, dur: number, seed: number, look: TravelLook = TRAVEL_LOOKS.flat) {
  const a = carrierAnchor(t), cols = ["#e45b5b", "#3fa3d8", "#5bbf7a"];
  const riders = t.view === "window" || t.carrier === "plane"
    ? [rider(320, 1700, true, 1.3, cols[0], 0, "a"), rider(760, 1700, true, 1.3, cols[1], 0, "b")]
    : a.seats.map((s, i) => rider(s.x, s.y, s.kind !== "stand", s.scale * 0.9, cols[i % 3], 0, `r${i}`));
  return h("g", {}, h(TravelScene, { travel: t, t: at, durSec: dur, seed, look, uid: "s", riders: h("g", {}, ...riders) }));
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const T = (raw: unknown) => readTravel(raw)!;
  const FR = [0.05, 0.35, 0.65, 0.95];

  // side views
  const sides: [string, Travel][] = [
    ["bus city→highway", T({ carrier: "bus", through: ["city", "highway"], speed: "ride" })],
    ["rickshaw old Dhaka, evening", T({ carrier: "rickshaw", through: "old_dhaka_lane", light: "evening" })],
    ["train fields→village", T({ carrier: "train", through: ["field", "village"] })],
    ["boat river→village (left)", T({ carrier: "nouka", through: ["river", "village"], dir: "left" })],
    ["cycle village, night", T({ carrier: "cycle", through: "village", light: "night" })],
  ];
  const sideCells: Buffer[] = [];
  for (const [label, t] of sides) for (const f of FR) sideCells.push(await still(rideScene(t, f, 4, 21), "", `${label} · t=${f}`));
  await sheet("side", sideCells, 4);

  // window views
  const wins: [string, Travel][] = [
    ["bus window", T({ carrier: "bus", view: "window", through: ["city", "highway"] })],
    ["train window", T({ carrier: "train", view: "window", through: ["field", "river"] })],
    ["launch deck", T({ carrier: "launch", view: "window", through: ["river"], light: "evening" })],
    ["cng cage", T({ carrier: "cng", view: "window", through: ["city"] })],
    ["car window, night", T({ carrier: "car", view: "window", through: ["highway"], light: "night" })],
    ["plane window", T({ carrier: "plane" })],
  ];
  const winCells: Buffer[] = [];
  for (const [label, t] of wins) for (const f of [0.2, 0.8]) winCells.push(await still(rideScene(t, f, 4, 33), "", `${label} · t=${f}`));
  await sheet("window", winCells, 4);

  // looks
  const looks: Buffer[] = [];
  for (const [n, lk] of Object.entries(TRAVEL_LOOKS)) looks.push(await still(rideScene(T({ carrier: "rickshaw", through: ["city", "village"] }), 0.5, 4, 5, lk), "", `rickshaw · ${n}`));
  await sheet("looks", looks, 3);

  // props on paths: several frames overlaid on a plain field (traces)
  const field = T({ carrier: "feet", through: "field" });
  const specs = [
    ["ball bounce", readPropPath({ prop: "ball", from: [120, 1250], to: [960, 1600], t0: 0, t1: 1, height: 520 })!],
    ["kite on its string", readPropPath({ prop: "kite", from: [300, 1500], to: [700, 450], t0: 0, t1: 0.5 })!],
    ["boat across the river", readPropPath({ prop: "boat", from: [1150, 1290], to: [-100, 1290] })!],
    ["paper plane", readPropPath({ prop: "paper_plane", from: [100, 900], to: [1000, 1400] })!],
  ] as const;
  const pathCells: Buffer[] = [];
  for (const [label, spec] of specs) {
    const traces = [...Array(9)].map((_, i) => h("g", { key: i, opacity: 0.25 + (i / 8) * 0.75 }, h(PathPropView, { spec, t: i / 8, durSec: 4, seed: 3 })));
    const world = spec.prop === "boat" ? T({ carrier: "boat", through: "river", speed: 1 }) : field;
    pathCells.push(await still(h("g", {}, h(TravelScene, { travel: { ...world, speed: 20 }, t: 0, durSec: 4, seed: 9, uid: "p" }), ...traces), "", label));
  }
  await sheet("paths", pathCells, 4);

  // set motion P1 on a deck (a room-like launch cabin): the set group tilts; loose props and actors react
  const deckCells: Buffer[] = [];
  const motions: [string, SetMotion][] = [
    ["list 16° · slide + topple", { frame: "world", pivot: "keel", keys: [{ t: 0, roll: 0 }, { t: 0.5, roll: 16, ease: "inOut" }, { t: 1, roll: 16 }], loose: "slide", actors: "brace" }],
    ["quake at t=0.2 · stagger", { frame: "world", pivot: "keel", keys: [], loose: "topple", actors: "stagger", events: [{ t: 0.2, kind: "quake" }] }],
    ["launch swell · brace", { frame: "world", pivot: "keel", rock: { period: 2, roll: 9, pitch: 1 }, keys: [], loose: "slide", actors: "brace" }],
  ];
  const props: LooseProp[] = [{ id: "cup", x: 360, w: 50, h: 50 }, { id: "vase", x: 560, w: 40, h: 150 }, { id: "trunk", x: 760, w: 150, h: 90 }];
  for (const [label, sm] of motions) {
    for (const f of [0.1, 0.3, 0.6, 1]) {
      const now = setAt(sm, f, 4, 7);
      const mode = (id: string) => (id === "vase" ? "topple" : undefined);
      const drawn = props.map((p) => {
        const l = looseAt(sm, f, 4, 7, p, { mode: mode(p.id) });
        const body = p.id === "cup" ? h("path", { d: "M-25 0 L-20 -50 H20 L25 0 Z", fill: "#f4f1e6", stroke: "#1d1b2e", strokeWidth: 5 })
          : p.id === "vase" ? h("path", { d: "M-20 0 Q-30 -90 -10 -150 H10 Q30 -90 20 0 Z", fill: "#3fa3d8", stroke: "#1d1b2e", strokeWidth: 5 })
          : h("rect", { x: -75, y: -90, width: 150, height: 90, fill: "#8a5a3c", stroke: "#1d1b2e", strokeWidth: 5 });
        return h("g", { key: p.id, transform: `translate(${p.x + l.dx} ${1462 + l.dy}) rotate(${l.rot} ${l.rot > 0 ? 20 : -20} 0)` }, body);
      });
      const people = [["hero", 220, "#e45b5b"], ["dadu", 900, "#5bbf7a"]].map(([who, x, col]) => {
        const ft = footingAt(sm, f, 4, 7, who as string, x as number);
        return h("g", { key: who as string }, rider((x as number) + ft.dx, 1462 + ft.dy, false, 1.1, col as string, ft.lean, who as string),
          ft.arms !== "none" ? h("text", { x: (x as number) - 40, y: 1080, fontSize: 40, fill: "#1d1b2e" }, ft.arms) : null);
      });
      const set = h("g", { transform: now.set || undefined },
        h("rect", { x: 0, y: 700, width: W, height: 762, fill: "#e9e4d6", stroke: "#1d1b2e", strokeWidth: 6 }),
        h("rect", { x: 380, y: 800, width: 320, height: 240, rx: 20, fill: "#7cc4f2", stroke: "#1d1b2e", strokeWidth: 6 }),
        h("rect", { x: 0, y: 1462, width: W, height: 120, fill: "#9c7a52", stroke: "#1d1b2e", strokeWidth: 6 }),
        h("path", { d: "M40 1462 V1200 M1040 1462 V1200 M40 1260 H1040", stroke: "#3f86c0", strokeWidth: 12 }),
        ...drawn, ...people);
      const water = h("rect", { x: -200, y: 1560, width: W + 400, height: 600, fill: "#5fa8dc" });
      deckCells.push(await still(h("g", {}, h("rect", { width: W, height: H, fill: "#d8f0fb" }), set, water), "", `${label} · t=${f} roll ${now.roll.toFixed(1)}`));
    }
  }
  await sheet("deck", deckCells, 4);

  // one raw frame check for the ride transform (wiring agents wrap riders in it)
  const t = T({ carrier: "launch" });
  console.log("ride transform at t=0.5:", rideTransform(t, travelAt(t, 0.5, 4, 1)));
})();
