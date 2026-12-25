import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { OneWordCaption, phraseSpan } from "../components/Overlays";
import { FONT_STACK } from "../fonts";
import { scatterPieces, thingBounds } from "../stage2d/draw";
import { ThingView } from "../stage2d/thing";
import type { TemplateSceneProps } from "../templates/types";
import { BASE, FLOOR, H, W } from "./catalog";
import { ART, type PP } from "./pieces";
import { restyle } from "./restyle";
import { DEFAULT_CHAR, clamp, easeBack, easeInOut, headOf, mix, playScene, pointOf, type ActorNow, type Play } from "./play";
import { CENTRE, SKY, TitleCard, VfxLayer, WeatherLayer, bubbleFade, type Anchor, type Pt } from "./vfx";
import { Life } from "./life";
import { EmoteMark, comicPen } from "./emote";
import { ComicLayer, contactsOf, type Contact, type Draw } from "./comic";
import { alive, ageLook, dartAt, stoopPose } from "./alive";
import { perform } from "./perform";
import { GRADE_K, dayGrade, styleKeyOf, timeOfDayOn, toneLook, weatherIntensityOn } from "./grade";
import { HOLDS, POSES, type ActorDraw, type Held, type Pose } from "./rig";
import { CAPTION_TOP } from "./frame2d";
import { shotFrame, type ShotFrame } from "./shotframe";
import { WORD_FACE_MARGIN, bubbleSpot, captionTop, emoteSpot, faceRect, fxSpot, type Rect } from "./screenfit";
import { artStyle, projectionOf } from "./styles/registry";
import { figNow, type FigDraw } from "./styles/figure/stage";
import { handDown } from "./styles/common";
import { glassOf, overRiders } from "./styles/figure/ride";
import { carrierAnchor, fleetOf, roadSeed, type Travel } from "./travel";
import { onVehicle } from "./styles/figure/told";
import { placeLight } from "../place/light";
import type { PlacePlan } from "../place/types";
import { poseNow } from "./styles/figure/acting";
import { hugsIn, recipeFor } from "./styles/figure/where";
import { acting, bodyOf, lensKit, type SeenActor } from "./styles/figure/late";
import type { Worldly } from "./carry";
import type { Machined } from "../world/kits/stage";
import { qualityContext, useQuality, type Quality } from "./quality";
import { Filtered } from "./filtered";
import type { Light } from "./types";
import { laughs } from "./strike";
import { MadeLayer, type SurfaceBox } from "../text/MadeLayer";
import { PlaceLayer } from "../place/PlaceLayer";
import { CrowdLayer } from "../crowd/CrowdLayer";
import { gamesOf } from "../sports/late";
import { SurfaceLayer } from "../crowd/supports";
import { styleOf as crowdStyleOf } from "../crowd/CrowdLayer";
import { placeDecl } from "./surfaces";
import { Floaters, WaterBody, WaterCut, Reflection, actorCut, reflectionClip } from "./water";
import { CastShadow, Gobo, HorrorLight, RoofLeak, WetGround, WindowWeather } from "./light2d";
import { PathPropView, TravelCarrier, TravelWorld, VehicleWindow, rideTransform, travelLookFor } from "./travelview";
import { actorBoxes, crowdContacts, looseTransform } from "./phase2";
import { dimsFor, fitRide } from "./ride";
import { lensOf } from "./bind";
import type { Loose } from "./action";
import { minorsOf } from "./contract";
import { AgePoof, phase3Actor, statesPrepOf, type Phase3Ctx } from "../character/stagewire";
import { BRANCH, layoutSet, type SetPlan } from "./catalog";
import { Blackout, PocketLight, glowsOf } from "./blackout";
import { WALL_SHADE, wallSide, shadeCasters, shadeFree, before, mirrorPx, inGlass, isMirror, isScreen, shadeAct, shadeCast, shadeSlope, type GlassNow } from "./shades";
import { GlassView, GroundShade, WallShade, paneBack, paneOf, type Pane } from "./shadesview";
import { wornParts } from "./worn";
import { PropDraw, type PropPlan } from "../prop";
import { partPoint } from "./steps";
import { creaturesOf, overlaysOf } from "../late";
import { TV_SHOW } from "../prop/picture";
import { heldScale, muralPx, pieceScale, planOfThing, propShows, propStateOf } from "./propwire";
import { gripFor } from "../character/hands/grips";
import { replacedPieces } from "./events";
import { DRESSINGS, PieceStates, ShotEvents, TransformDressing, TransformView, shotTransform } from "./eventsview";
import type { Thing } from "../schema";
import { TypeLayer, captionOverlay, carryInto, overlayDataOf, shotOverlays, stampOn } from "./phase5";

/** another set's layout, for a place that becomes another inside a shot (transform_set): made once per set plan */
const otherLayouts = new WeakMap<object, ReturnType<typeof layoutSet>>();

/**
 * The stage: plays a staging (types.ts) in an art style (styles/). The stage knows where everything is and
 * what happens next; it draws nothing itself. People, the world, each set piece, the night and the speech
 * are all handed to the art style, so two art styles never look like the same drawing recoloured.
 */
/**
 * One scene of a staged video. Every scene in the same place looks at the same world: the set and the actors
 * carry on from the scene before, and only the camera cuts.
 */
/** Somebody who is going up with a piece (or flying) as they were before it: the camera does not follow a lift. */
const unlift = (a: ActorNow): ActorNow => (a.lift ? { ...a, x: a.x - a.lift.dx, y: a.y + a.lift.dy } : a);
/** Where a name is on the stage (stage px) in one frame: a person, a set piece, or a designed thing loose or in a hand. */
function placeOf(pl: Play, id: string, headK: number): { c: Pt; r: number; kind: Anchor["kind"]; hand?: Pt; pocket?: Pt; head?: Pt; top?: Pt; base?: Pt; face?: 1 | -1 } | null {
  const a = pl.actors.find((x) => x.who === id);
  if (a) { const hd = headOf(a), r = a.thingPx ? a.thingPx * 0.34 : 74 * a.scale * headK; return { c: pointOf(a, "chest"), r, kind: "actor", hand: pointOf(a, "haN"), ...(a.at && !a.held && !a.thingPx ? { pocket: { x: a.x + a.face * a.at.half * 0.55, y: a.y + a.at.hip.y } } : {}), head: hd, top: { x: hd.x, y: hd.y - r }, base: { x: a.x, y: a.y }, face: a.face }; }
  const p = pl.layout.placed.find((q) => q.id === id) ?? pl.layout.placed.find((q) => q.thing === id);
  const m = p && pl.layout.marks[p.id];
  if (p && m) {
    const l = pl.act.lifted[p.id], dx = l?.dx ?? 0, dy = l?.dy ?? 0;
    const tall = (m as { tall?: number }).tall ?? (p.kind === "thing" ? (FLOOR + BASE - 30 - m.y) * 2 : m.h * 0.45);
    return { c: { x: m.x + dx, y: m.y - dy }, r: clamp(tall * 0.22, 50, 160), kind: "piece", top: { x: m.x + dx, y: m.y - dy - tall * 0.5 } };
  }
  const loose = pl.act.loose.find((x) => x.id === id);
  if (loose) return { c: { x: loose.x, y: loose.y - loose.lift - 60 }, r: 50, kind: "thing" };
  const holder = pl.actors.find((x) => x.held === id);
  if (holder) { const h = pointOf(holder, "haN"); return { c: h, r: 50, kind: "thing", hand: h }; }
  return null;
}

/**
 * The highest head while one phrase is on the picture: its caption stands at one height from its first word to its last,
 * over whoever walks in or stands up meanwhile, instead of hopping after them.
 */
const crowns = new WeakMap<object, Map<string, number | undefined>>();
/** Which place beside the speaker the bubble takes for as long as the camera holds: the best over the whole hold, so it does not jump across the picture when somebody turns their head. */
const bubbleSpots = new WeakMap<object, Map<string, number | undefined>>();
/** the small things of the story that lie in the picture: a bubble does not stand on the telephone that rings */
function thingBoxes(t: TemplateSceneProps["timeline"], q: ShotFrame): Rect[] {
  if (q.lens) return q.lens.pl.act.loose.flatMap((l) => { const th = t.things?.find((x) => x.id === l.id); if (!th || (th.height ?? 0.3) > 0.5 || l.below) return []; const c = q.lens!.toScreen({ x: l.x, y: l.y - l.lift }, l.id), h = Math.max(90, (th.height ?? 0.3) * 640) * q.lens!.kAt(l, l.id); return [{ x0: c.x - h * 0.6, y0: c.y - h, x1: c.x + h * 0.6, y1: c.y }]; });
  return q.pl.act.loose.flatMap((l) => { const th = t.things?.find((x) => x.id === l.id); if (!th || (th.height ?? 0.3) > 0.5 || l.below) return []; const h = Math.max(90, (th.height ?? 0.3) * 640), a = q.toScreen({ x: l.x - h * 0.6, y: l.y - l.lift - h }), b = q.toScreen({ x: l.x + h * 0.6, y: l.y - l.lift }); return [{ x0: a.x, y0: a.y, x1: b.x, y1: b.y }]; });
}
/** What everything flat goes by: a planned set-up has all of it in picture px already (lensframe.ts), each point at the depth of its owner; the old crop as it is. */
const flatOf = (q: ShotFrame): ShotFrame => (q.lens ? { ...q, ...(q.lens.pic as Pick<ShotFrame, "pl" | "faces" | "faceOf" | "toScreen" | "camActors">), v: { ...q.v, ...q.lens.pic.v }, still: q.lens.pic.still, crown: q.lens.pic.crown } : q);
/** the style's own page of this frame. A page that knows nothing of planned cameras (it takes three arguments) is not asked over one: it would put its own framing in the place of the planned one */
function pageAt(style: ReturnType<typeof artStyle>, q: ShotFrame, dur: number, fps: number, own: unknown, level: Quality, look?: (f: number) => ShotFrame) {
  if (!style.page || (q.lens && style.page.at.length < 4)) return null; return style.page.at(q, dur, fps, own === undefined && !q.lens ? undefined : { cam: q.solved, own: own ?? null, q: level, ...(look ? { look } : {}) });
}
/** what the shot says to this style alone (shot.own), read by the style */
const ownOf = (t: TemplateSceneProps["timeline"], style: ReturnType<typeof artStyle>, shot: { own?: Partial<Record<string, unknown>> }): unknown => { try { return style.readOwn?.(shot.own?.[t.template]) ?? null; } catch { return null; } };
function heldSpot(t: TemplateSceneProps["timeline"], scene: TemplateSceneProps["scene"], index: number, dur: number, from: number, style: ReturnType<typeof artStyle>, said: string, now: ShotFrame, level: Quality): number | undefined {
  const cam = now.pl.shot.cam ?? [], cuts = [0, ...cam.filter((k, i) => i > 0 && k.cut).map((k) => k.t), 1], c = cuts.findLastIndex((q, i) => i < cuts.length - 1 && q <= now.pl.shotT + 1e-6), who = now.pl.speaker?.who, k = `${index}|${c}|${who}`; let m = bubbleSpots.get(t); if (!m) bubbleSpots.set(t, (m = new Map()));
  if (!m.has(k)) {
    const sum: number[] = [], a = Math.ceil(cuts[Math.max(0, c)] * dur) + 1, b = Math.floor((cuts[c + 1] ?? 1) * dur) - 2; let seen = 0;
    for (let i = 0; i < 6; i++) { try { const f = Math.round(a + (Math.max(0, b - a) * i) / 5), q = flatOf(shotFrame(t, scene, index, f, dur, from, style.head ?? 1)), sp = q.pl.speaker; if (!sp || sp.who !== who) continue; const faces = pageAt(style, q, dur, t.fps || 30, ownOf(t, style, q.pl.shot), level, (g) => flatOf(shotFrame(t, scene, index, g, dur, from, style.head ?? 1)))?.faces ?? q.faces, best = bubbleSpot(said, sp, faces.filter((x) => x.x > -x.r && x.x < W + x.r), stampOn(q.pl.shot) ? 310 : 60, q.pl.actors.filter((x) => x.emote).map((x) => emoteSpot(faces.find((y) => y.who === x.who) ?? q.faceOf(x), x.face, faces).box).concat(thingBoxes(t, q))); if (!best.me || !best.down) { m.set(k, undefined); return undefined; } best.costs.forEach((v, n) => { sum[n] = (sum[n] ?? 0) + v; }); seen++; } catch { /* the moment itself decides */ } }
    // (a style remembers the frame it was asked about last: it is this one again that is drawn)
    try { pageAt(style, now, dur, t.fps || 30, ownOf(t, style, now.pl.shot), level, (g) => flatOf(shotFrame(t, scene, index, g, dur, from, style.head ?? 1))); } catch { /* it has no page */ }
    const low = Math.min(...sum); m.set(k, seen > 1 && low < 1e7 ? sum.indexOf(low) : undefined);
  }
  return m.get(k);
}
function phraseCrown(t: TemplateSceneProps["timeline"], scene: TemplateSceneProps["scene"], index: number, frame: number, dur: number, from: number, head: number | undefined, now: number | undefined): number | undefined {
  const fps = t.fps || 30, span = phraseSpan(scene, frame / fps, dur / fps); if (!span) return now;
  const a = Math.round(span[0] * fps), b = Math.max(a + 1, Math.min(dur - 1, Math.round(span[1] * fps) - 1)), k = `${index}|${a}|${b}`; let m = crowns.get(t); if (!m) crowns.set(t, (m = new Map()));
  if (!m.has(k)) { let c: number | undefined; const n = Math.min(8, Math.max(2, Math.ceil((b - a) / 9))); for (let i = 0; i <= n; i++) { try { const q = flatOf(shotFrame(t, scene, index, Math.round(a + ((b - a) * i) / n), dur, from, head ?? 1)).crown; if (q !== undefined) c = c === undefined ? q : Math.min(c, q); } catch { /* the moment itself decides */ } } m.set(k, c); }
  return m.get(k) ?? now;
}

export const StageScene: React.FC<Omit<TemplateSceneProps, "totalFrames"> & { totalFrames?: number; /** the bare picture of one frame of the shot, for a page that shows several (ArtStyle.page) */ panel?: { frame: number; key: string } }> = ({ scene, index, timeline, durationInFrames, from, panel }) => {
  const now = useCurrentFrame(), frame = panel?.frame ?? now;
  const style = artStyle(timeline.template);
  // who is where and the camera's picture of it (shotframe.ts, shared with scripts/check-overlap.ts)
  const sfs = shotFrame(timeline, scene, index, frame, durationInFrames, from, style.head), lf = sfs.lens, sf0 = flatOf(sfs), quality = useQuality();
  /** the same moment in stage px: the set, and all that is drawn on it, goes by this one */
  const sp = sfs.pl, own = ownOf(timeline, style, sp.shot);
  // a style's own page (comic panels) says where the faces are on it; everything laid over the picture goes by that
  const page = panel ? null : pageAt(style, sf0, durationInFrames, timeline.fps || 30, own, quality, (g) => flatOf(shotFrame(timeline, scene, index, g, durationInFrames, from, style.head))), sf = page ? { ...sf0, faces: page.faces, faceOf: (a: ActorNow) => page.faces.find((f) => f.who === a.who) ?? { ...sf0.faceOf(a), x: -999 }, crown: page.crown ?? undefined } : sf0;
  const { pl, p2, links, board, v, toScreen } = sf;
  const { g, shot, plan, things, actors, speaker, talking, talk, screen, chars } = pl, layout = sp.layout;
  const rigHeld = (h: string | null): Held => ((HOLDS as readonly string[]).includes(h ?? "") ? (h as Held) : null);
  const skey = styleKeyOf(timeline.template);
  // ───── what a shot may ask for, drawn (each only when the shot or reel asks for it) ─────
  // time of day as a continuous grade: the painted sky cross-fades between its nearest two, and night deepens smoothly
  const day = timeOfDayOn(shot) ? dayGrade(pl.timeOfDay) : null;
  const dark = day ? day.dark > 0.5 : pl.dark, night = day ? day.dark > 0.35 : pl.night;
  const darkK = day ? day.dark : 0;
  // the tone's look: only for a reel that names its tone
  const tl = toneLook(style.bare ? undefined : pl.tone, !!pl.staging?.tone, skey);
  // the set transform is the root: the set and all on it move together; with the camera bolted to the set the world moves instead
  const setT = pl.set?.set || "", worldT = pl.set?.world || "";
  // a style that draws its own night (chalk on black) is told; the others are darkened or washed over
  const ownDark = dark && style.night.mode === "own";
  const pps: PP[] = pl.pieces.map(({ p, st }) => ({ p, st, frame: g, night, dark, room: plan.place === "room" }));
  const ctx = { dark: ownDark, uid: `st${index}${panel?.key ?? ""}` };

  // the director's camera angle, on a flat stage: the whole picture tips a little, as if the camera stood low, high or to one side
  const tip = (k?: { angle?: string; on?: string }): [number, number] => lf ? [0, 0] : k?.angle === "low" ? [6.5, 0] : k?.angle === "high" ? [-7, 0] : k?.angle === "side" ? [0, (actors.find((x) => x.who === k.on)?.face ?? 1) * -9] : [0, 0];
  const ci = Math.max(0, shot.cam.findIndex((k) => k.t === pl.cam.t)), arrived = ci > 0 && !pl.cam.cut ? easeInOut(clamp((frame - pl.cam.t * durationInFrames) / 16)) : 1, tipNow = tip(pl.cam), tipFrom = arrived < 1 ? tip(shot.cam[ci - 1]) : tipNow;
  const tiltX = board ? 0 : mix(tipFrom[0], tipNow[0], arrived), tiltY = board ? 0 : mix(tipFrom[1], tipNow[1], arrived);

  // light
  const lights: Light[] = pps.flatMap((pp) => ART[pp.p.kind]?.lights?.(pp) ?? []);
  for (const a of sp.actors) if (a.held === "phone") { const h = pointOf(a, "haN"); lights.push({ kind: "spot", x: h.x, y: h.y - 30, r: 300 + Math.sin(g / 3) * 10, strength: 0.92, color: screen }); }
  // (with the lamps of the place out nothing but what is in a hand still shines)
  if (pl.blackout > 0.3) lights.splice(0, lights.length, ...lights.filter((l) => l.kind === "spot" && l.color === screen));
  const uid = `st${index}${panel?.key ?? ""}`;
  // Phase 3 per actor: a role's idle and props, shaped hands, persistent states, possession and ageing (stagewire.tsx)
  const minors = minorsOf(chars, pl.staging?.cast);
  // the animals' own drawings (../late.ts): here whenever the reel has one
  const Kit = creaturesOf()!;
  const p3ctx: Phase3Ctx = { staging: pl.staging, chars, shot: index, frame, dur: durationInFrames, fps: timeline.fps || 30, template: timeline.template, tone: pl.staging?.tone ? pl.tone : null, minors, seed: pl.seed, things: new Set(things.keys()) };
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
    const d = <PropDraw plan={plan} frame={g} scale={k} style="plain" uid={`${uid}${key}`} lw={Math.max(2, Math.min(9, 5 / Math.max(0.1, k)))} anchor={extra?.anchor} noUnder={extra?.noUnder} />;
    return style.paint ? restyle(d, style.paint, ctx, `${key}pr`) : d;
  };
  const kindOf = (id: string) => layout.placed.find((q) => q.id === id)?.kind;
  const evs = Array.isArray(shot.events) && shot.events.length ? shot.events : null;
  /* (what falls into water raises no dust) */ const drowned = !!(sfs.pl as Worldly).world && lensKit().soaked((sfs.pl as Worldly).world);
  const replaced = evs ? replacedPieces(shot, pl.shotT, kindOf) : null;
  const tf = evs ? shotTransform(shot, pl.shotT, pl.seed, (id) => layout.marks[id] ?? null) : null;

  // Phase 6: how a kit creature may look in this shot (a tense tone lets a ghost be eerie; a child on screen never)
  const crCtx = { tone: pl.staging?.tone?.preset === "spooky_comic" ? "spooky_comic" : pl.tone?.register, intensity: pl.tone?.cap?.creatures ?? pl.tone?.intensity, minor: actors.some((a) => minors.has(a.who)), ...(eraNow !== undefined ? { era: eraNow } : {}) };
  /** what only the stage can draw for people painted from their recipes (styles/figure.tsx) */
  const figDraw: FigDraw = {
    thing: (id, px) => { const t0 = things.get(id); if (!t0) return null; const size = px(t0), plan = propOf(t0); if (plan) { const k = Math.min(heldScale(plan, t0) * gripFor(plan.hold ?? "thing").scale, (size * 1.25) / Math.max(1, plan.w, plan.h)); return { node: propArt(plan, k, `h${id}`, { anchor: "grip", noUnder: true }), size: k * Math.max(plan.w, plan.h) }; } return { node: <g transform={`translate(0 ${(size * (t0.picture ? 0.09 : 0.3)).toFixed(1)})`}><ThingView thing={t0} medium={style.thing} px={size} f={g} shadow={false} /></g>, size }; },
    worn: (id, kind, px) => <ThingView thing={(id ? things.get(id) : undefined) ?? ({ id: kind, what: kind, motion: "still", seeThrough: 0, glow: null, repeat: null, voice: "", ...wornParts(kind as Parameters<typeof wornParts>[0], id ? `${id.replace(/_/g, " ")} ${kind}` : kind) } as unknown as Thing)} medium={style.thing} px={px} f={g} shadow={false} />,
    repaint: (n, key) => (style.paint ? restyle(n, style.paint, ctx, key) : n),
  };
  // further back first; whoever holds something up to another one's face is in front of them, or the arm would be hidden
  const shows = (a: ActorNow) => { /* (whoever climbs over an edge bends towards whoever waits there: before them, or the face is in their clothes) */ if ((a as { carried?: { s?: { over?: boolean } } }).carried?.s?.over) return 340; const c = recipeFor(timeline, a.who) ? pl.touch?.[a.who] : undefined, [id, part] = (c?.target ?? "").split("."); return c && (c.k ?? 0) > 0.02 && id !== "self" && /mouth|face|eyes|ear|cheek|forehead|front/.test(part ?? "") ? 60 : 0; };
  const nearer = (a: ActorNow, b: ActorNow) => a.y + shows(a) - b.y - shows(b);
  /** somebody drawn a second time, as their own shadow or in a glass: the body alone, in `pose` when it does something its owner does not */
  let copy: { pose?: Pose; only?: string } | null = null;
  const drawCopy = (a: ActorNow, pose?: Pose) => { copy = { pose }; try { return drawActor({ ...a, clip: undefined, tune: undefined, variant: undefined, emote: null, ...(pose ? { pose, held: null } : {}) } as ActorNow); } finally { copy = null; } };
  /** in a hug the near arm of whoever is behind goes round the one in front: that arm is drawn once more, over both */
  const roundThem = () => [...hugsIn(pl.touch, actors)].flatMap(([w, h]) => { const a = actors.find((q) => q.who === w)!, b = actors.find((q) => q.who === h.with)!; if (h.k < 0.2 || nearer(a, b) > 0 || (nearer(a, b) === 0 && actors.indexOf(a) > actors.indexOf(b))) return []; try { copy = { only: "arm0" }; const arm = drawActor(a); /* (and never over the face of a small one) */ copy = { only: "head" }; return [<g key={`round${w}`}>{arm}{drawActor(b)}</g>]; } finally { copy = null; } });
  const drawActor = (a0: ActorNow, zoom?: unknown) => {
    const a: ActorNow = afloat && !a0.lift ? { ...a0, lift: { dx: 0, dy: 0, rot: 0 } as ActorNow["lift"] } : a0;
    const speaking = speaker?.who === a.who && talking;
    // a body a bind holds (a carrier's hands on the child on his shoulders, the child holding on) keeps the bind's
    // arms: no performance, no role idle or role props on top of it
    const boundW = links.bodies[a.who]?.w ?? 0;
    // an age greys the hair and bends the back; the alive layers breathe, shift weight, blink and glance
    const aged = ageLook(a.tune?.age);
    const stooped = stoopPose(a.pose, aged.stoop);
    const al = !a.thingPx ? alive({ seed: pl.seed, who: a.who, g, fps: timeline.fps, mood: a.mood, pose: stooped, look: a.look, walking: a.walking, speakerAhead: speaker && speaker.who !== a.who && talking ? (speaker.x - a.x) * a.face : undefined }) : null;
    const pose0 = stooped, dart = al ? dartAt(pl.seed, a.who, g, timeline.fps, a.mood) : [0, 0];
    // a rider's hands stay on the handlebar and feet on the pedals whatever the layers above did (ride.ts)
    const D = a.ride ? dimsFor(a.fig) : null;
    const poseR = a.ride && boundW < 0.5 ? fitRide(pose0, a.ride, D!) : pose0;
    const p3 = phase3Actor(p3ctx, a, poseR, prep, boundW);
    // the performance over it all (perform.ts): gestures on the stressed words, nods, weight, small things to do
    const work = p3 && !speaking ? p3.pose : poseR, atWork = work !== poseR && Math.abs(work.armN[0] - poseR.armN[0]) + Math.abs(work.armN[1] - poseR.armN[1]) + Math.abs(work.armF[0] - poseR.armF[0]) + Math.abs(work.armF[1] - poseR.armF[1]) > 24;
    // (seen through a lens it is worked out on the stage, where distances are the same in every cut)
    const real = (a as SeenActor).seen?.from ?? (lf ? sp.actors.find((q) => q.who === a.who) : undefined), lively0 = perform(real ?? a, real ? sp : pl, { timeline, scene, index, dur: durationInFrames, bound: boundW, faceOnly: !!page && !page.pics, pose: work, handsBusy: atWork });
    const lively = real && lively0.life?.faces ? { ...lively0, life: { ...lively0.life, faces: undefined } } : lively0;
    const pose = copy?.pose ?? (a.ride && boundW < 0.5 ? fitRide(lively.pose, a.ride, D!) : lively.pose);
    const th = a.thingPx ? things.get(a.who) : undefined;
    const sc = a.scale * (p3?.scaleK ?? 1);
    const blink = a.mood === "sleepy" && a.pose.lean < -45 ? true : p3?.blink === false ? false : al ? al.blink : (g + a.who.length * 31) % 96 < 4;
    // Phase 6: a kit creature (thing.creature) is drawn by the creature rigs in this art style: it walks, flies or
    // swims as its species does and its mouth follows the line; a plain designed thing keeps its parts
    const cPlan = th?.creature ? creaturesOf()?.creaturePlanOfThing(th, timeline.template, crCtx) ?? null : null;
    // what a creature has: a beast carries it in its mouth or beak, a ghost or a designed thing at the end of its arm
    const beastHeld = th && a.held ? (() => {
      const what = typeof a.held === "string" ? things.get(a.held) : undefined; if (!what) return null;
      const gait = cPlan ? Kit.creatureGaitNow(cPlan, { walking: a.walking, lifted: !!a.lift, asked: th.creature?.gait }) : undefined, k = cPlan ? Kit.creatureScaleFor(cPlan, a.thingPx!) : 1;
      const m = cPlan && ["Q4", "BW", "FS", "IN"].includes(cPlan.plan) ? Kit.creatureSocket(cPlan, "mouth", { frame: g, fps: timeline.fps || 30, gait, x: a.x, y: a.y, scale: k, flip: a.face < 0 }) : undefined, at = m ?? partPoint(a, "hand");
      const px = Math.min(a.thingPx! * 0.62, Math.max(84, (what.height ?? 0.3) * 460)), plan = propOf(what), drop = m ? px * 0.3 : px * 0.5;
      return <g transform={`translate(${(at.x + a.face * (m ? 6 : 10)).toFixed(1)} ${(at.y + drop).toFixed(1)}) rotate(${(a.heldRot ?? 0).toFixed(1)})`}>{plan ? propArt(plan, px / Math.max(1, plan.w, plan.h), `h${a.who}`, { noUnder: true }) : <ThingView thing={what} medium={style.thing} px={px} f={g} shadow={false} />}</g>;
    })() : null;
    const drawn: ActorDraw = { char: chars.find((c) => c.id === a.who) ?? DEFAULT_CHAR(a.who), pose, mood: lively.mood, talk: Math.max(speaking ? talk : 0, laughs(a.act, g)), look: al ? [clamp(lively.look[0] + dart[0], -1, 1), clamp(lively.look[1] + dart[1], -1, 1)] : lively.look, blink, held: rigHeld(a.held), screen: style.hardCut ? "#8fe3ff" : screen, frame: g, dark: ownDark, zoom: typeof zoom === "number" && page ? zoom : v.s };
    const fn = p3 && p3.hide >= 1 ? null : figNow(timeline, copy?.pose ? { ...pl, touch: {} } : pl, { ...a, mood: lively.mood, life: lively.life }, drawn, { blink, talk: drawn.talk, bound: boundW, on: !!links.bodies[a.who]?.on, scale: sc, draw: { ...figDraw, role: p3?.held } });
    // (a shade, a mirror, a body turned or sized as a whole, one that breaks out of its panel: each shows more of them than the picture does)
    const win = fn && lf && (!copy || copy.only) && zoom === undefined && !p2.regions.length && !a.tune && !a.clip ? (() => { const at = (x: number) => (x - a.x) / (a.face * fn.k), l = at(0), r = at(W); return { x0: Math.min(l, r), x1: Math.max(l, r), y0: (0 - fn.y) / fn.k, y1: (H - fn.y) / fn.k }; })() : undefined;
    const body0 = fn ? (
      <g transform={fn.k === 1 ? `translate(${a.x} ${fn.y}) scale(${a.face} 1)` : `translate(${a.x} ${fn.y}) scale(${a.face * fn.k} ${fn.k})`} opacity={th?.seeThrough ? 1 - th.seeThrough : undefined}><style.Actor d={{ ...drawn, ...(win ? { win } : {}), now: { ...fn.now, ...(copy?.only ? { only: copy.only } : {}), ...(quality.px < 1080 ? { coarse: 1080 / quality.px } : {}) } }} /></g>
    ) : th && cPlan ? (
      <Kit.CreatureDraw plan={cPlan} frame={g} fps={timeline.fps || 30} gait={Kit.creatureGaitNow(cPlan, { walking: a.walking, lifted: !!a.lift, asked: th.creature?.gait })} mood={a.mood} talk={speaking ? talk : 0} x={a.x} y={a.y} scale={Kit.creatureScaleFor(cPlan, a.thingPx!)} flip={a.face < 0} style={timeline.template} lw={Math.max(2, Math.min(8, 4 / Math.max(0.15, Kit.creatureScaleFor(cPlan, a.thingPx!))))} uid={`${uid}cr${a.who}`} opacity={th.seeThrough ? 1 - th.seeThrough : undefined} />
    ) : th ? (
      <g transform={`translate(${a.x} ${a.y})`}><ThingView thing={th} medium={style.thing} px={a.thingPx!} f={g} facing={a.face} talk={speaking ? talk : null} /></g>
    ) : p3 && p3.hide >= 1 ? (
      // an ageing stage change happens behind a puff of smoke
      (() => { const hd = headOf(a); return <AgePoof x={a.x} y={(hd.y + a.y) / 2} r={170 * a.scale} frame={g} />; })()
    ) : null;
    const body = beastHeld && !fn ? <>{body0}{beastHeld}</> : body0;
    const placed = !a.clip ? body : (() => { const id = `${uid}c${a.who}`; return <><clipPath id={id}><rect x={a.clip.x} y={a.clip.y - 400} width={a.clip.w} height={a.clip.h + 400} /></clipPath><g clipPath={`url(#${id})`}>{body}</g></>; })();
    if (copy || !a.tune && !a.variant && !p2.regions.length && !p2.sun) return <g key={a.who}>{placed}</g>;
    // Phase 2: a composed place casts the sun's shadow of everybody standing on the floor (light2d.tsx), and water
    // a reflection of whoever stands on its bank (water.tsx); the body is the same drawing, flattened or mirrored
    const wet = p2.regions.length ? actorCut(p2.regions, a, g) : null;
    const seen = a.variant !== "none" && a.variant !== "hidden" && a.variant !== "eyes";
    const shadow = p2.sun && !pl.shades && !style.bare && seen && a.layer === "floor" && !a.lift && !wet?.region ? <CastShadow foot={{ x: a.x, y: a.y }} sun={p2.sun} footW={(a.thingPx ? a.thingPx * 0.22 : 90 * a.scale)}>{body}</CastShadow> : null;
    const bank = seen && !wet?.region ? p2.regions.find((r) => r.place !== "all" && !r.container && a.x > r.x0 && a.x < r.x1 && a.y <= r.y0 + 12 && a.y >= r.y0 - 160) : undefined;
    const inWater = pl.glass.get("water"), seenIn = bank && inWater ? glassBody(a, inWater) : null, body2 = inWater ? seenIn : body;
    const mirror = bank && body2 ? <Reflection uid={`${uid}rf${a.who}`} axis={a.y} frame={g} clipD={reflectionClip(bank, g)} tint={bank.palette.tint} {...(inWater && a.at ? { squash: Math.min(1, Math.max(0.4, (H - 70 - a.y) / Math.max(200, a.at.r - a.at.head.y))), length: 900, opacity: 0.72 } : {})}>{body2}</Reflection> : null;
    return <g key={a.who}>{shadow}{mirror}{tuned(a, placed)}{ridersLegs(a, pose)}</g>;
  };
  // ───── shadows and reflections of the story (shades.ts) ─────
  const outside = p2.place ? p2.place.outdoor : plan.place === "outdoor", fps0 = timeline.fps || 30;
  const shadeLayer = (() => {
    if (!pl.shades || p2.travel) return null;
    const cast = shadeCast(layout.placed, !outside), op = style.hardCut ? 0.78 : 0.6, soft = style.hardCut ? 0 : 2.5, by = new Map(pl.shades.filter((s) => s.who).map((s) => [s.who!, s]));
    const one = (key: string, a: ActorNow, s: (typeof pl.shades)[number] | undefined, i: number, n: number, owned: boolean) => {
      // the first of two is honest: it is the second that does what it likes
      const act = shadeAct(s && (n < 2 || i === 1) ? s.does : "follow", s?.age ?? 0, fps0, a.pose), own = s && (n < 2 || i === 1) && s.does !== "follow" && s.does !== "grow" && s.does !== "turn", b = { ...a, ...(s?.like && (n < 2 || i === 1) ? { who: s.like } : {}), face: (a.face * act.turn) as 1 | -1 }, body = drawCopy(b, own ? act.pose : undefined);
      if (cast.wall) { const d = wallSide(cast, a.x, i, n), step = WALL_SHADE.dx * (i ? 1.6 : 1), far = d > 0 ? W - 90 : 90, to = owned ? (d > 0 ? Math.min(far, a.x + step) : Math.max(far, a.x - step)) + d * act.dx : a.x + act.dx; return <WallShade key={key} x={a.x} y={(FLOOR + 370)} to={to} foot={WALL_SHADE.foot} k={WALL_SHADE.k * act.k} from={owned && act.dx < 30 && a.y > FLOOR + 200 ? a : undefined} opacity={op * 0.85} soft={soft}>{body}</WallShade>; }
      const { sx, sy } = shadeSlope(cast, a.x, i, n, a.y, a.at ? -a.at.top.y : undefined); return <GroundShade key={key} x={a.x} y={a.y - 6} to={a.x + act.dx * Math.sign(sx)} sx={sx} sy={sy} k={act.k} opacity={op} soft={soft}>{body}</GroundShade>;
    };
    const stands = shadeCasters(actors, cast.wall);
    const free = pl.shades.filter((s) => !s.who), model = stands[0] ?? actors.find((a) => !a.thingPx);
    return <g>{stands.flatMap((a) => { const s = by.get(a.who), n = s?.n ?? 1; return Array.from({ length: n }, (_, i) => one(`sh${a.who}${i}`, a, s, i, n, true)); })}
      {/* nobody's: it stands where nobody does */}
      {model ? free.map((s, i) => { const who = s.like ?? chars[0]?.id ?? model.who, x = s.x ?? shadeFree(stands); return one(`shx${i}`, { ...model, who, x, y: (FLOOR + 370), spot: "center", pose: POSES.stand, held: null, face: x > 540 ? -1 : 1, layer: "floor" } as ActorNow, { ...s, does: s.does === "follow" ? "still" : s.does }, 0, 1, false); }) : null}</g>;
  })();
  /** somebody as a glass shows them: turned to face themselves, as old and in the mood the story says; null when the glass is empty */
  function glassBody(a: ActorNow, q: GlassNow): React.ReactNode {
    if (q.shows === "nobody") return null; const own = q.does && q.does !== "follow" ? shadeAct(q.does, q.since, fps0, a.pose) : null;
    return drawCopy({ ...a, who: q.shows === "true" || q.shows === "back" ? a.who : q.shows, ...(q.mood ? { mood: q.mood } : {}), ...(q.age ? { marks: [...(a.marks ?? []), q.age] } : {}) } as ActorNow, own?.pose);
  }
  /** the glass of a thing or a piece, at (gx, gy) = the middle of its foot, turned and moved with it */
  const glassOver = (id: string, th: Thing | undefined, pane: Pane | null, gx: number): React.ReactNode => {
    const mirror = isMirror(th), now = pl.glass.get(id); if (!pane || !(mirror || (now && (!th || isScreen(th))))) return null;
    if (now?.shows === "back") { const b = paneBack(pane); return style.paint ? restyle(b, style.paint, ctx, `gb${id}`) : b; }
    const small = pane.ry < 150, who = inGlass(now, mirror, before(actors, gx + pane.cx, small));
    const seen = who.map(({ a, as }, i) => {
      const body = glassBody({ ...a, face: -a.face as 1 | -1 }, now ? { ...now, shows: as } : { in: id, shows: as, since: 0 }); if (!a.at || !body) return null;
      // a small screen holds a face; a tall glass holds all of them, their feet on its floor
      const r = a.at.r, k = small ? (pane.ry * 0.62) / r : (pane.ry * 1.72) / Math.max(420 * a.scale, -a.at.box.t), side = who.length > 1 ? (a.x === Math.min(...who.map((q) => q.a.x)) ? -1 : 1) * pane.rx * 0.4 : small ? 0 : clamp((a.x - gx - pane.cx) * 0.3, -pane.rx * 0.3, pane.rx * 0.3);
      const [px, py, qx, qy] = small ? [a.x - a.at.head.x, a.y + a.at.head.y, pane.cx + side, pane.cy + pane.ry * 0.16] : [a.x, a.y, pane.cx + side, pane.cy + pane.ry * 0.9];
      return <g key={i} transform={`translate(${qx.toFixed(1)} ${qy.toFixed(1)}) scale(${k.toFixed(3)}) translate(${(-px).toFixed(1)} ${(-py).toFixed(1)})`}>{body}</g>;
    });
    return <GlassView pane={pane} kind={mirror ? "mirror" : "screen"} dark={dark || pl.blackout > 0.3} uid={`${uid}gl${id}`}>{seen.some(Boolean) ? seen : null}</GlassView>;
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
    const ring = (k: number, o: number) => <ellipse cx={x} cy={y + 4} rx={w * k} ry={w * k * 0.16} fill="none" stroke={skey === "flat" ? "#ffffff" : "#1f3aa0"} strokeWidth={skey === "flat" ? 5 : 3.5} opacity={o} />;
    const grow = (f % 40) / 40;
    return (
      <g>
        <ellipse cx={x} cy={y + 6} rx={w} ry={w * 0.2} fill="#6fb7e6" opacity={skey === "doodle" ? 0.55 : 0.7} style={skey === "doodle" ? { mixBlendMode: "multiply" } : undefined} />
        <path d={wave} fill="none" stroke={skey === "flat" ? "#1d1b2e" : "#1f3aa0"} strokeWidth={skey === "flat" ? 5 : 4} strokeLinecap="round" />
        {ring(1 + grow * 0.5, 0.8 * (1 - grow))}
      </g>
    );
  };
  // a piece that has been knocked over lies where it fell, turned about the foot of its far side
  const toppled = (p: PP["p"]) => {
    // a piece taking off rises, drifts and tilts about its middle; whoever rides it is drawn inside it
    const l = pl.act.lifted[p.id];
    if (l) return `translate(${l.dx.toFixed(1)} ${(-l.dy).toFixed(1)}) rotate(${l.rot.toFixed(2)} ${p.x + p.w / 2} ${FLOOR + BASE - 160})`;
    const t = pl.act.topple[p.id]; if (!t) return p.def.row === "floor" || p.kind === "thing" ? looseTransform(sp, p2.sec, p, FLOOR + BASE - 30) : undefined; if (p.kind === "thing" && (things.get(p.thing ?? "")?.parts.length ?? 0) >= 3) return undefined; const base = FLOOR + BASE - 30, px = t.angle > 0 ? p.x + p.w * 0.8 : p.x + p.w * 0.2; return `translate(${t.slide} 0) rotate(${t.angle} ${px} ${base})`; };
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
      // a rickshaw by the road is the one the style draws elsewhere (its kit piece), not a library prop of other colours
      const own = /rickshaw|রিকশা/i.test(`${th.id} ${th.what}`) && !/auto|cng|toy|অটো/i.test(th.what) ? style.place?.piece?.("rickshaw", frame, ctx.dark) : undefined;
      if (own !== undefined) return <g key={p.id} transform={`translate(${p.x + p.w / 2} ${FLOOR + BASE - 30}) scale(1.2) translate(-246 -220)`}>{own}</g>;
      const plan = propOf(th, p.id);
      if (plan) return <g key={p.id} transform={`translate(${p.x + p.w / 2} ${FLOOR + BASE - 30})`}>{propArt(plan, pieceScale(plan, th), p.id)}{glassOver(p.thing!, th, paneOf(th, plan, pieceScale(plan, th)), p.x + p.w / 2)}</g>;
      // a kit creature standing in the set (a cow in the yard, a crow on the wall) idles in its own rest gait
      const cp = th.creature ? creaturesOf()?.creaturePlanOfThing(th, timeline.template, crCtx) ?? null : null;
      const rc = th.creature ? recipeFor(timeline, th.id) : undefined;
      if (rc) return <g key={p.id} transform={`translate(${p.x + p.w / 2} ${FLOOR + BASE - 30})`}><style.Actor d={{ char: DEFAULT_CHAR(th.id), now: poseNow(rc, px / bodyOf(rc).H, acting("idle", "stand"), { sec: g / (timeline.fps || 30) + p.id.length }) } as ActorDraw} /></g>;
      if (cp) { const k = Kit.creatureScaleFor(cp, px); return <Kit.CreatureDraw key={p.id} plan={cp} frame={g} fps={timeline.fps || 30} gait={Kit.creatureGaitNow(cp, { asked: th.creature?.gait })} phase={(p.id.length * 0.137) % 1} x={p.x + p.w / 2} y={FLOOR + BASE - 30} scale={k} style={timeline.template} lw={Math.max(2, Math.min(8, 4 / Math.max(0.15, k)))} uid={`${uid}cp${p.id}`} />; }
      return <g key={p.id} transform={`translate(${p.x + p.w / 2} ${FLOOR + BASE - 30})`}><ThingView thing={th} medium={style.thing} px={px} f={g} />{glassOver(p.thing!, th, paneOf(th, null, px / 100), p.x + p.w / 2)}</g>;
    }
    const C = ART[p.kind]?.[part];
    if (!C) return null;
    // the piece says what is there; the art style draws each of its shapes in its own hand, and may lean it
    const own = style.place?.piece?.(p.kind, frame, ctx.dark), drawn = own !== undefined ? own : style.paint ? restyle(style.bare ? handDown(<C {...pp} />) : <C {...pp} />, style.paint, ctx, p.id + part) : <C {...pp} />;
    const lean = style.tilt && p.def.row === "back" && !p.def.spots ? ` rotate(${style.tilt(i)} ${p.w / 2} ${BASE})` : "";
    // what the TV shows: the story's own picture on the glass
    const show = p.kind === "tv" && part === "Back" && (pp.st.on ?? 0) > 0.5 ? <g><clipPath id={`${uid}scr${p.id}`}><rect x={14} y={-696} width={332} height={192} rx={6} /></clipPath><g clipPath={`url(#${uid}scr${p.id})`}><g transform="translate(180 -504)"><ThingView thing={(p.thing && things.get(p.thing)) || TV_SHOW} medium={style.thing} px={334} f={g} shadow={false} /></g><path d="M40 -696 h70 l-90 192 h-70 Z" fill="#ffffff" opacity={0.12} /></g></g> : null;
    return <g key={p.id + part} transform={(p.flip ? `translate(${p.x + p.w} ${FLOOR}) scale(-1 1)` : `translate(${p.x} ${FLOOR})`) + lean}>{drawn}{show ?? (p.kind === "tv" && part === "Back" ? glassOver(p.id, undefined, { cx: 180, cy: -600, rx: 164, ry: 94, round: false }, p.x) : null)}</g>;
  };
  const lowBack = (l: Loose) => !!l.rest && !l.back && l.y < FLOOR + 300;
  /** a thing nobody holds: in the air, on the ground, on a table or on the wall */
  const lying = (l0: Loose) => { if (!l0.ring) return resting(l0);
              // it rings: it jumps about where it lies, in bursts, with a blue light round it
              const on = g % 40 < 26 ? 1 : 0, j = Math.sin(g * 2.6) * on, cy = l0.y - l0.lift - (l0.lift > 4 ? 46 : 8), k = on ? 0.75 + 0.25 * Math.sin(g * 0.9) : 0.4;
              return <g key={l0.id}><g fill="#5fc8ff"><ellipse cx={l0.x} cy={cy} rx={150} ry={l0.lift > 4 ? 120 : 74} opacity={0.16 * k} /><ellipse cx={l0.x} cy={cy} rx={104} ry={l0.lift > 4 ? 84 : 48} opacity={0.24 * k} /></g>{resting({ ...l0, x: l0.x + j * 5, y: l0.y - Math.abs(j) * 5, rot: l0.rot + j * 5 })}
                {on ? <g fill="none" stroke="#bfeaff" strokeWidth={5} strokeLinecap="round" opacity={0.9}>{[-1, 1].map((s) => [58, 80].map((r) => <path key={`${s}${r}`} d={`M${l0.x + s * r} ${cy - r * 0.42}Q${l0.x + s * r * 1.24} ${cy} ${l0.x + s * r} ${cy + r * 0.42}`} />))}</g> : null}</g>; };
  const resting = (l0: Loose) => { const th = things.get(l0.id); if (!th) return null; const boat = /\bboat\b|নৌকা|dinghy|raft/i.test(`${th.id} ${th.what}`), px = muralPx(th, l0) ?? (boat ? 560 : isMirror(th) && (th.height ?? 0) > 0.6 ? mirrorPx(th.height!) : style.bare ? Math.min(l0.back ? 420 : 260, Math.max(84, (th.height ?? 0.3) * 400)) : Math.min(l0.back ? 420 : 260, Math.max(92, (th.height ?? 0.3) * 540)));
              // a boat rides on a flood, its hull a little under
              const flood = boat && !l0.lift ? actorCut(p2.regions, { x: l0.x, y: l0.y, scale: 1.2 }, g) : null, l = flood ? { ...l0, lift: Math.max(0, l0.y - flood.lineY - 46), rot: l0.rot + Math.sin(g / 24) * 1.6 } : l0;
              const plan = propOf(th);
              if (style.spill && Math.abs(Math.sin((l.rot * Math.PI) / 180)) > 0.85 && l.lift < 12 && /\b(?:cup|mug|glass of|(?:tea|water|drinking) glass|glass$)\b|কাপ|গ্লাস/i.test(`${th.id} ${th.what}`) && !/bulb|lamp|বাতি/i.test(`${th.id} ${th.what}`)) return <g key={l.id} transform={`translate(${l.x} ${l.y - l.lift})`}>{style.spill.lies(px, th.parts?.[0]?.color ?? "#f4efe2", Math.sin((l.rot * Math.PI) / 180) > 0 ? 1 : -1)}</g>;
              // turned on its side it rests on that side: lowered (or raised) from its middle to whatever is lowest now
              const b0 = plan ? null : thingBounds(th.parts), k0 = plan ? (px * 0.94) / Math.max(1, plan.w, plan.h) : px / 100, tw = plan ? plan.w * k0 : (b0!.x1 - b0!.x0) * k0, tall = plan ? plan.h * k0 : (100 - b0!.y0) * k0, ra = (l.rot * Math.PI) / 180, sink = tall / 2 - (Math.abs(tall * Math.cos(ra)) + Math.abs(tw * Math.sin(ra))) / 2;
              const slab = style.phone && /\bphone\b|mobile|smart ?phone|ফোন|মোবাইল/i.test(`${th.id} ${th.what}`) && !/telephone|টেলিফোন|receiver of|land ?line/i.test(`${th.id} ${th.what}`) ? style.phone(!!l.ring, g, `${uid}ph${l.id}`) : null;
              if (slab) return l.lift > 4 || Math.abs(l.rot) > 20 ? <g key={l.id} transform={`translate(${l.x} ${l.y - l.lift}) rotate(${l.rot - (l.lift > 4 ? 7 : 0)} 0 -46)`}>{slab}</g> : <g key={l.id} transform={`translate(${l.x} ${l.y - 4}) scale(1.25 0.62)`}><ellipse cx={4} cy={10} rx={58} ry={34} fill="#120608" opacity={0.4} /><g transform={`rotate(${74 + l.rot}) translate(0 46)`}>{slab}</g></g>;
              // a cup that falls is the cup that was held; a phone, a letter or a photo left on the ground lies flat on it, with its shade
              if (style.spill?.up && /\bcup\b|কাপ/i.test(`${th.id} ${th.what}`)) return <g key={l.id} transform={`translate(${l.x} ${l.y - l.lift + sink}) rotate(${l.rot} 0 ${-px * 0.4})`}>{style.spill.up(px)}</g>;
              if (style.bare && (!l.back || (l as { under?: boolean }).under) && l.lift < 4 && Math.abs(l.rot) < 20 && /\b(?:phone|mobile|smartphone|letter|photo|picture|note|envelope|card|ticket)\b|ফোন|চিঠি|ছবি/i.test(`${th.id} ${th.what}`)) return <g key={l.id} transform={`translate(${l.x} ${l.y - 4}) scale(1.25 0.6)`}><ellipse cx={4} cy={9} rx={tall * 0.56} ry={tw * 0.62} fill="#2a1a10" opacity={style.hardCut ? 0.95 : 0.28} /><g transform={`rotate(${76 + l.rot} 0 0) translate(0 ${tall / 2})`}>{plan ? propArt(plan, k0, `l${l.id}`, { noUnder: true }) : <ThingView thing={th} medium={style.thing} px={px} f={g} shadow={false} />}</g></g>;
              return <g key={l.id} opacity={style.nightRoom && th.id === "cobweb" ? 0.45 : undefined}>{l.back || style.bare ? null : <ellipse cx={l.x} cy={l.y + 6} rx={px * 0.34 * Math.max(0.4, 1 - l.lift / 700)} ry={12} fill="#000" opacity={0.2} />}<g transform={`translate(${l.x} ${l.y - l.lift + sink}) rotate(${l.rot} 0 ${-tall / 2})`}>{plan ? propArt(plan, k0, `l${l.id}`, { noUnder: true }) : <ThingView thing={th} medium={style.thing} px={px} f={g} shadow={false} />}{glassOver(l.id, th, paneOf(th, plan, k0), l.x)}</g></g>; };
  /** what was in a cup, on its way from the hand that drops it to the shirt it stains */
  const splash = (() => {
    if (!style.spill) return null; const w = shot.wears?.find((q) => q.kind === "stain" && q.on !== false), d = w && shot.actions?.filter((q) => q.kind === "drop" && q.t <= w.t + 0.02).pop(); if (!w || !d) return null;
    const k = ((pl.shotT - d.t) * durationInFrames + 5) / Math.max(8, (w.t - d.t) * durationInFrames + 5), a = actors.find((q) => q.who === d.who), b = actors.find((q) => q.who === w.who); if (k <= 0 || k >= 1.4 || !a || !b) return null;
    return style.spill.arc(pointOf(a, "haN"), b.at ? { x: b.x + b.at.chest.x, y: b.y + b.at.chest.y } : pointOf(b, "chest"), k);
  })();
  /** the limb somebody sits on: the kit's tree has none of its own to sit on */
  const limb = (p: PP["p"]) => {
    const x0 = p.x + p.w / 2, x1 = p.flip ? p.x + p.w - BRANCH.dx : p.x + BRANCH.dx, d = Math.sign(x1 - x0) || 1, y = FLOOR + BRANCH.dy + 8, end = x1 + d * 290;
    const art = <g><path d={`M${x0} ${y + 74} Q${x0 + d * 60} ${y + 26} ${x1} ${y + 4} L${end} ${y - 16} L${end} ${y - 4} L${x1} ${y + 30} Q${x0 + d * 70} ${y + 62} ${x0} ${y + 128} Z`} fill="#7d5235" stroke="#1d1b2e" strokeWidth={6} strokeLinejoin="round" /><ellipse cx={end} cy={y - 22} rx={46} ry={26} fill="#5fa653" stroke="#1d1b2e" strokeWidth={6} /></g>;
    return style.paint ? restyle(art, style.paint, ctx, `${p.id}limb`) : art;
  };
  /** a chair as broad as whoever sits on it: a stout man on a narrow one hides it whole and seems to sit on air */
  const broad = (p: PP["p"]) => { if (p.kind !== "chair" || !style.nightRoom) return undefined; const a = actors.find((q) => q.spot === `${p.id}.sit` && !q.walking && q.at), k = a ? clamp((a.at!.half * 3.2) / p.w, 1, 2.2) : 1; return k > 1.02 ? `translate(${(p.x + p.w / 2) * (1 - k)} 0) scale(${k} 1)` : undefined; };
  const row = (r: string) => pps.filter((pp) => pp.p.def.row === r && !replaced?.has(pp.p.id));

  // marks and words laid over the picture keep off every face (screenfit.ts, shared with scripts/check-overlap.ts)
  const faceBoxes = sf.faces, calm = page ? faceBoxes : sf.still ?? faceBoxes;
  const emoteFaces = actors.filter((a) => a.emote).map((a) => ({ a, f: sf.faceOf(a) }));
  // speech: the bubble goes where it covers nobody's face (nor an emote mark)
  let bubble: React.ReactNode = null;
  let bubbleBox: Rect | null = null;
  const line = scene.voiceover.trim(), said = style.sheet ? style.sheet(line, frame / Math.max(1, (scene.audioDurationSec || durationInFrames / timeline.fps) * timeline.fps)) : line;
  // the bubble goes once the line has been said
  const fade = bubbleFade(scene.audioDurationSec, frame, timeline.fps);
  if (speaker && said && !board && fade > 0) {
    // a day-in-the-life time stamp (A18) owns the top of the frame: the bubble starts below its pill
    const spot0 = emoteFaces.map(({ a, f }) => emoteSpot(f, a.face, faceBoxes).box).concat(thingBoxes(timeline, sf));
    const live = faceBoxes.find((f) => f.who === speaker.who), best = bubbleSpot(said, speaker, calm.filter((f) => f.x > -f.r && f.x < W + f.r), stampOn(shot) ? 310 : 60, spot0, 800, heldSpot(timeline, scene, index, durationInFrames, from, style, said, sf, quality));
    bubbleBox = best.box;
    const { bw, zoom } = best, hx = live && best.me ? live.x : best.hx;
    const pop = easeBack(clamp((frame - 2) / 9));
    bubble = (
      <div style={{ position: "absolute", left: best.x, top: best.y, width: bw, transform: `scale(${pop * zoom})`, transformOrigin: `${clamp(hx - best.x, 0, bw)}px ${best.down ? "100%" : "0%"}`, opacity: clamp(frame / 3) * fade }}>
        <style.Bubble text={said} tailX={clamp(hx - best.x, 70, bw - 70)} tailDown={best.down} width={bw} pop={pop} who={timeline.characters.find((c) => c.id === speaker.who)?.name} said={frame / Math.max(1, (scene.audioDurationSec || durationInFrames / timeline.fps) * timeline.fps)} tick={frame} tip={best.me ? { x: hx - best.x, y: Math.max(0, best.down ? best.me.y - best.me.r * 0.9 - best.box.y1 : best.box.y0 - best.me.y - best.me.r * 0.9) / zoom } : undefined} />
      </div>
    );
  }
  // an emote mark stays in the frame, and off the bubble and other faces
  const emotes = emoteFaces.map(({ a, f }) => ({ a, at: emoteSpot(f, a.face, faceBoxes, bubbleBox ? [bubbleBox] : []) }));
  const overBoxes: Rect[] = [...(bubbleBox ? [bubbleBox] : []), ...emotes.map((e) => e.at.box)];

  // light, energy and weather: anchored where people and things are on screen now
  const anchorIn = (p: Play, id: string | undefined, raw?: boolean): Anchor => {
    if (!id) return CENTRE;
    if (id === "sky") return SKY();
    const at = placeOf(p, id, style.head);
    if (!at) return CENTRE;
    // (another frame's play is in stage px: it goes through this frame's camera, at the depth of whoever is meant)
    const put = raw && lf ? (q: Pt) => lf.toScreen(q, id) : toScreen, sc = (q?: Pt) => (q ? put(q) : undefined);
    return { ...put(at.c), r: at.r * (raw && lf ? lf.kAt(at.c, id) : v.s), kind: at.kind, hand: sc(at.hand), pocket: sc(at.pocket), head: sc(at.head), top: sc(at.top), base: sc(at.base), face: at.face };
  };
  // a trail follows where its thing has just been (seen through this frame's camera)
  const trailOf = (id: string | undefined): Pt[] => {
    if (!id) return [];
    const pts: Pt[] = [];
    for (let k = 7; k >= 1; k--) { const f = frame - k * 2; if (f < 0) continue; const at = anchorIn(playScene(timeline, scene, index, f, durationInFrames, from), id, true); if (at.kind !== "none") pts.push(at.kind === "actor" ? { x: at.x, y: at.y } : at); }
    const now = anchorIn(pl, id);
    return now.kind === "none" ? pts : [...pts, { x: now.x, y: now.y }];
  };
  // words on screen push the spoken caption down to the bottom of the picture
  const highCard = !!style.hardCut || /^(?:notebookDoodle|nakshiKantha|rubberHose|retro3d|clay)$/.test(timeline.template ?? "");
  const titled = !!shot.title && frame >= shot.title.t * durationInFrames;
  // a kinetic type track (A-5) is the line's words on screen: the one-word caption would say them twice
  // …and a caption overlay (A11) sits in the same bottom band: the one-word caption would be drawn across it
  const captioned = (!speaker || board) && !(shot.type && !(shot as { show?: unknown }).show) && !captionOverlay(shot);
  // the caption's band is the first one clear of every face (a small creature, somebody fallen, a low wide)
  const capTop = captioned ? captionTop(calm, board || (titled && !(highCard && /^(?:nakshiKantha|rubberHose|retro3d|clay)$/.test(timeline.template ?? ""))), emotes.map((e) => e.at.box), page && page.crown !== null ? page.crown : phraseCrown(timeline, scene, index, frame, durationInFrames, from, style.head, sf.crown)) : CAPTION_TOP;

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
  // outdoors the sky is painted dark already: people and ground take a lighter share, or no face can be read
  const outNight = plan.place === "outdoor" && nm.mode === "dark" ? (p2.place ? 0.3 : 0.6) : 1;
  const lightsIn = (n: React.ReactNode) => (lf && !style.World ? <g transform={lensKit().planeOf(lf.cam, W / 2, FLOOR + 222, 30)}>{wrap(setT, n)}</g> : wrap(setT, n));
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
  // writing and painting in the world (item 14): a surface is a set piece, somebody's hand, the floor or a wall,
  // found on screen through this frame's camera; MadeLayer draws its own board or paper for a surface it is not given
  const surfaceOf = (on: string): SurfaceBox | null => {
    const id = on.toLowerCase();
    const p = layout.placed.find((q) => q.id === id) ?? layout.placed.find((q) => q.thing === id);
    const m = p && pl.layout.marks[p.id];
    if (p && m) {
      const ks = (m as { px?: number }).px ?? v.s, w = Math.min(clamp(p.w * 0.82, 220, 900) * ks, 900), h = w * 0.5, c = toScreen({ x: m.x, y: m.y });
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
    if (id === "floor" || id === "ground") return onScreen(sfs.toScreen({ x: W / 2, y: FLOOR + 250 }), 760 * sfs.v.s, 0.56);
    if (id === "wall" && plan.place !== "outdoor") return onScreen(sfs.toScreen({ x: W / 2, y: FLOOR - 560 }, 37), 760 * sfs.v.s, 0.64);
    return null;
  };
  // ───── Phase 2, drawn ─────
  // the camera's centre off the stage centre (stage px): a composed place's far layers move less than the set
  const pan = { x: (W / 2 - v.tx) / v.s - W / 2, y: (H / 2 - v.ty) / v.s - H / 2 };
  /** a drawing of the stage in the style's own hand, when it has one for rides */
  const byHand = (n: React.ReactNode, key: string) => (style.place?.ride ? restyle(handDown(n), style.place.ride, ctx, key) : n);
  /** a style whose material is not paint (thread) also draws the effects, the water and the marks itself */
  const Marks = style.Marks ?? ComicLayer;
  const inHand = (n: React.ReactNode, key: string) => (style.paint?.tree ? style.paint.tree(n, ctx, key) : n);
  const tr = p2.travel, trNow = p2.travelNow, inside = !!tr && (tr.view === "window" || tr.carrier === "plane");
  const trLook = style.place?.roadItem ? { ...travelLookFor(timeline.template), item: style.place.roadItem } : travelLookFor(timeline.template);
  // a style that draws a dark room itself: behind the people, lit by the bulb that hangs there (unless it is switched off)
  const ownRoom = room && dark && !tr ? style.nightRoom : undefined, bulb = ownRoom && !(pl.blackout > 0.02) ? p2.place?.layers.flatMap((l) => l.items).find((q) => /^(?:bulb_|tube_light|hanging_lamp|pendant)/.test(q.part)) : undefined;
  const placeBack = p2.place && !tr ? <PlaceLayer weather={style.bare ? shot.weather : undefined} plan={p2.place} frame={g} part="back" style={timeline.template} pan={pan} hour={pl.timeOfDay} weatherK={shot.weather ? pl.weatherIntensity : undefined} setT={setT} worldT={worldT} ownLight={false} uid={`${uid}pl`} /> : null;
  const placeFront = p2.place && !tr ? <PlaceLayer weather={style.bare ? shot.weather : undefined} plan={p2.place} frame={g} part="front" style={timeline.template} pan={pan} hour={pl.timeOfDay} weatherK={shot.weather ? pl.weatherIntensity : undefined} ownLight={false} uid={`${uid}pf`} /> : null;
  const rainy = /rain|storm/.test(shot.weather ?? "");
  const open = p2.regions.find((r) => !r.container) ?? p2.regions[0];
  const water = p2.regions.length ? inHand(<>
    <WaterBody regions={p2.regions} frame={g} uid={`${uid}wa`} style={skey} rain={rainy ? pl.weatherIntensity : 0} seed={pl.seed} dark={ownDark} />
    {open && shot.water?.floats?.length ? <Floaters uid={`${uid}fl`} region={open} items={shot.water.floats} frame={g} shotT={pl.shotT} seed={pl.seed} style={skey} dark={ownDark} /> : null}
  </>, "water") : null;
  /** the style's own rain, snow or wind; undefined: drawn as designed */
  const ownWeather = shot.weather ? style.weather?.(/* (no more lightning in a storm that is nearly over) */ shot.weather === "storm" && pl.weatherIntensity < 0.6 ? "rain" : shot.weather, frame + from, (shot.set ?? 0) + 1, weatherIntensityOn(shot) ? pl.weatherIntensity : 1, { seed: pl.seed, frame }) : undefined;
  const wetGround = p2.place?.outdoor && rainy && style.splashes && !p2.regions.length ? <g>{style.splashes(frame + from, pl.seed, weatherIntensityOn(shot) ? pl.weatherIntensity : 1)}</g> : p2.place?.outdoor && rainy && !style.bare && !p2.regions.some((r) => r.place === "all") ? <WetGround y0={FLOOR} frame={g} uid={`${uid}wg`} strength={0.4 + 0.5 * pl.weatherIntensity} seed={pl.seed} /> : null;
  // crowds: the people behind the front row are drawn before it, the rest after it; they keep out of the named actors' way
  // the people behind the leads go out of focus as the camera closes in, so a medium or a close-up stays readable
  const crowdSoft = Math.max(0, Math.min(1, (v.s - 1.35) / 1.0));
  const crowdIn = (z: [number, number], n: number) => (shot.crowds?.length && !block?.formations?.length ? <CrowdLayer Card={style.Card} sew={style.paint?.tree ? inHand : undefined} soft={crowdSoft} crowds={shot.crowds} layout={layout} frame={frame} dur={durationInFrames} fps={timeline.fps} seed={pl.seed} style={timeline.template} dark={ownDark} zoom={v.s} contacts={crowdContacts(sp)} avoid={actorBoxes(sp.actors, layout.spots)} pointOf={(id) => placeOf(sp, id, style.head)?.c ?? null} surfaces={shot.surfaces} backdrop={plan.backdrop} zRange={z} uid={`${uid}cr${n}`} /> : null);
  const benches = shot.surfaces?.length && !shot.crowds?.length ? <>{inHand(<SurfaceLayer surfaces={shot.surfaces.map(placeDecl)} style={crowdStyleOf(timeline.template)} dark={ownDark} />, "surfaces")}</> : null;
  const paths = inHand((shot.paths ?? []).map((sp, i) => <PathPropView key={`pp${i}`} spec={sp} t={pl.shotT} durSec={p2.sec} seed={pl.seed} look={trLook} light={dark ? "night" : plan.light === "evening" ? "evening" : "day"} groundY={FLOOR + 300} />), "paths");
  // the shot's own light: a window's or a jali's pattern on the floor, a leak, the weather at the window, a horror light
  const lit = shot.lighting, Dark = (style.dipped ?? Blackout) as typeof Blackout;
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
      nodes.push(<ShotEvents key="ev" shot={shot} layout={layout} t={pl.shotT} sec={p2.sec} frame={g} seed={pl.seed} layer="set" uid={`${uid}es`} paint={style.paint} dark={ownDark} penUid={uid} pieceArt={pieceArt} wet={drowned} />);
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
        to = word === "night" && style.nightfall ? style.nightfall(g, `${uid}nf`) : <TransformDressing to={word} frame={g} seed={pl.seed} uid={`${uid}td`} paint={style.paint} dark={ownDark} penUid={uid} />;
      }
      if (to) nodes.push(<TransformView key="tf" soft={style.bare} now={tf} uid={`${uid}tv`} from={<g />} to={to} />);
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
  const Labels = overlaysOf(), ovSpecs = shotOverlays(shot, overlayDataOf(pl.staging ?? undefined));
  const ovAnchors = (screen: boolean): Record<string, { x: number; y: number }> => {
    const out: Record<string, { x: number; y: number }> = {};
    const at = (p: { x: number; y: number }) => (screen ? toScreen(p) : p), layout = screen ? pl.layout : sp.layout, actors = screen ? pl.actors : sp.actors;
    for (const [id, m] of Object.entries(layout.marks)) out[id] = at({ x: m.x, y: m.y });
    for (const p of layout.placed) if (p.thing && layout.marks[p.id]) out[p.thing] = at(layout.marks[p.id]);
    for (const a of actors) { out[a.who] = at(pointOf(a, "chest")); out[`${a.who}.head`] = at(headOf(a)); out[`${a.who}.hand`] = at(pointOf(a, "haN")); out[`${a.who}.feet`] = at({ x: a.x, y: a.y }); }
    return out;
  };
  const ovT = clamp(frame / Math.max(1, durationInFrames)), ovSec = durationInFrames / (timeline.fps || 30);
  const ovLang = timeline.language === "en" ? "en" : "bn";
  const ovCarry = ovSpecs.length ? carryInto(pl.staging ?? undefined, index) : {};
  /** water, waves, fire, dust of the shot's world, each point through this frame's camera, in the style's own hand or the plain one */
  const block = (shot as { world?: unknown }).world ? lensKit().worldOf(shot) : undefined, worldMatter = (() => {
    if (!block) return null; const kit = lensKit(), off = (sfs.pl as Worldly).off, page = !!block.arena && lf?.cam.kind !== "lens", to = (p0: Parameters<typeof kit.project>[1], p = page ? kit.onPage(p0) : p0) => kit.project(lf ? lf.cam : { kind: "crop", s: 1, tx: 0, ty: 0 }, off ? [p[0] - off[0] * kit.METRE, p[1] - off[1] * kit.METRE, p[2]] : p), pal: string[] = [];
    // what there is to stand on in the deep or the dark: a sea bed, a rock; in open water and in space nothing
    const lies = block.place ? block.place.ground : block.surfaces?.find((q) => /^(?:flat|slope|steps|dunes|deck)$/.test(q.kind))?.mat, ground = lies && !/^(?:none|water|cloud)$/.test(lies) ? lies : undefined;
    // the very moment the people were placed by (carry.ts)
    const now0 = (sfs.pl as Worldly).world ?? kit.worldAt(block, { sec: frame / (timeline.fps || 30), dur: durationInFrames / (timeline.fps || 30), seed: pl.seed }), deep = lf?.cam.kind === "lens" && now0.medium.kind !== "water" && now0.border !== undefined && lf.cam.eye[1] < (now0.border - 0.2) * kit.METRE,
      // a lens that has gone down with somebody sees the deep from inside
      now = deep ? { ...now0, medium: { ...now0.medium, ...kit.MEDIUMS.water, kind: "water" as const } } : now0, layer = (l: "back" | "mid" | "front") => { const p = { now, layer: l, to, pal, q: quality, uid: `${uid}m${l[0]}`, ...(style.World ? { thin: true } : {}) }; return style.matter?.(p) ?? kit.matter(p); };
    // games and crowds in metres (sports/): each thing with its own distance before the lens
    const games = style.World ? null : gamesOf(block), many = games?.manyAt(block, { sec: frame / (timeline.fps || 30), dur: durationInFrames / (timeline.fps || 30), seed: pl.seed, q: quality, ground: now0.surfaces.find((q) => /^(?:steps|slope)$/.test(q.kind)), backdrop: plan.backdrop, cast: Object.values(now0.supports).map((q) => q.at) });
    const items = many ? games!.drawGame(block, many, { to, pen: style.place?.paint?.("mid"), Card: style.Card as never, dark: ownDark, uid: `${uid}ga`, hand: timeline.template === "notebookDoodle" ? "doodle" : "flat", yaw: lf?.cam.kind === "lens" ? lf.cam.yaw : 0 }, g) : [], reach = block.arena && games ? games.depthOfGame(block.arena) : 0;
    if (style.World) return { sky: null, ground, wet: false, items, reach, back: layer("back"), mid: layer("mid"), front: layer("front") };
    return { sky: now.medium.kind === "water" || now.medium.kind === "vacuum" ? style.deep?.(now.medium.kind, `${uid}ms`) ?? kit.surround({ now, layer: "back", to, pal, q: quality, uid: `${uid}ms` }) : null, ground, wet: now.medium.kind === "water", back: <>{layer("back")}{kit.holdsOf({ now, to, pen: style.place?.paint?.("mid"), dark: ownDark, uid, has: (w) => (timeline.things ?? []).some((q) => q.id === w || (w === "board" && /\b(?:surf|snow|skate)?board\b|\bskis?\b/i.test(q.what))) })}{kit.shadesOf({ now: (sfs.pl as Machined).machines?.length ? { ...now, supports: Object.fromEntries(Object.entries(now.supports).filter(([w]) => !(sfs.pl as Machined).machines!.some((n) => n.m.id === w) && !(sfs.pl as Machined).aboard?.some((a) => a.who === w))) } : now, to, uid, ...(style.projection === "page" ? { hatch: true } : {}) })}</>, mid: layer("mid"), front: layer("front"), items, reach };
  })();
  /** the machines of the shot through this frame's camera, in the style's own hand (world/kits) */
  const mach = sfs.pl as Machined, machTo = (p: [number, number, number]) => { const kit = lensKit(), off = (sfs.pl as Worldly).off; return kit.project(lf ? lf.cam : { kind: "crop", s: 1, tx: 0, ty: 0 }, off ? [p[0] - off[0] * kit.METRE, p[1] - off[1] * kit.METRE, p[2]] : p); };
  const gear = !style.World && mach.machines?.length ? lensKit().machineItems({ ms: mach.machines, to: machTo, pen: style.place?.paint?.("mid"), dark: ownDark, uid, night: dark, riders: (mach.aboard ?? []).filter((a) => actors.some((q) => q.who === a.who)) }) : undefined;
  /** a style without a lens: the back row with the machines among them, the farthest first, whoever is aboard between the parts of theirs */
  const inRow = () => [...gear!.items, ...actors.filter((a) => a.layer === "floor" && (gear!.riderZ[a.who] !== undefined || a.y < FLOOR + 300)).map((a) => ({ key: `a${a.who}`, z: gear!.riderZ[a.who] ?? -lensKit().roomAt(0, Math.max(FLOOR + 4, a.y))[2], node: drawActor(a) }))].sort((a, b) => b.z - a.z).map((q) => <React.Fragment key={q.key}>{q.node}</React.Fragment>);
  /** the deep or the dark round everything: no sky, no village, and without a ground nobody throws a shade on one. (A room keeps its walls) */
  /** players, ball and posts of a game share one ground: whoever stands nearer is before the rest */
  const onField = !gear && worldMatter?.reach ? () => [...worldMatter!.items.filter((q) => q.y >= FLOOR + 222), ...actors.filter((a) => a.layer === "floor").map((a) => ({ key: `a${a.who}`, y: a.y, node: drawActor(a) }))].sort((a, b) => a.y - b.y).map((q) => <React.Fragment key={q.key}>{q.node}</React.Fragment>) : null;
  const noAir = !!worldMatter?.sky && !(p2.place ? !p2.place.outdoor : room), afloat = noAir && !worldMatter?.ground;
  /** a planned set-up through a real lens (lens2d.tsx): every piece, body and thing on its own plane, the farthest from THIS camera first */
  const lensView = (q: NonNullable<typeof lf>) => {
    const inPiece = new Set(pps.map((x) => x.p.id)), all = pps.filter((x) => !replaced?.has(x.p.id)), back = pl.act.loose.length;
    // the listener's own back, dark before the lens
    const by = q.cut.near, rc = by ? recipeFor(timeline, by) : undefined, dark1 = rc ? lensKit().backOf(rc, g / (timeline.fps || 30)) : null;
    return lensKit().LensPicture({ shoulder: dark1, matter: worldMatter, things: gear, road: mach.road && q.cam.kind === "lens" ? lensKit().roadThrough({ cam: q.cam, tr: mach.road.tr, now: mach.road.now, t: pl.shotT, dur: p2.sec, sec: pl.shotT * p2.sec, seed: roadSeed(mach.road.tr, pl.seed, pl.staging?.seed), look: trLook, dark: ownDark, uid, pen: style.place?.paint, ride: { long: Math.max(...mach.machines!.map((n) => n.m.size[0])) / 2, wide: 1.2 },
        sky: style.place ? { foot: FLOOR, node: style.place.page({ outdoor: true } as PlacePlan, placeLight({ mods: { hour: mach.road.tr.light === "night" ? 22 : mach.road.tr.light === "evening" ? 18.2 : 12, weather: "clear" } } as PlacePlan), { uid, frame: g, outdoor: true }) } : undefined }) : undefined,
      lf: q, style, template: timeline.template, scene: index, uid, frame: g, dark: ownDark, cards: projectionOf(timeline.template) === "cards", place: p2.place, plan, hour: pl.timeOfDay, weather: shot.weather, weatherK: shot.weather ? pl.weatherIntensity : undefined, shell: <>{shell}{life}</>,
      pieces: all.map((x, i) => ({ p: x.p, back: <>{piece(x, "Back", i)}{actors.some((a) => a.spot === `${x.p.id}.branch` || a.from === `${x.p.id}.branch`) ? limb(x.p) : null}</>, over: piece(x, "Over", i), how: toppled(x.p) ?? broad(x.p) })),
      people: actors.map((a) => ({ a: inPiece.has(a.layer.replace(/^behind:/, "")) && a.layer.startsWith("behind:") ? { ...a, layer: "" } : a, node: drawActor(a) })),
      loose: back ? sp.act.loose.map((l) => ({ l, node: lying(l) })) : [],
      rest: [
        { key: "evb", y: FLOOR + 6, node: evs ? <ShotEvents shot={shot} layout={sp.layout} t={pl.shotT} sec={p2.sec} frame={g} seed={pl.seed} layer="back" uid={`${uid}eb`} paint={style.paint} dark={ownDark} penUid={uid} /> : null },
        { key: "p4", y: FLOOR + 222, node: phase4Set, over: true }, { key: "wet", y: FLOOR + 20, node: wetGround || water || benches ? <>{wetGround}{water}{benches}</> : null },
        { key: "cr0", y: FLOOR + 120, node: crowdIn([-1e9, FLOOR + 300], 0) }, { key: "cr1", y: FLOOR + 330, node: crowdIn([FLOOR + 300, 1e9], 1) }, { key: "path", y: FLOOR + 380, node: shot.paths?.length ? paths : null, over: true },
        { key: "herd", y: FLOOR + 160, node: Kit && shot.herds?.length ? <>{shot.herds.slice(0, 2).map((h, n) => <Kit.HerdDraw key={`hd${n}`} spec={{ seed: pl.seed + n, ...h }} frame={frame} fps={timeline.fps || 30} style={timeline.template} scale={(y: number) => clamp(0.55 + ((y - FLOOR) / 370) * 0.5, 0.35, 1.1)} uid={`${uid}hd${n}`} />)}</> : null },
        { key: "swarm", y: FLOOR + 400, node: Kit && shot.swarms?.length ? <>{shot.swarms.slice(0, 2).map((sw, n) => <Kit.SwarmDraw key={`sw${n}`} spec={{ seed: pl.seed + n, ...sw }} frame={frame} fps={timeline.fps || 30} style={timeline.template} uid={`${uid}sw${n}`} />)}</> : null, over: true },
        { key: "lit", y: FLOOR + 240, node: lighting, over: true }, { key: "evf", y: FLOOR + 400, node: evs ? <ShotEvents shot={shot} layout={sp.layout} t={pl.shotT} sec={p2.sec} frame={g} seed={pl.seed} layer="front" uid={`${uid}ef`} paint={style.paint} dark={ownDark} penUid={uid} /> : null, over: true },
      ],
    });
  };
  const cts = contactsOf(pl as unknown as Record<string, unknown>);
  const contacts = [...cts.bus, ...cts.written];
  const picOf = (g: number, key: string, small?: boolean) => { const p = <PanelPicture key={key} scene={scene} index={index} timeline={timeline} durationInFrames={durationInFrames} from={from} panel={{ frame: g, key }} />; const Q = qualityContext().Provider; return small ? <Q key={key} value={smallOf(quality)}>{p}</Q> : p; };
  // Each panel of a page on a sheet of its own: the phone keeps the picture of an <svg> that did not change, so a panel that stands still is read once and not in every frame
  const sheets = page?.sheets && !lit?.horror ? page.sheets((a, zoom) => drawActor(a, zoom), uid, picOf) : null, sheet = (key: string, n: React.ReactNode, blend?: "multiply") => <svg key={key} viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ position: "absolute", inset: 0, ...(blend ? { mixBlendMode: blend } : {}) }}>{n}</svg>;
  type Slid = NonNullable<NonNullable<typeof sheets>["under"][number]["slid"]>; const pc = (n: number, of: number) => `${((n / of) * 100).toFixed(4)}%`;
  // (a panel may look past the edge of its picture: the sheet reaches as far, in steps, so that it stays the same one while it slides)
  const slid = (key: string, q: Slid) => { const past = (n: number) => Math.max(0, Math.ceil(n / 120)) * 120, xs = q.clip.map(([x]) => (x - q.tx) / q.s), ys = q.clip.map(([, y]) => (y - q.ty) / q.s), l = past(-Math.min(...xs)), t = past(-Math.min(...ys)), w = W + l + past(Math.max(...xs) - W), h = H + t + past(Math.max(...ys) - H);
    return <React.Fragment key={key}><div style={{ position: "absolute", inset: 0, clipPath: `polygon(${q.clip.map(([x, y]) => `${pc(x, W)} ${pc(y, H)}`).join(", ")})` }}><svg viewBox={`${-l} ${-t} ${w} ${h}`} style={{ position: "absolute", left: 0, top: 0, width: pc(w, W), height: pc(h, H), transformOrigin: "0 0", transform: `translate(${pc(q.tx - l * q.s, w)}, ${pc(q.ty - t * q.s, h)}) scale(${q.s.toFixed(4)})` }}><svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ overflow: "visible" }}>{q.pic}</svg></svg></div>{sheet(`${key}e`, q.edge)}</React.Fragment>; };
  /** the hour's colour and the tone's, laid over the whole picture */
  const tints = [...(day && day.tintOp > 0.005 && nm.mode !== "own" /* (such a style has the hour in its own inks) */ ? [{ c: day.tint, o: day.tintOp * GRADE_K[skey].tint }] : []), ...(tl.tintOp > 0 ? [{ c: tl.tint, o: tl.tintOp }] : [])];
  /** the picture itself, without a word laid over it */
  const plain = () => <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ position: "absolute", inset: 0, ...(panel ? { overflow: "visible" } : {}), transformOrigin: "50% 55%", transform: page?.pics ? undefined : [pl.shake ? `translate(${pl.shake * 16}px, ${-pl.shake * 10}px) scale(1.02)` : "", tiltX || tiltY ? `perspective(2300px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg) scale(${(1 + Math.max(Math.abs(tiltX), Math.abs(tiltY)) * 0.018).toFixed(3)})` : ""].join(" ").trim() || undefined }}>
        <defs>
          <mask id={`${uid}dark`} maskUnits="userSpaceOnUse" x={0} y={0} width={W} height={H}>
            <rect width={W} height={H} fill="#fff" />
            {lightsIn(lights.map((l, i) => l.kind === "poly" ? <path key={i} d={l.d} fill="#000" opacity={l.strength} style={{ filter: "blur(34px)" }} /> : <circle key={i} cx={l.x} cy={l.y} r={l.r} fill={`url(#${uid}hole)`} opacity={l.strength} />))}
          </mask>
          <radialGradient id={`${uid}hole`}><stop offset="0" stopColor="#000" /><stop offset="0.45" stopColor="#000" stopOpacity={0.75} /><stop offset="1" stopColor="#000" stopOpacity={0} /></radialGradient>
          {lights.map((l, i) => l.kind === "spot" ? <radialGradient key={i} id={`${uid}g${i}`}><stop offset="0" stopColor={l.color} stopOpacity={0.5} /><stop offset="1" stopColor={l.color} stopOpacity={0} /></radialGradient> : null)}
          {style.defs?.(uid)}
          {tl.vignette > 0 ? <radialGradient id={`${uid}vig`} cx="50%" cy="48%" r="72%"><stop offset="0.55" stopColor="#000" stopOpacity={0} /><stop offset="1" stopColor="#000" stopOpacity={tl.vignette} /></radialGradient> : null}
        </defs>
        {page ? (sheets ? sheets.over : page.draw((a, zoom) => drawActor(a, zoom), uid, picOf)) : <g transform={`translate(${v.tx} ${v.ty}) scale(${v.s})`}>
          {lf ? lensView(lf) : tr && trNow ? (
            // a ride: the world scrolls past the carrier, or past the windows from inside; the set's own pieces stay home
            <g>
              {inside ? inHand(<VehicleWindow travel={tr} t={pl.shotT} durSec={p2.sec} seed={roadSeed(tr, pl.seed, pl.staging?.seed)} look={trLook} uid={`${uid}tr`} />, "vw") : <>{style.place?.ride ? style.place.page({ outdoor: true } as PlacePlan, placeLight({ mods: { hour: tr.light === "night" ? 22 : tr.light === "evening" ? 18.2 : 12, weather: "clear" } } as PlacePlan), { uid, frame: g, outdoor: true }) : null}{byHand(<TravelWorld travel={tr} t={pl.shotT} durSec={p2.sec} seed={roadSeed(tr, pl.seed, pl.staging?.seed)} look={trLook} uid={`${uid}tr`} part="back" overcast={/rain|storm|fog|mist|cloud/.test(shot.weather ?? "")} />, "tw")}{tr.told ? null : byHand(<TravelCarrier travel={tr} t={pl.shotT} durSec={p2.sec} seed={roadSeed(tr, pl.seed, pl.staging?.seed)} look={trLook} />, "tc")}</>}
              {/* on a ride only a crowd seated on the carrier rides along; a crowd planned for standing ground would hang in the air */}
              {(() => { const aboard = (shot.crowds ?? []).filter((c) => c && (c.kind === "vehicles" || /^on\(/.test(String(c.region ?? "")))); return aboard.length ? <CrowdLayer Card={style.Card} sew={style.paint?.tree ? inHand : undefined} soft={crowdSoft} crowds={aboard} layout={layout} frame={frame} dur={durationInFrames} fps={timeline.fps} seed={pl.seed} style={timeline.template} dark={ownDark} zoom={v.s} contacts={crowdContacts(sp)} avoid={actorBoxes(sp.actors, layout.spots)} pointOf={(id) => placeOf(sp, id, style.head)?.c ?? null} surfaces={shot.surfaces} backdrop={plan.backdrop} uid={`${uid}cr0`} /> : null; })()}
              {tr.told && !inside ? (() => {
                // the story's own ride: each vehicle with its people on it, the far lane first; who stands on the road behind them before, the rest after
                const base = carrierAnchor(tr).y, foot = actors.filter((a) => a.layer !== "ride").sort((a, b) => a.y - b.y), rides = (v: Travel) => actors.filter((a) => a.layer === "ride" && (onVehicle(a.spot) ?? onVehicle(a.from))?.v === (v.id ?? v.carrier)).sort((a, b) => a.y - b.y);
                return <>{foot.filter((a) => a.y < base - 60).map(drawActor)}{[...fleetOf(tr)].sort((a, b) => (b.lane ?? 0) - (a.lane ?? 0)).map((v, i) => {
                  const c = carrierAnchor(v), glass = glassOf(v), over = overRiders(v), key = `${uid}v${i}`, by = `${rideTransform(v, trNow)} translate(${c.x} ${c.y}) scale(${v.dir * (v.big ?? 1)} ${v.big ?? 1})`, art = (k: string) => byHand(<TravelCarrier travel={v} t={pl.shotT} durSec={p2.sec} seed={roadSeed(tr, pl.seed, pl.staging?.seed)} look={trLook} />, `${k}${i}`);
                  return <g key={key}>{art("tc")}{glass ? <clipPath id={`${key}g`}><path d={glass} transform={`translate(${c.x} ${c.y}) scale(${v.dir * (v.big ?? 1)} ${v.big ?? 1})`} /></clipPath> : null}<g transform={rideTransform(v, trNow)} clipPath={glass ? `url(#${key}g)` : undefined}>{rides(v).map(drawActor)}</g>{over ? <g><clipPath id={`${key}h`}><path clipRule="evenodd" d={over} transform={by} /></clipPath><g clipPath={`url(#${key}h)`}>{art("tc2")}</g></g> : null}</g>;
                })}{foot.filter((a) => a.y >= base - 60).map(drawActor)}</>;
              })() : <>
              {!inside && tr.big && glassOf(tr) ? <clipPath id={`${uid}glass`}><path d={glassOf(tr)!} transform={`translate(${carrierAnchor(tr).x} ${carrierAnchor(tr).y}) scale(${tr.dir * tr.big} ${tr.big})`} /></clipPath> : null}
              <g transform={inside ? undefined : rideTransform(tr, trNow)} clipPath={!inside && tr.big && glassOf(tr) ? `url(#${uid}glass)` : undefined}>{[...actors].sort((a, b) => a.y - b.y).map(drawActor)}</g>
              {(() => { const over = inside || !tr.big ? null : overRiders(tr); if (!over) return null; const c = carrierAnchor(tr); return <g><clipPath id={`${uid}hull`}><path clipRule="evenodd" d={over} transform={`${rideTransform(tr, trNow)} translate(${c.x} ${c.y}) scale(${tr.dir * tr.big!} ${tr.big})`} /></clipPath><g clipPath={`url(#${uid}hull)`}>{byHand(<TravelCarrier travel={tr} t={pl.shotT} durSec={p2.sec} seed={roadSeed(tr, pl.seed, pl.staging?.seed)} look={trLook} />, "tc2")}</g></g>; })()}
              </>}
              {paths}
              {inside || style.bare ? null : byHand(<TravelWorld travel={tr} t={pl.shotT} durSec={p2.sec} seed={roadSeed(tr, pl.seed, pl.staging?.seed)} look={trLook} uid={`${uid}tf`} part="front" />, "tf")}
            </g>
          ) : <>
          {noAir ? <>{worldMatter!.sky}{worldMatter!.ground ? lensKit().bedOf({ style, uid, dark: ownDark }, worldMatter!.ground, FLOOR, worldMatter!.wet) : null}{placeBack && p2.place && lensKit().namedIn(p2.place) ? <PlaceLayer plan={lensKit().namedIn(p2.place)!} only frame={g} part="back" style={timeline.template} pan={pan} hour={pl.timeOfDay} setT={setT} worldT={worldT} ownLight={false} uid={`${uid}pl`} /> : null}</> : placeBack ?? wrap(worldT, <>{room ? null : shell}{life}</>)}{worldMatter?.back}{worldMatter?.items.filter((q) => q.y < FLOOR + 222).map((q) => <React.Fragment key={q.key}>{q.node}</React.Fragment>)}
          {evs ? <ShotEvents shot={shot} layout={layout} t={pl.shotT} sec={p2.sec} frame={g} seed={pl.seed} layer="back" uid={`${uid}eb`} paint={style.paint} dark={ownDark} penUid={uid} /> : null}
          {wrap(setT, <>{room && !p2.place ? shell : null}
          <g>
            {row("wall").map((pp, i) => piece(pp, "Back", i))}
            {row("back").filter((pp) => !pl.targets.has(pp.p.id)).map((pp, i) => (
              <g key={pp.p.id} transform={toppled(pp.p) ?? broad(pp.p)}>
                {actors.filter((a) => a.layer === `behind:${pp.p.id}`).map(drawActor)}
                {piece(pp, "Back", i)}
                {actors.some((a) => a.spot === `${pp.p.id}.branch` || a.from === `${pp.p.id}.branch`) ? limb(pp.p) : null}
                {actors.filter((a) => a.layer === pp.p.id).map((a) => drawActor(a.lift?.piece === pp.p.id ? unlift(a) : a))}
                {piece(pp, "Over", i)}
              </g>
            ))}
            {row("floor").filter((pp) => !pl.targets.has(pp.p.id)).map((pp, i) => <g key={pp.p.id} transform={toppled(pp.p) ?? broad(pp.p)}>{piece(pp, "Back", i)}</g>)}
            {phase4Set}
            {ownRoom?.(bulb ? { x: bulb.x, y: bulb.y } : null)}
            {Labels && ovSpecs.some((s) => s.layer === "stage") ? <Labels.StageOverlayGroup specs={ovSpecs} t={ovT} sec={ovSec} style={timeline.template} lang={ovLang} anchors={ovAnchors(false)} curves={shot.curves} events={shot.events} tone={pl.staging?.tone ? { register: pl.tone.register } : undefined} uid={`${uid}sov`} fps={timeline.fps} /> : null}
            {wetGround}{water}{benches}
            {crowdIn([-1e9, FLOOR + 300], 0)}
            {/* Phase 6: a herd walking its path (cows home at dusk, ducklings behind their mother), sized by how far back it walks */}
            {Kit && shot.herds?.length ? shot.herds.slice(0, 2).map((h, n) => <Kit.HerdDraw key={`hd${n}`} spec={{ seed: pl.seed + n, ...h }} frame={frame} fps={timeline.fps || 30} style={timeline.template} scale={(y: number) => clamp(0.55 + ((y - FLOOR) / 370) * 0.5, 0.35, 1.1)} uid={`${uid}hd${n}`} />) : null}
            {shadeLayer}
            {/* the people watching from the back row, then what is being aimed at (never hidden by them), then the front */}
            {pl.act.loose.filter((l) => l.back).map(lying)}
            {gear ? inRow() : onField ? null : actors.filter((a) => a.layer === "floor" && a.y < FLOOR + 300).sort(nearer).map(drawActor)}
            {/* whoever rides or sits at an aimed-at piece (the rickshaw's passenger and puller) is drawn inside it, as in the back row */}
            {pps.filter((pp) => pl.targets.has(pp.p.id) && !replaced?.has(pp.p.id)).map((pp, i) => <g key={pp.p.id} transform={toppled(pp.p)}>{piece(pp, "Back", i)}{actors.filter((a) => a.layer === pp.p.id).map((a) => drawActor(a.lift?.piece === pp.p.id ? unlift(a) : a))}{piece(pp, "Over", i)}</g>)}
            {/* what lies further back than the front row of feet is behind those people, never over their knees */}
            {pl.act.loose.filter(lowBack).map(lying)}
            {crowdIn([FLOOR + 300, 1e9], 1)}
            {onField ? null : actors.filter((a) => a.layer === "floor" && a.y >= FLOOR + 300 && gear?.riderZ[a.who] === undefined).sort(nearer).map(drawActor)}
            {roundThem()}{onField ? onField() : worldMatter?.items.filter((q) => q.y >= FLOOR + 222).map((q) => <React.Fragment key={q.key}>{q.node}</React.Fragment>)}{worldMatter?.mid}
            {paths}
            {/* Phase 6: a flock, a swarm or fireflies, in the air in front of the set */}
            {Kit && shot.swarms?.length ? shot.swarms.slice(0, 2).map((sw, n) => <Kit.SwarmDraw key={`sw${n}`} spec={{ seed: pl.seed + n, ...sw }} frame={frame} fps={timeline.fps || 30} style={timeline.template} uid={`${uid}sw${n}`} />) : null}
            {/* what is in the air or has come to rest on the ground: the ball, the shoe, the dropped glass */}
            {pl.act.loose.filter((l) => !l.back && !lowBack(l)).map(lying)}{splash}
            {/* the moment of impact */}
            {(cts.bus.length ? [] : pl.act.bursts).map((b, i) => { const r = 60 + b.age * 16, pts = Array.from({ length: 16 }, (_, k) => { const a2 = (k / 16) * Math.PI * 2 + i, rr = k % 2 ? r * 0.45 : r; return `${b.x + Math.cos(a2) * rr},${b.y + Math.sin(a2) * rr}`; }).join(" ");
              return <polygon key={i} points={pts} fill="#ffe14d" stroke="#1d1b2e" strokeWidth={9} strokeLinejoin="round" opacity={1 - b.age / 9} />; })}
            {lighting}
            {evs ? <ShotEvents shot={shot} layout={layout} t={pl.shotT} sec={p2.sec} frame={g} seed={pl.seed} layer="front" uid={`${uid}ef`} paint={style.paint} dark={ownDark} penUid={uid} /> : null}
          </g></>)}
          {worldMatter?.front}
          {placeFront && !noAir ? wrap(p2.place?.outdoor ? worldT : setT, placeFront) : null}
          </>}
          {day ? (
            <>
              {/* a continuous night: the same layers as a night set, each faded in with how dark the hour is */}
              {dk > 0.01 && nm.mode !== "own" && !ownRoom ? <rect width={W} height={H} fill={nm.mode === "dark" && plan.place === "outdoor" && nm.deep > 0.1 ? "#7c8cc8" : nm.color} mask={`url(#${uid}dark)`} style={{ mixBlendMode: "multiply" }} opacity={dk * outNight} /> : null}
              {/* a style that draws its own night (chalk on a black page) gets its dark from the painted page alone */}
              {dk > 0.01 && nm.mode !== "own" ? <rect width={W} height={H} fill="#0a0d24" opacity={(nm.deep > 0 ? (plan.place === "outdoor" ? nm.deep * 0.4 : nm.deep) : 0.12) * dk} mask={`url(#${uid}dark)`} /> : null}
              {dk > 0.3 && nm.glow > 0 ? lightsIn(lights.map((l, i) => l.kind === "spot"
                ? <circle key={i} cx={l.x} cy={l.y} r={l.r * 0.9} fill={`url(#${uid}g${i})`} style={{ mixBlendMode: "screen" }} opacity={Math.min(1, nm.glow) * dk} />
                : <path key={i} d={l.d} fill={l.color} opacity={l.strength * 0.14 * nm.glow * dk} style={{ mixBlendMode: "screen", filter: "blur(30px)" }} />)) : null}
              {dk > 0.3 && nm.mode === "wash" && !ownRoom && !/stars|space|moon|orbit/.test(p2.place?.recipe ?? "") ? lightsIn(lights.map((l, i) => l.kind === "spot" ? <circle key={i} cx={l.x} cy={l.y} r={l.r * 0.5} fill="#ffe45c" opacity={0.4 * dk} style={{ mixBlendMode: "multiply", filter: "blur(8px)" }} /> : null)) : null}
            </>
          ) : <>
          {/* a composed place already colours itself for its hour and weather (place/light.ts): only a touch of the warm light, for the people */}
          {plan.light === "evening" && nm.mode === "dark" ? <rect width={W} height={H} fill="#ffcf9e" style={{ mixBlendMode: "multiply" }} opacity={p2.place ? (/rain|storm/.test(shot.weather ?? p2.place.mods.weather ?? "") ? 0.12 : 0.25) : 0.55} /> : null}
          {dark && nm.mode !== "own" && !ownRoom ? <rect width={W} height={H} fill={nm.mode === "dark" && plan.place === "outdoor" && nm.deep > 0.1 ? "#7c8cc8" : nm.color} mask={`url(#${uid}dark)`} style={{ mixBlendMode: "multiply" }} opacity={outNight} /> : null}
          {dark && nm.deep > 0 ? <rect width={W} height={H} fill="#0a0d24" opacity={plan.place === "outdoor" ? nm.deep * 0.4 : nm.deep} mask={`url(#${uid}dark)`} /> : null}
          {dark && nm.glow > 0 ? (lf ? lightsIn : (n: React.ReactNode) => n)(lights.map((l, i) => l.kind === "spot"
            ? <circle key={i} cx={l.x} cy={l.y} r={l.r * 0.9} fill={`url(#${uid}g${i})`} style={{ mixBlendMode: "screen" }} opacity={Math.min(1, nm.glow)} />
            : <path key={i} d={l.d} fill={l.color} opacity={l.strength * 0.14 * nm.glow} style={{ mixBlendMode: "screen", filter: "blur(30px)" }} />)) : null}
          {/* on paper a light is a swipe of yellow highlighter */}
          {dark && nm.mode === "wash" && !ownRoom && !/stars|space|moon|orbit/.test(p2.place?.recipe ?? "") ? lights.map((l, i) => l.kind === "spot" ? <circle key={i} cx={l.x} cy={l.y} r={l.r * 0.5} fill="#ffe45c" opacity={0.4} style={{ mixBlendMode: "multiply", filter: "blur(8px)" }} /> : null) : null}
          </>}
        </g>}
        {lit?.horror ? <HorrorLight kind={lit.horror} frame={g} uid={`${uid}hl`} seed={pl.seed} x={W / 2} y={0} floorY={FLOOR + 300} /> : null}
        {sheets ? null : tints.map((t, i) => <rect key={`t${i}`} width={W} height={H} fill={t.c} opacity={t.o} style={{ mixBlendMode: "multiply" }} />)}
        {tl.vignette > 0 ? <rect width={W} height={H} fill={`url(#${uid}vig)`} /> : null}
      </svg>;
  if (panel) return plain();
  return (
    <AbsoluteFill style={{ background: "#0b0e1e" }}>
      {style.World ? <><style.World sf={lf ? sfs : sf} timeline={timeline} scene={scene} index={index} frame={frame} durationInFrames={durationInFrames} from={from} />{worldMatter ? <svg viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>{worldMatter.back}{worldMatter.mid}{worldMatter.front}</svg> : null}</> : <Filtered filter={tl.filter}>{sheets?.under.map((q) => (q.slid ? slid(q.key, q.slid) : sheet(q.key, q.node)))}{plain()}{sheets ? tints.map((t, i) => sheet(`t${i}`, <rect width={W} height={H} fill={t.c} opacity={t.o} />, "multiply")) : null}</Filtered>}
      {pl.blackout > 0 ? <Dark k={pl.blackout} modelled={!!style.World} frame={g} uid={uid} glows={glowsOf(pl, { hand: (who) => toScreen(pointOf(actors.find((a) => a.who === who)!, "haN")), loose: (id) => { const l = pl.act.loose.find((q) => q.id === id); return l ? toScreen({ x: l.x, y: l.y - l.lift - 90 }) : null; }, piece: (id) => (pl.layout.marks[id] ? toScreen(pl.layout.marks[id]) : null) }, v.s)} /> : null}
      {actors.map((a) => { const age = pl.pocketLit.get(a.who); if (age === undefined || !a.at || a.spot.startsWith("off") || v.s > 2.4) return null; const p = toScreen({ x: a.x + a.face * a.at.half * 0.5, y: a.y + a.at.hip.y - a.at.r * 0.1 }); return <PocketLight key={`pk${a.who}`} x={p.x} y={p.y} r={a.at.r * v.s} age={age} uid={`${uid}pk${a.who}`} />; })}
      {ownWeather !== undefined ? <svg viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>{ownWeather}</svg> : <WeatherLayer kind={style.World && /^(rain|storm|snow)$/.test(shot.weather ?? "") ? undefined : shot.weather} frame={frame + from} seed={(shot.set ?? 0) + 1} uid={`${uid}w`} intensity={weatherIntensityOn(shot) ? pl.weatherIntensity : undefined} />}
      {style.film?.(frame + from, `${uid}fm`)}
      {inHand(<VfxLayer vfx={style.ownVfx ? shot.vfx?.filter((q) => !style.ownVfx!.includes(q.kind)) : shot.vfx} frame={frame} dur={durationInFrames} resolve={(id) => anchorIn(pl, id)} uid={`${uid}v`} trailOf={trailOf} glow={style.glow} />, "vfx")}
      {inHand(<Marks soft={!!style.World} contacts={contacts} avoid={[...faceBoxes.map((f) => faceRect(f, WORD_FACE_MARGIN)), ...overBoxes, ...(style.World ? actors.map((a) => { const q = toScreen({ x: a.x, y: a.y }), k = a.scale * v.s; return { x0: q.x - 95 * k, x1: q.x + 95 * k, y0: q.y - 400 * k, y1: q.y }; }) : [])]} frame={frame} dur={durationInFrames} fps={timeline.fps} seed={pl.seed} place={comicAt} style={skey} dark={ownDark} lang={timeline.language === "en" ? "en" : "bn"} quiet={!!pl.staging?.tone && pl.tone.register === "grave"} {...(drowned || (rainy && (p2.place ? p2.place.outdoor : plan.place === "outdoor")) ? { wet: true } : {})} />, "comic")}
      {style.frame ? <svg viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>{style.frame(ownDark, own === undefined ? undefined : { frame, scene: index, own, faces: faceBoxes })}</svg> : null}
      {(shot.fx ?? []).map((x, i) => {
        const f0 = x.t * durationInFrames;
        if (frame < f0 || frame > f0 + 26 || !pl.layout.marks[x.at]) return null;
        // at the piece it comes from, moved off any face or the bubble
        const p = fxSpot(x.text, toScreen(pl.layout.marks[x.at]), faceBoxes, overBoxes);
        const pop = easeBack(clamp((frame - f0) / 7));
        return <div key={i} style={{ position: "absolute", left: p.left, top: p.top, width: 600, textAlign: "center", fontFamily: FONT_STACK, fontWeight: 700, fontSize: 104, color: style.caption.color, WebkitTextStroke: `12px ${style.caption.stroke}`, paintOrder: "stroke fill", transform: `scale(${pop}) rotate(${i % 2 ? 7 : -8}deg)` }}>{x.text}</div>;
      })}
      <MadeLayer writes={shot.writes} paints={shot.paints} title={fxTitle ? shot.title : null} frame={frame} dur={durationInFrames} fps={timeline.fps} seed={pl.seed} surface={surfaceOf} />
      {Labels && ovSpecs.length ? inHand(<Labels.OverlayLayer specs={ovSpecs} t={ovT} sec={ovSec} style={timeline.template} lang={ovLang} anchors={ovAnchors(true)} curves={shot.curves} events={shot.events} tone={pl.staging?.tone ? { register: pl.tone.register } : undefined} {...ovCarry} uid={`${uid}ov`} fps={timeline.fps} />, "ov") : null}
      {shot.type && !(shot as { show?: unknown }).show ? <TypeLayer shot={shot} scene={scene} frame={frame} fps={timeline.fps || 30} durationInFrames={durationInFrames} fill={style.caption.color} stroke={style.caption.stroke} seed={pl.seed} low={board || ovSpecs.some((s) => s.kind === "map" || s.kind === "chart")} /> : null}
      {bubble}
      {emotes.map(({ a, at }) => <React.Fragment key={a.who}>{inHand(<EmoteMark kind={a.emote!} x={at.x} y={at.y} size={at.size} age={a.emoteAge} pen={comicPen(skey, !!style.World)} />, a.who)}</React.Fragment>)}
      {pl.dip > 0 && style.projection !== "page" ? <AbsoluteFill style={{ background: "#0b0e1e", opacity: pl.dip }} /> : null}
      {captioned && !style.mute?.() ? <OneWordCaption scene={scene} durationInFrames={durationInFrames} top={`${capTop * 100}%`} look={style.words} /> : null}
      {shot.title && !fxTitle ? <TitleCard text={shot.title.text} frame={frame} f0={Math.round(shot.title.t * durationInFrames)} look={timeline.template} faces={faceBoxes} avoid={captioned ? [[capTop * H - 50, capTop * H + 150]] : []} high={highCard} /> : null}
    </AbsoluteFill>
  );
};
/** a panel that has landed stands still: it is not worked out again while the next one plays */
const smalls = new WeakMap<Quality, Quality>(), smallOf = (q: Quality): Quality => { let s = smalls.get(q); if (!s) smalls.set(q, (s = { ...q, lite: true, still: true, particles: 0.5, crowd: { real: Math.min(3, q.crowd.real), cards: Math.min(8, q.crowd.cards) } })); return s; };
const PanelPicture = React.memo(StageScene, (a, b) => a.panel?.frame === b.panel?.frame && a.panel?.key === b.panel?.key && a.timeline === b.timeline && a.index === b.index && a.durationInFrames === b.durationInFrames && a.from === b.from);
