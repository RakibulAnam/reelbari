import { H, W, type Layout } from "./catalog";
import { DIM } from "./dims";
import { solve } from "./rig";
import { dimsOf, solveFig } from "../character/body/proportions";
import { carrierAnchor, fleetOf, type Travel } from "./travel";
import { clamp, headOf, mix, type ActorNow, type Play } from "./play";
import type { CamKey } from "./types";

/**
 * The 2D stage's framing grammar (how much of the stage each shot size shows), shared by Stage.tsx and
 * scripts/check-framing.ts so the check measures exactly what the viewer sees:
 *  - framing is decided on whole bodies (every solved joint, the head's own radius, a creature's width, the
 *    vehicle people ride), never on head points alone;
 *  - wide is the whole stage; two is everybody on stage head to toe with room at the sides; medium is one person
 *    head to toe with room around them, and a neighbour is either wholly in it or wholly out of it; close is head
 *    and shoulders with the face in the upper part of the frame; insert is a piece, and somebody standing at it is
 *    taken in whole rather than cut through the head;
 *  - on a ride every framing but a close holds the whole vehicle and everybody on it;
 *  - each size has a zoom ceiling that the push, the act focus and every camera move are held to, so no move can
 *    tighten a framing past its size;
 *  - the box's centre is the point that goes to the middle of the picture: a close puts the face at 36% of the
 *    height, clear of the caption band.
 */
export type Box = { cx: number; cy: number; h: number };
export type Ext = { l: number; r: number; t: number; b: number ; /** the vehicles of a ride the story told, each by its id */ fleet?: { id: string; e: Ext }[] };

/** the one-word caption's top (share of the frame height) and the band its words cover: faces are kept out of it */
export const CAPTION_TOP = 0.76, CAPTION_LOW = 0.86, CAPTION_BAND: [number, number] = [0.72, 0.86];

/** the tightest each size may get after the push, the act focus and any camera move (1 = the whole stage) */
export const ZOOM_CAP: Record<CamKey["size"], number> = { wide: 1.08, two: 1.35, medium: 1.55, close: 2.2, insert: 2.0 };
const capOf = (s: string | undefined) => ZOOM_CAP[(s ?? "wide") as CamKey["size"]] ?? 1.55;
/** side room each size keeps between a body and the frame edge (share of the frame width) */
const PAD = 0.08;
/** the face's height in a close-up (share of the frame from the top) */
const CLOSE_FACE = 0.36;

/** a vehicle's drawn extent around its anchor, facing right (travelview drawVehicle): left, right, top */
const CARRIER_EXT: Record<string, [number, number, number]> = {
  rickshaw: [-180, 360, -430], cycle: [-200, 245, -260], motorbike: [-210, 230, -260], cng: [-200, 240, -310], car: [-220, 225, -240], bus: [-460, 460, -450],
  truck: [-340, 320, -340], train: [-540, 540, -530], boat: [-440, 370, -260], launch: [-570, 590, -630],
};

/** where a person's (or a designed thing's) body is on the stage: every joint, the head's own radius, the feet */
export function extentOf(a: ActorNow, headK = 1): Ext {
  if (a.at) return { l: a.x + a.at.box.l, r: a.x + a.at.box.r, t: a.y + a.at.box.t, b: a.y + a.at.box.b };
  if (a.thingPx) { const half = a.thingPx * 0.6; return { l: a.x - half, r: a.x + half, t: a.y - a.thingPx, b: a.y }; }
  const j = (a.fig ? solveFig(a.pose, dimsOf(a.fig)) : solve(a.pose)) as unknown as Record<string, unknown>;
  const hd = headOf(a), rr = DIM.headR * headK * a.scale * 1.05;
  let l = hd.x - rr, r = hd.x + rr, t = hd.y - rr, b = a.y;
  for (const v of Object.values(j)) {
    if (!v || typeof v !== "object" || !("x" in v) || !("y" in v)) continue;
    const p = v as { x: number; y: number };
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    const x = a.x + p.x * a.face * a.scale, y = a.y + p.y * a.scale;
    // a hand or a foot is drawn a little past its joint
    l = Math.min(l, x - 22 * a.scale); r = Math.max(r, x + 22 * a.scale); t = Math.min(t, y); b = Math.max(b, y + 10 * a.scale);
  }
  return { l, r, t, b };
}

/** the vehicle the people ride (a 2D ride with the carrier drawn in the picture), or null */
export function carrierExt(tr: Travel | null | undefined): Ext | null {
  if (!tr || tr.view === "window" || tr.carrier === "plane" || tr.carrier === "feet") return null;
  const e = CARRIER_EXT[tr.carrier];
  if (!e) return null;
  // the story's own ride knows each of its vehicles, so the camera can go to one of them
  if (tr.told) { const all = fleetOf(tr).map((v) => ({ id: v.id ?? v.carrier, e: carrierExt({ ...v, with: undefined, told: undefined }) })).filter((x): x is { id: string; e: Ext } => !!x.e); return { ...union(all.map((x) => x.e)), fleet: all }; }
  const a = carrierAnchor(tr), B = tr.big ?? 1, x0 = a.x + e[0] * tr.dir * B, x1 = a.x + e[1] * tr.dir * B;
  return { l: Math.min(x0, x1), r: Math.max(x0, x1), t: a.y + e[2] * B, b: a.y + 10 };
}

const union = (xs: Ext[]): Ext => ({ l: Math.min(...xs.map((e) => e.l)), r: Math.max(...xs.map((e) => e.r)), t: Math.min(...xs.map((e) => e.t)), b: Math.max(...xs.map((e) => e.b)) });
/** a box that holds every extent whole, with side room and head- and foot-room, at least `minH` tall */
function fit(xs: Ext[], minH: number, pad = PAD): Box {
  const u = union(xs);
  const h = Math.max(minH, (u.b - u.t) * 1.26, ((u.r - u.l) / (1 - 2 * pad)) * (H / W));
  return { cx: (u.l + u.r) / 2, cy: (u.t + u.b) / 2, h: Math.min(H, h) };
}
const halfW = (b: Box) => (Math.min(H, b.h) * (W / H)) / 2;
/** the box's centre where the picture really sits (the frame never shows past the stage's sides) */
const settle = (b: Box): Box => { const hw = halfW(b); return { ...b, cx: clamp(b.cx, hw, W - hw) }; };
const inside = (e: Ext, b: Box) => { const hw = halfW(b); return e.l >= b.cx - hw - 1 && e.r <= b.cx + hw + 1; };
const touches = (e: Ext, b: Box) => { const hw = halfW(b); return e.r > b.cx - hw && e.l < b.cx + hw; };

/**
 * Neighbours never cut by the edge: each one the frame cuts is shifted out when the subject keeps its side room,
 * else (`take`) taken in whole; a close only ever shifts (a close that took everybody in would be a two).
 */
function clean(box: Box, subject: Ext[], others: Ext[], minH: number, take: boolean): Box {
  let b = settle(box), members = [...subject];
  for (let pass = 0; pass < 4; pass++) {
    const cut = others.filter((o) => touches(o, b) && !inside(o, b));
    if (!cut.length) return b;
    const o = cut[0], s = union(members), hw = halfW(b), room = PAD * 0.5 * 2 * hw;
    // out to the side: the frame edge just clear of the neighbour, the subject still with its room
    const cx = o.l + o.r > s.l + s.r ? Math.min(b.cx, o.l - 8 - hw) : Math.max(b.cx, o.r + 8 + hw);
    const moved = settle({ ...b, cx });
    if (s.l >= moved.cx - hw + room && s.r <= moved.cx + hw - room && !(touches(o, moved) && !inside(o, moved))) { b = moved; continue; }
    if (!take) return b;
    members = [...members, o];
    b = settle(fit(members, minH));
  }
  return b;
}

/** The box a camera key frames on the stage (stage px). `carrier`: on a ride, the vehicle's extent. */
export function frameFor(k: CamKey, actors: ActorNow[], marks: Layout["marks"], headK = 1, carrier: Ext | null = null): Box {
  const seen = actors.filter((a) => a.x > -60 && a.x < W + 60 && !a.spot.endsWith(".outside"));
  const ext = new Map(seen.map((a) => [a, extentOf(a, headK)] as const));
  const all = [...ext.values()];
  if (k.size === "wide") return { cx: W / 2, cy: H / 2, h: H };
  // an insert: the piece, and whoever stands at it is taken in whole rather than cut through
  if (k.size === "insert" && k.on && marks[k.on]) {
    const m = marks[k.on];
    let b = settle({ cx: m.x, cy: m.y, h: Math.max(m.h, 1000) });
    for (let pass = 0; pass < 3; pass++) {
      const hw = halfW(b), top = b.cy - b.h / 2, bot = b.cy + b.h / 2;
      const cut = all.filter((e) => e.r > b.cx - hw && e.l < b.cx + hw && e.b > top && e.t < bot && !(e.l >= b.cx - hw && e.r <= b.cx + hw && e.t >= top && e.b <= bot));
      if (!cut.length) break;
      b = settle(fit([{ l: m.x - m.h * 0.2, r: m.x + m.h * 0.2, t: m.y - m.h * 0.3, b: m.y + m.h * 0.3 }, ...cut], b.h));
    }
    return b;
  }
  // the story's own ride: "two" is one vehicle whole with everybody on it (or by it), "medium" its people, and a close is a face
  if (carrier?.fleet && k.size !== "close") {
    const who = seen.find((x) => x.who === k.on) ?? seen[0], id = /:on\.([a-z]+\d*)\./.exec(who?.spot ?? "")?.[1], v = carrier.fleet.find((x) => x.id === id), crew = seen.filter((x) => (id ? x.spot.includes(`:on.${id}.`) : x === who)).map((x) => ext.get(x)!);
    if (k.size === "two") return settle(v ? fit([v.e, ...crew], 1240, 0.05) : fit(all, 1240));
    return crew.length ? settle(fit(crew, 1080, 0.1)) : { cx: W / 2, cy: H / 2, h: H };
  }
  // on a ride the vehicle is the picture: everybody on it and the whole vehicle (a close stays a face)
  if (carrier && k.size !== "close") return settle(fit([carrier, ...all], 1450, 0.1));
  if (k.size === "two" && seen.length >= 2) return settle(fit(all, 1150));
  const a = seen.find((x) => x.who === k.on) ?? seen[0];
  if (!a) return { cx: W / 2, cy: H / 2, h: H };
  const me = ext.get(a)!, others = seen.filter((o) => o !== a).map((o) => ext.get(o)!);
  if (a.thingPx) {
    const tall = me.b - me.t, b = fit([me], Math.max(760, tall * (k.size === "close" ? 1.5 : 2.1)));
    return clean(b, [me], others, b.h, k.size !== "close");
  }
  if (k.size === "close") {
    // head and shoulders, the face high in the frame (clear of the caption), a big-headed style a little further back
    const hd = headOf(a), h = 900 * a.scale * (1 + (headK - 1) * 0.9);
    const b: Box = { cx: hd.x + a.face * 20 * a.scale, cy: hd.y + (0.5 - CLOSE_FACE) * h, h };
    return clean(b, [{ l: hd.x - DIM.headR * a.scale * 1.6, r: hd.x + DIM.headR * a.scale * 1.6, t: hd.y, b: hd.y }], others, h, false);
  }
  // a medium: one person head to toe with room around them, a little room on the side they face
  const minH = 1200 * a.scale;
  const b = fit([me], minH);
  return clean({ ...b, cx: b.cx + a.face * 30 }, [me], others, minH, true);
}

/** the box held to its size's zoom ceiling (gliding from one key to the next: a ceiling between the two) */
export function capped(b: Box, size: string, from?: string | null, glide = 1): Box {
  const cap = from && glide < 1 ? mix(capOf(from), capOf(size), glide) : capOf(size);
  return { ...b, h: Math.max(b.h, H / cap) };
}

/**
 * The last word on a framing, after the push, the glide, the act focus and the ceiling: a body standing on the
 * stage that the frame cuts at the side is taken in whole by opening the frame out just enough (so a push that
 * reaches a neighbour stops there instead of cutting them). A close is a face and a wide is the whole stage: both
 * are left as they are.
 */
export function keepWhole(b: Box, size: string, actors: ActorNow[], headK = 1, carrier: Ext | null = null): Box {
  if (size === "close" || size === "wide" || b.h >= H) return b;
  const exts = actors.filter((a) => !a.spot.endsWith(".outside")).map((a) => { const e = extentOf(a, headK); return a.at && a.x > 60 && a.x < W - 60 ? { ...e, l: Math.max(0, e.l), r: Math.min(W, e.r) } : e; }).filter((e) => e.l >= 0 && e.r <= W);
  if (carrier && !carrier.fleet && carrier.l >= 0 && carrier.r <= W) exts.push(carrier);
  let box = settle(b);
  for (let pass = 0; pass < 3; pass++) {
    const top = box.cy - box.h / 2, bot = box.cy + box.h / 2;
    const cut = exts.filter((e) => touches(e, box) && !inside(e, box) && e.b > top && e.t < bot);
    if (!cut.length) break;
    const need = Math.max(...cut.map((e) => Math.max(box.cx - e.l, e.r - box.cx))) + 0.03 * W;
    box = settle({ ...box, h: Math.min(H, Math.max(box.h, 2 * need * (H / W))) });
  }
  return box;
}

/** the picture for a box: scale and offset, never showing past the stage */
export function view(b: Box, focusY = 0.5) {
  const s = Math.max(1, H / b.h);
  return { s, tx: clamp(W / 2 - b.cx * s, W - W * s, 0), ty: clamp(H * focusY - b.cy * s, H - H * s, 0) };
}

/** The keyed framing of a play (its keys, the glide between them, the push), before tracking and the act focus. */
export function keyedBox(pl: Pick<Play, "cam" | "camFrom" | "glide" | "push" | "layout">, actors: ActorNow[], headK: number, carrier: Ext | null, size: (k: CamKey) => CamKey = (k) => k): Box {
  let box = frameFor(size(pl.cam), actors, pl.layout.marks, headK, carrier);
  if (pl.camFrom && pl.glide < 1) {
    const a = frameFor(size(pl.camFrom), actors, pl.layout.marks, headK, carrier);
    box = { cx: mix(a.cx, box.cx, pl.glide), cy: mix(a.cy, box.cy, pl.glide), h: mix(a.h, box.h, pl.glide) };
  }
  return { ...box, h: box.h / pl.push };
}

/** something is happening: the picture holds whoever does it and what it is done to, whatever the shot was */
export function focusBox(box: Box, f: { x0: number; x1: number; top: number; bottom: number } | null): Box {
  if (!f) return box;
  const cx = (f.x0 + f.x1) / 2, need = Math.max(1150, (f.x1 - f.x0 + 420) * (H / W));
  return Math.abs(box.cx - cx) + (f.x1 - f.x0) / 2 + 150 > halfW(box) ? { cx, cy: (f.top + f.bottom) / 2 + 40, h: Math.max(need, box.h) } : box;
}
