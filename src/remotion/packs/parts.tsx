import React from "react";
import { FONT_STACK } from "../fonts";
import { mix, shade } from "../place/light";
import { f1, ol, optN, optS, pickOf, poly, ri, rv, sway, words, type Ctx, type PartDef } from "../place/parts/kit";
import { outside } from "../place/parts/room";
import type { PartUse } from "../place/types";

/**
 * The art parts the era and region packs add to the place system (classes B–J of 02 §7.2). Like every place part,
 * each is a small function of a seed and the place's light: it draws plain flat shapes with an even outline, asks
 * `c.c()` for every colour the hour and weather should touch and `c.glow()` for lights, and takes its small
 * variations (how many tables, which windows are lit, which sign) from `rv(u, ...)`. The 2D styles restyle the
 * shapes in their own pen, so one part serves Flat Cartoon, Stickman and Notebook Doodle.
 *
 * Designs are generic: no real factory's, court's, palace's or brand's marks, no real emblems (rule 44), no
 * national insignia, no sacred buildings drawn as sets (rule 4: places of worship only as far silhouettes).
 */

const WALL_H = 1240;
const worn = (c: Ctx) => ["worn", "abandoned", "ruined", "burnt"].includes(c.mods.condition);
/** a rolling ridge across a strip, seeded (the far hills' shape) */
const ridge = (u: PartUse, w: number, base: number, amp: number, salt: string, n = 5) => {
  const pts: string[] = [`M${f1(-w / 2 - 40)} 10`, `L${f1(-w / 2 - 40)} ${f1(-base)}`];
  for (let i = 0; i <= n; i++) {
    const x = -w / 2 - 40 + ((w + 80) * i) / n, y = -base - amp * (0.4 + rv(u, `${salt}${i}`) * 0.6);
    const xm = x - (w + 80) / n / 2;
    pts.push(i === 0 ? `L${f1(x)} ${f1(y)}` : `Q${f1(xm)} ${f1(y - amp * 0.35)} ${f1(x)} ${f1(y)}`);
  }
  pts.push(`L${f1(w / 2 + 40)} 10 Z`);
  return pts.join(" ");
};
/** a lit or dark window pane */
const pane = (u: PartUse, c: Ctx, x: number, y: number, w: number, h: number, key: string, warm = "#ffd47a") => {
  const lit = c.L.lit && rv(u, `lit${key}`) < (worn(c) ? 0.08 : 0.6);
  return <rect key={key} x={f1(x)} y={f1(y)} width={f1(w)} height={f1(h)} fill={lit ? c.glow(warm) : c.c(mix("#34405a", c.L.top, 0.3))} {...ol(c, 0.6)} />;
};
const halo = (c: Ctx, r: number, col: string, op = 0.3) => <g><circle r={r} fill={c.glow(col)} opacity={op * 0.5} /><circle r={r * 0.5} fill={c.glow(col)} opacity={op} /></g>;
const label = (x: number, y: number, size: number, str: string, fill: string, weight = 700) => <text x={f1(x)} y={f1(y)} fontSize={size} fontFamily={FONT_STACK} fontWeight={weight} textAnchor="middle" fill={fill}>{str}</text>;
const wallRect = (u: PartUse, c: Ctx, col: string) => { const w = (u.w ?? 1080) + 300; return <rect x={-w / 2} y={-WALL_H} width={w} height={WALL_H} fill={c.c(col)} />; };
const groundRect = (u: PartUse, c: Ctx, col: string) => { const w = (u.w ?? 1080) + 400, h = optN(u, "h", 760); return <rect x={-w / 2} y={0} width={w} height={h} fill={c.c(mix(col, shade(col, -0.35), c.L.wx.wet * 0.7))} />; };
/** a thin column with a base and a capital */
const column = (c: Ctx, x: number, top: number, h: number, wdt: number, col: string, key: string) => <g key={key}><rect x={f1(x - wdt / 2)} y={f1(top)} width={f1(wdt)} height={f1(h)} fill={c.c(col)} {...ol(c, 0.6)} /><rect x={f1(x - wdt / 2 - 8)} y={f1(top - 10)} width={f1(wdt + 16)} height={14} fill={c.c(shade(col, -0.08))} {...ol(c, 0.5)} /><rect x={f1(x - wdt / 2 - 8)} y={f1(top + h - 14)} width={f1(wdt + 16)} height={14} fill={c.c(shade(col, -0.08))} {...ol(c, 0.5)} /></g>;
/** a cusped (Mughal) arch outline over a rectangle opening */
const cusped = (x: number, y: number, w: number, h: number) => { const r = w / 2; return `M${f1(x)} ${f1(y + h)} V${f1(y + r)} Q${f1(x)} ${f1(y + r * 0.3)} ${f1(x + r * 0.35)} ${f1(y + r * 0.35)} Q${f1(x + r * 0.45)} ${f1(y)} ${f1(x + r)} ${f1(y - r * 0.2)} Q${f1(x + w - r * 0.45)} ${f1(y)} ${f1(x + w - r * 0.35)} ${f1(y + r * 0.35)} Q${f1(x + w)} ${f1(y + r * 0.3)} ${f1(x + w)} ${f1(y + r)} V${f1(y + h)} Z`; };

export const PACK_PARTS: PartDef[] = [
  // ══════════════ Bangla workplaces ══════════════
  {
    id: "sewing_line", cls: "H", layer: "mid", name: { en: "row of sewing machines", bn: "সেলাই মেশিনের সারি" }, tags: ["factory", "garment", "work"], years: { from: 1950 }, size: [1080, 300], strip: true,
    says: "a long line of sewing tables, each with a machine, a task lamp, thread cones and a pile of cut pieces",
    draw: (u, c) => {
      const w = u.w ?? 1080, n = ri(u, "n", 4, 6), step = w / n;
      return <g>{[...Array(n)].map((_, i) => {
        const x = -w / 2 + (i + 0.5) * step, cloth = pickOf(u, `cl${i}`, c.pal.cloth), lamp = c.L.lit || rv(u, `lp${i}`) < 0.5;
        return <g key={i} transform={`translate(${f1(x)} 0)`}>
          <rect x={-step * 0.44} y={-150} width={step * 0.88} height={22} fill={c.c("#c8c2b4")} {...ol(c, 0.7)} />
          <rect x={-step * 0.4} y={-128} width={12} height={128} fill={c.c("#6a6e76")} /><rect x={step * 0.4 - 12} y={-128} width={12} height={128} fill={c.c("#6a6e76")} />
          <path d="M-46 -150 V-206 H34 V-188 H-28 V-150 Z" fill={c.c(pickOf(u, `m${i}`, ["#e8e8e2", "#d8dce2", "#3a3e48"]))} {...ol(c, 0.7)} />
          <rect x={18} y={-196} width={10} height={46} fill={c.c("#8a8e96")} />
          <path d={`M${f1(step * 0.12)} -150 q24 -40 54 -6 q10 -30 36 6 Z`} fill={c.c(cloth)} {...ol(c, 0.5)} />
          {[0, 1].map((k) => <path key={k} d={`M${-step * 0.36 + k * 18} -150 l6 -30 l6 30 Z`} fill={c.c(pickOf(u, `th${i}${k}`, ["#d8383a", "#2f6fb8", "#f2f2f2", "#3aa060"]))} />)}
          <path d="M-40 -206 q-10 -40 10 -52" stroke={c.c("#4a4e56")} strokeWidth={5} fill="none" />{lamp ? <g transform="translate(-30 -258)"><circle r={9} fill={c.glow("#fff4d0")} />{halo(c, 40, "#fff4d0", 0.25)}</g> : null}
        </g>;
      })}</g>;
    },
  },
  {
    id: "cloth_bundles", cls: "I", layer: "near", name: { en: "bundles of cut cloth", bn: "কাপড়ের বান্ডিল" }, tags: ["factory", "garment", "shop"], size: [260, 200],
    says: "stacked bundles of cut fabric tied with strips, bright colours, a paper tag on each",
    draw: (u, c) => <g>{[...Array(ri(u, "n", 3, 5))].map((_, i) => { const col = pickOf(u, `b${i}`, c.pal.cloth), x = ((i % 3) - 1) * 80, y = -Math.floor(i / 3) * 56; return <g key={i} transform={`translate(${x} ${y})`}><rect x={-60} y={-58} width={120} height={58} rx={10} fill={c.c(col)} {...ol(c, 0.7)} /><path d="M-60 -30 H60" stroke={c.c(shade(col, -0.25))} strokeWidth={4} /><rect x={-14} y={-50} width={22} height={16} fill={c.c("#f4f0e6")} {...ol(c, 0.4)} /></g>; })}</g>,
  },
  {
    id: "production_board", cls: "I", layer: "mid", name: { en: "production target board", bn: "উৎপাদন বোর্ড" }, tags: ["factory", "garment", "office"], size: [340, 260],
    says: "a whiteboard with an hourly target grid written by hand (numbers only; no company name)",
    draw: (u, c) => <g><rect x={-170} y={-260} width={340} height={220} fill={c.c("#f4f6f4")} {...ol(c)} />{label(0, -222, 30, words(c, "লক্ষ্য / ঘণ্টা", "TARGET / HOUR"), c.c("#2a4a8a"))}<path d={[...Array(5)].map((_, i) => `M-150 ${-200 + i * 30} H150`).join(" ") + " M-40 -205 V-70"} stroke={c.c("#9aa0a8")} strokeWidth={3} />{[...Array(4)].map((_, i) => <g key={i}>{label(-95, -178 + i * 30, 22, `${8 + i}:00`, c.c("#3a3e48"), 500)}{label(50, -178 + i * 30, 22, `${ri(u, `t${i}`, 90, 140)}`, c.c(i === 3 ? "#c8283a" : "#2a7a4a"), 600)}</g>)}<rect x={-6} y={-40} width={12} height={40} fill={c.c("#8a8e96")} /></g>,
  },
  {
    id: "ground_tea", cls: "D", layer: "ground", name: { en: "tea garden rows", bn: "চা বাগানের সারি" }, tags: ["tea", "sylhet", "hills", "garden"], size: [1080, 680], strip: true,
    says: "clipped tea bushes in combed rows curving over the slope, red-earth paths between",
    draw: (u, c) => {
      const w = (u.w ?? 1080) + 400, h = optN(u, "h", 760), leaf = mix(c.pal.leaf, "#2f6a34", 0.35);
      return <g>{groundRect(u, c, mix(c.pal.path, "#b0603a", 0.4))}{[...Array(9)].map((_, i) => { const y = h * Math.pow((i + 0.6) / 9, 1.5), th = 26 + y * 0.16, bend = (rv(u, `b${i}`) - 0.5) * 60; return <path key={i} d={`M${f1(-w / 2)} ${f1(y + bend)} Q0 ${f1(y - 30 - bend)} ${f1(w / 2)} ${f1(y + bend * 0.5)} V${f1(y + bend * 0.5 + th)} Q0 ${f1(y - 30 - bend + th)} ${f1(-w / 2)} ${f1(y + bend + th)} Z`} fill={c.c(i % 2 ? leaf : shade(leaf, 0.08))} {...ol(c, 0.5)} />; })}</g>;
    },
  },
  {
    id: "shade_tree", cls: "G", layer: "mid", name: { en: "tea shade tree", bn: "ছায়াবৃক্ষ" }, tags: ["tea", "sylhet", "tree"], size: [380, 700],
    says: "a tall thin shade tree with a flat feathery canopy, as planted over tea",
    draw: (u, c) => { const h = 560 + rv(u, "h") * 120, lean = (rv(u, "l") - 0.5) * 40, s = sway(c, u, 6, 0.6); return <g><path d={`M-10 0 Q${f1(lean)} ${f1(-h * 0.5)} ${f1(lean * 1.4)} ${f1(-h)} L${f1(lean * 1.4 + 14)} ${f1(-h)} Q${f1(lean + 14)} ${f1(-h * 0.5)} 12 0 Z`} fill={c.c("#d8d0c0")} {...ol(c, 0.7)} /><g transform={`translate(${f1(lean * 1.4 + 7 + s)} ${f1(-h)})`}>{[[-110, 10, 130], [0, -20, 150], [110, 6, 120]].map(([x, y, r], i) => <ellipse key={i} cx={x} cy={y} rx={r} ry={r * 0.32} fill={c.c(i === 1 ? c.pal.leaf2 : c.pal.leaf)} {...ol(c, 0.6)} />)}</g></g>; },
  },
  {
    id: "tea_bungalow", cls: "C", layer: "mid", name: { en: "planter's bungalow", bn: "চা বাগানের বাংলো" }, tags: ["tea", "colonial", "house", "sylhet"], years: { from: 1850 }, size: [760, 420],
    says: "a low white bungalow with a wide veranda on posts, a hipped tin roof painted red or green, steps and a lawn",
    draw: (u, c) => { const roof = pickOf(u, "r", ["#a8382e", "#2f6a4a", "#5a6a8a"]); return <g><rect x={-340} y={-260} width={680} height={260} fill={c.c("#f2eee4")} {...ol(c)} /><path d={poly([[-400, -250], [-260, -400], [260, -400], [400, -250]])} fill={c.c(worn(c) ? mix(roof, "#8a5a3a", 0.4) : roof)} {...ol(c)} /><rect x={-360} y={-250} width={720} height={18} fill={c.c("#e8e2d2")} {...ol(c, 0.6)} />{[...Array(7)].map((_, i) => <rect key={i} x={-330 + i * 107} y={-232} width={14} height={200} fill={c.c("#ffffff")} {...ol(c, 0.5)} />)}{[...Array(4)].map((_, i) => pane(u, c, -260 + i * 150, -200, 70, 110, `w${i}`))}<rect x={-360} y={-34} width={720} height={34} fill={c.c("#c8c0b0")} {...ol(c, 0.7)} /><path d="M-60 0 v-34 h120 v34" fill={c.c("#d8d0c0")} {...ol(c, 0.6)} /></g>; },
  },
  {
    id: "line_houses", cls: "C", layer: "mid", name: { en: "row of labour-line houses", bn: "শ্রমিক লাইনের ঘর" }, tags: ["tea", "workers", "row", "village"], size: [900, 320],
    says: "a row of small identical houses under one long roof, numbered doors, a clothesline, pots by each door (drawn with dignity: clean, lived-in)",
    draw: (u, c) => { const n = ri(u, "n", 4, 5), w = 880, step = w / n, wall = pickOf(u, "w", ["#e8dcc0", "#d8e0d0", "#e0d0c8"]); return <g><rect x={-w / 2} y={-200} width={w} height={200} fill={c.c(wall)} {...ol(c)} /><path d={poly([[-w / 2 - 30, -196], [-w / 2 + 20, -270], [w / 2 - 20, -270], [w / 2 + 30, -196]])} fill={c.c(c.pal.roofTin)} {...ol(c)} />{[...Array(n)].map((_, i) => { const x = -w / 2 + (i + 0.5) * step; return <g key={i}><rect x={x - 34} y={-150} width={68} height={150} fill={c.c(pickOf(u, `d${i}`, ["#2f6a8a", "#6a3a2a", "#3a7a4a"]))} {...ol(c, 0.7)} />{label(x, -158, 22, `${i + 1 + ri(u, "base", 0, 20)}`, c.c("#3a3a3a"), 600)}{pane(u, c, x + 44, -130, 30, 40, `p${i}`)}<ellipse cx={x - 54} cy={-14} rx={16} ry={14} fill={c.c("#b8643c")} {...ol(c, 0.5)} /></g>; })}{i0(u) ? <path d={`M${-w / 2 + 40} -180 Q0 -150 ${w / 2 - 40} -180`} stroke={c.c("#5a5a5a")} strokeWidth={3} fill="none" /> : null}</g>; },
  },
  {
    id: "post_counter", cls: "H", layer: "mid", name: { en: "post office counter", bn: "ডাকঘরের কাউন্টার" }, tags: ["post", "office", "counter", "era"], size: [960, 480],
    says: "a long counter with service windows; by year: wooden grilles and ledgers (to 1989), glass and a boxy computer (1990–2009), glass with a token display and flat screens (2010 on)",
    draw: (u, c) => {
      const y = c.mods.year, n = 3, wood = mix(c.pal.wood, "#8a5a32", 0.3);
      const era = y < 1990 ? "old" : y < 2010 ? "mid" : "new";
      return <g>
        <rect x={-480} y={-460} width={960} height={300} fill={c.c(era === "old" ? shade(wood, 0.15) : "#d8dce0")} {...ol(c)} />
        {[...Array(n)].map((_, i) => { const x = -320 + i * 320; return <g key={i}>
          <rect x={x - 110} y={-430} width={220} height={250} fill={c.c(era === "old" ? "#3a3026" : mix("#a8c8d8", c.L.top, 0.2))} opacity={era === "old" ? 1 : 0.85} {...ol(c, 0.7)} />
          {era === "old" ? <path d={[...Array(9)].map((_, k) => `M${x - 100 + k * 25} -430 V-180`).join(" ")} stroke={c.c("#8a6a3a")} strokeWidth={5} /> : <path d={`M${x - 90} -420 l50 0 l-70 100`} stroke="#ffffff" strokeWidth={5} opacity={0.35} />}
          {era === "mid" ? <g><rect x={x - 40} y={-260} width={80} height={64} fill={c.c("#d8d4c8")} {...ol(c, 0.6)} /><rect x={x - 30} y={-252} width={60} height={44} fill={c.glow("#8ad0a8")} opacity={0.8} /></g> : null}
          {era === "new" ? <g><rect x={x - 46} y={-250} width={92} height={56} fill={c.c("#1c2028")} {...ol(c, 0.6)} /><rect x={x - 40} y={-244} width={80} height={44} fill={c.glow("#9ad0ff")} opacity={0.75} /><rect x={x - 50} y={-470} width={100} height={36} fill={c.c("#101418")} />{label(x, -443, 28, `${ri(u, `tk${i}`, 10, 99)}`, c.glow("#ff5a3a"))}</g> : null}
          {era === "old" ? <g><rect x={x - 70} y={-200} width={120} height={20} fill={c.c("#7a2a2a")} {...ol(c, 0.5)} /><rect x={x + 60} y={-230} width={30} height={50} fill={c.c("#e8e0c8")} {...ol(c, 0.5)} /></g> : null}
        </g>; })}
        <rect x={-500} y={-180} width={1000} height={36} fill={c.c(era === "new" ? "#c8ccd2" : wood)} {...ol(c)} />
        <rect x={-490} y={-144} width={980} height={144} fill={c.c(era === "new" ? "#8a96a4" : shade(wood, -0.15))} {...ol(c)} />
        <rect x={-150} y={-520} width={300} height={54} fill={c.c("#c8283a")} {...ol(c, 0.7)} />{label(0, -480, 36, words(c, "ডাকঘর", "POST OFFICE"), "#ffffff")}
      </g>;
    },
  },
  {
    id: "pigeonholes", cls: "H", layer: "mid", name: { en: "letter sorting rack", bn: "চিঠি বাছাইয়ের তাক" }, tags: ["post", "office", "letters"], size: [420, 520],
    says: "a wooden rack of pigeonholes, some stuffed with letters and parcels",
    draw: (u, c) => { const wood = mix(c.pal.wood, "#9a6a3a", 0.3); return <g><rect x={-200} y={-500} width={400} height={480} fill={c.c(wood)} {...ol(c)} />{[...Array(6)].map((_, r) => [...Array(5)].map((_, k) => { const x = -186 + k * 76, y = -486 + r * 76, full = rv(u, `f${r}${k}`); return <g key={`${r}${k}`}><rect x={x} y={y} width={68} height={68} fill={c.c(shade(wood, -0.35))} />{full < 0.6 ? <rect x={x + 6} y={y + 20 + full * 20} width={56} height={44 - full * 20} fill={c.c(full < 0.2 ? "#e8d8b0" : "#f4f2ea")} {...ol(c, 0.3)} /> : null}</g>; }))}</g>; },
  },
  {
    id: "post_box", cls: "I", layer: "near", name: { en: "red post box", bn: "লাল ডাকবাক্স" }, tags: ["post", "street", "letters"], years: { from: 1850 }, size: [140, 300],
    says: "a red cylindrical post box with a dome cap and a letter slot (no royal or state cipher)",
    draw: (u, c) => { const red = worn(c) ? "#9a3a2a" : "#c8283a"; return <g><rect x={-60} y={-250} width={120} height={250} rx={16} fill={c.c(red)} {...ol(c)} /><path d="M-66 -250 Q0 -320 66 -250 Z" fill={c.c(shade(red, -0.1))} {...ol(c)} /><rect x={-36} y={-210} width={72} height={12} rx={6} fill={c.c("#2a1a1a")} /><rect x={-30} y={-170} width={60} height={44} fill={c.c("#f4ecd8")} {...ol(c, 0.4)} /><rect x={-66} y={-14} width={132} height={14} fill={c.c(shade(red, -0.3))} /></g>; },
  },
  {
    id: "judge_bench", cls: "H", layer: "mid", name: { en: "judge's raised bench", bn: "বিচারকের আসন" }, tags: ["court", "law", "judge"], size: [820, 640],
    says: "a raised wooden bench across the back with a high-backed chair, a green desk cloth, a table lamp and a generic balance-scale emblem above (no national emblem)",
    draw: (u, c) => { const wood = mix(c.pal.wood2, "#5a3018", 0.3); return <g>
      <g transform="translate(0 -610)"><circle r={62} fill={c.c("#d4b25a")} {...ol(c, 0.7)} /><path d="M0 -40 V36 M-40 -18 H40 M-40 -18 l-18 34 h36 Z M40 -18 l-18 34 h36 Z" stroke={c.c("#6a4a1a")} strokeWidth={5} fill={c.c("#e8d08a")} /></g>
      <path d="M-90 -520 h180 v200 h-180 Z" fill={c.c(shade(wood, -0.1))} {...ol(c)} /><path d="M-90 -520 q90 -50 180 0" fill={c.c(shade(wood, -0.05))} {...ol(c)} />
      <rect x={-400} y={-330} width={800} height={60} fill={c.c("#2f6a4a")} {...ol(c)} /><rect x={-410} y={-270} width={820} height={270} fill={c.c(wood)} {...ol(c)} />
      {[...Array(5)].map((_, i) => <rect key={i} x={-380 + i * 160} y={-246} width={120} height={200} fill="none" stroke={c.c(shade(wood, 0.15))} strokeWidth={5} />)}
      <g transform="translate(260 -330)"><rect x={-6} y={-60} width={12} height={60} fill={c.c("#8a6a2a")} /><path d="M-40 -60 h80 l-14 -36 h-52 Z" fill={c.c("#2f6a4a")} {...ol(c, 0.6)} />{c.L.lit ? <g transform="translate(0 -40)">{halo(c, 90, "#fff0c0", 0.3)}</g> : null}</g>
      <g transform="translate(-220 -334)">{[0, 1, 2].map((i) => <rect key={i} x={-50} y={-16 - i * 16} width={100} height={14} fill={c.c(pickOf(u, `bk${i}`, ["#7a2a2a", "#2a4a7a", "#e8e0c8"]))} {...ol(c, 0.4)} />)}</g>
    </g>; },
  },
  {
    id: "witness_box", cls: "H", layer: "mid", name: { en: "witness box", bn: "সাক্ষীর কাঠগড়া" }, tags: ["court", "law"], size: [260, 340],
    says: "a railed wooden box with a step, where a witness stands",
    draw: (u, c) => { const wood = mix(c.pal.wood, "#7a4a22", 0.3); return <g><rect x={-120} y={-200} width={240} height={200} fill={c.c(wood)} {...ol(c)} /><rect x={-130} y={-214} width={260} height={18} fill={c.c(shade(wood, -0.15))} {...ol(c)} />{[...Array(7)].map((_, i) => <rect key={i} x={-110 + i * 34} y={-196} width={12} height={110} fill={c.c(shade(wood, 0.12))} />)}<rect x={-140} y={-24} width={280} height={24} fill={c.c(shade(wood, -0.25))} {...ol(c, 0.6)} /></g>; },
  },
  {
    id: "law_shelf", cls: "H", layer: "mid", name: { en: "shelf of law books", bn: "আইনের বইয়ের তাক" }, tags: ["court", "law", "office", "library"], size: [380, 560],
    says: "a tall glass-fronted shelf of thick bound law volumes",
    draw: (u, c) => { const wood = c.pal.wood2; return <g><rect x={-190} y={-540} width={380} height={540} fill={c.c(wood)} {...ol(c)} />{[...Array(5)].map((_, r) => <g key={r}><rect x={-170} y={-520 + r * 104} width={340} height={92} fill={c.c(shade(wood, -0.35))} />{[...Array(9)].map((_, k) => <rect key={k} x={-166 + k * 37} y={-508 + r * 104} width={32} height={80} fill={c.c(pickOf(u, `b${r}${k}`, ["#7a2a2a", "#2a4a2a", "#2a3a6a", "#8a6a2a"]))} {...ol(c, 0.3)} />)}</g>)}<path d="M-160 -520 l60 0 l-90 140" stroke="#ffffff" strokeWidth={6} opacity={0.25} /></g>; },
  },
  {
    id: "jatra_stage", cls: "C", layer: "mid", name: { en: "jatra stage", bn: "যাত্রামঞ্চ" }, tags: ["jatra", "stage", "festival", "night", "village"], size: [900, 640],
    says: "an open bamboo stage with a painted palace backdrop, side curtains, a string of bulbs and pressure lamps on poles; a musicians' corner",
    draw: (u, c) => {
      const curtain = pickOf(u, "cu", ["#a8202a", "#6a2a8a", "#1e5a8a"]), bulbs = c.L.lit || c.L.dark > 0.3;
      return <g>
        <rect x={-420} y={-560} width={840} height={360} fill={c.c(mix("#f2d8a0", c.pal.sign[0] ?? "#c8283a", 0.2))} {...ol(c)} />
        <g fill={c.c("#e8c070")} stroke={c.c("#8a5a2a")} strokeWidth={4}><rect x={-160} y={-470} width={320} height={270} /><path d="M-180 -470 L0 -540 L180 -470 Z" /><circle cx={0} cy={-500} r={18} /></g>
        {[-110, -36, 36, 110].map((x) => <path key={x} d={cusped(x - 24, -420, 48, 120)} fill={c.c("#6a3a1a")} />)}
        <path d="M-430 -570 H-300 Q-320 -380 -290 -200 H-430 Z" fill={c.c(curtain)} {...ol(c)} /><path d="M430 -570 H300 Q320 -380 290 -200 H430 Z" fill={c.c(curtain)} {...ol(c)} />
        <rect x={-460} y={-200} width={920} height={60} fill={c.c(c.pal.wood)} {...ol(c)} /><rect x={-460} y={-140} width={920} height={140} fill={c.c(mix(c.pal.cloth[0] ?? "#d8383a", "#ffffff", 0.2))} {...ol(c, 0.7)} />
        {[-440, 440].map((x) => <rect key={x} x={x - 9} y={-640} width={18} height={640} fill={c.c("#c8a060")} {...ol(c, 0.6)} />)}
        <path d="M-440 -620 Q0 -560 440 -620" stroke={c.c("#3a3a3a")} strokeWidth={3} fill="none" />
        {[...Array(9)].map((_, i) => { const t = i / 8, x = -440 + t * 880, y = -620 + Math.sin(t * Math.PI) * 60; return <g key={i} transform={`translate(${f1(x)} ${f1(y)})`}><circle r={9} fill={bulbs ? c.glow(pickOf(u, `bl${i}`, ["#ffe08a", "#ff8a6a", "#9ad0ff"])) : c.c("#d8d8d0")} />{bulbs ? halo(c, 30, "#ffe08a", 0.25) : null}</g>; })}
        {[-500, 500].map((x) => <g key={x} transform={`translate(${x} 0)`}><rect x={-5} y={-420} width={10} height={420} fill={c.c("#6a5a4a")} /><path d="M-22 -460 h44 l-6 40 h-32 Z" fill={c.c("#c8c8c0")} {...ol(c, 0.6)} /><g transform="translate(0 -440)">{halo(c, 110, "#fff6d8", bulbs ? 0.4 : 0.15)}</g></g>)}
        <g transform="translate(-330 -200)"><rect x={-50} y={-50} width={100} height={50} fill={c.c("#7a4a2a")} {...ol(c, 0.6)} /><rect x={-46} y={-62} width={92} height={12} fill={c.c("#f4f0e6")} />{[0, 1, 2, 3, 4, 5].map((k) => <rect key={k} x={-42 + k * 15} y={-62} width={6} height={8} fill={c.c("#1a1a1a")} />)}</g>
      </g>;
    },
  },
  {
    id: "shelter_building", cls: "C", layer: "mid", name: { en: "cyclone shelter", bn: "ঘূর্ণিঝড় আশ্রয়কেন্দ্র" }, tags: ["cyclone", "coast", "shelter", "school"], years: { from: 1970 }, size: [760, 640],
    says: "a two-storey concrete shelter raised on columns (open ground floor for water), a ramp, painted bands, rows of windows",
    draw: (u, c) => { const band = pickOf(u, "b", ["#2f8a6a", "#c8402a", "#2f6fb8"]), wall = worn(c) ? "#b8b4a8" : "#e8e4d8"; return <g>
      {[...Array(6)].map((_, i) => <rect key={i} x={-320 + i * 128} y={-200} width={30} height={200} fill={c.c("#c8c4b8")} {...ol(c, 0.6)} />)}
      <rect x={-360} y={-560} width={720} height={360} fill={c.c(wall)} {...ol(c)} /><rect x={-370} y={-580} width={740} height={30} fill={c.c("#d8d4c8")} {...ol(c)} />
      <rect x={-360} y={-380} width={720} height={26} fill={c.c(band)} /><rect x={-360} y={-226} width={720} height={26} fill={c.c(band)} />
      {[0, 1].map((r) => [...Array(6)].map((_, k) => pane(u, c, -320 + k * 116, -530 + r * 170, 70, 110, `w${r}${k}`)))}
      <path d="M360 -210 L560 0 H520 L340 -190 Z" fill={c.c("#b8b4a8")} {...ol(c, 0.7)} />
      <rect x={-140} y={-600} width={280} height={44} fill={c.c("#f4f2ea")} {...ol(c, 0.6)} />{label(0, -568, 28, words(c, "আশ্রয়কেন্দ্র", "SHELTER"), c.c(band))}
    </g>; },
  },
  {
    id: "signal_pole", cls: "I", layer: "mid", name: { en: "storm signal mast", bn: "সংকেত খুঁটি" }, tags: ["cyclone", "coast", "flag", "storm"], size: [160, 720],
    says: "a tall mast flying one to three red signal flags; the flags whip in wind",
    draw: (u, c) => { const n = ri(u, "n", 1, 3), wind = 1 + c.L.wx.wind * 3; return <g><rect x={-6} y={-700} width={12} height={700} fill={c.c("#8a8e96")} {...ol(c, 0.6)} /><circle cy={-706} r={10} fill={c.c("#8a8e96")} />{[...Array(n)].map((_, i) => { const y = -680 + i * 70, fl = Math.sin(c.frame / (6 / wind) + i) * 10 * wind; return <path key={i} d={`M6 ${y} L${f1(96 + fl * 0.4)} ${f1(y + 26 + fl)} L6 ${y + 52} Z`} fill={c.c("#d8283a")} {...ol(c, 0.6)} />; })}</g>; },
  },
  {
    id: "kiln_chimney", cls: "C", layer: "mid", name: { en: "brick kiln chimney", bn: "ইটভাটার চিমনি" }, tags: ["brick", "kiln", "work", "smoke"], size: [420, 1040],
    says: "a tall tapering brick chimney over the low kiln ring; dark smoke drifts from the top",
    draw: (u, c) => { const h = 880 + rv(u, "h") * 120, br = c.pal.brick; return <g>
      <path d="M-200 0 Q-200 -110 0 -120 Q200 -110 200 0 Z" fill={c.c(shade(br, -0.15))} {...ol(c)} />
      <path d={`M-56 -100 L-26 ${f1(-h)} H26 L56 -100 Z`} fill={c.c(br)} {...ol(c)} />{[...Array(10)].map((_, i) => <path key={i} d={`M${f1(-54 + i * 3)} ${f1(-140 - i * (h - 140) / 10)} H${f1(54 - i * 3)}`} stroke={c.c(shade(br, -0.2))} strokeWidth={3} />)}
      <rect x={-34} y={f1(-h - 20)} width={68} height={24} fill={c.c(shade(br, -0.25))} {...ol(c, 0.7)} />
      <g opacity={0.55}>{[...Array(6)].map((_, i) => { const t = ((c.frame / 90 + i / 6) % 1), r = 30 + t * 120; return <circle key={i} cx={f1(t * 200 + Math.sin(i + c.frame / 40) * 20)} cy={f1(-h - 40 - t * 420)} r={f1(r)} fill={c.c(mix("#3a3634", "#8a8682", t))} opacity={1 - t} />; })}</g>
    </g>; },
  },
  {
    id: "brick_stacks", cls: "I", layer: "near", name: { en: "stacks of bricks", bn: "ইটের স্তূপ" }, tags: ["brick", "kiln", "work", "building"], size: [420, 260],
    says: "neat stacks of fired red bricks, the top courses criss-crossed",
    draw: (u, c) => <g>{[...Array(ri(u, "n", 2, 3))].map((_, i) => { const x = -140 + i * 140, h = 140 + rv(u, `h${i}`) * 80, br = shade(c.pal.brick, (rv(u, `c${i}`) - 0.5) * 0.2); return <g key={i} transform={`translate(${x} 0)`}><rect x={-60} y={f1(-h)} width={120} height={f1(h)} fill={c.c(br)} {...ol(c, 0.7)} /><path d={[...Array(Math.floor(h / 20))].map((_, k) => `M-60 ${f1(-h + k * 20)} H60`).join(" ")} stroke={c.c(shade(br, -0.25))} strokeWidth={2.5} /></g>; })}</g>,
  },
  {
    id: "ground_brickfield", cls: "D", layer: "ground", name: { en: "brick field with drying bricks", bn: "ইটের মাঠ" }, tags: ["brick", "kiln", "work", "field"], size: [1080, 680], strip: true,
    says: "flattened clay ground with long rows of raw bricks drying in the sun",
    draw: (u, c) => { const w = (u.w ?? 1080) + 400, h = optN(u, "h", 760), clay = mix(c.pal.ground, "#b8805a", 0.5); return <g>{groundRect(u, c, clay)}{[...Array(7)].map((_, r) => { const y = h * Math.pow((r + 0.8) / 8, 1.6), bw = 14 + y * 0.05, n = Math.floor(w / (bw * 2.2)); return <g key={r} fill={c.c(mix(clay, "#9a5a3a", 0.35))}>{[...Array(Math.min(60, n))].map((_, k) => <rect key={k} x={f1(-w / 2 + k * bw * 2.2 + (r % 2) * bw)} y={f1(y)} width={f1(bw)} height={f1(bw * 0.5)} />)}</g>; })}</g>; },
  },
  {
    id: "house_char", cls: "C", layer: "mid", name: { en: "char house on a raised plinth", bn: "চরের ঘর" }, tags: ["char", "river", "village", "flood"], size: [340, 320],
    says: "a small tin-and-bamboo house on a raised earth plinth above flood level, a bamboo fence, a goat tether",
    draw: (u, c) => <g><path d="M-170 0 L-130 -70 H130 L170 0 Z" fill={c.c(shade(c.pal.mud, -0.05))} {...ol(c)} /><rect x={-110} y={-230} width={220} height={160} fill={c.c(rv(u, "m") < 0.5 ? mix(c.pal.thatch, "#c8a66a", 0.4) : c.pal.roofTin)} {...ol(c)} /><path d={poly([[-140, -224], [0, -300], [140, -224]])} fill={c.c(c.pal.roofTin)} {...ol(c)} /><rect x={-30} y={-180} width={60} height={110} fill={c.c("#4a3a2a")} {...ol(c, 0.6)} /><path d="M-160 -70 V-120 M-120 -70 V-120 M-160 -100 H-110" stroke={c.c(c.pal.wood)} strokeWidth={6} /></g>,
  },
  {
    id: "mangrove", cls: "G", layer: "mid", name: { en: "mangrove tree", bn: "ম্যানগ্রোভ গাছ" }, tags: ["sundarbans", "mangrove", "forest", "coast"], size: [420, 600],
    says: "a mangrove (sundari or keora) on arching stilt roots, breathing roots poking from the mud, a golpata clump at its foot",
    draw: (u, c) => { const h = 420 + rv(u, "h") * 140, s = sway(c, u, 4, 0.5), dark = mix(c.pal.leaf2, "#1f4a2a", 0.4); return <g>
      {[...Array(5)].map((_, i) => { const x = -120 + i * 60; return <path key={i} d={`M${x} 0 Q${f1(x * 0.4)} -90 0 -130`} stroke={c.c("#5a4632")} strokeWidth={10} fill="none" />; })}
      <path d={`M-14 -120 Q${f1(-10 + s)} ${f1(-h * 0.6)} ${f1(s)} ${f1(-h)} M14 -120 Q${f1(12 + s)} ${f1(-h * 0.6)} ${f1(s + 4)} ${f1(-h)}`} stroke={c.c("#5a4632")} strokeWidth={14} fill="none" />
      <g transform={`translate(${f1(s)} ${f1(-h)})`}>{[[-120, 30, 120], [0, -30, 150], [120, 20, 110], [-50, 60, 100], [60, 70, 100]].map(([x, y, r], i) => <ellipse key={i} cx={x} cy={y} rx={r} ry={r * 0.62} fill={c.c(i % 2 ? dark : c.pal.leaf2)} {...ol(c, 0.6)} />)}</g>
      {[...Array(5)].map((_, i) => <path key={`g${i}`} d={`M${-170 + i * 10} 0 Q${f1(-200 + i * 30)} -90 ${f1(-240 + i * 44)} -150`} stroke={c.c(c.pal.leaf)} strokeWidth={12} fill="none" />)}
      {[...Array(9)].map((_, i) => <path key={`p${i}`} d={`M${f1(-200 + i * 50 + rv(u, `px${i}`) * 20)} 30 v-26`} stroke={c.c("#6a5a42")} strokeWidth={5} />)}
    </g>; },
  },
  {
    id: "ground_mudflat", cls: "D", layer: "ground", name: { en: "tidal mudflat with creeks", bn: "কাদাচর ও খাল" }, tags: ["sundarbans", "mud", "tide", "coast"], size: [1080, 680], strip: true,
    says: "shiny grey-brown tidal mud cut by winding water channels, breathing roots in rows",
    draw: (u, c) => { const w = (u.w ?? 1080) + 400, h = optN(u, "h", 760), mud = mix(c.pal.ground, "#6a5a4a", 0.6); return <g>{groundRect(u, c, mud)}<path d={`M${-w / 2} ${f1(h * 0.15)} Q${f1((rv(u, "c1") - 0.5) * 400)} ${f1(h * 0.3)} ${f1((rv(u, "c2") - 0.5) * 300)} ${f1(h * 0.55)} T${f1(w * 0.3)} ${f1(h)} H${f1(w * 0.45)} Q${f1((rv(u, "c2") - 0.5) * 300 + 120)} ${f1(h * 0.55)} ${f1((rv(u, "c1") - 0.5) * 400 + 80)} ${f1(h * 0.28)} T${-w / 2} ${f1(h * 0.08)} Z`} fill={c.c(mix(c.pal.water, "#5a7a7a", 0.4))} {...ol(c, 0.5)} /><g stroke={c.c(shade(mud, -0.25))} strokeWidth={4}>{[...Array(30)].map((_, i) => { const y = 40 + rv(u, `ry${i}`) * (h - 80); return <path key={i} d={`M${f1((rv(u, `rx${i}`) - 0.5) * w * 0.9)} ${f1(y)} v${f1(-8 - y * 0.03)}`} />; })}</g></g>; },
  },
  {
    id: "zamindar_house", cls: "C", layer: "mid", name: { en: "zamindar mansion", bn: "জমিদার বাড়ি" }, tags: ["zamindar", "colonial", "old_dhaka", "mansion", "rich"], years: { from: 1750 }, size: [860, 680],
    says: "a two-storey mansion with tall columns, a pediment, a balustraded roof, green louvred shutters and wide front steps (whole and lived-in; ruins are rajbari_ruin)",
    draw: (u, c) => { const wall = pickOf(u, "w", ["#f0d8b0", "#e8c8c0", "#f2e8d0", "#d8c8a8"]), sh = pickOf(u, "s", ["#2f6a4a", "#3a5a7a"]); return <g>
      <rect x={-400} y={-560} width={800} height={540} fill={c.c(worn(c) ? mix(wall, "#8a7a6a", 0.35) : wall)} {...ol(c)} />
      <rect x={-420} y={-600} width={840} height={44} fill={c.c(shade(wall, -0.08))} {...ol(c)} />{[...Array(21)].map((_, i) => <rect key={i} x={-410 + i * 40} y={-640} width={14} height={40} fill={c.c(shade(wall, 0.1))} {...ol(c, 0.4)} />)}
      <path d="M-200 -560 L0 -690 L200 -560 Z" fill={c.c(shade(wall, 0.06))} {...ol(c)} /><circle cx={0} cy={-605} r={22} fill={c.c(shade(wall, -0.1))} {...ol(c, 0.5)} />
      {[...Array(6)].map((_, i) => column(c, -250 + i * 100, -540, 500, 34, "#f8f4ea", `c${i}`))}
      {[0, 1].map((r) => [-360, -300, 300, 360].map((x) => <g key={`${r}${x}`}>{pane(u, c, x - 22, -500 + r * 250, 44, 150, `w${r}${x}`)}<rect x={x - 28} y={-500 + r * 250} width={14} height={150} fill={c.c(sh)} /><rect x={x + 14} y={-500 + r * 250} width={14} height={150} fill={c.c(sh)} /></g>))}
      <rect x={-420} y={-300} width={840} height={16} fill={c.c(shade(wall, -0.1))} />
      {[0, 1, 2].map((i) => <rect key={i} x={-300 + i * 30} y={-20 + i * 8} width={600 - i * 60} height={12} fill={c.c("#d8d0c0")} {...ol(c, 0.5)} />)}
    </g>; },
  },
  {
    id: "wall_colonnade", cls: "E", layer: "far", name: { en: "arcaded courtyard wall", bn: "খিলানের বারান্দা" }, tags: ["old_dhaka", "zamindar", "panchayet", "mughal", "courtyard"], size: [1080, 1240], strip: true,
    says: "a back wall of round arches on columns opening on a bright courtyard (old Dhaka houses, panchayet halls, darbar halls)",
    draw: (u, c) => { const w = u.w ?? 1080, col = c.pal.wall, n = 5, step = (w + 200) / n; return <g>{wallRect(u, c, col)}{[...Array(n)].map((_, i) => { const x = -(w + 200) / 2 + i * step + step * 0.18, aw = step * 0.64; return <g key={i}><path d={`M${f1(x)} -40 V-700 A${f1(aw / 2)} ${f1(aw / 2)} 0 0 1 ${f1(x + aw)} -700 V-40 Z`} fill={c.c(mix(c.L.top, "#f8f0d8", 0.5))} {...ol(c, 0.7)} /><rect x={f1(x)} y={-300} width={f1(aw)} height={260} fill={c.c(c.pal.ground2)} opacity={0.6} /></g>; })}<rect x={-w} y={-900} width={w * 2} height={30} fill={c.c(shade(col, -0.12))} /><rect x={-w} y={-40} width={w * 2} height={40} fill={c.c(shade(col, -0.25))} /></g>; },
  },
  {
    id: "takht", cls: "H", layer: "mid", name: { en: "takht (low wooden platform)", bn: "তক্তপোশ" }, tags: ["old_dhaka", "panchayet", "home", "elders"], size: [560, 220],
    says: "a wide low wooden platform with a white sheet and round bolsters, where elders sit",
    draw: (u, c) => <g><rect x={-270} y={-140} width={540} height={50} fill={c.c(c.pal.wood)} {...ol(c)} />{[-250, 230].map((x) => <rect key={x} x={x} y={-90} width={20} height={90} fill={c.c(c.pal.wood2)} {...ol(c, 0.6)} />)}<rect x={-260} y={-166} width={520} height={30} rx={8} fill={c.c("#f4f2ea")} {...ol(c, 0.7)} />{[-200, 200].map((x) => <rect key={x} x={x - 50} y={-210} width={100} height={46} rx={23} fill={c.c(pickOf(u, `b${x}`, ["#8a2a2a", "#2a5a4a", "#c8a040"]))} {...ol(c, 0.6)} />)}</g>,
  },
  // ══════════════ world ══════════════
  {
    id: "castle_far", cls: "B", layer: "far", name: { en: "castle on a hill (far)", bn: "পাহাড়ে দুর্গ" }, tags: ["castle", "medieval", "hills", "fairy"], size: [1080, 520], strip: true,
    says: "rolling hills with a stone castle on the highest one: a keep, round towers with cone roofs, pennants",
    draw: (u, c) => { const w = u.w ?? 1080, far = c.c(mix(c.pal.farB, "#7a8aa8", 0.3)), stone = c.c(mix("#9a9a98", c.pal.farA, 0.35)), x = (rv(u, "x") - 0.5) * w * 0.5; return <g><path d={ridge(u, w, 60, 120, "h")} fill={far} /><g transform={`translate(${f1(x)} -150)`} fill={stone}><rect x={-60} y={-200} width={120} height={200} />{[-110, 110].map((tx) => <g key={tx}><rect x={tx - 26} y={-150} width={52} height={150} /><path d={`M${tx - 32} -150 L${tx} -220 L${tx + 32} -150 Z`} fill={c.c("#6a4a6a")} /><path d={`M${tx} -220 v-30 l26 8 l-26 8`} fill={c.c("#c8283a")} /></g>)}{[...Array(5)].map((_, i) => <rect key={i} x={-60 + i * 26} y={-216} width={16} height={16} />)}<rect x={-140} y={-60} width={280} height={60} /></g><path d={ridge(u, w, 10, 50, "n")} fill={c.c(c.pal.farA)} /></g>; },
  },
  {
    id: "house_timber", cls: "C", layer: "mid", name: { en: "half-timbered cottage", bn: "কাঠ-ফ্রেমের কুটির" }, tags: ["medieval", "europe", "village", "house"], size: [340, 420],
    says: "a whitewashed cottage with dark timber framing, a steep thatched or tiled roof and a small chimney",
    draw: (u, c) => { const wood = "#4a3424", thatch = rv(u, "r") < 0.5; return <g><rect x={-150} y={-240} width={300} height={240} fill={c.c("#efe8d8")} {...ol(c)} /><path d="M-150 -240 V0 M150 -240 V0 M-150 -120 H150 M-150 -240 L-60 -120 M150 -240 L60 -120 M0 -240 V-120" stroke={c.c(wood)} strokeWidth={12} /><path d={poly([[-180, -236], [0, -420], [180, -236]])} fill={c.c(thatch ? c.pal.thatch : c.pal.roofTile)} {...ol(c)} /><rect x={70} y={-400} width={34} height={90} fill={c.c("#8a7a6a")} {...ol(c, 0.6)} /><rect x={-40} y={-110} width={80} height={110} fill={c.c(c.pal.wood)} {...ol(c, 0.7)} />{pane(u, c, -120, -200, 50, 50, "a")}{pane(u, c, 70, -200, 50, 50, "b")}</g>; },
  },
  {
    id: "well_stone", cls: "I", layer: "near", name: { en: "stone well", bn: "পাথরের কুয়া" }, tags: ["medieval", "village", "well", "water"], size: [220, 300],
    says: "a round stone well with a small roof, a winch and a bucket on a rope",
    draw: (u, c) => <g><rect x={-90} y={-110} width={180} height={110} rx={20} fill={c.c("#9a968e")} {...ol(c)} />{[0, 1, 2].map((r) => <path key={r} d={`M-90 ${-30 - r * 30} H90`} stroke={c.c("#7a766e")} strokeWidth={3} />)}{[-80, 80].map((x) => <rect key={x} x={x - 6} y={-260} width={12} height={150} fill={c.c(c.pal.wood2)} />)}<path d="M-110 -250 L0 -300 L110 -250 Z" fill={c.c(c.pal.roofTile)} {...ol(c, 0.7)} /><path d="M0 -230 V-160" stroke={c.c("#6a5a4a")} strokeWidth={3} /><path d="M-18 -160 h36 l-4 30 h-28 Z" fill={c.c(c.pal.wood)} {...ol(c, 0.6)} /></g>,
  },
  {
    id: "pyramid_far", cls: "B", layer: "far", name: { en: "pyramids over the dunes (far)", bn: "পিরামিড" }, tags: ["egypt", "desert", "ancient"], size: [1080, 460], strip: true,
    says: "sand dunes with two or three pyramids (smooth or stepped) far off, a few palms on the river line",
    draw: (u, c) => { const w = u.w ?? 1080, n = ri(u, "n", 2, 3), sand = c.c(mix("#e3c58a", c.pal.farA, 0.2)), shadow = c.c(mix("#b8945a", c.pal.farB, 0.2)), stepped = rv(u, "st") < 0.35; return <g><path d={ridge(u, w, 20, 50, "d")} fill={sand} />{[...Array(n)].map((_, i) => { const x = (i / Math.max(1, n - 1) - 0.5) * w * 0.6 + (rv(u, `x${i}`) - 0.5) * 80, s = 0.6 + rv(u, `s${i}`) * 0.5, h = 300 * s, b = 260 * s; return <g key={i}>{stepped ? [...Array(5)].map((_, k) => <rect key={k} x={f1(x - b * (1 - k / 5))} y={f1(-40 - (k + 1) * h / 5)} width={f1(2 * b * (1 - k / 5))} height={f1(h / 5)} fill={k % 2 ? shadow : sand} />) : <g><path d={`M${f1(x - b)} -40 L${f1(x)} ${f1(-40 - h)} L${f1(x + b)} -40 Z`} fill={sand} /><path d={`M${f1(x)} ${f1(-40 - h)} L${f1(x + b)} -40 L${f1(x + b * 0.2)} -40 Z`} fill={shadow} /></g>}</g>; })}<path d={ridge(u, w, -10, 30, "n", 7)} fill={c.c(mix("#d8b878", c.pal.farA, 0.2))} /></g>; },
  },
  {
    id: "temple_pylon", cls: "C", layer: "mid", name: { en: "temple gateway and columns (ancient)", bn: "প্রাচীন মন্দির-তোরণ" }, tags: ["egypt", "ancient", "gate", "columns"], size: [820, 640],
    says: "a sandstone pylon gate (two sloping towers) with carved bands and painted columns topped like papyrus; two obelisks; no readable inscriptions",
    draw: (u, c) => { const stone = "#e0c890", dark = shade(stone, -0.2); return <g>
      {[-1, 1].map((sd) => <path key={sd} d={poly([[sd * 60, 0], [sd * 60, -560], [sd * 330, -520], [sd * 380, 0]])} fill={c.c(stone)} {...ol(c)} />)}
      {[-1, 1].map((sd) => <g key={`b${sd}`}>{[0, 1, 2].map((r) => <path key={r} d={`M${sd * 80} ${-480 + r * 150} H${sd * 330}`} stroke={c.c(dark)} strokeWidth={6} />)}{[0, 1, 2, 3].map((k) => <rect key={k} x={f1(sd * (110 + k * 52) - 14)} y={-440} width={28} height={50} fill={c.c(pickOf(u, `g${sd}${k}`, ["#1f4e9a", "#b3412b", "#2fa4a9"]))} opacity={0.7} />)}</g>)}
      <rect x={-60} y={-380} width={120} height={380} fill={c.c("#3a2e22")} {...ol(c)} /><rect x={-80} y={-420} width={160} height={44} fill={c.c(stone)} {...ol(c)} /><path d="M-40 -400 q40 -20 80 0" stroke={c.c("#d4a017")} strokeWidth={8} fill="none" />
      {[-460, 460].map((x) => <g key={x}><path d={`M${x - 28} 0 L${x - 12} -480 L${x} -510 L${x + 12} -480 L${x + 28} 0 Z`} fill={c.c(stone)} {...ol(c)} /></g>)}
    </g>; },
  },
  {
    id: "house_mudbrick", cls: "C", layer: "mid", name: { en: "flat-roofed mud-brick house", bn: "মাটির ইটের ছাদঘর" }, tags: ["egypt", "desert", "ancient", "village", "mesopotamia"], size: [340, 280],
    says: "a flat-roofed mud-brick house with small high windows, a roof parapet with stored sheaves, a doorway hung with cloth",
    draw: (u, c) => { const m = mix(c.pal.mud, "#d0a878", 0.4); return <g><rect x={-160} y={-220} width={320} height={220} fill={c.c(m)} {...ol(c)} /><rect x={-170} y={-240} width={340} height={22} fill={c.c(shade(m, -0.1))} {...ol(c, 0.7)} />{rv(u, "sh") < 0.6 ? <path d="M60 -240 q30 -50 70 0 Z" fill={c.c("#d8b45a")} {...ol(c, 0.5)} /> : null}<rect x={-40} y={-140} width={80} height={140} fill={c.c("#3a2a1e")} {...ol(c, 0.6)} /><path d="M-40 -140 h80 v40 q-40 20 -80 0 Z" fill={c.c(pickOf(u, "cl", c.pal.cloth))} />{pane(u, c, -130, -190, 34, 28, "a")}{pane(u, c, 96, -190, 34, 28, "b")}</g>; },
  },
  {
    id: "mughal_arcade", cls: "E", layer: "far", name: { en: "cusped-arch hall wall", bn: "খাঁজকাটা খিলানের দেয়াল" }, tags: ["mughal", "darbar", "palace", "hall"], size: [1080, 1240], strip: true,
    says: "a pale stone hall wall of cusped (scalloped) arches on slender columns, an inlay band, a carpet-red dado",
    draw: (u, c) => { const w = u.w ?? 1080, stone = mix(c.pal.wall, "#f3ede0", 0.6), n = 4, step = (w + 200) / n; return <g>{wallRect(u, c, stone)}{[...Array(n)].map((_, i) => { const x = -(w + 200) / 2 + i * step + step * 0.15, aw = step * 0.7; return <g key={i}><path d={cusped(x, -820, aw, 780)} fill={c.c(mix(stone, "#c8b898", 0.45))} {...ol(c, 0.7)} /><path d={cusped(x + 30, -760, aw - 60, 720)} fill={c.c(mix(c.L.top, "#f8ecd0", 0.6))} opacity={0.7} /></g>; })}<rect x={-w} y={-940} width={w * 2} height={40} fill={c.c("#1f7a4c")} /><path d={`M${-w} -920 H${w}`} stroke={c.c("#c9a227")} strokeWidth={6} strokeDasharray="20 14" /><rect x={-w} y={-200} width={w * 2} height={200} fill={c.c("#6e1a2b")} opacity={0.85} /></g>; },
  },
  {
    id: "throne_dais", cls: "H", layer: "mid", name: { en: "throne dais under a canopy", bn: "চাঁদোয়ার নিচে সিংহাসন" }, tags: ["mughal", "court", "throne", "palace", "king"], size: [640, 640],
    says: "a raised marble platform with a cushioned seat and bolster under a fringed canopy on four poles (a generic ruler's seat, no real emperor's)",
    draw: (u, c) => { const cloth = pickOf(u, "c", ["#6e1a2b", "#1f7a4c", "#7a2a6a"]), gold = "#c9a227"; return <g>
      <rect x={-300} y={-90} width={600} height={90} fill={c.c("#f3ede0")} {...ol(c)} /><rect x={-260} y={-120} width={520} height={34} fill={c.c("#e8e0cc")} {...ol(c, 0.7)} />
      {[-240, -80, 80, 240].map((x) => <rect key={x} x={x - 7} y={-560} width={14} height={440} fill={c.c(gold)} {...ol(c, 0.5)} />)}
      <path d="M-280 -560 Q0 -660 280 -560 L260 -520 H-260 Z" fill={c.c(cloth)} {...ol(c)} /><path d={[...Array(14)].map((_, i) => `M${-260 + i * 40} -520 v24`).join(" ")} stroke={c.c(gold)} strokeWidth={6} />
      <rect x={-150} y={-260} width={300} height={140} rx={20} fill={c.c(cloth)} {...ol(c)} /><rect x={-170} y={-200} width={340} height={80} rx={14} fill={c.c(shade(cloth, 0.15))} {...ol(c, 0.7)} /><rect x={-150} y={-280} width={300} height={44} rx={22} fill={c.c(gold)} {...ol(c, 0.7)} />
    </g>; },
  },
  {
    id: "water_channel", cls: "I", layer: "near", name: { en: "garden water channel with fountains", bn: "ফোয়ারার নালা" }, tags: ["mughal", "garden", "palace", "water", "bazaar"], size: [600, 200],
    says: "a straight stone-edged water channel (char-bagh) with little fountain jets that play",
    draw: (u, c) => <g><path d="M-300 0 L-200 -90 H200 L300 0 Z" fill={c.c("#e8e0cc")} {...ol(c)} /><path d="M-250 -10 L-180 -78 H180 L250 -10 Z" fill={c.c(c.pal.water)} />{[-120, 0, 120].map((x, i) => { const h = 60 + Math.sin(c.frame / 5 + i) * 8; return <path key={x} d={`M${x} -40 q-14 ${f1(-h)} -30 -10 M${x} -40 q14 ${f1(-h)} 30 -10 M${x} -40 v${f1(-h)}`} stroke={c.c("#e8f4ff")} strokeWidth={4} fill="none" opacity={0.85} />; })}</g>,
  },
  {
    id: "bazaar_vault", cls: "E", layer: "far", name: { en: "covered bazaar vaults", bn: "ছাদঢাকা বাজার" }, tags: ["bazaar", "ottoman", "safavid", "market", "arch"], size: [1080, 1240], strip: true,
    says: "a vaulted brick arcade with light falling through roof openings, shop niches stacked with copper, spices and cloth",
    draw: (u, c) => { const w = u.w ?? 1080, brick = mix(c.pal.brick, "#c89a6a", 0.5), n = 3, step = (w + 200) / n; return <g>{wallRect(u, c, brick)}<path d={`M${-w} -900 ${[...Array(n)].map((_, i) => { const x = -(w + 200) / 2 + (i + 1) * step; return `Q${f1(x - step / 2)} -1200 ${f1(x)} -900`; }).join(" ")}`} stroke={c.c(shade(brick, -0.25))} strokeWidth={14} fill="none" />{[...Array(n)].map((_, i) => { const x = -(w + 200) / 2 + (i + 0.5) * step; return <g key={i}><ellipse cx={f1(x)} cy={-1100} rx={40} ry={16} fill={c.glow("#fff4d8")} /><path d={`M${f1(x - 40)} -1100 L${f1(x - 160)} -40 H${f1(x + 160)} L${f1(x + 40)} -1100 Z`} fill={c.glow("#fff4d8")} opacity={0.12} /><path d={`M${f1(x - step * 0.35)} -60 V-640 A${f1(step * 0.35)} ${f1(step * 0.35)} 0 0 1 ${f1(x + step * 0.35)} -640 V-60 Z`} fill={c.c(shade(brick, -0.3))} {...ol(c, 0.7)} />{[...Array(3)].map((_, r) => [...Array(4)].map((_, k) => <circle key={`${r}${k}`} cx={f1(x - step * 0.24 + k * step * 0.16)} cy={-140 - r * 110} r={26} fill={c.c(pickOf(u, `g${i}${r}${k}`, ["#b87333", "#d4a017", "#a3202d", "#1d9ba6", "#e86a2a"]))} {...ol(c, 0.4)} />))}</g>; })}</g>; },
  },
  {
    id: "carpet_hang", cls: "I", layer: "mid", name: { en: "hanging carpets", bn: "ঝোলানো গালিচা" }, tags: ["bazaar", "ottoman", "safavid", "shop", "carpet"], size: [560, 560],
    says: "two or three patterned carpets hung over a rail: border, field and medallion in deep reds and blues",
    draw: (u, c) => <g><rect x={-280} y={-560} width={560} height={12} fill={c.c(c.pal.wood2)} />{[...Array(ri(u, "n", 2, 3))].map((_, i, a) => { const x = -280 + (i + 0.5) * (560 / a.length), cw = 520 / a.length - 20, field = pickOf(u, `f${i}`, ["#a3202d", "#1f3e7a", "#7a2a4a", "#1d6a6a"]), b = pickOf(u, `b${i}`, ["#d4a017", "#f2e8d0", "#1d9ba6"]); return <g key={i} transform={`translate(${f1(x)} -548)`}><rect x={f1(-cw / 2)} y={0} width={f1(cw)} height={460} fill={c.c(b)} {...ol(c, 0.7)} /><rect x={f1(-cw / 2 + 16)} y={16} width={f1(cw - 32)} height={428} fill={c.c(field)} /><path d={`M0 120 L${f1(cw * 0.3)} 230 L0 340 L${f1(-cw * 0.3)} 230 Z`} fill={c.c(b)} /><path d={[...Array(8)].map((_, k) => `M${f1(-cw / 2 + 8 + k * (cw - 16) / 7)} 460 v26`).join(" ")} stroke={c.c(b)} strokeWidth={4} /></g>; })}</g>,
  },
  {
    id: "lantern_brass", cls: "J", layer: "framers", name: { en: "hanging pierced lanterns", bn: "ঝোলানো লণ্ঠন" }, tags: ["bazaar", "ottoman", "safavid", "night", "light"], size: [1080, 400], strip: true,
    says: "a row of pierced brass lanterns hanging from the top of the frame, glowing and swaying a little",
    draw: (u, c) => { const w = u.w ?? 1080, n = ri(u, "n", 3, 5); return <g>{[...Array(n)].map((_, i) => { const x = -w / 2 + (i + 0.5) * (w / n), len = 120 + rv(u, `l${i}`) * 160, s = sway(c, u, 3, 0.4); return <g key={i} transform={`translate(${f1(x + s)} 0)`}><path d={`M0 0 V${f1(len)}`} stroke={c.c("#6a4a1a")} strokeWidth={4} /><g transform={`translate(0 ${f1(len)})`}><path d="M-34 0 L0 -20 L34 0 L28 70 L0 90 L-28 70 Z" fill={c.c("#b8862a")} {...ol(c, 0.7)} />{[...Array(6)].map((_, k) => <circle key={k} cx={-16 + (k % 3) * 16} cy={20 + Math.floor(k / 3) * 26} r={6} fill={c.glow(pickOf(u, `g${i}`, ["#ffd47a", "#ff9a5a", "#9ae0ff"]))} />)}<g transform="translate(0 40)">{halo(c, 110, "#ffd47a", c.L.lit ? 0.3 : 0.12)}</g></g></g>; })}</g>; },
  },
  {
    id: "house_eastasia", cls: "C", layer: "mid", name: { en: "wooden house with a curved tiled roof", bn: "বাঁকা টালির ছাদের কাঠের ঘর" }, tags: ["japan", "korea", "edo", "joseon", "village", "house"], size: [440, 400],
    says: "a wooden house under a grey tiled roof with up-curved eaves; `kind: edo` dark timber, paper screens and a doorway curtain; `kind: joseon` white walls, timber frame and a raised wooden porch",
    draw: (u, c) => { const kind = optS(u, "kind", rv(u, "k") < 0.5 ? "edo" : "joseon"), tile = "#5a5e66"; const joseon = kind === "joseon"; return <g>
      <rect x={-190} y={-220} width={380} height={220} fill={c.c(joseon ? "#f2eee4" : "#5a3a26")} {...ol(c)} />
      {joseon ? <path d="M-190 -220 V0 M190 -220 V0 M-60 -220 V0 M60 -220 V0 M-190 -110 H190" stroke={c.c("#7a4a2a")} strokeWidth={10} /> : [...Array(4)].map((_, i) => <g key={i}><rect x={-170 + i * 90} y={-200} width={70} height={150} fill={c.L.lit && rv(u, `s${i}`) < 0.6 ? c.glow("#ffe8b8") : c.c("#f4efe0")} {...ol(c, 0.5)} /><path d={`M${-135 + i * 90} -200 V-50 M${-170 + i * 90} -125 H${-100 + i * 90}`} stroke={c.c("#5a3a26")} strokeWidth={3} /></g>)}
      <path d="M-260 -210 Q-200 -230 -170 -300 H170 Q200 -230 260 -210 Q240 -250 250 -270 L170 -300 Q0 -320 -170 -300 L-250 -270 Q-240 -250 -260 -210 Z" fill={c.c(tile)} {...ol(c)} />
      <path d={[...Array(10)].map((_, i) => `M${-160 + i * 36} -300 v80`).join(" ")} stroke={c.c(shade(tile, -0.2))} strokeWidth={3} />
      {joseon ? <rect x={-210} y={-30} width={420} height={30} fill={c.c(c.pal.wood)} {...ol(c, 0.7)} /> : <path d="M-40 -200 h80 v70 h-80 Z" fill={c.c(pickOf(u, "n", ["#26417a", "#7a2a2a", "#2a5a4a"]))} />}
    </g>; },
  },
  {
    id: "lantern_string", cls: "J", layer: "framers", name: { en: "string of paper lanterns", bn: "কাগজের লণ্ঠনের মালা" }, tags: ["japan", "korea", "festival", "night", "light"], size: [1080, 300], strip: true,
    says: "a sagging line of round paper lanterns across the top of the frame, glowing at dusk",
    draw: (u, c) => { const w = (u.w ?? 1080) + 100, n = ri(u, "n", 6, 8), on = c.L.lit || c.L.dark > 0.25; return <g><path d={`M${-w / 2} 0 Q0 140 ${w / 2} 0`} stroke={c.c("#3a3a3a")} strokeWidth={3} fill="none" />{[...Array(n)].map((_, i) => { const t = (i + 0.5) / n, x = -w / 2 + t * w, y = 280 * t * (1 - t) + 30, col = pickOf(u, `c${i}`, ["#d9381e", "#f4efe0", "#f2b632"]); return <g key={i} transform={`translate(${f1(x)} ${f1(y)})`}><ellipse cx={0} cy={30} rx={34} ry={40} fill={on ? c.glow(col) : c.c(col)} {...ol(c, 0.6)} /><path d="M-34 30 H34 M-30 14 H30 M-30 46 H30" stroke={c.c(shade(col, -0.3))} strokeWidth={2} />{on ? <g transform="translate(0 30)">{halo(c, 70, col, 0.25)}</g> : null}</g>; })}</g>; },
  },
  {
    id: "onggi_jars", cls: "I", layer: "near", name: { en: "brown glazed storage jars", bn: "মাটির বড় জালা" }, tags: ["korea", "joseon", "village", "kitchen", "jar"], size: [360, 200],
    says: "a cluster of big brown glazed earthenware storage jars with lids, on a stone terrace",
    draw: (u, c) => <g><rect x={-180} y={-24} width={360} height={24} fill={c.c("#9a968e")} {...ol(c, 0.6)} />{[...Array(ri(u, "n", 3, 5))].map((_, i, a) => { const x = -140 + i * (280 / Math.max(1, a.length - 1)), s = 0.7 + rv(u, `s${i}`) * 0.4; return <g key={i} transform={`translate(${f1(x)} -24) scale(${f1(s)})`}><path d="M-44 0 Q-64 -70 -30 -120 H30 Q64 -70 44 0 Z" fill={c.c("#6a3a22")} {...ol(c, 0.7)} /><path d="M-34 -120 Q0 -140 34 -120 Z" fill={c.c("#5a3020")} {...ol(c, 0.6)} /><path d="M-30 -90 q14 -10 20 4" stroke={c.c("#c8a080")} strokeWidth={4} fill="none" opacity={0.6} /></g>; })}</g>,
  },
  {
    id: "western_front", cls: "C", layer: "mid", name: { en: "frontier false-front shop", bn: "সীমান্ত শহরের দোকান" }, tags: ["frontier", "west", "town", "shop"], size: [380, 520],
    says: "a wooden frontier-town shop with a tall square false front, a painted sign (STORE, HOTEL, BAKERY, POST), a porch on posts and a hitching rail",
    draw: (u, c) => { const wood = pickOf(u, "w", ["#a8744a", "#8a6a4a", "#b89a6a", "#7a8a8a"]), sign = pickOf(u, "s", ["STORE", "HOTEL", "BAKERY", "POST", "BARBER", "FEED"]); return <g>
      <rect x={-170} y={-480} width={340} height={480} fill={c.c(wood)} {...ol(c)} />{[...Array(9)].map((_, i) => <path key={i} d={`M-170 ${-450 + i * 50} H170`} stroke={c.c(shade(wood, -0.15))} strokeWidth={3} />)}
      <rect x={-140} y={-460} width={280} height={70} fill={c.c("#f2e8d0")} {...ol(c, 0.7)} />{label(0, -410, 46, sign, c.c("#5a2a1a"))}
      {pane(u, c, -130, -300, 90, 110, "a")}{pane(u, c, 40, -300, 90, 110, "b")}<rect x={-36} y={-170} width={72} height={170} fill={c.c(shade(wood, -0.35))} {...ol(c, 0.6)} />
      <path d="M-200 -190 H200 L190 -160 H-190 Z" fill={c.c(shade(wood, -0.2))} {...ol(c, 0.7)} />{[-180, 180].map((x) => <rect key={x} x={x - 6} y={-170} width={12} height={170} fill={c.c(shade(wood, -0.1))} />)}
      <path d="M-200 -70 H-120 M-196 -70 V0 M-124 -70 V0" stroke={c.c(c.pal.wood2)} strokeWidth={8} />
    </g>; },
  },
  {
    id: "cactus", cls: "G", layer: "near", name: { en: "desert cactus", bn: "ক্যাকটাস" }, tags: ["desert", "frontier", "west"], size: [200, 340],
    says: "a tall ribbed cactus with one or two upturned arms",
    draw: (u, c) => { const h = 220 + rv(u, "h") * 100, col = mix(c.pal.leaf, "#4a7a4a", 0.5); return <g fill={c.c(col)} {...ol(c, 0.7)}><rect x={-22} y={f1(-h)} width={44} height={f1(h)} rx={22} />{rv(u, "a") < 0.8 ? <path d={`M20 ${f1(-h * 0.45)} h40 q16 0 16 -16 v-70 a16 16 0 0 0 -32 0 v50 h-24 Z`} /> : null}{rv(u, "b") < 0.6 ? <path d={`M-20 ${f1(-h * 0.6)} h-36 q-16 0 -16 -16 v-50 a16 16 0 0 1 32 0 v34 h20 Z`} /> : null}</g>; },
  },
  {
    id: "deco_facade", cls: "C", layer: "mid", name: { en: "1920s stepped-top building", bn: "১৯২০-এর দশকের ভবন" }, tags: ["city", "1920s", "jazz", "deco", "old"], years: { from: 1915 }, size: [460, 940],
    says: "a tall building with a stepped (ziggurat) top, vertical piers, sunburst trim and a lit sign band (no real business names)",
    draw: (u, c) => { const stone = pickOf(u, "s", ["#d8ccb0", "#c8b8a0", "#b8c0c8"]), h = 760 + rv(u, "h") * 140; return <g>
      <rect x={-200} y={f1(-h)} width={400} height={f1(h)} fill={c.c(stone)} {...ol(c)} /><rect x={-150} y={f1(-h - 60)} width={300} height={60} fill={c.c(stone)} {...ol(c)} /><rect x={-90} y={f1(-h - 120)} width={180} height={60} fill={c.c(stone)} {...ol(c)} /><rect x={-10} y={f1(-h - 220)} width={20} height={100} fill={c.c("#8a8a8a")} />
      {[-120, -40, 40, 120].map((x) => <rect key={x} x={x - 8} y={f1(-h + 20)} width={16} height={f1(h - 160)} fill={c.c(shade(stone, -0.1))} />)}
      {[...Array(Math.floor((h - 200) / 90))].map((_, r) => [-80, 0, 80].map((x) => pane(u, c, x - 22, -h + 40 + r * 90, 44, 60, `w${r}${x}`)))}
      <rect x={-200} y={-140} width={400} height={44} fill={c.c("#1a1a22")} />{label(0, -108, 30, pickOf(u, "n", ["RADIO", "HOTEL", "CINEMA", "DINER", "BOOKS"]), c.L.lit ? c.glow("#ffe08a") : c.c("#d4a63a"))}
      <rect x={-40} y={-96} width={80} height={96} fill={c.c("#2a2a30")} {...ol(c, 0.6)} />
    </g>; },
  },
  {
    id: "skyline_deco", cls: "B", layer: "far", name: { en: "1920s–30s skyline (far)", bn: "পুরনো আকাশরেখা" }, tags: ["city", "1920s", "jazz", "old"], size: [1080, 640], strip: true,
    says: "stepped skyscrapers with spires and water tanks, lit windows at night",
    draw: (u, c) => { const w = u.w ?? 1080, col = c.c(mix(c.pal.farB, "#6a6a7a", 0.3)), n = 9; return <g fill={col}>{[...Array(n)].map((_, i) => { const x = -w / 2 + (i + 0.5) * (w / n) + (rv(u, `x${i}`) - 0.5) * 40, h = 180 + rv(u, `h${i}`) * 360, bw = 60 + rv(u, `w${i}`) * 50, spire = rv(u, `s${i}`) < 0.3; return <g key={i}><rect x={f1(x - bw / 2)} y={f1(-h)} width={f1(bw)} height={f1(h)} /><rect x={f1(x - bw * 0.35)} y={f1(-h - 40)} width={f1(bw * 0.7)} height={40} />{spire ? <path d={`M${f1(x - 10)} ${f1(-h - 40)} L${f1(x)} ${f1(-h - 160)} L${f1(x + 10)} ${f1(-h - 40)} Z`} /> : null}{c.L.lit ? [...Array(4)].map((_, k) => rv(u, `l${i}${k}`) < 0.5 ? <rect key={k} x={f1(x - bw / 3 + (k % 2) * bw / 3)} y={f1(-h + 30 + k * 40)} width={10} height={14} fill={c.glow("#ffd98a")} /> : null) : null}</g>; })}</g>; },
  },
  {
    id: "old_car", cls: "I", layer: "near", name: { en: "period car", bn: "পুরনো গাড়ি" }, tags: ["city", "street", "1920s", "1970s", "car"], years: { from: 1905 }, size: [460, 220],
    says: "a generic period car, by year: a boxy upright car with running boards (to 1945), a long rounded sedan (1946–1985), a compact hatchback after; never a real make",
    draw: (u, c) => { const y = c.mods.year, col = pickOf(u, "c", ["#2a2a30", "#7a2a2a", "#2a5a4a", "#d8c8a0", "#3a5a8a"]); const wheel = (x: number) => <g key={x}><circle cx={x} cy={-40} r={40} fill={c.c("#1a1a1e")} {...ol(c, 0.7)} /><circle cx={x} cy={-40} r={16} fill={c.c("#b8b8b8")} /></g>; return <g>
      {y < 1946 ? <g><rect x={-200} y={-140} width={400} height={70} rx={10} fill={c.c(col)} {...ol(c)} /><rect x={-120} y={-230} width={200} height={100} fill={c.c(col)} {...ol(c)} />{pane(u, c, -104, -216, 80, 60, "a", "#ffe8b0")}{pane(u, c, -10, -216, 76, 60, "b", "#ffe8b0")}<rect x={-220} y={-80} width={440} height={12} fill={c.c("#3a3a3a")} /></g>
        : y < 1986 ? <g><path d="M-220 -70 V-130 Q-200 -150 -120 -150 L-60 -210 H90 L150 -150 Q220 -150 230 -120 V-70 Z" fill={c.c(col)} {...ol(c)} />{pane(u, c, -50, -196, 60, 44, "a", "#ffe8b0")}{pane(u, c, 20, -196, 60, 44, "b", "#ffe8b0")}<rect x={-230} y={-80} width={470} height={10} fill={c.c("#c8c8c8")} /></g>
        : <g><path d="M-180 -70 V-140 L-90 -210 H110 L170 -140 V-70 Z" fill={c.c(col)} {...ol(c)} />{pane(u, c, -70, -196, 80, 50, "a", "#ffe8b0")}{pane(u, c, 20, -196, 80, 50, "b", "#ffe8b0")}</g>}
      {[-130, 140].map(wheel)}
    </g>; },
  },
  {
    id: "phone_booth", cls: "I", layer: "near", name: { en: "street phone booth", bn: "টেলিফোন বুথ" }, tags: ["city", "street", "1970s", "phone"], years: { from: 1920, to: 2005 }, size: [160, 420],
    says: "a glass-and-metal phone booth with a light on top (no telecom logo)",
    draw: (u, c) => { const col = pickOf(u, "c", ["#c8283a", "#2a5a8a", "#2a6a4a", "#d8a030"]); return <g><rect x={-70} y={-400} width={140} height={400} fill={c.c(col)} {...ol(c)} />{[0, 1, 2].map((r) => <rect key={r} x={-56} y={-360 + r * 110} width={112} height={96} fill={c.c(mix("#a8c8d8", c.L.top, 0.3))} opacity={0.8} />)}<rect x={-60} y={-430} width={120} height={30} fill={c.c(shade(col, -0.2))} {...ol(c, 0.7)} />{c.L.lit ? <g transform="translate(0 -415)">{halo(c, 60, "#fff4d0", 0.3)}</g> : null}</g>; },
  },
  {
    id: "holo_sign", cls: "J", layer: "mid", name: { en: "hologram sign", bn: "হলোগ্রাম সাইন" }, tags: ["future", "cyberpunk", "city", "neon", "light"], years: { from: 2035 }, size: [300, 360],
    says: "a floating translucent hologram panel (a shape, arrows, a few letters, never a brand) that flickers",
    draw: (u, c) => { const col = pickOf(u, "c", ["#2ef2ff", "#ff3ad8", "#9aff5a"]), fl = 0.65 + 0.35 * Math.abs(Math.sin(c.frame / 4 + u.v * 30)), bob = Math.sin(c.frame / 20 + u.v * 10) * 8; return <g transform={`translate(0 ${f1(bob)})`} opacity={fl}><rect x={-5} y={-120} width={10} height={120} fill={c.c("#3a3e48")} /><path d="M-130 -330 H130 V-150 H-130 Z" fill={c.glow(col)} opacity={0.22} stroke={c.glow(col)} strokeWidth={4} />{label(0, -260, 54, pickOf(u, "w", ["OPEN 24", "NOODLE", "ROBOTS", "SKY BUS", "চা ২৪/৭"]), c.glow(col))}<path d="M-90 -200 H90" stroke={c.glow(col)} strokeWidth={6} strokeDasharray="18 12" /></g>; },
  },
  {
    id: "wall_scifi", cls: "E", layer: "far", name: { en: "space-station panel wall", bn: "মহাকাশ স্টেশনের দেয়াল" }, tags: ["space", "future", "station", "ship"], size: [1080, 1240], strip: true,
    says: "a curved panelled wall with light strips, vents and a hatch number",
    draw: (u, c) => { const w = (u.w ?? 1080) + 300, col = pickOf(u, "c", ["#d8dde4", "#c8ccd8", "#3a4050"]), glow = pickOf(u, "g", ["#5ae0ff", "#ffb85a", "#9aff9a"]); return <g>{wallRect(u, c, col)}{[...Array(Math.ceil(w / 220))].map((_, i) => <rect key={i} x={-w / 2 + i * 220 + 10} y={-1180} width={200} height={1120} rx={24} fill={c.c(shade(col, -0.06))} {...ol(c, 0.5)} />)}<rect x={-w / 2} y={-920} width={w} height={14} fill={c.glow(glow)} opacity={0.8} /><rect x={-w / 2} y={-160} width={w} height={10} fill={c.glow(glow)} opacity={0.6} />{[...Array(3)].map((_, i) => <g key={i} transform={`translate(${-360 + i * 360} -1060)`}>{[...Array(5)].map((_, k) => <rect key={k} x={-60} y={k * 18} width={120} height={8} rx={4} fill={c.c(shade(col, -0.3))} />)}</g>)}{label(-w / 2 + 160, -980, 48, `D-${ri(u, "d", 1, 9)}${ri(u, "e", 0, 9)}`, c.c(shade(col, -0.45)))}</g>; },
  },
  {
    id: "station_window", cls: "F", layer: "mid", name: { en: "space-station window on a planet", bn: "গ্রহ দেখা জানালা" }, tags: ["space", "future", "station", "window", "stars"], size: [900, 560],
    says: "a wide rounded viewport onto black space: drifting stars and the curve of a planet (blue, rust or banded by seed)",
    draw: (u, c) => { const id = `${c.uid}sw${Math.round(u.v * 1e6)}${Math.round(u.x)}`, planet = pickOf(u, "p", ["#3a7ad8", "#c8643a", "#d8b878", "#6a5ad8"]), drift = (c.frame * 0.4) % 900; return <g transform="translate(0 -40)"><defs><clipPath id={id}><rect x={-420} y={-500} width={840} height={460} rx={110} /></clipPath></defs><rect x={-450} y={-530} width={900} height={520} rx={130} fill={c.c("#8a909c")} {...ol(c)} /><g clipPath={`url(#${id})`}><rect x={-420} y={-500} width={840} height={460} fill="#05060c" />{[...Array(40)].map((_, i) => { const x = ((rv(u, `sx${i}`) * 900 - drift + 900) % 900) - 450; return <circle key={i} cx={f1(x)} cy={f1(-490 + rv(u, `sy${i}`) * 440)} r={f1(1.5 + rv(u, `sr${i}`) * 2.5)} fill="#ffffff" opacity={0.5 + rv(u, `so${i}`) * 0.5} />; })}<circle cx={f1((rv(u, "px") - 0.5) * 300)} cy={260} r={380} fill={planet} /><circle cx={f1((rv(u, "px") - 0.5) * 300 - 60)} cy={240} r={380} fill="#ffffff" opacity={0.12} /></g><rect x={-6} y={-500} width={12} height={460} fill={c.c("#8a909c")} /></g>; },
  },
  {
    id: "console_bank", cls: "H", layer: "mid", name: { en: "control consoles", bn: "নিয়ন্ত্রণ কনসোল" }, tags: ["space", "future", "station", "control", "lab"], size: [900, 320], strip: true,
    says: "a row of sloped control consoles with screens, buttons that blink and a seat rail",
    draw: (u, c) => { const w = u.w ?? 900, n = ri(u, "n", 3, 4), step = w / n, body = pickOf(u, "b", ["#c8ccd8", "#4a5060"]); return <g>{[...Array(n)].map((_, i) => { const x = -w / 2 + (i + 0.5) * step, scr = pickOf(u, `s${i}`, ["#5ae0ff", "#9aff9a", "#ffb85a"]); return <g key={i} transform={`translate(${f1(x)} 0)`}><path d={`M${f1(-step * 0.45)} 0 V-150 L${f1(-step * 0.38)} -230 H${f1(step * 0.38)} L${f1(step * 0.45)} -150 V0 Z`} fill={c.c(body)} {...ol(c)} /><rect x={f1(-step * 0.3)} y={-222} width={f1(step * 0.6)} height={64} fill={c.glow(scr)} opacity={0.85} /><path d={`M${f1(-step * 0.24)} -200 h${f1(step * 0.2)} M${f1(-step * 0.24)} -180 h${f1(step * 0.35)}`} stroke="#0a1a22" strokeWidth={5} opacity={0.5} />{[...Array(6)].map((_, k) => <circle key={k} cx={f1(-step * 0.3 + k * step * 0.12)} cy={-120} r={9} fill={Math.sin(c.frame / 6 + k * 1.7 + i) > 0.3 ? c.glow(pickOf(u, `k${i}${k}`, ["#ff4a4a", "#4aff8a", "#ffd84a"])) : c.c("#5a5e66")} />)}</g>; })}</g>; },
  },
];

/** a seeded yes for the line houses' clothesline (kept here so the drawing above stays short) */
function i0(u: PartUse): boolean { return rv(u, "line") < 0.6; }
