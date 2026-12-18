import React from "react";
import { clamp, mix } from "../light";
import { f1, ol, optN, optS, ri, rv, type Ctx, type PartDef } from "./kit";
import type { PartUse } from "../types";

/**
 * Class A (sky and atmosphere) and class B (far strips): what every outdoor place and every window shares.
 * Sky parts move with the hour by themselves: the sun sinks and reddens towards dusk, the moon and stars come out
 * as it gets dark, clouds take the colour of the light. Far strips are flat silhouettes drawn across a width,
 * with no outline: the depth haze (light.ts) fades them into the horizon.
 */

const puff = (cx: number, cy: number, rx: number, ry: number, k: string) => <ellipse key={k} cx={f1(cx)} cy={f1(cy)} rx={f1(rx)} ry={f1(ry)} />;

/** a cloud as a seeded row of puffs on a flat base */
function cloud(u: PartUse, c: Ctx, w: number, h: number, fill: string, under: string, n: number) {
  const ps: React.ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1), x = (t - 0.5) * w * 0.8, r = (0.55 + rv(u, `p${i}`) * 0.6) * h * (1 - Math.abs(t - 0.5) * 0.8);
    ps.push(puff(x, -r * 0.55, r * 1.1, r, `p${i}`));
  }
  return (
    <g>
      <g fill={c.c(under)} transform="translate(0 10)">{ps}<ellipse cx={0} cy={-h * 0.1} rx={w * 0.5} ry={h * 0.32} /></g>
      <g fill={c.c(fill)}>{ps}<ellipse cx={0} cy={-h * 0.12} rx={w * 0.48} ry={h * 0.28} /></g>
    </g>
  );
}
/** clouds drift slowly; each cloud wraps around the stage's width */
const drift = (u: PartUse, c: Ctx, speed: number) => { const span = 1080 + 700; const x = ((u.x + 350 + c.frame * speed * (1 + c.L.wx.wind * 4) * (0.6 + u.v)) % span + span) % span - 350; return x - u.x; };

export const SKY_PARTS: PartDef[] = [
  {
    id: "sky_dome", cls: "A", layer: "sky", name: { en: "sky", bn: "আকাশ" }, tags: ["sky"], size: [1080, 1300], strip: true,
    says: "the sky gradient for the hour and weather (drawn by every outdoor place)",
    draw: (u, c) => {
      const h = optN(u, "h", 1300), id = `${c.uid}sky${Math.round(u.v * 1e6)}`;
      return <g><defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c.L.top} /><stop offset="0.72" stopColor={mix(c.L.top, c.L.low, 0.75)} /><stop offset="1" stopColor={c.L.low} /></linearGradient></defs><rect x={-(u.w ?? 1080) / 2 - 400} y={-h} width={(u.w ?? 1080) + 800} height={h + 80} fill={`url(#${id})`} /></g>;
    },
  },
  {
    id: "sun", cls: "A", layer: "sky", name: { en: "sun", bn: "সূর্য" }, tags: ["sky", "light"], size: [180, 180],
    says: "the sun: rises, sinks and reddens with the hour; hidden by heavy cloud",
    draw: (u, c) => {
      const up = c.L.day.sun, vis = clamp(up * 4) * (1 - c.L.wx.cloud * 0.8);
      if (vis < 0.04) return null;
      const dy = (1 - up) * 560, col = mix("#ffd24a", "#ff7a3c", clamp(1 - up * 1.6)), r = 66 + (1 - up) * 18;
      return <g opacity={vis} transform={`translate(0 ${f1(dy)})`}><circle r={r * 2.1} fill={c.glow(col)} opacity={0.18} /><circle r={r * 1.45} fill={c.glow(col)} opacity={0.25} /><circle r={r} fill={c.glow(mix(col, "#fff6c0", 0.35))} /></g>;
    },
  },
  {
    id: "moon", cls: "A", layer: "sky", name: { en: "moon", bn: "চাঁদ" }, tags: ["sky", "night", "light"], size: [150, 150],
    says: "the moon at night: phase full, half or crescent (Eid)",
    draw: (u, c) => {
      const vis = clamp((c.L.dark - 0.35) * 3) * clamp(c.L.day.moon * 3 + 0.3) * (1 - c.L.wx.cloud * 0.6);
      if (vis < 0.04) return null;
      const ph = optS(u, "phase", u.v < 0.6 ? "full" : u.v < 0.85 ? "half" : "crescent"), r = 58;
      const cut = ph === "full" ? null : <circle cx={ph === "half" ? r * 0.95 : r * 0.55} cy={-r * 0.25} r={ph === "half" ? r * 0.95 : r * 0.92} fill={c.L.top} />;
      return <g opacity={vis}><circle r={r * 2} fill="#f6f0c8" opacity={0.12} /><circle r={r} fill="#fff4c6" />{ph === "full" ? <g fill="#e8dca8"><circle cx={-18} cy={-12} r={12} /><circle cx={16} cy={14} r={9} /><circle cx={8} cy={-24} r={6} /></g> : null}{cut}</g>;
    },
  },
  {
    id: "stars", cls: "A", layer: "sky", name: { en: "stars", bn: "তারা" }, tags: ["sky", "night"], size: [1080, 900], strip: true,
    says: "a field of twinkling stars; only when it is dark and clear",
    draw: (u, c) => {
      const vis = clamp((c.L.dark - 0.45) * 2.5) * (1 - c.L.wx.cloud * 0.85);
      if (vis < 0.04) return null;
      const w = u.w ?? 1080, n = 46;
      return <g opacity={vis}>{[...Array(n)].map((_, i) => { const x = (rv(u, `x${i}`) - 0.5) * w, y = -rv(u, `y${i}`) * optN(u, "h", 900), r = rv(u, `r${i}`) < 0.15 ? 4.5 : 2.6; return <circle key={i} cx={f1(x)} cy={f1(y)} r={r} fill="#fffbe0" opacity={0.55 + 0.45 * Math.sin(c.frame / 9 + i * 1.7)} />; })}</g>;
    },
  },
  {
    id: "cloud_cumulus", cls: "A", layer: "sky", name: { en: "white cloud", bn: "সাদা মেঘ" }, tags: ["sky", "cloud"], size: [320, 120],
    says: "a fair-weather cloud that drifts",
    draw: (u, c) => <g transform={`translate(${f1(drift(u, c, 0.3))} 0)`}>{cloud(u, c, 300 + rv(u, "w") * 140, 100, c.L.wx.grey > 0.3 ? "#c4c8cf" : "#ffffff", c.L.wx.grey > 0.3 ? "#9aa0ab" : "#dfe8f2", ri(u, "n", 3, 5))}</g>,
  },
  {
    id: "cloud_monsoon", cls: "A", layer: "sky", name: { en: "monsoon cloud", bn: "বর্ষার মেঘ" }, tags: ["sky", "cloud", "rain"], size: [520, 220],
    says: "a heavy dark monsoon cloud",
    draw: (u, c) => <g transform={`translate(${f1(drift(u, c, 0.18))} 0)`}>{cloud(u, c, 520, 190, "#7d8794", "#545d6b", 6)}</g>,
  },
  {
    id: "cloud_wisp", cls: "A", layer: "sky", name: { en: "wispy cloud", bn: "পেঁজা মেঘ" }, tags: ["sky", "cloud"], size: [420, 40],
    says: "thin streaks of high cloud (sharat's clear blue sky)",
    draw: (u, c) => <g transform={`translate(${f1(drift(u, c, 0.15))} 0)`} fill={c.c("#ffffff")} opacity={0.8}>{[0, 1, 2].map((i) => <rect key={i} x={-200 + i * 40 + rv(u, i) * 60} y={i * 22} width={260 + rv(u, `w${i}`) * 140} height={12} rx={6} />)}</g>,
  },
  {
    id: "cloud_anvil", cls: "A", layer: "sky", name: { en: "nor'wester storm cloud", bn: "কালবৈশাখীর মেঘ" }, tags: ["sky", "cloud", "storm"], size: [900, 420],
    says: "the dark anvil cloud of a kalboishakhi storm",
    draw: (u, c) => (
      <g transform={`translate(${f1(drift(u, c, 0.08))} 0)`}>
        <path d="M-480 0 Q-420 -140 -260 -170 Q-200 -330 0 -350 Q220 -340 300 -190 Q470 -170 500 0 Z" fill={c.c("#3c4250")} />
        <path d="M-460 0 Q-300 -60 -100 -30 Q120 -70 480 0 Z" fill={c.c("#2a2f3a")} />
      </g>
    ),
  },
  {
    id: "fog_bank", cls: "A", layer: "sky", name: { en: "fog bank", bn: "কুয়াশা" }, tags: ["fog", "winter", "horror"], size: [1080, 220], strip: true,
    says: "a low bank of mist along the horizon (winter mornings, horror nights)",
    draw: (u, c) => { const w = (u.w ?? 1080) + 600; return <g opacity={0.75}>{[0, 1, 2].map((i) => <ellipse key={i} cx={f1(((i * 380 + c.frame * 0.4) % w) - w / 2)} cy={-40 - i * 30} rx={520} ry={70 + i * 16} fill={mix(c.L.low, "#f2f4f6", 0.55)} opacity={0.55} />)}</g>; },
  },
  {
    id: "birds", cls: "A", layer: "sky", name: { en: "flock of birds", bn: "পাখির ঝাঁক" }, tags: ["sky", "life"], size: [260, 80],
    says: "a few birds flapping across the sky (by day)",
    draw: (u, c) => {
      if (c.L.dark > 0.6) return null;
      const span = 1500, x = ((c.frame * (2 + u.v * 2) + u.v * span) % span) - 700 - u.x;
      return <g transform={`translate(${f1(x)} ${f1(Math.sin(c.frame / 40 + u.v * 9) * 20)})`} fill="none" stroke={c.c("#2a2a36")} strokeWidth={5} strokeLinecap="round">{[...Array(ri(u, "n", 3, 6))].map((_, i) => { const fl = Math.sin(c.frame / 4 + i * 1.3) * 10; return <path key={i} d={`M${i * 44 - 18} ${(i % 2) * 22 - 4 + fl * 0.3} q14 ${-12 - fl} 22 0 q8 ${-12 - fl} 22 0`} transform={`translate(${f1(-80 + rv(u, i) * 30)} ${f1(rv(u, `y${i}`) * 30)})`} />; })}</g>;
    },
  },
  {
    id: "kite", cls: "A", layer: "sky", name: { en: "paper kite (ghuri)", bn: "ঘুড়ি" }, tags: ["sky", "festive", "shakrain", "play"], size: [90, 220],
    says: "a paper kite on a string, dancing in the wind (Shakrain, rooftops)",
    draw: (u, c) => { const a = sway(u, c); const col = ["#e8413c", "#f2b632", "#3f8fd8", "#2fae6a"][ri(u, "c", 0, 3)]; return <g transform={`rotate(${f1(a)})`}><path d="M0 -60 L40 0 L0 70 L-40 0 Z" fill={c.c(col)} {...ol(c, 0.6)} /><path d="M-40 0 H40 M0 -60 V70" stroke={c.c("#ffffff")} strokeWidth={3} /><path d={`M0 70 q${f1(20 + a * 2)} 40 0 80 q-20 40 ${f1(10 - a)} 80`} fill="none" stroke={c.c("#ffffff")} strokeWidth={3} /></g>; },
  },
  {
    id: "plane", cls: "A", layer: "sky", name: { en: "aeroplane", bn: "বিমান" }, tags: ["sky", "modern"], years: { from: 1950 }, size: [120, 40],
    says: "a small aeroplane crossing high up, with a trail",
    draw: (u, c) => { const x = ((c.frame * 3 + u.v * 1400) % 1600) - 800 - u.x; return <g transform={`translate(${f1(x)} 0)`}><path d="M-300 6 H-40" stroke={c.c("#ffffff")} strokeWidth={6} opacity={0.6} /><path d="M-40 0 H40 Q55 4 40 8 H-40 Z M-6 2 L-24 -18 H-12 L12 2 Z M-36 2 L-44 -12 H-36 L-28 2 Z" fill={c.c("#f4f4f8")} /></g>; },
  },
  {
    id: "rainbow", cls: "A", layer: "sky", name: { en: "rainbow", bn: "রংধনু" }, tags: ["sky", "after_rain"], size: [900, 450],
    says: "a rainbow after the rain",
    draw: (u, c) => c.L.dark > 0.4 ? null : <g opacity={0.55} fill="none" strokeWidth={22}>{["#e84a3c", "#f2a23a", "#f6dc4a", "#5cc15a", "#3f8fd8", "#7a5ad0"].map((col, i) => <path key={i} d={`M${-440 + i * 20} 0 A${440 - i * 20} ${440 - i * 20} 0 0 1 ${440 - i * 20} 0`} stroke={col} />)}</g>,
  },
];
function sway(u: PartUse, c: Ctx) { return Math.sin(c.frame / 14 + u.v * 30) * 8 * (1 + c.L.wx.wind * 2); }

// ───────────── class B: far strips ─────────────
/** a seeded bumpy top edge across the width: the outline of a treeline or a ridge */
function ridge(u: PartUse, w: number, base: number, amp: number, step: number, salt: string): string {
  const pts: string[] = [`M${f1(-w / 2 - 20)} 20`];
  for (let x = -w / 2 - 20, i = 0; x <= w / 2 + step; x += step, i++) {
    const y = -base - rv(u, `${salt}${i}`) * amp;
    pts.push(`Q${f1(x + step * 0.5)} ${f1(y - amp * 0.35)} ${f1(x + step)} ${f1(-base - rv(u, `${salt}${i + 1}`) * amp)}`);
  }
  pts.push(`L${f1(w / 2 + 20)} 20 Z`);
  return pts.join(" ");
}
/** a palm silhouette for far strips */
const farPalm = (x: number, h: number, key: string, col: string, lean: number) => (
  <g key={key} transform={`translate(${f1(x)} 0)`}>
    <path d={`M-4 0 Q${lean * 0.5} ${-h * 0.5} ${lean} ${-h} L${lean + 6} ${-h} Q${lean * 0.5 + 6} ${-h * 0.5} 6 0 Z`} fill={col} />
    {[-70, -30, 10, 50, 90, 130].map((a) => <path key={a} transform={`translate(${lean + 2} ${-h}) rotate(${a - 30})`} d="M0 0 Q30 -14 62 6 Q30 -4 0 4 Z" fill={col} />)}
  </g>
);
/** windows on a far building: lit at night in a seeded pattern */
const farWindows = (u: PartUse, c: Ctx, x: number, top: number, bw: number, bh: number, key: string, cols = 2) => {
  const rows = Math.max(1, Math.floor(bh / 44)), out: React.ReactNode[] = [];
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    const on = c.L.lit && rv(u, `${key}w${r}.${k}`) < 0.55;
    out.push(<rect key={`${r}.${k}`} x={f1(x + 8 + k * ((bw - 16) / cols))} y={f1(top + 14 + r * 44)} width={f1((bw - 16) / cols - 8)} height={20} fill={on ? c.glow("#ffd98a") : c.c(mix(c.pal.farB, "#ffffff", 0.18))} opacity={on ? 0.95 : 0.5} />);
  }
  return <g key={key}>{out}</g>;
};

export const FAR_PARTS: PartDef[] = [
  {
    id: "treeline_village", cls: "B", layer: "far", name: { en: "village treeline", bn: "গ্রামের গাছের সারি" }, tags: ["village", "trees"], size: [1080, 260], strip: true,
    says: "a far line of mango and jackfruit crowns with coconut palms poking out",
    draw: (u, c) => {
      const w = u.w ?? 1080, n = ri(u, "palms", 3, 6);
      return <g><path d={ridge(u, w, 90, 90, 70, "t")} fill={c.c(c.pal.farB)} />{[...Array(n)].map((_, i) => farPalm((rv(u, `px${i}`) - 0.5) * w, 220 + rv(u, `ph${i}`) * 120, `p${i}`, c.c(c.pal.farB), (rv(u, `pl${i}`) - 0.5) * 50))}<path d={ridge(u, w, 40, 60, 90, "s")} fill={c.c(c.pal.farA)} /></g>;
    },
  },
  {
    id: "field_horizon", cls: "B", layer: "far", name: { en: "flat field horizon", bn: "মাঠের দিগন্ত" }, tags: ["field", "flat"], size: [1080, 80], strip: true,
    says: "a flat horizon of fields with tiny far trees",
    draw: (u, c) => { const w = u.w ?? 1080; return <g><rect x={-w / 2 - 20} y={-26} width={w + 40} height={46} fill={c.c(c.pal.farA)} />{[...Array(9)].map((_, i) => { const x = (rv(u, `x${i}`) - 0.5) * w, r = 14 + rv(u, `r${i}`) * 22; return <g key={i} fill={c.c(c.pal.farB)}><circle cx={f1(x)} cy={f1(-26 - r * 0.8)} r={f1(r)} /><rect x={f1(x - 3)} y={f1(-26 - r * 0.2)} width={6} height={f1(r * 0.4)} /></g>; })}{farPalm((u.v - 0.5) * w * 0.8, 120, "fp", c.c(c.pal.farB), 14)}</g>; },
  },
  {
    id: "river_far_bank", cls: "B", layer: "far", name: { en: "far river bank", bn: "নদীর ওপার" }, tags: ["river", "water"], size: [1080, 120], strip: true,
    says: "the low far bank across a wide river: a thin strip of trees and huts",
    draw: (u, c) => { const w = u.w ?? 1080; return <g><path d={ridge(u, w, 18, 40, 60, "b")} fill={c.c(c.pal.farB)} />{[...Array(3)].map((_, i) => { const x = (rv(u, `h${i}`) - 0.5) * w; return <g key={i} fill={c.c(mix(c.pal.farB, "#b48a60", 0.4))}><rect x={f1(x)} y={-44} width={34} height={26} /><path d={`M${f1(x - 6)} -44 L${f1(x + 17)} -62 L${f1(x + 40)} -44 Z`} /></g>; })}{farPalm((u.v - 0.3) * w * 0.6, 90, "fp", c.c(c.pal.farB), 10)}</g>; },
  },
  {
    id: "sea_horizon", cls: "B", layer: "far", name: { en: "sea horizon", bn: "সমুদ্রের দিগন্ত" }, tags: ["sea", "water", "beach"], size: [1080, 40], strip: true,
    says: "the straight line of the open sea, with a far ship",
    draw: (u, c) => { const w = u.w ?? 1080, x = ((c.frame * 0.25 + u.v * 900) % (w + 200)) - w / 2 - 100; return <g><rect x={-w / 2 - 20} y={-8} width={w + 40} height={30} fill={c.c(mix(c.pal.water, "#1c4a7a", 0.4))} /><g transform={`translate(${f1(x)} -8)`} fill={c.c("#3a3f4a")}><path d="M-40 0 L40 0 L30 -14 H-34 Z" /><rect x={-10} y={-32} width={16} height={18} /></g></g>; },
  },
  {
    id: "hills_low", cls: "B", layer: "far", name: { en: "low hills", bn: "টিলা" }, tags: ["hills", "sylhet", "chittagong"], size: [1080, 360], strip: true,
    says: "two ranges of rolling hills, the nearer one greener",
    draw: (u, c) => { const w = u.w ?? 1080; return <g><path d={ridge(u, w, 200, 160, 260, "h1")} fill={c.c(mix(c.pal.farB, "#6a7aa0", 0.35))} /><path d={ridge(u, w, 90, 120, 200, "h2")} fill={c.c(c.pal.farB)} /></g>; },
  },
  {
    id: "hills_tea", cls: "B", layer: "far", name: { en: "tea garden hills", bn: "চা বাগানের টিলা" }, tags: ["hills", "tea", "sylhet"], size: [1080, 300], strip: true,
    says: "hills combed with rows of tea bushes and a few shade trees",
    draw: (u, c) => { const w = u.w ?? 1080; return <g><path d={ridge(u, w, 160, 120, 240, "t")} fill={c.c(mix(c.pal.leaf, "#3a6a40", 0.4))} />{[...Array(7)].map((_, i) => <path key={i} d={`M${-w / 2 - 20} ${-20 - i * 26} Q0 ${-60 - i * 30 - rv(u, `r${i}`) * 30} ${w / 2 + 20} ${-24 - i * 24}`} fill="none" stroke={c.c(mix(c.pal.leaf, "#9ad070", 0.3))} strokeWidth={6} opacity={0.7} />)}{[...Array(4)].map((_, i) => { const x = (rv(u, `x${i}`) - 0.5) * w; return <g key={`t${i}`} fill={c.c("#3c5a3a")}><rect x={f1(x - 3)} y={-150} width={6} height={60} /><ellipse cx={f1(x)} cy={-160} rx={46} ry={18} /></g>; })}</g>; },
  },
  {
    id: "skyline_modern", cls: "B", layer: "far", name: { en: "Dhaka skyline", bn: "ঢাকার আকাশরেখা" }, tags: ["city", "dhaka", "modern"], years: { from: 1985 }, swap: "skyline_old", size: [1080, 600], strip: true,
    says: "a modern city skyline of towers; windows light up at night",
    draw: (u, c) => {
      const w = u.w ?? 1080, out: React.ReactNode[] = [];
      let x = -w / 2 - 40, i = 0;
      while (x < w / 2 + 40) {
        const bw = 70 + rv(u, `w${i}`) * 90, bh = 220 + rv(u, `h${i}`) * 380, col = i % 2 ? c.pal.farB : mix(c.pal.farB, c.pal.farA, 0.5);
        out.push(<g key={i}><rect x={f1(x)} y={f1(-bh)} width={f1(bw)} height={f1(bh + 20)} fill={c.c(col)} />{rv(u, `a${i}`) < 0.3 ? <path d={`M${f1(x + bw / 2)} ${f1(-bh)} v-40`} stroke={c.c(col)} strokeWidth={5} /> : null}{farWindows(u, c, x, -bh, bw, bh - 30, `b${i}`, bw > 110 ? 3 : 2)}</g>);
        x += bw + 6 + rv(u, `g${i}`) * 20; i++;
      }
      return <g>{out}</g>;
    },
  },
  {
    id: "skyline_old", cls: "B", layer: "far", name: { en: "old town roofs", bn: "পুরান ঢাকার ছাদ" }, tags: ["city", "old_dhaka", "town"], size: [1080, 340], strip: true,
    says: "a dense jumble of low old buildings with water tanks and a dome or two",
    draw: (u, c) => {
      const w = u.w ?? 1080, out: React.ReactNode[] = [];
      let x = -w / 2 - 30, i = 0;
      while (x < w / 2 + 30) {
        const bw = 60 + rv(u, `w${i}`) * 70, bh = 120 + rv(u, `h${i}`) * 170, col = i % 2 ? c.pal.farB : mix(c.pal.farB, "#b07a60", 0.3);
        out.push(<g key={i}><rect x={f1(x)} y={f1(-bh)} width={f1(bw)} height={f1(bh + 20)} fill={c.c(col)} />{rv(u, `t${i}`) < 0.35 ? <rect x={f1(x + bw * 0.3)} y={f1(-bh - 26)} width={30} height={26} fill={c.c(col)} /> : rv(u, `d${i}`) < 0.12 ? <path d={`M${f1(x + bw * 0.2)} ${f1(-bh)} a${f1(bw * 0.3)} ${f1(bw * 0.32)} 0 0 1 ${f1(bw * 0.6)} 0 Z`} fill={c.c(col)} /> : null}{farWindows(u, c, x, -bh, bw, bh - 20, `b${i}`, 2)}</g>);
        x += bw - 2; i++;
      }
      return <g>{out}</g>;
    },
  },
  {
    id: "skyline_domes", cls: "B", layer: "far", name: { en: "domes and minarets", bn: "গম্বুজ ও মিনার" }, tags: ["city", "mosque", "old_dhaka"], size: [1080, 420], strip: true,
    says: "low roofs with mosque domes and minarets rising among them",
    draw: (u, c) => {
      const w = u.w ?? 1080, col = c.c(mix(c.pal.farB, "#d8d0c0", 0.25));
      return <g fill={col}><path d={ridge(u, w, 70, 40, 80, "r")} />{[...Array(2)].map((_, i) => { const x = (rv(u, `m${i}`) - 0.5) * w * 0.8; return <g key={i} transform={`translate(${f1(x)} 0)`}><rect x={-70} y={-140} width={140} height={150} /><path d="M-60 -140 Q-60 -230 0 -250 Q60 -230 60 -140 Z" /><rect x={-3} y={-280} width={6} height={32} /><rect x={86} y={-330} width={24} height={340} /><path d="M82 -330 L98 -370 L114 -330 Z" /><rect x={-110} y={-300} width={22} height={310} /><path d="M-114 -300 L-99 -336 L-84 -300 Z" /></g>; })}</g>;
    },
  },
  {
    id: "skyline_colonial", cls: "B", layer: "far", name: { en: "colonial town", bn: "ঔপনিবেশিক শহর" }, tags: ["city", "colonial", "history"], years: { from: 1780 }, size: [1080, 380], strip: true,
    says: "red-brick colonial buildings with pediments and a clock tower",
    draw: (u, c) => {
      const w = u.w ?? 1080, col = c.c(mix(c.pal.brick, c.pal.farB, 0.4)), x0 = (u.v - 0.5) * w * 0.6;
      return <g fill={col}><path d={ridge(u, w, 110, 30, 140, "c")} />{[-1, 1].map((s) => <g key={s} transform={`translate(${f1(x0 + s * 260)} 0)`}><rect x={-120} y={-200} width={240} height={210} /><path d="M-130 -200 L0 -260 L130 -200 Z" /></g>)}<g transform={`translate(${f1(x0)} 0)`}><rect x={-40} y={-360} width={80} height={370} /><path d="M-48 -360 L0 -420 L48 -360 Z" /><circle cx={0} cy={-310} r={24} fill={c.c("#f4ecd8")} /></g></g>;
    },
  },
  {
    id: "skyline_future", cls: "B", layer: "far", name: { en: "future city", bn: "ভবিষ্যতের শহর" }, tags: ["city", "future", "scifi"], years: { from: 2040 }, size: [1080, 760], strip: true,
    says: "very tall slim towers with neon edges and a sky-train line",
    draw: (u, c) => {
      const w = u.w ?? 1080, out: React.ReactNode[] = [];
      for (let i = 0, x = -w / 2 - 20; x < w / 2 + 20; i++) { const bw = 50 + rv(u, `w${i}`) * 60, bh = 360 + rv(u, `h${i}`) * 420; out.push(<g key={i}><path d={`M${f1(x)} 20 V${f1(-bh + 30)} L${f1(x + bw / 2)} ${f1(-bh)} L${f1(x + bw)} ${f1(-bh + 30)} V20 Z`} fill={c.c(mix(c.pal.farB, "#3a3f6a", 0.5))} /><path d={`M${f1(x + 4)} 0 V${f1(-bh + 34)}`} stroke={c.glow(i % 2 ? "#5ef0ff" : "#ff5ec8")} strokeWidth={4} opacity={0.5 + c.L.dark * 0.5} /></g>); x += bw + 14; }
      return <g>{out}<path d={`M${-w / 2 - 20} -300 H${w / 2 + 20}`} stroke={c.c("#5a5f80")} strokeWidth={14} /><g transform={`translate(${f1(((c.frame * 6) % (w + 400)) - w / 2 - 200)} -318)`}><rect x={-120} y={-14} width={240} height={30} rx={14} fill={c.c("#e6ecf4")} /></g></g>;
    },
  },
  {
    id: "jungle_canopy", cls: "B", layer: "far", name: { en: "forest canopy", bn: "বনের চূড়া" }, tags: ["forest", "jungle", "sundarbans"], size: [1080, 420], strip: true,
    says: "a deep forest of big round crowns, layered",
    draw: (u, c) => { const w = u.w ?? 1080; return <g><path d={ridge(u, w, 260, 140, 120, "j1")} fill={c.c(mix(c.pal.farB, "#2a4a3a", 0.4))} /><path d={ridge(u, w, 150, 120, 100, "j2")} fill={c.c(c.pal.farB)} /><path d={ridge(u, w, 60, 70, 90, "j3")} fill={c.c(c.pal.farA)} /></g>; },
  },
];
