import { packsOf } from "../late";
import type { Thing } from "../schema";
import { hasMoves } from "../prop/moving";
import { propDef, propFor, readState, type PropPlan, type PropState } from "../prop";
import { BASE, FLOOR, type Layout } from "./catalog";

/**
 * PROPS ON THE STAGE (MASTER item 27, wiring): a designed thing that came from the prop library carries `prop`
 * (schema.ts ThingSchema): the words it was asked for and the seed that chose its look. The 2D stage redraws such a
 * thing through the prop system (Stage.tsx), so it shows its states (a lantern lit, a kettle steaming, a cup filled
 * by a curve), sits in the art style's own pen, and offers its sockets (a handle, a grip, a seat) to hands and binds.
 *
 * This file is the pure half: the plan of a thing (cached, so a frame never rebuilds a prop it already built), the
 * prop state a piece's parameters ask for at this moment, the prop's size on the stage, and where its sockets are in
 * stage px. Nothing here throws; a thing without `prop` gives null and is drawn as before.
 */

const fin = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const cache = new Map<string, PropPlan>();

/** the prop plan a designed thing stands for, in an art style (null: not a library prop) */
export function planOfThing(th: Thing | undefined | null, style: string, state?: PropState, era?: string | number): PropPlan | null {
  try {
    const ref = th?.prop;
    if (/* (an animal looks the same in somebody's arms as on its feet) */ th?.creature || !ref || typeof ref.words !== "string" || !ref.words.trim()) return null;
    const base = ref.state ? readState(ref.state) : {};
    const st: PropState = { ...base, ...(state ?? {}) };
    const key = `${ref.words}|${ref.seed}|${style}|${JSON.stringify(st)}|${ref.tint ?? ""}|${ref.text ?? ""}|${era ?? ""}`;
    const hit = cache.get(key);
    if (hit) return hit;
    const o = { seed: ref.seed, style, state: st, ...(ref.tint ? { tint: ref.tint } : {}), ...(ref.text ? { text: ref.text } : {}), ...(era !== undefined ? { era } : {}) };
    let plan = propFor(ref.words, o);
    // a pack prop (a court's gavel, a tea picker's basket, an Edo lantern) is drawn by the catalogue builder it is
    // based on; the catalogue's own words always win, so this only reaches words the catalogue does not know
    if (plan?.matched === "fallback") { try { plan = packsOf()?.packPropFor(ref.words, o) ?? plan; } catch { /* keep the catalogue's answer */ } }
    if (!plan || plan.matched === "fallback" || !Array.isArray(plan.prims) || !plan.prims.length) return null;
    // a long reel asks for a few hundred states at most; a runaway cache is cleared rather than grown
    if (cache.size > 600) cache.clear();
    cache.set(key, plan);
    return plan;
  } catch { return null; }
}

const BOOLS = ["broken", "burning", "wet", "dirty", "steaming", "spilled", "folded", "eaten", "wrapped", "glowing"] as const;
/**
 * The prop state a piece's live parameters ask for (play.ts `pieces[].st`: keys eased in, curves applied outright).
 * `keyed` names the parameters the shot really set: `open` and `on` start at 0 for every piece, so a 0 there only
 * counts when somebody keyed it (an umbrella is drawn as its own default otherwise).
 */
export function propStateOf(st: Record<string, number> | undefined, keyed: ReadonlySet<string>): PropState {
  const out: PropState = {};
  if (!st) return out;
  if (fin(st.open) && (st.open > 0.001 || keyed.has("open"))) out.open = Math.max(0, Math.min(1, st.open));
  if (fin(st.on) && (st.on > 0.001 || keyed.has("on"))) { out.on = st.on > 0.5; if (!keyed.has("lit")) out.lit = st.on > 0.5; }
  if (fin(st.lit)) out.lit = st.lit > 0.5;
  if (fin(st.fill)) out.fill = Math.max(0, Math.min(1, st.fill));
  if (fin(st.wear)) out.wear = Math.max(0, Math.min(1, st.wear));
  if (fin(st.burn) && st.burn > 0.5) out.burning = true;
  if (fin(st.condition)) { if (st.condition > 0.5) out.dirty = true; out.wear = Math.max(out.wear ?? 0, Math.min(1, st.condition)); }
  for (const k of BOOLS) if (fin(st[k])) out[k] = st[k] > 0.5;
  return out;
}

/** whether the prop draws this state itself (so the generic event drawing over it is left out) */
export function propShows(plan: PropPlan | null, state: "fill" | "open" | "lit" | "eaten"): boolean {
  if (!plan) return false;
  const def = propDef(plan.id);
  return !!def && (def.states as readonly string[]).includes(state);
}

/** a set piece's thing at the size the stage draws it: the 100-unit canvas is `px` tall (Stage.tsx), the prop fills 94 */
export function pieceScale(plan: PropPlan, th: Thing): number {
  const px = Math.min(900, (th.height ?? 1) * 640);
  return (px * 0.94) / Math.max(1, plan.w, plan.h);
}
/** a prop in a hand, in the rig's own units: about its real size, never bigger than an armful */
export function heldScale(plan: PropPlan, th?: Pick<Thing, "height">): number {
  const big = Math.max(1, plan.w, plan.h), h = th?.height ?? 0;
  return h > 0.42 ? Math.min(1.6, Math.min(420, h * 520) / big) : Math.min(0.9, 260 / big, /* (a cricket ball is a cricket ball beside whoever holds it: the camera goes near, it does not grow) */ h > 0 ? Math.max(38, h * 520) / big : 9);
}

/**
 * Where each library prop's sockets are on the stage (stage px), by `<piece>.<socket>`, and the piece id itself at
 * the socket a hand would use (its handle, else its grip, else its top). Binds and hands read these: a bind "on" the
 * kettle reaches for its handle, not the middle of the piece.
 */
export function propSocketsOf(layout: Pick<Layout, "placed"> | null | undefined, things: ReadonlyMap<string, Thing> | undefined, style = "plain"): Record<string, { x: number; y: number }> {
  const out: Record<string, { x: number; y: number }> = {};
  try {
    for (const p of layout?.placed ?? []) {
      if (p.kind !== "thing" || !p.thing) continue;
      const th = things?.get(p.thing);
      const plan = planOfThing(th, style);
      if (!plan || !th) continue;
      const k = pieceScale(plan, th), bx = p.x + p.w / 2, by = FLOOR + BASE - 30;
      for (const [name, s] of Object.entries(plan.sockets ?? {})) if (s && fin(s.x) && fin(s.y)) out[`${p.id}.${name}`] = { x: bx + s.x * k, y: by + s.y * k };
      const use = out[`${p.id}.handle`] ?? out[`${p.id}.grip`] ?? out[`${p.id}.top`];
      if (use) out[p.id] = use;
    }
  } catch { /* no sockets: binds use the piece's mark */ }
  return out;
}

/** what hangs on a wall or from the ceiling is as big as it really is: a world map, chalk marks up a wall, a fan. Null: any other loose thing. */
export const muralPx = (th: Thing, l: { back?: true; hung?: true; under?: true }): number | null => (l.hung || (l.back && !l.under && (th.picture || hasMoves(th)) && (th.height ?? 0) > 0.4) ? Math.min(900, Math.max(200, (th.height ?? 0.5) * 640)) : null);
