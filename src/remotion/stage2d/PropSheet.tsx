import React, { useEffect, useState } from "react";
import { AbsoluteFill } from "remotion";
import { waitForFonts } from "../fonts";
import type { Character, Thing } from "../schema";
import { POSES } from "../stage/rig";
import { ART_STYLES } from "../stage/styles";
import { isThreeD } from "../looks";
import { paintCard } from "../stage3d/flat";
import { ThingView } from "./thing";

/**
 * A contact sheet of designed props in one art style (scripts/prop-sheet.ts): each prop as it is carried
 * (about 160 px), as it lies loose, and standing as a set piece next to a person (that panel at half size).
 * The sizes are the stage's own (Stage.tsx, world.ts), so what reads here reads in a reel.
 */
export type PropSheetProps = { things: Thing[]; style: string; note?: string };
export const SHEET = { cols: 3, cw: 760, ch: 440, head: 70 };
export const sheetSize = (n: number) => ({ width: SHEET.cols * SHEET.cw, height: SHEET.head + Math.ceil(n / SHEET.cols) * SHEET.ch });
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const WHO = { id: "ro", name: "Ro", gender: "male", age: "adult", skin: "#d9a77e", hair: "short", hairColor: "#1f1612", top: "shirt", topColor: "#3f6fb5", bottom: "pants", bottomColor: "#3b3f52", extras: [] } as unknown as Character;
const BG: Record<string, { sky: string; ground: string; ink: string }> = {
  flatCartoon: { sky: "#bfe3f5", ground: "#9ccb7e", ink: "#1d1b2e" },
  stickman: { sky: "#f3f2ee", ground: "#e9e7e0", ink: "#15161c" },
  notebookDoodle: { sky: "#fbf6e6", ground: "#f4eed8", ink: "#1f3aa0" },
  toonWorld: { sky: "#8fc4f0", ground: "#a8d58c", ink: "#3a2418" },
};

const Card: React.FC<{ thing: Thing; px: number; worldSize: number; ready: boolean }> = ({ thing, px, worldSize, ready }) => {
  // the card is the 100 x 100 design with a 10-unit margin: `px` is the height of the design itself
  const side = Math.round(px * 1.2);
  return <canvas key={`${ready}`} width={side * 2} height={side * 2} style={{ position: "absolute", left: -side / 2, top: -side + side * (10 / 120), width: side, height: side }} ref={(c) => { if (c) paintCard(c, thing, "flat", worldSize); }} />;
};

export const PropSheet: React.FC<PropSheetProps> = ({ things, style, note }) => {
  const [ready, setReady] = useState(false);
  useEffect(() => { waitForFonts().then(() => setReady(true)); }, []);
  const art = ART_STYLES[style], toon = isThreeD(style), bg = BG[style] ?? (toon ? BG.toonWorld : BG.flatCartoon);
  const { cols, cw, ch, head } = SHEET;
  return (
    <AbsoluteFill style={{ background: bg.sky, fontFamily: `"Hind Siliguri", system-ui, sans-serif` }}>
      <div style={{ position: "absolute", left: 24, top: 14, fontSize: 34, fontWeight: 700, color: bg.ink }}>{style}: carried · loose · set piece beside a person (half size){note ? `  ·  ${note}` : ""}</div>
      {things.map((th, i) => {
        const x0 = (i % cols) * cw, y0 = head + Math.floor(i / cols) * ch, h = th.height ?? 0.3;
        const carried = toon ? clamp(h * 0.7, 0.26, 0.42) * 640 : clamp(h * 520, 130, 250);
        const loose = toon ? clamp(h * 0.8, 0.28, 0.5) * 640 : clamp(h * 540, 140, 260);
        const setPx = Math.min(900, h * 640);
        const floor = ch - 50;
        const show = (px: number, x: number, scale = 1) => toon
          ? <div style={{ position: "absolute", left: x0 + x, top: y0 + floor, transform: `scale(${scale})`, transformOrigin: "0 0" }}><Card thing={th} px={px} worldSize={(px / 640) * 8.28} ready={ready} /></div>
          : <g transform={`translate(${x0 + x} ${y0 + floor}) scale(${scale})`}><ThingView thing={th} medium={art.thing} px={px} f={0} /></g>;
        const marks = [show(carried, 150), show(loose, 430), show(setPx, 690 - Math.min(60, setPx * 0.12), 0.5)];
        return (
          <React.Fragment key={th.id}>
            <div style={{ position: "absolute", left: x0, top: y0 + floor, width: cw, height: ch - floor, background: bg.ground, borderTop: `3px solid ${bg.ink}33` }} />
            <div style={{ position: "absolute", left: x0 + 16, top: y0 + 6, fontSize: 26, fontWeight: 700, color: bg.ink }}>{th.id} <span style={{ fontWeight: 400, fontSize: 20, opacity: 0.75 }}>h {h} · {Math.round(carried)} / {Math.round(loose)} / {Math.round(setPx)} px · {th.parts.length} parts{th.repeat && th.repeat.count > 1 ? ` × ${th.repeat.count} ${th.repeat.layout}` : ""}</span></div>
            <svg width={cols * cw} height={head + Math.ceil(things.length / cols) * ch} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
              {toon ? (
                <g transform={`translate(${x0 + 590} ${y0 + floor}) scale(0.5)`}>
                  {/* a stand-in for a Toon World person, to scale: a paper head, a bean of a body, line legs */}
                  <path d="M-30 -300 L-40 0 M30 -300 L40 0" stroke={bg.ink} strokeWidth={14} strokeLinecap="round" />
                  <rect x={-62} y={-420} width={124} height={170} rx={60} fill="#3f6fb5" stroke={bg.ink} strokeWidth={12} />
                  <circle cx={0} cy={-520} r={118} fill="#fbf6ea" stroke={bg.ink} strokeWidth={14} />
                </g>
              ) : (
                <g transform={`translate(${x0 + 590} ${y0 + floor}) scale(0.5)`}><art.Actor d={{ char: WHO, pose: POSES.stand, mood: "neutral", talk: 0, look: [0, 0], blink: false, held: null as never, frame: 0 }} /></g>
              )}
              {toon ? null : marks}
            </svg>
            {toon ? marks : null}
          </React.Fragment>
        );
      })}
    </AbsoluteFill>
  );
};
