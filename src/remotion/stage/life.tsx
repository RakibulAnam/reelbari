import React from "react";
import { FLOOR, type SetPlan } from "./catalog";

/**
 * What goes on behind the story, so a place is never a still picture: birds cross the sky, and on a town street
 * traffic passes along the far side of the road. Drawn as plain shapes; each art style repaints them in its own hand.
 */
export const Life: React.FC<{ plan: SetPlan; frame: number; night: boolean }> = ({ plan, frame, night }) => {
  if (plan.place !== "outdoor") return null;
  const town = plan.backdrop === "city" || plan.backdrop === "market";
  const loop = (speed: number, off: number, span = 1900) => ((((frame * speed + off) % span) + span) % span) - 400;
  const bird = (i: number) => {
    const x = loop(2.1 + i * 0.35, i * 520), y = 250 + i * 64 + Math.sin(frame / 22 + i) * 16, w = 15 + 7 * Math.sin(frame / 3.2 + i * 2);
    return <path key={`b${i}`} d={`M${x - 24} ${y - w} Q${x - 10} ${y - w * 0.2} ${x} ${y} Q${x + 10} ${y - w * 0.2} ${x + 24} ${y - w}`} fill="none" stroke="#2b2a3a" strokeWidth={5} strokeLinecap="round" />;
  };
  const y = FLOOR - 4;
  const car = (i: number, col: string, dir: 1 | -1) => {
    const x0 = loop(5.2 + i * 1.7, i * 900, 2400), x = dir === 1 ? x0 : 1080 - x0, bob = Math.sin(frame / 2.3 + i) * 1.5;
    return (
      <g key={`c${i}`} transform={`translate(${x} ${y + bob}) scale(${dir * 0.9} 0.9)`}>
        <rect x={-92} y={-74} width={184} height={50} rx={14} fill={col} stroke="#2b2a3a" strokeWidth={5} />
        <path d="M-52 -74 L-34 -112 L42 -112 L62 -74 Z" fill={col} stroke="#2b2a3a" strokeWidth={5} strokeLinejoin="round" />
        <path d="M-38 -78 L-26 -104 L0 -104 L0 -78 Z M8 -78 L8 -104 L37 -104 L50 -78 Z" fill="#cfe9f5" />
        {[-54, 54].map((wx) => <g key={wx}><circle cx={wx} cy={-22} r={22} fill="#2b2a3a" /><circle cx={wx} cy={-22} r={9} fill="#c9ccd6" /></g>)}
      </g>
    );
  };
  return (
    <g opacity={night ? 0.75 : 1}>
      {night ? null : [0, 1, 2].map(bird)}
      {town ? <>{car(0, "#e0563f", 1)}{car(1, "#3f8fc4", -1)}</> : null}
    </g>
  );
};
