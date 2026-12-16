import React from "react";
import { FONT_STACK } from "../fonts";

/**
 * Comic marks by somebody's head: a sweat drop, an anger vein, a question mark, hearts, Zs, a note, a sparkle,
 * a light bulb. They pop in just before the word that needs them and are the same in every art style, the way
 * a caption is. Drawn in screen space, so they stay sharp at any camera distance.
 */
const INK = "#1d1b2e";
const pop = (t: number) => { const c = 1.9, x = Math.max(0, Math.min(1, t)); return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
export const EmoteMark: React.FC<{ kind: string; x: number; y: number; size: number; age: number }> = ({ kind, x, y, size, age }) => {
  const s = pop(age / 6) * size, bob = Math.sin(age / 5) * size * 0.06, out = Math.max(0, Math.min(1, (48 - age) / 6));
  const text = (ch: string, color: string) => <text x={0} y={18} textAnchor="middle" fontFamily={FONT_STACK} fontWeight={700} fontSize={64} fill={color} stroke={INK} strokeWidth={9} paintOrder="stroke fill" strokeLinejoin="round">{ch}</text>;
  const art: Record<string, React.ReactNode> = {
    sweat: <path d="M0 -34 Q-26 6 -16 24 Q0 40 16 24 Q26 6 0 -34 Z" fill="#8fd3ff" stroke={INK} strokeWidth={6} strokeLinejoin="round" transform={`translate(0 ${(age % 24) * 0.9})`} />,
    anger: <g stroke="#e5383b" strokeWidth={11} strokeLinecap="round" fill="none"><path d="M-26 -8 Q-8 -8 -8 -26 M26 -8 Q8 -8 8 -26 M-26 8 Q-8 8 -8 26 M26 8 Q8 8 8 26" stroke={INK} strokeWidth={19} /><path d="M-26 -8 Q-8 -8 -8 -26 M26 -8 Q8 -8 8 -26 M-26 8 Q-8 8 -8 26 M26 8 Q8 8 8 26" /></g>,
    question: text("?", "#ffe14d"),
    surprise: text("!", "#ff6b4a"),
    idea: <g><path d="M0 -32 Q30 -30 26 0 Q22 12 12 18 V28 H-12 V18 Q-22 12 -26 0 Q-30 -30 0 -32 Z" fill="#ffe14d" stroke={INK} strokeWidth={6} strokeLinejoin="round" /><path d="M-10 36 H10" stroke={INK} strokeWidth={6} strokeLinecap="round" />{[-60, -30, 0, 30, 60].map((a) => <path key={a} transform={`rotate(${a})`} d="M0 -46 V-58" stroke="#ffe14d" strokeWidth={7} strokeLinecap="round" />)}</g>,
    love: <path d="M0 30 C-50 -6 -22 -44 0 -16 C22 -44 50 -6 0 30 Z" fill="#ff5e7e" stroke={INK} strokeWidth={6} strokeLinejoin="round" />,
    sleep: text("Zz", "#bcd0ff"),
    music: text("♪", "#7fe0a8"),
    sparkle: <path d="M0 -40 L9 -9 L40 0 L9 9 L0 40 L-9 9 L-40 0 L-9 -9 Z" fill="#ffe14d" stroke={INK} strokeWidth={6} strokeLinejoin="round" transform={`rotate(${age * 3})`} />,
  };
  if (!art[kind]) return null;
  return (
    <svg width={160} height={160} viewBox="-80 -80 160 160" style={{ position: "absolute", left: x - 80, top: y - 80 + bob, opacity: out, transform: `scale(${s})`, overflow: "visible" }}>
      {art[kind]}
    </svg>
  );
};
