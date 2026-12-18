import { BASE, FLOOR, W, type Layout } from "./catalog";

/**
 * SURFACES (A9, MASTER §6 item 18): every line or area in a place where somebody can sit, stand or walk, with its
 * height. A roof, a bench, a bed edge, a rickshaw seat, a woven mat, a row of plastic chairs, ghat steps, a launch
 * deck, a bus roof. Crowds snap their rows to them (A1 × A9) and the nav graph (nav.ts) walks between them.
 *
 * Two sources, merged by `surfacesOf`:
 *  - the set's own pieces: a bench brings `bench.seat`, a hut brings `hut.roof`, a rickshaw brings `rickshaw.seat`
 *    and `rickshaw.roof`, every sit spot brings a one-seat surface of the same name. The piece draws itself.
 *  - surfaces the director declares (`readSurfaces`): mats, chairs, benches, steps, stands, a deck, a bus or train
 *    roof, a boat. These have no piece, so the crowd layer draws their support (crowd/supports.tsx): a person
 *    must never sit on thin air.
 *
 * Coordinates are stage px (the 1080×1920 stage). `z` is the floor line under the surface (draw order and size);
 * `a`→`b` is the front row's line (where a sitter's hips or a stander's feet are); further rows step back by `depth`
 * (smaller z, smaller people) and up by `rise`. Pure, lenient, never throws.
 */
export type Pt = { x: number; y: number };
export const SUPPORTS = ["floor", "mat", "chairs", "benches", "steps", "stands", "deck", "roof", "bus_roof", "train_roof", "boat", "bridge", "wall", "bed", "seat"] as const;
export type Support = (typeof SUPPORTS)[number];
export const SURFACE_KINDS = ["sit", "stand", "walk", "area"] as const;
export type SurfaceKind = (typeof SURFACE_KINDS)[number];
/** how a body rests on a surface: on the ground cross-legged, on an edge (legs hanging: chairs, benches, roofs), standing */
export type Rest = "sit_ground" | "sit_edge" | "stand";

export type Surface = {
  id: string; kind: SurfaceKind; support: Support;
  a: Pt; b: Pt;
  rows: number; rise: number; depth: number;
  /** floor line under the front row */
  z: number;
  /** px above the floor of the front row's line (0 on the floor) */
  height: number;
  capacity: number;
  /** 1 faces the camera, -1 faces away (a cinema, a prayer row from behind), 0 either */
  facing: 1 | -1 | 0;
  rest: Rest;
  /** the piece it belongs to (the stage draws that piece) or "floor" */
  layer: string;
  /** moves with a vehicle or the set (a launch deck, a bus roof): children never ride roofs of carriers (rule 22) */
  carrier: boolean;
  /** a high or unsafe place children may not be put on (roofs, walls, carrier tops) */
  noKids: boolean;
  /** drawn by the crowd layer (declared), not by a set piece */
  drawn: boolean;
};

/**
 * Perspective of the flat stage: how big a body standing on floor line y is, as a share of the rig's scale 1.
 * Fitted to the layout's own spots (the back row at FLOOR+222 is 0.86, the front at FLOOR+370 is 1.25), so a crowd
 * member and an actor standing side by side are the same size.
 */
export const HORIZON_Y = 1136;
export const depthScale = (y: number) => Math.max(0.1, Math.min(2.4, (y - HORIZON_Y) * 0.00264));
/** stage px per crowd-card unit (a card is 100 units tall for a grown-up) at floor line y */
export const unitAt = (y: number) => 5.4 * depthScale(y);

const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() && Number.isFinite(Number(v)) ? Number(v) : d);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const ident = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase().replace(/[^a-z0-9_.]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || undefined : undefined);

/** the default shape of each support: rows, rise and depth in card units, height of the line in card units, rest */
const SUPPORT_DEF: Record<Support, { kind: SurfaceKind; rows: number; rise: number; depth: number; height: number; rest: Rest; perRow: number; carrier?: boolean; noKids?: boolean; facing?: 1 | -1 | 0 }> = {
  floor: { kind: "area", rows: 1, rise: 0, depth: 0, height: 0, rest: "stand", perRow: 20 },
  mat: { kind: "sit", rows: 1, rise: 0, depth: 26, height: 0, rest: "sit_ground", perRow: 10 },
  chairs: { kind: "sit", rows: 1, rise: 0, depth: 34, height: 26, rest: "sit_edge", perRow: 8 },
  benches: { kind: "sit", rows: 1, rise: 0, depth: 34, height: 26, rest: "sit_edge", perRow: 8 },
  steps: { kind: "sit", rows: 4, rise: 22, depth: 12, height: 0, rest: "sit_edge", perRow: 10 },
  stands: { kind: "sit", rows: 5, rise: 40, depth: 10, height: 30, rest: "sit_edge", perRow: 12 },
  deck: { kind: "stand", rows: 2, rise: 0, depth: 14, height: 46, rest: "stand", perRow: 12, carrier: true },
  roof: { kind: "sit", rows: 1, rise: 0, depth: 0, height: 120, rest: "sit_edge", perRow: 6, noKids: true },
  bus_roof: { kind: "sit", rows: 2, rise: 0, depth: 10, height: 128, rest: "sit_ground", perRow: 10, carrier: true, noKids: true },
  train_roof: { kind: "sit", rows: 2, rise: 0, depth: 10, height: 140, rest: "sit_ground", perRow: 12, carrier: true, noKids: true },
  boat: { kind: "sit", rows: 1, rise: 0, depth: 0, height: 10, rest: "sit_ground", perRow: 6, carrier: true },
  bridge: { kind: "walk", rows: 1, rise: 0, depth: 0, height: 40, rest: "stand", perRow: 4, noKids: true },
  wall: { kind: "sit", rows: 1, rise: 0, depth: 0, height: 60, rest: "sit_edge", perRow: 6, noKids: true },
  bed: { kind: "sit", rows: 1, rise: 0, depth: 0, height: 20, rest: "sit_edge", perRow: 3 },
  seat: { kind: "sit", rows: 1, rise: 0, depth: 0, height: 20, rest: "sit_edge", perRow: 1 },
};
export const supportDef = (s: Support) => SUPPORT_DEF[s] ?? SUPPORT_DEF.floor;
const SUPPORT_ALIAS: Record<string, Support> = {
  pati: "mat", shital_pati: "mat", mats: "mat", prayer_mat: "mat", rug: "mat", chair: "chairs", plastic_chairs: "chairs", bench: "benches",
  ghat: "steps", stairs: "steps", step: "steps", stadium: "stands", bleachers: "stands", gallery: "stands", launch: "deck", ferry: "deck", ship: "deck",
  bus: "bus_roof", bus_top: "bus_roof", train: "train_roof", train_top: "train_roof", nouka: "boat", country_boat: "boat", rooftop: "roof", tin_roof: "roof",
  bamboo_bridge: "bridge", sanko: "bridge", boundary_wall: "wall", ground: "floor",
};
export const readSupport = (v: unknown): Support | undefined => {
  const s = ident(v);
  if (!s) return undefined;
  return (SUPPORTS as readonly string[]).includes(s) ? (s as Support) : SUPPORT_ALIAS[s];
};

/** A surface as the director writes it (shot or set `surfaces`). x0/x1 are 0..100 across the stage; depth 0..1 from the wall line to the front. */
export type SurfaceDecl = { id: string; support: Support; x0: number; x1: number; depth: number; rows?: number; rise?: number; height?: number; capacity?: number; facing?: 1 | -1 | 0; carrier?: boolean };

/** Read declared surfaces leniently: junk is dropped with a note, never thrown. At most 6. */
export function readSurfaces(raw: unknown, notes: string[] = []): SurfaceDecl[] {
  const list = Array.isArray(raw) ? raw : raw && typeof raw === "object" ? [raw] : [];
  const out: SurfaceDecl[] = [];
  const used = new Set<string>();
  for (const [n, r] of list.entries()) {
    if (out.length >= 6) { notes.push("at most 6 declared surfaces; the rest were left out"); break; }
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    const support = readSupport(o.support ?? o.kind ?? o.type);
    if (!support) { notes.push(`surface ${n + 1}: unknown support "${String(o.support ?? o.kind ?? "")}"; left out`); continue; }
    let id = ident(o.id) ?? support;
    while (used.has(id)) id += "2";
    used.add(id);
    const xs = Array.isArray(o.x) ? o.x : undefined;
    let x0 = clamp(fin(xs?.[0] ?? o.x0, 8), -20, 120), x1 = clamp(fin(xs?.[1] ?? o.x1, 92), -20, 120);
    if (x1 < x0) [x0, x1] = [x1, x0];
    if (x1 - x0 < 4) x1 = x0 + 4;
    const d: SurfaceDecl = { id, support, x0, x1, depth: clamp(fin(o.depth ?? o.y, 0.35), 0, 1) };
    const rows = fin(o.rows, NaN); if (Number.isFinite(rows)) d.rows = Math.round(clamp(rows, 1, 8));
    const rise = fin(o.rise, NaN); if (Number.isFinite(rise)) d.rise = clamp(rise, 0, 80);
    const height = fin(o.height, NaN); if (Number.isFinite(height)) d.height = clamp(height, 0, 260);
    const cap = fin(o.capacity, NaN); if (Number.isFinite(cap)) d.capacity = Math.round(clamp(cap, 1, 200));
    if (o.facing === "away" || o.facing === -1) d.facing = -1; else if (o.facing === "camera" || o.facing === 1) d.facing = 1;
    if (typeof o.carrier === "boolean") d.carrier = o.carrier;
    out.push(d);
  }
  return out;
}

/** the floor line of a depth 0..1 (0 the wall line, 1 the front of the stage) */
export const zOfDepth = (depth: number) => FLOOR + 20 + clamp(depth, 0, 1) * 560;

/** A declared surface placed on the stage. */
export function placeDecl(d: SurfaceDecl): Surface {
  const def = supportDef(d.support);
  const z = zOfDepth(d.depth), u = unitAt(z);
  const height = (d.height ?? def.height) * u;
  const x0 = (d.x0 / 100) * W, x1 = (d.x1 / 100) * W, y = z - height;
  const rows = d.rows ?? def.rows;
  const per = Math.max(1, Math.round(((x1 - x0) / (W * 0.8)) * def.perRow));
  return {
    id: d.id, kind: def.kind, support: d.support, a: { x: x0, y }, b: { x: x1, y }, rows, rise: (d.rise ?? def.rise) * u, depth: def.depth * u,
    z, height, capacity: d.capacity ?? per * rows, facing: d.facing ?? def.facing ?? 0, rest: def.rest, layer: "floor",
    carrier: d.carrier ?? !!def.carrier, noKids: !!def.noKids || (d.carrier ?? !!def.carrier) && (d.support === "bus_roof" || d.support === "train_roof"), drawn: true,
  };
}

/** Surfaces the set's own pieces bring (in stage px, mirrored with the piece). */
function pieceSurfaces(layout: Layout): Surface[] {
  const out: Surface[] = [];
  const mk = (id: string, support: Support, x0: number, x1: number, y: number, z: number, extra: Partial<Surface> = {}): Surface => {
    const def = supportDef(support);
    return { id, kind: def.kind, support, a: { x: Math.min(x0, x1), y }, b: { x: Math.max(x0, x1), y }, rows: 1, rise: 0, depth: 0, z, height: Math.max(0, z - y), capacity: def.perRow, facing: 0, rest: def.rest, layer: "floor", carrier: false, noKids: !!def.noKids, drawn: false, ...extra };
  };
  for (const p of layout.placed ?? []) {
    const lx = (dx: number) => (p.flip ? p.x + p.w - dx : p.x + dx);
    switch (p.kind) {
      case "bench": out.push(mk(`${p.id}.seat`, "benches", lx(40), lx(420), FLOOR + 90, FLOOR + BASE, { capacity: 4, layer: p.id })); break;
      case "bed": out.push(mk(`${p.id}.edge`, "bed", lx(120), lx(620), FLOOR + 96, FLOOR + BASE, { capacity: 3, layer: p.id })); break;
      case "sofa": out.push(mk(`${p.id}.seat`, "seat", lx(90), lx(470), FLOOR + 96, FLOOR + BASE, { capacity: 3, layer: p.id })); break;
      case "rickshaw":
        out.push(mk(`${p.id}.seat`, "seat", lx(70), lx(210), FLOOR + 40, FLOOR + BASE, { capacity: 2, layer: p.id }));
        out.push(mk(`${p.id}.roof`, "roof", lx(90), lx(200), FLOOR - 190, FLOOR + BASE, { capacity: 1, rest: "stand", kind: "stand", layer: p.id }));
        break;
      case "hut": out.push(mk(`${p.id}.roof`, "roof", lx(30), lx(550), FLOOR - 598, FLOOR, { capacity: 6, layer: p.id })); break;
      case "building": out.push(mk(`${p.id}.roof`, "roof", lx(10), lx(510), FLOOR - 1024, FLOOR, { capacity: 6, rest: "stand", kind: "stand", layer: p.id })); break;
      case "rug": out.push(mk(`${p.id}.mat`, "mat", p.x + 90, p.x + p.w - 90, FLOOR + 450, FLOOR + 450, { capacity: 6 })); break;
      default: break;
    }
  }
  // every sit spot is a one-seat surface of its own name (bench.sitL, chair.sit, desk.sit)
  for (const [name, s] of Object.entries(layout.spots ?? {})) {
    if (s.kind !== "sit" || out.some((o) => o.id === name)) continue;
    out.push({ id: name, kind: "sit", support: "seat", a: { x: s.x - 10, y: s.y }, b: { x: s.x + 10, y: s.y }, rows: 1, rise: 0, depth: 0, z: FLOOR + BASE, height: Math.max(0, FLOOR + BASE - s.y), capacity: 1, facing: s.face ?? 0, rest: "sit_edge", layer: s.layer, carrier: false, noKids: false, drawn: false });
  }
  return out;
}

/** The whole floor, always there: an area surface the nav graph and any crowd can stand on. */
export const FLOOR_SURFACE: Surface = { id: "floor", kind: "area", support: "floor", a: { x: 20, y: FLOOR + 20 }, b: { x: W - 20, y: FLOOR + 20 }, rows: 1, rise: 0, depth: 560, z: FLOOR + 20, height: 0, capacity: 400, facing: 0, rest: "stand", layer: "floor", carrier: false, noKids: false, drawn: false };

/** Every surface of a set: the floor, what its pieces bring, and what the director declared (declared ids win). */
export function surfacesOf(layout: Layout | null | undefined, decls: readonly SurfaceDecl[] = []): Surface[] {
  try {
    const own = layout ? pieceSurfaces(layout) : [];
    const declared = decls.map(placeDecl);
    const ids = new Set(declared.map((d) => d.id));
    return [FLOOR_SURFACE, ...own.filter((s) => !ids.has(s.id)), ...declared];
  } catch {
    return [FLOOR_SURFACE];
  }
}

/** Find a surface by id: exact, then by its last part ("roof" finds "hut.roof"), then by support ("chairs"). */
export function findSurface(list: readonly Surface[], id: string | undefined): Surface | undefined {
  const k = ident(id);
  if (!k) return undefined;
  const lc = (s: Surface) => s.id.toLowerCase();
  return list.find((s) => lc(s) === k) ?? list.find((s) => lc(s).endsWith(`.${k}`) || lc(s).startsWith(`${k}.`)) ?? list.find((s) => s.support === readSupport(k));
}

/** the point at u (0..1) along row `row` of a surface, its floor line z and card unit there */
export function pointOn(s: Surface, u: number, row = 0): { x: number; y: number; z: number; unit: number } {
  const t = clamp(Number.isFinite(u) ? u : 0.5, 0, 1), r = clamp(Math.round(row), 0, Math.max(0, s.rows - 1));
  const z = s.z - r * s.depth;
  // a back row is a little narrower (it is further away): pull its ends in towards the middle
  const shrink = s.depth > 0 ? depthScale(z) / depthScale(s.z) : 1, mid = (s.a.x + s.b.x) / 2;
  const x = mid + ((s.a.x + (s.b.x - s.a.x) * t) - mid) * shrink;
  const y = s.a.y + (s.b.y - s.a.y) * t - r * s.rise - (s.z - z);
  return { x, y, z, unit: unitAt(z) };
}

export type Slot = { x: number; y: number; z: number; unit: number; row: number; u: number };
/**
 * Seats along a surface for n bodies, front row first, evenly spaced with a seeded nudge, back rows offset by half
 * a seat so every head shows between the two in front. Never more than the surface holds.
 */
export function slotsOn(s: Surface, n: number, jitter: (k: number) => number = () => 0.5): Slot[] {
  const want = Math.max(0, Math.min(Math.round(fin(n, 0)), s.capacity));
  if (!want) return [];
  const rows = Math.max(1, Math.min(s.rows, want));
  const per = Math.ceil(want / rows);
  const out: Slot[] = [];
  for (let r = 0; r < rows && out.length < want; r++) {
    const here = Math.min(per, want - out.length);
    for (let i = 0; i < here; i++) {
      const off = r % 2 ? 0.5 : 0;
      const u = here === 1 ? 0.5 : clamp((i + 0.5 + off * (i < here - 1 ? 1 : 0) + (jitter(out.length) - 0.5) * 0.25) / here, 0, 1);
      const p = pointOn(s, u, r);
      out.push({ ...p, row: r, u });
    }
  }
  return out;
}

/** A surface made on the spot for a seated crowd that names none: rows of mats, chairs or benches across an area. */
export function autoSurface(support: Support, id: string, x0: number, x1: number, zFront: number, zBack: number, count: number, facing: 1 | -1 | 0 = 0): Surface {
  // seats are counted at the middle depth: back rows are narrower on screen but hold as many people
  const def = supportDef(support), u = unitAt(zFront), um = unitAt((zFront + zBack) / 2);
  const seatW = (support === "mat" ? 24 : 30) * um;
  const per = Math.max(1, Math.floor((x1 - x0) / seatW));
  const rows = Math.max(1, Math.min(12, Math.ceil(count / per)));
  // rows share the area's depth (never further back than the horizon)
  const depth = rows > 1 ? Math.max(4, (zFront - Math.max(FLOOR + 4, zBack)) / (rows - 1)) : 0;
  const height = def.height * u;
  return { id, kind: def.kind, support, a: { x: x0, y: zFront - height }, b: { x: x1, y: zFront - height }, rows, rise: 0, depth, z: zFront, height, capacity: per * rows, facing, rest: def.rest, layer: "floor", carrier: false, noKids: false, drawn: true };
}
