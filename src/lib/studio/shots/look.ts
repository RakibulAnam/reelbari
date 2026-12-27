import type { SceneTimeline } from "../../../remotion/schema";
import type { CamKey, Staging } from "../../../remotion/stage/types";
import type { ActorNow } from "../../../remotion/stage/play";
import { carrierExt } from "../../../remotion/stage/frame2d";
import { roughly } from "../../../remotion/stage/lensframe";
import { stood } from "../../../remotion/stage/shotframe";
import { lensKit } from "../../../remotion/stage/styles/figure/late";
import { gamesOf } from "../../../remotion/sports/late";
import type { P3 } from "../../../remotion/stage/cam";
import { fromMetres, METRE, onPage } from "../../../remotion/stage/room";
import { projectionOf } from "../../../remotion/stage/styles/registry";
import { bareOf, secondsOf } from "./facts";

/**
 * A planned picture as it will really be drawn. The planner chooses with boxes, which is quick; the lens afterwards leaves
 * people out, turns bodies and pulls back for an arm (stage/lensframe.ts). So what was chosen is looked at once through that lens.
 */
export type Body = { who: string; box: readonly [l: number, t: number, r: number, b: number]; /** share of the body inside the picture */ inside: number; head: { x: number; y: number; r: number }; /** their face can be seen: in the picture, turned to us, nobody before it */ face: boolean; /** share of the picture's height, a long low body by its length */ tall: number; /** where the hip and the sole are, down the picture; they go by just now */ hip?: number; foot?: number; walking?: boolean; /** sits in or on something that goes */ aboard?: boolean };
export type Pictured = { /** things that are really there, picture px */ things: { id: string; x: number; y: number; /** somebody stands or sits before it, or right where it is */ hid?: true }[]; bodies: Body[]; /** whom the lens left out though they would be in the picture; seat: on a seat, which now stands there empty */ gone: { who: string; seat: boolean; /** the middle of their place is in the picture: it would stand there empty */ mid?: boolean }[]; /** of a crowd behind them: how many stand in the picture, and how many of those only from the shoulders down */ crowd?: { n: number; headless: number } };
const W = 1080, H = 1920;
type Stood = ReturnType<typeof stood>;
const kept = new WeakMap<Staging, Map<string, Stood>>();

/** the stage without a camera, frame by frame; it is the same for every camera, so it is worked out once */
function standing(t: SceneTimeline, staging: Staging, i: number, dur: number, from: number, cam?: readonly CamKey[]): (f: number) => Stood {
  let m = kept.get(staging); if (!m) kept.set(staging, (m = new Map())); const store = m, bare = bareOf(t, staging), /* a drawn stage brings those it is about together where the world would have them far apart: there it does depend on the picture */ near = !!cam && !/^(?:lens|cards)$/.test(projectionOf(t.template)) && !!(staging.shots[i] as { world?: unknown }).world, film = near ? framed(bare, i, cam) : bare;
  return (f0) => { const f = Math.max(0, Math.min(dur - 1, f0)), whom = near ? cam.filter((k) => k.t * dur <= f + 1e-6).at(-1)?.lens?.frame.join() ?? "" : "", id = `${t.template}|${i}|${dur}|${f}|${whom}`; let q = store.get(id); if (!q) store.set(id, (q = stood(film, bare.scenes[i], i, f, dur, from))); return q; };
}

export function pictured(t: SceneTimeline, staging: Staging, i: number, cam: readonly CamKey[], k: number, frame: number, people: ReadonlySet<string>): Pictured | null {
  const bare = bareOf(t, staging), secs = secondsOf(t), fps = t.fps || 30, dur = Math.round((secs[i] ?? 4) * fps), from = Math.round(secs.slice(0, i).reduce((a, b) => a + b, 0) * fps), sc = bare.scenes[i], kit = lensKit();
  // the stage is worked out without a camera; the lens asks it for the pictures of the shot, so they are laid back in
  const bareAt = standing(t, staging, i, dur, from, cam), at = (f: number): Stood => { const s = bareAt(f); return { ...s, pl: { ...s.pl, shot: { ...s.pl.shot, cam: cam as CamKey[] } } }; };
  const q = roughly(() => kit.lensFrame(framed(bare, i, cam), sc, i, k, frame, dur, from, 1, at, (s: Stood) => (s.p2.travel && s.p2.travelNow ? carrierExt(s.p2.travel) : null))) as ReturnType<typeof kit.lensFrame>;
  const crop = q.cam.kind === "crop" ? q.cam : null, put = (x: number, y: number, a: ActorNow) => (crop ? { x: x * crop.s + crop.tx, y: y * crop.s + crop.ty } : q.toScreen({ x, y }, a)), pitch = q.cam.kind === "lens" ? q.cam.pitch : 0;
  // (a crop has its people where the stage has them; a lens has put them on the picture already)
  const bodies = q.pic.pl.actors.filter((a) => people.has(a.who) && !/^off/.test(a.spot) && !!a.at).map((a) => {
    const b = a.at!.box, k1 = crop?.s ?? 1, x = crop ? a.x * k1 + crop.tx : a.x, y = crop ? a.y * k1 + crop.ty : a.y, box = [x + b.l * k1, y + b.t * k1, x + b.r * k1, y + b.b * k1] as const, h = q.faceOf(a), own = q.pl.actors.find((o) => o.who === a.who) ?? a;
    const inside = (Math.max(0, Math.min(W, box[2]) - Math.max(0, box[0])) * Math.max(0, Math.min(H, box[3]) - Math.max(0, box[1]))) / Math.max(1, (box[2] - box[0]) * (box[3] - box[1])), yaw = (a as ActorNow & { seen?: { yaw: number } }).seen?.yaw ?? 0;
    return { who: a.who, box, inside, head: { x: h.x, y: h.y, r: h.r }, face: h.x - h.r > -10 && h.x + h.r < W + 10 && h.y - h.r > 20 && h.y + h.r < H - 60 && Math.abs(yaw) < 100 && pitch < 50, tall: Math.max(box[3] - box[1], (box[2] - box[0]) * 0.8) / H, hip: y + a.at!.hip.y * k1, foot: y + a.at!.foot.y * k1, ...((a as { walking?: unknown }).walking ? { walking: true } : {}), ...(a.ride || /\.(?:ride|drive)$/.test(a.spot) || (q.pl as { aboard?: { who: string }[] }).aboard?.some((o) => o.who === a.who) ? { aboard: true } : {}), far: crop ? -a.y : q.depthOf(own) };
  });
  for (const b of bodies) if (b.face) for (const o of bodies) { if (o === b || o.far >= b.far - 0.05) continue; const edge = (o.box[2] - o.box[0]) * 0.2; if (b.head.x > o.box[0] + edge && b.head.x < o.box[2] - edge && b.head.y > o.box[1] && b.head.y < o.box[3]) b.face = false; }
  const all = at(frame).pl.actors, gone = [...q.cut.out].filter((w) => people.has(w) && w !== q.cut.near).flatMap((who) => {
    const a = all.find((x) => x.who === who); if (!a?.at || /^off/.test(a.spot)) return []; const p1 = put(a.x + a.at.box.l, a.y + a.at.box.t, a), p2 = put(a.x + a.at.box.r, a.y + a.at.box.b, a), l = Math.min(p1.x, p2.x), r = Math.max(p1.x, p2.x);
    return (Math.min(W, r) - Math.max(0, l)) / Math.max(1, r - l) > 0.12 ? [{ who, seat: sits(a), mid: l + r > 0 && l + r < 2 * W }] : [];
  });
  /** a thing that lies there is behind whoever is nearer to the lens, or sits on the very piece where it lies: only their back or their coat would be seen */
  const hidden = (l: { id: string; x: number; y: number; lift: number }): boolean => {
    const l0 = crop ? undefined : (q.pl.act.loose.find((o) => o.id === l.id) as { y: number; stands?: { on: string } } | undefined); if (!l0) return false;
    return bodies.some((b) => { const own = q.pl.actors.find((o) => o.who === b.who), m = (b.box[2] - b.box[0]) * 0.12, y = l.y - l.lift; if (!own || !(l.x > b.box[0] + m && l.x < b.box[2] - m && y > b.box[1] && y < b.box[3] + 0.02 * H)) return false; return l0.stands ? own.spot.split(".")[0] === l0.stands.on : own.y > l0.y + 8; });
  };
  // (what lies there and what is in a hand, where the picture has it: the truth, whatever was planned)
  const things = [...q.pic.pl.act.loose.map((l) => ({ id: l.id, x: l.x, y: l.y - l.lift, ...(hidden(l) ? { hid: true as const } : {}) })), ...q.pic.pl.actors.flatMap((a) => (a.held && a.at ? [{ id: a.held, x: a.x + a.at.hand.x, y: a.y + a.at.hand.y }] : []))];
  return { bodies, gone, things, ...mobOf(q, bareAt(frame), staging, i, frame, dur / fps, frame / fps) };
}
/** where the crowd of a shot stands at a second of it, in metres: no camera moves it, so it is worked out once */
const mobs = new WeakMap<Staging, Map<string, { at: P3; k: number }[]>>();
function mobOf(q: { cam: Parameters<ReturnType<typeof lensKit>["project"]>[0] }, s: Stood, staging: Staging, i: number, frame: number, dur: number, sec: number): Pick<Pictured, "crowd"> {
  const kit = lensKit(), pl = s.pl as Stood["pl"] & { off?: P3; world?: ReturnType<typeof kit.worldAt> }, w = kit.worldOf(staging.shots[i] as Parameters<typeof kit.worldOf>[0]), games = w?.formations?.length ? gamesOf(w) : null; if (!w || !games) return {};
  let m = mobs.get(staging); if (!m) mobs.set(staging, (m = new Map())); const id = `${i}|${dur}|${frame}`; let l = m.get(id);
  if (!l) { const now = pl.world ?? kit.worldAt(w, { sec, dur, seed: pl.seed }), all = games.manyAt(w, { sec, dur, seed: pl.seed, q: { crowd: { real: 14, cards: 40 } }, backdrop: pl.plan.backdrop, cast: Object.values(now.supports).map((x) => x.at), plain: true }); m.set(id, (l = (all?.formations ?? []).flatMap((f, n) => { const a = w.formations![n].area, k = games.sizeAt(Math.max(a[1], a[3])); return f.now.members.map((p) => ({ at: [p.at[0], p.at[1] * k, p.at[2]] as P3, k })); }))); }
  const page = !!w.arena && q.cam.kind !== "lens", put = (p: P3) => { const a = fromMetres(p), b = page ? onPage(a) : a; return kit.project(q.cam, pl.off ? [b[0] - pl.off[0] * METRE, b[1] - pl.off[1] * METRE, b[2]] : b); }; let n = 0, headless = 0;
  for (const p of l) { const foot = put(p.at), head = put([p.at[0], p.at[1] + 1.55 * p.k, p.at[2]]); if (foot.z < 0.6 || foot.x < 0 || foot.x > W || foot.y < 0 || head.y > H) continue; n++; if (head.y < 0) headless++; }
  return n ? { crowd: { n, headless } } : {};
}

/** which way everybody faces in the middle of a stretch, degrees round from us: to whoever they look at, as the stage turns them, not only left or right */
export function facingOf(t: SceneTimeline, staging: Staging, i: number, share: number, frame: string[]): Record<string, number> {
  const bare = bareOf(t, staging), secs = secondsOf(t), fps = t.fps || 30, dur = Math.round((secs[i] ?? 4) * fps), from = Math.round(secs.slice(0, i).reduce((a, b) => a + b, 0) * fps), kit = lensKit(), g = Math.max(0, Math.min(dur - 1, Math.round(share * dur)));
  const cam: CamKey[] = [{ t: Math.max(0, (g - 1) / dur), size: "wide", lens: { setup: "wide-front", why: "place", frame, yaw: 0, pitch: 0, fov: 32, share: 0.3 } }, { t: Math.min(1, (g + 2) / dur), size: "wide", lens: { setup: "wide-front", why: "place", frame, yaw: 0, pitch: 0, fov: 32, share: 0.3 } }];
  const q = kit.lensFrame(framed(bare, i, cam), bare.scenes[i], i, 0, g, dur, from, 1, standing(t, staging, i, dur, from), (s: Stood) => (s.p2.travel && s.p2.travelNow ? carrierExt(s.p2.travel) : null));
  return Object.fromEntries(q.pl.actors.map((a) => [a.who, q.headingOf(a)]));
}
export const sits = (a: ActorNow): boolean => a.spot.includes(".") || !!a.ride;
/** the reel with these keys on one shot; the same keys are the same reel, or the lens would be solved for every frame again */
const lately = new WeakMap<readonly CamKey[], SceneTimeline>();
function framed(bare: SceneTimeline, i: number, cam: readonly CamKey[]): SceneTimeline {
  const had = lately.get(cam); if (had && had.scenes === bare.scenes && had.template === bare.template) return had;
  const st = bare.staging as Staging, t = { ...bare, staging: { ...st, shots: st.shots.map((s, n) => (n === i ? { ...s, cam: [...cam] } : s)) } } as SceneTimeline; lately.set(cam, t); return t;
}
