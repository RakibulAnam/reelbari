import type { OverlaySpec, Slot } from "./spec";

/**
 * Handoffs (A11, MASTER §1.7.5): an overlay element that does not stay an overlay.
 *
 *  1. Within a shot, a `handoff` event turns an overlay icon into something in the world (a prop, weather, a
 *     creature, a crowd, text) or back: the icon lifts off, travels on an arc to the target's projected stage point
 *     and cross-fades into it within 12 frames. Styles: pop_out (a hop and a pop), drop (falls into place), morph
 *     (shrinks into the target while it grows). `handoffAt` gives the icon's and the target's state at any frame.
 *
 *  2. Across a cut, an item marked `carry` (or with the same id in the next shot) continues instead of restarting:
 *     its box glides from where it was to its new slot over the first frames of the next shot, a counter or HUD goes
 *     on from the value it reached, a map's route keeps the progress it had. `planCarry` works this out for a run of
 *     shots; `carryAt` blends one shot's start.
 *
 * Pure numbers; the overlay layer draws.
 */
export type Pt = { x: number; y: number };
export type HandoffStyle = "pop_out" | "drop" | "morph";
export type HandoffNow = {
  phase: "before" | "flying" | "fading" | "after";
  x: number; y: number; scale: number; rot: number;
  /** the overlay icon's opacity and the world target's (they cross within 12 frames) */
  iconAlpha: number; targetAlpha: number;
  /** a small burst ring at the landing (0 none .. 1 full) */
  burst: number;
};

const FLY_FRAMES = 16, FADE_FRAMES = 12;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, Number.isFinite(v) ? v : a));

/** the handoff's state at shot time `t` (0..1) for a shot `sec` long; `from` and `to` in frame px */
export function handoffAt(ev: { t: number; style?: string }, from: Pt, to: Pt, t: number, sec: number, fps = 30): HandoffNow {
  const frames = Math.max(1, sec * fps);
  const f = (clamp(t) - clamp(ev.t)) * frames;
  const style: HandoffStyle = ev.style === "drop" || ev.style === "morph" ? ev.style : "pop_out";
  if (f < 0) return { phase: "before", x: from.x, y: from.y, scale: 1, rot: 0, iconAlpha: 1, targetAlpha: 0, burst: 0 };
  const u = clamp(f / FLY_FRAMES);
  const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  const dx = to.x - from.x, dy = to.y - from.y, dist = Math.hypot(dx, dy);
  let x = from.x + dx * ease, y = from.y + dy * ease, scale = 1, rot = 0;
  if (style === "pop_out") { y -= Math.sin(Math.PI * ease) * Math.min(420, 120 + dist * 0.35); scale = 1 + 0.35 * Math.sin(Math.PI * Math.min(1, u * 1.4)); rot = 18 * Math.sin(Math.PI * ease); }
  else if (style === "drop") { const g = u * u; x = from.x + dx * Math.min(1, u * 1.3); y = from.y + dy * g; rot = 8 * u; }
  else { scale = 1 - 0.55 * ease; }
  if (f < FLY_FRAMES) return { phase: "flying", x, y, scale, rot, iconAlpha: 1, targetAlpha: style === "morph" ? 0.6 * ease : 0, burst: 0 };
  const v = clamp((f - FLY_FRAMES) / FADE_FRAMES);
  const landed = { x: to.x, y: to.y, rot: 0 };
  if (v < 1) return { phase: "fading", ...landed, scale: style === "morph" ? 0.45 * (1 - v) : 1 + 0.25 * v, iconAlpha: 1 - v, targetAlpha: style === "morph" ? 0.6 + 0.4 * v : v, burst: style === "morph" ? 0 : Math.sin(Math.PI * v) };
  return { phase: "after", ...landed, scale: 0, iconAlpha: 0, targetAlpha: 1, burst: 0 };
}

// ───────────── across a cut ─────────────

/** where an item was and what it showed at the end of the shot before */
export type CarryState = {
  box?: { x: number; y: number; w: number; h: number };
  /** a counter's, HUD's or chart's last value; a map route's progress */
  value?: number;
  progress?: number;
};
/** an item's end state in one shot (the layer fills this from what it drew, or `endState` estimates it) */
export type CarryOut = Record<string, CarryState>;

/** frames the glide into the next shot takes */
export const CARRY_FRAMES = 10;

/** which items of each shot continue from the shot before: same id in consecutive shots, and the earlier one ends
 *  on screen (t1 ≥ 0.95) or is marked carry. Returns, per shot, the ids that arrive carried. */
export function planCarry(shots: readonly (readonly OverlaySpec[] | undefined)[]): Set<string>[] {
  const out: Set<string>[] = shots.map(() => new Set<string>());
  for (let i = 1; i < shots.length; i++) {
    const prev = shots[i - 1] ?? [], cur = shots[i] ?? [];
    for (const s of cur) {
      const p = prev.find((q) => q.id === s.id && q.kind === s.kind);
      if (p && (p.carry || s.carry || p.t1 >= 0.95)) out[i].add(s.id);
    }
  }
  return out;
}

/** a spec's natural end state (what it shows at its last frame), for carrying into the next shot */
export function endState(s: OverlaySpec, box?: CarryState["box"]): CarryState {
  const b = box ? { box } : {};
  switch (s.kind) {
    case "counter": return { ...b, value: s.to };
    case "hud": return { ...b, value: typeof s.value === "number" ? s.value : s.value[s.value.length - 1]?.v ?? s.max };
    case "map": return { ...b, progress: 1 };
    case "chart": return { ...b, value: s.series[s.series.length - 1]?.value ?? 0 };
    default: return b;
  }
}

/** 0..1 of the glide into a carried shot at frame `f` of it (1 once it has settled) */
export const carryU = (f: number) => { const u = clamp(f / CARRY_FRAMES); return 1 - Math.pow(1 - u, 3); };
/** a box part-way from where it was to where it goes */
export function carryBox(from: CarryState["box"] | undefined, to: { x: number; y: number; w: number; h: number }, f: number): { x: number; y: number; w: number; h: number } {
  if (!from) return to;
  const u = carryU(f);
  return { x: from.x + (to.x - from.x) * u, y: from.y + (to.y - from.y) * u, w: from.w + (to.w - from.w) * u, h: from.h + (to.h - from.h) * u };
}

/** the frame box of a named slot (9:16, inside the safe area the platforms' buttons leave) */
export function slotBox(slot: Slot | { x: number; y: number; w: number; h: number } | undefined, kind: string): { x: number; y: number; w: number; h: number } {
  if (slot && typeof slot === "object") return slot;
  const named: Record<Slot, { x: number; y: number; w: number; h: number }> = {
    top: { x: 70, y: 190, w: 940, h: 520 }, upper: { x: 70, y: 300, w: 940, h: 700 }, middle: { x: 60, y: 560, w: 960, h: 800 },
    lower: { x: 70, y: 1050, w: 940, h: 520 }, bottom: { x: 70, y: 1300, w: 940, h: 300 }, full: { x: 0, y: 0, w: 1080, h: 1920 },
    lower_third: { x: 50, y: 1360, w: 980, h: 200 }, corner_tl: { x: 50, y: 170, w: 400, h: 220 }, corner_tr: { x: 630, y: 170, w: 400, h: 220 },
    corner_bl: { x: 50, y: 1380, w: 400, h: 220 }, corner_br: { x: 630, y: 1380, w: 400, h: 220 },
  };
  if (slot) return named[slot];
  // a map is tall, the way a phone holds it
  if (kind === "map") return { x: 50, y: 300, w: 980, h: 1160 };
  // each kind's natural place: maps and charts fill the upper middle, HUDs sit in a top corner, captions low
  const def: Record<string, Slot> = { map: "middle", chart: "upper", counter: "top", hud: "corner_tl", lower_third: "lower_third", caption: "bottom", dressing: "full", label: "top", callout: "top", arrow: "top", flow: "lower", icon: "top" };
  return named[def[kind] ?? "top"];
}
