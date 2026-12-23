import React from "react";
import { AbsoluteFill, Freeze, useCurrentFrame } from "remotion";
import type { Scene } from "../schema";
import { KineticType } from "../kinetic/KineticType";
import { OverlayLayer, StageOverlayGroup, endStates } from "../overlay/OverlayLayer";
import { planCarry, type CarryOut } from "../overlay/handoff";
import { STAMP_ID } from "../overlay/stamp";
import { specsFromShot, type OverlayData, type OverlaySpec } from "../overlay/spec";
import { floorToStage, routineAt } from "../routine/formation";
import { ScreenKitView } from "../screen/ScreenKit";
import { PRESENTATIONS, readScreenKit, type Presentation } from "../screen/kitTypes";
import { mountForKey, mountKindOf, mountPostAt, mountZoom, type MountKind } from "../screen/mount";
import { POV_INFO, PovView, povHeldFrame, povOf, type PovId } from "../screen/pov";
import { postTransform } from "./camera2";
import { FLOOR } from "./catalog";
import type { ActorNow } from "./play";
import { POSES, blendPose, walkPose, type Pose } from "./rig";
import type { Routine, Shot, Staging } from "./types";

/**
 * Phase 5 on the stage (MASTER §6 items 30–33): what a shot carries for screens, points of view, camera bodies,
 * kinetic type, overlays and dance routines, read once and drawn by MainVideo and the 2D stage.
 *
 * Every piece here is opt-in by field. A shot with none of these fields gets its children back untouched (no wrapper
 * element at all), so an old reel's element tree, and its picture, are exactly what they were.
 *
 * The shot fields this module reads (all optional, all lenient):
 *  - `screenKit: { kit, presentation, from, to }`: a made-up app the shot holds (src/remotion/screen kitTypes).
 *    Written by the studio's Screen Designer after the stage validator ran (like `transition`), so it is not in
 *    the contract's key list; `cleanStaging` keeps unknown shot keys as they are.
 *  - `rig: { mount?, pov?, amount? }`: the body the camera is (a phone in a hand, a drone, a helmet ...) or a point of
 *    view (selfie, CCTV, dashcam, bodycam, binoculars, keyhole). A camera key's own `pov` word ("CCTV", "DASH",
 *    "GOPRO") and `mount.preset` (gopro, dash) are read too.
 *  - `type` (A-5 TypeTrack) and `overlay` (A11 items): the contract's own fields, already checked by contract.ts.
 *  - `routine` (A18): the contract's dance routine, played on the 2D stage.
 */

type O = Record<string, unknown>;
const obj = (v: unknown): O | undefined => (v && typeof v === "object" && !Array.isArray(v) ? (v as O) : undefined);
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const unit = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? clamp(v > 1 ? v / 100 : v) : d);

// ───────────── the shot's screen kit ─────────────
export type ShotKit = { kit: unknown; presentation: Presentation; from: number; to: number };
const kitCache = new WeakMap<object, ShotKit | null>();
/** the screen kit a shot holds, read leniently (null: none); a kit with no events and no rows is no kit */
export function shotKitOf(shot: unknown): ShotKit | null {
  const s = obj(shot);
  if (!s || s.screenKit == null) return null;
  const hit = kitCache.get(s);
  if (hit !== undefined) return hit;
  let out: ShotKit | null = null;
  try {
    const r = obj(s.screenKit);
    const raw = r && (r.kit && typeof r.kit === "object" ? r.kit : r);
    const spec = raw ? readScreenKit(raw) : null;
    if (spec && (spec.events.length || spec.rows.length)) {
      const p = typeof r?.presentation === "string" ? r.presentation.toLowerCase() : "";
      const from = unit(r?.from, 0), to = unit(r?.to, 1);
      out = { kit: spec, presentation: (PRESENTATIONS as readonly string[]).includes(p) ? (p as Presentation) : "full", from: to - from < 0.1 ? 0 : from, to: to - from < 0.1 ? 1 : to };
    }
  } catch { out = null; }
  kitCache.set(s, out);
  return out;
}

/**
 * A shot that holds a screen kit: inside its window the kit is shown its own way (full screen, a phone in a hand
 * with the stage behind, over a shoulder, a picture-in-picture card); outside it the stage plays as it was. The
 * stage is drawn once either way (it is the kit's `world`).
 */
export const KitFrame: React.FC<{ shot: Shot | undefined; template: string; durationInFrames: number; fps: number; uid: string; children: React.ReactNode }> = ({ shot, template, durationInFrames, fps, uid, children }) => {
  const k = shotKitOf(shot);
  if (!k) return <>{children}</>;
  return <KitFrameOn k={k} template={template} durationInFrames={durationInFrames} fps={fps} uid={uid}>{children}</KitFrameOn>;
};
const KitFrameOn: React.FC<{ k: ShotKit; template: string; durationInFrames: number; fps: number; uid: string; children: React.ReactNode }> = ({ k, template, durationInFrames, fps, uid, children }) => {
  const frame = useCurrentFrame();
  const f0 = Math.round(k.from * durationInFrames), f1 = Math.max(f0 + 1, Math.round(k.to * durationInFrames));
  if (frame < f0 || frame >= f1) return <>{children}</>;
  return <ScreenKitView kit={k.kit} template={template} sec={(frame - f0) / fps} frame={frame - f0} fps={fps} presentation={k.presentation} world={children} uid={uid} />;
};

// ───────────── the camera as a body, and points of view ─────────────
export type ShotRig = { mount: MountKind | null; pov: PovId | null; amount: number };
const rigCache = new WeakMap<object, ShotRig | null>();
/**
 * The camera body and POV a shot asks for. A screen POV (a phone in a hand, over a shoulder, full screen) is the
 * screen kit's presentation, not a camera: it is left to KitFrame. A first-person shot (fp) is its own layer.
 */
export function shotRigOf(shot: unknown): ShotRig | null {
  const s = obj(shot);
  if (!s) return null;
  const hit = rigCache.get(s);
  if (hit !== undefined) return hit;
  let out: ShotRig | null = null;
  try {
    const r = obj(s.rig) ?? (typeof s.rig === "string" ? { mount: s.rig } : undefined);
    const cams = Array.isArray(s.cam) ? (s.cam as O[]) : [];
    const camPov = cams.map((k) => povOf(k?.pov)).find((p): p is PovId => !!p) ?? null;
    let pov = povOf(r?.pov) ?? camPov;
    if (pov && POV_INFO[pov].presentation) pov = null;
    // a camera key's own preset: only the bodies (gopro, dash); "free", "object" and "set" are other solvers' cameras
    const camMount = cams.map((k) => { const pr = obj(k?.mount)?.preset; return pr === "gopro" || pr === "dash" ? mountForKey(k as never) : null; }).find((m): m is MountKind => !!m) ?? null;
    const mount = mountKindOf(r?.mount) ?? camMount;
    const amount = typeof r?.amount === "number" && Number.isFinite(r.amount) ? clamp(r.amount, 0, 3) : 1;
    if ((pov || mount) && !s.fp) out = { mount, pov, amount };
  } catch { out = null; }
  rigCache.set(s, out);
  return out;
}

/**
 * The camera's body motion (handheld phone, tripod, car mount, helmet, drone, selfie stick) laid on the finished
 * picture, the same way a camera move's post transform is. A POV shot gets its body from PovFrame instead.
 */
export const RigPost: React.FC<{ shot: Shot | undefined; seed: number; fps: number; durationInFrames: number; children: React.ReactNode }> = ({ shot, seed, fps, durationInFrames, children }) => {
  const rig = shotRigOf(shot);
  if (!rig?.mount || rig.pov) return <>{children}</>;
  return <RigPostOn mount={rig.mount} amount={rig.amount} seed={seed} fps={fps} dur={durationInFrames}>{children}</RigPostOn>;
};
const RigPostOn: React.FC<{ mount: MountKind; amount: number; seed: number; fps: number; dur: number; children: React.ReactNode }> = ({ mount, amount, seed, fps, dur, children }) => {
  const frame = useCurrentFrame();
  const post = mountPostAt(mount, frame, fps, seed, { amount, dur });
  // a lens that sees more (a drone, a helmet) would shrink the picture and show its edges: only a tighter lens zooms here
  const z = Math.max(1, mountZoom(mount));
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: postTransform({ ...post, scale: post.scale * z }), transformOrigin: "50% 50%" }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};

/**
 * A point of view: the stage seen through a selfie camera, a CCTV camera (8 frames a second, greyed, a time code),
 * a dashcam, a body camera, binoculars or a keyhole. The picture is held on the POV's own frame rate.
 */
export const PovFrame: React.FC<{ shot: Shot | undefined; template: string; fps: number; seed: number; lang: "bn" | "en"; uid: string; children: React.ReactNode }> = ({ shot, template, fps, seed, lang, uid, children }) => {
  const rig = shotRigOf(shot);
  if (!rig?.pov) return <>{children}</>;
  return <PovFrameOn pov={rig.pov} template={template} fps={fps} seed={seed} lang={lang} uid={uid}>{children}</PovFrameOn>;
};
const PovFrameOn: React.FC<{ pov: PovId; template: string; fps: number; seed: number; lang: "bn" | "en"; uid: string; children: React.ReactNode }> = ({ pov, template, fps, seed, lang, uid, children }) => {
  const frame = useCurrentFrame();
  const held = povHeldFrame(pov, frame, fps);
  const world = held !== frame ? <Freeze frame={held}>{children}</Freeze> : children;
  return <PovView pov={pov} world={world} template={template} frame={frame} fps={fps} seed={seed} lang={lang} uid={uid} />;
};

// ───────────── overlays: specs per shot, carried across cuts ─────────────
const specCache = new WeakMap<object, OverlaySpec[]>();
/** the kinds whose natural place is the top slot (overlay/handoff.ts slotBox) */
const TOP_KINDS: ReadonlySet<string> = new Set(["counter", "label", "callout", "arrow", "icon"]);
/** a shot's overlay specs (empty for a shot with none); in 3D every overlay is drawn over the picture */
export function shotOverlays(shot: Shot | undefined, data?: OverlayData): OverlaySpec[] {
  if (!shot || !Array.isArray(shot.overlay) || !shot.overlay.length) return [];
  const hit = specCache.get(shot);
  if (hit) return hit;
  let out: OverlaySpec[] = [];
  try { out = specsFromShot(shot.overlay, data ?? {}); } catch { out = []; }
  // a day-in-the-life time stamp owns the top of the frame: an item that would sit in the top slot too (a counter, a
  // label, an icon) starts below the stamp's pill instead of under it
  if (out.some((x) => x.kind === "caption" && STAMP_ID.test(x.id))) {
    out = out.map((x) => (!x.slot && x.layer !== "stage" && TOP_KINDS.has(x.kind) && !(x.kind === "caption" && STAMP_ID.test(x.id)) ? { ...x, slot: { x: 70, y: 330, w: 940, h: 520 } } : x));
  }
  specCache.set(shot, out);
  return out;
}
/** the reel's own data for its charts, maps and routes (staging.overlayData), when it has any */
export const overlayDataOf = (st: Staging | undefined): OverlayData | undefined => obj((st as { overlayData?: unknown } | undefined)?.overlayData) as OverlayData | undefined;

const carryCache = new WeakMap<object, Set<string>[]>();
/** which ids arrive carried from the shot before, and that shot's end states (nothing for a reel without overlays) */
export function carryInto(st: Staging | undefined, index: number): { carried?: Set<string>; carry?: CarryOut } {
  if (!st?.shots?.length || index <= 0 || !st.shots.some((s) => s?.overlay?.length)) return {};
  try {
    let plan = carryCache.get(st);
    if (!plan) { const data = overlayDataOf(st); plan = planCarry(st.shots.map((s) => shotOverlays(s, data))); carryCache.set(st, plan); }
    const carried = plan[index];
    if (!carried?.size) return {};
    return { carried, carry: endStates(shotOverlays(st.shots[index - 1], overlayDataOf(st))) };
  } catch { return {}; }
}

/** a shot with a day-in-the-life time stamp (its pill sits at the top of the frame) */
export function stampOn(shot: Shot | undefined): boolean {
  const ov = (shot as { overlay?: unknown } | undefined)?.overlay;
  return Array.isArray(ov) && ov.some((o) => !!o && typeof o === "object" && (o as { kind?: unknown }).kind === "caption" && STAMP_ID.test(String((o as { id?: unknown }).id ?? "")));
}

/** a shot with a caption overlay in the bottom band (a day-in-the-life stamp sits at the top and does not count) */
export function captionOverlay(shot: Shot | undefined): boolean {
  const ov = (shot as { overlay?: unknown } | undefined)?.overlay;
  return Array.isArray(ov) && ov.some((o) => !!o && typeof o === "object" && (o as { kind?: unknown }).kind === "caption" && !STAMP_ID.test(String((o as { id?: unknown }).id ?? "")) && !(o as { slot?: unknown }).slot);
}

// ───────────── kinetic type (A-5) ─────────────
/** the words a type track shows: a phrase is the shot's on-screen words when it has them, else the spoken line */
export function typeTextOf(shot: Shot | undefined, scene: Scene | undefined): string {
  if (!shot?.type || !scene) return "";
  const phrase = /^phrase:/.test(shot.type.source);
  return ((phrase && scene.onscreen?.trim()) || scene.voiceover || scene.onscreen || "").trim();
}

/** with a map, a chart or the scene's explainer board filling the upper frame, the words take the lower third */
const LOW_BOX = { x: 70, y: 1260, w: 940, h: 420 };

/** a shot's kinetic type over the whole frame, on the voice's own word times when the reel has them */
export const TypeLayer: React.FC<{ shot: Shot | undefined; scene: Scene; frame: number; fps: number; durationInFrames: number; fill: string; stroke: string; accent?: string; seed?: number; low?: boolean }> = ({ shot, scene, frame, fps, durationInFrames, fill, stroke, accent, seed, low }) => {
  const text = typeTextOf(shot, scene);
  if (!shot?.type || !text) return null;
  const words = Array.isArray(scene.words) && scene.words.length ? scene.words : undefined;
  const shotEnd = durationInFrames / fps;
  return (
    <svg viewBox="0 0 1080 1920" width="100%" height="100%" style={{ position: "absolute", inset: 0, overflow: "visible", pointerEvents: "none" }}>
      <KineticType text={text} words={words} track={shot.type} sec={frame / fps} start={words ? undefined : 0.15} end={words ? undefined : Math.max(0.6, shotEnd - 0.4)} shotEnd={shotEnd} {...(low ? { box: LOW_BOX } : {})} fill={fill} stroke={stroke} accent={accent} seed={seed} />
    </svg>
  );
};

/**
 * Overlays and type for a picture with no 2D stage behind it (the 3D styles): everything in screen space, a stage-layer
 * overlay drawn over the picture like the rest, no actor anchors (callouts point at the named stage points).
 */
export const ScreenSpaceLayers: React.FC<{ shot: Shot | undefined; scene: Scene; staging: Staging | undefined; index: number; durationInFrames: number; fps: number; template: string; lang: "bn" | "en" }> = ({ shot, scene, staging, index, durationInFrames, fps, template, lang }) => {
  const frame = useCurrentFrame();
  const specs = shotOverlays(shot, overlayDataOf(staging));
  if (!specs.length && !shot?.type) return null;
  // with the scene's explainer board up (VisualLayer, the frame's upper half) a label, arrow or callout has no person or
  // piece to point at here (3D has no stage anchors) and would sit under the board: those are left out
  const board = !!scene.visual && !scene.code && !scene.screen && !specs.some((s) => s.kind === "map" || s.kind === "chart");
  const flat = specs.filter((s) => !(board && (s.kind === "label" || s.kind === "arrow" || s.kind === "callout"))).map((s) => (s.layer === "stage" ? { ...s, layer: "overlay" as const } : s));
  const t = clamp(frame / Math.max(1, durationInFrames)), sec = durationInFrames / fps;
  return (
    <>
      {flat.length ? <OverlayLayer specs={flat} t={t} sec={sec} style={template} lang={lang} curves={shot?.curves} events={shot?.events} {...carryInto(staging, index)} uid={`ov3${index}`} fps={fps} /> : null}
      {/* a broadcast's straps and ticker hold the lower third: its words are already on screen */}
      {(shot as { show?: unknown } | undefined)?.show ? null : <TypeLayer shot={shot} scene={scene} frame={frame} fps={fps} durationInFrames={durationInFrames} fill="#ffffff" stroke="#1c1020" accent="#ffd23f" low={!!scene.visual || specs.some((s) => s.kind === "map" || s.kind === "chart")} />}
    </>
  );
};

export { OverlayLayer, StageOverlayGroup };

// ───────────── a dance routine on the 2D stage (A18) ─────────────
/** a move's pose at u (0..1 through one bar of it): a few families on the rig's own poses, swaying on the beat */
function movePose(move: string | null, u: number, mirror: boolean, hold: boolean): Pose {
  const P = (n: string) => POSES[n] ?? POSES.stand;
  if (!move || hold) return P("stand");
  const m = move.toLowerCase();
  const sw = (Math.sin(u * Math.PI * 4) + 1) / 2;
  let pose: Pose;
  if (/clap/.test(m)) pose = blendPose(P("clap"), P("cheer"), sw * 0.4);
  else if (/point/.test(m)) pose = blendPose(P("point"), P("fingerUp"), sw);
  else if (/wave|arm|body/.test(m)) pose = blendPose(P("wave"), P("cheer"), sw);
  else if (/heart|hit|pose|freeze/.test(m)) pose = blendPose(P("stand"), P("holdUp"), clamp(u * 4));
  else if (/step|walk|touch|shuffle|march/.test(m)) pose = blendPose(walkPose(u * 4), P("clap"), 0.25);
  else if (/jump|hop|kick/.test(m)) pose = blendPose(P("cheer"), P("kick"), sw * 0.6);
  else pose = blendPose(P("cheer"), P("stand"), sw);
  return mirror ? { ...pose, lean: -pose.lean } : pose;
}

/**
 * The performers of a routine where the routine has them at `sec`: their floor slot on the stage, a dance move's
 * pose, facing the camera's way. Everybody else is as the blocking left them. Nothing changes without a routine.
 */
export function danceActors(actors: ActorNow[], routine: Routine | undefined, sec: number): ActorNow[] {
  if (!routine?.performers?.length) return actors;
  try {
    const now = new Map(routineAt(routine, sec).map((p) => [p.id, p]));
    if (!now.size) return actors;
    return actors.map((a) => {
      const p = now.get(a.who);
      if (!p || a.thingPx) return a;
      const at = floorToStage({ x: p.x, z: p.z }, FLOOR);
      return { ...a, x: at.x, y: at.y, scale: a.scale * at.scale, face: p.facing, pose: movePose(p.move, p.moveU, p.mirror, p.hold), walking: false, layer: "floor" };
    });
  } catch { return actors; }
}
