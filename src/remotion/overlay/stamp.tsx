import React from "react";
import { toLatinDigits } from "../text/graphemes";
import { clamp, easeOut, r1, type OverlayLook } from "./look";
import type { LowerThirdSpec } from "./spec";

/**
 * The time stamp card of a routine montage (A18, routine/direction.ts writes it as a caption with id "stamp"):
 * "সকাল ৬:৩০ · চা" on a pill at the top of the frame with a small clock face showing the time, dropping in on the
 * cut with a tick of the minute hand. Day 2 and day 3 stamps ("দিন ২ · ...") get a second colour.
 */
export const STAMP_ID = /^stamp/;

/** hours and minutes read from a stamp's text (Bangla or Latin digits), or null */
export function stampTime(text: string): { h: number; m: number } | null {
  const m = /(\d{1,2}):(\d{2})/.exec(toLatinDigits(text ?? ""));
  return m ? { h: +m[1] % 12, m: +m[2] % 60 } : null;
}

export const StampView: React.FC<{ spec: LowerThirdSpec; t: number; sec: number; look: OverlayLook }> = ({ spec, t, sec, look }) => {
  if (t < spec.t0 || t > spec.t1 + 1e-6) return null;
  const f = Math.max(0, (t - spec.t0) * sec * 30);
  const u = easeOut(clamp(f / 8));
  const text = spec.text;
  const later = /^(দিন|Day)\s/.test(text);
  const tm = stampTime(text);
  const w = Math.min(960, 180 + [...text].length * 30), h = 120;
  const x = 540 - w / 2, y = 170 - (1 - u) * 160;
  // the minute hand ticks into place over the first frames: a clock that has just moved on
  const tick = 1 - clamp(f / 6);
  const ma = tm ? ((tm.m - 5 * tick) / 60) * 360 : 0, ha = tm ? ((tm.h + tm.m / 60) / 12) * 360 : 0;
  const cx = x + 66, cy = y + h / 2;
  return (
    <g opacity={clamp(f / 4)}>
      {look.doodle ? null : <rect x={x + 6} y={y + 10} width={w} height={h} rx={h / 2} fill="#000" opacity={0.2} />}
      <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={later ? look.accent2 : look.ink} />
      <circle cx={r1(cx)} cy={r1(cy)} r={40} fill={look.card} stroke={look.accent} strokeWidth={6} />
      {tm ? <g stroke={look.ink} strokeLinecap="round">
        <path d={`M${r1(cx)} ${r1(cy)} L${r1(cx + Math.sin((ha * Math.PI) / 180) * 20)} ${r1(cy - Math.cos((ha * Math.PI) / 180) * 20)}`} strokeWidth={7} />
        <path d={`M${r1(cx)} ${r1(cy)} L${r1(cx + Math.sin((ma * Math.PI) / 180) * 30)} ${r1(cy - Math.cos((ma * Math.PI) / 180) * 30)}`} strokeWidth={5} />
      </g> : null}
      <text x={r1(x + 130)} y={r1(y + h * 0.66)} fontSize={54} fontWeight={800} fill="#ffffff" style={{ fontFamily: look.title }}>{text}</text>
    </g>
  );
};
