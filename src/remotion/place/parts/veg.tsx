import React from "react";
import { mix, shade } from "../light";
import { f1, ol, optN, ri, rv, type Ctx, type PartDef } from "./kit";
import type { PartUse } from "../types";

/**
 * Class G: vegetation, one drawer per species that matters in Bangla stories (coconut, banana, bamboo, banyan,
 * mango, jackfruit, kadam, krishnachura ...). Each is varied by seed (height, lean, how many fronds), swayed by
 * the wind, and dressed by the season: krishnachura flames red in grishmo, kadam balls come out in borsha,
 * kash plumes whiten in sharat, a date palm carries its juice pot in sheet.
 */

/** wind sway in degrees at the top of a plant */
const swayDeg = (u: PartUse, c: Ctx, amp: number) => Math.sin(c.frame / 26 + u.v * 50) * amp * (1 + c.L.wx.wind * 4) + c.L.wx.wind * amp * 2;
/** a leafy crown: a seeded clump of round masses, darker underneath */
function crown(u: PartUse, c: Ctx, cx: number, cy: number, rx: number, ry: number, n: number, leaf: string, key = "cr", spots?: string) {
  const blobs = [...Array(n)].map((_, i) => { const a = (i / n) * Math.PI * 2 + rv(u, `${key}a${i}`), d = 0.45 + rv(u, `${key}d${i}`) * 0.35; return { x: cx + Math.cos(a) * rx * d, y: cy + Math.sin(a) * ry * d * 0.8, r: (0.42 + rv(u, `${key}r${i}`) * 0.28) * Math.min(rx, ry) * 1.1 }; });
  return (
    <g key={key}>
      <g fill={c.c(shade(leaf, -0.22))}>{blobs.map((b, i) => <circle key={i} cx={f1(b.x)} cy={f1(b.y + 14)} r={f1(b.r)} />)}<ellipse cx={f1(cx)} cy={f1(cy + 10)} rx={f1(rx * 0.7)} ry={f1(ry * 0.6)} /></g>
      <g fill={c.c(leaf)} {...(c.lw ? { stroke: c.ink, strokeWidth: c.lw * 0.7 } : {})}>{blobs.map((b, i) => <circle key={i} cx={f1(b.x)} cy={f1(b.y)} r={f1(b.r)} />)}</g>
      <g fill={c.c(leaf)}><ellipse cx={f1(cx)} cy={f1(cy)} rx={f1(rx * 0.68)} ry={f1(ry * 0.58)} /></g>
      <g fill={c.c(shade(leaf, 0.18))}>{blobs.slice(0, Math.ceil(n / 2)).map((b, i) => <circle key={i} cx={f1(b.x - b.r * 0.25)} cy={f1(b.y - b.r * 0.3)} r={f1(b.r * 0.4)} />)}</g>
      {spots ? <g fill={c.c(spots)}>{[...Array(n * 2)].map((_, i) => <circle key={i} cx={f1(cx + (rv(u, `${key}sx${i}`) - 0.5) * rx * 1.6)} cy={f1(cy + (rv(u, `${key}sy${i}`) - 0.5) * ry * 1.3)} r={9} />)}</g> : null}
    </g>
  );
}
const trunk = (c: Ctx, h: number, w: number, lean = 0, col?: string) => <path d={`M${-w / 2} 0 Q${f1(lean * 0.4 - w * 0.3)} ${f1(-h * 0.5)} ${f1(lean - w * 0.3)} ${f1(-h)} L${f1(lean + w * 0.3)} ${f1(-h)} Q${f1(lean * 0.4 + w * 0.3)} ${f1(-h * 0.5)} ${w / 2} 0 Z`} fill={c.c(col ?? c.pal.trunk)} {...ol(c, 0.8)} />;
/** a feathered palm frond, pointing along +x */
const frond = (len: number, col: string, c: Ctx, key: string, droop = 0.35) => (
  <g key={key}>
    <path d={`M0 0 Q${f1(len * 0.5)} ${f1(-len * 0.18)} ${f1(len)} ${f1(len * droop)}`} fill="none" stroke={c.c(shade(col, -0.2))} strokeWidth={5} />
    <path d={[...Array(9)].map((_, i) => { const t = (i + 1) / 10, x = len * t, y = -len * 0.18 * Math.sin(t * Math.PI) * 1.4 + len * droop * t * t; return `M${f1(x)} ${f1(y)} l${f1(len * 0.12)} ${f1(len * 0.2)} M${f1(x)} ${f1(y)} l${f1(len * 0.14)} ${f1(-len * 0.12)}`; }).join(" ")} stroke={c.c(col)} strokeWidth={9} strokeLinecap="round" />
  </g>
);
const bloom = (c: Ctx, season: string) => c.mods.season === season;

export const VEG_PARTS: PartDef[] = [
  {
    id: "palm_coconut", cls: "G", layer: "mid", name: { en: "coconut palm", bn: "নারকেল গাছ" }, tags: ["palm", "village", "beach", "tropical"], size: [300, 620],
    says: "a tall curving coconut palm with ringed trunk, drooping fronds and coconuts",
    draw: (u, c) => {
      const h = 480 + rv(u, "h") * 180, lean = (rv(u, "l") - 0.5) * 140, a = swayDeg(u, c, 3);
      return <g>{trunk(c, h, 30, lean, mix(c.pal.trunk, "#9a8a6a", 0.4))}<path d={[...Array(10)].map((_, i) => { const t = (i + 1) / 11, x = lean * t * t * 0.9; return `M${f1(x - 12)} ${f1(-h * t)} h24`; }).join(" ")} stroke={c.c(shade(c.pal.trunk, -0.25))} strokeWidth={3} /><g transform={`translate(${f1(lean)} ${f1(-h)}) rotate(${f1(a)})`}>{[-160, -125, -90, -55, -20, 15, 200, 235].map((d, i) => <g key={i} transform={`rotate(${d + rv(u, `f${i}`) * 14})`}>{frond(150 + rv(u, `fl${i}`) * 50, c.pal.leaf, c, `f${i}`)}</g>)}<g fill={c.c("#6a8a3a")} {...ol(c, 0.5)}><circle cx={-10} cy={12} r={13} /><circle cx={10} cy={14} r={13} /><circle cx={0} cy={24} r={12} /></g></g></g>;
    },
  },
  {
    id: "palm_betel", cls: "G", layer: "mid", name: { en: "betel-nut palm", bn: "সুপারি গাছ" }, tags: ["palm", "village"], size: [160, 640],
    says: "a slim, straight betel-nut (supari) palm with a small crown",
    draw: (u, c) => { const h = 520 + rv(u, "h") * 160, a = swayDeg(u, c, 4); return <g><rect x={-8} y={-h} width={16} height={h} fill={c.c(mix(c.pal.trunk, "#b8b0a0", 0.5))} {...ol(c, 0.7)} /><g transform={`translate(0 ${f1(-h)}) rotate(${f1(a)})`}>{[-150, -110, -70, -30, 10, 210].map((d, i) => <g key={i} transform={`rotate(${d})`}>{frond(100, c.pal.leaf, c, `f${i}`, 0.5)}</g>)}<rect x={-10} y={0} width={20} height={40} fill={c.c(c.pal.leaf2)} /></g></g>; },
  },
  {
    id: "palm_date", cls: "G", layer: "mid", name: { en: "date palm", bn: "খেজুর গাছ" }, tags: ["palm", "village", "winter"], size: [260, 440],
    says: "a stocky date palm with a criss-cross trunk; in winter (sheet) a clay pot catches its juice (khejur rosh)",
    draw: (u, c) => { const h = 330 + rv(u, "h") * 100, a = swayDeg(u, c, 2); return <g><rect x={-20} y={-h} width={40} height={h} fill={c.c(c.pal.trunk)} {...ol(c, 0.7)} /><path d={[...Array(Math.floor(h / 26))].map((_, i) => `M-20 ${-i * 26} l40 -26 M20 ${-i * 26} l-40 -26`).join(" ")} stroke={c.c(shade(c.pal.trunk, -0.25))} strokeWidth={3} /><g transform={`translate(0 ${f1(-h)}) rotate(${f1(a)})`}>{[-170, -135, -100, -65, -30, 5, 190].map((d, i) => <g key={i} transform={`rotate(${d})`}>{frond(120, mix(c.pal.leaf, "#7a9a5a", 0.4), c, `f${i}`, 0.25)}</g>)}</g>{bloom(c, "sheet") ? <g transform={`translate(18 ${f1(-h + 40)})`}><path d="M0 0 q20 0 20 26 q0 22 -20 22 q-20 0 -20 -22 q0 -26 20 -26 Z" fill={c.c("#b8643a")} {...ol(c, 0.6)} /></g> : null}</g>; },
  },
  {
    id: "banana", cls: "G", layer: "mid", name: { en: "banana plant", bn: "কলা গাছ" }, tags: ["village", "tropical", "home"], size: [280, 340],
    says: "a banana plant: a green stem and big paddle leaves, a few split by the wind",
    draw: (u, c) => {
      const h = 220 + rv(u, "h") * 80, a = swayDeg(u, c, 4), leaf = mix(c.pal.leaf, "#8ad04a", 0.3);
      return <g><path d={`M-16 0 L-12 ${-h} L12 ${-h} L16 0 Z`} fill={c.c(mix(leaf, "#c8d890", 0.4))} {...ol(c, 0.7)} /><g transform={`translate(0 ${f1(-h)}) rotate(${f1(a)})`}>{[-150, -105, -60, -20, 20, 200].map((d, i) => { const L = 140 + rv(u, `l${i}`) * 50; return <g key={i} transform={`rotate(${d})`}><path d={`M0 0 Q${f1(L * 0.5)} ${f1(-L * 0.28)} ${f1(L)} ${f1(L * 0.08)} Q${f1(L * 0.5)} ${f1(L * 0.24)} 0 0 Z`} fill={c.c(i % 2 ? leaf : shade(leaf, -0.1))} {...ol(c, 0.6)} /><path d={`M0 0 Q${f1(L * 0.5)} ${f1(-L * 0.02)} ${f1(L)} ${f1(L * 0.08)}`} stroke={c.c(shade(leaf, -0.25))} strokeWidth={3} fill="none" />{rv(u, `t${i}`) < 0.4 ? <path d={`M${f1(L * 0.4)} ${f1(-L * 0.06)} l12 -40 M${f1(L * 0.6)} ${f1(-L * 0.02)} l14 -34`} stroke={c.c(shade(leaf, -0.25))} strokeWidth={3} /> : null}</g>; })}</g></g>;
    },
  },
  {
    id: "mango", cls: "G", layer: "mid", name: { en: "mango tree", bn: "আম গাছ" }, tags: ["village", "shade", "fruit"], size: [440, 460],
    says: "a dense dark mango tree; fruit hangs in grishmo (summer)",
    draw: (u, c) => { const h = 200 + rv(u, "h") * 60, rx = 190 + rv(u, "r") * 50, a = swayDeg(u, c, 1); return <g>{trunk(c, h, 44, (rv(u, "l") - 0.5) * 30)}<g transform={`rotate(${f1(a)} 0 ${-h})`}>{crown(u, c, 0, -h - 90, rx, 150, 9, mix(c.pal.leaf, "#1f5a30", 0.35), "m", bloom(c, "grishmo") ? "#e8c040" : undefined)}</g></g>; },
  },
  {
    id: "jackfruit", cls: "G", layer: "mid", name: { en: "jackfruit tree", bn: "কাঁঠাল গাছ" }, tags: ["village", "fruit", "national"], size: [400, 460],
    says: "a jackfruit tree with big knobbly fruit hanging off the trunk",
    draw: (u, c) => { const h = 230 + rv(u, "h") * 50; return <g>{trunk(c, h, 50, 0)}{crown(u, c, 0, -h - 80, 170, 140, 8, c.pal.leaf, "j")}{[0, 1, 2].map((i) => <ellipse key={i} cx={(i - 1) * 26} cy={-h * (0.45 + i * 0.12)} rx={20} ry={30} fill={c.c("#9ab04a")} {...ol(c, 0.6)} />)}</g>; },
  },
  {
    id: "banyan", cls: "G", layer: "mid", name: { en: "banyan tree (bot-tola)", bn: "বটগাছ" }, tags: ["village", "meeting", "horror", "old"], size: [820, 620],
    says: "a huge old banyan with hanging aerial roots and a mud platform round the trunk",
    draw: (u, c) => {
      const h = 300, w = 700;
      return <g><path d="M-90 0 Q-70 -160 -40 -300 L40 -300 Q70 -160 90 0 Z" fill={c.c(c.pal.trunk)} {...ol(c)} /><path d="M-40 -240 Q-200 -300 -300 -270 M40 -250 Q200 -310 300 -280" stroke={c.c(c.pal.trunk)} strokeWidth={30} fill="none" strokeLinecap="round" />{crown(u, c, 0, -h - 130, w / 2, 190, 12, mix(c.pal.leaf, "#2a5a2a", 0.3), "b")}{[...Array(12)].map((_, i) => { const x = (rv(u, `rx${i}`) - 0.5) * w * 0.9; return <path key={i} d={`M${f1(x)} ${f1(-h + 10)} q${f1(Math.sin(c.frame / 40 + i) * 6)} ${f1(h * 0.5)} ${f1((rv(u, `rd${i}`) - 0.5) * 20)} ${f1(h - 10 - rv(u, `rl${i}`) * 120)}`} stroke={c.c(shade(c.pal.trunk, 0.15))} strokeWidth={5} fill="none" />; })}{optN(u, "platform", 1) ? <path d="M-180 0 L-160 -50 H160 L180 0 Z" fill={c.c(c.pal.mud)} {...ol(c)} /> : null}</g>;
    },
  },
  {
    id: "bamboo", cls: "G", layer: "mid", name: { en: "bamboo clump", bn: "বাঁশঝাড়" }, tags: ["village", "horror", "grove"], size: [360, 700],
    says: "a clump of tall bamboo culms bending over, with sprays of narrow leaves; creaks in the wind",
    draw: (u, c) => {
      const n = ri(u, "n", 6, 10), col = mix(c.pal.leaf, "#a8c060", 0.4);
      return <g>{[...Array(n)].map((_, i) => { const x0 = (i - n / 2) * 18, h = 520 + rv(u, `h${i}`) * 220, bend = (x0 / 40 + (rv(u, `b${i}`) - 0.5)) * 120 + swayDeg(u, c, 4) * 6; return <g key={i}><path d={`M${f1(x0)} 0 Q${f1(x0 + bend * 0.2)} ${f1(-h * 0.6)} ${f1(x0 + bend)} ${f1(-h)}`} stroke={c.c(col)} strokeWidth={14} fill="none" />{[0.3, 0.5, 0.7, 0.85].map((t) => <path key={t} d={`M${f1(x0 + bend * t * t - 9)} ${f1(-h * t)} h18`} stroke={c.c(shade(col, -0.3))} strokeWidth={3} />)}{[0.55, 0.75, 0.95].map((t, k) => <g key={k} transform={`translate(${f1(x0 + bend * t * t)} ${f1(-h * t)}) rotate(${f1(bend > 0 ? 20 : 160)})`} fill={c.c(c.pal.leaf)}>{[0, 1, 2, 3].map((j) => <path key={j} transform={`rotate(${j * 22 - 30})`} d="M0 0 Q30 -6 70 4 Q30 4 0 0 Z" />)}</g>)}</g>; })}</g>;
    },
  },
  {
    id: "kadam", cls: "G", layer: "mid", name: { en: "kadam tree", bn: "কদম গাছ" }, tags: ["village", "monsoon", "flowers"], size: [380, 480],
    says: "a kadam tree; its round yellow-orange flower balls mean borsha (the rains)",
    draw: (u, c) => { const h = 240; return <g>{trunk(c, h, 34)}{crown(u, c, 0, -h - 90, 160, 130, 8, c.pal.leaf, "k", bloom(c, "borsha") ? "#f2b632" : undefined)}</g>; },
  },
  {
    id: "krishnachura", cls: "G", layer: "mid", name: { en: "krishnachura (flame tree)", bn: "কৃষ্ণচূড়া" }, tags: ["village", "town", "summer", "flowers"], size: [500, 440],
    says: "a wide umbrella-shaped flame tree, blazing red in grishmo",
    draw: (u, c) => { const h = 220, red = bloom(c, "grishmo") || bloom(c, "boshonto"); return <g><path d="M-14 0 L-10 -200 L-120 -280 M10 -200 L130 -270 M0 -200 L0 -290" stroke={c.c(c.pal.trunk)} strokeWidth={20} fill="none" strokeLinecap="round" /><rect x={-16} y={-h} width={32} height={h} fill={c.c(c.pal.trunk)} />{crown(u, c, 0, -h - 90, 240, 90, 10, red ? "#e2452e" : mix(c.pal.leaf, "#7ab84a", 0.3), "kc", red ? "#ff8a3a" : undefined)}</g>; },
  },
  {
    id: "shimul", cls: "G", layer: "mid", name: { en: "shimul (silk cotton) tree", bn: "শিমুল গাছ" }, tags: ["village", "spring", "flowers"], size: [360, 620],
    says: "a tall shimul: bare tiered branches with big red flowers in boshonto (spring)",
    draw: (u, c) => { const h = 520, red = bloom(c, "boshonto"); return <g><path d={`M-16 0 L-8 ${-h} L8 ${-h} L16 0 Z`} fill={c.c(c.pal.trunk)} {...ol(c, 0.7)} />{[0.45, 0.62, 0.78, 0.92].map((t, i) => <path key={i} d={`M0 ${f1(-h * t)} l${f1(-140 + i * 25)} -30 M0 ${f1(-h * t)} l${f1(140 - i * 25)} -36`} stroke={c.c(c.pal.trunk)} strokeWidth={10 - i * 2} strokeLinecap="round" />)}{red ? [...Array(26)].map((_, i) => <circle key={i} cx={f1((rv(u, `x${i}`) - 0.5) * 280)} cy={f1(-h * (0.45 + rv(u, `y${i}`) * 0.55))} r={11} fill={c.c("#d8302a")} />) : crown(u, c, 0, -h * 0.75, 150, 160, 7, c.pal.leaf, "s")}</g>; },
  },
  {
    id: "tree_generic", cls: "G", layer: "mid", name: { en: "shade tree", bn: "গাছ" }, tags: ["tree", "shade", "any"], size: [360, 460],
    says: "a generic leafy shade tree (palette follows the season)",
    draw: (u, c) => { const h = 180 + rv(u, "h") * 90; return <g>{trunk(c, h, 36, (rv(u, "l") - 0.5) * 40)}{crown(u, c, (rv(u, "l") - 0.5) * 40, -h - 100, 150 + rv(u, "r") * 40, 150, 8, c.pal.leaf, "g")}</g>; },
  },
  {
    id: "bush", cls: "G", layer: "near", name: { en: "bush", bn: "ঝোপ" }, tags: ["bush", "garden", "any"], size: [200, 110],
    says: "a low leafy bush; flowers in spring",
    draw: (u, c) => crown(u, c, 0, -50, 100 + rv(u, "w") * 40, 55, 6, c.pal.leaf2, "bu", bloom(c, "boshonto") || rv(u, "fl") < 0.25 ? c.pal.flower : undefined),
  },
  {
    id: "grass_tufts", cls: "G", layer: "ground", name: { en: "grass tufts", bn: "ঘাস" }, tags: ["grass", "ground", "any"], size: [120, 50],
    says: "a few tufts of grass scattered on the ground",
    draw: (u, c) => { const a = swayDeg(u, c, 3); return <g stroke={c.c(c.pal.leaf2)} strokeWidth={6} strokeLinecap="round" fill="none">{[...Array(5)].map((_, i) => <path key={i} d={`M${(i - 2) * 9} 0 q${f1(a + (i - 2) * 4)} -24 ${f1((i - 2) * 8 + a * 2)} ${-30 - (i % 2) * 14}`} />)}</g>; },
  },
  {
    id: "hyacinth", cls: "G", layer: "ground", name: { en: "water hyacinth", bn: "কচুরিপানা" }, tags: ["water", "pond", "river"], size: [160, 50],
    says: "a floating raft of water hyacinth with lilac flowers, bobbing",
    draw: (u, c) => <g transform={`translate(${f1(Math.sin(c.frame / 40 + u.v * 10) * 8)} 0)`}>{[...Array(5)].map((_, i) => <ellipse key={i} cx={(i - 2) * 28} cy={-10 - (i % 2) * 8} rx={20} ry={13} fill={c.c(i % 2 ? c.pal.leaf : c.pal.leaf2)} {...ol(c, 0.5)} />)}{rv(u, "f") < 0.6 ? <circle cx={8} cy={-32} r={9} fill={c.c("#b89ae0")} /> : null}</g>,
  },
  {
    id: "lotus", cls: "G", layer: "ground", name: { en: "lotus and lily pads", bn: "শাপলা" }, tags: ["water", "pond", "national"], size: [180, 60],
    says: "lily pads with a pink or white shapla (water lily) flower",
    draw: (u, c) => <g>{[...Array(3)].map((_, i) => <path key={i} d={`M${(i - 1) * 50} 0 m-28 0 a28 11 0 1 0 56 0 a28 11 0 1 0 -56 0 Z`} fill={c.c(c.pal.leaf)} {...ol(c, 0.5)} />)}<g transform="translate(10 -12)" fill={c.c(rv(u, "c") < 0.5 ? "#f2a0c0" : "#f4f2ea")} {...ol(c, 0.5)}><path d="M0 0 L-14 -22 L-4 -10 L0 -30 L4 -10 L14 -22 Z" /></g></g>,
  },
  {
    id: "kash", cls: "G", layer: "near", name: { en: "kash flowers", bn: "কাশফুল" }, tags: ["river", "autumn", "sharat", "puja"], size: [220, 230],
    says: "a stand of kash grass with soft white plumes: sharat (autumn), river banks, Durga Puja",
    draw: (u, c) => { const a = swayDeg(u, c, 6); return <g>{[...Array(9)].map((_, i) => { const x = (i - 4) * 22, h = 160 + rv(u, `h${i}`) * 70; return <g key={i}><path d={`M${x} 0 q${f1(a)} ${f1(-h * 0.5)} ${f1(x * 0.2 + a * 2)} ${f1(-h)}`} stroke={c.c(c.pal.leaf2)} strokeWidth={4} fill="none" />{c.mods.season === "sharat" || c.mods.season === "hemonto" || rv(u, "always") < 0.3 ? <ellipse cx={f1(x + x * 0.2 + a * 2)} cy={f1(-h - 20)} rx={10} ry={30} fill={c.c("#f6f4ee")} transform={`rotate(${f1(a * 2)} ${f1(x + a * 2)} ${f1(-h)})`} /> : null}</g>; })}</g>; },
  },
  {
    id: "jhau", cls: "G", layer: "mid", name: { en: "jhau (casuarina) tree", bn: "ঝাউ গাছ" }, tags: ["beach", "coast"], size: [220, 560],
    says: "a feathery casuarina (jhau) tree, the tree of the beaches",
    draw: (u, c) => { const h = 460 + rv(u, "h") * 120, a = swayDeg(u, c, 3); return <g><rect x={-9} y={-h} width={18} height={h} fill={c.c(c.pal.trunk)} {...ol(c, 0.6)} /><g transform={`rotate(${f1(a)} 0 ${-h})`} fill={c.c(mix(c.pal.leaf, "#3a6a4a", 0.4))}>{[...Array(7)].map((_, i) => <path key={i} d={`M0 ${f1(-h + i * 55)} L${f1(-60 - i * 12)} ${f1(-h + i * 55 + 70)} H${f1(60 + i * 12)} Z`} />)}</g></g>; },
  },
  {
    id: "reeds", cls: "G", layer: "near", name: { en: "reeds", bn: "নলখাগড়া" }, tags: ["water", "river", "wetland"], size: [160, 200],
    says: "reeds at the water's edge",
    draw: (u, c) => { const a = swayDeg(u, c, 5); return <g stroke={c.c(mix(c.pal.leaf2, "#8a9a4a", 0.3))} strokeWidth={5} fill="none" strokeLinecap="round">{[...Array(8)].map((_, i) => <path key={i} d={`M${(i - 4) * 16} 0 q${f1(a)} -80 ${f1(a * 2 + (i - 4) * 4)} ${f1(-140 - rv(u, `h${i}`) * 60)}`} />)}<g fill={c.c("#7a5a3a")} stroke="none">{[1, 4, 6].map((i) => <ellipse key={i} cx={f1((i - 4) * 16 + a * 2)} cy={-150} rx={6} ry={18} />)}</g></g>; },
  },
];
