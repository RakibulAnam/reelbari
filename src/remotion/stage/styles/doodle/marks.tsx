import React from "react";
import { rand } from "../../seed";
import { ComicLayer, KIND, LIFE, MIN, type MarksProps } from "../../comic";
import { clamp, f1 } from "./live";
import { PAPER, PEN, SOFT, line } from "./pen";

/**
 * Blows, stamps and dashes, by pen: a few hard strokes round where it hit, curls of dust that roll away and are gone, three lines behind
 * who runs. No sound words of his own (only one that stands in the story), no stars, no balls of colour. Hearts and drops are the shared ones.
 */
export const Marks: React.FC<MarksProps> = (p) => {
  if (p.quiet || !p.contacts.length) return null; const sp = (p.fps ?? 30) / 30, out: React.ReactNode[] = [];
  p.contacts.forEach((c, i) => {
    const draw = KIND[c.kind]; if (c.walk || !draw || draw === "symbol" || draw === "word" || c.strength < (MIN[c.kind] ?? 0)) return; const age = (p.frame - (c.f !== undefined ? c.f : clamp(c.t) * p.dur)) / sp; if (age < 0 || age > LIFE[draw]) return;
    const at = p.place(c.at, draw); if (!at) return; const k = (0.6 + 0.8 * c.strength) * clamp(at.k, 0.6, 1.8), u = Math.floor(age / 2) * 2 / LIFE[draw], r = (s: string) => rand(p.seed, `dm${i}${s}`), dark = p.dark ? "#e9eefc" : PEN; let d = "", soft = "";
    if (draw === "impact") { for (let j = 0; j < 9; j++) { const a = (j / 9) * Math.PI * 2 + r("a"), r0 = (46 + u * 60) * k, l = (j % 2 ? 34 : 62) * k * (1 - u * 0.6); d += `M${f1(at.x + Math.cos(a) * r0)} ${f1(at.y + Math.sin(a) * r0)}L${f1(at.x + Math.cos(a) * (r0 + l))} ${f1(at.y + Math.sin(a) * (r0 + l))}`; } out.push(<path key={i} d={d} {...line(8, c.strength > 0.6 ? "#d8322c" : dark)} />); return; }
    if (draw === "speed") { const s = (c.dir?.x ?? 1) < 0 ? 1 : -1; for (let j = 0; j < 4; j++) { const y = at.y - (40 + j * 46) * k, x = at.x + s * (50 + r(`x${j}`) * 40 + u * 60) * k; d += `M${f1(x)} ${f1(y)}h${f1(s * (90 + r(`l${j}`) * 90) * k * (1 - u * 0.7))}`; } out.push(<path key={i} d={d} {...line(5, dark)} />); return; }
    // dust: two or three curls on either side, a few grains
    for (const s of [-1, 1]) for (let j = 0; j < 2; j++) { const q = (17 + j * 9) * k * (1 - u * 0.35), x = at.x + s * (34 + j * 34 + u * 70) * k, y = at.y - (8 + j * 6 + u * 26 * (j + 1)) * k; if (u > 0.7 + j * 0.2) continue; d += `M${f1(x - s * q)} ${f1(y + q * 0.5)}C${f1(x - s * q * 1.2)} ${f1(y - q)} ${f1(x + s * q)} ${f1(y - q * 1.2)} ${f1(x + s * q)} ${f1(y)}C${f1(x + s * q)} ${f1(y + q * 0.8)} ${f1(x - s * q * 0.1)} ${f1(y + q * 0.6)} ${f1(x + s * q * 0.1)} ${f1(y - q * 0.1)}`; soft += `M${f1(x + s * q * 1.9)} ${f1(y - q * r(`g${j}`))}h0.1`; }
    if (d) out.push(<g key={i}><path d={d} {...line(4.4, p.dark ? "#e9eefc" : SOFT)} fill={PAPER} fillOpacity={0.8} /><path d={soft} {...line(6, p.dark ? "#e9eefc" : SOFT)} /></g>);
  });
  // what the story itself writes, and hearts, drops, question marks
  const rest = p.contacts.map((c): MarksProps["contacts"][number] => (KIND[c.kind] === "symbol" || KIND[c.kind] === "word" ? (c.word || KIND[c.kind] === "symbol" ? c : { ...c, mute: true, strength: -1 }) : { ...c, mute: true, strength: -1 }));
  return <>{out.length ? <svg viewBox={`0 0 ${p.W ?? 1080} ${p.H ?? 1920}`} width="100%" height="100%" style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "visible" }}>{out}</svg> : null}{rest.some((c) => c.strength >= 0) ? <ComicLayer {...p} contacts={rest} /> : null}</>;
};
