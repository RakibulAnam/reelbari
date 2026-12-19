/**
 * Where the words of a kinetic type page sit (MASTER §1.9.5 `layout`): pure geometry on measured word widths.
 *
 * Layouts (the contract's words, plus three named paths for songs):
 *   stack            lines centred in the box (quotes, explainer key words)
 *   cascade          short lines stepping down like stairs (a poem)
 *   orbit            words round an ellipse that turns slowly
 *   path:<id>        words riding a curve: arc, wave, aurora_curtain, diagonal, spiral
 *   on:<surface>     a stack inside a surface's box (a board, a wall, the sky) the caller names
 *   path:lyric       a song line big in the middle, the next line small under it
 *   path:karaoke     the same, all words up at once, filled with colour as they are sung
 *   path:big_word    one word at a time, as big as the frame allows (trailer cards, a rap's key word)
 * A word is never broken across lines; a page that does not fit shrinks (down to half size) instead.
 */

export type Box = { x: number; y: number; w: number; h: number };
export type KLayoutKind = "stack" | "cascade" | "orbit" | "path" | "on" | "lyric" | "karaoke" | "big_word";
export type KLayout = { kind: KLayoutKind; path?: string; surface?: string };

export const KINETIC_PATHS = ["arc", "wave", "aurora_curtain", "diagonal", "spiral"] as const;

/** Reads a layout word as the contract or a person writes it. Unknown: stack. */
export function readLayout(v: unknown): KLayout {
  const s = typeof v === "string" ? v.trim().toLowerCase() : "";
  const id = s.replace(/^(path|on):/, "");
  if (["lyric", "lyrics"].includes(id) && (s.startsWith("path:") || s === id)) return { kind: "lyric" };
  if (id === "karaoke" && (s.startsWith("path:") || s === id)) return { kind: "karaoke" };
  if (["big_word", "big", "bigword"].includes(id) && (s.startsWith("path:") || s === id)) return { kind: "big_word" };
  if (s.startsWith("path:") && id) return { kind: "path", path: id };
  if (s.startsWith("on:") && id) return { kind: "on", surface: id };
  if (s === "cascade" || s === "orbit") return { kind: s };
  return { kind: "stack" };
}

/** how many words share the screen in a layout */
export const PER_PAGE: Record<KLayoutKind, number> = { stack: 6, cascade: 6, orbit: 6, path: 7, on: 5, lyric: 10, karaoke: 10, big_word: 1 };

/** a placed word: its centre x, baseline y, turn (degrees), scale and the font size it is drawn at */
export type Placed = { cx: number; y: number; rot: number; scale: number; size: number };

/** the stressed word's extra scale */
export const STRESS_SCALE = 1.32;

type In = { w: number; stress: boolean };

function wrap(words: In[], maxW: number, gap: number, f: number, maxPerLine = 99): number[][] {
  const lines: number[][] = [];
  let cur: number[] = [], curW = 0;
  words.forEach((wd, k) => {
    const ww = wd.w * f * (wd.stress ? STRESS_SCALE : 1);
    const next = cur.length ? curW + gap * f + ww : ww;
    if (cur.length && (next > maxW || cur.length >= maxPerLine)) { lines.push(cur); cur = [k]; curW = ww; }
    else { cur.push(k); curW = next; }
  });
  if (cur.length) lines.push(cur);
  return lines;
}

const lineWidth = (ix: number[], words: In[], gap: number, f: number) => ix.reduce((a, k, j) => a + words[k].w * f * (words[k].stress ? STRESS_SCALE : 1) + (j ? gap * f : 0), 0);

/** a point and direction on a named path, in the box's 0..1 space */
function pathPoint(id: string, u: number): [number, number] {
  switch (id) {
    case "arc": return [0.08 + 0.84 * u, 0.66 - 0.36 * Math.sin(Math.PI * u)];
    case "aurora_curtain": return [0.08 + 0.84 * u, 0.36 + 0.08 * Math.sin(2 * Math.PI * 1.1 * u) + 0.22 * u];
    case "diagonal": return [0.1 + 0.8 * u, 0.22 + 0.56 * u];
    case "spiral": { const r = 0.42 * (1 - 0.65 * u), a = -Math.PI / 2 + 2.3 * Math.PI * u; return [0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a) * 0.8]; }
    default: return [0.06 + 0.88 * u, 0.5 + 0.07 * Math.sin(2 * Math.PI * u)];
  }
}

/** Places one page's words. `size` is the font size the widths were measured at. */
export function placePage(words: In[], layout: KLayout, box: Box, size: number, opts: { phase?: number } = {}): { placed: Placed[]; size: number } {
  const n = words.length;
  if (!n) return { placed: [], size };
  const gap = size * 0.32;
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  const at = (f: number, list: { cx: number; y: number; rot?: number }[]) => ({
    placed: list.map((p, k) => ({ cx: p.cx, y: p.y, rot: p.rot ?? 0, scale: words[k].stress ? STRESS_SCALE : 1, size: size * f })),
    size: size * f,
  });

  if (layout.kind === "big_word") {
    const w = Math.max(1, ...words.map((x) => x.w));
    const f = Math.max(0.5, Math.min(2.4, (box.w * 0.86) / w));
    return { placed: words.map(() => ({ cx, y: cy + size * f * 0.35, rot: 0, scale: 1, size: size * f })), size: size * f };
  }

  if (layout.kind === "orbit") {
    const rx = box.w * 0.34, ry = Math.min(box.h * 0.3, rx * 0.9);
    const f = Math.min(1, (2 * Math.PI * rx * 0.8) / Math.max(1, words.reduce((a, x) => a + x.w + gap, 0)));
    const ph = opts.phase ?? 0;
    return at(Math.max(0.5, f), words.map((_, k) => {
      const a = -Math.PI / 2 + (k * 2 * Math.PI) / n + ph;
      return { cx: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) + size * 0.35 };
    }));
  }

  if (layout.kind === "path") {
    const id = layout.path ?? "wave";
    // sample the curve for its length
    const N = 64;
    const pts = Array.from({ length: N + 1 }, (_, i) => { const [u, v] = pathPoint(id, i / N); return [box.x + u * box.w, box.y + v * box.h] as [number, number]; });
    const cum = [0];
    for (let i = 1; i <= N; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = cum[N];
    const S = words.reduce((a, x, k) => a + x.w * (x.stress ? STRESS_SCALE : 1) + (k ? gap : 0), 0);
    const f = Math.max(0.5, Math.min(1, (L * 0.94) / Math.max(1, S)));
    const pointAt = (s: number) => {
      const target = Math.max(0, Math.min(L, s));
      let i = 1;
      while (i < N && cum[i] < target) i++;
      const k = (target - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
      const x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, y = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k;
      const rot = (Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]) * 180) / Math.PI;
      return { x, y, rot };
    };
    let s = (L - S * f) / 2;
    return at(f, words.map((x) => {
      const ww = x.w * f * (x.stress ? STRESS_SCALE : 1);
      const p = pointAt(s + ww / 2);
      s += ww + gap * f;
      // keep text readable: never turned past ±35°
      return { cx: p.x, y: p.y + size * f * 0.3, rot: Math.max(-35, Math.min(35, p.rot)) };
    }));
  }

  // stack, on, cascade, lyric, karaoke: lines of words
  const oneLine = layout.kind === "lyric" || layout.kind === "karaoke";
  for (let f = oneLine ? 1.25 : 1; f >= 0.5; f *= 0.92) {
    const lh = size * f * (layout.kind === "cascade" ? 1.55 : 1.5);
    const maxW = layout.kind === "cascade" ? box.w * 0.66 : box.w;
    const lines = oneLine ? [words.map((_, k) => k)] : wrap(words, maxW, gap, f, layout.kind === "cascade" ? 2 : 99);
    const widths = lines.map((l) => lineWidth(l, words, gap, f));
    const lineH = lines.map((l) => lh * (l.some((k) => words[k].stress) ? 1.12 : 1));
    const height = lineH.reduce((a, b) => a + b, 0);
    if ((Math.max(...widths) > box.w || height > box.h) && f * 0.92 >= 0.5) continue;
    const list: { cx: number; y: number }[] = new Array(n);
    let y = cy - height / 2;
    lines.forEach((l, li) => {
      y += lineH[li];
      // cascade: each line steps right, like stairs
      const left = layout.kind === "cascade" ? box.x + (box.w - widths[li]) * (lines.length > 1 ? li / (lines.length - 1) : 0.5) : cx - widths[li] / 2;
      let x = left;
      l.forEach((k, j) => {
        const ww = words[k].w * f * (words[k].stress ? STRESS_SCALE : 1);
        if (j) x += gap * f;
        list[k] = { cx: x + ww / 2, y: y - lh * 0.28 };
        x += ww;
      });
    });
    return at(f, list);
  }
  return at(0.5, words.map(() => ({ cx, y: cy })));
}
