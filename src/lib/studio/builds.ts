import { z } from "zod";
import type { TemplateId } from "../../remotion/schema";
import { WRITING } from "../looks";
import { BuildSchema, SOLIDS, SolidSchema, USES, type Build, type Solid } from "../../remotion/stage/design";
import { arr, ask, bool, num, pick, str, type Caller, type Source } from "./ask";
import { kitFor, type BriefPiece, type BriefPlace, type Look, type Use } from "./brief";
import { STAFF } from "./staff";

/**
 * The Set Builder: builds ONE ordered set piece for this script as a small model of simple solids with real
 * sizes (the contract is src/remotion/stage/design.ts). One call per piece, all at once. The answer is put
 * right in code (sizes, colours, where people sit); when no usable answer comes, the piece is the old kit's
 * version when the kit has one, else a plain labelled box of the right size and use, so a set is never empty.
 */
export const NEUTRALS: Record<string, string> = {
  white: "#f4f1ea", cream: "#efe2c4", "light wood": "#c99a66", "dark wood": "#7a4e2d", steel: "#b8c0c8", grey: "#9aa0a8", "dark grey": "#5b616b",
  black: "#2a2a2e", glass: "#bfe3f2", leaf: "#4f9a55", brick: "#b5553c", straw: "#d9b85c",
};
export const allowedColours = (look: Look) => [...new Set([...look.clothes, look.accent, ...Object.values(NEUTRALS)])];
const rgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
/** the nearest colour the reel may use: a build never brings its own paint */
export function snapColour(v: string | undefined, allowed: string[], d = NEUTRALS.grey): string {
  if (!v || !/^#[0-9a-f]{6}$/i.test(v)) return d;
  const c = rgb(v);
  let best = allowed[0], bd = Infinity;
  for (const a of allowed) { const q = rgb(a), dist = (c[0] - q[0]) ** 2 + (c[1] - q[1]) ** 2 + (c[2] - q[2]) ** 2; if (dist < bd) { bd = dist; best = a; } }
  return best.toLowerCase();
}

const W = NEUTRALS["light wood"], DW = NEUTRALS["dark wood"], ST = NEUTRALS.steel, DARK = NEUTRALS.black;
/** worked examples, in the reel's own colours (the shapes follow scripts/demo-builds.ts, which the engine is tested on) */
const examples = (look: Look) => {
  const [c1, c2, c3] = look.clothes;
  return [
    { id: "chair", what: "wooden chair", think: "A seat 46 high with a cushion, a back to 92, four legs.", use: "seat", places: 1, seatHeight: 46, seatX: [0], parts: [
      { shape: "box", at: [0, 69, 3], size: [46, 46, 5], color: W, finish: "wood", round: 0.2 },
      { shape: "box", at: [-20, 21, 4], size: [5, 42, 5], color: DW }, { shape: "box", at: [20, 21, 4], size: [5, 42, 5], color: DW },
      { shape: "box", at: [-20, 21, 42], size: [5, 42, 5], color: DW }, { shape: "box", at: [20, 21, 42], size: [5, 42, 5], color: DW },
      { shape: "box", at: [0, 43, 23], size: [46, 6, 46], color: c1, finish: "cloth", round: 0.3 },
    ] },
    { id: "treadmill", what: "gym treadmill running machine", think: "A low deck with a belt, two leaning posts, a handrail, a console with a lit screen.", use: "decor", places: 0, parts: [
      { shape: "box", at: [-8, 9, 31], size: [124, 12, 58], color: DARK, round: 0.3 }, { shape: "box", at: [-8, 16, 31], size: [112, 3, 46], color: NEUTRALS["dark grey"] },
      { shape: "box", at: [48, 70, 5], size: [6, 112, 6], color: ST, finish: "metal", tilt: 8 }, { shape: "box", at: [48, 70, 57], size: [6, 112, 6], color: ST, finish: "metal", tilt: 8 },
      { shape: "box", at: [34, 104, 57], size: [44, 5, 5], color: DARK }, { shape: "box", at: [56, 126, 31], size: [26, 18, 60], color: DARK, round: 0.3 },
      { shape: "panel", at: [56, 127, 62], size: [18, 11, 1], color: look.accent, glow: true },
    ] },
    { id: "rickshaw", what: "cycle rickshaw with a hood", think: "Three wheels as discs with hubs, a frame and handlebar at the front (+x), a padded seat and back behind, a hood on two rods.", use: "vehicle", places: 2, seatHeight: 62, seatX: [-52, 42], drive: { seat: [42, 91], bar: [72, 114], pedals: [32, 36] }, parts: [
      { shape: "ball", at: [-52, 34, 4], size: [68, 68, 5], color: DARK }, { shape: "ball", at: [84, 34, 48], size: [68, 68, 5], color: DARK }, { shape: "ball", at: [84, 34, 51], size: [16, 16, 4], color: ST },
      { shape: "cyl", at: [22, 50, 48], size: [120, 5, 5], color: c3, finish: "metal", lie: true }, { shape: "box", at: [-4, 34, 48], size: [44, 5, 70], color: c3 },
      { shape: "box", at: [84, 82, 48], size: [5, 62, 5], color: ST, finish: "metal", tilt: -14 }, { shape: "box", at: [72, 114, 48], size: [8, 8, 46], color: DARK, round: 0.6 },
      { shape: "box", at: [40, 62, 48], size: [5, 44, 5], color: ST, finish: "metal" }, { shape: "box", at: [42, 87, 48], size: [24, 8, 18], color: DARK, round: 0.6 }, { shape: "ball", at: [32, 36, 52], size: [22, 22, 4], color: ST, finish: "metal" },
      { shape: "box", at: [-52, 55, 48], size: [78, 14, 80], color: c1, finish: "cloth", round: 0.3 }, { shape: "box", at: [-88, 92, 48], size: [9, 62, 80], color: c1, finish: "cloth", round: 0.4, tilt: -8 },
      { shape: "box", at: [-94, 138, 6], size: [4, 96, 4], color: DARK }, { shape: "box", at: [-94, 138, 90], size: [4, 96, 4], color: DARK }, { shape: "box", at: [-56, 188, 48], size: [92, 8, 90], color: c2, finish: "cloth", round: 0.7 },
      { shape: "box", at: [-52, 50, 92], size: [80, 30, 4], color: look.accent, round: 0.3 }, { shape: "ball", at: [-52, 34, 94], size: [68, 68, 5], color: DARK }, { shape: "ball", at: [-52, 34, 97], size: [16, 16, 4], color: ST },
    ] },
  ];
};

export function builderSystem(style: TemplateId, look: Look): string {
  const colours = [...look.clothes.map((c, i) => `paint ${i + 1} ${c}`), `accent ${look.accent}`, ...Object.entries(NEUTRALS).map(([n, c]) => `${n} ${c}`)].join(", ");
  const ex = examples(look);
  return `${STAFF.build.opening}
You build ONE set piece for this script as a small model made of simple solids with real sizes, so it is recognised at a glance. A program draws it from your parts; your parts are all it has.
You do NOT decide: where it stands in the room, who uses it, the camera.

HOW A PIECE IS BUILT
- Anything people stand UNDER (a canopy, awning, tent roof, arch, shop shade, goalpost bar) has its underside at 250 or higher and stands on thin poles at its two ends: nothing of it crosses the space between 0 and 240 except those poles, so it never hides a face.
- Units are centimetres. A grown person is 170 tall. Origin: floor level, the MIDDLE of the piece's width, its BACK. x goes right, y goes UP, z comes towards the viewer.
- A part: { shape, at: [x, y, z] = its CENTRE, size: [width, height, depth], color }. A box 40 high standing on the floor has y = 20.
- shape: ${SOLIDS.join(" | ")}. cyl and cone stand upright; "lie": true lays one along x (an axle, a barbell). A thin ball (depth 4 or 5) is a DISC facing the viewer: wheels, clock faces, plates; give a wheel a hub (a smaller, lighter disc in front of the tyre). panel = a thin board (a sign, a screen). Optional: round 0..1, tilt (degrees, positive leans right), label (max 2 words painted on it, in the script's language), glow: true (a bulb, a lit screen), finish: plain | wood | metal | cloth | glass | brick | leaf | water.
- 6 to 16 parts, enough to READ: a treadmill is a deck, a belt, two posts, a console, a handrail; not one box. No tiny details: a part under 4 cm thick becomes a mere line. Parts touch or overlap where they join; nothing floats; nothing below y = 0.
- color: ONLY these: ${colours}. Use 2 to 4 of them.
- The stage is only 320 wide, so build real but COMPACT: chair 50 wide x 92 high; bench 120 x 85; sofa 170 x 85; bed 190 x 60; table 110 x 75; desk 110 x 75; door 95 x 210; fridge 70 x 170; shop counter 160 x 95; treadmill 140 x 135; rickshaw 190 x 190; motorbike 180 x 110; bus 250 x 190; tree 180 x 330; street lamp 50 x 290; wall clock 40 x 40; window 110 x 110; TV 100 x 60. Never wider than 250, never deeper than 100.
- use: ${USES.join(" | ")} (given in the order; keep it). It decides how people use the piece, so make it true:
  seat, table, vehicle, bed: "places" = how many people it takes (1 to 3), "seatHeight" = the height in cm of the top of the surface they sit or lie on (a chair 46, a bed 54, a rickshaw seat 62), "seatX" = the x of each place, at least 60 apart, inside the piece. There must be a real part whose top is at that height.
  bed: the pillow at the LEFT end (-x), the mattress top = seatHeight, a blanket under 40 thick over the right half.
  vehicle: it faces RIGHT (+x); the driver's place is the front-most seatX. A vehicle somebody pedals or steers also gives "drive": { "seat": [x, top of the saddle or driver's seat], "bar": [x, height of the handlebar or wheel grip], "pedals": [x, height of the crank centre] (pedalled only) }. A rickshaw's or cycle's saddle is about 25 higher than the passengers' seat, the handlebar about 25 above the saddle and 30 in front of it, the crank low under the saddle; draw a part at each.
  counter: about 90 high; the block people are served over is in the FRONT of the depth, shelves or a back wall behind it; the keeper stands between.
  doorway: an opening 90 wide and at least 205 high that a person walks through: two posts and a lintel, an open door leaf at the side if you like. NO solid panel across the opening.
  wall, or a screen that hangs: build it from its own bottom edge (y = 0) and give "hangs" = how many cm above the floor its bottom is, 150 or more.
- ${WRITING[style].build}

${ex.map((e) => `Example order: ${e.id}, "${e.what}", use ${e.use}\nExample answer: ${JSON.stringify(e)}`).join("\n")}

Return ONLY JSON: { "id", "what", "think" (one sentence: its main parts and sizes), "use", "places", "seatHeight", "seatX", "drive", "hangs", "parts": [...] }`;
}

const triple = z.preprocess((v) => (Array.isArray(v) ? v.slice(0, 3).map((x) => (typeof x === "string" ? parseFloat(x) : x)) : undefined), z.array(z.number()).length(3).optional().catch(undefined));
export const BuilderSchema = z.object({
  use: str(10), places: num, seatHeight: num, hangs: num,
  drive: z.preprocess((v) => (v && typeof v === "object" ? v : undefined), z.object({ seat: z.array(z.coerce.number()).min(2).optional().catch(undefined), bar: z.array(z.coerce.number()).min(2).optional().catch(undefined), pedals: z.array(z.coerce.number()).min(2).optional().catch(undefined) }).optional().catch(undefined)),
  seatX: z.preprocess((v) => (Array.isArray(v) ? v.map(Number).filter(Number.isFinite).slice(0, 3) : typeof v === "number" ? [v] : []), z.array(z.number())),
  parts: arr(z.object({ shape: str(10), at: triple, size: triple, color: str(9), round: num, tilt: num, lie: bool, label: str(24), glow: bool, finish: str(8) }), 28),
});
export type BuilderRaw = z.infer<typeof BuilderSchema>;

const SHAPE_OF: Record<string, Solid["shape"]> = { cylinder: "cyl", tube: "cyl", pole: "cyl", sphere: "ball", circle: "ball", cube: "box", rect: "box", plane: "panel", board: "panel", sheet: "panel" };
const FINISHES = ["plain", "wood", "metal", "cloth", "glass", "brick", "leaf", "water"] as const;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const r1 = (v: number) => Math.round(v * 10) / 10;
/** the most a piece may be, in cm: wider or taller is scaled down whole */
const MAX_W = 250, MAX_H = 380, MAX_D = 100;

/**
 * Puts a built piece right: bad parts are dropped, it stands on the floor against the back, centred on its
 * middle, no bigger than the stage, in the reel's colours; `size` is measured from the parts; where people
 * sit is at a sensible height, inside the piece and at least 60 cm apart. Null when there is nothing to draw.
 */
export function repairBuild(raw: BuilderRaw, order: BriefPiece, allowed: string[]): Build | null {
  let parts: Solid[] = [];
  // a label is a sign's own words ("চা", "PHARMACY"); one that only names the piece itself ("সিংহাসন" painted on a
  // throne, "TABLE" on a table) is a model writing its caption onto the art, and is dropped
  const own = `${order.id} ${order.what}`.toLowerCase();
  const signy = /sign|board|banner|poster|shop|store|stall|plaque|signboard|নাম|সাইন|ব্যানার|দোকান|বোর্ড/i.test(own);
  const caption = (l: string) => { const w = l.trim().toLowerCase(); return !signy && (!!w && (own.includes(w) || /[\u0980-\u09ff]/.test(w) && w.length >= 3 && !/\d/.test(w))); };
  for (const p of raw.parts) {
    const shape = pick(SOLIDS, SHAPE_OF[(p.shape ?? "").toLowerCase()] ?? p.shape, "box");
    if (!p.at || !p.size || p.size.some((v) => !(v > 0))) continue;
    parts.push({
      shape, at: [p.at[0], p.at[1], p.at[2]], size: [p.size[0], p.size[1], p.size[2]], color: snapColour(p.color, allowed),
      ...(p.round !== undefined ? { round: clamp(p.round, 0, 1) } : {}), ...(p.tilt ? { tilt: clamp(p.tilt, -90, 90) } : {}), ...(p.lie ? { lie: true } : {}),
      ...(p.label && !caption(p.label) ? { label: p.label.slice(0, 24) } : {}), ...(p.glow ? { glow: true } : {}), ...(p.finish && (FINISHES as readonly string[]).includes(p.finish) ? { finish: p.finish as Solid["finish"] } : {}),
    });
  }
  parts = parts.slice(0, 20);
  if (parts.length < 2) return null;
  const bounds = () => ({
    x0: Math.min(...parts.map((p) => p.at[0] - p.size[0] / 2)), x1: Math.max(...parts.map((p) => p.at[0] + p.size[0] / 2)),
    y0: Math.min(...parts.map((p) => p.at[1] - p.size[1] / 2)), y1: Math.max(...parts.map((p) => p.at[1] + p.size[1] / 2)),
    z0: Math.min(...parts.map((p) => p.at[2] - p.size[2] / 2)), z1: Math.max(...parts.map((p) => p.at[2] + p.size[2] / 2)),
  });
  let b = bounds();
  const use: Use = order.use !== "decor" ? order.use : pick(USES, raw.use, "decor");
  // a piece on the wall is modelled from its own bottom edge; how high it hangs is a number beside it
  // a piece that stands on the floor never hangs, whatever "hangs" says: a desk with a monitor on it has legs
  // that reach the floor (its lowest part starts at y 0), a TV on the wall does not
  const standing = b.y0 <= 12 && b.y1 - b.y0 > 60;
  const hung = !standing && (use === "wall" || (use === "screen" && (raw.hangs !== undefined || b.y0 > 40)) || (raw.hangs !== undefined && raw.hangs > 20 && use === "decor" && b.y1 - b.y0 < 140));
  // the engine hangs wall pieces at 150 cm or higher
  const hangs = hung ? clamp(raw.hangs ?? b.y0, 150, 300) : undefined;
  // whole-piece moves: onto the floor, against the back, centred, and scaled to fit the stage
  const k = Math.min(1, MAX_W / Math.max(1, b.x1 - b.x0), MAX_H / Math.max(1, b.y1 - b.y0));
  const cx = (b.x0 + b.x1) / 2;
  // a piece deeper than the stage's furniture row is flattened towards the back, not shrunk
  const kz = k * Math.min(1, MAX_D / Math.max(1, (b.z1 - b.z0) * k));
  parts = parts.map((p) => ({ ...p, at: [(p.at[0] - cx) * k, (p.at[1] - b.y0) * k, (p.at[2] - b.z0) * kz] as Solid["at"], size: [p.size[0] * k, p.size[1] * k, p.size[2] * kz] as Solid["size"] }));
  parts = parts.map((p) => ({ ...p, at: [r1(clamp(p.at[0], -400, 400)), r1(clamp(p.at[1], 0, 500)), r1(clamp(p.at[2], -50, 300))] as Solid["at"], size: [r1(clamp(p.size[0], 1, 800)), r1(clamp(p.size[1], 1, 500)), r1(clamp(p.size[2], 1, 400))] as Solid["size"] })).filter((p) => SolidSchema.safeParse(p).success);
  if (parts.length < 2) return null;
  b = bounds();
  const w = b.x1 - b.x0, h = b.y1;
  const size: Build["size"] = [r1(clamp(w, 10, 800)), r1(clamp(h, 5, 500)), r1(clamp(b.z1 - Math.min(0, b.z0), 2, 400))];
  // where people go
  const takes = use === "seat" || use === "bed" || use === "vehicle" || use === "table";
  let places = !takes ? (use === "counter" ? 1 : 0) : Math.round(clamp(raw.places ?? (use === "vehicle" ? 2 : use === "table" ? 0 : 1), use === "table" ? 0 : 1, 3));
  // as many as fit 60 cm apart
  while (places > 1 && w < 60 * (places - 1) + 30) places--;
  let seatHeight: number | undefined, seatX: number[] | undefined;
  if (takes && places > 0) {
    const d = use === "bed" ? 55 : use === "vehicle" ? 70 : 45;
    seatHeight = raw.seatHeight !== undefined && raw.seatHeight >= 15 && raw.seatHeight <= Math.min(160, h) ? r1(raw.seatHeight * k) : Math.min(d, Math.max(15, r1(h * 0.6)));
    const given = raw.seatX.map((x) => (x - cx) * k).filter((x) => Math.abs(x) <= w / 2).sort((x, y) => x - y).slice(0, places);
    const apart = given.every((x, i) => i === 0 || x - given[i - 1] >= 60);
    const step = Math.max(60, Math.min(90, w / places));
    seatX = (given.length === places && apart ? given : Array.from({ length: places }, (_, i) => (i - (places - 1) / 2) * step)).map(r1);
  }
  // a driven vehicle's saddle, handlebar and pedals, in the piece's own cm like its parts
  const pt = (q: number[] | undefined): [number, number] | undefined => (q && Number.isFinite(q[0]) && Number.isFinite(q[1]) ? [r1(clamp((q[0] - cx) * k, -400, 400)), r1(clamp(q[1] * k, 0, 300))] : undefined);
  const dSeat = pt(raw.drive?.seat), dBar = pt(raw.drive?.bar), dPed = pt(raw.drive?.pedals);
  const drive = use === "vehicle" && dSeat && dBar ? { seat: dSeat, bar: dBar, ...(dPed ? { pedals: dPed } : {}) } : undefined;
  const out = BuildSchema.safeParse({ id: order.id.slice(0, 24), what: order.what.slice(0, 80), use, size, places, ...(seatHeight !== undefined ? { seatHeight, seatX } : {}), ...(hangs !== undefined ? { hangs: r1(hangs) } : {}), ...(drive ? { drive } : {}), parts });
  return out.success ? out.data : null;
}

/** The plain stand-in: a labelled box of the right size and use (only when the kit has no version either). */
/** a plain well-made one of the kinds a story sets down most, by the words: no label, no box */
const PLAIN: [RegExp, (a: string, s: number) => Solid[]][] = (() => {
  type O = Partial<Solid>; const S = (shape: Solid["shape"], at: number[], size: number[], color: string, o: O = {}) => ({ shape, at, size, color, ...o }) as Solid, N = NEUTRALS, k = (l: Solid[], s: number) => l.map((q) => ({ ...q, at: q.at.map((v) => v * s) as Solid["at"], size: q.size.map((v) => Math.max(1, v * s)) as Solid["size"] }));
  return [
    [/barrel|drum\b|tank|cistern|ড্রাম|ট্যাংক/i, (a, s) => k([S("cyl", [0, 50, 32], [62, 100, 62], a), ...[18, 50, 82].map((y) => S("cyl", [0, y, 32], [66, 5, 66], N["dark grey"])), S("cyl", [0, 101, 32], [54, 4, 54], N.black)], s)],
    [/fountain|well\b|ফোয়ারা|কুয়া/i, (_a, s) => k([S("cyl", [0, 20, 60], [130, 40, 120], N.grey), S("cyl", [0, 41, 60], [112, 3, 102], "#6fb5d8", { finish: "water" }), S("cyl", [0, 62, 60], [18, 60, 18], N.grey), S("cone", [0, 96, 60], [60, 14, 60], N.steel), S("ball", [0, 108, 60], [16, 22, 16], "#9fd4ee")], s)],
    [/statue|monument|idol|মূর্তি|ভাস্কর্য/i, (_a, s) => k([S("box", [0, 25, 30], [80, 50, 56], N.grey, { round: 0.1 }), S("box", [0, 53, 30], [90, 7, 62], N.steel), S("cone", [0, 98, 30], [52, 84, 40], "#c9b98a"), S("ball", [0, 152, 30], [32, 36, 32], "#c9b98a"), S("cyl", [-26, 118, 32], [11, 46, 11], "#c9b98a", { tilt: 28 }), S("cyl", [26, 134, 32], [11, 46, 11], "#c9b98a", { tilt: -34 })], s)],
    [/plant|bush|flower|sapling|গাছ|টব|ফুল/i, (_a, s) => k([S("cone", [0, 20, 26], [44, 40, 44], "#b8673f"), S("cyl", [0, 40, 26], [48, 7, 48], "#a4552f"), S("cyl", [0, 62, 26], [6, 44, 6], N["dark wood"]), S("ball", [-18, 84, 26], [46, 42, 40], N.leaf), S("ball", [20, 88, 22], [48, 44, 40], "#5fae62"), S("ball", [0, 112, 26], [46, 44, 40], N.leaf)], s)],
    [/machine|generator|engine|control|console|computer|vending|atm\b|মেশিন|যন্ত্র|জেনারেটর/i, (a, s) => k([S("box", [0, 72, 30], [92, 136, 58], N.steel, { round: 0.12, finish: "metal" }), S("box", [0, 142, 30], [98, 8, 62], a), S("panel", [0, 104, 61], [66, 36, 3], N.glass, { glow: true }), ...[-24, -8, 8, 24].map((x, i) => S("ball", [x, 74, 61], [10, 10, 5], ["#c8382c", "#e2b13a", "#5fbf6a", a][i])), S("box", [0, 34, 60], [58, 20, 4], N.black, { round: 0.2 }), S("box", [0, 3, 30], [84, 6, 50], N["dark grey"])], s)],
    [/shelf|rack|cupboard|wardrobe|almirah|bookcase|তাক|আলমারি/i, (a, s) => k([S("box", [0, 85, 20], [104, 170, 38], N["dark wood"], { round: 0.06 }), ...[24, 62, 100, 138].flatMap((y, r) => [S("box", [0, y + 6, 36], [94, 32, 10], "#5a3a22"), ...[-30, -6, 20].map((x, i) => S("box", [x, y + 4, 41], [16 + ((i + r) % 3) * 4, 26 - ((i * 5 + r * 3) % 8), 6], [a, N.cream, "#3f7f8a", "#c8553c"][(i + r) % 4]))])], s)],
    [/cart|trolley|wagon|stall|kiosk|ঠেলা|ভ্যান|দোকান/i, (a, s) => k([S("box", [0, 62, 40], [150, 40, 70], a, { round: 0.1 }), S("box", [0, 84, 40], [160, 6, 78], N["light wood"]), S("cyl", [-68, 130, 14], [6, 92, 6], N["dark wood"]), S("cyl", [68, 130, 14], [6, 92, 6], N["dark wood"]), S("box", [0, 180, 40], [176, 12, 92], N.cream, { round: 0.3 }), S("ball", [-46, 24, 78], [48, 48, 7], N.black), S("ball", [46, 24, 78], [48, 48, 7], N.black), S("ball", [-46, 24, 82], [14, 14, 4], N.steel), S("ball", [46, 24, 82], [14, 14, 4], N.steel)], s)],
    [/stone|rock|boulder|পাথর/i, (_a, s) => k([S("ball", [0, 32, 34], [110, 70, 72], N.grey), S("ball", [-34, 22, 48], [62, 48, 50], "#8a8f97"), S("ball", [38, 18, 46], [48, 38, 42], "#a6abb2")], s)],
    [/sign ?(?:post|board)|\bpole\b|milestone|সাইনবোর্ড|খুঁটি/i, (a, s) => k([S("cyl", [0, 85, 12], [9, 170, 9], N["dark wood"]), S("panel", [0, 146, 18], [92, 44, 5], a), S("panel", [0, 146, 21], [82, 34, 2], N.cream)], s)],
    [/\b(?:tent|hut|shed|shelter)\b|তাঁবু|ছাউনি/i, (a, s) => k([S("cone", [0, 85, 70], [200, 170, 140], a, { finish: "cloth" }), S("cone", [0, 58, 136], [64, 116, 12], N.black)], s)],
  ];
})();
export function boxBuild(order: BriefPiece, look: Look): Build {
  const s = order.size === "small" ? 0.6 : order.size === "large" ? 1.5 : 1;
  const [a, c] = [look.accent, NEUTRALS["light wood"]];
  const label = order.what.split(/\s+/).slice(0, 2).join(" ").slice(0, 24);
  const B = (at: number[], size: number[], color: string, extra: Partial<Solid> = {}): Solid => ({ shape: "box", at: at as Solid["at"], size: size as Solid["size"], color, round: 0.15, ...extra });
  const by: Record<Use, () => Partial<Build> & { parts: Solid[] }> = {
    seat: () => ({ places: order.size === "small" ? 1 : 2, seatHeight: 45, parts: [B([0, 22, 22], [order.size === "small" ? 50 : 130, 45, 45], c), B([0, 66, 3], [order.size === "small" ? 50 : 130, 44, 6], a)] }),
    bed: () => ({ places: 1, seatHeight: 54, parts: [B([0, 22, 45], [190, 44, 90], c), B([0, 48, 45], [186, 12, 86], NEUTRALS.white, { round: 0.4 }), B([-70, 59, 45], [40, 10, 52], NEUTRALS.cream, { round: 0.8 }), B([40, 58, 45], [100, 9, 88], a, { round: 0.6 })] }),
    table: () => ({ places: 0, parts: [B([0, 72, 35], [120, 6, 70], c), B([-54, 35, 35], [6, 70, 60], NEUTRALS["dark wood"]), B([54, 35, 35], [6, 70, 60], NEUTRALS["dark wood"])] }),
    counter: () => ({ places: 1, parts: [B([0, 47, 30], [160, 94, 60], c), B([0, 96, 30], [168, 5, 66], a, { label })] }),
    doorway: () => ({ parts: [B([-46, 105, 8], [10, 210, 16], NEUTRALS["dark wood"]), B([46, 105, 8], [10, 210, 16], NEUTRALS["dark wood"]), B([0, 211, 8], [102, 12, 16], NEUTRALS["dark wood"]), B([58, 102, 30], [6, 200, 44], c)] }),
    vehicle: () => ({ places: 2, seatHeight: 62, seatX: [-45, 45], parts: [B([0, 62, 48], [190, 56, 90], a, { round: 0.4, label }), B([-45, 96, 48], [70, 14, 80], NEUTRALS.cream, { round: 0.4 }), { shape: "ball", at: [-60, 30, 94], size: [60, 60, 5], color: NEUTRALS.black }, { shape: "ball", at: [60, 30, 94], size: [60, 60, 5], color: NEUTRALS.black }, { shape: "ball", at: [-60, 30, 97], size: [16, 16, 4], color: NEUTRALS.steel }, { shape: "ball", at: [60, 30, 97], size: [16, 16, 4], color: NEUTRALS.steel }] }),
    screen: () => ({ hangs: 150, parts: [{ shape: "panel", at: [0, 30, 3], size: [100, 60, 6], color: NEUTRALS.black }, { shape: "panel", at: [0, 30, 6], size: [92, 52, 2], color: NEUTRALS.glass, glow: true }] }),
    light: () => ({ parts: [{ shape: "cyl", at: [0, 90, 10], size: [8, 180, 8], color: NEUTRALS["dark grey"] }, { shape: "cone", at: [0, 195, 10], size: [44, 34, 44], color: a, glow: true }] }),
    wall: () => ({ hangs: 150, parts: [{ shape: "panel", at: [0, 45 * s, 3], size: [110 * s, 90 * s, 5], color: NEUTRALS.cream, label }, { shape: "panel", at: [0, 45 * s, 1], size: [118 * s, 98 * s, 2], color: NEUTRALS["dark wood"] }] }),
    decor: () => ({ parts: [B([0, 50 * s, 30 * s], [90 * s, 100 * s, 60 * s], c, { label }), B([0, 104 * s, 30 * s], [96 * s, 8 * s, 64 * s], a)] }),
  };
  const own = order.use === "decor" ? PLAIN.find(([re]) => re.test(order.what))?.[1](a, s) : undefined, d: Partial<Build> & { parts: Solid[] } = own ? { parts: own } : by[order.use]();
  const x0 = Math.min(...d.parts.map((p) => p.at[0] - p.size[0] / 2)), x1 = Math.max(...d.parts.map((p) => p.at[0] + p.size[0] / 2));
  const y1 = Math.max(...d.parts.map((p) => p.at[1] + p.size[1] / 2)), z1 = Math.max(...d.parts.map((p) => p.at[2] + p.size[2] / 2));
  const places = d.places ?? 0;
  return BuildSchema.parse({ id: order.id.slice(0, 24), what: order.what.slice(0, 80), use: order.use, size: [r1(x1 - x0), r1(y1), r1(z1)], places, ...(d.seatHeight ? { seatHeight: d.seatHeight, ...(order.use === "bed" ? {} : { seatX: d.seatX ?? (places === 2 ? [-35, 35] : [0]) }) } : {}), ...(d.hangs !== undefined ? { hangs: d.hangs } : {}), parts: d.parts });
}

/** one ordered piece, as it will stand in the set: a build, or (the safety net) the old kit's piece */
export type BuiltPiece = { order: BriefPiece; build?: Build; kit?: string; source: Source };

export const buildFallback = (order: BriefPiece, place: BriefPlace, look: Look): Omit<BuiltPiece, "source"> => {
  const kit = kitFor(order, place.indoor);
  return kit ? { order, kit } : { order, build: boxBuild(order, look) };
};

export async function buildPiece(call: Caller | null, style: TemplateId, order: BriefPiece, place: BriefPlace, look: Look, story: string, deadline?: number, language: "bn" | "en" = "bn"): Promise<BuiltPiece> {
  const allowed = allowedColours(look);
  const { value, source } = await ask<BuilderRaw, Omit<BuiltPiece, "source">>(call, "sets", {
    system: builderSystem(style, look),
    user: `Story: ${story}\nIt stands in: ${place.name} (${place.indoor ? "indoors" : "outdoors"}, ${place.time}).\nOrder: id "${order.id}", "${order.what}", use ${order.use}, size ${order.size}.\nAny label is written in ${language === "bn" ? "Bangla (বাংলা)" : "English"}. Build it. Return the JSON now. Keep the id "${order.id}".`,
    schema: BuilderSchema,
    repair: (raw) => { const build = repairBuild(raw, order, allowed); return build ? { order, build } : null; },
    fallback: () => buildFallback(order, place, look),
    maxTokens: STAFF.build.maxTokens, temperature: STAFF.build.temperature, timeoutMs: STAFF.build.timeoutMs, deadline, label: `set builder (${order.id})`,
  });
  return { ...value, source };
}
