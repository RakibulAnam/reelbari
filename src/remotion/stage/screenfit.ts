import { H, W } from "./catalog";
import { CAPTION_LOW, CAPTION_TOP } from "./frame2d";

/**
 * Where the words and marks laid over the picture go (screen px, 1080×1920), so none of them sits on a face:
 * the speech bubble, the one-word caption, a shot's fx word, a comic sound word and an emote mark. Pure numbers,
 * shared by Stage.tsx (which draws them) and scripts/check-overlap.ts (which measures them), so the check sees
 * exactly what is drawn.
 */
export type FaceBox = { who: string; x: number; y: number; r: number };
export type Rect = { x0: number; y0: number; x1: number; y1: number };

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const rectArea = (b: Rect) => Math.max(0, b.x1 - b.x0) * Math.max(0, b.y1 - b.y0);
export const overlapArea = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
/** how far (in face radii) a sound or fx word keeps from a face: a drawn head's hair and ears reach past its radius */
export const WORD_FACE_MARGIN = 1.25;
/** a face as a box, `m` times its radius each way */
export const faceRect = (f: { x: number; y: number; r: number }, m = 1): Rect => ({ x0: f.x - f.r * m, y0: f.y - f.r * m, x1: f.x + f.r * m, y1: f.y + f.r * m });
/** how much of the faces (with a margin) a box hides, in px² */
export const faceCover = (b: Rect, faces: readonly FaceBox[], m = 1.08) => faces.reduce((s, f) => s + overlapArea(b, faceRect(f, m)), 0);

/** a head as it is drawn: hair, a bun, a cap or a halo stand well over the round of the face */
export const headRect = (f: { x: number; y: number; r: number }): Rect => ({ x0: f.x - f.r * 1.35, y0: f.y - f.r * 1.6, x1: f.x + f.r * 1.35, y1: f.y + f.r * 1.08 });

// ───────────── emote marks ─────────────
/** an emote mark's drawn half-size for a face of radius r (EmoteMark: a 160 px box scaled by `size`) */
export const emoteSize = (r: number) => Math.max(0.7, Math.min(1.25, r / 110));
/**
 * Where a person's emote mark goes: beside the top of their head on the side they face, kept wholly inside the
 * frame; when that side is under the speech bubble or on somebody else's face it goes to the other side, or level
 * with the face.
 */
export function emoteSpot(f: FaceBox, face: 1 | -1, faces: readonly FaceBox[], avoid: readonly Rect[] = []): { x: number; y: number; size: number; box: Rect } {
  const size = emoteSize(f.r), half = 80 * size * 0.9;
  const at = (side: number, low = false) => {
    const x = clamp(f.x + side * f.r * (low ? 1.0 + half / Math.max(1, f.r) : 0.9), half + 8, W - half - 8), y = clamp(low ? f.y - f.r * 0.2 : f.y - f.r * 1.05, half + 8, H - half - 8);
    const box = { x0: x - half, y0: y - half, x1: x + half, y1: y + half };
    const bad = avoid.reduce((s, b) => s + overlapArea(box, b), 0) + faceCover(box, faces.filter((o) => o.who !== f.who), 0.9);
    return { x, y, size, box, bad };
  };
  const a = at(face);
  if (a.bad <= 0) return a;
  // the other side, then level with the face on either side (out from under a bubble above the head)
  let best = a;
  for (const c of [at(-face), at(face, true), at(-face, true)]) { if (c.bad < best.bad - 1) best = c; if (best.bad <= 0) break; }
  return best;
}

// ───────────── the speech bubble ─────────────
export type BubbleSpot = { x: number; y: number; bw: number; bh: number; zoom: number; hx: number; down: boolean; cost: number; me: FaceBox | undefined; box: Rect; /** what each place would cost; one of them by its number (`pick`) keeps a bubble where it is while faces move a little */ costs: number[] };
/** does the tail of a box, from its edge to the mouth of whoever speaks, run over this head */
export function tailOver(r: Rect, me: { x: number; y: number; r: number }, down: boolean, f: { x: number; y: number; r: number }): boolean {
  const ax = clamp(me.x, r.x0 + 40, Math.max(r.x0 + 40, r.x1 - 40)), ay = down ? r.y1 : r.y0, bx = me.x, by = down ? me.y - me.r * 0.9 : me.y + me.r * 0.9, l = (bx - ax) ** 2 + (by - ay) ** 2 || 1, u = clamp(((f.x - ax) * (bx - ax) + (f.y - ay) * (by - ay)) / l, 0, 1);
  return Math.hypot(ax + (bx - ax) * u - f.x, ay + (by - ay) * u - f.y) < f.r * 1.05;
}
/**
 * The speech bubble goes where it covers nobody's face (nor an emote mark), near its speaker, above the face when it
 * can. While the speaker's face is not in the picture there is none (`me` unset, an empty box): its tail could only point
 * at a thing or at somebody else. `topMin`: a time stamp owns the top of the frame.
 */
export function bubbleSpot(said: string, speaker: { who: string; x: number; face: 1 | -1 }, faces: readonly FaceBox[], topMin = 60, avoid: readonly Rect[] = [], most = 800, pick?: number): BubbleSpot {
  const me = faces.find((f) => f.who === speaker.who && f.x > f.r * 0.2 && f.x < W - f.r * 0.2 && f.y > 0 && f.y < H);
  // a long line gets smaller type and a wider box, never a wall of text
  const zoom = said.length > 70 ? 0.74 : said.length > 44 ? 0.86 : 1, cw = 30 * zoom, hx = me ? me.x : speaker.x < W / 2 ? 0 : W;
  const full = Math.max(300, Math.min(most, 170 + said.length * cw)), one = (w: number) => { const bw = w / zoom; return { bw, bh: Math.ceil((said.length * cw) / (bw * zoom - 80)) * 68 * zoom + 84 }; };
  // the box as drawn: scaled by `zoom` about the tail point
  const drawn = (x: number, y: number, down: boolean, bw: number, bh: number): Rect => {
    const ox = clamp(hx - x, 0, bw), oy = down ? bh : 0;
    return { x0: x + ox * (1 - zoom), y0: y + oy * (1 - zoom), x1: x + ox * (1 - zoom) + bw * zoom, y1: y + oy * (1 - zoom) + bh * zoom };
  };
  let best = { x: 0, y: 0, cost: Infinity, down: true, ...one(full) };
  const costs: number[] = []; let n = -1;
  // beside a neighbour's head there is often no room for the whole width close by: then a narrower box with more lines, right over whoever speaks, before one far up in the sky on a long tail
  for (const [i, w] of [full, Math.min(full, 600), Math.min(full, 470)].entries()) {
    const { bw, bh } = one(w), dw = bw * zoom;
    // where the box as drawn may stand (it is scaled about the tail point, so a long line's layout box is wider than the picture)
    const xs = [hx - dw / 2 + speaker.face * 50, hx - dw / 2 - 220, hx - dw / 2 + 220, 36, W - dw - 36].map((x) => (clamp(x, 30, W - dw - 30) - hx * (1 - zoom)) / zoom);
    // (the last but one: right over the tallest head near them, for somebody who sits low beside others)
    const tops = me ? Math.min(...faces.filter((f) => f.y <= me.y + me.r && Math.abs(f.x - me.x) < dw + 160).map((f) => f.y - f.r * 1.6)) : 0;
    const ys = me ? [me.y - me.r - bh - 64, me.y - me.r - bh - 170, 90, 230, 400, tops - bh - 24, me.y + me.r + 80] : [90, 230];
    if (!i) { best.x = xs[0]; best.y = topMin > 60 ? Math.max(topMin, ys[0]) : ys[0]; }
    for (const y of ys) for (const x0 of xs) {
      // (whatever the scaling about the tail point does to it, the box as drawn is whole in the picture)
      let x = x0; for (let k = 0; k < 3; k++) { const q = drawn(x, 0, true, bw, bh), out = Math.max(0, 26 - q.x0) - Math.max(0, q.x1 - (W - 26)); if (!out) break; x += out / (k ? 1 : zoom); }
      n++; costs[n] = 1e7; if (y < topMin || y + bh > 1560) continue;
      const down = !me || y + bh / 2 < me.y;
      const r = drawn(x, y, down, bw, bh);
      // how much of any face (with a margin) or emote mark the box would hide
      // (hair counts too, but less than a face: a bubble just touching the hair of whoever speaks beats one on the other side of the picture)
      const cover = faceCover(r, faces) + faces.reduce((s, f) => s + overlapArea(r, headRect(f)), 0) * 0.35 + avoid.reduce((s, b) => s + overlapArea(r, b), 0);
      // near the speaker is best, a tail longer than a head is tall looks lost; over their body (below the face) is the last resort
      const gap = me ? Math.abs((down ? y + bh : y) - (down ? me.y - me.r : me.y + me.r)) : 0, far = me ? Math.abs((r.x0 + r.x1) / 2 - me.x) * 0.5 + Math.max(0, r.x0 + 40 - me.x, me.x - r.x1 + 40) * 3 + gap * 0.4 + Math.max(0, gap - Math.max(190, me.r * 2)) * 1.6 : 0;
      // the tail belongs to the box: it does not run over somebody else's head on its way
      const crossed = me ? faces.filter((f) => f.who !== me.who && tailOver(r, me, down, f)).length : 0;
      const cost = cover * 0.5 + far + (down ? 0 : 1200) + i * 70 + (crossed ? 3000 : 0);
      costs[n] = cost; if (pick === undefined ? cost < best.cost : n === pick) best = { x, y, cost, down, bw, bh };
    }
  }
  return { ...best, zoom, hx, me, box: !me ? { x0: 0, y0: 0, x1: 0, y1: 0 } : drawn(best.x, best.y, best.down, best.bw, best.bh), costs };
}

// ───────────── the one-word caption ─────────────
/** the band the caption (a phrase on one or two lines) at `top` (share of the frame height) covers, screen px */
export const captionBand = (top: number): Rect => ({ x0: 60, x1: W - 60, y0: top * H - 12, y1: top * H + 184 });
/**
 * Where the one-word caption goes (share of the frame height): the usual band low in the picture, or the bottom
 * when words are on screen; when a face is in that band (a small creature, somebody fallen, a low wide) it moves to
 * the first band clear of every face: the bottom, then above the people, then the top.
 */
export function captionTop(faces: readonly FaceBox[], low: boolean, avoid: readonly Rect[] = [], crown?: number): number {
  // bodies as broad as they are drawn (recipe styles) leave no free band at their waist: the words go in the empty
  // picture over the tallest head, in steps, so they do not bob along with it
  if (!low && crown !== undefined) { const t = (Math.floor((crown - 215) / 48) * 48) / H; if (t >= 0.06) { const o = [t, t - 0.1].filter((v) => v >= 0.06), hit = (v: number) => avoid.reduce((s, b) => s + overlapArea(captionBand(v), b), 0); return Math.min(0.62, o.find((v) => hit(v) <= 0) ?? t); } }
  const order = low ? [CAPTION_LOW, CAPTION_TOP, 0.6, 0.2] : [CAPTION_TOP, CAPTION_LOW, 0.6, 0.2];
  const cost = (t: number) => faceCover(captionBand(t), faces, 0.95) + avoid.reduce((s, b) => s + overlapArea(captionBand(t), b), 0);
  let best = order[0], bc = cost(best);
  for (const t of order) { if (bc <= 0) break; const c = cost(t); if (c < bc - 1) { best = t; bc = c; } }
  return best;
}

// ───────────── a shot's fx word ─────────────
/** the box an fx word (104 px type in a 600 px wide box) fills, left/top being the box's corner */
export const fxRect = (text: string, left: number, top: number): Rect => { const tw = Math.min(600, text.length * 58 + 60); return { x0: left + (600 - tw) / 2, x1: left + (600 - tw) / 2 + tw, y0: top, y1: top + 135 }; };
/**
 * Where a shot's fx word (a written sound: "আজান", "FIZZ!") goes: at the piece it comes from, or, when that would
 * print it on a face or the bubble, just above it, beside it or below it, wherever is clear.
 */
export function fxSpot(text: string, at: { x: number; y: number }, faces: readonly FaceBox[], avoid: readonly Rect[] = []): { left: number; top: number } {
  const L = (x: number) => clamp(x - 300, 20, W - 620), T = (y: number) => clamp(y, 200, 1300);
  const tries = [[at.x, at.y - 60], [at.x, at.y - 260], [at.x - 330, at.y - 60], [at.x + 330, at.y - 60], [at.x, at.y + 140], [at.x, at.y - 460], [at.x - 330, at.y - 300], [at.x + 330, at.y - 300]];
  let best = { left: L(tries[0][0]), top: T(tries[0][1]) }, bc = Infinity;
  for (const [x, y] of tries) {
    const s = { left: L(x), top: T(y) }, r = fxRect(text, s.left, s.top);
    const c = faceCover(r, faces, WORD_FACE_MARGIN) + avoid.reduce((n, b) => n + overlapArea(r, b), 0);
    if (c < bc - 1) { best = s; bc = c; }
    if (bc <= 0) break;
  }
  return best;
}
