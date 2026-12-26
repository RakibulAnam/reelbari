import { captionFit, phraseSpans, type CaptionFit } from "../components/Overlays";
import type { SceneTimeline } from "../schema";
import { fromMetres, METRE, onPage } from "./room";
import type { Worldly } from "./carry";
import { H, W } from "./catalog";
import { captionOverlay, stampOn } from "./phase5";
import type { ActorNow } from "./play";
import type { Quality } from "./quality";
import { bubbleSpot, emoteSpot, headRect, overlapArea, rectArea, tailOver, type BubbleSpot, type FaceBox, type Rect } from "./screenfit";
import { shotFrame, type ShotFrame } from "./shotframe";
import { artStyle } from "./styles/registry";
import { lensKit } from "./styles/figure/late";
import type { Shot } from "./types";
import { bubbleFade } from "./vfx";
import { behindLeads, gamesOf } from "../sports/late";

/**
 * WHERE THE WORDS STAND. For as long as the camera holds, everything that must be seen is looked up beforehand in a few frames:
 * heads, the hands that do something just then, the thing it is about, the faces of a crowd. The caption and the bubble get one place
 * that is free of all of it over that whole time, and stay there. Worked out from the reel alone, so a frame asked for by itself has its
 * words where the film has them. The letters, boxes and bands are the style's own; only the place is found here.
 */
type Style = ReturnType<typeof artStyle>;
type Scene = SceneTimeline["scenes"][number];
/** the names and buttons of the apps lie over the picture above and below this */
export const WORDS_TOP = 200, WORDS_END = 1556;
/** and beside it, in the lower half, on the right: words there are narrower */
const RAIL = 1010, ROOM = W * 0.88, ROOM_LOW = W * 0.76;

/** What everything flat goes by: a planned set-up has all of it in picture px already (lensframe.ts), each point at the depth of its owner; the old crop as it is. */
export const flatOf = (q: ShotFrame): ShotFrame => (q.lens ? { ...q, ...(q.lens.pic as Pick<ShotFrame, "pl" | "faces" | "faceOf" | "toScreen" | "camActors">), v: { ...q.v, ...q.lens.pic.v }, still: q.lens.pic.still, crown: q.lens.pic.crown } : q);
/** the style's own page of this frame. A page that knows nothing of planned cameras (it takes three arguments) is not asked over one: it would put its own framing in the place of the planned one */
export function pageAt(style: Style, q: ShotFrame, dur: number, fps: number, own: unknown, level: Quality, look?: (f: number) => ShotFrame) {
  if (!style.page || (q.lens && style.page.at.length < 4)) return null; return style.page.at(q, dur, fps, own === undefined && !q.lens ? undefined : { cam: q.solved, own: own ?? null, q: level, ...(look ? { look } : {}) });
}
/** what the shot says to this style alone (shot.own), read by the style */
export const ownOf = (t: SceneTimeline, style: Style, shot: { own?: Partial<Record<string, unknown>> }): unknown => { try { return style.readOwn?.(shot.own?.[t.template]) ?? null; } catch { return null; } };

type Pt = { x: number; y: number };
/** one moment as the words must know it: `keep` is never covered, `spare` only when there is no other place */
type Seen = { f: number; faces: FaceBox[]; me?: FaceBox; keep: Rect[]; spare: Rect[]; bodies: Rect[]; speaker: ActorNow | null; board: boolean };
const near = (at: number, len: number, now: number) => now >= at - 0.35 && now <= at + Math.max(1.15, len);

/** what must stay free in one frame */
function seenAt(t: SceneTimeline, scene: Scene, i: number, f: number, dur: number, from: number, style: Style, level: Quality): Seen {
  const fps = t.fps || 30, look = (g: number) => flatOf(shotFrame(t, scene, i, g, dur, from, style.head)), raw = shotFrame(t, scene, i, f, dur, from, style.head), q = flatOf(raw), page = pageAt(style, q, dur, fps, ownOf(t, style, q.pl.shot), level, look), shot = q.pl.shot, u = f / fps, len = dur / fps;
  const faces = page ? page.faces : q.faces, was = new Map(q.faces.map((x) => [x.who, x])), keep: Rect[] = [], spare: Rect[] = [], bodies: Rect[] = [];
  // on a page of the style a point goes where the face of its owner went
  const onPageOf = (who: string, p: Pt): (Pt & { k: number }) | null => { if (!page) return { ...p, k: 1 }; const a = was.get(who), b = page.faces.find((x) => x.who === who); if (!a || !b || a.r < 1) return null; const k = b.r / a.r; return { x: b.x + (p.x - a.x) * k, y: b.y + (p.y - a.y) * k, k }; };
  const some = page?.faces.find((x) => was.has(x.who))?.who, anywhere = (p: Pt) => (page ? (some ? onPageOf(some, p) : null) : { ...p, k: 1 });
  const hands = new Set<string>(), things = new Set<string>();
  for (const s of shot.steps ?? []) if (near(s.t * len, s.d * len, u)) { hands.add(s.who); const to = s.target?.split(".")[0]; if (to) things.add(to); const held = (s as { thing?: string }).thing; if (held) things.add(held); }
  for (const a of shot.actions ?? []) if (a.who && near(a.t * len, 0, u)) { hands.add(a.who); if (a.thing) things.add(a.thing); }
  // (what the picture is taken for: a thing in the frame of the set-up)
  const people = new Set(q.pl.actors.map((a) => a.who)); for (const w of q.pl.cam.lens?.frame ?? []) if (!people.has(w)) things.add(w);
  for (const a of q.pl.actors) {
    if (/^off/.test(a.spot)) continue; const face = faces.find((x) => x.who === a.who); if (!face || face.r < 6 || face.x < -face.r || face.x > W + face.r) continue;
    const p = q.toScreen({ x: a.x, y: a.y }), k = q.lens ? 1 : q.v.s;
    if (a.at) { const o = onPageOf(a.who, p); if (o) bodies.push({ x0: o.x + a.at.box.l * k * o.k, x1: o.x + a.at.box.r * k * o.k, y0: o.y + a.at.box.t * k * o.k, y1: o.y + a.at.box.b * k * o.k }); }
    if (a.at && (hands.has(a.who) || (a.held && things.has(a.held)))) for (const h of [a.at.hand]) { const c = onPageOf(a.who, q.toScreen({ x: a.x + h.x, y: a.y + h.y })); if (!c) continue; const th = a.held ? t.things?.find((x) => x.id === a.held)?.height ?? 0.3 : 0, r = face.r * (0.55 + (a.held ? Math.min(1.1, th * 1.7) : 0)); keep.push({ x0: c.x - r, x1: c.x + r, y0: c.y - r * 1.15, y1: c.y + r * 0.8 }); }
  }
  for (const l of q.pl.act.loose) { const th = t.things?.find((x) => x.id === l.id); if (!th || l.below) continue; const size = th.height ?? 0.3; if (!things.has(l.id) && size > 0.5) continue; const c = anywhere(q.toScreen({ x: l.x, y: l.y - l.lift })); if (!c) continue; const own = raw.lens?.pl.act.loose.find((x) => x.id === l.id), h = Math.max(90, Math.min(640, size * 600)) * (raw.lens ? raw.lens.kAt(own ?? l, l.id) : q.v.s) * c.k; (things.has(l.id) ? keep : spare).push({ x0: c.x - h * 0.5, x1: c.x + h * 0.5, y0: c.y - h, y1: c.y }); }
  // a piece of the set the picture is about: the bell, the lamp, the pot (a wall or a house cannot be kept free)
  for (const id of things) { const p = q.pl.layout.placed.find((x) => x.id === id || x.thing === id), m = p && q.pl.layout.marks[p.id]; if (!p || !m || p.def.row === "floor") continue; const c = anywhere(q.toScreen(m)); if (!c) continue; const w = p.w * (raw.lens ? raw.lens.kAt(raw.pl.layout.marks[p.id] ?? m, p.id) : q.v.s) * c.k * 0.42; if (w < W * 0.24) keep.push({ x0: c.x - w, x1: c.x + w, y0: c.y - w, y1: c.y + w }); }
  // the faces of a crowd, as one band
  const w = (shot as { world?: { formations?: { area: readonly number[]; shape: string; n: number }[]; arena?: unknown } }).world;
  for (const m of w?.formations ?? []) {
    const kit = lensKit(), off = (raw.pl as Worldly).off, cam = raw.lens ? raw.lens.cam : raw.cam, flat = !!w?.arena && cam.kind !== "lens", at = (x: number, y: number, z: number) => { const p0 = fromMetres([x, y, z]), p = flat ? onPage(p0) : p0; return kit.project(cam, off ? [p[0] - off[0] * METRE, p[1] - off[1] * METRE, p[2]] : p); };
    const [xa, za, xb, zb] = m.area, rise = m.shape === "tiers" ? 1.7 : 0, l = [xa, xb].flatMap((x) => [at(x, 1.72 + rise, Math.min(za, zb)), at(x, 1.3 + (rise ? 0.45 : 0), Math.max(za, zb))]).filter((s) => s.z > 0.6).map((s) => anywhere(s)).filter((s): s is Pt & { k: number } => !!s); if (l.length < 2) continue;
    spare.push({ x0: Math.min(...l.map((s) => s.x)), x1: Math.max(...l.map((s) => s.x)), y0: Math.min(...l.map((s) => s.y)), y1: Math.max(...l.map((s) => s.y)) });
  }
  // on a page that keeps what has been, the people of its small pictures are more than a face: words go beside them if they can
  for (const x of page?.faces ?? []) if (!was.has(x.who)) spare.push({ x0: x.x - x.r * 1.7, x1: x.x + x.r * 1.7, y0: x.y - x.r * 1.6, y1: x.y + x.r * 4 });
  const who = q.pl.speaker?.who, me = who ? faces.find((x) => x.who === who && x.x > x.r * 0.2 && x.x < W - x.r * 0.2 && x.y > 0 && x.y < H) : undefined;
  for (const a of q.pl.actors) if (a.emote) { const face = faces.find((x) => x.who === a.who); if (face) spare.push(emoteSpot(face, a.face, faces).box); }
  return { f, faces: faces.filter((x) => x.r > 6 && x.x > -x.r && x.x < W + x.r && x.y > -x.r && x.y < H + x.r), ...(me ? { me } : {}), keep, spare, bodies, speaker: q.pl.speaker ?? null, board: q.board };
}

export type Caption = CaptionFit & { from: number; to: number; x: number; y: number; align: "center" | "left" | "right" };
type Hold = { f0: number; f1: number; /** the speaker's bubble, once for the hold */ bubble: BubbleSpot | null; said: string; talk: boolean; captions: Caption[] };
const holds = new WeakMap<SceneTimeline, Map<string, Hold[]>>();

/** the frames a new picture begins on, and the end */
const cutsOf = (shot: Shot | undefined, dur: number): number[] => [...new Set([0, ...(shot?.cam ?? []).filter((k) => !k.lens?.skip).filter((k, n) => n > 0 && (k.cut || k.lens)).map((k) => Math.min(dur, Math.ceil(k.t * dur - 1e-6))), dur])].sort((a, b) => a - b);
/** the holds of one scene, in seconds of the scene, with the places of their words */
function holdsOf(t: SceneTimeline, i: number, dur: number, from: number, level: Quality): Hold[] {
  let m = holds.get(t); if (!m) holds.set(t, (m = new Map())); const key = `${i}|${dur}|${from}`, had = m.get(key); if (had) return had;
  const scene = t.scenes[i], style = artStyle(t.template), fps = t.fps || 30, len = dur / fps, shot = t.staging?.shots[i] as Shot | undefined, cuts = cutsOf(shot, dur), phrases = phraseSpans(scene, len), line = scene.voiceover.trim(), out: Hold[] = [];
  const top = stampOn(shot) ? 318 : WORDS_TOP, box = !!style.words?.box; let last: { y: number; align: Caption["align"] } | null = null;
  for (let n = 0; n + 1 < cuts.length; n++) {
    const a = cuts[n], b = cuts[n + 1] - 1; if (b < a) continue; const mine = phrases.map((p) => ({ p, a: Math.max(a, Math.round(p.from * fps)), b: Math.min(b, Math.round(p.to * fps) - 1) })).filter((x) => x.b >= x.a), hold: Hold = { f0: a, f1: b, bubble: null, said: line, talk: false, captions: [] }; out.push(hold); if (!line || !mine.length) continue;
    // a few looks for each phrase: its first moment, its last and between
    const frames = new Set<number>(); for (const x of mine) { const k = Math.max(1, Math.min(4, Math.ceil((x.b - x.a) / 14))); for (let j = 0; j <= k; j++) frames.add(Math.round(x.a + ((x.b - x.a) * j) / k)); }
    const seen = (f: number): Seen[] => [seenAt(t, scene, i, f, dur, from, style, level)], first = [...frames].sort((x, y) => x - y).flatMap(seen);
    // somebody who jumps or is thrown is elsewhere between two looks: there it is looked at more closely, and only there
    const looks = first.flatMap((s, k) => [s, ...(first[k + 1] ? between(s, first[k + 1], seen) : [])]); if (!looks.length) continue;
    const talks = looks.filter((s) => s.speaker && !s.board), mes = talks.filter((s) => s.me);
    /* (a bubble holds what one can read at a glance; a longer speech runs as captions, a phrase at a time) */ if (talks.length && mes.length >= talks.length * 0.5 && (style.sheet || line.split(/\s+/).length <= 16)) {
      // whoever speaks, where they are most of the time; everything else wherever it is meanwhile
      const mid = (g: (s: Seen) => number) => { const l = mes.map(g).sort((x, y) => x - y); return l[l.length >> 1]; }, me: FaceBox = { who: mes[0].speaker!.who, x: mid((s) => s.me!.x), y: mid((s) => s.me!.y), r: mid((s) => s.me!.r) }, said = style.sheet ? longest(style, line) : line;
      const best = bubbleSpot(said, { who: me.who, x: me.x, face: mes[0].speaker!.face }, [me, ...looks.flatMap((s) => s.faces)], top, looks.flatMap((s) => [...s.keep, ...s.keep, ...s.spare.map((r) => thin(r))]));
      // (no free place for the box or its tail: then the line is told by the caption, which is not bound to a mouth)
      const over = looks.some((s) => s.faces.some((q) => overlapArea(best.box, headRect(q)) > 0.025 * rectArea(headRect(q)) || (!!s.me && q.who !== me.who && tailOver(best.box, s.me, best.down, q))) || s.keep.some((q) => overlapArea(best.box, core(q)) > 0.25 * rectArea(core(q))));
      if (best.me && !over) { hold.bubble = best; hold.talk = true; last = null; continue; }
    }
    const each = mine.map((x) => ({ x, l: looks.filter((s) => s.f >= x.a && s.f <= x.b), fits: new Map<string, CaptionFit>() })).filter((x) => x.l.length);
    // the words' usual home: in the empty picture right over the tallest head; low when an explainer's board has the top
    const crown = Math.min(H, ...looks.flatMap((s) => s.faces.map((q) => headRect(q).y0))), low = looks.some((s) => s.board);
    const cost = (e: (typeof each)[number], y: number, align: Caption["align"]): number => {
      const c = captionAt(e, y, align, box), r = rectOf(c); if (r.y1 > WORDS_END + 1) return 1e6; let bad = 0, worst = 0;
      for (const s of e.l) { let v = 0, on = 0; for (const q of s.faces) { const h = headRect(q), o = overlapArea(r, h); if (o > 0) on += 60 + (o / rectArea(h)) * 300; } worst = Math.max(worst, on); for (const q of s.keep) { const o = overlapArea(r, q) / Math.max(1, rectArea(q)); if (o > 0.02) v += 34 + o * 160; } for (const q of s.spare) v += (overlapArea(r, q) / rectArea(r)) * 9; for (const q of s.bodies) v += (overlapArea(r, q) / rectArea(r)) * 7; bad += v; }
      const home = low ? 1300 : crown - (r.y1 - r.y0) - 46; return worst + bad / e.l.length + (bad || worst ? 8 : 0) + (Math.abs(y - Math.max(top, Math.min(1380, home))) / H) * 9 + (align === "center" ? 0 : 5) + Math.max(0, 62 - c.size) * 0.5 + (c.lines > 2 ? 3 : 0) + (last && (last.align !== align || Math.abs(last.y - y) > 1) ? 1.6 : 0);
    };
    const places = (["center", "left", "right"] as const).flatMap((align) => Array.from({ length: Math.floor((1470 - top) / 45) + 1 }, (_, k) => ({ y: top + k * 45, align }))), table = places.map((p) => each.map((e) => cost(e, p.y, p.align))), sum = table.map((l) => l.reduce((x, y) => x + y, 0)), one = sum.indexOf(Math.min(...sum));
    each.forEach((e, k) => {
      // one place for the hold; a phrase leaves it only if it would lie on somebody there and not elsewhere
      let at = one; if (table[one][k] > 30) { const own = table.reduce((x, l, q) => (l[k] < table[x][k] ? q : x), one); if (table[own][k] < table[one][k] - 20) at = own; }
      const p = places[at]; hold.captions.push(captionAt(e, p.y, p.align, box));
    }); last = places[one];
  }
  if (m.size > 40) m.delete(m.keys().next().value!); m.set(key, out); return out;
}
/** the looks between two looks, where a head (or a hand at work) went further than its own size or came or went; no nearer together than four frames */
function between(a: Seen, b: Seen, seen: (f: number) => Seen[]): Seen[] {
  if (b.f - a.f <= 4) return []; const moved = a.faces.length !== b.faces.length || a.faces.some((q) => { const n = b.faces.find((x) => x.who === q.who); return !n || Math.hypot(n.x - q.x, n.y - q.y) > q.r * 0.6; }) || a.keep.length !== b.keep.length || a.keep.some((q, k) => Math.hypot(q.x0 + q.x1 - b.keep[k].x0 - b.keep[k].x1, q.y0 + q.y1 - b.keep[k].y0 - b.keep[k].y1) > (q.x1 - q.x0) * 1.2); if (!moved && b.f - a.f <= 6) return [];
  const m = seen(Math.round((a.f + b.f) / 2))[0]; return m ? [...between(a, m, seen), m, ...between(m, b, seen)] : [];
}
/** the longest sheet of a line that a style gives in parts: the box is made for it */
const longest = (style: Style, line: string): string => { let l = ""; for (let k = 0; k <= 12; k++) { const q = style.sheet!(line, k / 12); if (q.length > l.length) l = q; } return l || line; };
/** the middle of something: the hand itself, without the air round it */
const core = (r: Rect): Rect => { const w = (r.x1 - r.x0) * 0.12, h = (r.y1 - r.y0) * 0.1; return { x0: r.x0 + w, x1: r.x1 - w, y0: r.y0 + h, y1: r.y1 - h }; };
/** something that may be covered if need be counts by a part of itself */
const thin = (r: Rect): Rect => { const h = (r.y1 - r.y0) * 0.12, y = (r.y0 + r.y1) / 2; return { ...r, y0: y - h / 2, y1: y + h / 2 }; };
function captionAt(e: { x: { p: { text: string; from: number; to: number } }; fits: Map<string, CaptionFit> }, y: number, align: Caption["align"], box: boolean): Caption {
  const low = y > RAIL - 130, room = align === "center" ? (low ? ROOM_LOW : ROOM) : W * 0.5, k = String(room); let fit = e.fits.get(k); if (!fit) e.fits.set(k, (fit = captionFit(e.x.p.text, room, box))); return { ...fit, from: e.x.p.from, to: e.x.p.to, y, align, x: align === "center" ? W / 2 : align === "left" ? 46 : low ? W - 130 : W - 46 };
}
export const rectOf = (c: Caption): Rect => ({ x0: c.align === "center" ? c.x - c.w / 2 : c.align === "left" ? c.x : c.x - c.w, x1: c.align === "center" ? c.x + c.w / 2 : c.align === "left" ? c.x + c.w : c.x, y0: c.y, y1: c.y + c.h });

/** the words of one frame: the bubble or the caption, never both, each where it stands for the whole hold */
export function wordsAt(t: SceneTimeline, i: number, frame: number, dur: number, from: number, level: Quality): { bubble: BubbleSpot | null; caption: Caption | null } {
  const none = { bubble: null, caption: null }, scene = t.scenes[i], shot = t.staging?.shots[i] as Shot | undefined; if (!scene?.voiceover.trim()) return none;
  const l = holdsOf(t, i, dur, from, level), h = l.findLast((q) => q.f0 <= frame) ?? l[0]; if (!h) return none;
  if (h.talk) return { bubble: bubbleFade(scene.audioDurationSec, frame, t.fps || 30) > 0 ? h.bubble : null, caption: null };
  // a kinetic type track is the line's words on screen, and a caption overlay sits there itself: the caption would say them twice
  if ((shot?.type && !(shot as { show?: unknown }).show) || captionOverlay(shot)) return none;
  const sec = frame / (t.fps || 30); return { bubble: null, caption: h.captions.findLast((q) => q.from <= sec + 1e-6 && sec < q.to) ?? null };
}
/** the colour of the air before a crowd, where the style's own card does not pale it already */
const AIR: Record<string, readonly [string, number]> = { clay: ["#b9a994", 0.45], retro3d: ["#7f8ba3", 0.42], rubberHose: ["#b7a88c", 0.35] };
/**
 * A crowd behind somebody: who of it stands so that his head grows out of theirs, for as long as the camera holds. They are left out for
 * the whole hold, so nobody comes or goes while one looks. Nothing for a shot without a crowd or without leads.
 */
export function clearCrowd(t: SceneTimeline, i: number, dur: number, from: number): void {
  const shot = t.staging?.shots[i] as Shot | undefined, w = shot && (shot as { world?: { formations?: unknown[] } }).world?.formations?.length ? lensKit().worldOf(shot) : undefined; if (!w || behindLeads.has(w)) return;
  const games = gamesOf(w), scene = t.scenes[i], fps = t.fps || 30, style = artStyle(t.template), cuts = cutsOf(shot, dur), sets = new Map<number, ReadonlySet<string>>(), kit = lensKit(); if (!games) return;
  const outOf = (n: number): ReadonlySet<string> => {
    let had = sets.get(n); if (had) return had; const a = cuts[n], b = cuts[n + 1] - 1, hits = new Set<string>();
    for (const u of [0.04, 0.27, 0.5, 0.73, 0.96]) {
      const f = Math.max(a, Math.min(b, Math.round(a + (b - a) * u))), raw = shotFrame(t, scene, i, f, dur, from, style.head), faces = flatOf(raw).faces.filter((q) => q.r > 8 && q.x > -q.r && q.x < W + q.r); if (!faces.length) continue;
      const off = (raw.pl as Worldly).off, cam = raw.lens ? raw.lens.cam : raw.cam, flat = !!w.arena && cam.kind !== "lens", now = (raw.pl as Worldly).world ?? kit.worldAt(w, { sec: f / fps, dur: dur / fps, seed: raw.pl.seed });
      const many = games.manyAt(w, { sec: f / fps, dur: dur / fps, seed: raw.pl.seed, q: { crowd: { real: 14, cards: 40 } }, backdrop: raw.pl.plan.backdrop, cast: Object.values(now.supports).map((q) => q.at), plain: true });
      many?.formations.forEach((q, k) => { const area = w.formations![k].area, size = games.sizeAt(Math.max(area[1], area[3])); for (const m of q.now.members) { const p0 = fromMetres([m.at[0], (m.at[1] + 1.55) * size, m.at[2]]), p = flat ? onPage(p0) : p0, s = kit.project(cam, off ? [p[0] - off[0] * METRE, p[1] - off[1] * METRE, p[2]] : p), r = s.k * METRE * 0.15 * size; if (s.z < 0.6) continue; if (faces.some((h) => Math.hypot((s.x - h.x) / 1.1, (s.y - h.y + h.r * 0.15) / 1.3) < h.r * 1.08 + r)) hits.add(`${q.id}.${m.i}`); } });
    }
    sets.set(n, (had = hits)); return had;
  };
  const people = Object.values(shot!.actors ?? {}).some((l) => l.some((k) => k.at && !/^off/.test(k.at))); if (!people) return;
  behindLeads.set(w, { out: (sec) => outOf(Math.max(0, cuts.findLastIndex((c, n) => n < cuts.length - 1 && c <= Math.round(sec * fps)))), ...(AIR[t.template] ? { air: AIR[t.template] } : {}) });
}
/** (measure) the boxes of the words of one frame, with the picture they lie on */
export function wordBoxes(t: SceneTimeline, i: number, frame: number, dur: number, from: number, level: Quality) {
  clearCrowd(t, i, dur, from); const style = artStyle(t.template), scene = t.scenes[i], look = (f: number) => flatOf(shotFrame(t, scene, i, f, dur, from, style.head)), sfs = shotFrame(t, scene, i, frame, dur, from, style.head), sf0 = flatOf(sfs), w = wordsAt(t, i, frame, dur, from, level), page = pageAt(style, sf0, dur, t.fps || 30, ownOf(t, style, sfs.pl.shot), level, look);
  return { bubble: w.bubble?.box ?? null, down: w.bubble?.down ?? true, cap: w.caption && !style.mute?.() ? { ...rectOf(w.caption), from: w.caption.from, to: w.caption.to, size: w.caption.size } : null, sf0, page, sfs };
}
