import React from "react";
import { FONT_STACK } from "../../fonts";
import { mix, shade } from "../light";
import { f1, ol, optS, pickOf, poly, ri, rv, words, type Ctx, type PartDef } from "./kit";
import type { PartUse } from "../types";

/**
 * Class C: buildings for the mid layer. Each is a kit of a body, a roof, openings and attachments chosen by seed
 * (how many floors, which windows are lit, whether a balcony has washing), coloured from the place's palette and
 * aged by the condition (worn and abandoned places peel and crack). Windows light up when it is dark.
 */

const worn = (c: Ctx) => ["worn", "abandoned", "ruined", "burnt"].includes(c.mods.condition);
/** a window that lights at night (seeded per window), with an iron grille, Bangla style */
function win(u: PartUse, c: Ctx, x: number, y: number, w: number, h: number, key: string, grille = true, arch = false): React.ReactNode {
  const lit = c.L.lit && rv(u, `lit${key}`) < (c.mods.condition === "abandoned" || c.mods.condition === "ruined" ? 0.05 : 0.6);
  const glass = lit ? c.glow("#ffd47a") : c.c(mix("#3a4a66", c.L.top, 0.35));
  const top = arch ? `M${f1(x)} ${f1(y + w / 2)} A${f1(w / 2)} ${f1(w / 2)} 0 0 1 ${f1(x + w)} ${f1(y + w / 2)} V${f1(y + h)} H${f1(x)} Z` : undefined;
  return (
    <g key={key}>
      {top ? <path d={top} fill={glass} {...ol(c, 0.7)} /> : <rect x={f1(x)} y={f1(y)} width={f1(w)} height={f1(h)} fill={glass} {...ol(c, 0.7)} />}
      {grille ? <path d={[...Array(Math.max(1, Math.floor(w / 16)))].map((_, i) => `M${f1(x + (i + 1) * (w / (Math.floor(w / 16) + 1)))} ${f1(y + (arch ? w * 0.3 : 0))} V${f1(y + h)}`).join(" ") + ` M${f1(x)} ${f1(y + h * 0.5)} H${f1(x + w)}`} stroke={c.c("#2a2a30")} strokeWidth={2.5} /> : null}
    </g>
  );
}
/** cracks and stains on old walls */
const cracks = (u: PartUse, c: Ctx, w: number, h: number) => !worn(c) ? null : (
  <g stroke={c.c("#3a2e28")} strokeWidth={2.5} fill="none" opacity={0.6}>
    {[0, 1, 2].map((i) => { const x = (rv(u, `cx${i}`) - 0.5) * w * 0.8, y = -rv(u, `cy${i}`) * h * 0.8 - 20; return <path key={i} d={`M${f1(x)} ${f1(y)} l12 18 l-6 14 l14 20`} />; })}
    <path d={`M${f1(-w / 2)} -12 H${f1(w / 2)}`} stroke={c.c("#5a4a3a")} strokeWidth={10} opacity={0.4} />
  </g>
);
/** a corrugated tin roof seen from the front: a trapezoid with ribbing; rust when worn */
function tinRoof(c: Ctx, w: number, y: number, h: number, over = 30) {
  const col = worn(c) ? mix(c.pal.roofTin, "#a0522d", 0.45) : c.pal.roofTin;
  return (
    <g>
      <path d={poly([[-w / 2 - over, y], [-w / 2 + 40, y - h], [w / 2 - 40, y - h], [w / 2 + over, y]])} fill={c.c(col)} {...ol(c)} />
      <path d={[...Array(Math.floor(w / 26))].map((_, i) => { const t = (i + 0.5) / Math.floor(w / 26); return `M${f1(-w / 2 - over + t * (w + over * 2))} ${f1(y)} L${f1(-w / 2 + 40 + t * (w - 80))} ${f1(y - h)}`; }).join(" ")} stroke={c.c(shade(col, -0.18))} strokeWidth={3} />
    </g>
  );
}
/** a thatched roof: a straw mound with combed strokes */
function thatch(u: PartUse, c: Ctx, w: number, y: number, h: number) {
  return (
    <g>
      <path d={`M${f1(-w / 2 - 34)} ${f1(y + 8)} Q${f1(-w / 2)} ${f1(y - h * 0.9)} 0 ${f1(y - h)} Q${f1(w / 2)} ${f1(y - h * 0.9)} ${f1(w / 2 + 34)} ${f1(y + 8)} Z`} fill={c.c(c.pal.thatch)} {...ol(c)} />
      <path d={[...Array(12)].map((_, i) => { const x = -w / 2 + (i + 0.5) * (w / 12); return `M${f1(x)} ${f1(y + 4)} q${f1((rv(u, `th${i}`) - 0.5) * 10)} -24 ${f1(x * -0.05)} -40`; }).join(" ")} stroke={c.c(shade(c.pal.thatch, -0.22))} strokeWidth={3} fill="none" />
    </g>
  );
}
const door = (c: Ctx, x: number, w: number, h: number, col: string) => <g><rect x={f1(x - w / 2)} y={f1(-h)} width={f1(w)} height={f1(h)} fill={c.c(col)} {...ol(c, 0.8)} /><path d={`M${f1(x)} ${f1(-h)} V0`} stroke={c.c(shade(col, -0.25))} strokeWidth={3} /></g>;
/** a signboard with words (never a brand): painted Bangla lettering on a coloured board */
export function signBoard(c: Ctx, x: number, y: number, w: number, h: number, text: string, bg: string, fg = "#ffffff", key = "sg") {
  return (
    <g key={key}>
      <rect x={f1(x - w / 2)} y={f1(y - h / 2)} width={f1(w)} height={f1(h)} rx={6} fill={c.c(bg)} {...ol(c, 0.8)} />
      <text x={f1(x)} y={f1(y + h * 0.22)} fontFamily={FONT_STACK} fontWeight={800} fontSize={f1(Math.min(h * 0.62, (w / Math.max(2, text.length)) * 1.5))} textAnchor="middle" fill={c.c(fg)}>{text}</text>
    </g>
  );
}
const SHOP_WORDS: [string, string][] = [["মুদি দোকান", "GROCERY"], ["চা", "TEA"], ["হোটেল", "HOTEL"], ["ফার্মেসি", "PHARMACY"], ["টেইলার্স", "TAILOR"], ["স্টোর", "STORE"], ["সেলুন", "SALON"], ["মিষ্টি", "SWEETS"], ["বই ঘর", "BOOKS"], ["ফ্লেক্সি", "MOBILE"]];

export const BUILT_PARTS: PartDef[] = [
  {
    id: "house_tin", cls: "C", layer: "mid", name: { en: "tin-roof house (chouchala)", bn: "টিনের ঘর" }, tags: ["village", "home", "tin"], years: { from: 1930 }, swap: "house_thatch", size: [420, 400],
    says: "a village house with mud or plaster walls and a four-sided corrugated tin roof",
    draw: (u, c) => {
      const w = 360 + rv(u, "w") * 80, wall = c.mods.wealth === "poor" ? c.pal.mud : pickOf(u, "wall", [c.pal.mud, c.pal.plaster[0], c.pal.plaster[1]]);
      return <g><rect x={-w / 2} y={-210} width={w} height={210} fill={c.c(wall)} {...ol(c)} />{cracks(u, c, w, 210)}{door(c, -w * 0.18, 70, 150, c.pal.wood)}{win(u, c, w * 0.12, -160, 70, 66, "w1")}{tinRoof(c, w, -206, 150)}<rect x={-w / 2 - 6} y={-14} width={w + 12} height={14} fill={c.c(shade(c.pal.mud, -0.2))} /></g>;
    },
  },
  {
    id: "house_thatch", cls: "C", layer: "mid", name: { en: "mud house with thatch", bn: "খড়ের ঘর" }, tags: ["village", "home", "thatch", "old"], size: [400, 380],
    says: "a mud-walled house under a thatched straw roof (every era; the only roof before tin)",
    draw: (u, c) => { const w = 330 + rv(u, "w") * 70; return <g><rect x={-w / 2} y={-190} width={w} height={190} fill={c.c(c.pal.mud)} {...ol(c)} /><path d={`M${-w / 2} -40 H${w / 2}`} stroke={c.c(shade(c.pal.mud, -0.15))} strokeWidth={8} />{cracks(u, c, w, 190)}{door(c, w * 0.15, 66, 140, c.pal.wood2)}{thatch(u, c, w, -186, 170)}</g>; },
  },
  {
    id: "house_beda", cls: "C", layer: "mid", name: { en: "bamboo-mat house", bn: "বেড়ার ঘর" }, tags: ["village", "home", "bamboo", "poor"], size: [380, 360],
    says: "a house with woven bamboo-mat (beda) walls on a low plinth",
    draw: (u, c) => {
      const w = 320 + rv(u, "w") * 60, mat = mix(c.pal.thatch, "#c8a66a", 0.4);
      return <g><rect x={-w / 2} y={-190} width={w} height={190} fill={c.c(mat)} {...ol(c)} /><path d={[...Array(14)].map((_, i) => `M${f1(-w / 2 + i * (w / 14))} -190 l${f1(w / 14)} 190`).join(" ") + [...Array(14)].map((_, i) => ` M${f1(-w / 2 + (i + 1) * (w / 14))} -190 l${f1(-w / 14)} 190`).join("")} stroke={c.c(shade(mat, -0.2))} strokeWidth={2.5} />{door(c, 0, 66, 140, shade(mat, -0.3))}{rv(u, "r") < 0.5 && c.mods.year >= 1930 ? tinRoof(c, w, -186, 130) : thatch(u, c, w, -186, 150)}</g>;
    },
  },
  {
    id: "cowshed", cls: "C", layer: "mid", name: { en: "cowshed", bn: "গোয়ালঘর" }, tags: ["village", "farm", "animals"], size: [340, 260],
    says: "an open cowshed on bamboo posts, a cow's head showing",
    draw: (u, c) => <g><path d="M-170 -170 L170 -170 L150 -230 L-150 -230 Z" fill={c.c(c.mods.year >= 1930 ? c.pal.roofTin : c.pal.thatch)} {...ol(c)} />{[-150, -50, 50, 150].map((x) => <rect key={x} x={x - 6} y={-170} width={12} height={170} fill={c.c(c.pal.wood)} {...ol(c, 0.6)} />)}<rect x={-150} y={-60} width={300} height={60} fill={c.c(shade(c.pal.mud, -0.1))} {...ol(c, 0.6)} /><g transform="translate(-40 -70)"><ellipse cx={0} cy={0} rx={48} ry={34} fill={c.c(pickOf(u, "cow", ["#f1ece0", "#8a5a3a", "#3a2a24"]))} {...ol(c, 0.7)} /><path d="M-40 -26 l-16 -14 M40 -26 l16 -14" stroke={c.c("#e8d8b0")} strokeWidth={8} strokeLinecap="round" /></g></g>,
  },
  {
    id: "haystack", cls: "C", layer: "mid", name: { en: "haystack", bn: "খড়ের গাদা" }, tags: ["village", "farm", "harvest"], size: [200, 260],
    says: "a round haystack built around a bamboo pole",
    draw: (u, c) => <g><path d="M-100 0 Q-110 -150 0 -220 Q110 -150 100 0 Z" fill={c.c(c.pal.thatch)} {...ol(c)} /><path d="M-70 -60 q70 -20 140 0 M-80 -120 q80 -24 160 0 M-50 -170 q50 -16 100 0" stroke={c.c(shade(c.pal.thatch, -0.2))} strokeWidth={4} fill="none" /><rect x={-4} y={-270} width={8} height={56} fill={c.c(c.pal.wood)} /></g>,
  },
  {
    id: "apartment", cls: "C", layer: "mid", name: { en: "city apartment block", bn: "এপার্টমেন্ট" }, tags: ["city", "dhaka", "home", "modern"], years: { from: 1960 }, swap: "old_facade", size: [400, 900],
    says: "a city block: a shop on the ground floor and 3–6 floors of grilled windows and balconies with washing",
    draw: (u, c) => {
      const w = 340 + rv(u, "w") * 80, floors = ri(u, "f", 3, 6), fh = 130, body = pickOf(u, "col", c.pal.plaster), H = 170 + floors * fh;
      const sw = SHOP_WORDS[ri(u, "sw", 0, SHOP_WORDS.length - 1)];
      return (
        <g>
          <rect x={-w / 2} y={-H} width={w} height={H} fill={c.c(body)} {...ol(c)} />
          {cracks(u, c, w, H)}
          {[...Array(floors)].map((_, f) => { const y = -170 - (f + 1) * fh; const bal = rv(u, `b${f}`) < 0.5; return <g key={f}>{win(u, c, -w / 2 + 30, y + 26, 90, 80, `a${f}`)}{win(u, c, w / 2 - 120, y + 26, 90, 80, `b${f}`)}{bal ? <g><rect x={-60} y={y + 70} width={120} height={46} fill={c.c(shade(body, -0.12))} {...ol(c, 0.7)} /><path d={`M-60 ${y + 82} H60`} stroke={c.c("#2a2a30")} strokeWidth={2} />{rv(u, `l${f}`) < 0.6 ? [0, 1, 2].map((k) => <rect key={k} x={-50 + k * 36} y={y + 50} width={26} height={30} fill={c.c(pickOf(u, `cl${f}${k}`, c.pal.cloth))} />) : null}</g> : win(u, c, -40, y + 26, 80, 80, `c${f}`)}</g>; })}
          <rect x={-w / 2} y={-170} width={w} height={170} fill={c.c(shade(body, -0.2))} {...ol(c)} />
          <rect x={-w / 2 + 20} y={-130} width={w - 40} height={130} fill={c.c(c.L.lit ? "#f0d090" : "#9aa0a8")} {...ol(c, 0.7)} />
          {c.L.lit ? null : <path d={[...Array(12)].map((_, i) => `M${f1(-w / 2 + 20)} ${f1(-124 + i * 10.5)} H${f1(w / 2 - 20)}`).join(" ")} stroke={c.c("#7a8088")} strokeWidth={2} />}
          {signBoard(c, 0, -150, w - 60, 40, words(c, sw[0], sw[1]), pickOf(u, "sg", c.pal.sign))}
        </g>
      );
    },
  },
  {
    id: "old_facade", cls: "C", layer: "mid", name: { en: "old town facade", bn: "পুরনো দালান" }, tags: ["old_dhaka", "town", "home", "history"], size: [280, 760],
    says: "a narrow old building, 3–4 floors, arched windows, iron balcony, peeling paint",
    draw: (u, c) => {
      const w = 240 + rv(u, "w") * 60, floors = ri(u, "f", 3, 4), fh = 150, body = pickOf(u, "col", [c.pal.plaster[2] ?? "#d8b48a", "#c9a07a", "#b9c8b0", "#d6c08a"]), H = 120 + floors * fh;
      return (
        <g>
          <rect x={-w / 2} y={-H} width={w} height={H} fill={c.c(body)} {...ol(c)} />
          <rect x={-w / 2 - 10} y={-H - 18} width={w + 20} height={22} fill={c.c(shade(body, -0.15))} {...ol(c, 0.7)} />
          {[...Array(floors)].map((_, f) => { const y = -120 - (f + 1) * fh; return <g key={f}>{win(u, c, -w / 2 + 26, y + 30, 70, 100, `a${f}`, true, true)}{win(u, c, w / 2 - 96, y + 30, 70, 100, `b${f}`, true, true)}{f === 0 ? <path d={`M${-w / 2 + 10} ${y + 130} H${w / 2 - 10} M${-w / 2 + 10} ${y + 104} H${w / 2 - 10}` + [...Array(10)].map((_, k) => ` M${f1(-w / 2 + 10 + k * ((w - 20) / 9))} ${y + 104} V${y + 130}`).join("")} stroke={c.c("#2a2a30")} strokeWidth={3} /> : null}</g>; })}
          {worn(c) || rv(u, "peel") < 0.5 ? [0, 1, 2].map((i) => <path key={i} d={`M${f1((rv(u, `px${i}`) - 0.5) * w * 0.7)} ${f1(-rv(u, `py${i}`) * H * 0.8 - 40)} q20 -10 34 6 q-4 22 -30 18 Z`} fill={c.c(shade(body, -0.25))} />) : null}
          <rect x={-w / 2 + 16} y={-120} width={w - 32} height={120} fill={c.c("#8a9098")} {...ol(c, 0.7)} />
          {signBoard(c, 0, -134, w - 30, 34, words(c, SHOP_WORDS[ri(u, "s", 0, 9)][0], SHOP_WORDS[ri(u, "s", 0, 9)][1]), pickOf(u, "sg", c.pal.sign))}
        </g>
      );
    },
  },
  {
    id: "shop_row", cls: "C", layer: "mid", name: { en: "row of shop shutters", bn: "দোকানের সারি" }, tags: ["street", "market", "shop"], years: { from: 1900 }, size: [600, 320],
    says: "a row of small shops with rolling shutters half up and hand-painted Bangla signboards",
    draw: (u, c) => {
      const n = ri(u, "n", 2, 3), sw = 190;
      return <g>{[...Array(n)].map((_, i) => { const x = (i - (n - 1) / 2) * (sw + 8), up = rv(u, `u${i}`), s = SHOP_WORDS[ri(u, `s${i}`, 0, 9)]; return <g key={i} transform={`translate(${x} 0)`}><rect x={-sw / 2} y={-300} width={sw} height={300} fill={c.c(pickOf(u, `b${i}`, c.pal.plaster))} {...ol(c)} /><rect x={-sw / 2 + 10} y={-230} width={sw - 20} height={230} fill={c.c(c.L.lit && up > 0.3 ? "#f2d79a" : "#4a3a30")} {...ol(c, 0.7)} /><rect x={-sw / 2 + 10} y={-230} width={sw - 20} height={f1(230 * (1 - up) + 20)} fill={c.c("#9aa2aa")} {...ol(c, 0.7)} /><path d={[...Array(8)].map((_, k) => `M${-sw / 2 + 10} ${f1(-222 + k * ((230 * (1 - up)) / 8))} H${sw / 2 - 10}`).join(" ")} stroke={c.c("#7a828a")} strokeWidth={2} />{signBoard(c, 0, -264, sw - 20, 46, words(c, s[0], s[1]), pickOf(u, `sg${i}`, c.pal.sign), "#ffffff", `sg${i}`)}</g>; })}</g>;
    },
  },
  {
    id: "stall_tarp", cls: "C", layer: "mid", name: { en: "bazaar stall", bn: "বাজারের দোকান" }, tags: ["market", "bazaar", "haat"], size: [320, 320],
    says: "a bamboo stall under a coloured tarp with heaps of vegetables or fish on the table",
    draw: (u, c) => {
      const tarp = pickOf(u, "t", ["#2f6fb8", "#e0732e", "#d8383a", "#3aa060", "#e6b52e"]);
      const heap = pickOf(u, "h", [["#d8383a", "#e86a3a"], ["#5aa040", "#8ac04a"], ["#c8a060", "#e8c890"], ["#9ab0c0", "#c8d8e0"], ["#8a4aa0", "#b06ac0"]]);
      const bulb = c.L.lit;
      return <g><path d="M-170 -250 L170 -250 L150 -300 L-150 -300 Z" fill={c.c(tarp)} {...ol(c)} /><path d="M-170 -250 q42 26 85 0 q42 26 85 0 q42 26 85 0 q42 26 85 0" fill={c.c(tarp)} {...ol(c, 0.6)} />{[-150, 150].map((x) => <rect key={x} x={x - 5} y={-260} width={10} height={260} fill={c.c(c.pal.wood)} />)}<rect x={-150} y={-100} width={300} height={22} fill={c.c(c.pal.wood)} {...ol(c, 0.7)} /><rect x={-140} y={-78} width={10} height={78} fill={c.c(c.pal.wood2)} /><rect x={130} y={-78} width={10} height={78} fill={c.c(c.pal.wood2)} />{[...Array(5)].map((_, i) => <ellipse key={i} cx={-100 + i * 50} cy={-112} rx={30} ry={22} fill={c.c(heap[i % 2])} {...ol(c, 0.5)} />)}{bulb ? <g><path d="M0 -250 v30" stroke="#222" strokeWidth={2} /><circle cx={0} cy={-212} r={46} fill={c.glow("#ffd77a")} opacity={0.3} /><circle cx={0} cy={-212} r={12} fill={c.glow("#fff2b0")} /></g> : null}</g>;
    },
  },
  {
    id: "tea_stall_front", cls: "C", layer: "mid", name: { en: "tea stall (tong)", bn: "চায়ের দোকান" }, tags: ["tea", "street", "village", "food"], size: [300, 330],
    says: "a tiny tea stall: a tin box shop, awning, kettle on the stove, jars of biscuits, hanging buns",
    draw: (u, c) => <g><rect x={-140} y={-280} width={280} height={280} fill={c.c(pickOf(u, "b", ["#2f8f6a", "#3a6fb0", "#b8432f", "#c99a3a"]))} {...ol(c)} /><path d="M-170 -280 L170 -280 L150 -320 L-150 -320 Z" fill={c.c(c.pal.roofTin)} {...ol(c)} /><rect x={-120} y={-230} width={240} height={130} fill={c.c(c.L.lit ? "#f2d79a" : "#5a4636")} {...ol(c, 0.7)} />{[0, 1, 2].map((i) => <g key={i}><rect x={-100 + i * 70} y={-170} width={46} height={60} rx={8} fill={c.c("#dfeff4")} opacity={0.9} {...ol(c, 0.5)} /><rect x={-96 + i * 70} y={-150} width={38} height={36} fill={c.c(["#e8b040", "#d86a3a", "#c8c060"][i])} /></g>)}{[0, 1, 2, 3].map((i) => <ellipse key={i} cx={-90 + i * 60} cy={-212} rx={18} ry={12} fill={c.c("#e0a85a")} {...ol(c, 0.5)} />)}<rect x={-150} y={-100} width={300} height={24} fill={c.c(c.pal.wood)} {...ol(c, 0.7)} /><g transform="translate(90 -100)"><path d="M-30 0 Q-34 -40 0 -44 Q34 -40 30 0 Z" fill={c.c("#b8bcc4")} {...ol(c, 0.6)} /><path d="M28 -24 q20 -6 26 -24" stroke={c.c("#b8bcc4")} strokeWidth={6} fill="none" /></g>{signBoard(c, 0, -300, 200, 34, words(c, "চা", "TEA"), "#f4e04a", "#b8232f")}</g>,
  },
  {
    id: "school_block", cls: "C", layer: "mid", name: { en: "school building", bn: "স্কুল ভবন" }, tags: ["school", "education", "village", "town"], years: { from: 1880 }, size: [760, 420],
    says: "a single-storey school with a pillared veranda and a flag pole",
    draw: (u, c) => {
      const w = 720, body = pickOf(u, "c", ["#e8d8a8", "#f0c8a0", "#d8e0c8"]), flag = c.mods.culture === "global" ? ["#3a6fb0", "#ffffff"] : ["#1e7a4a", "#d8283a"];
      return (
        <g>
          <rect x={-w / 2} y={-260} width={w} height={260} fill={c.c(body)} {...ol(c)} />
          <rect x={-w / 2 - 20} y={-290} width={w + 40} height={34} fill={c.c(shade(c.pal.brick, 0.1))} {...ol(c)} />
          <rect x={-w / 2} y={-220} width={w} height={220} fill={c.c(shade(body, -0.25))} />
          {[...Array(6)].map((_, i) => <g key={i}>{win(u, c, -w / 2 + 40 + i * 116, -190, 64, 90, `w${i}`)}<rect x={-w / 2 + 6 + i * 116} y={-256} width={20} height={256} fill={c.c(body)} {...ol(c, 0.6)} /></g>)}
          <rect x={-w / 2 - 10} y={-20} width={w + 20} height={20} fill={c.c("#b8b0a0")} {...ol(c, 0.6)} />
          {signBoard(c, 0, -273, 300, 30, words(c, "সরকারি প্রাথমিক বিদ্যালয়", "PRIMARY SCHOOL"), "#ffffff", "#1d1b2e")}
          <g transform={`translate(${w / 2 + 70} 0)`}><rect x={-4} y={-420} width={8} height={420} fill={c.c("#9aa0a8")} /><g transform={`translate(4 -414) skewY(${f1(Math.sin(c.frame / 10) * 4)})`}><rect width={110} height={66} fill={c.c(flag[0])} {...ol(c, 0.6)} /><circle cx={50} cy={33} r={20} fill={c.c(flag[1])} /></g></g>
        </g>
      );
    },
  },
  {
    id: "mosque", cls: "C", layer: "mid", name: { en: "mosque", bn: "মসজিদ" }, tags: ["mosque", "religious", "village", "city"], size: [600, 640],
    says: "a mosque front: a dome, arched doorways and a minaret (a place only; never comic or horror action)",
    draw: (u, c) => {
      const body = pickOf(u, "c", ["#f2efe6", "#e8e2d0", "#dfe8e0"]), dome = pickOf(u, "d", ["#3a9a6a", "#e8e2d0", "#c8a040"]);
      return <g><rect x={-240} y={-280} width={480} height={280} fill={c.c(body)} {...ol(c)} /><path d="M-150 -280 Q-150 -470 0 -500 Q150 -470 150 -280 Z" fill={c.c(dome)} {...ol(c)} /><path d="M0 -500 v-40" stroke={c.c("#c8a040")} strokeWidth={6} /><path d="M-10 -552 a12 12 0 1 0 16 -4 a9 9 0 1 1 -16 4" fill={c.c("#c8a040")} />{[-150, 0, 150].map((x) => win(u, c, x - 45, -230, 90, 200, `a${x}`, false, true))}{[-260, 260].map((x) => <g key={x}><rect x={x - 22} y={-620} width={44} height={620} fill={c.c(body)} {...ol(c)} /><path d={`M${x - 30} -620 L${x} -680 L${x + 30} -620 Z`} fill={c.c(dome)} {...ol(c)} /><rect x={x - 30} y={-470} width={60} height={14} fill={c.c(shade(body, -0.15))} {...ol(c, 0.6)} /></g>)}{c.mods.condition === "eid" || c.L.lit ? <path d="M-240 -290 H240" stroke={c.glow("#7af0a0")} strokeWidth={5} strokeDasharray="6 14" /> : null}</g>;
    },
  },
  {
    id: "colonial_building", cls: "C", layer: "mid", name: { en: "colonial red-brick building", bn: "লাল দালান" }, tags: ["colonial", "history", "court", "university"], years: { from: 1780 }, size: [700, 560],
    says: "a red-brick colonial building with arched verandas and a pediment (court, college, station)",
    draw: (u, c) => <g><rect x={-330} y={-420} width={660} height={420} fill={c.c(c.pal.brick)} {...ol(c)} /><path d="M-150 -420 L0 -520 L150 -420 Z" fill={c.c(shade(c.pal.brick, 0.15))} {...ol(c)} /><circle cx={0} cy={-460} r={24} fill={c.c("#f4ecd8")} {...ol(c, 0.6)} />{[0, 1].map((r) => [...Array(6)].map((_, i) => win(u, c, -300 + i * 104, -390 + r * 190, 70, 150, `r${r}${i}`, r === 0, true)))}<rect x={-340} y={-230} width={680} height={14} fill={c.c("#f0e6d0")} /></g>,
  },
  {
    id: "slum_shack", cls: "C", layer: "mid", name: { en: "patched shack", bn: "বস্তির ঘর" }, tags: ["slum", "poor", "city"], size: [280, 260],
    says: "a shack of patched tin and plastic sheets weighed down with bricks and tyres",
    draw: (u, c) => <g><path d="M-130 0 V-190 L130 -210 V0 Z" fill={c.c(mix(c.pal.roofTin, "#8a5a3a", 0.4))} {...ol(c)} /><rect x={-110} y={-180} width={90} height={110} fill={c.c(pickOf(u, "p", ["#2f6fb8", "#d8383a", "#3aa060"]))} {...ol(c, 0.6)} /><rect x={10} y={-170} width={80} height={170} fill={c.c("#5a4a3a")} {...ol(c, 0.6)} /><path d="M-150 -186 L150 -214 L150 -228 L-150 -200 Z" fill={c.c(c.pal.roofTin)} {...ol(c)} /><circle cx={-60} cy={-210} r={16} fill={c.c("#2a2a2e")} /><rect x={40} y={-236} width={34} height={20} fill={c.c(c.pal.brick)} /></g>,
  },
  {
    id: "glass_tower", cls: "C", layer: "mid", name: { en: "glass office tower", bn: "কাচের অফিস ভবন" }, tags: ["city", "office", "modern"], years: { from: 1995 }, swap: "apartment", size: [360, 1000],
    says: "a modern office tower clad in blue glass; floors light up at night",
    draw: (u, c) => { const H = 800 + rv(u, "h") * 200; return <g><rect x={-170} y={-H} width={340} height={H} fill={c.c(mix("#5a8ab8", c.L.top, 0.3))} {...ol(c)} />{[...Array(Math.floor(H / 60))].map((_, i) => <rect key={i} x={-164} y={-H + 10 + i * 60} width={328} height={40} fill={c.L.lit && rv(u, `f${i}`) < 0.5 ? c.glow("#e8f0ff") : c.c(mix("#8ab8e0", c.L.top, 0.4))} opacity={0.85} />)}<path d={`M-60 ${-H} V0 M60 ${-H} V0`} stroke={c.c("#3a5a7a")} strokeWidth={4} /></g>; },
  },
  {
    id: "boundary_wall", cls: "C", layer: "mid", name: { en: "compound wall with gate", bn: "সীমানা প্রাচীর" }, tags: ["street", "town", "home"], size: [900, 200],
    says: "a plastered compound wall with a gate; posters at election time, peeling when worn",
    draw: (u, c) => { const col = pickOf(u, "c", c.pal.plaster); return <g><rect x={-450} y={-170} width={900} height={170} fill={c.c(col)} {...ol(c)} /><rect x={-460} y={-186} width={920} height={20} fill={c.c(shade(col, -0.15))} {...ol(c, 0.7)} />{cracks(u, c, 900, 170)}<rect x={120} y={-200} width={160} height={200} fill={c.c("#5a6068")} {...ol(c)} /><path d={[...Array(8)].map((_, i) => `M${130 + i * 20} -196 V0`).join(" ")} stroke={c.c("#3a3e44")} strokeWidth={4} />{c.mods.condition === "election" || rv(u, "p") < 0.4 ? [...Array(5)].map((_, i) => <rect key={i} x={-420 + i * 90 + rv(u, `px${i}`) * 20} y={-150 + rv(u, `py${i}`) * 30} width={66} height={86} fill={c.c(pickOf(u, `pc${i}`, ["#f0f0e8", "#e8e070", "#f0c0c0"]))} {...ol(c, 0.5)} transform={`rotate(${f1((rv(u, `pr${i}`) - 0.5) * 8)})`} />) : null}</g>; },
  },
  {
    id: "rajbari_ruin", cls: "C", layer: "mid", name: { en: "ruined zamindar house", bn: "পুরনো জমিদার বাড়ি" }, tags: ["ruin", "horror", "history", "zamindar"], size: [800, 640],
    says: "a crumbling zamindar mansion: columns, broken windows, creepers, a sagging roof line",
    draw: (u, c) => {
      const body = mix("#b8a088", c.pal.plaster[0], 0.3);
      return <g><path d="M-380 0 V-460 L-200 -470 L-160 -440 L0 -480 L180 -456 L240 -470 L380 -460 V0 Z" fill={c.c(body)} {...ol(c)} /><path d="M-400 -470 H400 V-500 H-400 Z" fill={c.c(shade(body, -0.15))} {...ol(c)} />{[...Array(6)].map((_, i) => <g key={i}><rect x={-350 + i * 136} y={-460} width={36} height={460} fill={c.c(shade(body, 0.12))} {...ol(c, 0.7)} />{i < 5 ? win(u, c, -300 + i * 136, -400, 70, 130, `w${i}`, false, true) : null}</g>)}<path d="M-300 -330 l30 -30 l10 40 Z M60 -360 l24 20 l-30 10 Z" fill={c.c("#1a1a22")} />{[...Array(7)].map((_, i) => <path key={i} d={`M${f1(-380 + i * 120)} -470 q${f1(rv(u, `v${i}`) * 40 - 20)} 120 ${f1(rv(u, `v2${i}`) * 30)} ${f1(220 + rv(u, `v3${i}`) * 160)}`} stroke={c.c(c.pal.leaf2)} strokeWidth={10} fill="none" strokeLinecap="round" />)}{cracks(u, c, 760, 460)}</g>;
    },
  },
  {
    id: "palace_fairy", cls: "C", layer: "mid", name: { en: "fairy palace", bn: "পরীর প্রাসাদ" }, tags: ["fantasy", "fairy", "folk"], size: [620, 760],
    says: "a pastel palace of domes and slim towers floating on clouds (pori-r desh, folk tales)",
    draw: (u, c) => <g><g fill={c.c("#ffffff")} opacity={0.95}>{[-260, -130, 0, 130, 260].map((x, i) => <ellipse key={x} cx={x} cy={-10 - (i % 2) * 20} rx={120} ry={60} />)}</g><rect x={-200} y={-360} width={400} height={330} fill={c.c("#f6d8f0")} {...ol(c)} /><path d="M-120 -360 Q-120 -520 0 -560 Q120 -520 120 -360 Z" fill={c.c("#f2c84a")} {...ol(c)} />{[-250, 250].map((x) => <g key={x}><rect x={x - 34} y={-520} width={68} height={490} fill={c.c("#d8e8ff")} {...ol(c)} /><path d={`M${x - 44} -520 Q${x} -640 ${x + 44} -520 Z`} fill={c.c("#b88af0")} {...ol(c)} /></g>)}{[-110, 0, 110].map((x) => win(u, c, x - 30, -280, 60, 140, `f${x}`, false, true))}{[...Array(8)].map((_, i) => <circle key={i} cx={f1((rv(u, `s${i}`) - 0.5) * 600)} cy={f1(-rv(u, `t${i}`) * 700)} r={5} fill={c.glow("#fff6a0")} opacity={0.5 + 0.5 * Math.sin(c.frame / 8 + i)} />)}</g>,
  },
];
