import React from "react";
import { useCurrentFrame } from "remotion";
import { H, W } from "../../catalog";
import { blend, tone, type Lamp } from "./lamp";
import { shine, shineOf, type Shine } from "./light";

/** The light itself: the cloth or the wall it falls on, the floor it runs along, and the dark round it. Drawn at every frame, in px of the picture. No blur, no filter, no blend: a cheap phone draws it. */
const f1 = (v: number) => v.toFixed(1), clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a: number, b: number, u: number) => a + (b - a) * u;
const E = 70;

/** what stands between the lamp and the wall: a window with its bars, a door, blinds, an arch, a keyhole, leaves. The shape of the light on the wall, and the bars in it */
function opening(S: Shine): { d: string; bars: string; w: number } | null {
  if (S.mask === "none") return null; const { box, foot } = S, lean = clamp((S.gx - S.lx) / 700, -1, 1) * 90, half = clamp((box.x1 - box.x0) / 2 + 60, 290, 520) * (S.open ?? 1), cx = clamp(S.gx, 250, W - 250), top = clamp(box.y0 - 70, 40, foot - 620), low = Math.min(foot - 60, Math.max(top + 620, Math.min(box.y1, foot - 90)));
  const p = (u: number, v: number): [number, number] => [cx + u * half + lean * (0.5 - v), mix(top, low, v) + u * lean * 0.22], q = (l: [number, number][]) => `M${l.map(([u, v]) => p(u, v).map(f1).join(" ")).join("L")}`;
  switch (S.mask) {
    case "door": { const lowD = (u: number): string => `${f1(cx + u * half)} ${f1(foot)}`, t = p(-1, 0), r = p(1, 0); return { d: `M${t.map(f1).join(" ")}L${r.map(f1).join(" ")}L${lowD(1)}L${lowD(-1)}Z`, bars: "", w: 0 }; }
    case "arch": return { d: `${q([[-1, 0.42]])}C${p(-1, 0.05).map(f1).join(" ")} ${p(-0.4, -0.06).map(f1).join(" ")} ${p(0, -0.1).map(f1).join(" ")}C${p(0.4, -0.06).map(f1).join(" ")} ${p(1, 0.05).map(f1).join(" ")} ${p(1, 0.42).map(f1).join(" ")}L${p(1, 1).map(f1).join(" ")}L${p(-1, 1).map(f1).join(" ")}Z`, bars: "", w: 0 };
    case "blinds": return { d: `${q([[-1, 0], [1, 0], [1, 1], [-1, 1]])}Z`, bars: [...Array(9)].map((_, i) => q([[-1.02, (i + 0.5) / 9], [1.02, (i + 0.5) / 9]])).join(""), w: 17 };
    case "leaves": return { d: `${q([[-1, 0.1], [-0.3, -0.05], [0.5, 0], [1, 0.12], [1.1, 0.6], [0.8, 1], [-0.7, 1], [-1.1, 0.7]])}Z`, bars: [...Array(6)].map((_, i) => { const s = Math.sin(S.at * 0.8 + i) * 0.05; return q([[-1.1, 0.1 + i * 0.16], [-0.4 + s, 0.02 + i * 0.17]]) + q([[1.1, 0.06 + i * 0.17], [0.55 + s, 0.14 + i * 0.15]]); }).join(""), w: 30 };
    case "keyhole": { const r = half * 0.8, [x, y] = p(0, 0.32); return { d: `M${f1(x - r * 0.42)} ${f1(y + r * 0.8)}A${f1(r)} ${f1(r)} 0 1 1 ${f1(x + r * 0.42)} ${f1(y + r * 0.8)}L${f1(x + r * 0.9)} ${f1(low + 60)}H${f1(x - r * 0.9)}Z`, bars: "", w: 0 }; }
    default: return { d: `${q([[-1, 0], [1, 0], [1, 1], [-1, 1]])}Z`, bars: q([[0, 0], [0, 1]]) + q([[-1, 0.3], [1, 0.3]]) + q([[-1, 0.66], [1, 0.66]]), w: 20 };
  }
}
const stops = (l: Lamp, t: readonly (readonly [number, number])[]) => t.map(([o, v], i) => <stop key={i} offset={o} stopColor={tone(l, v)} />);
/** the floor in the light, and the tongue of light that runs along it from where the lamp is */
function floor(S: Shine, id: string): React.ReactNode {
  const L = S.lamp, y0 = S.foot, tx = clamp(S.lx, -200, W + 200), space = L.id === "void", skew = (S.gx - tx) * 0.5, wide = S.mask === "none" ? 250 : 330 * (S.open ?? 1);
  return <g>
    <defs>
      <linearGradient id={`${id}f`} gradientUnits="userSpaceOnUse" x1="0" y1={f1(y0)} x2="0" y2={f1(Math.max(y0 + 420, H))}>{stops(L, space ? [[0, 30], [1, 3]] : [[0, 56], [0.3, 44], [0.62, 20], [1, 4]])}</linearGradient>
      <linearGradient id={`${id}t`} gradientUnits="userSpaceOnUse" x1="0" y1={f1(y0)} x2="0" y2={f1(y0 + 460)}><stop offset="0" stopColor={L.glow[1]} stopOpacity={0.62 * S.k} /><stop offset="1" stopColor={L.glow[1]} stopOpacity={0} /></linearGradient>
    </defs>
    <rect x={-E} y={f1(y0)} width={W + 2 * E} height={f1(Math.max(10, H + E - y0))} fill={`url(#${id}f)`} />
    {y0 < 420 ? null : <path d={`M${f1(tx * 0.35 + S.gx * 0.65 - wide)} ${f1(y0)}h${f1(2 * wide)}l${f1(160 + skew)} 460h${f1(-2 * wide - 320)}Z`} fill={`url(#${id}t)`} opacity={f1(clamp((y0 - 420) / 160))} />}
  </g>;
}
/** the same as a part of the place: it lies over the far line and under everything that stands. (Parts are kept for a few frames; this one is not) */
export const Floor: React.FC<{ uid: string; x: number; y: number }> = ({ uid, x, y }) => { useCurrentFrame(); const S = shine(); return S?.bed ? <g transform={`translate(${-x} ${-y}) ${S.bed}`}>{floor(S, `${uid}fl`)}</g> : null; };
/** something made of boards gives up, on the wall: it leans, then every board goes its own way down and lies there */
function boards(t: number): React.ReactNode {
  const P: readonly (readonly [number, number, number, number, number])[] = [[-150, -330, 26, 660, 0.55], [150, -330, 26, 660, 0.35], [0, -640, 330, 24, 0.42], [0, -440, 300, 22, 0.5], [0, -240, 300, 22, 0.62], [0, -40, 300, 22, 0.8], [-60, -500, 40, 96, 0.4], [-8, -500, 34, 104, 0.45], [50, -300, 40, 92, 0.52]], lean = Math.min(1, t / 0.5) ** 2 * 9;
  return P.map(([x, y, w, h, at], i) => { const u = Math.max(0, t - at), rest = -Math.min(w, h) / 2 - (i % 3) * 16, up = Math.abs(rest - y), hit = Math.sqrt((2 * up) / 2600), v = Math.min(u, hit), b = u > hit ? Math.max(0, Math.sin(((u - hit) / 0.22) * Math.PI)) * (u - hit < 0.22 ? 20 : 0) : 0, turn = (h > w ? (i % 2 ? 84 : -87) : (i % 2 ? 11 : -14)) * (v / hit); return <rect key={i} x={f1(-w / 2)} y={f1(-h / 2)} width={w} height={h} rx={4} transform={`rotate(${f1(u > 0 ? 0 : lean)}) translate(${f1(x + (i % 2 ? 1 : -1) * 90 * (v / hit) + (u > 0 ? Math.sin((lean * Math.PI) / 180) * -y : 0))} ${f1(y + 1300 * v * v - b)}) rotate(${f1((u > 0 ? lean : 0) * (1 - v / hit) + turn)})`} />; });
}
/** the cloth or the wall, the lamp when it is seen, the floor. `uid` belongs to this drawing */
export function cloth(uid: string): React.ReactNode {
  const S = shine(); if (!S) return null;
  const L = S.lamp, id = `${uid}ls`, hole = opening(S), flip = S.flip, open = !S.inside, space = L.id === "void", y0 = S.foot, disc = open && !S.moonless && !/^(?:rain|deep|tube)$/.test(L.id) && S.hy < y0 + 60, r = L.id === "moon" ? 74 : space ? 56 : 88;
  // the wall is a grey between: people read on it anywhere, and the window's light is still far brighter
  const wall = flip ? [[0, 98], [1, 92]] as const : S.moonless ? [[0, 44], [0.2, 36], [0.5, 24], [0.8, 14], [1, 7]] as const : open ? [[0, 96], [0.14, 88], [0.42, 68], [0.72, 45], [1, space ? 4 : 20]] as const : hole ? [[0, 63], [0.36, 56], [0.7, 36], [1, 15]] as const : [[0, 95], [0.16, 85], [0.42, 66], [0.72, 43], [1, 17]] as const;
  return <g>
    <defs>
      <radialGradient id={`${id}w`} gradientUnits="userSpaceOnUse" cx={f1(S.gx)} cy={f1(S.gy)} r={f1(S.gr * (open ? 1.05 : 0.98))}>{stops(L, wall)}</radialGradient>
      {hole ? <radialGradient id={`${id}h`} gradientUnits="userSpaceOnUse" cx={f1(S.gx)} cy={f1(S.gy)} r="760"><stop offset="0" stopColor={L.glow[0]} /><stop offset="0.5" stopColor={blend(L.glow[0], L.glow[1], 0.7)} /><stop offset="1" stopColor={blend(L.glow[1], L.glow[2], 0.5)} /></radialGradient> : null}
    </defs>
    <rect x={-E} y={-E} width={W + 2 * E} height={H + 2 * E} fill={`url(#${id}w)`} />
    {disc ? <g fill={L.glow[0]}><circle cx={f1(S.hx)} cy={f1(S.hy)} r={r * 2.6} opacity={0.14} /><circle cx={f1(S.hx)} cy={f1(S.hy)} r={r * 1.6} opacity={0.25} /><circle cx={f1(S.hx)} cy={f1(S.hy)} r={r} />{S.hidden ? <circle cx={f1(S.hx + (1 - S.hidden) * r * 2.4)} cy={f1(S.hy)} r={r * 0.97} fill={tone(L, 10)} opacity={1} /> : null}</g> : null}
    {S.pass > 0.02 ? <g fill={L.glow[0]} opacity={S.pass}>{[[520, 0.12], [330, 0.2], [170, 0.34]].map(([q, o]) => <ellipse key={q} cx={f1(S.lx)} cy={f1(Math.min(S.ly, y0 - 60))} rx={q} ry={q * 0.72} opacity={o} />)}</g> : null}
    {hole ? <g opacity={clamp(0.35 + S.k * 0.65)}><path d={hole.d} fill={`url(#${id}h)`} stroke={L.glow[1]} strokeWidth={14} strokeOpacity={0.3} strokeLinejoin="round" />{hole.bars ? <path d={hole.bars} stroke={tone(L, 56)} strokeWidth={hole.w} strokeOpacity={0.85} fill="none" strokeLinecap="round" /> : null}</g> : null}
    {S.inside ? S.shades.filter((q) => q.on !== "floor").map((q, i) => { if (q.falls) return <g key={i} opacity={0.6 * S.k} transform={`translate(${W * 0.72} ${f1(y0 + 20)})`} fill={L.black}>{boards(Math.max(0, q.u * q.d * S.sec - 0.8))}</g>; const a = S.stand.find((p) => p.who === q.who); if (!a) return null; const k = Math.min(q.from + (q.to - q.from) * q.u, (y0 - 20) / a.tall), room = Math.min(W / 2, a.tall * k * 0.24), d = (a.x - S.lx) / 900, away = (Math.sign(d) || 1) * clamp(Math.abs(d), 0.25, 0.8) * 260 * k; return <g key={i} transform={`translate(${f1(clamp(a.x + away, room, W - room))} ${f1(y0 + 30)}) scale(${f1(a.face)} 1)`} opacity={0.58 * S.k}><use href={`#${S.key}${q.who.replace(/\W/g, "_")}`} fill={L.black} /></g>; }) : null}
    {S.bed ? null : floor(S, id)}
  </g>;
}

/** the dark round the light: it goes where the light goes, closes when the lamp is small, and comes over everything when it goes out. A slit of light stays */
export function dark(scene: number, own?: unknown): React.ReactNode {
  const S = shineOf(own); if (!S || S.flip) return null;
  const id = `lsd${scene}`, half = Math.hypot(S.box.x1 - S.box.x0, Math.min(900, S.box.y1 - S.box.y0)) / 2, small = S.r < 0.34, r = small ? 230 + S.r * H * 1.5 : Math.max(1090, half / 0.55), cx = mix(S.gx, W / 2, small ? 0 : 0.4), cy = mix(S.gy, 860, small ? 0 : 0.5), off = clamp((1 - S.k) * 0.95 - 0.1), c = S.lamp.black;
  return <><defs><radialGradient id={id} gradientUnits="userSpaceOnUse" cx={f1(cx)} cy={f1(cy)} r={f1(r)}><stop offset="0" stopColor={c} stopOpacity={(off * 0.8).toFixed(2)} /><stop offset="0.5" stopColor={c} stopOpacity={(off * 0.86).toFixed(2)} /><stop offset="0.8" stopColor={c} stopOpacity={mix(0.38, 0.95, off).toFixed(2)} /><stop offset="1" stopColor={c} stopOpacity={mix(0.84, 0.98, off).toFixed(2)} /></radialGradient></defs><rect width={W} height={H} fill={`url(#${id})`} /></>;
}
