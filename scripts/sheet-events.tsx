/**
 * The drawing half of scripts/check-events.ts (JSX lives here, the checks stay in a .ts file): render checks of the
 * event components, and the stills sheet of change inside a shot (MASTER item 28 part 1, A7) at four moments in the
 * three 2D art styles. SVG via react-dom/server, rasterised with sharp.
 *   npx tsx scripts/check-events.ts [outDir]     (writes test-videos/events-sheet/events-<style>.png)
 */
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import type { SceneTimeline } from "../src/remotion/schema";
import { castAt } from "../src/remotion/stage/play";
import { ART_STYLES } from "../src/remotion/stage/styles";
import { FLOOR, W } from "../src/remotion/stage/catalog";
import type { Curve, Staging } from "../src/remotion/stage/types";
import { collapseAt, collapsePlan, conditionAt, countAt, cutAt, erodeAt, erodePlan, fillAt, growAt, growPlan, riseAt, timelapseAt, transformAt, type PieceBox } from "../src/remotion/stage/events";
import { CollapseView, CutView, ErodeView, GrowView, Pile, PieceStates, RiseView, ShotEvents, TimelapseSky, TimelapseWash, TransformDressing, TransformView, Vessel, Wear } from "../src/remotion/stage/eventsview";

const hutBox: PieceBox = { x: 250, y: FLOOR - 780, w: 580, h: 780 };

/** every component renders; nothing to draw draws nothing. Returns how many failed. */
export function drawChecks(tl: SceneTimeline, ok: (c: unknown, what: string, info?: unknown) => void, noThrow: (f: () => unknown) => boolean): number {
  let bad = 0;
  const check = (c: unknown, what: string) => { ok(c, what); if (!c) bad++; };
  const st = tl.staging as Staging;
  check(renderToStaticMarkup(<svg><ShotEvents shot={{ events: [] }} layout={{ placed: [] }} t={0.5} sec={4} frame={0} seed={1} uid="x" layer="set" /></svg>) === "<svg></svg>", "a shot without events draws nothing");
  check(renderToStaticMarkup(<svg><PieceStates layout={{ placed: [] }} curves={undefined} t={0.5} sec={4} frame={0} seed={1} uid="x" /></svg>) === "<svg></svg>", "a shot without prop-state curves draws nothing");
  for (const i of [0, 1]) {
    const c = castAt(tl, i, 0);
    for (const layer of ["back", "set", "front"] as const) check(noThrow(() => renderToStaticMarkup(<svg><ShotEvents shot={st.shots[i]} layout={c.layout} t={0.6} sec={4} frame={60} seed={3} uid="s1" layer={layer} paint={ART_STYLES.notebookDoodle.paint} /></svg>)), `shot ${i + 1}'s events draw on the ${layer} layer`);
  }
  const c2 = castAt(tl, 2, 0);
  const html = renderToStaticMarkup(<svg><PieceStates layout={c2.layout} curves={st.shots[2].curves} t={0.9} sec={4} frame={60} seed={3} uid="p" /></svg>);
  check(html.includes("clip-path") && html.length > 200, "a cut curve on a piece draws its halves apart");
  return bad;
}

// ═════════════ the stills sheet ═════════════
type Cell = { label: string; vb: [number, number, number, number]; draw: (t: number, s: StyleCtx) => React.ReactNode; back?: boolean };
type StyleCtx = { paint?: (typeof ART_STYLES)["rubberHose"]["paint"]; ink: string; paper: string; uid: string; defs?: React.ReactNode };
const TIMES = [0.15, 0.4, 0.65, 0.95];
const ground = (s: StyleCtx, vb: Cell["vb"]) => <rect x={vb[0]} y={FLOOR} width={vb[2]} height={vb[1] + vb[3] - FLOOR} fill={s.paper === "#f6efe2" ? "#c9a36a" : s.paper} stroke={s.ink} strokeWidth={3} />;
const curve = (target: string, param: string, keys: [number, number][], step = false): Curve => ({ target, param, keys: keys.map(([t, v]) => ({ t, v })), ...(step ? { step } : {}) });
const glassC = curve("g", "fill", [[0.1, 0.05], [0.7, 0.9]]), kolC = curve("k", "fill", [[0.1, 0.95], [0.9, 0.1]]);
const mangoC = curve("m", "count", [[0.05, 5], [0.95, 2]]);
const cells: Cell[] = [
  { label: "fill: glass and cha cup", vb: [0, 0, 400, 400], draw: (t, s) => <g><Vessel uid={`${s.uid}g`} penUid={s.uid} kind="glass" x={130} y={330} scale={2} fill={fillAt(glassC.keys, t, 4)} liquid="water" frame={Math.round(t * 120)} seed={3} ink={s.ink} paint={s.paint} /><Vessel uid={`${s.uid}c`} penUid={s.uid} kind="cup" x={300} y={330} scale={1.6} fill={fillAt(glassC.keys, t, 4)} liquid="cha" frame={Math.round(t * 120)} seed={4} ink={s.ink} paint={s.paint} /></g> },
  { label: "fill: kolshi and hari emptying", vb: [0, 0, 400, 400], draw: (t, s) => <g><Vessel uid={`${s.uid}k`} penUid={s.uid} kind="kolshi" x={130} y={350} scale={1.8} fill={fillAt(kolC.keys, t, 4)} frame={Math.round(t * 120)} seed={5} ink={s.ink} paint={s.paint} /><Vessel uid={`${s.uid}h`} penUid={s.uid} kind="glass" x={300} y={350} scale={1.8} fill={fillAt(kolC.keys, t, 4)} liquid="milk" frame={Math.round(t * 120)} seed={6} ink={s.ink} paint={s.paint} /></g> },
  { label: "count: 5 mangoes become 2", vb: [0, 0, 400, 400], draw: (t, s) => <g><ellipse cx={200} cy={300} rx={150} ry={26} fill="#e8e4da" stroke={s.ink} strokeWidth={4} /><Pile uid={`${s.uid}p`} penUid={s.uid} kind="mango" x={200} y={296} scale={1.4} count={countAt(mangoC.keys, t, { kind: "mango", seed: 11 })} ink={s.ink} paint={s.paint} /></g> },
  { label: "count: roti stack, step", vb: [0, 0, 400, 400], draw: (t, s) => <g><ellipse cx={200} cy={300} rx={130} ry={22} fill="#e8e4da" stroke={s.ink} strokeWidth={4} /><Pile uid={`${s.uid}r`} penUid={s.uid} kind="roti" x={200} y={292} scale={1.6} count={countAt([{ t: 0, v: 8 }, { t: 0.3, v: 6 }, { t: 0.6, v: 3 }, { t: 0.9, v: 1 }], t, { step: true, kind: "roti", seed: 2 })} ink={s.ink} paint={s.paint} /></g> },
  { label: "condition: wall cracks", vb: [0, 0, 400, 400], draw: (t, s) => <g><rect x={40} y={40} width={320} height={320} fill="#e9dcc4" stroke={s.ink} strokeWidth={4} /><Wear uid={`${s.uid}w`} box={{ x: 40, y: 40, w: 320, h: 320 }} cond={conditionAt(t, "crack", 21)} ink={s.ink} /></g> },
  { label: "condition: tin trunk rusts / shirt dirt", vb: [0, 0, 400, 400], draw: (t, s) => <g><rect x={30} y={120} width={170} height={200} rx={8} fill="#7a8a9a" stroke={s.ink} strokeWidth={4} /><Wear uid={`${s.uid}r`} box={{ x: 30, y: 120, w: 170, h: 200 }} cond={conditionAt(t, "rust", 8)} ink={s.ink} /><rect x={220} y={120} width={150} height={200} rx={20} fill="#f4f4f0" stroke={s.ink} strokeWidth={4} /><Wear uid={`${s.uid}d`} box={{ x: 220, y: 120, w: 150, h: 200 }} cond={conditionAt(t, "dirt", 9)} ink={s.ink} /></g> },
  { label: "cut: fruit in half, paper torn, rope cut", vb: [0, 0, 400, 400], draw: (t, s) => <g><CutView uid={`${s.uid}f`} penUid={s.uid} box={{ x: 40, y: 40, w: 140, h: 120 }} cut={cutAt(t, "fruit", 1, 140)} ink={s.ink} paint={s.paint} /><CutView uid={`${s.uid}p`} penUid={s.uid} box={{ x: 230, y: 30, w: 130, h: 170 }} cut={cutAt(t, "paper", 2, 170)} ink={s.ink} paint={s.paint} /><CutView uid={`${s.uid}r`} penUid={s.uid} box={{ x: 60, y: 260, w: 280, h: 40 }} cut={cutAt(t, "rope", 3, 280)} ink={s.ink} paint={s.paint} /></g> },
  { label: "collapse: a hut falls in pieces", vb: [0, 260, 1080, 1440], draw: (t, s) => { const plan = collapsePlan(hutBox, 77); return <g>{ground(s, [0, 260, 1080, 1440])}<CollapseView uid={`${s.uid}h`} penUid={s.uid} plan={plan} now={collapseAt({ t: 0.1, d: 0.4 }, plan, t * 0.7, 4)} material="hut" ink={s.ink} seed={77} paint={s.paint} /></g>; } },
  { label: "grow: seed to banyan", vb: [0, 60, 1080, 1440], draw: (t, s) => <g>{ground(s, [0, 60, 1080, 1440])}<GrowView uid={`${s.uid}g`} penUid={s.uid} plan={growPlan("banyan", { x: 140, y: FLOOR - 900, w: 800, h: 900 }, 6)} p={growAt({ t: 0, d: 1 }, t)} frame={Math.round(t * 100)} seed={6} ink={s.ink} paint={s.paint} /></g> },
  { label: "grow: paddy and flower", vb: [0, 660, 1080, 1440], draw: (t, s) => <g>{ground(s, [0, 660, 1080, 1440])}<GrowView uid={`${s.uid}p`} penUid={s.uid} plan={growPlan("paddy", { x: 80, y: FLOOR - 500, w: 400, h: 500 }, 7)} p={growAt({ t: 0, d: 1 }, t)} ink={s.ink} paint={s.paint} /><GrowView uid={`${s.uid}f`} penUid={s.uid} plan={growPlan("flower", { x: 600, y: FLOOR - 500, w: 400, h: 500 }, 8)} p={growAt({ t: 0, d: 1 }, t)} ink={s.ink} paint={s.paint} /></g> },
  { label: "timelapse: sun arcs, shadows sweep, building rises", vb: [0, 0, 1080, 1920], draw: (t, s) => { const now = timelapseAt({ t: 0, d: 1, to: "night" }, t, "building"); const b = { x: 300, y: FLOOR - 700, w: 480, h: 700 }; return <g><rect x={0} y={0} width={W} height={FLOOR} fill="#bfe3f5" /><TimelapseSky uid={`${s.uid}s`} now={now} seed={3} ink={s.ink} />{ground(s, [0, 0, 1080, 1920])}<RiseView uid={`${s.uid}r`} penUid={s.uid} box={b} rise={riseAt(b, now.rise, 4)} ink={s.ink} paint={s.paint} /><TimelapseWash uid={`${s.uid}w`} now={now} base={{ x: 540, y: FLOOR, h: 700, w: 400 }} /></g>; } },
  { label: "transform_set: bare room decorated (spread)", vb: [0, 0, 1080, 1920], draw: (t, s) => { const room = <g><rect x={0} y={0} width={W} height={FLOOR} fill="#e9dcc4" />{ground(s, [0, 0, 1080, 1920])}</g>; return <TransformView uid={`${s.uid}t`} now={transformAt({ t: 0.1, d: 0.8, style: "spread" }, t, 5, { x: 540, y: 1300 })} from={room} to={<g>{room}<TransformDressing uid={`${s.uid}d`} penUid={s.uid} to="decorated" frame={Math.round(t * 100)} seed={5} ink={s.ink} paint={s.paint} /></g>} />; } },
  { label: "transform_set: day market to night (dissolve)", vb: [0, 0, 1080, 1920], draw: (t, s) => { const day = <g><rect x={0} y={0} width={W} height={FLOOR} fill="#bfe3f5" />{ground(s, [0, 0, 1080, 1920])}{[0, 1, 2].map((i) => <g key={i}><rect x={80 + i * 330} y={FLOOR - 300} width={260} height={300} fill={["#e0485a", "#3a8fd0", "#f0a030"][i]} stroke={s.ink} strokeWidth={4} /><path d={`M${60 + i * 330} ${FLOOR - 300} L${210 + i * 330} ${FLOOR - 420} L${360 + i * 330} ${FLOOR - 300} Z`} fill="#f6c23a" stroke={s.ink} strokeWidth={4} /></g>)}</g>; const night = <g><rect x={0} y={0} width={W} height={FLOOR} fill="#1c2a6b" />{ground(s, [0, 0, 1080, 1920])}<TransformDressing uid={`${s.uid}n`} to="night" frame={0} /></g>; return <TransformView uid={`${s.uid}t`} now={transformAt({ t: 0.1, d: 0.8, style: "dissolve" }, t, 5)} from={day} to={night} />; } },
  { label: "erode: the riverbank breaks into the river", vb: [0, 900, 1080, 1020], draw: (t, s) => { const plan = erodePlan("left", 12); return <g><rect x={0} y={900} width={W} height={1020} fill="#cfe6ef" /><ErodeView uid={`${s.uid}e`} penUid={s.uid} plan={plan} now={erodeAt({ t: 0.05, d: 0.9 }, plan, t)} frame={Math.round(t * 100)} seed={12} ink={s.ink} paint={s.paint} /></g>; } },
];
const STYLE_CTX: Record<string, StyleCtx> = {
  rubberHose: { ink: "#2b2118", paper: "#f6efe2", uid: "fl" },
  lightShadow: { paint: ART_STYLES.lightShadow.paint, ink: "#15161c", paper: "#f3f2ee", uid: "sk" },
  notebookDoodle: { paint: ART_STYLES.notebookDoodle.paint, ink: "#1f3aa0", paper: "#fbf6e6", uid: "dd" },
};
/** Renders the stills sheet, one PNG per 2D art style (and its SVG), into `outDir`. */
export async function renderSheet(outDir: string): Promise<void> {
  fs.mkdirSync(outDir, { recursive: true });
  const CW = 220, CH = 300, LW = 230;
  for (const [style, s] of Object.entries(STYLE_CTX)) {
    const defs = ART_STYLES[style].defs?.(s.uid);
    const rows = cells.map((c, r) => {
      const y = r * (CH + 10);
      const label = <text x={8} y={y + CH / 2} fontFamily="sans-serif" fontSize={15} fill="#222">{c.label}</text>;
      const shots = TIMES.map((t, i) => (
        <svg key={i} x={LW + i * (CW + 8)} y={y} width={CW} height={CH} viewBox={c.vb.join(" ")} preserveAspectRatio="xMidYMid meet">
          <rect x={c.vb[0]} y={c.vb[1]} width={c.vb[2]} height={c.vb[3]} fill={s.paper} />
          {c.draw(t, { ...s, uid: `${s.uid}${r}${i}` })}
        </svg>
      ));
      return <g key={r}>{label}{shots}{TIMES.map((t, i) => <text key={`t${i}`} x={LW + i * (CW + 8) + 4} y={y + 16} fontFamily="sans-serif" fontSize={13} fill="#888">t={t}</text>)}</g>;
    });
    const Wd = LW + TIMES.length * (CW + 8), Hd = cells.length * (CH + 10);
    // the style's defs are named after the stage uid; every cell's pen uses `${uid}${r}${i}`, so give each cell its own copy
    const allDefs = cells.flatMap((_, r) => TIMES.map((__, i) => <React.Fragment key={`${r}.${i}`}>{ART_STYLES[style].defs?.(`${s.uid}${r}${i}`)}</React.Fragment>));
    const svg = renderToStaticMarkup(<svg xmlns="http://www.w3.org/2000/svg" width={Wd} height={Hd} viewBox={`0 0 ${Wd} ${Hd}`}><rect width={Wd} height={Hd} fill="#ffffff" /><defs>{defs}{allDefs}</defs>{rows}</svg>);
    const file = path.join(outDir, `events-${style}.svg`), png = file.replace(/\.svg$/, ".png");
    fs.writeFileSync(file, svg);
    try { await sharp(Buffer.from(svg)).png().toFile(png); console.log(`sheet: ${png}`); } catch (e) { console.log(`  (no PNG: ${(e as Error).message})`); }
  }
}
