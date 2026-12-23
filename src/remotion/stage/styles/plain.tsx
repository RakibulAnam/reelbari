import React from "react";
import { FONT_STACK } from "../../fonts";
import { FLOOR, H, W, type SetPlan } from "../catalog";
import type { ArtStyle, BubbleProps, ShellProps } from "./common";
import { Held, WornOn, alone, figureAt, type FigGroup, type Region } from "./figure";
import type { ActorDraw } from "../rig";

/**
 * The neutral pen (looks/plain.ts): solid colours, an even dark outline, a tidy tiled room or a painted sky. Nobody
 * chooses it. It is what draws props and creatures no style repaints, and the whole picture on a TV or a phone inside a
 * 3D reel, people included.
 */
const INK = "#1d1b2e";
const shadeHex = (hex: string, k: number) => {
  const n = parseInt((/^#[0-9a-f]{6}$/i.test(hex) ? hex : "#bfe0d2").slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
};

const Room: React.FC<{ plan: SetPlan; frame: number }> = ({ plan, frame }) => {
  const fan = (frame * 7) % 360;
  return (
    <g>
      <rect x={0} y={0} width={W} height={FLOOR} fill={plan.wall} />
      <rect x={0} y={0} width={W} height={150} fill={shadeHex(plan.wall, 0.3)} />
      <path d={`M0 150 H${W}`} stroke={shadeHex(plan.wall, -0.12)} strokeWidth={5} />
      {[...Array(9)].map((_, i) => <path key={i} d={`M${60 + i * 125} ${420 + ((i * 97) % 300)} q10 -6 22 0`} stroke={shadeHex(plan.wall, -0.07)} strokeWidth={4} fill="none" />)}
      <rect x={0} y={FLOOR} width={W} height={H - FLOOR} fill={plan.floor} />
      {[-7, -5, -3, -1.6, -0.5, 0.5, 1.6, 3, 5, 7].map((k) => <path key={k} d={`M${540 + k * 66} ${FLOOR} L${540 + k * 300} ${H}`} stroke={shadeHex(plan.floor, -0.13)} strokeWidth={4} />)}
      {[40, 105, 200, 330, 500].map((d) => <path key={d} d={`M0 ${FLOOR + d} H${W}`} stroke={shadeHex(plan.floor, -0.13)} strokeWidth={4} />)}
      <rect x={0} y={FLOOR - 34} width={W} height={34} fill={shadeHex(plan.floor, -0.35)} stroke={INK} strokeWidth={4} />
      <g transform="translate(540 96)">
        <rect x={-7} y={-96} width={14} height={70} fill="#6d6f7c" stroke={INK} strokeWidth={4} />
        <g transform={`scale(1 .22) rotate(${fan})`}>
          {[0, 120, 240].map((a) => <path key={a} transform={`rotate(${a})`} d="M0 -22 L250 -34 Q276 0 250 34 L0 22 Z" fill="#f1ead8" stroke={INK} strokeWidth={6} />)}
        </g>
        <ellipse cx={0} cy={0} rx={44} ry={20} fill="#8a5a3c" stroke={INK} strokeWidth={5} />
      </g>
    </g>
  );
};

const SKY: Record<SetPlan["light"], [string, string]> = { day: ["#7cc4f2", "#d8f0fb"], evening: ["#f08a5d", "#ffd9a0"], night: ["#141c4a", "#2b3a7a"], lit: ["#141c4a", "#2b3a7a"] };
const Outdoor: React.FC<{ plan: SetPlan; frame: number; uid: string }> = ({ plan, frame, uid }) => {
  const nightSky = plan.light === "night" || plan.light === "lit";
  const far = nightSky ? "#22306a" : plan.light === "evening" ? "#b9644c" : "#8cc79a";
  const far2 = nightSky ? "#1a2556" : plan.light === "evening" ? "#96503d" : "#74b584";
  const hz = FLOOR - 40;
  return (
    <g>
      <defs><linearGradient id={`${uid}sky`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={SKY[plan.light][0]} /><stop offset="1" stopColor={SKY[plan.light][1]} /></linearGradient></defs>
      <rect x={0} y={0} width={W} height={FLOOR} fill={`url(#${uid}sky)`} />
      {nightSky ? (
        <g><circle cx={830} cy={250} r={70} fill="#fff6c9" /><circle cx={862} cy={232} r={62} fill={SKY.night[0]} />{[...Array(26)].map((_, i) => <circle key={i} cx={(i * 211) % W} cy={60 + ((i * 137) % 700)} r={i % 3 ? 3 : 5} fill="#fff" opacity={0.5 + 0.5 * Math.sin(frame / 10 + i)} />)}</g>
      ) : (
        <g><circle cx={850} cy={plan.light === "evening" ? 760 : 260} r={84} fill={plan.light === "evening" ? "#ffe08a" : "#fff3a6"} />{[0, 1, 2].map((i) => <g key={i} transform={`translate(${((i * 420 + frame * (0.25 + i * 0.1)) % (W + 400)) - 200} ${200 + i * 150})`} opacity={0.92}><ellipse cx={0} cy={0} rx={110} ry={34} fill="#fff" /><ellipse cx={-50} cy={-22} rx={56} ry={30} fill="#fff" /><ellipse cx={36} cy={-28} rx={66} ry={36} fill="#fff" /></g>)}</g>
      )}
      {plan.backdrop === "city" || plan.backdrop === "market" ? (
        <g>{[...Array(9)].map((_, i) => { const bw = 110 + ((i * 53) % 70), bh = 300 + ((i * 131) % 420), x = i * 128 - 30; return <g key={i}><rect x={x} y={hz - bh} width={bw} height={bh + 40} fill={i % 2 ? far : far2} />{[...Array(Math.floor(bh / 70))].map((__, r) => [0, 1].map((c) => <rect key={`${r}${c}`} x={x + 18 + c * (bw / 2 - 6)} y={hz - bh + 24 + r * 70} width={bw / 2 - 28} height={34} fill={nightSky ? ((r + c + i) % 3 ? "#ffe9a8" : "#101842") : "#e9f6fc"} opacity={0.8} />))}</g>; })}</g>
      ) : plan.backdrop === "village" ? (
        <g>
          <path d={`M0 ${hz} q140 -150 300 -70 q160 -130 340 -40 q170 -120 440 -30 V${FLOOR} H0 Z`} fill={far2} />
          {[90, 420, 800, 980].map((x, i) => <g key={i} transform={`translate(${x} ${hz - 40})`}><path d="M0 0 q-8 -160 6 -330" fill="none" stroke={far} strokeWidth={16} strokeLinecap="round" />{[-70, -35, 0, 35, 70].map((a) => <path key={a} transform={`translate(6 -330) rotate(${a + Math.sin(frame / 34 + i) * 3})`} d="M0 0 q20 -90 0 -170 q-30 80 0 170" fill={far} />)}</g>)}
          {[220, 620].map((x, i) => <g key={i} transform={`translate(${x} ${hz})`}><rect x={0} y={-110} width={170} height={120} fill={far} /><path d="M-24 -110 L85 -200 L194 -110 Z" fill={far2} stroke={far} strokeWidth={6} /></g>)}
        </g>
      ) : plan.backdrop === "river" ? (
        <g>
          <path d={`M0 ${hz - 60} q270 -70 540 -30 q270 -60 540 -10 V${FLOOR} H0 Z`} fill={far2} />
          <rect x={0} y={hz - 20} width={W} height={60} fill={nightSky ? "#22407a" : "#6fb7e6"} />
          {[...Array(6)].map((_, i) => <path key={i} d={`M${((i * 200 + frame * 1.2) % (W + 200)) - 100} ${hz + (i % 3) * 14} q30 -10 60 0`} stroke="#fff" strokeWidth={5} fill="none" opacity={0.6} />)}
          <g transform={`translate(${300 + Math.sin(frame / 50) * 30} ${hz - 10})`}><path d="M-90 0 q90 50 180 0 Z" fill={INK} /><path d="M0 0 V-120 L70 -20 Z" fill="#fff8e0" stroke={INK} strokeWidth={4} /></g>
        </g>
      ) : plan.backdrop === "field" ? (
        <g><path d={`M0 ${hz - 30} q270 -90 540 -40 q270 -70 540 -20 V${FLOOR} H0 Z`} fill={far2} />{[...Array(18)].map((_, i) => <path key={i} d={`M${i * 62 + 10} ${hz + 20} q8 -60 ${Math.sin(frame / 20 + i) * 8} -110`} stroke={far} strokeWidth={8} fill="none" strokeLinecap="round" />)}</g>
      ) : null}
      {/* the ground, with a worn path */}
      <rect x={0} y={FLOOR} width={W} height={H - FLOOR} fill={plan.floor} />
      <path d={`M0 ${FLOOR} H${W}`} stroke={shadeHex(plan.floor, -0.25)} strokeWidth={8} />
      <path d={`M-40 ${FLOOR + 300} Q540 ${FLOOR + 230} ${W + 40} ${FLOOR + 310} V${FLOOR + 520} Q540 ${FLOOR + 440} -40 ${FLOOR + 530} Z`} fill={shadeHex(plan.floor, 0.16)} />
      {[...Array(14)].map((_, i) => <ellipse key={i} cx={(i * 173) % W} cy={FLOOR + 40 + ((i * 97) % 600)} rx={16 + (i % 3) * 8} ry={5} fill={shadeHex(plan.floor, -0.14)} />)}
    </g>
  );
};

const Shell: React.FC<ShellProps> = ({ plan, frame, uid }) => (plan.place === "outdoor" ? <Outdoor plan={plan} frame={frame} uid={uid} /> : <Room plan={plan} frame={frame} />);

const Bubble: React.FC<BubbleProps> = ({ text, tailX, tailDown, width }) => (
  <div style={{ position: "relative", width }}>
    <div style={{ background: "#fff", border: `6px solid ${INK}`, borderRadius: 38, padding: "22px 30px 26px", fontFamily: FONT_STACK, fontWeight: 700, fontSize: 50, lineHeight: 1.3, color: INK, textAlign: "center", boxShadow: "0 10px 0 rgba(0,0,0,.28)" }}>{text}</div>
    <svg width={60} height={50} style={{ position: "absolute", left: tailX - 30, ...(tailDown ? { bottom: -40 } : { top: -40, transform: "scaleY(-1)" }) }}>
      <path d="M4 0 L30 44 L56 0" fill="#fff" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      <rect x={6} y={-6} width={48} height={10} fill="#fff" />
    </svg>
  </div>
);

const f1 = (v: number) => v.toFixed(1);
function cloth(r: Region, w: number) {
  const thin = r.part.what === "nose" || (r.part.layer === 0 && (r.part.what === "limb" || r.part.what === "body" || r.part.what === "neck"));
  return <path key={r.key} d={r.d} fill={r.behind ? shadeHex(r.color, -0.28) : r.color} fillRule="evenodd" {...(r.mark || (thin && r.part.what !== "nose") ? {} : { stroke: INK, strokeWidth: w * (thin ? 0.5 : 0.7), strokeLinejoin: "round" as const })} />;
}
/** the eyes, the brows and the mouth, as the recipe set them */
const face = (g: FigGroup, w: number) => g.marks.map((m) => {
  const pen = { fill: "none", stroke: INK, strokeWidth: Math.max(w * 0.7, m.w * 0.8), strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (m.what === "pupil") return <path key={m.id} d={m.d} fill={INK} />;
  if (m.what === "glint" || m.what === "teeth") return <path key={m.id} d={m.d} fill="#ffffff" />;
  if (m.what === "tongue") return <path key={m.id} d={m.d} fill="#e8705f" />;
  if (m.closed && m.what !== "brow") return <path key={m.id} d={m.d} fill={m.what === "mouth" && m.id !== "beak" ? "#5a1f28" : m.color} stroke={INK} strokeWidth={w * 0.55} strokeLinejoin="round" />;
  return <path key={m.id} d={m.d} {...pen} />;
});
/** a person or an animal, from their recipe: flat colour in every part and one dark line round each group */
const Actor: React.FC<{ d: ActorDraw }> = ({ d }) => {
  const fig = figureAt(d.now ?? alone(d)), w = Math.max(3, Math.min(7, 2 + fig.body.H * fig.px * 0.007)), s = fig.shadow;
  return (
    <g>
      {s ? <ellipse cx={s.x} cy={s.y + 4} rx={s.rx} ry={s.ry} fill={INK} opacity={0.16} /> : null}
      {fig.groups.map((g) => (
        <g key={g.name}>
          <Held of={g} />
          {g.finger ? <rect x={-g.finger.w} y={-g.finger.l} width={g.finger.w * 2} height={g.finger.l} rx={g.finger.w} transform={`translate(${f1(g.finger.x)} ${f1(g.finger.y)}) rotate(${f1(g.finger.rot)})`} fill={g.finger.color} stroke={INK} strokeWidth={w} /> : null}
          {g.regions.map((r) => cloth(r, w))}
          {g.stain ? <ellipse cx={g.stain.x} cy={g.stain.y} rx={g.stain.r} ry={g.stain.r * 0.8} fill="#8a5a34" opacity={0.85} /> : null}
          {face(g, w)}
          <path d={g.inkD} fill="none" stroke={INK} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
          <WornOn of={g} />
        </g>
      ))}
    </g>
  );
};

export const plain: ArtStyle = {
  Actor,
  head: 1,
  Shell,
  night: { mode: "dark", color: "#7d8cd0", deep: 0.08, glow: 1 },
  thing: { ink: INK, line: 5, fill: "solid", outline: true, shade: false, paper: "#ffffff" },
  Bubble,
  caption: { color: "#ffffff", stroke: "#1c1020" },
};
