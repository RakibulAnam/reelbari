/**
 * TRACKED SUBJECT (MASTER A16e): `shot.subject` names an actor, a set piece or a prop on a path (a ball, a kite, a
 * paper boat) that the picture is about; the studio's planner makes its follow set-up from it (studio/camera.ts). This is
 * the lenient reader for what a director wrote.
 *
 *   "subject": "ball"                                   follow the prop on the path "ball"
 *   "subject": { "on": "rina", "tight": 1.4, "lead": 0.6, "zone": 0.25 }
 */

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const num = (v: unknown): number | undefined => { const n = typeof v === "string" ? parseFloat(v) : v; return typeof n === "number" && Number.isFinite(n) ? n : undefined; };

export type Subject = {
  /** an actor id, a piece id, or a path id (shot.paths[].id) */
  id: string;
  /** 1 keeps the shot's own framing size; 2 frames it twice as tight (≤ 3) */
  tight: number;
  /** 0..1: how much room is left in front of a moving subject (1: about a third of the frame) */
  lead: number;
  /** 0..0.6: the half-width of the dead zone, as a share of the frame's half-width; inside it the camera holds */
  zone: number;
  /** 0..1: how much the camera lags (0: locked on, 1: a slow, heavy follow) */
  lag: number;
  /** follow on one axis only ("x": a pan along a race; "y": a tilt up a climbing kite) */
  axis?: "x" | "y";
};

const ident = (v: unknown, max = 32): string | undefined => {
  if (typeof v !== "string") return undefined;
  const s = v.trim().slice(0, max);
  return s ? s : undefined;
};

/**
 * Reads a subject the way a director might write it: an id, or an object with `on` / `id` / `who` and optional
 * tight, lead, zone, lag and axis. Numbers are clamped; anything else is left out. `known` (optional) says whether
 * an id is in the shot; an unknown subject is null, never an error.
 */
export function readSubject(raw: unknown, known?: (id: string) => boolean): Subject | null {
  const o = typeof raw === "string" ? { on: raw } : raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;
  if (!o) return null;
  const id = ident(o.on ?? o.id ?? o.who ?? o.target);
  if (!id || (known && !known(id))) return null;
  const axis = o.axis === "x" || o.axis === "y" ? o.axis : undefined;
  return {
    id,
    tight: clamp(num(o.tight ?? o.zoom) ?? 1, 0.6, 3),
    lead: clamp(num(o.lead) ?? 0.5, 0, 1),
    zone: clamp(num(o.zone ?? o.deadzone) ?? 0.2, 0, 0.6),
    lag: clamp(num(o.lag) ?? 0.4, 0, 1),
    ...(axis ? { axis } : {}),
  };
}
