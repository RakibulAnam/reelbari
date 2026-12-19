import React from "react";
import { FONT_STACK } from "../fonts";
import { BASE, FLOOR, type Placed } from "./catalog";
import type { Light } from "./types";
import { BuiltArt } from "./built";

/**
 * How every piece of the set kit is drawn. A piece draws itself around its own left edge (x = 0) and the floor
 * line (y = 0, up is negative); furniture stands on y = BASE. `Over` is the part that goes in front of an actor
 * who is in the piece (a blanket, a door leaf, a table top, a counter).
 */
export type PP = { p: Placed; st: Record<string, number>; frame: number; night: boolean; dark: boolean; room?: boolean };
export type PieceArt = { Back: React.FC<PP>; Over?: React.FC<PP>; lights?: (pp: PP) => Light[] };

const INK = "#1d1b2e";
const WOOD = "#8e5d3c", WOOD_D = "#6e4630", WOOD_L = "#a9744c", GOLD = "#f2c94c";
const o = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round" as const };
const txt = (label: string, x: number, y: number, size: number, fill: string, w?: number) => (
  <text x={x} y={y} textAnchor="middle" fontFamily={FONT_STACK} fontWeight={700} fontSize={size} fill={fill} textLength={w && label.length * size * 0.55 > w ? w : undefined} lengthAdjust="spacingAndGlyphs">{label}</text>
);
/** un-mirrors text inside a mirrored piece */
const Upright: React.FC<{ p: Placed; cx: number; children: React.ReactNode }> = ({ p, cx, children }) => (p.flip ? <g transform={`translate(${cx * 2} 0) scale(-1 1)`}>{children}</g> : <>{children}</>);

const Window: React.FC<PP> = ({ night, frame }) => {
  const x = 16, y = -940, w = 360, h = 440;
  return (
    <g>
      <rect x={x - 16} y={y - 16} width={w + 32} height={h + 32} rx={6} fill="#7d4a3b" {...o} />
      <rect x={x} y={y} width={w} height={h} fill={night ? "#1c2a6b" : "#9fd8ff"} />
      {night ? (
        <g>
          <circle cx={x + 250} cy={y + 100} r={46} fill="#fff6c9" />
          <circle cx={x + 270} cy={y + 88} r={40} fill="#1c2a6b" />
          {[[40, 60], [120, 150], [70, 270], [300, 250], [200, 350], [320, 40]].map(([a, b], i) => <circle key={i} cx={x + a} cy={y + b} r={i % 2 ? 4 : 3} fill="#fff" opacity={0.6 + 0.4 * Math.sin(frame / 9 + i)} />)}
        </g>
      ) : (
        <g>
          <circle cx={x + 260} cy={y + 90} r={48} fill="#fff3a6" />
          <path d={`M${x} ${y + 330} q60 -70 130 -20 q70 -80 150 -10 q40 -30 80 0 V${y + h} H${x} Z`} fill="#7fbf7a" />
          <ellipse cx={x + 90} cy={y + 120} rx={56} ry={20} fill="#fff" opacity={0.9} />
        </g>
      )}
      {[1, 2, 3].map((i) => <path key={i} d={`M${x + (w / 4) * i} ${y} V${y + h}`} stroke={INK} strokeWidth={6} />)}
      {[1, 2].map((i) => <path key={i} d={`M${x} ${y + (h / 3) * i} H${x + w}`} stroke={INK} strokeWidth={6} />)}
      <path d={`M${x - 40} ${y - 34} H${x + w + 40}`} stroke={INK} strokeWidth={10} strokeLinecap="round" />
      {[0, 1].map((k) => {
        const x0 = k ? x + w + 30 : x - 30, s = k ? -1 : 1, sway = Math.sin(frame / 38 + k) * 5;
        return <path key={k} d={`M${x0} ${y - 34} L${x0 + s * 96} ${y - 34} Q${x0 + s * (70 + sway)} ${y + 200} ${x0 + s * (84 + sway)} ${y + h + 50} L${x0 - s * 6} ${y + h + 56} Z`} fill="#e8825a" {...o} />;
      })}
    </g>
  );
};

const Clock: React.FC<PP> = ({ st, frame }) => {
  const cx = 80, cy = -930, r = 70, v = st.value ?? 600;
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#fff9ea" stroke={INK} strokeWidth={8} />
      {[...Array(12)].map((_, i) => <path key={i} transform={`rotate(${i * 30} ${cx} ${cy})`} d={`M${cx} ${cy - r + 10} v${i % 3 ? 7 : 14}`} stroke={INK} strokeWidth={i % 3 ? 3 : 5} />)}
      <path transform={`rotate(${(v / 60) * 30} ${cx} ${cy})`} d={`M${cx} ${cy + 6} V${cy - 32}`} stroke={INK} strokeWidth={8} strokeLinecap="round" />
      <path transform={`rotate(${(v % 60) * 6} ${cx} ${cy})`} d={`M${cx} ${cy + 8} V${cy - 50}`} stroke={INK} strokeWidth={5} strokeLinecap="round" />
      <path transform={`rotate(${(frame * 6) % 360} ${cx} ${cy})`} d={`M${cx} ${cy + 12} V${cy - 54}`} stroke="#d2382d" strokeWidth={3} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={6} fill={INK} />
    </g>
  );
};

const Calendar: React.FC<PP> = () => (
  <g transform="translate(10 -705)">
    <rect x={0} y={0} width={110} height={150} fill="#fffdf5" {...o} />
    <rect x={0} y={0} width={110} height={44} fill="#d2382d" {...o} />
    {[0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4].map((c) => <rect key={`${r}${c}`} x={12 + c * 18} y={58 + r * 20} width={10} height={10} fill={r === 1 && c === 3 ? "#d2382d" : "#c9c6bb"} />))}
    <circle cx={55} cy={-8} r={6} fill={INK} />
  </g>
);

const Picture: React.FC<PP> = ({ p }) => (
  <g transform="translate(10 -860)">
    <rect x={0} y={0} width={180} height={230} fill={WOOD} {...o} />
    <rect x={16} y={16} width={148} height={198} fill="#bfe3f5" stroke={INK} strokeWidth={3} />
    <path d="M16 170 q40 -60 76 -10 q30 -44 72 6 V214 H16 Z" fill={p.color ?? "#6dae6a"} />
    <circle cx={126} cy={64} r={20} fill="#ffd76a" />
  </g>
);

const Blackboard: React.FC<PP> = ({ p }) => (
  <g transform="translate(0 -830)">
    <rect x={0} y={0} width={560} height={380} rx={6} fill={WOOD} {...o} />
    <rect x={18} y={18} width={524} height={344} fill="#2f5d50" stroke={INK} strokeWidth={4} />
    {p.label ? txt(p.label, 280, 200, 64, "#f4f1e4", 470) : <path d="M70 120 h260 M70 190 h340 M70 260 h200" stroke="#f4f1e4" strokeWidth={8} strokeLinecap="round" opacity={0.8} />}
    <rect x={380} y={352} width={80} height={16} fill="#f4f1e4" stroke={INK} strokeWidth={3} />
  </g>
);

const Sign: React.FC<PP> = ({ p }) => (
  <g transform="translate(0 -990)">
    <rect x={0} y={0} width={460} height={130} rx={14} fill={p.color ?? "#d2382d"} {...o} />
    <rect x={12} y={12} width={436} height={106} rx={8} fill="none" stroke={GOLD} strokeWidth={5} />
    {txt(p.label || "দোকান", 230, 88, 62, "#fff8e0", 400)}
  </g>
);

const TV: React.FC<PP> = ({ st, frame }) => {
  const on = (st.on ?? 0) > 0.5;
  return (
    <g transform="translate(0 -710)">
      <rect x={0} y={0} width={360} height={220} rx={12} fill="#20222e" {...o} />
      <rect x={14} y={14} width={332} height={192} rx={6} fill={on ? ["#8fe3ff", "#ffb3c8", "#ffe08a"][Math.floor(frame / 20) % 3] : "#2e3142"} />
      {on ? <path d="M40 160 q60 -90 120 -20 q50 -60 120 20" fill="none" stroke="#fff" strokeWidth={8} opacity={0.6} /> : null}
    </g>
  );
};

// ── doors ──
const DoorBack: React.FC<PP> = ({ st }) => {
  const open = st.open ?? 0;
  return (
    <g>
      <rect x={22} y={-770} width={262} height={770} fill={open > 0.02 ? "#ffe2a0" : "#3a2a22"} />
      {open > 0.02 ? <g><rect x={22} y={-120} width={262} height={120} fill="#e0b87a" /><path d="M170 -680 h50 v70 h-50 Z" fill="#fff7dc" stroke="#caa05e" strokeWidth={5} /></g> : null}
    </g>
  );
};
const leaf = (x0: number, top: number, w0: number, st: Record<string, number>, frame: number, color = WOOD) => {
  const open = st.open ?? 0, knock = st.knock ?? 0;
  const shake = knock > 0.02 ? Math.sin(frame * 2.6) * 5 * knock : 0;
  const w = w0 * (1 - open * 0.8), x = x0 + w0 - w + shake, h = -top;
  return (
    <g>
      <rect x={x} y={top} width={w} height={h} fill={open > 0.3 ? WOOD_D : color} {...o} />
      {w > 90 ? <g><rect x={x + w * 0.14} y={top + 46} width={w * 0.72} height={h * 0.36} fill="none" stroke={WOOD_D} strokeWidth={6} /><rect x={x + w * 0.14} y={top + 46 + h * 0.44} width={w * 0.72} height={h * 0.4} fill="none" stroke={WOOD_D} strokeWidth={6} /></g> : null}
      <circle cx={x + 22} cy={top + h * 0.52} r={11} fill={GOLD} stroke={INK} strokeWidth={4} />
      {knock > 0.02 ? [0, 1, 2].map((i) => <path key={i} transform={`translate(${x0 + 30} ${top + 250}) rotate(${130 + i * 34})`} d={`M${40 + ((frame * 5 + i * 9) % 28)} 0 h34`} stroke="#fff" strokeWidth={9} strokeLinecap="round" opacity={knock} />) : null}
    </g>
  );
};
const DoorOver: React.FC<PP> = ({ st, frame }) => (
  <g>
    {leaf(22, -770, 262, st, frame)}
    <path d="M8 0 V-784 H298 V0" fill="none" stroke="#7d4a3b" strokeWidth={22} />
    <path d="M-3 0 V-795 H309 V0 M19 0 V-773 H287 V0" fill="none" stroke={INK} strokeWidth={4} />
  </g>
);
const doorLight = (pp: PP, dx: number, top: number, w: number): Light[] => {
  const open = pp.st.open ?? 0;
  if (open < 0.03) return [];
  const x = pp.p.x + dx, k = Math.min(1, open * 1.6);
  return [
    { kind: "poly", d: `M${x} ${FLOOR + top} H${x + w} V${FLOOR} L${x + w + 260} 1920 L${x - 420} 1920 L${x} ${FLOOR} Z`, strength: 0.85 * k, color: "#ffd98a" },
    { kind: "spot", x: x + w / 2, y: FLOOR + 60, r: 720, strength: 0.6 * k, color: "#ffd98a" },
  ];
};

// ── furniture ──
const Bed: React.FC<PP> = ({ p }) => {
  const top = 90, bottom = BASE, w = 640, x = 10;
  return (
    <g>
      <rect x={x - 14} y={top - 190} width={40} height={bottom - top + 210} rx={12} fill="#7d5235" {...o} />
      <rect x={x + w - 22} y={top - 44} width={34} height={bottom - top + 64} rx={10} fill="#7d5235" {...o} />
      <rect x={x + 6} y={top + 44} width={w - 18} height={bottom - top - 44} fill={WOOD} {...o} />
      <rect x={x + 6} y={top - 4} width={w - 18} height={56} rx={16} fill="#fdf3dc" {...o} />
      {[...Array(9)].map((_, i) => <g key={i} transform={`translate(${x + 60 + i * 64} ${top + 26})`}><circle r={7} fill="#e8825a" /><circle r={3} fill={GOLD} /></g>)}
      <path d={`M${x + 22} ${top - 2} q-6 -52 40 -54 h86 q44 2 40 54 Z`} fill="#fff" {...o} />
      {/* the blanket folded at the foot when nobody is in */}
      <path d={`M${x + w - 190} ${top + 2} q10 -34 80 -30 q70 -4 84 30 Z`} fill={p.color ?? "#3f7fbf"} {...o} />
    </g>
  );
};
const BedOver: React.FC<PP> = ({ p, st }) => {
  const b = st.blanket ?? 0, top = 90, right = 10 + 640;
  if (b < 0.03) return null;
  const left = right - 40 - b * 370;
  return (
    <g>
      <path d={`M${left} ${top + 2} Q${left + 20} ${top - 62 * b - 8} ${left + 120} ${top - 58 * b - 10} Q${left + 220} ${top - 100 * b - 6} ${right - 30} ${top - 30 * b - 6} L${right - 22} ${top + 60} L${left - 10} ${top + 60} Z`} fill={p.color ?? "#3f7fbf"} {...o} />
      <path d={`M${left + 4} ${top + 26} H${right - 26}`} stroke={GOLD} strokeWidth={7} />
      <path d={`M${left + 60} ${top - 8} q40 -20 90 0 M${left + 170} ${top} q40 -16 80 4`} stroke="rgba(0,0,0,.22)" strokeWidth={5} fill="none" strokeLinecap="round" opacity={b} />
    </g>
  );
};

const Sofa: React.FC<PP> = ({ p }) => {
  const c = p.color ?? "#c96b4a";
  return (
    <g>
      <rect x={30} y={-90} width={500} height={250} rx={36} fill={c} {...o} />
      <path d="M280 -70 V90" stroke="rgba(0,0,0,.2)" strokeWidth={5} />
      <rect x={50} y={92} width={460} height={76} rx={20} fill="#e39a7c" {...o} />
      <rect x={0} y={20} width={74} height={BASE - 30} rx={30} fill={c} {...o} />
      <rect x={486} y={20} width={74} height={BASE - 30} rx={30} fill={c} {...o} />
      <rect x={60} y={166} width={440} height={40} fill={c} {...o} />
      <path d={`M70 ${BASE - 14} v14 M490 ${BASE - 14} v14`} stroke={INK} strokeWidth={12} strokeLinecap="round" />
    </g>
  );
};

const chairArt = (x: number) => (
  <g>
    <path d={`M${x - 46} ${BASE} V-110 M${x + 46} ${BASE} V96`} stroke={INK} strokeWidth={22} strokeLinecap="round" />
    <path d={`M${x - 46} ${BASE} V-110 M${x + 46} ${BASE} V96`} stroke={WOOD_L} strokeWidth={13} strokeLinecap="round" />
    <rect x={x - 58} y={-116} width={24} height={150} rx={10} fill={WOOD} {...o} />
    <rect x={x - 60} y={86} width={122} height={22} rx={8} fill={WOOD} {...o} />
  </g>
);
const Chair: React.FC<PP> = () => chairArt(92);

const DeskBack: React.FC<PP> = () => chairArt(120);
const DeskOver: React.FC<PP> = ({ night }) => (
  <g>
    <path d={`M230 ${BASE} V30 M440 ${BASE} V30`} stroke={INK} strokeWidth={26} strokeLinecap="round" />
    <path d={`M230 ${BASE} V30 M440 ${BASE} V30`} stroke={WOOD_L} strokeWidth={16} strokeLinecap="round" />
    <rect x={200} y={14} width={270} height={30} rx={8} fill={WOOD} {...o} />
    <rect x={250} y={44} width={170} height={70} fill={WOOD_D} {...o} />
    <circle cx={335} cy={80} r={8} fill={GOLD} stroke={INK} strokeWidth={3} />
    {/* books and a lamp */}
    <rect x={226} y={-8} width={96} height={22} fill="#d2382d" {...o} /><rect x={236} y={-28} width={82} height={20} fill="#3f7fbf" {...o} /><rect x={232} y={-46} width={70} height={18} fill={GOLD} {...o} />
    <path d="M416 14 V-70 L380 -108" fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" />
    <path d="M346 -100 L398 -132 L410 -98 Z" fill={night ? "#ffe9a8" : "#e8825a"} {...o} />
    <rect x={396} y={4} width={44} height={12} rx={4} fill="#6d6f7c" {...o} />
  </g>
);

const TableBack: React.FC<PP> = () => <g>{chairArt(86)}<g transform="translate(540 0) scale(-1 1)">{chairArt(86)}</g></g>;
const TableOver: React.FC<PP> = ({ p }) => (
  <g>
    <path d={`M170 ${BASE} V40 M370 ${BASE} V40`} stroke={INK} strokeWidth={26} strokeLinecap="round" />
    <path d={`M170 ${BASE} V40 M370 ${BASE} V40`} stroke={WOOD_L} strokeWidth={16} strokeLinecap="round" />
    <rect x={130} y={12} width={280} height={32} rx={10} fill={WOOD} {...o} />
    <path d="M150 44 h240 v36 q-120 26 -240 0 Z" fill={p.color ?? "#f4efe0"} {...o} />
    <ellipse cx={270} cy={8} rx={52} ry={12} fill="#fff" {...o} /><ellipse cx={270} cy={0} rx={34} ry={12} fill="#f0b45a" {...o} />
    <rect x={196} y={-30} width={22} height={42} rx={5} fill="#bfe3f5" {...o} /><rect x={326} y={-30} width={22} height={42} rx={5} fill="#bfe3f5" {...o} />
  </g>
);

const Bench: React.FC<PP> = () => (
  <g>
    <path d={`M50 ${BASE} V96 M410 ${BASE} V96`} stroke={INK} strokeWidth={26} strokeLinecap="round" />
    <path d={`M50 ${BASE} V96 M410 ${BASE} V96`} stroke={WOOD_L} strokeWidth={16} strokeLinecap="round" />
    <rect x={10} y={84} width={440} height={30} rx={8} fill={WOOD} {...o} />
    <path d={`M50 ${BASE - 40} H410`} stroke={INK} strokeWidth={14} /><path d={`M50 ${BASE - 40} H410`} stroke={WOOD_D} strokeWidth={6} />
  </g>
);

const Almirah: React.FC<PP> = ({ p }) => (
  <g transform="translate(0 40)">
    <rect x={10} y={-560} width={250} height={560} rx={8} fill={p.color ?? "#7f97a8"} {...o} />
    <path d="M135 -560 V0" stroke={INK} strokeWidth={5} />
    <rect x={30} y={-530} width={86} height={230} fill="none" stroke="rgba(0,0,0,.2)" strokeWidth={5} /><rect x={154} y={-530} width={86} height={230} fill="#cfe6f2" stroke={INK} strokeWidth={4} />
    <path d="M166 -500 l40 60 M190 -510 l30 44" stroke="#fff" strokeWidth={6} strokeLinecap="round" />
    <rect x={118} y={-290} width={8} height={50} rx={4} fill={INK} /><rect x={144} y={-290} width={8} height={50} rx={4} fill={INK} />
    <path d="M24 0 v16 M246 0 v16" stroke={INK} strokeWidth={14} strokeLinecap="round" />
  </g>
);

const Shelf: React.FC<PP> = () => (
  <g transform="translate(0 40)">
    <rect x={10} y={-540} width={240} height={540} fill={WOOD} {...o} />
    {[0, 1, 2, 3].map((r) => (
      <g key={r}>
        <rect x={24} y={-524 + r * 130} width={212} height={112} fill={WOOD_D} stroke={INK} strokeWidth={4} />
        {[...Array(7)].map((_, i) => { const h = 70 + ((i * 37 + r * 19) % 34); return <rect key={i} x={30 + i * 29} y={-412 + r * 130 - h} width={24} height={h} fill={["#d2382d", "#3f7fbf", GOLD, "#2e8b8b", "#e8825a", "#8a6fc9", "#f4efe0"][(i + r * 3) % 7]} stroke={INK} strokeWidth={3} />; })}
      </g>
    ))}
  </g>
);

const Fridge: React.FC<PP> = ({ p, st }) => {
  const open = st.open ?? 0;
  return (
    <g transform="translate(0 40)">
      <rect x={10} y={-470} width={200} height={470} rx={14} fill={open > 0.3 ? "#fff6cf" : p.color ?? "#e9eef2"} {...o} />
      {open > 0.3 ? <g><path d="M24 -330 H196 M24 -200 H196" stroke="#c9c6bb" strokeWidth={6} /><rect x={40} y={-380} width={36} height={48} rx={6} fill="#6dae6a" stroke={INK} strokeWidth={3} /><circle cx={130} cy={-228} r={24} fill="#e8825a" stroke={INK} strokeWidth={3} /></g> : <g><path d="M10 -320 H210" stroke={INK} strokeWidth={5} /><rect x={28} y={-420} width={10} height={70} rx={5} fill={INK} /><rect x={28} y={-290} width={10} height={110} rx={5} fill={INK} /></g>}
      {open > 0.3 ? <rect x={210 - 30} y={-470} width={34} height={470} rx={10} fill="#cfd6db" {...o} /> : null}
    </g>
  );
};

const CounterOver: React.FC<PP> = ({ p }) => (
  <g>
    <rect x={10} y={-170} width={500} height={34} rx={8} fill={WOOD_L} {...o} />
    <rect x={24} y={-136} width={472} height={BASE + 136} fill={p.color ?? WOOD} {...o} />
    <rect x={50} y={-106} width={420} height={BASE + 76} fill="none" stroke="rgba(0,0,0,.22)" strokeWidth={6} />
    {p.label ? <Upright p={p} cx={260}>{txt(p.label, 260, 60, 50, "#fff8e0", 380)}</Upright> : null}
    <rect x={380} y={-218} width={90} height={48} rx={6} fill="#20222e" {...o} /><rect x={50} y={-210} width={50} height={40} rx={6} fill="#bfe3f5" {...o} />
  </g>
);

const StallBack: React.FC<PP> = ({ p }) => (
  <g>
    <path d="M30 150 V-560 M570 150 V-560" stroke={INK} strokeWidth={24} strokeLinecap="round" /><path d="M30 150 V-560 M570 150 V-560" stroke={WOOD_L} strokeWidth={14} strokeLinecap="round" />
    <rect x={40} y={-430} width={520} height={560} fill="#5a4a3c" stroke={INK} strokeWidth={4} />
    <rect x={60} y={-330} width={480} height={14} fill={WOOD_L} {...o} />
    {[...Array(6)].map((_, i) => <g key={i} transform={`translate(${96 + i * 80} -332)`}><rect x={-24} y={-70} width={48} height={70} rx={10} fill="#cfe6f2" opacity={0.9} {...o} /><rect x={-20} y={-44} width={40} height={40} fill={["#e8825a", GOLD, "#c96b4a", "#f4efe0", "#8fbf6a", "#d2382d"][i]} /><rect x={-26} y={-82} width={52} height={14} rx={4} fill="#d2382d" {...o} /></g>)}
    {[...Array(5)].map((_, i) => <path key={i} d={`M${130 + i * 86} -560 v${60 + (i % 2) * 24}`} stroke={INK} strokeWidth={4} />)}
    {[...Array(5)].map((_, i) => <rect key={i} x={112 + i * 86} y={-500 + (i % 2) * 24} width={36} height={50} rx={6} fill={[GOLD, "#d2382d", "#6dae6a", "#3f7fbf", "#e8825a"][i]} {...o} />)}
    {/* awning */}
    <path d="M-10 -560 H610 L640 -450 H-40 Z" fill={p.color ?? "#d2382d"} {...o} />
    {[...Array(7)].map((_, i) => <path key={i} d={`M${-40 + i * 97} -450 q48 60 97 0`} fill={i % 2 ? "#fff8e0" : p.color ?? "#d2382d"} {...o} />)}
    {p.label ? txt(p.label, 300, -486, 52, "#fff8e0", 480) : null}
  </g>
);
const StallOver: React.FC<PP> = ({ frame }) => (
  <g transform="translate(0 -150)">
    <rect x={20} y={-10} width={560} height={30} rx={8} fill={WOOD_L} {...o} />
    <rect x={34} y={20} width={532} height={BASE + 130} fill={WOOD} {...o} />
    {[...Array(6)].map((_, i) => <path key={i} d={`M${34 + (i + 1) * 76} 20 V${BASE + 150}`} stroke={WOOD_D} strokeWidth={5} />)}
    {/* kettle on the stove, steam, cups */}
    <rect x={410} y={-36} width={110} height={28} rx={6} fill="#4a4d5c" {...o} />
    <path d="M430 -36 q-12 -70 36 -76 q48 6 36 76 Z" fill="#c9ced6" {...o} /><path d="M500 -84 q34 -6 36 -34" fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" /><path d="M442 -110 q24 -34 48 0" fill="none" stroke={INK} strokeWidth={7} />
    {[0, 1].map((i) => <path key={i} d={`M${456 + i * 22} ${-126 - ((frame * 1.4 + i * 20) % 50)} q-12 -14 0 -28 q12 -14 0 -28`} fill="none" stroke="#fff" strokeWidth={6} strokeLinecap="round" opacity={0.7 - (((frame * 1.4 + i * 20) % 50) / 50) * 0.7} />)}
    {[0, 1, 2].map((i) => <path key={i} d={`M${80 + i * 56} -10 l6 -40 h32 l6 40 Z`} fill="#fff8e0" {...o} />)}
    <rect x={60} y={-96} width={70} height={46} rx={8} fill="#e8825a" {...o} />
  </g>
);

const houseDoor = (x: number, top: number, w: number, st: Record<string, number>, frame: number, color: string) => (
  <g>
    {leaf(x, top, w, st, frame, color)}
    <path d={`M${x - 10} 0 V${top - 10} H${x + w + 10} V0`} fill="none" stroke={INK} strokeWidth={5} />
  </g>
);
const HutBack: React.FC<PP> = ({ p, st }) => (
  <g>
    <rect x={40} y={-600} width={500} height={600} fill={p.color ?? "#e2c9a0"} {...o} />
    <path d="M40 -90 H540" stroke="#b9895a" strokeWidth={40} opacity={0.55} />
    <path d="M-10 -590 L290 -860 L590 -590 Z" fill="#8f9aa6" {...o} />
    {[...Array(9)].map((_, i) => <path key={i} d={`M${290 + (i - 4) * 62} -600 L${290 + (i - 4) * 20} -820`} stroke="rgba(0,0,0,.22)" strokeWidth={5} />)}
    <rect x={430} y={-430} width={84} height={110} fill="#3a2a22" {...o} /><path d="M472 -430 V-320 M430 -375 H514" stroke={WOOD_L} strokeWidth={6} />
    <rect x={190} y={-560} width={200} height={560} fill={(st.open ?? 0) > 0.02 ? "#ffe2a0" : "#3a2a22"} />
  </g>
);
const HutOver: React.FC<PP> = ({ st, frame }) => houseDoor(190, -560, 200, st, frame, WOOD);
const BuildingBack: React.FC<PP> = ({ p, night, st }) => (
  <g>
    <rect x={10} y={-1000} width={500} height={1000} fill={p.color ?? "#e8d9b8"} {...o} />
    <rect x={-6} y={-1024} width={532} height={40} fill="#b9895a" {...o} />
    {[0, 1].map((r) => [0, 1, 2].map((c) => <g key={`${r}${c}`}><rect x={52 + c * 150} y={-940 + r * 150} width={110} height={104} fill={night ? ((r + c) % 2 ? "#ffe9a8" : "#2a3560") : "#bfe3f5"} {...o} /><path d={`M${107 + c * 150} ${-940 + r * 150} v104`} stroke={INK} strokeWidth={4} /></g>))}
    {p.label ? <g><rect x={60} y={-630 - 84} width={400} height={84} rx={10} fill="#2f5d50" {...o} />{txt(p.label, 260, -630 - 24, 50, "#fff8e0", 360)}</g> : null}
    <rect x={160} y={-620} width={200} height={620} fill={(st.open ?? 0) > 0.02 ? "#ffe2a0" : "#3a2a22"} />
    <path d="M110 0 h300 v-22 h-300 Z" fill="#9b9488" {...o} />
  </g>
);
const BuildingOver: React.FC<PP> = ({ st, frame }) => houseDoor(160, -620, 200, st, frame, "#5d7a8c");

const Tree: React.FC<PP> = ({ frame }) => {
  const s = Math.sin(frame / 40) * 6;
  return (
    <g>
      <path d="M160 60 Q150 -200 130 -330 L250 -330 Q232 -200 226 60 Q190 76 160 60 Z" fill="#7d5235" {...o} />
      <path d="M176 -80 q14 -60 6 -130 M208 -40 q-6 -50 8 -120" stroke="rgba(0,0,0,.22)" strokeWidth={5} fill="none" />
      <g transform={`translate(${s} 0)`}>
        <circle cx={90} cy={-420} r={130} fill="#4f9a56" {...o} /><circle cx={290} cy={-430} r={140} fill="#4f9a56" {...o} /><circle cx={190} cy={-560} r={150} fill="#5fae62" {...o} />
        <circle cx={190} cy={-440} r={120} fill="#5fae62" />
        <path d="M110 -560 q40 -40 90 -10 M230 -480 q40 -30 80 6 M60 -430 q30 -30 70 -6" stroke="#3f7f48" strokeWidth={6} fill="none" strokeLinecap="round" />
      </g>
    </g>
  );
};

const Lamp: React.FC<PP> = ({ night }) => (
  <g>
    <path d="M55 40 V-700 Q55 -760 110 -760" fill="none" stroke={INK} strokeWidth={22} strokeLinecap="round" /><path d="M55 40 V-700 Q55 -760 110 -760" fill="none" stroke="#6d6f7c" strokeWidth={12} strokeLinecap="round" />
    <path d="M90 -770 h70 l14 40 h-98 Z" fill={night ? "#ffe9a8" : "#d9d4c4"} {...o} />
    <rect x={30} y={20} width={50} height={30} rx={6} fill="#4a4d5c" {...o} />
  </g>
);

const Rickshaw: React.FC<PP> = ({ p }) => (
  <g>
    <circle cx={120} cy={130} r={90} fill="none" stroke={INK} strokeWidth={12} /><circle cx={120} cy={130} r={8} fill={INK} />
    {[0, 45, 90, 135].map((a) => <path key={a} transform={`rotate(${a} 120 130)`} d="M34 130 H206" stroke={INK} strokeWidth={3} />)}
    <circle cx={412} cy={150} r={70} fill="none" stroke={INK} strokeWidth={12} /><circle cx={412} cy={150} r={7} fill={INK} />
    {/* the puller's bicycle front: crank and pedals under the saddle, a fork to the front wheel, a handlebar to hold */}
    <path d="M120 130 L305 115 L338 -34 M305 115 L426 -34 M338 -30 L426 -40 L412 150 M426 -40 L432 -96 L410 -90" fill="none" stroke={INK} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
    <path d="M318 -52 h58" stroke={INK} strokeWidth={13} strokeLinecap="round" />
    <circle cx={305} cy={115} r={15} fill="none" stroke={INK} strokeWidth={5} />
    <path d="M279 115 H331" stroke={INK} strokeWidth={7} strokeLinecap="round" /><path d="M267 115 h22 M321 115 h22" stroke={INK} strokeWidth={9} strokeLinecap="round" />
    <path d="M30 60 H250 V110 H30 Z" fill={p.color ?? "#d2382d"} {...o} /><rect x={50} y={36} width={170} height={30} rx={10} fill="#3f7fbf" {...o} />
    <path d="M20 60 Q0 -150 110 -190 Q230 -200 262 -90 L250 -80 Q220 -150 120 -150 Q50 -130 56 60 Z" fill={GOLD} {...o} />
    <path d="M70 -120 q60 -50 150 -10" stroke="#d2382d" strokeWidth={7} fill="none" />
  </g>
);

const Plant: React.FC<PP> = ({ frame }) => (
  <g transform="translate(0 60)">
    {[-40, -14, 14, 40].map((a, i) => <path key={i} transform={`rotate(${a + Math.sin(frame / 30 + i) * 2} 75 -70)`} d="M75 -70 Q50 -190 75 -280 Q100 -190 75 -70 Z" fill={i % 2 ? "#5fae62" : "#4f9a56"} {...o} />)}
    <path d="M30 -80 H120 L108 0 H42 Z" fill="#c96b4a" {...o} /><rect x={22} y={-96} width={106} height={22} rx={6} fill="#b9644c" {...o} />
  </g>
);

const Rug: React.FC<PP> = ({ p }) => (
  <g>
    <ellipse cx={350} cy={450} rx={350} ry={92} fill={p.color ?? "#2e8b8b"} {...o} />
    <ellipse cx={350} cy={450} rx={280} ry={64} fill="none" stroke={GOLD} strokeWidth={7} strokeDasharray="20 16" />
  </g>
);

/** a woven pati: straw with coloured bands, lying on the floor in front of the furniture */
const Mat: React.FC<PP> = ({ p }) => (
  <g>
    <path d="M20 400 L600 400 L620 470 L0 470 Z" fill={p.color ?? "#e6c27a"} {...o} />
    {[0, 1, 2].map((j) => <path key={j} d={`M${8 + j * 2} ${418 + j * 18} H${612 - j * 2}`} stroke={["#c0392b", "#2e8b57", "#c0392b"][j]} strokeWidth={6} />)}
    {[...Array(14)].map((_, j) => <path key={`v${j}`} d={`M${60 + j * 38} 402 l-4 66`} stroke="#b8954a" strokeWidth={2} />)}
  </g>
);

export const ART: Record<string, PieceArt> = {
  window: { Back: Window, lights: ({ p, night }) => (night ? [{ kind: "poly", d: `M${p.x + 16} ${FLOOR - 940} h360 L${p.x + 760} ${FLOOR + 430} H${p.x + 140} Z`, strength: 0.2, color: "#9db8ff" }] : []) },
  clock: { Back: Clock }, calendar: { Back: Calendar }, picture: { Back: Picture }, blackboard: { Back: Blackboard }, sign: { Back: Sign },
  tv: { Back: TV, lights: ({ p, st }) => ((st.on ?? 0) > 0.5 ? [{ kind: "spot", x: p.x + 180, y: FLOOR - 400, r: 700, strength: 0.7, color: "#a9dcff" }] : []) },
  door: { Back: DoorBack, Over: DoorOver, lights: (pp) => doorLight(pp, 22, -770, 262) },
  bed: { Back: Bed, Over: BedOver }, sofa: { Back: Sofa }, chair: { Back: Chair },
  desk: { Back: DeskBack, Over: DeskOver, lights: ({ p, dark }) => (dark ? [{ kind: "spot", x: p.flip ? p.x + p.w - 360 : p.x + 360, y: FLOOR - 40, r: 330, strength: 0.8, color: "#ffe9a8" }] : []) },
  table: { Back: TableBack, Over: TableOver }, bench: { Back: Bench }, almirah: { Back: Almirah }, shelf: { Back: Shelf }, fridge: { Back: Fridge },
  counter: { Back: () => null, Over: CounterOver }, stall: { Back: StallBack, Over: StallOver, lights: ({ p, dark }) => (dark ? [{ kind: "spot", x: p.x + 300, y: FLOOR - 200, r: 560, strength: 0.85, color: "#ffd98a" }] : []) },
  hut: { Back: HutBack, Over: HutOver, lights: (pp) => doorLight(pp, 190, -560, 200) },
  building: { Back: BuildingBack, Over: BuildingOver, lights: (pp) => doorLight(pp, 160, -620, 200) },
  tree: { Back: Tree },
  lamp: { Back: Lamp, lights: ({ p, dark }) => (dark ? [{ kind: "poly", d: `M${p.x + 80} ${FLOOR - 740} h100 L${p.x + 520} ${FLOOR + 520} H${p.x - 280} Z`, strength: 0.7, color: "#ffe9a8" }] : []) },
  rickshaw: { Back: Rickshaw }, plant: { Back: Plant }, rug: { Back: Rug }, mat: { Back: Mat },
  // a piece designed for this script (design.ts): drawn from its own solids
  built: BuiltArt,
};
