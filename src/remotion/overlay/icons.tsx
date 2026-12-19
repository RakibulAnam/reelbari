import React from "react";

/**
 * The overlay's own small drawings: travel icons for maps (plane, launch, bus, train, car, rickshaw, walker), pins,
 * weather and everyday icons, and the calendar motifs (alpana, crescent, lantern, kash, dhak, prodip, the Shaheed
 * Minar silhouette, bunting, kadam, umbrella, paper boat, pitha). All original, drawn about 100 px across around
 * (0, 0), facing right where it matters, in the colours they are given. No brand, no logo, no real livery.
 */
export type IconProps = { name: string; fill?: string; ink?: string; line?: number; accent?: string };

const sw = (ink: string, line: number) => ({ stroke: ink, strokeWidth: line, strokeLinejoin: "round" as const, strokeLinecap: "round" as const });

export const ICON_NAMES = [
  "plane", "boat", "launch", "bus", "train", "car", "rickshaw", "walk", "pin", "rain_cloud", "sun", "storm", "heart", "star", "coin", "alarm", "trophy",
  "alpana", "crescent", "lantern", "kash", "dhak", "prodip", "minar", "krishnachura", "bunting", "kadam", "umbrella", "paper_boat", "pitha", "steam", "fish",
] as const;

export const Icon: React.FC<IconProps> = ({ name, fill = "#ff7a1a", ink = "#1d1b26", line = 5, accent = "#ffffff" }) => {
  const s = sw(ink, line);
  switch (name) {
    case "plane": return <g><path d="M-48 4 L30 -4 Q52 -4 52 2 Q52 8 30 8 L-48 6 Z" fill={fill} {...s} /><path d="M-6 0 L-30 -40 L-16 -40 L18 0 Z" fill={fill} {...s} /><path d="M-6 6 L-30 44 L-16 44 L18 6 Z" fill={fill} {...s} /><path d="M-44 2 L-54 -18 L-44 -18 L-32 2 Z" fill={fill} {...s} /></g>;
    case "boat": return <g><path d="M-52 4 L52 4 L36 26 L-40 26 Z" fill={fill} {...s} /><path d="M-6 4 L-6 -46 L32 0 Z" fill={accent} {...s} /></g>;
    case "launch": return <g><path d="M-56 6 L58 6 L44 28 L-48 28 Z" fill={fill} {...s} /><rect x={-40} y={-16} width={70} height={22} rx={3} fill={accent} {...s} /><rect x={-28} y={-34} width={44} height={18} rx={3} fill={accent} {...s} />{[-30, -14, 2, 18].map((x) => <rect key={x} x={x} y={-11} width={9} height={10} fill={ink} />)}<rect x={-4} y={-50} width={10} height={16} fill={fill} {...s} /></g>;
    case "bus": return <g><rect x={-54} y={-30} width={108} height={50} rx={10} fill={fill} {...s} />{[-42, -18, 6, 30].map((x) => <rect key={x} x={x} y={-22} width={18} height={16} rx={2} fill={accent} {...s} />)}<circle cx={-30} cy={22} r={9} fill={ink} /><circle cx={30} cy={22} r={9} fill={ink} /></g>;
    case "train": return <g><path d="M-56 -26 L36 -26 Q56 -26 56 0 L56 18 L-56 18 Z" fill={fill} {...s} />{[-46, -24, -2].map((x) => <rect key={x} x={x} y={-18} width={16} height={14} fill={accent} {...s} />)}<path d="M30 -18 L46 -18 L50 -4 L30 -4 Z" fill={accent} {...s} />{[-40, -10, 20, 44].map((x) => <circle key={x} cx={x} cy={22} r={7} fill={ink} />)}</g>;
    case "car": return <g><path d="M-50 10 L-38 -14 L30 -14 L48 10 Z" fill={fill} {...s} /><rect x={-54} y={6} width={108} height={18} rx={7} fill={fill} {...s} /><path d="M-30 -8 L-4 -8 L-4 6 L-36 6 Z M4 -8 L26 -8 L38 6 L4 6 Z" fill={accent} /><circle cx={-30} cy={26} r={9} fill={ink} /><circle cx={30} cy={26} r={9} fill={ink} /></g>;
    case "rickshaw": return <g><circle cx={-30} cy={20} r={18} fill="none" {...s} /><circle cx={36} cy={20} r={18} fill="none" {...s} /><path d="M-30 20 L0 -2 L36 20" fill="none" {...s} /><path d="M-4 -2 L-4 -44 Q-30 -48 -36 -20 L-36 -2 Z" fill={fill} {...s} /><path d="M18 -6 L34 -18 L44 -18" fill="none" {...s} /></g>;
    case "walk": return <g><circle cx={4} cy={-38} r={11} fill={fill} {...s} /><path d="M2 -26 L-2 6 M-2 6 L-16 36 M-2 6 L14 34 M0 -18 L-18 -2 M0 -18 L18 -6" fill="none" {...s} /></g>;
    case "pin": return <g><path d="M0 0 C-14 -20 -26 -32 -26 -48 A26 26 0 0 1 26 -48 C26 -32 14 -20 0 0 Z" fill={fill} {...s} /><circle cx={0} cy={-48} r={9} fill={accent} /></g>;
    case "rain_cloud": return <g><path d="M-44 6 A20 20 0 0 1 -30 -28 A28 28 0 0 1 22 -34 A22 22 0 0 1 44 6 Z" fill={accent} {...s} />{[-28, -6, 16, 36].map((x, i) => <path key={x} d={`M${x} ${16 + (i % 2) * 6} l-6 16`} {...s} stroke={fill} fill="none" />)}</g>;
    case "storm": return <g><path d="M-44 6 A20 20 0 0 1 -30 -28 A28 28 0 0 1 22 -34 A22 22 0 0 1 44 6 Z" fill="#8a93a6" {...s} /><path d="M4 8 L-10 30 L2 30 L-8 52 L16 22 L4 22 L12 8 Z" fill="#ffd23f" {...s} /></g>;
    case "sun": return <g><circle r={24} fill={fill} {...s} />{Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; return <path key={i} d={`M${Math.cos(a) * 34} ${Math.sin(a) * 34} L${Math.cos(a) * 46} ${Math.sin(a) * 46}`} {...s} />; })}</g>;
    case "heart": return <path d="M0 34 C-60 -4 -24 -44 0 -16 C24 -44 60 -4 0 34 Z" fill={fill} {...s} />;
    case "star": return <path d="M0 -40 L11 -13 L40 -12 L17 6 L25 34 L0 18 L-25 34 L-17 6 L-40 -12 L-11 -13 Z" fill={fill} {...s} />;
    case "coin": return <g><circle r={36} fill={fill} {...s} /><circle r={26} fill="none" {...s} strokeWidth={line * 0.6} /><text y={14} textAnchor="middle" fontSize={40} fontWeight={800} fill={ink}>৳</text></g>;
    case "alarm": return <g><circle r={34} fill={accent} {...s} /><path d="M0 0 L0 -20 M0 0 L14 8" {...s} fill="none" /><path d="M-30 -30 L-42 -42 M30 -30 L42 -42" {...s} /><circle cx={-26} cy={-38} r={10} fill={fill} {...s} /><circle cx={26} cy={-38} r={10} fill={fill} {...s} /></g>;
    case "trophy": return <g><path d="M-26 -36 L26 -36 L22 0 Q0 18 -22 0 Z" fill={fill} {...s} /><path d="M-8 14 L8 14 L10 30 L-10 30 Z" fill={fill} {...s} /><rect x={-22} y={30} width={44} height={10} fill={ink} /></g>;
    // ── calendar motifs ──
    case "alpana": return <g>{Array.from({ length: 8 }, (_, i) => <path key={i} transform={`rotate(${i * 45})`} d="M0 -10 C12 -24 12 -40 0 -50 C-12 -40 -12 -24 0 -10 Z" fill={accent} stroke={fill} strokeWidth={line * 0.8} />)}<circle r={10} fill={fill} />{Array.from({ length: 16 }, (_, i) => { const a = (i * Math.PI) / 8; return <circle key={i} cx={Math.cos(a) * 58} cy={Math.sin(a) * 58} r={4} fill={fill} />; })}</g>;
    case "crescent": return <path d="M10 -40 A40 40 0 1 0 10 40 A30 30 0 1 1 10 -40 Z" fill={fill} {...s} />;
    case "lantern": return <g><path d="M0 -56 L0 -40" {...s} /><path d="M-14 -40 L14 -40 L22 -22 L22 22 L14 36 L-14 36 L-22 22 L-22 -22 Z" fill={fill} {...s} /><path d="M-10 -18 L10 -18 L10 18 L-10 18 Z" fill={accent} opacity={0.9} /><path d="M-6 36 L0 48 L6 36" fill={fill} {...s} /></g>;
    case "kash": return <g><path d="M0 50 Q-4 0 -18 -40 M0 50 Q4 0 20 -36 M0 50 Q0 0 2 -48" fill="none" stroke={ink} strokeWidth={line * 0.6} />{[[-18, -40], [20, -36], [2, -48]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx={9} ry={20} transform={`rotate(${(x as number) * 0.8} ${x} ${y})`} fill={accent} stroke={fill} strokeWidth={2} />)}</g>;
    case "dhak": return <g><path d="M-40 -26 Q0 -40 40 -26 L40 26 Q0 40 -40 26 Z" fill={fill} {...s} /><ellipse cx={-40} cy={0} rx={10} ry={26} fill={accent} {...s} /><path d="M-30 -24 L30 22 M-30 22 L30 -24" stroke={accent} strokeWidth={line * 0.6} /><path d="M20 -40 L44 -60" stroke={ink} strokeWidth={line} /><circle cx={44} cy={-62} r={4} fill={ink} /></g>;
    case "prodip": return <g><path d="M-30 10 Q0 34 30 10 L22 4 L-22 4 Z" fill={fill} {...s} /><path d="M0 2 C-10 -12 -4 -28 0 -40 C4 -28 10 -12 0 2 Z" fill="#ffcf3a" stroke="#ff8a1f" strokeWidth={3} /></g>;
    case "minar": return <g><path d="M-8 46 L-8 -34 Q0 -46 8 -34 L8 46" fill={fill} {...s} /><path d="M-30 46 L-30 -10 Q-26 -20 -22 -10 L-22 46 M22 46 L22 -10 Q26 -20 30 -10 L30 46 M-46 46 L-46 10 L-40 6 L-40 46 M46 46 L46 10 L40 6 L40 46" fill={fill} {...s} /><circle cx={0} cy={-6} r={20} fill="none" stroke={accent} strokeWidth={line} /><path d="M-60 48 L60 48" {...s} /></g>;
    case "krishnachura": return <g>{Array.from({ length: 5 }, (_, i) => <ellipse key={i} transform={`rotate(${i * 72})`} cx={0} cy={-18} rx={11} ry={18} fill={fill} stroke={ink} strokeWidth={2} />)}<circle r={7} fill="#ffcf3a" /></g>;
    case "bunting": return <g><path d="M-60 -20 Q0 0 60 -20" fill="none" stroke={ink} strokeWidth={line * 0.5} />{[-48, -24, 0, 24, 48].map((x, i) => <path key={x} d={`M${x - 10} ${-16 + Math.abs(x) * -0.08 + 6} L${x + 10} ${-16 + Math.abs(x) * -0.08 + 6} L${x} ${16 + Math.abs(x) * -0.08}`} fill={i % 2 ? accent : fill} stroke={ink} strokeWidth={2} />)}</g>;
    case "kadam": return <g><circle r={22} fill="#f2c14e" {...s} />{Array.from({ length: 24 }, (_, i) => { const a = (i * Math.PI) / 12; return <path key={i} d={`M${Math.cos(a) * 22} ${Math.sin(a) * 22} L${Math.cos(a) * 36} ${Math.sin(a) * 36}`} stroke={accent} strokeWidth={3} strokeLinecap="round" />; })}</g>;
    case "umbrella": return <g><path d="M-48 0 A48 44 0 0 1 48 0 Q36 -8 24 0 Q12 -8 0 0 Q-12 -8 -24 0 Q-36 -8 -48 0 Z" fill={fill} {...s} /><path d="M0 0 L0 40 Q0 50 -10 48" fill="none" {...s} /></g>;
    case "paper_boat": return <g><path d="M-50 0 L50 0 L32 22 L-32 22 Z" fill={accent} {...s} /><path d="M-26 0 L0 -40 L26 0 Z" fill={accent} {...s} /><path d="M-60 30 Q-30 22 0 30 Q30 38 60 30" fill="none" stroke={fill} strokeWidth={line * 0.7} /></g>;
    case "pitha": return <g><ellipse cx={0} cy={18} rx={52} ry={12} fill="#e9e2d0" {...s} /><path d="M-36 12 Q-36 -14 -10 -14 Q-6 4 -36 12 Z" fill={fill} {...s} /><ellipse cx={14} cy={6} rx={22} ry={12} fill={fill} {...s} /><path d="M2 6 q6 -6 12 0 q6 6 12 0" fill="none" stroke={ink} strokeWidth={2} /></g>;
    case "steam": return <g fill="none" stroke={fill} strokeWidth={line} strokeLinecap="round" opacity={0.8}><path d="M-16 30 q-10 -14 0 -28 q10 -14 0 -28" /><path d="M4 30 q-10 -14 0 -28 q10 -14 0 -28" /><path d="M24 30 q-10 -14 0 -28 q10 -14 0 -28" /></g>;
    case "fish": return <g><path d="M-40 0 Q-8 -26 28 0 Q-8 26 -40 0 Z" fill={fill} {...s} /><path d="M28 0 L48 -16 L48 16 Z" fill={fill} {...s} /><circle cx={-24} cy={-4} r={4} fill={ink} /></g>;
    default: return <circle r={28} fill={fill} {...s} />;
  }
};
