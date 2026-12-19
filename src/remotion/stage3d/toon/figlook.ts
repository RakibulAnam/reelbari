import type { Look, Mark } from "../../stage/design";
import { cleanLook } from "../../stage/lookclean";
import { dimsOf } from "../../character/body/proportions";
import { readFigure, type Figure, type HairKind, type HeadWear } from "../../character/body/types";
import { backMarks } from "../../character/look/compile";
import { faceKitMarks } from "../../character/look/face";
import { HEADWEAR_INFO, hairMarks, headwearMarks } from "../../character/look/hair";
import type { FaceKit, HairStyle, Headwear } from "../../character/look/types";
import { INK, mix, shade, type P2, type Pen } from "./toon";

/**
 * Toon World people from the COMPOSED BODY (character/body Figure, MASTER items 22 and 38): the 3D style draws a
 * person as a flat toon card, and until now a figure reached the card only as a jacket colour, a dress colour and
 * three builds, so a lungi, a saree, a burqa and a panjabi all came out as "a dress" and every head was the same.
 *
 * Two halves:
 *  - `lookFromFigure` turns a figure into the engine's designed look (stage/design.ts Look), which the card's own
 *    designed-look drawing already turns into ink: the kit's hair shapes, the headwear, facial hair and glasses,
 *    every garment with its length, cut, pattern and second colour (a chequered lungi, a sari with its border, a
 *    knee-long panjabi over pajama, an ankle-long burqa), the height and weight of the body.
 *  - `drawFigureWear` draws what a Look cannot hold (its extras only live on the head and the back): the orna over
 *    both shoulders, the sari's anchal across the chest, a gamchha on the shoulder, a scarf, a belt or a cross-belt,
 *    a lanyard, bangles, a watch and an old person's cane. It is called by the card in three layers.
 *
 * Pure apart from the pen; nothing here throws (a broken figure gives undefined, and the card falls back).
 */

/** the body's sixteen hair kinds as the look kit's hair styles (the nearest silhouette) */
const HAIR: Record<HairKind, HairStyle> = {
  short: "crew", crew: "crew", spiky: "spiky", sidepart: "side_part", curly: "curly", wavy: "wavy_long", bald: "bald", receding: "receding",
  thin: "white_thin", bowl: "bowl", bob: "bob", long: "loose_long", bun: "bun", braid: "long_braid", ponytail: "ponytail", plaits: "two_plaits",
};
/** the body's headwear slot as the look kit's headwear */
const HEAD: Record<HeadWear, Headwear> = { none: "none", hijab: "hijab", anchal: "anchal_head", topi: "tupi", gamchha: "gamcha_head", cap: "cap", beret: "beret" };
const FACIAL = { none: "clean", stubble: "stubble", moustache: "moustache_thick", beard: "beard_short", longBeard: "beard_long" } as const;

type Garment = Look["top"];
const SLEEVE = (s: string): Garment["sleeves"] => (s === "none" ? "none" : s === "long" ? "long" : "short");

/** the figure's top as a designed garment */
function topOf(f: Figure): Garment {
  const u = f.upper;
  const base = { color: u.color, ...(u.color2 ? { color2: u.color2 } : {}), pattern: u.pattern, sleeves: SLEEVE(u.sleeves) };
  switch (u.kind) {
    // a sari's blouse stops under the chest: the bare midriff is the sari's own look
    case "blouse": return { ...base, length: "chest", cut: "fitted" };
    case "burqa": return { ...base, length: "ankle", cut: "flared", sleeves: "long", pattern: "plain" };
    case "panjabi": return { ...base, length: u.length, cut: "straight" };
    case "kameez": return { ...base, length: u.length, cut: u.length === "knee" ? "flared" : "straight" };
    case "tshirt": case "vest": return { ...base, length: u.length, cut: "fitted" };
    default: return { ...base, length: u.length, cut: "straight" };
  }
}
/** the figure's lower garment as a designed garment (none under a burqa) */
function bottomOf(f: Figure): Garment | undefined {
  const l = f.lower, child = f.age === "child";
  const base = { color: l.color, ...(l.color2 ? { color2: l.color2 } : {}), pattern: l.pattern };
  switch (l.kind) {
    case "none": return undefined;
    case "lungi": return { ...base, length: l.tucked ? "knee" : "ankle", cut: "draped" };
    case "saree": return { ...base, pattern: l.pattern === "plain" ? "border" : l.pattern, ...(l.color2 ? {} : { color2: "#e2b544" }), length: "ankle", cut: "draped" };
    case "skirt": return { ...base, length: child ? "knee" : "ankle", cut: "flared" };
    case "shorts": return { ...base, length: "knee", cut: "straight" };
    case "salwar": return { ...base, length: "ankle", cut: "flared" };
    case "jeans": return { ...base, length: "ankle", cut: "fitted" };
    default: return { ...base, length: "ankle", cut: "straight" };
  }
}

const cache = new WeakMap<object, Look | null>();

/**
 * A composed figure as the engine's designed look. `marks` are the look kit's own face marks the figure carries
 * (a tip, kajal, a nose, a crown the head slot does not know: wire.ts figureFromLook puts them there). Cached per
 * figure object, so a card asking every frame costs nothing.
 */
export function lookFromFigure(raw: unknown, marks?: readonly Mark[]): Look | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const hit = cache.get(raw);
  if (hit !== undefined) return hit ?? undefined;
  let out: Look | undefined;
  try {
    const f = readFigure(raw);
    if (f) {
      const D = dimsOf(f);
      const hw = HEAD[f.head] ?? "none", hides = HEADWEAR_INFO[hw]?.hides ?? "none";
      let hair = f.hair === "bald" ? [] : hairMarks(HAIR[f.hair] ?? "crew", f.hairColor);
      if (hides === "all") hair = [];
      else if (hides === "top") hair = hair.filter((m) => m.behind || m.at[1] > -0.2);
      // a burqa's hood is a hijab in the burqa's own cloth
      const headCol = f.upper.kind === "burqa" ? f.upper.color : f.headColor;
      const kit: FaceKit = {
        shape: "oval", eyes: "almond", brows: "straight", nose: "straight", mouth: "small", facialHair: FACIAL[f.facial] ?? "clean",
        facialHairColor: f.hairColor, glasses: f.acc.includes("glasses") ? "round" : "none", glassesColor: "#2a2430",
        forehead: "none", makeup: "none", ageLines: f.age === "old" ? 0.6 : 0, mole: false,
      };
      // facial hair and glasses first (they read at a glance), then the kit's marks the figure brought along
      const own = faceKitMarks(kit, f.skin, f.hairColor);
      const face = [...headwearMarks(hw, headCol, f.upper.color2 ?? "#f7f5ef"), ...own, ...(Array.isArray(marks) ? marks : [])].slice(0, 8);
      const extras: Look["extras"] = [];
      if (f.acc.includes("schoolbag")) extras.push({ on: "back", what: "school bag", marks: backMarks("school_bag", shade(f.upper.color, 0.75)) });
      const bottom = bottomOf(f);
      const weight = f.build === "thin" ? -0.55 : f.build === "heavy" ? 0.75 : 0;
      out = cleanLook({
        says: `${f.age} ${f.upper.kind}${bottom ? ` and ${f.lower.kind}` : ""}`,
        height: Math.max(0.55, Math.min(1.2, D.tall)), weight, skin: f.skin, hair, face, top: topOf(f), ...(bottom ? { bottom } : {}),
        // bare feet show the skin, a little darker; sandals and shoes their own colour
        shoes: f.feet === "barefoot" ? shade(f.skin, 0.82) : f.footColor, extras,
      });
    }
  } catch { out = undefined; }
  cache.set(raw, out ?? null);
  return out;
}

/** the figure on the character, read once per character object (null: none or unreadable) */
const figCache = new WeakMap<object, Figure | null>();
export function figureOf(c: unknown): Figure | null {
  const raw = c && typeof c === "object" ? (c as { figure?: unknown }).figure : undefined;
  if (!raw || typeof raw !== "object") return null;
  let f = figCache.get(raw);
  if (f === undefined) { try { f = readFigure(raw); } catch { f = null; } figCache.set(raw, f); }
  return f;
}

/** the old body's stoop for the card's own pose (degrees), from the figure's proportions */
export const stoopOf = (f: Figure | null | undefined): number => { try { return f ? dimsOf(f).stoop : 0; } catch { return 0; } };

/**
 * Where the card's body is this frame, in design-canvas units (y down, facing +x): the drawing's own joints, so the
 * drape follows a lean, a sit or a bow.
 */
export type WearFrame = {
  /** shoulder line centre, hip point, neck, torso centre */
  sh: P2; hp: P2; neck: P2; tc: P2;
  /** the torso blob's half width and half height */
  ta: number; tb: number;
  /** the spine's up vector (unit) */
  ux: number; uy: number;
  /** hands, elbows, feet, the floor's y */
  haN: P2; elN: P2; haF: P2; elF: P2; floor: number;
  /** head width unit (the pen's u) and head height */
  u: number; HH: number;
  ow: number;
};

const add = (p: P2, across: number, up: number, F: WearFrame): P2 => [p[0] - F.uy * across + F.ux * up, p[1] + F.ux * across + F.uy * up];
const along = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const quad = (a: P2, k: P2, b: P2, n = 10): P2[] => { const o: P2[] = []; for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; o.push([s * s * a[0] + 2 * s * t * k[0] + t * t * b[0], s * s * a[1] + 2 * s * t * k[1] + t * t * b[1]]); } return o; };

/**
 * What the figure wears that a designed look cannot hold, in one of three layers:
 *  - "back": behind the body (the orna's tails, the anchal's fall, a costume tail);
 *  - "front": over the torso, under the head and the near arm (orna, anchal, gamchha, scarf, belts, lanyard);
 *  - "hands": over the near arm (bangles, a watch, the cane in the far hand).
 */
export function drawFigureWear(p: Pen, f: Figure, F: WearFrame, layer: "back" | "front" | "hands"): void {
  try {
    const { ta, tb, u, HH } = F;
    const rim = Math.max(1, 1.2 * u);
    const dc = f.drapeColor, border = f.lower.color2 ?? (f.lower.kind === "saree" ? "#e2b544" : shade(dc, 0.7));
    if (layer === "back") {
      if (f.drape === "orna") for (const s of [-1, 1]) { const top = add(F.tc, s * 0.55 * ta, 0.92 * tb, F), low = add(F.tc, s * 0.95 * ta, -0.55 * tb, F); p.band([top, along(top, low, 0.5), low], shade(dc, 0.82), 0.1 * HH, rim, "round"); }
      if (f.drape === "anchal") { const top = add(F.tc, -0.6 * ta, 0.9 * tb, F), low = add(F.tc, -1.15 * ta, -1.5 * tb, F); p.band(quad(top, add(F.tc, -1.05 * ta, 0.1 * tb, F), low), shade(dc, 0.85), 0.2 * HH, rim); }
      if (f.tail) { const a = add(F.hp, -0.6 * ta, 0.05 * tb, F), k: P2 = [a[0] - 0.5 * HH, a[1] + 0.25 * HH], b: P2 = [a[0] - 0.75 * HH, a[1] - 0.2 * HH]; p.band(quad(a, k, b), f.tail, 0.07 * HH, rim, "round"); }
      return;
    }
    if (layer === "front") {
      // a belt or a cross-belt, a lanyard, then the cloth over them
      if (f.acc.includes("belt")) { const a = add(F.tc, -1.02 * ta, -0.72 * tb, F), b = add(F.tc, 1.02 * ta, -0.72 * tb, F); p.band([a, b], "#4a3426", 0.045 * HH, rim); p.dot(...add(F.tc, 0.25 * ta, -0.72 * tb, F), 0.02 * HH, "#d9c27a"); }
      if (f.acc.includes("crossbelt")) p.band([add(F.tc, 0.6 * ta, 0.85 * tb, F), add(F.tc, -0.85 * ta, -0.75 * tb, F)], "#e9e4d6", 0.04 * HH, rim);
      if (f.acc.includes("lanyard")) { const n = add(F.neck, 0, -0.02 * HH, F), c = add(F.tc, 0.2 * ta, 0.15 * tb, F); p.stroke([add(n, -0.12 * HH, 0, F), c, add(n, 0.12 * HH, 0, F)], 1.6 * u, "#2f6fb8"); p.poly([add(c, -0.05 * HH, 0, F), add(c, 0.05 * HH, 0, F), add(c, 0.05 * HH, -0.09 * HH, F), add(c, -0.05 * HH, -0.09 * HH, F)], "#f7f5ef", rim); }
      if (f.drape === "orna") {
        // over both shoulders, dipping across the chest
        const l = add(F.tc, -0.62 * ta, 0.9 * tb, F), r = add(F.tc, 0.7 * ta, 0.9 * tb, F), dip = add(F.tc, 0.05 * ta, 0.25 * tb, F);
        p.band(quad(l, dip, r), dc, 0.11 * HH, rim, "round");
      } else if (f.drape === "anchal") {
        // the sari's end: up from the near hip, across the chest, over the far shoulder, with its border
        const a = add(F.tc, 0.9 * ta, -0.7 * tb, F), k = add(F.tc, 0.2 * ta, 0.2 * tb, F), b = add(F.tc, -0.62 * ta, 0.95 * tb, F), pts = quad(a, k, b);
        p.band(pts, dc, 0.2 * HH, rim);
        p.stroke(pts.map(([x, y]) => [x + F.ux * 0.075 * HH, y + F.uy * 0.075 * HH] as P2), 0.035 * HH, border);
      } else if (f.drape === "gamchha") {
        // a chequered cloth round the neck, both ends hanging down the chest
        const check = mix(dc, "#f7f5ef", 0.55);
        for (const sd of [-1, 1]) {
          const a = add(F.neck, sd * 0.13 * HH, -0.04 * HH, F), b = add(F.tc, sd * 0.38 * ta + 0.12 * ta, 0.05 * tb, F);
          p.band([a, b], dc, 0.085 * HH, rim);
          for (let i = 1; i < 5; i++) p.stroke([along(a, b, i / 5 - 0.015), along(a, b, i / 5 + 0.015)], 0.085 * HH, check);
        }
        p.band(quad(add(F.neck, -0.15 * HH, -0.03 * HH, F), add(F.neck, 0, -0.12 * HH, F), add(F.neck, 0.15 * HH, -0.03 * HH, F), 6), dc, 0.07 * HH, rim, "round");
      } else if (f.drape === "scarf") {
        const l = add(F.neck, -0.16 * HH, -0.06 * HH, F), r = add(F.neck, 0.16 * HH, -0.06 * HH, F);
        p.band(quad(l, add(F.neck, 0, -0.16 * HH, F), r), dc, 0.08 * HH, rim, "round");
        p.band([r, add(r, 0.02 * HH, -0.42 * HH, F)], dc, 0.07 * HH, rim);
      }
      return;
    }
    // hands: bangles on both wrists, a watch on the near one, the cane in the far hand to the floor
    const wrist = (el: P2, ha: P2, t: number): P2 => along(el, ha, t);
    if (f.acc.includes("bangles")) for (const [el, ha] of [[F.elF, F.haF], [F.elN, F.haN]] as const) for (const [t, c] of [[0.8, "#e2b544"], [0.87, "#c8323a"]] as const) { const q = wrist(el, ha, t); p.ell(q[0], q[1], 0.03 * HH, 0.014 * HH, null, 1.6 * u); p.ell(q[0], q[1], 0.03 * HH, 0.014 * HH, null, 0.9 * u); p.stroke([[q[0] - 0.028 * HH, q[1]], [q[0] + 0.028 * HH, q[1]]], 1.2 * u, c); }
    if (f.acc.includes("watch")) { const q = wrist(F.elN, F.haN, 0.82); p.ell(q[0], q[1], 0.022 * HH, 0.022 * HH, "#d9dde0", 1.4 * u); }
    if (f.acc.includes("cane")) { const h = F.haF; p.line([[h[0] + 0.02 * HH, h[1] - 0.05 * HH], [h[0] + 0.08 * HH, F.floor]], "#7a5230", 1.8 * u, true); p.line(quad([h[0] - 0.08 * HH, h[1] - 0.02 * HH], [h[0] - 0.04 * HH, h[1] - 0.12 * HH], [h[0] + 0.02 * HH, h[1] - 0.05 * HH], 6), "#7a5230", 1.8 * u, true); }
    void INK;
  } catch { /* a drape that cannot be drawn is left off; the person is still drawn */ }
}
