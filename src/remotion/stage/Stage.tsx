import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { OneWordCaption } from "../components/Overlays";
import { FONT_STACK } from "../fonts";
import { scatterPieces } from "../stage2d/draw";
import { ThingView } from "../stage2d/thing";
import type { TemplateSceneProps } from "../templates/types";
import { BASE, FLOOR, H, W, type Layout } from "./catalog";
import { ART, type PP } from "./pieces";
import { restyle } from "./restyle";
import { DEFAULT_CHAR, clamp, easeBack, headOf, mix, playScene, pointOf, type ActorNow, type Play } from "./play";
import { CENTRE, SKY, TitleCard, VfxLayer, WeatherLayer, bubbleFade, type Anchor, type Pt } from "./vfx";
import { Life } from "./life";
import { EmoteMark, comicPen } from "./emote";
import { ComicLayer, contactsOf, type Contact, type Draw } from "./comic";
import { aliveOn, alive, ageLook, stoopPose } from "./alive";
import { GRADE_K, dayGrade, setPoint, styleKeyOf, timeOfDayOn, toneLook, weatherIntensityOn } from "./grade";
import { DIM, HOLDS, solve, type Held, type Pose } from "./rig";
import { artStyle } from "./styles";
import type { CamKey, Light } from "./types";
import { MadeLayer, type SurfaceBox } from "../text/MadeLayer";
import { PlaceLayer } from "../place/PlaceLayer";
import { CrowdLayer } from "../crowd/CrowdLayer";
import { SurfaceLayer } from "../crowd/supports";
import { styleOf as crowdStyleOf } from "../crowd/CrowdLayer";
import { placeDecl } from "./surfaces";
import { Floaters, WaterBody, WaterCut, Reflection, actorCut, reflectionClip } from "./water";
import { CastShadow, Gobo, HorrorLight, RoofLeak, WetGround, WindowWeather } from "./light2d";
import { PathPropView, TravelCarrier, TravelWorld, VehicleWindow, rideTransform, travelLookFor } from "./travelview";
import { actorBoxes, crowdContacts, footed, looseTransform, phase2Of, seatRiders } from "./phase2";
import { applyBinds, lensOf } from "./bind";
import { linksForPlay } from "./grapple";
import { minorsOf } from "./contract";
import { AgePoof, liftComposed, motionOf, phase3Actor, statesPrepOf, type Phase3Ctx } from "../character/stagewire";
import { layoutSet, type SetPlan } from "./catalog";
import { PropDraw, type PropPlan } from "../prop";
import { CreatureDraw, HerdDraw, SwarmDraw, creatureGaitNow, creaturePlanOfThing, creatureScaleFor } from "../creature";
import { heldScale, pieceScale, planOfThing, propShows, propStateOf } from "./propwire";
import { gripFor, placeProp } from "../character/hands/grips";
import { BASE as BASE_BODY, dimsOf, solveFig } from "../character/body/proportions";
import { replacedPieces } from "./events";
import { DRESSINGS, PieceStates, ShotEvents, TransformDressing, TransformView, shotTransform } from "./eventsview";
import { readSubject, subjectWhere, trackAt, trackBox } from "./subject";
import { castAt } from "./play";
import type { Thing } from "../schema";
import { OverlayLayer, StageOverlayGroup, TypeLayer, captionOverlay, carryInto, danceActors, overlayDataOf, shotOverlays, stampOn } from "./phase5";

/** another set's layout, for a place that becomes another inside a shot (transform_set): made once per set plan */
const otherLayouts = new WeakMap<object, ReturnType<typeof layoutSet>>();

/**
 * The stage: plays a staging (types.ts) in an art style (styles/). The stage knows where everything is and
 * what happens next; it draws nothing itself. People, the world, each set piece, the night and the speech
 * are all handed to the art style, so two art styles never look like the same drawing recoloured.
 */
type Box = { cx: number; cy: number; h: number };
function frameFor(k: CamKey, actors: ActorNow[], marks: Layout["marks"], headK = 1): Box {
  const seen = actors.filter((a) => a.x > -60 && a.x < W + 60 && !a.spot.endsWith(".outside"));
  if (k.size === "insert" && k.on && marks[k.on]) { const m = marks[k.on]; return { cx: m.x, cy: m.y, h: m.h }; }
  if (k.size === "two" && seen.length >= 2) {
    const hs = seen.map(headOf);
    const x0 = Math.min(...hs.map((h) => h.x)), x1 = Math.max(...hs.map((h) => h.x));
    const y = hs.reduce((s, h) => s + h.y, 0) / hs.length;
    // room at each side for a whole head and an arm, whatever size this art style draws heads
    return { cx: (x0 + x1) / 2, cy: y + 190, h: Math.max(1000, (x1 - x0 + 2 * (180 + 74 * headK * 1.25)) * (H / W)) };
  }
  const a = seen.find((x) => x.who === k.on) ?? (k.size === "wide" ? undefined : seen[0]);
  if (!a || k.size === "wide") return { cx: 540, cy: 960, h: 1920 };
  const hd = headOf(a), hp = pointOf(a, "hip");
  if (a.thingPx) return { cx: hd.x, cy: a.y - a.thingPx * 0.5, h: Math.max(700, a.thingPx * (k.size === "close" ? 1.5 : 2.3)) };
  // a close-up of a big-headed style stands further back, so the bubble has room above the head
  if (k.size === "close" && seen.length < 4) return { cx: hd.x + a.face * 20 * a.scale, cy: hd.y + 60 - (headK - 1) * 120, h: 760 * a.scale * (1 + (headK - 1) * 0.9) };
  // a medium shot is one person: a neighbour is either wholly in it or wholly out of it, never cut by the edge
  const h = 1120 * a.scale, halfW = (h * (W / H)) / 2, headW = 74 * headK * a.scale + 60;
  let cx = (hd.x + hp.x) / 2 + a.face * 40;
  const near = seen.filter((o) => o !== a).map((o) => headOf(o)).filter((o) => Math.abs(o.x - cx) < halfW + headW);
  const beside = near.filter((o) => Math.abs(o.x - hd.x) < 400).sort((p, q) => Math.abs(p.x - hd.x) - Math.abs(q.x - hd.x))[0];
  if (beside) { const x0 = Math.min(hd.x, beside.x), x1 = Math.max(hd.x, beside.x); return { cx: (x0 + x1) / 2, cy: (hd.y + hp.y) / 2 + 60, h: Math.max(h, (x1 - x0 + 2 * (150 + 74 * headK * 1.25)) * (H / W)) }; }
  for (const o of near) cx += (hd.x > o.x ? 1 : -1) * Math.min(110, halfW + headW - Math.abs(o.x - cx));
  return { cx, cy: (hd.y + hp.y) / 2 + 60, h };
}
function view(b: Box, focusY: number) {
  const s = Math.max(1, H / b.h);
  return { s, tx: clamp(W / 2 - b.cx * s, W - W * s, 0), ty: clamp(H * focusY - b.cy * s, H - H * s, 0) };
}

/**
 * One scene of a staged video. Every scene in the same place looks at the same world: the set and the actors
 * carry on from the scene before, and only the camera cuts.
 */
/** Somebody who is going up with a piece (or flying) as they were before it: the camera does not follow a lift. */
const unlift = (a: ActorNow): ActorNow => (a.lift ? { ...a, x: a.x - a.lift.dx, y: a.y + a.lift.dy } : a);
/** Where a name is on the stage (stage px) in one frame: a person, a set piece, or a designed thing loose or in a hand. */
function placeOf(pl: Play, id: string, headK: number): { c: Pt; r: number; kind: Anchor["kind"]; hand?: Pt; head?: Pt; top?: Pt; base?: Pt; face?: 1 | -1 } | null {
  const a = pl.actors.find((x) => x.who === id);
  if (a) { const hd = headOf(a), r = a.thingPx ? a.thingPx * 0.34 : 74 * a.scale * headK; return { c: pointOf(a, "chest"), r, kind: "actor", hand: pointOf(a, "haN"), head: hd, top: { x: hd.x, y: hd.y - r }, base: { x: a.x, y: a.y }, face: a.face }; }
  const p = pl.layout.placed.find((q) => q.id === id) ?? pl.layout.placed.find((q) => q.thing === id);
  const m = p && pl.layout.marks[p.id];
  if (p && m) {
    const l = pl.act.lifted[p.id], dx = l?.dx ?? 0, dy = l?.dy ?? 0;
    const tall = p.kind === "thing" ? (FLOOR + BASE - 30 - m.y) * 2 : m.h * 0.45;
    return { c: { x: m.x + dx, y: m.y - dy }, r: clamp(tall * 0.22, 50, 160), kind: "piece", top: { x: m.x + dx, y: m.y - dy - tall * 0.5 } };
  }
  const loose = pl.act.loose.find((x) => x.id === id);
  if (loose) return { c: { x: loose.x, y: loose.y - loose.lift - 60 }, r: 50, kind: "thing" };
  const holder = pl.actors.find((x) => x.held === id);
  if (holder) { const h = pointOf(holder, "haN"); return { c: h, r: 50, kind: "thing", hand: h }; }
  return null;
}

export const StageScene: React.FC<TemplateSceneProps> = ({ scene, index, timeline, durationInFrames, from }) => {
  const frame = useCurrentFrame();
  const pl0 = playScene(timeline, scene, index, frame, durationInFrames, from);
  // ───── Phase 2 (place, water, ride, moving set): only what the staging asks for; an old reel gets none of it ─────
  const p2 = phase2Of(pl0, timeline.template, timeline.fps, durationInFrames, pl0.dark);
  // on a ride everybody takes a seat on the carrier; on a moving set they lean against the roll
  const seated = p2.travel && p2.travelNow ? seatRiders(pl0.actors, p2.travel, p2.travelNow) : pl0.actors;
  const footing = footed(seated, pl0, p2.sec);
  const pl1: Play = footing === pl0.actors ? pl0 : { ...pl0, actors: footing };
  // Phase 3: bodies acting on each other (holding hands, a carry, a shove, a fight's grapples); a shot with no
  // binds and no combat hands the very same actors back
  const links = linksForPlay(pl1, frame, durationInFrames, timeline.fps);
  const bound0 = liftComposed(applyBinds(pl1.actors, links), links);
  // Phase 5 (A18): a dance routine puts its performers in their formation slot, in their move, on the beat
  const bound = pl1.shot.routine ? danceActors(bound0, pl1.shot.routine, frame / (timeline.fps || 30)) : bound0;
  const pl: Play = bound === pl1.actors ? pl1 : { ...pl1, actors: bound };
  const { g, shot, plan, layout, things, actors, speaker, talking, talk, screen, chars } = pl;
  const rigHeld = (h: string | null): Held => ((HOLDS as readonly string[]).includes(h ?? "") ? (h as Held) : null);
  const style = artStyle(timeline.template);
  const skey = styleKeyOf(timeline.template);
  // ───── contract v2, drawn (each only when the shot or reel asks for it: an old reel draws exactly as before) ─────
  // time of day as a continuous grade: the painted sky cross-fades between its nearest two, and night deepens smoothly
  const day = timeOfDayOn(shot) ? dayGrade(pl.timeOfDay) : null;
  const dark = day ? day.dark > 0.5 : pl.dark, night = day ? day.dark > 0.35 : pl.night;
  const darkK = day ? day.dark : 0;
  // the alive layers (seeded blinks, eye darts, breath, weight shift) run on reels that carry a seed
  const live = aliveOn(pl.staging, shot);
  // the tone's look: only for a reel that names its tone
  const tl = toneLook(pl.tone, !!pl.staging?.tone, skey);
  // the set transform is the root: the set and all on it move together; with the camera bolted to the set the world moves instead
  const setT = pl.set?.set || "", worldT = pl.set?.world || "";
  // a style that draws its own night (chalk on black) is told; the others are darkened or washed over
  const ownDark = dark && style.night.mode === "own";
  const pps: PP[] = pl.pieces.map(({ p, st }) => ({ p, st, frame: g, night, dark, room: plan.place === "room" }));
  const ctx = { dark: ownDark, uid: `st${index}` };

  // camera: cut to this scene's first framing, then move or cut between its keys
  // a lift carries people up and out of the picture: the camera stays where it was
  const camActors = actors.some((a) => a.lift) ? actors.map(unlift) : actors;
  // on a ride the set's pieces are not drawn: an insert on one looks at the whole ride instead
  const rideCam = (k: CamKey): CamKey => (p2.travel && k.size === "insert" ? { ...k, size: "wide" } : k);
  let box = frameFor(rideCam(pl.cam), camActors, layout.marks, style.head);
  if (pl.camFrom && pl.glide < 1) {
    const a = frameFor(rideCam(pl.camFrom), camActors, layout.marks, style.head);
    box = { cx: mix(a.cx, box.cx, pl.glide), cy: mix(a.cy, box.cy, pl.glide), h: mix(a.h, box.h, pl.glide) };
  }
  box = { ...box, h: box.h / pl.push };
  // Phase 4 (A16e): a tracked subject: the camera follows it with lag and lead room, and keeps it in the frame
  const subject = shot.subject ? readSubject(shot.subject) : null;
  if (subject && !scene.visual) {
    try { box = trackBox(box, trackAt(subject, subjectWhere(timeline, index, subject.id, castAt), frame, timeline.fps || 30), subject); } catch { /* the shot's own framing */ }
  }
  // something is happening: the picture holds whoever does it and what it is done to, whatever the shot was
  if (pl.act.focus && !subject) { const f = pl.act.focus, cx = (f.x0 + f.x1) / 2, need = Math.max(1150, (f.x1 - f.x0 + 420) * (H / W)); if (Math.abs(box.cx - cx) + (f.x1 - f.x0) / 2 + 150 > (box.h * (W / H)) / 2) box = { cx, cy: (f.top + f.bottom) / 2 + 40, h: need }; }
  // an explainer scene shows a board in the top half: the people play below it, and the line is captioned
  const board = !!scene.visual;
  if (board) { const who = speaker ?? actors[0]; box = who ? frameFor({ t: 0, size: "medium", on: who.who }, camActors, layout.marks, style.head) : box; box = { ...box, h: Math.min(1920, box.h * 1.45) }; }
  const v = board ? view(box, 0.8) : view(box, pl.cam.size === "wide" || pl.cam.size === "insert" ? 0.5 : pl.cam.size === "close" ? 0.54 + (style.head - 1) * 0.2 : 0.47 + (style.head - 1) * 0.1);
  // the director's camera angle, on a flat stage: the whole picture tips a little, as if the camera stood low, high or to one side
  const tip = (k?: { angle?: string; on?: string }): [number, number] => k?.angle === "low" ? [6.5, 0] : k?.angle === "high" ? [-7, 0] : k?.angle === "side" ? [0, (actors.find((x) => x.who === k.on)?.face ?? 1) * -9] : [0, 0];
  const tipNow = tip(pl.cam), tipFrom = pl.camFrom && pl.glide < 1 ? tip(pl.camFrom) : tipNow;
  const tiltX = board ? 0 : mix(tipFrom[0], tipNow[0], pl.glide), tiltY = board ? 0 : mix(tipFrom[1], tipNow[1], pl.glide);
  // a point on the set is carried by the set transform first (identity when the set holds still)
  const toScreen = (p0: { x: number; y: number }) => { const p = setPoint(pl.set, p0); return { x: p.x * v.s + v.tx, y: p.y * v.s + v.ty }; };

  // light
  const lights: Light[] = pps.flatMap((pp) => ART[pp.p.kind]?.lights?.(pp) ?? []);
  for (const a of actors) if (a.held === "phone") { const h = pointOf(a, "haN"); lights.push({ kind: "spot", x: h.x, y: h.y - 30, r: 300 + Math.sin(g / 3) * 10, strength: 0.92, color: screen }); }
  const uid = `st${index}`;
  // Phase 3 per actor: a role's idle and props, shaped hands, persistent states, possession and ageing (stagewire.tsx)
  const minors = minorsOf(chars, pl.staging?.cast);
  const p3ctx: Phase3Ctx = { staging: pl.staging, chars, shot: index, frame, dur: durationInFrames, fps: timeline.fps || 30, template: timeline.template, headK: style.head, tone: pl.staging?.tone ? pl.tone : null, minors, seed: pl.seed, from, things: new Set(things.keys()) };
  const prep = statesPrepOf(pl.staging, chars, minors);
  // ───── Phase 4: library props drawn by the prop system; events and prop states; another place for a transform ─────
  // a parameter counts as set when the shot keys it (open and on start at 0 for every piece)
  const keyedOf = (id: string): Set<string> => {
    const out = new Set<string>();
    for (const c of shot.curves ?? []) if (c && c.target === id) out.add(c.param);
    for (const k of shot.setKeys ?? []) if (k && k.piece === id) for (const n of ["open", "on"] as const) if (k[n] !== undefined) out.add(n);
    return out;
  };
  const eraNow = pl.era && pl.era.era !== "timeless" ? pl.era.year ?? pl.era.era : undefined;
  const propOf = (th: Thing | undefined, pieceId?: string): PropPlan | null => {
    if (!th?.prop) return null;
    const st = pieceId ? pl.pieces.find((x) => x.p.id === pieceId)?.st : undefined;
    return planOfThing(th, timeline.template, st ? propStateOf(st, keyedOf(pieceId!)) : undefined, eraNow);
  };
  /** a prop in this art style's own pen: the stage's pen redraws it, as it does every set piece */
  const propArt = (plan: PropPlan, k: number, key: string, extra?: { anchor?: "base" | "grip" | "centre"; noUnder?: boolean }) => {
    const d = <PropDraw plan={plan} frame={g} scale={k} style="flatCartoon" uid={`${uid}${key}`} lw={Math.max(2, Math.min(9, 5 / Math.max(0.1, k)))} anchor={extra?.anchor} noUnder={extra?.noUnder} />;
    return style.paint ? restyle(d, style.paint, ctx, `${key}pr`) : d;
  };
  const kindOf = (id: string) => layout.placed.find((q) => q.id === id)?.kind;
  const evs = Array.isArray(shot.events) && shot.events.length ? shot.events : null;
  const replaced = evs ? replacedPieces(shot, pl.shotT, kindOf) : null;
  const tf = evs ? shotTransform(shot, pl.shotT, pl.seed, (id) => layout.marks[id] ?? null) : null;

  // Phase 6: how a kit creature may look in this shot (a tense tone lets a ghost be eerie; a child on screen never)
  const crCtx = { tone: pl.staging?.tone?.preset === "spooky_comic" ? "spooky_comic" : pl.tone?.register, intensity: pl.tone?.cap?.creatures ?? pl.tone?.intensity, minor: actors.some((a) => minors.has(a.who)), ...(eraNow !== undefined ? { era: eraNow } : {}) };
  const drawActor = (a: ActorNow) => {
    // a speaker who is only standing or sitting talks with their hands
    const speaking = speaker?.who === a.who && talking;
    // a body a bind holds (a carrier's hands on the child on his shoulders, the child holding on) keeps the bind's
    // arms: no talking hands, no breathing sway, no role idle or role props on top of it
    const boundW = links.bodies[a.who]?.w ?? 0;
    const idle = a.pose.armN[1] < 70 && a.pose.lean > -40 && boundW < 0.5;
    // contract v2: an age greys the hair and bends the back; the alive layers breathe, shift weight, blink and glance
    const aged = ageLook(a.tune?.age);
    const stooped = stoopPose(a.pose, aged.stoop);
    const al = live && !a.thingPx ? alive({ seed: pl.seed, who: a.who, g, fps: timeline.fps, mood: a.mood, pose: stooped, look: a.look, walking: a.walking, speakerAhead: speaker && speaker.who !== a.who && talking ? (speaker.x - a.x) * a.face : undefined }) : null;
    const pose0 = al && boundW < 0.5 ? al.pose : stooped;
    const poseS = speaking && idle ? { ...pose0, armN: [pose0.armN[0] + 22 + Math.sin(frame / 5) * 8, pose0.armN[1] + 62 + Math.sin(frame / 4) * 16] as [number, number], head: pose0.head + Math.sin(frame / 6) * 3 } : pose0;
    const p3 = phase3Actor(p3ctx, a, poseS, prep, boundW);
    const pose = p3 ? p3.pose : poseS;
    const th = a.thingPx ? things.get(a.who) : undefined;
    const sc = a.scale * (p3?.scaleK ?? 1);
    const motion = p3?.motion ?? motionOf(a, from);
    const blink = p3?.blink === false ? false : al ? al.blink : (g + a.who.length * 31) % 96 < 4;
    // Phase 6: a kit creature (thing.creature) is drawn by the creature rigs in this art style: it walks, flies or
    // swims as its species does and its mouth follows the line; a plain designed thing keeps its parts
    const cPlan = th?.creature ? creaturePlanOfThing(th, timeline.template, crCtx) : null;
    const body = th && cPlan ? (
      <CreatureDraw plan={cPlan} frame={g} fps={timeline.fps || 30} gait={creatureGaitNow(cPlan, { walking: a.walking, lifted: !!a.lift, asked: th.creature?.gait })} mood={a.mood} talk={speaking ? talk : 0} x={a.x} y={a.y} scale={creatureScaleFor(cPlan, a.thingPx!)} flip={a.face < 0} style={timeline.template} lw={Math.max(2, Math.min(8, 4 / Math.max(0.15, creatureScaleFor(cPlan, a.thingPx!))))} uid={`${uid}cr${a.who}`} opacity={th.seeThrough ? 1 - th.seeThrough : undefined} />
    ) : th ? (
      <g transform={`translate(${a.x} ${a.y})`}><ThingView thing={th} medium={style.thing} px={a.thingPx!} f={g} facing={a.face} talk={speaking ? talk : null} /></g>
    ) : p3 && p3.hide >= 1 ? (
      // an ageing stage change happens behind a puff of smoke
      (() => { const hd = headOf(a); return <AgePoof x={a.x} y={(hd.y + a.y) / 2} r={170 * a.scale} frame={g} />; })()
    ) : (
      <g transform={`translate(${a.x} ${a.y}) scale(${a.face * sc} ${sc})`}>
        {p3?.behind}
        <style.Actor d={{ char: chars.find((c) => c.id === a.who) ?? DEFAULT_CHAR(a.who), pose, mood: a.mood, talk: speaking ? talk : 0, look: al ? al.look : a.look, blink, held: p3?.holdsNear || boundW >= 0.5 ? null : rigHeld(a.held), screen, frame: g, dark: ownDark, ...(aged.grey > 0 ? { grey: aged.grey } : {}), ...(p3?.figure ? { figure: p3.figure } : {}), ...(motion ? { motion } : {}) }} />
        {p3?.front}
        {/* a raised finger (the one big gesture that needs it), in the character's own skin and no thicker than a hand.
            A stick figure's straight arm already is the gesture, so it gets none; an ordinary point gets none either. */}
        {(() => { const f = pose.finger ?? 0; if (f < 0.7 || style.head < 0.9 || style.ownFinger || rigHeld(a.held) || a.held) return null; const j = solve(pose); if (j.haN.y > j.neck.y) return null;
          const dx = j.haN.x - j.elN.x, dy = j.haN.y - j.elN.y, l = Math.hypot(dx, dy) || 1, len = 30, x2 = j.haN.x + (dx / l) * len, y2 = j.haN.y + (dy / l) * len;
          const who = chars.find((c) => c.id === a.who) as { look2?: { skin?: string } } | undefined;
          return <g><line x1={j.haN.x} y1={j.haN.y} x2={x2} y2={y2} stroke="#2b2a3a" strokeWidth={13} strokeLinecap="round" /><line x1={j.haN.x} y1={j.haN.y} x2={x2} y2={y2} stroke={who?.look2?.skin ?? "#e8b48a"} strokeWidth={7.5} strokeLinecap="round" /></g>; })()}
        {/* a designed thing carried in the hand (the fish, the marksheet), small and in the style's own hand */}
        {(() => { const carried = a.held && boundW < 0.5 && !rigHeld(a.held) ? things.get(a.held) : undefined; if (!carried) return null;
          // the hand where the body is really drawn: a composed figure (a child, a tall man) has its own limb lengths,
          // so the rig's standard solve would put a child's bat or umbrella far above her hand
          const joints = (a.fig ? solveFig(pose, dimsOf(a.fig)) : solve(pose)) as ReturnType<typeof solve>;
          // a library prop is held at its own grip socket, the way the hand kit holds a prop (character/hands)
          const plan = propOf(carried);
          if (plan) { const q = placeProp(gripFor(plan.hold ?? "thing"), joints as never, pose, { hs: style.head }); return <g transform={`translate(${q.x.toFixed(1)} ${q.y.toFixed(1)}) rotate(${(plan.hold ? q.rot : 0).toFixed(1)})`}>{propArt(plan, heldScale(plan) * q.scale, `h${a.who}`, { anchor: "grip", noUnder: true })}</g>; }
          // a composed figure (Phase 3) carries it at the figure's own size: a child's ball is a child-sized hand's ball.
          // A rig body (every older reel) keeps the size it always had.
          const D = a.fig ? dimsOf(a.fig) : null, small = D ? Math.max(0.45, Math.min(1, (D.torso + D.thigh + D.shin) / (BASE_BODY.torso + BASE_BODY.thigh + BASE_BODY.shin))) : 1;
          const hpx = D ? Math.min(250, Math.max(70, (carried.height ?? 0.3) * 520 * small)) : Math.min(250, Math.max(130, (carried.height ?? 0.3) * 520));
          const hand = joints.haN; return <g transform={`translate(${hand.x + 26} ${hand.y + 60})`}><ThingView thing={carried} medium={style.thing} px={hpx} f={g} shadow={false} /></g>; })()}
      </g>
    );
    const placed = !a.clip ? body : (() => { const id = `${uid}c${a.who}`; return <><clipPath id={id}><rect x={a.clip.x} y={a.clip.y - 400} width={a.clip.w} height={a.clip.h + 400} /></clipPath><g clipPath={`url(#${id})`}>{body}</g></>; })();
    if (!a.tune && !a.variant && !p2.regions.length && !p2.sun) return <g key={a.who}>{placed}</g>;
    // Phase 2: a composed place casts the sun's shadow of everybody standing on the floor (light2d.tsx), and water
    // a reflection of whoever stands on its bank (water.tsx); the body is the same drawing, flattened or mirrored
    const wet = p2.regions.length ? actorCut(p2.regions, a, g) : null;
    const seen = a.variant !== "none" && a.variant !== "hidden" && a.variant !== "eyes";
    const shadow = p2.sun && seen && a.layer === "floor" && !a.lift && !wet?.region ? <CastShadow foot={{ x: a.x, y: a.y }} sun={p2.sun} footW={(a.thingPx ? a.thingPx * 0.22 : 90 * a.scale)}>{body}</CastShadow> : null;
    const bank = seen && !wet?.region ? p2.regions.find((r) => r.place !== "all" && !r.container && a.x > r.x0 && a.x < r.x1 && a.y <= r.y0 + 12 && a.y >= r.y0 - 160) : undefined;
    const mirror = bank ? <Reflection uid={`${uid}rf${a.who}`} axis={a.y} frame={g} clipD={reflectionClip(bank, g)} tint={bank.palette.tint}>{body}</Reflection> : null;
    return <g key={a.who}>{shadow}{mirror}{tuned(a, placed)}{ridersLegs(a, pose)}</g>;
  };
  /**
   * A child on somebody's shoulders sits behind their head, so her legs would be lost behind his body: the rider is
   * drawn once more over the carrier, cut below the carrier's neck, so her shins hang down his chest where his hands
   * hold them. Only a composed rider (Phase 3) in a shoulder ride; nothing otherwise.
   */
  const ridersLegs = (a: ActorNow, pose: Pose): React.ReactNode => {
    const rider = actors.find((r) => r.fig && r.who !== a.who && links.bodies[r.who]?.on === a.who && links.bodies[r.who]!.w > 0.5 && links.bodies[r.who]!.by === "shoulder_ride");
    if (!rider) return null;
    const neck = lensOf(a).solve(pose).neck, cy = a.y + (neck.y + 8) * a.scale, id = `${uid}legs${rider.who}`;
    return <g key={`legs${rider.who}`}><clipPath id={id}><rect x={a.x - 2000} y={cy} width={4000} height={4000} /></clipPath><g clipPath={`url(#${id})`}>{drawActor(rider)}</g></g>;
  };
  /**
   * Contract v2 per-actor numbers, drawn: wading (the body is cut at the water line, with a ripple round it), a turn
   * (`rot`, about the middle of the body), see-through (`alpha`), and a view's variant (a ghost seen only as a
   * shadow, a faint double, or a pair of eyes in the dark). Hidden actors never get here: play.ts leaves them out.
   */
  const tuned = (a: ActorNow, inner: React.ReactNode): React.ReactNode => {
    const t = a.tune ?? {};
    const tall = a.thingPx ?? 540 * a.scale;
    let out = inner;
    const depth = typeof t.depth === "number" && Number.isFinite(t.depth) ? clamp(t.depth) : 0;
    // Phase 2: standing in a water region, the body is cut by its real surface and sunk into the bed (water.tsx);
    // with no region the Phase-1 per-actor depth below draws exactly as before
    const cut = p2.regions.length ? actorCut(p2.regions, a, g) : null;
    if (cut?.region) {
      out = <WaterCut uid={`${uid}wc${a.who}`} lineY={cut.lineY} sink={cut.sink} x={a.x} w={a.thingPx ? a.thingPx * 0.4 : 150 * a.scale} frame={g + a.who.length * 7} palette={cut.region.palette} style={skey} moving={a.walking} dark={ownDark}>{out}</WaterCut>;
    } else if (depth > 0.01) {
      const wy = a.y - depth * tall * 1.04, w = (a.thingPx ? a.thingPx * 0.4 : 150 * a.scale), id = `${uid}d${a.who}`;
      out = <><clipPath id={id}><rect x={a.x - 2000} y={wy - 4000} width={4000} height={4000} /></clipPath><g clipPath={`url(#${id})`}>{out}</g>{waterCut(a.x, wy, w, g + a.who.length * 7)}</>;
    }
    const variant = a.variant;
    if (variant === "none" || variant === "hidden") return null;
    if (variant === "eyes") { const hd = headOf(a), r = (a.thingPx ? a.thingPx * 0.1 : 16 * a.scale); return <g>{[-1, 1].map((s) => <ellipse key={s} cx={hd.x + s * r * 1.6 + a.face * r} cy={hd.y - r * 0.4} rx={r} ry={r * 0.62} fill="#fff8c8" style={{ filter: `drop-shadow(0 0 ${(r * 0.8).toFixed(0)}px #ffe680)` }} />)}</g>; }
    const rot = typeof t.rot === "number" && Number.isFinite(t.rot) && Math.abs(t.rot) > 0.01 ? t.rot : 0;
    const alpha = typeof t.alpha === "number" && Number.isFinite(t.alpha) ? clamp(t.alpha) : 1;
    const op = alpha * (variant === "shadow" ? 0.6 : variant === "double" ? 0.45 : 1);
    if (!rot && op >= 0.999 && variant !== "shadow") return out;
    return <g transform={rot ? `rotate(${rot.toFixed(2)} ${a.x.toFixed(1)} ${(a.y - tall * 0.45).toFixed(1)})` : undefined} opacity={op < 0.999 ? op : undefined} style={variant === "shadow" ? { filter: "brightness(0)" } : undefined}>{out}</g>;
  };
  /** the water line round a wading body, in the art style's own hand */
  const waterCut = (x: number, y: number, w: number, f: number) => {
    const wave = `M${x - w} ${y} q${w / 4} ${-10 - Math.sin(f / 7) * 3} ${w / 2} 0 t${w / 2} 0 t${w / 2} 0 t${w / 2} 0`;
    const ring = (k: number, o: number) => <ellipse cx={x} cy={y + 4} rx={w * k} ry={w * k * 0.16} fill="none" stroke={skey === "flat" ? "#ffffff" : skey === "doodle" ? "#1f3aa0" : ownDark ? "#eceef6" : "#15161c"} strokeWidth={skey === "flat" ? 5 : 3.5} opacity={o} />;
    const grow = (f % 40) / 40;
    return (
      <g>
        <ellipse cx={x} cy={y + 6} rx={w} ry={w * 0.2} fill={skey === "stick" ? "none" : "#6fb7e6"} opacity={skey === "doodle" ? 0.55 : 0.7} style={skey === "doodle" ? { mixBlendMode: "multiply" } : undefined} />
        <path d={wave} fill="none" stroke={skey === "flat" ? "#1d1b2e" : skey === "doodle" ? "#1f3aa0" : ownDark ? "#eceef6" : "#15161c"} strokeWidth={skey === "flat" ? 5 : 4} strokeLinecap="round" />
        {ring(1 + grow * 0.5, 0.8 * (1 - grow))}
      </g>
    );
  };
  // a piece that has been knocked over lies where it fell, turned about the foot of its far side
  const toppled = (p: PP["p"]) => {
    // a piece taking off rises, drifts and tilts about its middle; whoever rides it is drawn inside it
    const l = pl.act.lifted[p.id];
    if (l) return `translate(${l.dx.toFixed(1)} ${(-l.dy).toFixed(1)}) rotate(${l.rot.toFixed(2)} ${p.x + p.w / 2} ${FLOOR + BASE - 160})`;
    const t = pl.act.topple[p.id]; if (!t) return p.def.row === "floor" || p.kind === "thing" ? looseTransform(pl, p2.sec, p, FLOOR + BASE - 30) : undefined; if (p.kind === "thing" && (things.get(p.thing ?? "")?.parts.length ?? 0) >= 3) return undefined; const base = FLOOR + BASE - 30, px = t.angle > 0 ? p.x + p.w * 0.8 : p.x + p.w * 0.2; return `translate(${t.slide} 0) rotate(${t.angle} ${px} ${base})`; };
  const piece = (pp: PP, part: "Back" | "Over", i: number) => {
    const { p } = pp;
    if (p.kind === "thing") {
      const th = p.thing ? things.get(p.thing) : undefined;
      if (part !== "Back" || !th) return null;
      // a living thing that also acts in this place (the ghost the set designer hung in the tree, then blocked as a
      // performer) is drawn once, as the performer
      if (th.creature && actors.some((a) => a.who === p.thing)) return null;
      // a thing somebody has in hand now is drawn once, in the hand, not also where it stood in the set
      if (actors.some((a) => a.held === p.thing)) return null;
      const px = Math.min(900, (th.height ?? 1) * 640), hit = pl.act.topple[p.id];
      // a stack that is hit comes apart: each can flies off whole (a sub-object), or, in a thing drawn as loose
      // parts, what was on top flies off piece by piece; what it stood on stays
      if (hit && th.parts.length >= 3) {
        const u = Math.min(1, Math.abs(hit.angle) / 86), dir = hit.angle >= 0 ? 1 : -1, k = px / 100;
        const { staying, flying } = scatterPieces(th);
        return (
          <g key={p.id} transform={`translate(${p.x + p.w / 2} ${FLOOR + BASE - 30})`}>
            {staying.length ? <ThingView thing={{ ...th, repeat: null, parts: staying }} medium={style.thing} px={px} f={g} /> : null}
            {flying.map((q, n) => { const far = 60 + ((n * 53) % 150), lowest = Math.max(...q.parts.map((x) => x.y + x.h / 2)), drop = Math.max(0, (100 - lowest) * k - 4), hop = Math.sin(Math.PI * Math.min(1, u * 1.15)) * (50 + ((n * 31) % 70));
              // a whole can ends lying on its side; a loose part tumbles
              const turn = q.parts.length > 1 ? 90 + ((n * 67) % 3) * 90 : 140 + ((n * 67) % 200);
              return <g key={n} transform={`translate(${dir * far * u} ${drop * u * u - hop}) rotate(${dir * u * turn} ${(q.x - 50) * k} ${(q.y - 100) * k})`}><ThingView thing={{ ...th, repeat: null, parts: q.parts }} medium={style.thing} px={px} f={g} shadow={false} /></g>; })}
          </g>
        );
      }
      const plan = propOf(th, p.id);
      if (plan) return <g key={p.id} transform={`translate(${p.x + p.w / 2} ${FLOOR + BASE - 30})`}>{propArt(plan, pieceScale(plan, th), p.id)}</g>;
      // a kit creature standing in the set (a cow in the yard, a crow on the wall) idles in its own rest gait
      const cp = th.creature ? creaturePlanOfThing(th, timeline.template, crCtx) : null;
      if (cp) { const k = creatureScaleFor(cp, px); return <CreatureDraw key={p.id} plan={cp} frame={g} fps={timeline.fps || 30} gait={creatureGaitNow(cp, { asked: th.creature?.gait })} phase={(p.id.length * 0.137) % 1} x={p.x + p.w / 2} y={FLOOR + BASE - 30} scale={k} style={timeline.template} lw={Math.max(2, Math.min(8, 4 / Math.max(0.15, k)))} uid={`${uid}cp${p.id}`} />; }
      return <g key={p.id} transform={`translate(${p.x + p.w / 2} ${FLOOR + BASE - 30})`}><ThingView thing={th} medium={style.thing} px={px} f={g} /></g>;
    }
    const C = ART[p.kind]?.[part];
    if (!C) return null;
    // the piece says what is there; the art style draws each of its shapes in its own hand, and may lean it
    const drawn = style.paint ? restyle(<C {...pp} />, style.paint, ctx, p.id + part) : <C {...pp} />;
    const lean = style.tilt && p.def.row === "back" && !p.def.spots ? ` rotate(${style.tilt(i)} ${p.w / 2} ${BASE})` : "";
    return <g key={p.id + part} transform={(p.flip ? `translate(${p.x + p.w} ${FLOOR}) scale(-1 1)` : `translate(${p.x} ${FLOOR})`) + lean}>{drawn}</g>;
  };
  const row = (r: string) => pps.filter((pp) => pp.p.def.row === r && !replaced?.has(pp.p.id));

  // speech: the bubble goes where it covers nobody's face
  let bubble: React.ReactNode = null;
  const said = scene.voiceover.trim();
  // the bubble goes once the line has been said
  const fade = bubbleFade(scene.audioDurationSec, frame, timeline.fps);
  if (speaker && said && !board && fade > 0) {
    const faces = actors.filter((a) => a.x > -80 && a.x < W + 80 && !a.spot.endsWith(".outside")).map((a) => {
      const c = toScreen(headOf(a)), r = (a.thingPx ? a.thingPx * 0.34 : DIM.headR * a.scale * style.head) * v.s;
      return { who: a.who, x: c.x, y: c.y, r };
    }).filter((f) => f.x > -f.r && f.x < W + f.r && f.y > -f.r && f.y < H + f.r);
    const me = faces.find((f) => f.who === speaker.who);
    // a long line gets smaller type and a wider box, never a wall of text
    const zoom = said.length > 70 ? 0.74 : said.length > 44 ? 0.86 : 1, cw = 30 * zoom;
    const bw = Math.max(300, Math.min(800, 170 + said.length * cw)) / zoom;
    const bh = (Math.ceil((said.length * cw) / (bw * zoom - 80)) * 68 * zoom + 84);
    const hx = me ? me.x : speaker.x < W / 2 ? 0 : W;
    const xs = [hx - bw / 2 + speaker.face * 50, hx - bw / 2 - 220, hx - bw / 2 + 220, 36, W - bw - 36].map((x) => clamp(x, 30, W - bw - 30));
    const ys = me ? [me.y - me.r - bh - 64, me.y - me.r - bh - 170, 90, 230, 400, me.y + me.r + 80] : [90, 230];
    // a day-in-the-life time stamp (A18) owns the top of the frame: the bubble starts below its pill
    const topMin = stampOn(shot) ? 310 : 60;
    let best = { x: xs[0], y: topMin > 60 ? Math.max(topMin, ys[0]) : ys[0], cost: Infinity, down: true };
    for (const y of ys) for (const x of xs) {
      if (y < topMin || y + bh > 1560) continue;
      // how much of any face (with a margin) the box would hide
      let cover = 0;
      for (const f of faces) {
        const m = f.r * 1.08;
        const ox = Math.min(x + bw, f.x + m) - Math.max(x, f.x - m), oy = Math.min(y + bh, f.y + m) - Math.max(y, f.y - m);
        if (ox > 0 && oy > 0) cover += ox * oy;
      }
      const down = !me || y + bh / 2 < me.y;
      // near the speaker is best; over their body (below the face) is the last resort
      const far = me ? Math.abs(x + bw / 2 - me.x) * 0.5 + Math.abs((down ? y + bh : y) - (down ? me.y - me.r : me.y + me.r)) * 0.4 : 0;
      const cost = cover * 0.5 + far + (down ? 0 : 1200);
      if (cost < best.cost) best = { x, y, cost, down };
    }
    const pop = easeBack(clamp((frame - 2) / 9));
    bubble = (
      <div style={{ position: "absolute", left: best.x, top: best.y, width: bw, transform: `scale(${pop * zoom})`, transformOrigin: `${clamp(hx - best.x, 0, bw)}px ${best.down ? "100%" : "0%"}`, opacity: clamp(frame / 3) * fade }}>
        <style.Bubble text={said} tailX={clamp(hx - best.x, 70, bw - 70)} tailDown={best.down} width={bw} pop={pop} />
      </div>
    );
  }

  // light, energy and weather: anchored where people and things are on screen now
  const anchorIn = (p: Play, id: string | undefined): Anchor => {
    if (!id) return CENTRE;
    if (id === "sky") return SKY();
    const at = placeOf(p, id, style.head);
    if (!at) return CENTRE;
    const sc = (q?: Pt) => (q ? toScreen(q) : undefined);
    return { ...toScreen(at.c), r: at.r * v.s, kind: at.kind, hand: sc(at.hand), head: sc(at.head), top: sc(at.top), base: sc(at.base), face: at.face };
  };
  // a trail follows where its thing has just been (seen through this frame's camera)
  const trailOf = (id: string | undefined): Pt[] => {
    if (!id) return [];
    const pts: Pt[] = [];
    for (let k = 7; k >= 1; k--) { const f = frame - k * 2; if (f < 0) continue; const at = anchorIn(playScene(timeline, scene, index, f, durationInFrames, from), id); if (at.kind !== "none") pts.push(at.kind === "actor" ? { x: at.x, y: at.y } : at); }
    const now = anchorIn(pl, id);
    return now.kind === "none" ? pts : [...pts, { x: now.x, y: now.y }];
  };
  const faceBoxes = actors.filter((a) => !a.spot.endsWith(".outside")).map((a) => { const c = toScreen(headOf(a)); return { x: c.x, y: c.y, r: (a.thingPx ? a.thingPx * 0.34 : DIM.headR * a.scale * style.head) * v.s }; });
  // words on screen push the spoken caption down to the bottom of the picture
  const titled = !!shot.title && frame >= shot.title.t * durationInFrames;
  // a kinetic type track (A-5) is the line's words on screen: the one-word caption would say them twice
  // …and a caption overlay (A11) sits in the same bottom band: the one-word caption would be drawn across it
  const captioned = (!speaker || board) && !(shot.type && !(shot as { show?: unknown }).show) && !captionOverlay(shot);

  const nm = style.night;
  // the painted world: with a time of day, the two nearest skies cross-fade (each drawn as its own light)
  const shellOf = (light: typeof plan.light, key: string) => { const pn = { ...plan, light }, nt = light === "night" || light === "lit"; return <style.Shell key={key} plan={pn} frame={g} uid={`${uid}${key}`} dark={nt && nm.mode === "own"} night={nt} />; };
  const shell = day
    ? <>{shellOf(day.shell[0], "")}{day.shell[2] > 0.004 ? <g opacity={day.shell[2]}>{shellOf(day.shell[1], "b")}</g> : null}</>
    : <style.Shell plan={plan} frame={g} uid={uid} dark={ownDark} night={night} />;
  const life = p2.place ? null : style.paint ? restyle(<Life plan={plan} frame={g} night={night} />, style.paint, ctx, "life") : <Life plan={plan} frame={g} night={night} />;
  // the room is part of the set (it rocks with it); an outdoor backdrop is the world
  const room = plan.place !== "outdoor";
  const wrap = (t: string, n: React.ReactNode) => (t ? <g transform={t}>{n}</g> : n);
  // a continuous night (time of day): the night layers fade in with the dark, in each style's own strength
  const dk = darkK * GRADE_K[skey].dark;
  const lightsIn = (n: React.ReactNode) => wrap(setT, n);
  const comicAt = (at: Contact["at"], draw: Draw) => {
    if (typeof at === "string") {
      const an = anchorIn(pl, at);
      if (an.kind === "none") return null;
      const p = draw === "dust" ? an.base ?? an : draw === "symbol" ? an.top ?? an.head ?? an : an;
      // a mark by somebody is sized by their head on screen, the way an emote is
      return { x: p.x, y: p.y, k: an.kind === "actor" ? clamp(an.r / 85, 0.7, 1.8) : v.s };
    }
    // a stage point, or a fraction of the stage when both numbers are within 0..1
    const frac = Math.abs(at.x) <= 1 && Math.abs(at.y) <= 1;
    const q = toScreen(frac ? { x: at.x * W, y: at.y * H } : at);
    return { x: q.x, y: q.y, k: v.s };
  };
  // the contact bus's contacts are drawn on reels that carry a seed (an old reel's hits keep their old burst);
  // contacts written on the shot by hand are always drawn (no old reel has any)
  // writing and painting in the world (item 14): a surface is a set piece, somebody's hand, the floor or a wall,
  // found on screen through this frame's camera; MadeLayer draws its own board or paper for a surface it is not given
  const surfaceOf = (on: string): SurfaceBox | null => {
    const id = on.toLowerCase();
    const p = layout.placed.find((q) => q.id === id) ?? layout.placed.find((q) => q.thing === id);
    const m = p && layout.marks[p.id];
    if (p && m) {
      const w = Math.min(clamp(p.w * 0.82, 220, 900) * v.s, 900), h = w * 0.5, c = toScreen({ x: m.x, y: m.y });
      return { x: clamp(c.x - w / 2, 10, W - w - 10), y: clamp(c.y - h / 2, 80, 1560 - h), w, h, backing: "none", ground: false };
    }
    const a = actors.find((x) => x.who === id);
    if (a) {
      // paper in the writer's hand (a hand being painted with mehndi is the same place)
      const hand = toScreen(pointOf(a, "haN")), w = clamp(380 * a.scale * v.s, 220, 760);
      return { x: clamp(hand.x - w / 2, 20, W - w - 20), y: clamp(hand.y - w * 0.72, 120, H - w * 0.6 - 120), w, h: w * 0.6, backing: "paper", ground: true };
    }
    // the floor and the wall follow the camera, but stay a readable size and on screen in a close-up
    const onScreen = (c: { x: number; y: number }, w0: number, k: number) => { const w = Math.min(w0, 820), h = w * k; return { x: clamp(c.x - w / 2, 20, W - w - 20), y: clamp(c.y - h / 2, 120, 1560 - h), w, h, backing: "none" as const, ground: true }; };
    if (id === "floor" || id === "ground") return onScreen(toScreen({ x: W / 2, y: FLOOR + 250 }), 760 * v.s, 0.56);
    if (id === "wall" && plan.place !== "outdoor") return onScreen(toScreen({ x: W / 2, y: FLOOR - 560 }), 760 * v.s, 0.64);
    return null;
  };
  // ───── Phase 2, drawn ─────
  // the camera's centre off the stage centre (stage px): a composed place's far layers move less than the set
  const pan = { x: (W / 2 - v.tx) / v.s - W / 2, y: (H / 2 - v.ty) / v.s - H / 2 };
  const tr = p2.travel, trNow = p2.travelNow, inside = !!tr && (tr.view === "window" || tr.carrier === "plane");
  const trLook = travelLookFor(timeline.template);
  const placeBack = p2.place && !tr ? <PlaceLayer plan={p2.place} frame={g} part="back" style={timeline.template} pan={pan} hour={pl.timeOfDay} weatherK={shot.weather ? pl.weatherIntensity : undefined} setT={setT} worldT={worldT} ownLight={false} uid={`${uid}pl`} /> : null;
  const placeFront = p2.place && !tr ? <PlaceLayer plan={p2.place} frame={g} part="front" style={timeline.template} pan={pan} hour={pl.timeOfDay} weatherK={shot.weather ? pl.weatherIntensity : undefined} ownLight={false} uid={`${uid}pf`} /> : null;
  const rainy = /rain|storm/.test(shot.weather ?? "");
  const open = p2.regions.find((r) => !r.container) ?? p2.regions[0];
  const water = p2.regions.length ? <>
    <WaterBody regions={p2.regions} frame={g} uid={`${uid}wa`} style={skey} rain={rainy ? pl.weatherIntensity : 0} seed={pl.seed} dark={ownDark} />
    {open && shot.water?.floats?.length ? <Floaters uid={`${uid}fl`} region={open} items={shot.water.floats} frame={g} shotT={pl.shotT} seed={pl.seed} style={skey} dark={ownDark} /> : null}
  </> : null;
  const wetGround = p2.place?.outdoor && rainy && !p2.regions.some((r) => r.place === "all") ? <WetGround y0={FLOOR} frame={g} uid={`${uid}wg`} strength={0.4 + 0.5 * pl.weatherIntensity} seed={pl.seed} /> : null;
  // crowds: the people behind the front row are drawn before it, the rest after it; they keep out of the named actors' way
  // the people behind the leads go out of focus as the camera closes in, so a medium or a close-up stays readable
  const crowdSoft = Math.max(0, Math.min(1, (v.s - 1.35) / 1.0));
  const crowdIn = (z: [number, number], n: number) => (shot.crowds?.length ? <CrowdLayer soft={crowdSoft} crowds={shot.crowds} layout={layout} frame={frame} dur={durationInFrames} fps={timeline.fps} seed={pl.seed} style={timeline.template} dark={ownDark} zoom={v.s} contacts={crowdContacts(pl)} avoid={actorBoxes(actors)} pointOf={(id) => placeOf(pl, id, style.head)?.c ?? null} surfaces={shot.surfaces} backdrop={plan.backdrop} zRange={z} uid={`${uid}cr${n}`} /> : null);
  const benches = shot.surfaces?.length && !shot.crowds?.length ? <SurfaceLayer surfaces={shot.surfaces.map(placeDecl)} style={crowdStyleOf(timeline.template)} dark={ownDark} /> : null;
  const paths = (shot.paths ?? []).map((sp, i) => <PathPropView key={`pp${i}`} spec={sp} t={pl.shotT} durSec={p2.sec} seed={pl.seed} look={trLook} light={dark ? "night" : plan.light === "evening" ? "evening" : "day"} groundY={FLOOR + 300} />);
  // the shot's own light: a window's or a jali's pattern on the floor, a leak, the weather at the window, a horror light
  const lit = shot.lighting;
  const win = lit?.window ? layout.placed.find((q) => q.kind === "window") : undefined, winM = win ? layout.marks[win.id] : undefined;
  const lighting = lit ? <>
    {lit.gobo ? <Gobo kind={lit.gobo} x={W * 0.14} y={FLOOR + 40} w={W * 0.6} h={420} skew={-16 * (p2.sun?.side ?? 0.4)} frame={g} strength={dark ? 0.35 : 0.55} uid={`${uid}gb`} seed={pl.seed} /> : null}
    {lit.leak && plan.place === "room" ? <RoofLeak x={W * 0.64} ceilingY={140} floorY={FLOOR + 260} frame={g} intensity={lit.leak} shotT={pl.shotT} seed={pl.seed} uid={`${uid}lk`} /> : null}
    {lit.window && win && winM ? <WindowWeather x={win.x + win.w * 0.12} y={winM.y - winM.h * 0.4} w={win.w * 0.76} h={winM.h * 0.8} kind={lit.window} frame={g} intensity={pl.weatherIntensity || 0.8} seed={pl.seed} uid={`${uid}ww`} /> : null}
  </> : null;
  // Phase 4, on the set: events (shards, growing plants, a rising building, an eroding bank), a place becoming another,
  // and prop states (a glass filling, mangoes eaten, a wall cracking, a fruit cut). Nothing for a shot without them.
  const phase4Set = (() => {
    const nodes: React.ReactNode[] = [];
    if (evs) {
      const pieceArt = (id: string) => { const pp = pps.find((x) => x.p.id === id); return pp ? <>{piece(pp, "Back", 0)}{piece(pp, "Over", 0)}</> : null; };
      nodes.push(<ShotEvents key="ev" shot={shot} layout={layout} t={pl.shotT} sec={p2.sec} frame={g} seed={pl.seed} layer="set" uid={`${uid}es`} paint={style.paint} dark={ownDark} penUid={uid} pieceArt={pieceArt} />);
    }
    if (tf && tf.started) {
      const word = tf.to.toLowerCase();
      const m = /^(?:set|place)?_?(\d)$/.exec(word);
      const other = m ? (pl.staging?.sets?.[Number(m[1])] as SetPlan | undefined) : undefined;
      let to: React.ReactNode = null;
      if (other && other !== plan) {
        let L2 = otherLayouts.get(other);
        if (!L2) { L2 = layoutSet(other, Object.fromEntries([...things].map(([id, t]) => [id, t.height ?? 1])), timeline.builds ?? []); otherLayouts.set(other, L2); }
        const pp2: PP[] = L2.placed.map((p) => ({ p, st: { open: 0, knock: 0, on: 0, value: 0, blanket: 0 }, frame: g, night, dark, room: other.place === "room" }));
        to = <g><style.Shell plan={other} frame={g} uid={`${uid}tf2`} dark={ownDark} night={night} />{pp2.filter((x) => x.p.def.row !== "floor").map((x, i) => piece(x, "Back", i))}{pp2.filter((x) => x.p.def.row === "floor").map((x, i) => piece(x, "Back", i))}</g>;
      } else if ((DRESSINGS as readonly string[]).includes(word) || ["festive", "wedding"].includes(word)) {
        to = <TransformDressing to={word} frame={g} seed={pl.seed} uid={`${uid}td`} paint={style.paint} dark={ownDark} penUid={uid} />;
      }
      if (to) nodes.push(<TransformView key="tf" now={tf} uid={`${uid}tv`} from={<g />} to={to} />);
    }
    if (shot.curves?.length) {
      // a prop that fills itself (a library cup, a kolshi) shows its own level: the generic vessel is not drawn over it
      const own = (id: string) => { const p = layout.placed.find((q) => q.id === id); const th = p?.thing ? things.get(p.thing) : undefined; return propShows(propOf(th, id), "fill"); };
      const curves = shot.curves.filter((c) => !(c.param === "fill" && own(c.target)));
      nodes.push(<PieceStates key="ps" layout={layout} curves={curves} t={pl.shotT} sec={p2.sec} frame={g} seed={pl.seed} uid={`${uid}ps`} paint={style.paint} dark={ownDark} penUid={uid} />);
    }
    return nodes.length ? <g>{nodes}</g> : null;
  })();
  const fxTitle = !!shot.title?.fx?.length;
  // Phase 5 (A11): overlays. The stage layer is drawn in the set's depth (stage px), the rest over the picture (frame
  // px); both find people and pieces by name. A shot with no overlay items draws nothing here.
  const ovSpecs = shotOverlays(shot, overlayDataOf(pl.staging ?? undefined));
  const ovAnchors = (screen: boolean): Record<string, { x: number; y: number }> => {
    const out: Record<string, { x: number; y: number }> = {};
    const at = (p: { x: number; y: number }) => (screen ? toScreen(p) : p);
    for (const [id, m] of Object.entries(layout.marks)) out[id] = at({ x: m.x, y: m.y });
    for (const p of layout.placed) if (p.thing && layout.marks[p.id]) out[p.thing] = at(layout.marks[p.id]);
    for (const a of actors) { out[a.who] = at(pointOf(a, "chest")); out[`${a.who}.head`] = at(headOf(a)); out[`${a.who}.hand`] = at(pointOf(a, "haN")); out[`${a.who}.feet`] = at({ x: a.x, y: a.y }); }
    return out;
  };
  const ovT = clamp(frame / Math.max(1, durationInFrames)), ovSec = durationInFrames / (timeline.fps || 30);
  const ovLang = timeline.language === "en" ? "en" : "bn";
  const ovCarry = ovSpecs.length ? carryInto(pl.staging ?? undefined, index) : {};
  const cts = contactsOf(pl as unknown as Record<string, unknown>);
  const contacts = live ? [...cts.bus, ...cts.written] : cts.written;
  return (
    <AbsoluteFill style={{ background: "#0b0e1e" }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ position: "absolute", inset: 0, transformOrigin: "50% 55%", ...(tl.filter ? { filter: tl.filter } : {}), transform: [pl.shake ? `translate(${pl.shake * 16}px, ${-pl.shake * 10}px) scale(1.02)` : "", tiltX || tiltY ? `perspective(2300px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg) scale(${(1 + Math.max(Math.abs(tiltX), Math.abs(tiltY)) * 0.018).toFixed(3)})` : ""].join(" ").trim() || undefined }}>
        <defs>
          <mask id={`${uid}dark`} maskUnits="userSpaceOnUse" x={0} y={0} width={W} height={H}>
            <rect width={W} height={H} fill="#fff" />
            {lightsIn(lights.map((l, i) => l.kind === "poly" ? <path key={i} d={l.d} fill="#000" opacity={l.strength} style={{ filter: "blur(34px)" }} /> : <circle key={i} cx={l.x} cy={l.y} r={l.r} fill={`url(#${uid}hole)`} opacity={l.strength} />))}
          </mask>
          <radialGradient id={`${uid}hole`}><stop offset="0" stopColor="#000" /><stop offset="0.45" stopColor="#000" stopOpacity={0.75} /><stop offset="1" stopColor="#000" stopOpacity={0} /></radialGradient>
          {lights.map((l, i) => l.kind === "spot" ? <radialGradient key={i} id={`${uid}g${i}`}><stop offset="0" stopColor={l.color} stopOpacity={0.5} /><stop offset="1" stopColor={l.color} stopOpacity={0} /></radialGradient> : null)}
          {style.defs?.(uid)}
          {/* a hand-drawn line wobbles along its length, but holds still from frame to frame */}
          {style.wobble ? <filter id={`${uid}wob`} filterUnits="userSpaceOnUse" x={0} y={0} width={W} height={H}><feTurbulence type="fractalNoise" baseFrequency="0.016" numOctaves={2} seed={11} result="n" /><feDisplacementMap in="SourceGraphic" in2="n" scale={style.wobble} xChannelSelector="R" yChannelSelector="G" /></filter> : null}
          {tl.vignette > 0 ? <radialGradient id={`${uid}vig`} cx="50%" cy="48%" r="72%"><stop offset="0.55" stopColor="#000" stopOpacity={0} /><stop offset="1" stopColor="#000" stopOpacity={tl.vignette} /></radialGradient> : null}
        </defs>
        <g transform={`translate(${v.tx} ${v.ty}) scale(${v.s})`}>
          {tr && trNow ? (
            // a ride: the world scrolls past the carrier, or past the windows from inside; the set's own pieces stay home
            <g filter={style.wobble ? `url(#${uid}wob)` : undefined}>
              {inside ? <VehicleWindow travel={tr} t={pl.shotT} durSec={p2.sec} seed={pl.seed} look={trLook} uid={`${uid}tr`} /> : <><TravelWorld travel={tr} t={pl.shotT} durSec={p2.sec} seed={pl.seed} look={trLook} uid={`${uid}tr`} part="back" overcast={/rain|storm|fog|mist|cloud/.test(shot.weather ?? "")} /><TravelCarrier travel={tr} t={pl.shotT} durSec={p2.sec} seed={pl.seed} look={trLook} /></>}
              {/* on a ride only a crowd seated on the carrier rides along; a crowd planned for standing ground would hang in the air */}
              {(() => { const aboard = (shot.crowds ?? []).filter((c) => c && (c.kind === "vehicles" || /^on\(/.test(String(c.region ?? "")))); return aboard.length ? <CrowdLayer soft={crowdSoft} crowds={aboard} layout={layout} frame={frame} dur={durationInFrames} fps={timeline.fps} seed={pl.seed} style={timeline.template} dark={ownDark} zoom={v.s} contacts={crowdContacts(pl)} avoid={actorBoxes(actors)} pointOf={(id) => placeOf(pl, id, style.head)?.c ?? null} surfaces={shot.surfaces} backdrop={plan.backdrop} uid={`${uid}cr0`} /> : null; })()}
              <g transform={inside ? undefined : rideTransform(tr, trNow)}>{[...actors].sort((a, b) => a.y - b.y).map(drawActor)}</g>
              {paths}
              {inside ? null : <TravelWorld travel={tr} t={pl.shotT} durSec={p2.sec} seed={pl.seed} look={trLook} uid={`${uid}tf`} part="front" />}
            </g>
          ) : <>
          {placeBack ?? wrap(worldT, <>{room ? null : shell}{life}</>)}
          {evs ? <ShotEvents shot={shot} layout={layout} t={pl.shotT} sec={p2.sec} frame={g} seed={pl.seed} layer="back" uid={`${uid}eb`} paint={style.paint} dark={ownDark} penUid={uid} /> : null}
          {wrap(setT, <>{room && !p2.place ? shell : null}
          <g filter={style.wobble ? `url(#${uid}wob)` : undefined}>
            {row("wall").map((pp, i) => piece(pp, "Back", i))}
            {row("back").filter((pp) => !pl.targets.has(pp.p.id)).map((pp, i) => (
              <g key={pp.p.id} transform={toppled(pp.p)}>
                {piece(pp, "Back", i)}
                {actors.filter((a) => a.layer === pp.p.id).map((a) => drawActor(a.lift?.piece === pp.p.id ? unlift(a) : a))}
                {piece(pp, "Over", i)}
              </g>
            ))}
            {row("floor").filter((pp) => !pl.targets.has(pp.p.id)).map((pp, i) => <g key={pp.p.id} transform={toppled(pp.p)}>{piece(pp, "Back", i)}</g>)}
            {phase4Set}
            {ovSpecs.some((s) => s.layer === "stage") ? <StageOverlayGroup specs={ovSpecs} t={ovT} sec={ovSec} style={timeline.template} lang={ovLang} anchors={ovAnchors(false)} curves={shot.curves} events={shot.events} tone={pl.staging?.tone ? { register: pl.tone.register } : undefined} uid={`${uid}sov`} fps={timeline.fps} /> : null}
            {wetGround}{water}{benches}
            {crowdIn([-1e9, FLOOR + 300], 0)}
            {/* Phase 6: a herd walking its path (cows home at dusk, ducklings behind their mother), sized by how far back it walks */}
            {shot.herds?.length ? shot.herds.slice(0, 2).map((h, n) => <HerdDraw key={`hd${n}`} spec={{ seed: pl.seed + n, ...h }} frame={frame} fps={timeline.fps || 30} style={timeline.template} scale={(y: number) => clamp(0.55 + ((y - FLOOR) / 370) * 0.5, 0.35, 1.1)} uid={`${uid}hd${n}`} />) : null}
            {/* the people watching from the back row, then what is being aimed at (never hidden by them), then the front */}
            {actors.filter((a) => a.layer === "floor" && a.y < FLOOR + 300).sort((a, b) => a.y - b.y).map(drawActor)}
            {/* whoever rides or sits at an aimed-at piece (the rickshaw's passenger and puller) is drawn inside it, as in the back row */}
            {pps.filter((pp) => pl.targets.has(pp.p.id) && !replaced?.has(pp.p.id)).map((pp, i) => <g key={pp.p.id} transform={toppled(pp.p)}>{piece(pp, "Back", i)}{actors.filter((a) => a.layer === pp.p.id).map((a) => drawActor(a.lift?.piece === pp.p.id ? unlift(a) : a))}{piece(pp, "Over", i)}</g>)}
            {crowdIn([FLOOR + 300, 1e9], 1)}
            {actors.filter((a) => a.layer === "floor" && a.y >= FLOOR + 300).sort((a, b) => a.y - b.y).map(drawActor)}
            {paths}
            {/* Phase 6: a flock, a swarm or fireflies, in the air in front of the set */}
            {shot.swarms?.length ? shot.swarms.slice(0, 2).map((sw, n) => <SwarmDraw key={`sw${n}`} spec={{ seed: pl.seed + n, ...sw }} frame={frame} fps={timeline.fps || 30} style={timeline.template} uid={`${uid}sw${n}`} />) : null}
            {/* what is in the air or has come to rest on the ground: the ball, the shoe, the dropped glass */}
            {pl.act.loose.map((l) => { const th = things.get(l.id); if (!th) return null; const px = Math.min(260, Math.max(140, (th.height ?? 0.3) * 540));
              const plan = propOf(th);
              return <g key={l.id}><ellipse cx={l.x} cy={l.y + 6} rx={px * 0.34 * Math.max(0.4, 1 - l.lift / 700)} ry={12} fill="#000" opacity={0.2} /><g transform={`translate(${l.x} ${l.y - l.lift}) rotate(${l.rot} 0 ${-px * 0.42})`}>{plan ? propArt(plan, (px * 0.94) / Math.max(1, plan.w, plan.h), `l${l.id}`, { noUnder: true }) : <ThingView thing={th} medium={style.thing} px={px} f={g} shadow={false} />}</g></g>; })}
            {/* the moment of impact */}
            {(live && cts.bus.length ? [] : pl.act.bursts).map((b, i) => { const r = 60 + b.age * 16, pts = Array.from({ length: 16 }, (_, k) => { const a2 = (k / 16) * Math.PI * 2 + i, rr = k % 2 ? r * 0.45 : r; return `${b.x + Math.cos(a2) * rr},${b.y + Math.sin(a2) * rr}`; }).join(" ");
              return <polygon key={i} points={pts} fill="#ffe14d" stroke="#1d1b2e" strokeWidth={9} strokeLinejoin="round" opacity={1 - b.age / 9} />; })}
            {lighting}
            {evs ? <ShotEvents shot={shot} layout={layout} t={pl.shotT} sec={p2.sec} frame={g} seed={pl.seed} layer="front" uid={`${uid}ef`} paint={style.paint} dark={ownDark} penUid={uid} /> : null}
          </g></>)}
          {placeFront ? wrap(p2.place?.outdoor ? worldT : setT, placeFront) : null}
          </>}
          {day ? (
            <>
              {/* a continuous night: the same layers as a night set, each faded in with how dark the hour is */}
              {dk > 0.01 && nm.mode !== "own" ? <rect width={W} height={H} fill={nm.mode === "dark" && plan.place === "outdoor" && nm.deep > 0.1 ? "#7c8cc8" : nm.color} mask={`url(#${uid}dark)`} style={{ mixBlendMode: "multiply" }} opacity={dk} /> : null}
              {/* a style that draws its own night (chalk on a black page) gets its dark from the painted page alone */}
              {dk > 0.01 && nm.mode !== "own" ? <rect width={W} height={H} fill="#0a0d24" opacity={(nm.deep > 0 ? (plan.place === "outdoor" ? nm.deep * 0.4 : nm.deep) : 0.12) * dk} mask={`url(#${uid}dark)`} /> : null}
              {dk > 0.3 && nm.glow > 0 ? lightsIn(lights.map((l, i) => l.kind === "spot"
                ? <circle key={i} cx={l.x} cy={l.y} r={l.r * 0.9} fill={`url(#${uid}g${i})`} style={{ mixBlendMode: "screen" }} opacity={Math.min(1, nm.glow) * dk} />
                : <path key={i} d={l.d} fill={l.color} opacity={l.strength * 0.14 * nm.glow * dk} style={{ mixBlendMode: "screen", filter: "blur(30px)" }} />)) : null}
              {dk > 0.3 && nm.mode === "wash" ? lightsIn(lights.map((l, i) => l.kind === "spot" ? <circle key={i} cx={l.x} cy={l.y} r={l.r * 0.5} fill="#ffe45c" opacity={0.4 * dk} style={{ mixBlendMode: "multiply", filter: "blur(8px)" }} /> : null)) : null}
            </>
          ) : <>
          {/* a composed place already colours itself for its hour and weather (place/light.ts): only a touch of the warm light, for the people */}
          {plan.light === "evening" && nm.mode === "dark" ? <rect width={W} height={H} fill="#ffcf9e" style={{ mixBlendMode: "multiply" }} opacity={p2.place ? (/rain|storm/.test(shot.weather ?? p2.place.mods.weather ?? "") ? 0.12 : 0.25) : 0.55} /> : null}
          {dark && nm.mode !== "own" ? <rect width={W} height={H} fill={nm.mode === "dark" && plan.place === "outdoor" && nm.deep > 0.1 ? "#7c8cc8" : nm.color} mask={`url(#${uid}dark)`} style={{ mixBlendMode: "multiply" }} /> : null}
          {dark && nm.deep > 0 ? <rect width={W} height={H} fill="#0a0d24" opacity={plan.place === "outdoor" ? nm.deep * 0.4 : nm.deep} mask={`url(#${uid}dark)`} /> : null}
          {dark && nm.glow > 0 ? lights.map((l, i) => l.kind === "spot"
            ? <circle key={i} cx={l.x} cy={l.y} r={l.r * 0.9} fill={`url(#${uid}g${i})`} style={{ mixBlendMode: "screen" }} opacity={Math.min(1, nm.glow)} />
            : <path key={i} d={l.d} fill={l.color} opacity={l.strength * 0.14 * nm.glow} style={{ mixBlendMode: "screen", filter: "blur(30px)" }} />) : null}
          {/* on paper a light is a swipe of yellow highlighter */}
          {dark && nm.mode === "wash" ? lights.map((l, i) => l.kind === "spot" ? <circle key={i} cx={l.x} cy={l.y} r={l.r * 0.5} fill="#ffe45c" opacity={0.4} style={{ mixBlendMode: "multiply", filter: "blur(8px)" }} /> : null) : null}
          </>}
        </g>
        {lit?.horror ? <HorrorLight kind={lit.horror} frame={g} uid={`${uid}hl`} seed={pl.seed} x={W / 2} y={0} floorY={FLOOR + 300} /> : null}
        {/* the hour's colour and the tone's, laid over the whole picture */}
        {day && day.tintOp > 0.005 ? <rect width={W} height={H} fill={day.tint} opacity={day.tintOp * GRADE_K[skey].tint} style={{ mixBlendMode: "multiply" }} /> : null}
        {tl.tintOp > 0 ? <rect width={W} height={H} fill={tl.tint} opacity={tl.tintOp} style={{ mixBlendMode: "multiply" }} /> : null}
        {tl.vignette > 0 ? <rect width={W} height={H} fill={`url(#${uid}vig)`} /> : null}
      </svg>
      <WeatherLayer kind={shot.weather} frame={frame + from} seed={(shot.set ?? 0) + 1} uid={`${uid}w`} intensity={weatherIntensityOn(shot) ? pl.weatherIntensity : undefined} />
      <VfxLayer vfx={shot.vfx} frame={frame} dur={durationInFrames} resolve={(id) => anchorIn(pl, id)} uid={`${uid}v`} trailOf={trailOf} />
      <ComicLayer contacts={contacts} frame={frame} dur={durationInFrames} fps={timeline.fps} seed={pl.seed} place={comicAt} style={skey} dark={ownDark} lang={timeline.language === "en" ? "en" : "bn"} quiet={!!pl.staging?.tone && pl.tone.register === "grave"} {...(rainy && (p2.place ? p2.place.outdoor : plan.place === "outdoor") ? { wet: true } : {})} />
      {(shot.fx ?? []).map((x, i) => {
        const f0 = x.t * durationInFrames;
        if (frame < f0 || frame > f0 + 26 || !layout.marks[x.at]) return null;
        const p = toScreen(layout.marks[x.at]);
        const pop = easeBack(clamp((frame - f0) / 7));
        return <div key={i} style={{ position: "absolute", left: clamp(p.x - 300, 20, W - 620), top: clamp(p.y - 60, 200, 1300), width: 600, textAlign: "center", fontFamily: FONT_STACK, fontWeight: 700, fontSize: 104, color: style.caption.color, WebkitTextStroke: `12px ${style.caption.stroke}`, paintOrder: "stroke fill", transform: `scale(${pop}) rotate(${i % 2 ? 7 : -8}deg)` }}>{x.text}</div>;
      })}
      <MadeLayer writes={shot.writes} paints={shot.paints} title={fxTitle ? shot.title : null} frame={frame} dur={durationInFrames} fps={timeline.fps} seed={pl.seed} surface={surfaceOf} />
      {ovSpecs.length ? <OverlayLayer specs={ovSpecs} t={ovT} sec={ovSec} style={timeline.template} lang={ovLang} anchors={ovAnchors(true)} curves={shot.curves} events={shot.events} tone={pl.staging?.tone ? { register: pl.tone.register } : undefined} {...ovCarry} uid={`${uid}ov`} fps={timeline.fps} /> : null}
      {shot.type && !(shot as { show?: unknown }).show ? <TypeLayer shot={shot} scene={scene} frame={frame} fps={timeline.fps || 30} durationInFrames={durationInFrames} fill={style.caption.color} stroke={style.caption.stroke} seed={pl.seed} low={board || ovSpecs.some((s) => s.kind === "map" || s.kind === "chart")} /> : null}
      {bubble}
      {actors.filter((a) => a.emote).map((a) => { const hd = toScreen(headOf(a)); const r = (a.thingPx ? a.thingPx * 0.34 : DIM.headR * a.scale * style.head) * v.s; return <EmoteMark key={a.who} kind={a.emote!} x={hd.x + a.face * r * 0.9} y={hd.y - r * 1.05} size={Math.max(0.7, Math.min(1.25, r / 110))} age={a.emoteAge} pen={live ? comicPen(skey, ownDark) : undefined} />; })}
      {pl.dip > 0 ? <AbsoluteFill style={{ background: "#0b0e1e", opacity: pl.dip }} /> : null}
      {pl.flash > 0 ? <AbsoluteFill style={{ background: "#ffffff", opacity: pl.flash }} /> : null}
      {captioned ? <OneWordCaption scene={scene} durationInFrames={durationInFrames} top={board || titled ? "86%" : "76%"} /> : null}
      {shot.title && !fxTitle ? <TitleCard text={shot.title.text} frame={frame} f0={Math.round(shot.title.t * durationInFrames)} look={timeline.template} faces={faceBoxes} avoid={captioned ? [[1600, 1800]] : []} /> : null}
    </AbsoluteFill>
  );
};
