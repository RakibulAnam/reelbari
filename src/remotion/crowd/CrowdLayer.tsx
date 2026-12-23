import React from "react";
import { handOf } from "../looks";
import type { Layout } from "../stage/catalog";
import type { Pt } from "../stage/surfaces";
import type { Crowd } from "../stage/types";
import { CardArt, EDGE_POSES, SilhouetteArt, VehicleArt, type Pose, type StyleKey } from "./cards";
import { crowdAt, planCrowd, readCrowds, type ContactLike, type CrowdCtx, type CrowdPlan, type MemberNow, type SupportItem } from "./plan";
import { BODY } from "./pools";
import { SupportArt } from "./supports";

/**
 * The CROWD LAYER (A1 2D, §1.7.6): draws a shot's crowds in stage px, meant to sit inside the stage's camera group
 * (and inside the set transform, so a crowd on a carrier rocks with it; `setTransform` wraps it when the caller does
 * not). Three rings, picked by size on screen, never by the director: named actors are the hero ring (the stage draws
 * them); mid-ring people are faceless cards drawn once into <defs> and placed with <use>; anyone under ~150 px on
 * screen is a far-ring silhouette, one shape, bobbing. Supports (chairs, mats, steps, a deck, a bus) are drawn
 * interleaved with the people by depth, so a railing hides legs and a chair back shows behind a sitter.
 *
 * Cheap by design: one <use> per person per frame, a few dozen <defs>, no filters on people (a ghost crowd gets one
 * soft glow). An old reel has no crowds and this draws nothing.
 */
export type CrowdLayerProps = {
  /** the shot's crowds (shot.crowds), read leniently */
  crowds: unknown;
  layout: Layout;
  /** frame within the shot, the shot's length in frames, the reel's fps */
  frame: number; dur: number; fps: number;
  /** the shot's seed (play.ts `seed`) */
  seed: number;
  /** the art style: a style key, or a template id (flatCartoon, notebookDoodle, stickman) */
  style: StyleKey | string;
  /** the art style's own drawing of one person (stage/styles/common.tsx) */
  Card?: React.FC<{ body: MemberNow["m"]["body"]; outfit: MemberNow["m"]["outfit"]; pose: Pose; frame: number; back: boolean; ghost: boolean }>;
  /** the art style redraws benches, vehicles and far shapes in its own material */
  sew?: (n: React.ReactNode, key: string) => React.ReactNode;
  /** the style draws its own night (chalk on black) */
  dark?: boolean;
  /** the camera's scale (play/stage `v.s`): decides who is far enough to be a silhouette */
  zoom?: number;
  /** the contact bus's contacts in this shot: `at` in shot frames, stage px */
  contacts?: readonly ContactLike[];
  avoid?: CrowdCtx["avoid"];
  pointOf?: (id: string) => Pt | null;
  /** declared surfaces (shot or set `surfaces`) */
  surfaces?: unknown;
  backdrop?: string;
  /** only people standing on floor lines within [min, max) (to draw some behind the actors and some in front) */
  zRange?: [number, number];
  setTransform?: string;
  uid?: string;
  /**
   * 0..1, how far out of focus this band of the crowd is (the stage sets it from the camera: 0 in a wide, up to 1 in
   * a close-up). A close shot keeps the lead readable: the people behind are thinned out, softened and paled, the way
   * a lens throws a background crowd out of focus. 0 or absent: drawn exactly as before.
   */
  soft?: number;
};

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

export const styleOf = (s: string | undefined): StyleKey => handOf(s);
/** far ring below this many px tall on screen */
export const FAR_PX = 150;

/** Plan every crowd of a shot (cached per crowd object). */
export function crowdPlans(p: Pick<CrowdLayerProps, "crowds" | "layout" | "seed" | "fps" | "dur" | "avoid" | "pointOf" | "surfaces" | "backdrop">): CrowdPlan[] {
  const list: Crowd[] = Array.isArray(p.crowds) && p.crowds.every((c) => c && typeof c === "object" && Array.isArray((c as Crowd).keys) && typeof (c as Crowd).count === "number") ? (p.crowds as Crowd[]) : readCrowds({ crowds: p.crowds });
  const ctx: CrowdCtx = { layout: p.layout, seed: p.seed >>> 0, fps: p.fps, dur: p.dur, avoid: p.avoid, pointOf: p.pointOf, surfaces: p.surfaces, backdrop: p.backdrop };
  return list.slice(0, 2).map((c) => planCrowd(c, ctx));
}

type Item = { z: number; sub: number; y: number; key: string; node: () => React.ReactNode };
const outfitKey = (n: MemberNow) => `${n.m.outfit.top}.${n.m.outfit.bottom}.${n.m.outfit.head}.${n.m.outfit.extra}`;
const SEATED_POSES = new Set<Pose>(["sit_ground", "sit_edge", "sitg_cheer", "site_cheer", "squat", "kneel", "row"]);

export const CrowdLayer: React.FC<CrowdLayerProps> = (props) => {
  const { layout, frame, dur, fps, dark = false, zoom = 1, contacts, zRange, setTransform, uid = "cr" } = props;
  const soft = typeof props.soft === "number" && Number.isFinite(props.soft) ? Math.max(0, Math.min(1, props.soft)) : 0;
  if (props.crowds === undefined || props.crowds === null || !layout) return null;
  const style = styleOf(props.style);
  const by = (n: React.ReactNode, key: string) => (props.sew ? props.sew(n, key) : n);
  let plans: CrowdPlan[] = [];
  try { plans = crowdPlans(props); } catch { return null; }
  if (!plans.length) return null;
  const defs = new Map<string, React.ReactNode>();
  const items: Item[] = [];
  const inRange = (z: number) => !zRange || (z >= zRange[0] && z < zRange[1]);
  const t = frame / (fps || 30);
  for (const plan of plans) {
    for (const s of plan.supports) if (inRange(s.z)) items.push({ z: s.z, sub: s.sub, y: s.y ?? s.z, key: `${plan.id}.${s.key}`, node: () => (props.sew ? <g key={`${plan.id}.${s.key}`}>{by(<SupportArt item={s as SupportItem} style={style} dark={dark} />, s.key)}</g> : <SupportArt key={`${plan.id}.${s.key}`} item={s as SupportItem} style={style} dark={dark} />) });
    const now = crowdAt(plan, frame, { fps, dur, contacts });
    for (const n of now) {
      if (!inRange(n.sortZ)) continue;
      const m = n.m;
      // out of focus: two in three standing people fade away as the camera closes in (a fade, so a glide never pops)
      const thin = soft > 0 && !m.vehicle ? (m.i % 3 === 1 ? 1 - clamp01((soft - 0.25) / 0.25) : m.i % 3 === 2 ? 1 - clamp01((soft - 0.5) / 0.25) : 1) : 1;
      if (thin <= 0.01) continue;
      // on paper or in pen a half-faded person reads as a ghost: there they are either in the picture or not
      if (style !== "flat" && thin < 0.5) continue;
      const alpha = style === "flat" ? n.alpha * thin : n.alpha;
      const vars: Record<string, string> = { ...m.vars, "--ln": dark ? m.vars["--lnd"] : m.vars["--ln"], "--sil": dark ? m.vars["--sild"] : m.vars["--sil"] };
      let id: string, sx = n.unit, y = n.y, extra: React.ReactNode = null;
      if (m.vehicle) {
        id = `${uid}v${m.vehicle}${n.frame % 2}`;
        if (!defs.has(id)) defs.set(id, <g id={id} key={id}>{by(<VehicleArt style={style} kind={m.vehicle} frame={n.frame % 2} dark={dark} />, id)}</g>);
        if (n.honk) extra = <path key="h" d={`M${n.x + n.face * 60 * n.unit} ${n.y - 70 * n.unit} l${n.face * 14 * n.unit} ${-10 * n.unit} M${n.x + n.face * 64 * n.unit} ${n.y - 58 * n.unit} l${n.face * 18 * n.unit} 0 M${n.x + n.face * 60 * n.unit} ${n.y - 46 * n.unit} l${n.face * 14 * n.unit} ${10 * n.unit}`} stroke={style === "doodle" ? "#1f3aa0" : dark ? "#eceef6" : "#1d1b2e"} strokeWidth={Math.max(2, 2.2 * n.unit)} strokeLinecap="round" />;
      } else if (BODY[m.body].h * n.unit * zoom < FAR_PX) {
        // far ring: one shape, a group bob instead of a walk cycle
        const seated = SEATED_POSES.has(n.pose);
        id = `${uid}s${seated ? 1 : 0}`;
        if (!defs.has(id)) defs.set(id, <g id={id} key={id}>{by(<SilhouetteArt style={style} seated={seated} dark={dark} />, id)}</g>);
        sx = n.unit * (BODY[m.body].h / 100);
        const lively = n.state === "cheer" || n.state === "walk" || n.state === "flee" ? 3 : 1;
        y -= Math.abs(Math.sin(t * (2 + lively) + m.phase * 6.28)) * lively * 1.5 * n.unit;
        if (EDGE_POSES.has(n.pose)) y += 20 * n.unit;
      } else {
        id = `${uid}c${m.body}.${outfitKey(n)}.${n.pose}.${n.frame}.${m.back ? 1 : 0}.${m.ghost ? 1 : 0}`.replace(/[^a-zA-Z0-9_.-]/g, "");
        if (!defs.has(id)) defs.set(id, <g id={id} key={id}>{props.Card ? <props.Card body={m.body} outfit={m.outfit} pose={n.pose} frame={n.frame} back={m.back} ghost={m.ghost} /> : <CardArt style={style} body={m.body} outfit={m.outfit} pose={n.pose} frame={n.frame} back={m.back} dark={dark} ghost={m.ghost} />}</g>);
      }
      const tr = `translate(${n.x.toFixed(1)} ${y.toFixed(1)})${n.rot ? ` rotate(${n.rot.toFixed(1)})` : ""} scale(${(n.face * sx).toFixed(3)} ${sx.toFixed(3)})`;
      const k = `${plan.id}.${m.i}`;
      items.push({ z: n.sortZ, sub: 0, y: n.y, key: k, node: () => <g key={k}><use href={`#${id}`} transform={tr} style={vars as React.CSSProperties} opacity={alpha < 0.999 ? alpha : undefined} />{extra}</g> });
    }
  }
  items.sort((a, b) => a.z - b.z || a.sub - b.sub || a.y - b.y);
  const ghostly = plans.some((p) => p.pool.ghost);
  const body = (
    <g data-crowds={plans.map((p) => p.id).join(",")}>
      <defs>{[...defs.values()]}</defs>
      {soft > 0.05 && style === "flat" ? <filter id={`${uid}dof`} x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation={(soft * 4).toFixed(2)} /></filter> : null}
      <g style={ghostly ? { filter: "drop-shadow(0 0 10px rgba(200,220,255,0.8))" } : undefined} filter={soft > 0.05 && style === "flat" ? `url(#${uid}dof)` : undefined} opacity={soft > 0.05 && style === "flat" ? 1 - 0.3 * soft : undefined}>{items.map((it) => it.node())}</g>
    </g>
  );
  return setTransform ? <g transform={setTransform}>{body}</g> : body;
};
