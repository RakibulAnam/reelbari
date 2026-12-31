import { isObj, objs } from "../tidy";

/**
 * THE GROWING KIT: what a story needs and the pen cannot draw is drawn once by a stronger AI, kept as data, and used by its name in
 * every later story. This file knows what a drawing is and makes a model's answer safe: numbers in range, known shapes, no text.
 */
export type KitType = "thing" | "creature" | "scenery" | "sky" | "worn" | "move";
export const KIT_TYPES: KitType[] = ["thing", "creature", "scenery", "sky", "worn", "move"];
export type Drawing = Record<string, unknown> & { type: KitType; name: string; size?: number; colors?: Record<string, string>; shapes?: unknown[][]; variations?: { name: string; colors: Record<string, string> }[] };
export type KitEntry = {
  id: string; name: string; aliases: string[]; bangla?: string; type: KitType; /** what it is, for finding it again */ what: string; /** why it was drawn like this */ why?: string;
  drawing: Drawing; /** new: nobody has looked at it yet; good: the owner likes it */ status: "new" | "good"; uses: number; score?: number; by?: string; cost?: number; created_at: string;
};

export const bareName = (s: unknown) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 32);
const n = (v: unknown, lo: number, hi: number): number | undefined => { const x = typeof v === "string" && v.trim() ? Number(v) : v; return typeof x === "number" && Number.isFinite(x) ? Math.max(lo, Math.min(hi, Math.round(x * 1000) / 1000)) : undefined; };
const HEX = /^#[0-9a-f]{6}$/i, hex = (v: unknown): string | undefined => { const s = String(v ?? "").trim(); return HEX.test(s) ? s.toLowerCase() : /^#[0-9a-f]{3}$/i.test(s) ? `#${[...s.slice(1)].map((c) => c + c).join("")}`.toLowerCase() : undefined; };
const slotName = (v: unknown) => String(v ?? "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 16);
/** a colour, or the name of one that may change */
const paint = (v: unknown, slots: Set<string>): string => { const s = String(v ?? "").trim(); if (s[0] === "$") { const k = slotName(s.slice(1)); return slots.has(k) ? `$${k}` : "#c9a06a"; } return hex(s) ?? "#c9a06a"; };
export const tidyColors = (v: unknown): Record<string, string> => Object.fromEntries(Object.entries(isObj(v) ? v : {}).flatMap(([k, c]) => { const a = slotName(k.replace(/^\$/, "")), b = hex(c); return a && b ? [[a, b]] : []; }).slice(0, 8));
const LIM = 200;
export function tidyShapes(v: unknown, slots: Set<string>, max = 48): unknown[][] {
  return (Array.isArray(v) ? v : []).slice(0, max).flatMap((s): unknown[][] => {
    if (!Array.isArray(s)) return []; const [k, ...a] = s;
    if (k === "el" || k === "glow") { const q = a.slice(0, 4).map((x) => n(x, -LIM, LIM)); return q.length === 4 && q.every((x) => x !== undefined) && Math.abs(q[2]!) > 0.1 && Math.abs(q[3]!) > 0.1 ? [[k, q[0], q[1], Math.abs(q[2]!), Math.abs(q[3]!), paint(a[4], slots)]] : []; }
    const pts = (Array.isArray(a[0]) ? a[0] : []).slice(0, 60).flatMap((p: unknown) => { const x = Array.isArray(p) ? n(p[0], -LIM, LIM) : undefined, y = Array.isArray(p) ? n(p[1], -LIM, LIM) : undefined; return x === undefined || y === undefined ? [] : [[x, y]]; });
    if (k === "poly" || k === "blob" || k === "flat") return pts.length > 2 ? [[k, pts, paint(a[1], slots)]] : [];
    return (k === "line" || k === "mark") && pts.length > 1 ? [[k, pts, n(a[1], 0.3, 40) ?? 3, paint(a[2], slots)]] : [];
  });
}
const MOVES = ["sway", "flap", "spin", "bob", "drift", "pulse", "twinkle", "flow"];
/** (a shape that was left out shifts the ones after it: movements are only kept when all shapes were) */
const tidyAnim = (v: unknown, count: number) => objs(v).slice(0, 8).flatMap((m) => {
  const of = Array.isArray(m.of) ? m.of : [m.of, m.of], a = n(of[0], 0, count - 1), b = n(of[1] ?? of[0], 0, count - 1); if (a === undefined || b === undefined || b < a || !MOVES.includes(String(m.move))) return [];
  const at = Array.isArray(m.at) ? [n(m.at[0], -LIM, LIM) ?? 0, n(m.at[1], -LIM, LIM) ?? 0] : [0, 0]; return [{ of: [Math.round(a), Math.round(b)], move: String(m.move), at, by: n(m.by, 0, 60) ?? 5, sec: n(m.sec, 0.15, 12) ?? 1.6 }];
});
const FOUR = /^(cat|dog|cow|goat|tiger|lion|fox|horse|elephant|monkey|mouse|rabbit|squirrel|deer|buffalo|sheep|donkey|bear|pig|frog|turtle|crocodile)$/;
const WEAR = /^(bare|shirt|tshirt|sweater|shorts|panjabi|lungi|vest|coat|uniform|saree|kameez|frock|gown|ghost)$/;
const pair = (v: unknown, d: [number, number]): [number, number] => (Array.isArray(v) ? [n(v[0], -1.4, 1.4) ?? d[0], n(v[1], -1.4, 1.4) ?? d[1]] : d);

/** What a model answered, as a drawing that can be painted; or why it is none. */
export function tidyDrawing(raw: unknown, type: KitType, name: string): Drawing | string {
  if (!isObj(raw)) return "no JSON object";
  const colors = tidyColors(raw.colors), slots = new Set(Object.keys(colors)), out: Drawing = { type, name, colors };
  out.variations = objs(raw.variations).slice(0, 8).flatMap((v) => { const c = Object.fromEntries(Object.entries(tidyColors(v.colors)).filter(([k]) => slots.has(k))); return Object.keys(c).length ? [{ name: String(v.name ?? "").slice(0, 40), colors: c }] : []; });
  if (type === "move") {
    const frames = objs(raw.frames).slice(0, 8).map((f) => ({ hip: n(f.hip, 0.15, 1.1) ?? 0.95, lean: n(f.lean, -1.2, 1.3) ?? 0, up: n(f.up, 0, 1.6) ?? 0, turn: n(f.turn, -3.2, 3.2) ?? 0, f: [pair(Array.isArray(f.f) ? f.f[0] : 0, [-0.12, 0]), pair(Array.isArray(f.f) ? f.f[1] : 0, [0.14, 0])], a: [pair(Array.isArray(f.a) ? f.a[0] : 0, [-0.12, 0.93]), pair(Array.isArray(f.a) ? f.a[1] : 0, [0.16, 0.93])] }));
    if (frames.length < 2) return "a movement needs 2 to 8 frames"; return { type, name, sec: n(raw.sec, 0.3, 6) ?? 1.2, frames };
  }
  const given = Array.isArray(raw.shapes) ? raw.shapes.length : 0; out.shapes = tidyShapes(raw.shapes, slots);
  if (out.shapes.length < (type === "sky" || type === "worn" ? 3 : 5)) return `only ${out.shapes.length} shapes could be read`;
  if (out.shapes.length === Math.min(given, 48)) { const a = tidyAnim(raw.anim, out.shapes.length); if (a.length) out.anim = a; }
  out.size = n(raw.size, 0.04, 9) ?? (type === "worn" ? 0.5 : 0.6);
  if (type === "worn") out.wear = "head";
  if (type === "scenery") {
    const list = (v: unknown, k: number) => (Array.isArray(v) ? v : []).slice(0, k).map((c) => paint(c, slots)); const sky = list(raw.sky, 4), ground = list(raw.ground, 2);
    if (sky.length < 2 || ground.length < 1) return "a place needs \"sky\" (2 to 4 colours) and \"ground\" (2 colours)";
    out.sky = sky; out.ground = ground.length > 1 ? ground : [ground[0], ground[0]]; if (Number(raw.stars)) out.stars = 1; out.floor = tidyShapes(raw.floor, slots, 24);
  }
  if (type === "creature") {
    const eyes = (Array.isArray(raw.eyes) ? raw.eyes : []).slice(0, 5).flatMap((e: unknown) => { const q = Array.isArray(e) ? [n(e[0], -70, 70), n(e[1], 0, 130), n(e[2], 3, 32)] : []; return q.length === 3 && q.every((x) => x !== undefined) ? [q as number[]] : []; });
    const m = Array.isArray(raw.mouth) ? [n(raw.mouth[0], -70, 70), n(raw.mouth[1], -5, 110), n(raw.mouth[2], 8, 70)] : [];
    if (!eyes.length || m.length !== 3 || m.some((x) => x === undefined)) return "a creature needs \"eyes\" [[x,y,r]] and \"mouth\" [x,y,width]";
    out.eyes = eyes; out.mouth = m; out.big = n(raw.big, 0.7, 1.7) ?? 1.15; if (raw.lid) out.lid = paint(raw.lid, slots);
    const b = isObj(raw.body) ? raw.body : {}, base = String(b.base ?? raw.base ?? "person"); if (FOUR.test(base)) out.base = base;
    out.body = { height: n(b.height, 0.35, 3) ?? 1.3, build: n(b.build, 0.6, 1.8) ?? 1, skin: paint(b.skin ?? (slots.has("skin") ? "$skin" : undefined), slots), wear: WEAR.test(String(b.wear)) ? b.wear : "bare", ...(b.top ? { top: paint(b.top, slots) } : {}), ...(b.bottom ? { bottom: paint(b.bottom, slots) } : {}), ...(b.belly ? { belly: paint(b.belly, slots) } : {}) };
    const back = tidyShapes(raw.back, slots, 20); if (back.length) { out.back = back; if (Array.isArray(raw.back) && raw.back.length === back.length) { const a = tidyAnim(raw.backAnim, back.length); if (a.length) out.backAnim = a; } }
  }
  return out;
}
