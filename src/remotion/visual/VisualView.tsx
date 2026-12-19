import React from "react";
import { FONT_STACK } from "../fonts";
import type { Visual } from "../schema";

/**
 * Draws an explainer visual (a number, bars, a line, a donut, a pictogram, a timeline, versus, a process, a ranked
 * card, kinetic text, a scale comparison or an illustrative map) inside a box, animated from the scene's start.
 * Every art style uses this one renderer with its own look (`VisualLook`): Stickman ink on paper, Sketchbook
 * ballpoint, Flat paint, the 3D style as a toon board. Motion follows explainer practice:
 * nothing moves linearly, entrances overshoot a little, values count up, one focus colour, the rest muted.
 */
export type VisualLook = {
  ink: string;
  paper: string;
  /** the focus colour */
  accent: string;
  /** the second colour (versus, the other side) */
  accent2: string;
  muted: string;
  /** stroke width */
  line: number;
  /** a card behind the visual */
  card: boolean;
  /** text on the card */
  text: string;
  language: "bn" | "en";
};

type Box = { x: number; y: number; w: number; h: number };
const FPS = 30;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const expo = (u: number) => (u >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp(u)));
const back = (u: number) => { const c = 1.6, x = clamp(u) - 1; return 1 + (c + 1) * x * x * x + c * x * x; };
const inOut = (u: number) => { const x = clamp(u); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
/** 0..1 progress of an entrance that starts at `start` frames and lasts `len` frames */
const at = (n: number, start: number, len: number) => clamp((n - start) / len);

export function formatNumber(v: number, lang: "bn" | "en", decimals = 0): string {
  const big = Math.abs(v) >= 1e7;
  try {
    return new Intl.NumberFormat(lang === "bn" ? "bn-BD" : "en-US", big ? { notation: "compact", maximumFractionDigits: 1 } : { maximumFractionDigits: decimals, minimumFractionDigits: decimals }).format(v);
  } catch {
    return v.toFixed(decimals);
  }
}

/** A few drawn icons for pictograms, numbers and scale comparisons (anything else is a dot). */
export const Glyph: React.FC<{ name: string; x: number; y: number; s: number; fill: string; stroke: string; line: number }> = ({ name, x, y, s, fill, stroke, line }) => {
  const k = name.toLowerCase();
  const sw = { stroke, strokeWidth: line, strokeLinejoin: "round" as const, strokeLinecap: "round" as const, vectorEffect: "non-scaling-stroke" as const };
  const g = (children: React.ReactNode) => <g transform={`translate(${x} ${y}) scale(${s / 100})`}>{children}</g>;
  if (/person|people|man|woman|child|student|worker|মানুষ|জন/.test(k)) return g(<><circle cx={0} cy={-28} r={16} fill={fill} {...sw} /><path d="M-24 40 Q-24 -6 0 -6 Q24 -6 24 40 Z" fill={fill} {...sw} /></>);
  if (/house|home|building|বাড়ি|ঘর/.test(k)) return g(<><path d="M-34 -4 L0 -36 L34 -4 Z" fill={fill} {...sw} /><rect x={-26} y={-4} width={52} height={42} fill={fill} {...sw} /><rect x={-8} y={14} width={16} height={24} fill={stroke} /></>);
  if (/taka|money|cash|coin|টাকা|৳|\$|dollar/.test(k)) return g(<><circle cx={0} cy={0} r={36} fill={fill} {...sw} /><text x={0} y={14} textAnchor="middle" fontSize={44} fontWeight={800} fill={stroke} style={{ fontFamily: FONT_STACK }}>৳</text></>);
  if (/car|bus|vehicle|গাড়ি/.test(k)) return g(<><path d="M-40 10 L-30 -14 L26 -14 L40 10 Z" fill={fill} {...sw} /><rect x={-44} y={6} width={88} height={18} rx={6} fill={fill} {...sw} /><circle cx={-24} cy={26} r={9} fill={stroke} /><circle cx={24} cy={26} r={9} fill={stroke} /></>);
  if (/tree|forest|গাছ/.test(k)) return g(<><rect x={-6} y={4} width={12} height={34} fill={stroke} /><circle cx={0} cy={-14} r={30} fill={fill} {...sw} /></>);
  if (/phone|mobile|ফোন/.test(k)) return g(<><rect x={-20} y={-36} width={40} height={72} rx={8} fill={fill} {...sw} /><circle cx={0} cy={26} r={4} fill={stroke} /></>);
  if (/book|study|বই/.test(k)) return g(<><path d="M0 -24 Q-20 -34 -40 -26 L-40 28 Q-20 20 0 30 Q20 20 40 28 L40 -26 Q20 -34 0 -24 Z" fill={fill} {...sw} /><path d="M0 -24 L0 30" {...sw} fill="none" /></>);
  if (/heart|love|health|হৃদ/.test(k)) return g(<path d="M0 32 C-60 -6 -22 -44 0 -16 C22 -44 60 -6 0 32 Z" fill={fill} {...sw} />);
  if (/star|top|best|তারা/.test(k)) return g(<path d="M0 -38 L11 -12 L38 -12 L16 5 L24 32 L0 16 L-24 32 L-16 5 L-38 -12 L-11 -12 Z" fill={fill} {...sw} />);
  if (/drop|water|rain|পানি/.test(k)) return g(<path d="M0 -38 C14 -14 30 2 30 16 A30 26 0 0 1 -30 16 C-30 2 -14 -14 0 -38 Z" fill={fill} {...sw} />);
  if (/flag|country|দেশ/.test(k)) return g(<><path d="M-30 40 L-30 -40" {...sw} fill="none" /><rect x={-30} y={-40} width={60} height={40} fill={fill} {...sw} /><circle cx={-4} cy={-20} r={10} fill={stroke} opacity={0.8} /></>);
  if (/bolt|power|energy|electric|বিদ্যুৎ/.test(k)) return g(<path d="M8 -40 L-24 6 L0 6 L-8 40 L24 -6 L0 -6 Z" fill={fill} {...sw} />);
  if (/clock|time|year|সময়/.test(k)) return g(<><circle cx={0} cy={0} r={36} fill={fill} {...sw} /><path d="M0 0 L0 -22 M0 0 L16 8" {...sw} fill="none" /></>);
  return g(<circle cx={0} cy={0} r={30} fill={fill} {...sw} />);
};

const Txt: React.FC<{ x: number; y: number; size: number; fill: string; children: React.ReactNode; anchor?: "start" | "middle" | "end"; weight?: number; opacity?: number; stroke?: string }> = ({ x, y, size, fill, children, anchor = "middle", weight = 700, opacity = 1, stroke }) => (
  <text x={x} y={y} textAnchor={anchor} fontSize={size} fontWeight={weight} fill={fill} opacity={opacity} stroke={stroke} strokeWidth={stroke ? size * 0.12 : undefined} paintOrder="stroke" style={{ fontFamily: FONT_STACK }}>{children}</text>
);

export const VisualView: React.FC<{ v: Visual; n: number; dur: number; look: VisualLook; box: Box }> = ({ v, n, dur, look: L, box }) => {
  // a chart with no numbers at all (every bar 0) would be an empty grid: its title says the point as a headline card
  if ((v.kind === "bars" || v.kind === "rank" || v.kind === "line" || v.kind === "donut" || v.kind === "pictogram") && v.title && v.items.length && v.items.every((it) => !it.value) && !(v.points ?? []).some((p) => !!p)) {
    return <VisualView v={{ ...v, kind: "text", items: [] }} n={n} dur={dur} look={L} box={box} />;
  }
  const { x, y, w, h } = box;
  const fmt = (val: number) => `${v.prefix}${formatNumber(val, L.language, v.decimals)}${v.unit ? ` ${v.unit}` : ""}`;
  // a prefix that already hedges the number (">", "<", "~", "প্রায়") needs no second "≈"
  const approx = v.approx && !/^\s*(?:[<>≈~≥≤]|প্রায়|about|over|under)/i.test(v.prefix ?? "") ? "≈ " : "";
  const titleH = v.title ? 120 : 0;
  const footH = v.source ? 70 : 0;
  const inner = { x: x + 40, y: y + titleH + 30, w: w - 80, h: h - titleH - footH - 60 };
  const sw = { stroke: L.ink, strokeWidth: L.line, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  const tIn = back(at(n, 0, 12));
  const items = v.items.filter((it) => it.label);

  let body: React.ReactNode = null;
  switch (v.kind) {
    case "number": {
      const val = v.value ?? items[0]?.value ?? 0;
      const u = expo(at(n, 6, 36));
      const land = n > 42 ? 1 + 0.08 * Math.exp(-(n - 42) / 5) * Math.cos((n - 42) / 2) : 1;
      const cy = inner.y + inner.h * 0.45;
      body = (
        <g>
          {v.icon ? <Glyph name={v.icon} x={inner.x + inner.w / 2} y={cy - 230} s={150 * tIn} fill={L.accent} stroke={L.ink} line={L.line} /> : null}
          <g transform={`translate(${inner.x + inner.w / 2} ${cy}) scale(${land})`}>
            <Txt x={0} y={60} size={Math.min(200, (inner.w / Math.max(4, fmt(val).length + 2)) * 1.8)} fill={L.accent} weight={900} stroke={L.card ? undefined : L.paper}>{approx}{fmt(val * u)}</Txt>
          </g>
          {items[0]?.note || items[0]?.label ? <Txt x={inner.x + inner.w / 2} y={cy + 170} size={50} fill={L.text} opacity={at(n, 30, 12)}>{items[0]?.note || items[0]?.label}</Txt> : null}
        </g>
      );
      break;
    }
    case "bars": case "rank": {
      const list = items.slice(0, 6);
      const max = Math.max(1, ...list.map((it) => Math.abs(it.value ?? 0)));
      const row = Math.min(150, inner.h / Math.max(1, list.length));
      const labelW = inner.w * 0.34;
      const focus = v.kind === "rank" ? 0 : list.reduce((b, it, i) => ((it.value ?? 0) > (list[b].value ?? 0) ? i : b), 0);
      body = (
        <g>
          {list.map((it, i) => {
            const u = back(at(n, 8 + i * 4, 20));
            const len = ((inner.w - labelW - 230) * Math.abs(it.value ?? 0)) / max;
            const ry = inner.y + i * row + row * 0.2;
            const col = i === focus ? L.accent : L.muted;
            return (
              <g key={i} opacity={at(n, 6 + i * 4, 6)}>
                {v.kind === "rank" ? <Txt x={inner.x + 24} y={ry + row * 0.42} size={row * 0.42} fill={L.accent} weight={900} anchor="start">#{i + 1}</Txt> : null}
                <Txt x={inner.x + labelW - 16} y={ry + row * 0.42} size={Math.min(46, row * 0.34, ((labelW - 16) / Math.max(4, it.label.length)) * 1.75)} fill={L.text} anchor="end">{it.label}</Txt>
                <rect x={inner.x + labelW} y={ry} width={Math.max(4, len * u)} height={row * 0.56} rx={row * 0.12} fill={col} {...sw} />
                <Txt x={inner.x + labelW + Math.max(4, len * u) + 14} y={ry + row * 0.42} size={Math.min(42, row * 0.3)} fill={L.text} anchor="start" opacity={at(n, 20 + i * 4, 8)}>{approx}{fmt((it.value ?? 0) * expo(at(n, 8 + i * 4, 26)))}</Txt>
              </g>
            );
          })}
        </g>
      );
      break;
    }
    case "line": {
      const pts = v.points.length >= 2 ? v.points : items.map((it) => ({ x: it.label, y: it.value ?? 0 }));
      if (pts.length < 2) break;
      const ys = pts.map((p) => p.y);
      const lo = Math.min(0, ...ys), hi = Math.max(...ys) || 1;
      const X = (i: number) => inner.x + 30 + (i / (pts.length - 1)) * (inner.w - 60);
      const Y = (val: number) => inner.y + inner.h - 60 - ((val - lo) / (hi - lo || 1)) * (inner.h - 140);
      const u = inOut(at(n, 8, Math.max(30, dur * 0.55)));
      const reach = u * (pts.length - 1);
      const k = Math.floor(reach), f = reach - k;
      const drawn = pts.slice(0, k + 1).map((p, i) => [X(i), Y(p.y)] as const);
      if (k < pts.length - 1) drawn.push([X(k) + (X(k + 1) - X(k)) * f, Y(pts[k].y) + (Y(pts[k + 1].y) - Y(pts[k].y)) * f]);
      const tip = drawn[drawn.length - 1];
      const tipVal = pts[Math.min(pts.length - 1, k)].y + (k < pts.length - 1 ? (pts[k + 1].y - pts[k].y) * f : 0);
      body = (
        <g>
          <path d={`M${inner.x + 30} ${inner.y + inner.h - 60} H${inner.x + inner.w - 30}`} {...sw} stroke={L.muted} fill="none" />
          <path d={`M${drawn.map((p) => p.join(" ")).join(" L")} L${tip[0]} ${inner.y + inner.h - 60} L${inner.x + 30} ${inner.y + inner.h - 60} Z`} fill={L.accent} opacity={0.18} />
          <path d={`M${drawn.map((p) => p.join(" ")).join(" L")}`} stroke={L.accent} strokeWidth={L.line * 2.2} strokeLinejoin="round" strokeLinecap="round" fill="none" />
          <circle cx={tip[0]} cy={tip[1]} r={16 + Math.sin(n / 4) * 3} fill={L.accent} stroke={L.paper} strokeWidth={5} />
          <Txt x={Math.min(inner.x + inner.w - 80, tip[0])} y={tip[1] - 36} size={54} fill={L.text} weight={900} stroke={L.paper}>{approx}{fmt(tipVal)}</Txt>
          {pts.map((p, i) => (i === 0 || i === pts.length - 1 || pts.length <= 6 ? <Txt key={i} x={X(i)} y={inner.y + inner.h - 10} size={36} fill={L.text} opacity={i <= reach + 0.01 ? 1 : 0.35}>{p.x}</Txt> : null))}
        </g>
      );
      break;
    }
    case "donut": {
      const list = items.slice(0, 5);
      const total = list.reduce((a, it) => a + Math.max(0, it.value ?? 0), 0) || 1;
      const cx = inner.x + inner.w / 2, cy = inner.y + inner.h * 0.42, R = Math.min(inner.w, inner.h) * 0.33;
      const u = inOut(at(n, 6, 30));
      let a0 = -Math.PI / 2;
      body = (
        <g>
          {list.map((it, i) => {
            const frac = (Math.max(0, it.value ?? 0) / total) * u;
            const a1 = a0 + frac * Math.PI * 2;
            const pop = i === 0 ? 18 * back(at(n, 34, 14)) : 0;
            const mid = (a0 + a1) / 2;
            const d = frac <= 0 ? "" : `M${cx + Math.cos(a0) * R} ${cy + Math.sin(a0) * R} A${R} ${R} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${cx + Math.cos(a1) * R} ${cy + Math.sin(a1) * R}`;
            const el = <path key={i} d={d} transform={`translate(${Math.cos(mid) * pop} ${Math.sin(mid) * pop})`} stroke={i === 0 ? L.accent : L.muted} strokeWidth={R * 0.42} fill="none" opacity={i === 0 ? 1 : 0.55 + 0.1 * i} />;
            a0 = a1;
            return el;
          })}
          <Txt x={cx} y={cy + 30} size={R * 0.42} fill={L.accent} weight={900}>{approx}{Math.round(((list[0]?.value ?? 0) / total) * 100 * expo(at(n, 6, 30)))}%</Txt>
          <Txt x={cx} y={cy + R + 130} size={48} fill={L.text} opacity={at(n, 30, 10)}>{list[0]?.label}</Txt>
        </g>
      );
      break;
    }
    case "progress": {
      const max = v.max || 100, val = v.value ?? items[0]?.value ?? 0;
      const u = inOut(at(n, 8, 34)), frac = clamp(val / max);
      const by = inner.y + inner.h * 0.45;
      body = (
        <g>
          <rect x={inner.x} y={by} width={inner.w} height={90} rx={45} fill={L.muted} opacity={0.35} {...sw} />
          <rect x={inner.x} y={by} width={Math.max(90, inner.w * frac * u)} height={90} rx={45} fill={L.accent} {...sw} />
          <Txt x={inner.x + inner.w / 2} y={by - 50} size={110} fill={L.accent} weight={900}>{approx}{fmt(val * expo(at(n, 8, 34)))}</Txt>
          <Txt x={inner.x + inner.w / 2} y={by + 170} size={44} fill={L.text}>{items[0]?.label || `/ ${fmt(max)}`}</Txt>
        </g>
      );
      break;
    }
    case "pictogram": {
      const total = Math.round(clamp(v.max ?? 10, 2, 64)), on = Math.round(clamp(v.value ?? items[0]?.value ?? 1, 0, total));
      const cols = total <= 10 ? 5 : total <= 20 ? 5 : 8, rows = Math.ceil(total / cols);
      const cell = Math.min(inner.w / cols, (inner.h - 120) / rows);
      body = (
        <g>
          {Array.from({ length: total }, (_, i) => {
            const r = Math.floor(i / cols), c = i % cols;
            const u = back(at(n, 4 + r * 3 + c, 10));
            const lit = i < on && n > 26 + i;
            return <Glyph key={i} name={v.icon || "person"} x={inner.x + (inner.w - cols * cell) / 2 + c * cell + cell / 2} y={inner.y + r * cell + cell / 2} s={cell * 0.78 * u} fill={lit ? L.accent : L.muted} stroke={L.ink} line={L.line * 0.6} />;
          })}
          <Txt x={inner.x + inner.w / 2} y={inner.y + rows * cell + 90} size={70} fill={L.accent} weight={900} opacity={at(n, 26, 10)}>{L.language === "bn" ? `${formatNumber(total, "bn")}টির মধ্যে ${formatNumber(on, "bn")}টি` : `${on} of ${total}`}</Txt>
        </g>
      );
      break;
    }
    case "timeline": {
      const list = items.slice(0, 6);
      const ax = inner.x + 90;
      const step = (inner.h - 40) / Math.max(1, list.length);
      const active = Math.min(list.length - 1, Math.floor(at(n, 6, dur * 0.8) * list.length));
      body = (
        <g>
          <path d={`M${ax} ${inner.y} V${inner.y + (inner.h - 20) * inOut(at(n, 0, 24))}`} {...sw} stroke={L.muted} strokeWidth={L.line * 1.5} fill="none" />
          {list.map((it, i) => {
            const cy = inner.y + 30 + i * step;
            const show = back(at(n, 6 + i * (dur * 0.8) / list.length, 12));
            const on = i === active;
            return (
              <g key={i} opacity={clamp(show)}>
                <circle cx={ax} cy={cy} r={(on ? 26 : 18) * show + (on ? Math.sin(n / 4) * 3 : 0)} fill={on ? L.accent : L.paper} {...sw} />
                <Txt x={ax + 50} y={cy - 4} size={on ? 58 : 48} fill={on ? L.accent : L.text} weight={900} anchor="start">{it.label}</Txt>
                <Txt x={ax + 50} y={cy + 52} size={38} fill={L.text} weight={500} anchor="start" opacity={on ? 1 : 0.7}>{it.note}</Txt>
              </g>
            );
          })}
        </g>
      );
      break;
    }
    case "versus": {
      const rounds = v.rounds.length ? v.rounds : items.map((it) => ({ label: it.label, left: it.value ?? 0, right: Number(it.note) || 0, unit: v.unit }));
      const mid = inner.x + inner.w / 2;
      const row = Math.min(190, (inner.h - 140) / Math.max(1, rounds.length));
      // a side's name shrinks to its own half of the card, clear of the VS between them (about 0.56 em a letter)
      const sideFs = (t: string) => Math.max(30, Math.min(64, (inner.w * 0.4) / Math.max(1, String(t ?? "").length * 0.56)));
      if (!rounds.length) {
        // two sides and nothing to measure: each side large, one above the other, VS between (no empty card)
        const big = (t: string) => Math.max(40, Math.min(96, (inner.w * 0.9) / Math.max(1, String(t ?? "").length * 0.56)));
        const cy = inner.y + inner.h / 2;
        body = (
          <g>
            <g opacity={at(n, 4, 8)}><Txt x={mid} y={cy - inner.h * 0.2} size={big(v.left)} fill={L.accent} weight={900}>{v.left}</Txt></g>
            <g opacity={at(n, 10, 8)}><Txt x={mid} y={cy + 16} size={56} fill={L.text} opacity={0.7}>VS</Txt></g>
            <g opacity={at(n, 16, 8)}><Txt x={mid} y={cy + inner.h * 0.26} size={big(v.right)} fill={L.accent2} weight={900}>{v.right}</Txt></g>
          </g>
        );
        break;
      }
      body = (
        <g>
          <Txt x={inner.x + inner.w * 0.25} y={inner.y + 60} size={sideFs(v.left)} fill={L.accent} weight={900}>{v.left}</Txt>
          <Txt x={inner.x + inner.w * 0.75} y={inner.y + 60} size={sideFs(v.right)} fill={L.accent2} weight={900}>{v.right}</Txt>
          <Txt x={mid} y={inner.y + 60} size={44} fill={L.text} opacity={0.7}>VS</Txt>
          {rounds.map((r, i) => {
            const ry = inner.y + 130 + i * row;
            const max = Math.max(Math.abs(r.left), Math.abs(r.right), 1);
            const u = inOut(at(n, 10 + i * 8, 22));
            // the bars leave room for the figures written beside them
            const wide = Math.max(...[r.left, r.right].map((q) => (formatNumber(q, L.language, v.decimals) + (r.unit ? ` ${r.unit}` : "")).length));
            const half = Math.max(70, inner.w / 2 - 40 - wide * 23);
            const lw = (half * Math.abs(r.left)) / max * u, rw = (half * Math.abs(r.right)) / max * u;
            const lWin = r.left >= r.right;
            return (
              <g key={i} opacity={at(n, 8 + i * 8, 6)}>
                <Txt x={mid} y={ry + 6} size={42} fill={L.text}>{r.label}</Txt>
                <rect x={mid - 10 - lw} y={ry + 24} width={lw} height={row * 0.32} rx={10} fill={L.accent} opacity={lWin ? 1 : 0.5} {...sw} />
                <rect x={mid + 10} y={ry + 24} width={rw} height={row * 0.32} rx={10} fill={L.accent2} opacity={lWin ? 0.5 : 1} {...sw} />
                <Txt x={mid - 24 - lw} y={ry + 24 + row * 0.24} size={40} fill={L.text} weight={900} anchor="end">{formatNumber(r.left * expo(u), L.language, v.decimals)}{r.unit ? ` ${r.unit}` : ""}</Txt>
                <Txt x={mid + 24 + rw} y={ry + 24 + row * 0.24} size={40} fill={L.text} weight={900} anchor="start">{formatNumber(r.right * expo(u), L.language, v.decimals)}{r.unit ? ` ${r.unit}` : ""}</Txt>
              </g>
            );
          })}
        </g>
      );
      break;
    }
    case "process": {
      const list = items.slice(0, 5);
      const step = (inner.h - 40) / Math.max(1, list.length);
      const cx = inner.x + inner.w / 2;
      const active = Math.min(list.length - 1, Math.floor(at(n, 6, dur * 0.85) * list.length));
      body = (
        <g>
          {list.map((it, i) => {
            const cy = inner.y + 50 + i * step;
            const u = back(at(n, 6 + i * (dur * 0.85) / list.length, 12));
            const on = i === active;
            const next = inner.y + 50 + (i + 1) * step;
            const flow = (n / 30) % 1;
            return (
              <g key={i}>
                {i < list.length - 1 ? (
                  <g opacity={at(n, 12 + i * (dur * 0.85) / list.length, 8)}>
                    <path d={`M${cx} ${cy + 60} V${next - 66}`} {...sw} stroke={L.muted} fill="none" />
                    <path d={`M${cx - 16} ${next - 84} L${cx} ${next - 64} L${cx + 16} ${next - 84}`} {...sw} stroke={L.muted} fill="none" />
                    <circle cx={cx} cy={cy + 60 + (next - 126 - cy) * flow} r={8} fill={L.accent} />
                  </g>
                ) : null}
                <g transform={`translate(${cx} ${cy}) scale(${u})`} opacity={on ? 1 : 0.55}>
                  <rect x={-inner.w * 0.42} y={-56} width={inner.w * 0.84} height={112} rx={30} fill={on ? L.accent : L.paper} {...sw} />
                  <Txt x={-inner.w * 0.42 + 56} y={16} size={50} fill={on ? L.paper : L.accent} weight={900}>{L.language === "bn" ? formatNumber(i + 1, "bn") : i + 1}</Txt>
                  <Txt x={20} y={16} size={44} fill={on ? L.paper : L.text}>{it.label}</Txt>
                </g>
              </g>
            );
          })}
        </g>
      );
      break;
    }
    case "text": {
      const words = (v.title || items.map((it) => it.label).join(" ")).split(/\s+/).filter(Boolean);
      const lines: string[] = [];
      for (const wd of words) { const last = lines.length - 1; if (last >= 0 && (lines[last] + " " + wd).length <= 12) lines[last] += ` ${wd}`; else lines.push(wd); }
      const size = Math.min(130, (inner.w / Math.max(5, ...lines.map((l) => l.length))) * 1.9, (h - 90) / (lines.length * 1.2));
      const top = y + h / 2 + size * 0.3 - ((lines.length - 1) * size * 1.2) / 2;
      body = (
        <g>
          {lines.map((ln, li) => {
            const u = back(at(n, 2 + li * 6, 12));
            return <g key={li} transform={`translate(${inner.x + inner.w / 2} ${top + li * size * 1.2}) scale(${u})`} opacity={clamp(u)}><Txt x={0} y={0} size={size} fill={li === lines.length - 1 ? L.accent : L.text} weight={900} stroke={L.paper}>{ln}</Txt></g>;
          })}
        </g>
      );
      return (
        <g>
          {L.card ? <rect x={x + 10} y={y + 14} width={w} height={h} rx={36} fill="#000" opacity={0.22 * clamp(tIn)} /> : null}
          {L.card ? <rect x={x} y={y} width={w} height={h} rx={36} fill={L.paper} opacity={clamp(tIn * 3)} stroke={L.ink} strokeWidth={L.line} /> : null}
          {body}{v.source ? <Source v={v} L={L} x={x} y={y + h - 40} n={n} /> : null}
        </g>
      );
    }
    case "scale": {
      const a = Math.abs(v.value ?? items[0]?.value ?? 1), b = Math.abs(v.max ?? items[1]?.value ?? 1);
      const big = Math.max(a, b) || 1;
      const u = inOut(at(n, 8, 30));
      const base = inner.y + inner.h * 0.72;
      const sa = 60 + 380 * Math.sqrt(a / big), sb = 60 + 380 * Math.sqrt(b / big);
      body = (
        <g>
          <Glyph name={items[0]?.icon || v.icon} x={inner.x + inner.w * 0.28} y={base - (sa * u) / 2} s={sa * u} fill={L.accent} stroke={L.ink} line={L.line} />
          <Glyph name={items[1]?.icon || v.icon} x={inner.x + inner.w * 0.72} y={base - (sb * u) / 2} s={sb * u} fill={L.accent2} stroke={L.ink} line={L.line} />
          <Txt x={inner.x + inner.w * 0.28} y={base + 80} size={Math.min(44, ((inner.w * 0.42) / Math.max(4, (items[0]?.label ?? "").length)) * 1.75)} fill={L.text}>{items[0]?.label}</Txt>
          <Txt x={inner.x + inner.w * 0.72} y={base + 80} size={Math.min(44, ((inner.w * 0.42) / Math.max(4, (items[1]?.label ?? "").length)) * 1.75)} fill={L.text}>{items[1]?.label}</Txt>
          <Txt x={inner.x + inner.w / 2} y={base + 170} size={72} fill={L.accent} weight={900} opacity={at(n, 30, 10)}>{approx}{formatNumber(big / Math.max(1e-9, Math.min(a, b)), L.language, 1)}×</Txt>
        </g>
      );
      break;
    }
    case "map": {
      // an illustrative route map: places as pins along a drawn route on a soft land shape (not to scale)
      const list = items.slice(0, 5);
      const pts = list.map((_, i) => [inner.x + inner.w * (0.22 + 0.56 * ((i * 0.618) % 1)), inner.y + 60 + (i / Math.max(1, list.length - 1)) * (inner.h - 220)] as const);
      const route = inOut(at(n, 10, dur * 0.7));
      const segs = Math.max(1, pts.length - 1);
      body = (
        <g>
          <path d={`M${inner.x + 40} ${inner.y + 40} Q${inner.x + inner.w * 0.6} ${inner.y - 30} ${inner.x + inner.w - 40} ${inner.y + 120} T${inner.x + inner.w - 60} ${inner.y + inner.h - 120} Q${inner.x + inner.w * 0.4} ${inner.y + inner.h + 10} ${inner.x + 50} ${inner.y + inner.h - 160} Z`} fill={L.muted} opacity={0.22} {...sw} stroke={L.muted} />
          {pts.length > 1 ? <path d={`M${pts.map((p) => p.join(" ")).join(" L")}`} stroke={L.accent} strokeWidth={L.line * 1.6} strokeDasharray="18 14" fill="none" pathLength={1} style={{ strokeDasharray: `${route} 1` }} /> : null}
          {list.map((it, i) => {
            const u = back(at(n, 10 + (i / segs) * dur * 0.7, 12));
            const [px, py] = pts[i];
            return (
              <g key={i} transform={`translate(${px} ${py}) scale(${u})`} opacity={clamp(u)}>
                <path d="M0 0 C-22 -30 -30 -44 -30 -60 A30 30 0 0 1 30 -60 C30 -44 22 -30 0 0 Z" fill={L.accent} {...sw} />
                <circle cx={0} cy={-60} r={10} fill={L.paper} />
                <Txt x={0} y={52} size={44} fill={L.text} weight={900}>{it.label}</Txt>
                {it.note ? <Txt x={0} y={98} size={32} fill={L.text} weight={500}>{it.note}</Txt> : null}
              </g>
            );
          })}
          <Txt x={inner.x + inner.w - 10} y={inner.y + inner.h + 30} size={26} fill={L.text} anchor="end" opacity={0.6}>{L.language === "bn" ? "মানচিত্র মাপে নয়" : "not to scale"}</Txt>
        </g>
      );
      break;
    }
  }

  return (
    <g>
      {/* a solid board: nothing behind it shows through, and a hard shadow lifts it off the scene */}
      {L.card ? <rect x={x + 10} y={y + 14} width={w} height={h} rx={36} fill="#000" opacity={0.22 * clamp(tIn)} /> : null}
      {L.card ? <rect x={x} y={y} width={w} height={h} rx={36} fill={L.paper} opacity={clamp(tIn * 3)} stroke={L.ink} strokeWidth={L.line} /> : null}
      {v.title ? (
        <g transform={`translate(${x + w / 2} ${y + 90}) scale(${clamp(tIn, 0, 1.1)})`}>
          <Txt x={0} y={0} size={Math.min(64, (w / Math.max(8, v.title.length)) * 1.7)} fill={L.text} weight={900}>{v.title}</Txt>
        </g>
      ) : null}
      {body}
      {v.source ? <Source v={v} L={L} x={x} y={y + h - 30} n={n} /> : null}
    </g>
  );
};

/** The small source line under every data visual ("Source: BBS 2023"), marked when approximate. */
const Source: React.FC<{ v: Visual; L: VisualLook; x: number; y: number; n: number }> = ({ v, L, x, y, n }) => (
  <Txt x={x + 40} y={y} size={28} fill={L.text} anchor="start" weight={500} opacity={0.75 * at(n, 20, 10)}>
    {L.language === "bn" ? "সূত্র: " : "Source: "}{v.source}{v.approx ? (L.language === "bn" ? " (আনুমানিক)" : " (approx.)") : ""}
  </Txt>
);
