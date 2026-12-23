import React from "react";
import type { PlaceBuild, Thing, ThingPart } from "../schema";

/**
 * Draws a thing from the open drawing grammar (parts on a 100 x 100 canvas, bottom edge on the floor) in a
 * style's medium, and animates it from what its parts are (eyes blink, wings flap, legs walk) and how it moves
 * (floats, flies, hops). One renderer, every 2D style: the medium is what makes a Stickman ghost and a Flat
 * Toon ghost look like they belong to their own worlds.
 */
import { clipGroups, expandThing, hash, lineFor, mix, paintPart, thingBounds, type Item, type Medium } from "./draw";
export { mix, type Medium };

const FPS = 30;
const FONT = `"Hind Siliguri", "Noto Sans Bengali", system-ui, sans-serif`;

/** How a part moves on this frame, from its role: a rotation about a pivot, a squash, an opacity. */
function partMotion(p: ThingPart, i: number, t: number, moving: boolean, f: number) {
  const phase = i * 1.7;
  // pivot: the end of the part nearest the canvas centre (a wing turns where it joins the body)
  const toward = (ax: number, ay: number) => [p.x + Math.sign(50 - p.x) * ax, p.y + Math.sign(50 - p.y) * ay];
  switch (p.role) {
    case "eye": case "pupil": {
      const cycle = (f + Math.floor(hash(`eye${i}`) * 60)) % 96;
      return { sy: cycle < 4 ? 0.12 : 1 };
    }
    case "wing": { const [px, py] = toward(p.w / 2, 0); return { rot: Math.sin(t * 14 + phase) * 22, px, py }; }
    case "tail": { const [px, py] = toward(p.w / 2, p.h / 2); return { rot: Math.sin(t * 8 + phase) * 14, px, py }; }
    case "leg": case "arm": {
      const swing = moving ? Math.sin(t * 9 + (i % 2) * Math.PI) * (p.role === "leg" ? 22 : 16) : Math.sin(t * 2 + phase) * 2;
      return { rot: swing, px: p.x, py: p.y - p.h / 2 };
    }
    case "wheel": return { rot: moving ? t * 360 : 0, px: p.x, py: p.y };
    case "hair": case "leaf": return { rot: Math.sin(t * 2.4 + phase) * 4, px: p.x, py: p.y + p.h / 2 };
    case "flame": return { sy: 1 + Math.sin(t * 17 + phase) * 0.12, sx: 1 - Math.sin(t * 13 + phase) * 0.06, px: p.x, py: p.y + p.h / 2 };
    case "glow": return { op: 0.75 + Math.sin(t * 3 + phase) * 0.25 };
    case "mouth": return {};
    default: return {};
  }
}

const draw = (it: Item, key: string) => it.k === "text"
  ? <text key={key} textAnchor="middle" dominantBaseline="central" fontFamily={FONT} fontWeight={700} fontSize={it.size} fill={it.fill} opacity={it.op}>{it.text}</text>
  : <path key={key} d={it.d} fill={it.fill ?? "none"} fillRule={it.evenodd ? "evenodd" : undefined} stroke={it.stroke ?? "none"} strokeWidth={it.stroke ? it.sw : undefined} strokeLinejoin="round" strokeLinecap="round" opacity={it.op} transform={it.tx || it.ty ? `translate(${it.tx ?? 0} ${it.ty ?? 0})` : undefined} />;

/**
 * The parts of a thing, in its own 100 x 100 space, in a style's medium. `px` is how tall the canvas is shown
 * on the stage: the pen keeps the style's weight whatever the size (a football in the hand and a tree in the
 * set are outlined by the same hand).
 */
export const ThingParts: React.FC<{ thing: Thing; medium: Medium; f: number; talk?: number | null; dim?: number; px?: number }> = ({ thing, medium, f, talk = null, dim = 0, px = 200 }) => {
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const t = f / FPS;
  const moving = ["walk", "crawl", "fly", "swim", "roll", "hop"].includes(thing.motion);
  const L = lineFor(medium, px);
  const drawn = (
    <>
      {clipGroups(expandThing(thing).parts).map(({ lead: p, kids, i }) => {
        const seed = hash(`${thing.id}-${Math.round(p.w * 7 + p.h * 13)}`) * 1000;
        const m = partMotion(p, i, t, moving, f);
        const pp = paintPart(p, medium, L, { seed, dim });
        const mouthOpen = p.role === "mouth" && talk !== null ? 1 + talk * 1.6 : 1;
        const sx = (m.sx ?? 1), sy = (m.sy ?? 1) * mouthOpen;
        const at = `translate(${p.x} ${p.y})${p.rot ? ` rotate(${p.rot})` : ""}`;
        const tr = `${at}${sx !== 1 || sy !== 1 ? ` scale(${sx} ${sy})` : ""}`;
        const clipped = pp.clip && (pp.inside.length > 0 || kids.length > 0);
        return (
          <g key={i} transform={m.rot ? `rotate(${m.rot} ${m.px ?? p.x} ${m.py ?? p.y})` : undefined} opacity={p.opacity * (m.op ?? 1)}>
            {clipped ? <defs>
              <clipPath id={`${uid}a${i}`}><path d={pp.clip!} clipRule={pp.evenodd ? "evenodd" : undefined} /></clipPath>
              {kids.length ? <clipPath id={`${uid}b${i}`}><path d={pp.clip!} clipRule={pp.evenodd ? "evenodd" : undefined} transform={at} /></clipPath> : null}
            </defs> : null}
            <g transform={tr} style={pp.blur ? { filter: `blur(${pp.blur}px)` } : undefined}>
              {pp.under.map((it, n) => draw(it, `u${n}`))}
              {pp.inside.length ? <g clipPath={`url(#${uid}a${i})`}>{pp.inside.map((it, n) => draw(it, `i${n}`))}</g> : null}
            </g>
            {kids.length && pp.clip ? <g clipPath={`url(#${uid}b${i})`}>
              {kids.map((kid, kn) => {
                const kp = paintPart(kid, medium, L, { seed, dim });
                return (
                  <g key={kn} transform={`translate(${kid.x} ${kid.y})${kid.rot ? ` rotate(${kid.rot})` : ""}`} opacity={kid.opacity}>
                    {kp.clip && kp.inside.length ? <defs><clipPath id={`${uid}k${i}-${kn}`}><path d={kp.clip} /></clipPath></defs> : null}
                    {kp.under.map((it, n) => draw(it, `u${n}`))}
                    {kp.clip && kp.inside.length ? <g clipPath={`url(#${uid}k${i}-${kn})`}>{kp.inside.map((it, n) => draw(it, `i${n}`))}</g> : null}
                    {kp.over.map((it, n) => draw(it, `o${n}`))}
                  </g>
                );
              })}
            </g> : null}
            {pp.over.length ? <g transform={tr}>{pp.over.map((it, n) => draw(it, `o${n}`))}</g> : null}
          </g>
        );
      })}
    </>
  );
  return medium.sew ? <>{medium.sew(drawn, px / 100) as React.ReactNode}</> : drawn;
};

/** Whole-thing motion: an offset and a turn, in canvas units, for this frame. */
export function thingMotion(thing: Thing, f: number) {
  const t = f / FPS, ph = hash(thing.id) * 6;
  switch (thing.motion) {
    case "float": return { dx: Math.sin(t * 0.9 + ph) * 3, dy: -10 + Math.sin(t * 2 + ph) * 4, rot: Math.sin(t * 1.3 + ph) * 3 };
    case "fly": return { dx: Math.sin(t * 0.8 + ph) * 6, dy: -40 + Math.sin(t * 3 + ph) * 6, rot: Math.sin(t * 1.6 + ph) * 5 };
    case "hop": return { dx: 0, dy: -Math.abs(Math.sin(t * 4 + ph)) * 12, rot: 0 };
    case "walk": case "crawl": return { dx: 0, dy: -Math.abs(Math.sin(t * 9 + ph)) * (thing.motion === "walk" ? 2.5 : 1), rot: 0 };
    case "swim": return { dx: Math.sin(t * 1.2 + ph) * 4, dy: Math.sin(t * 2.2 + ph) * 3, rot: Math.sin(t * 2.2 + ph) * 6 };
    // something on wheels (a cleaning robot, a toy car) rolls along on them and bobs a little; only a round thing with
    // no wheels (a ball, a pumpkin) turns over as it rolls
    case "roll": return (thing.parts ?? []).some((p) => p.role === "wheel") ? { dx: 0, dy: -Math.abs(Math.sin(t * 6 + ph)) * 1.2, rot: 0 } : { dx: 0, dy: 0, rot: t * 120 };
    case "sway": return { dx: 0, dy: 0, rot: Math.sin(t * 1.4 + ph) * 4 };
    case "shake": return { dx: Math.sin(t * 40 + ph) * 1.6, dy: 0, rot: Math.sin(t * 33) * 1.5 };
    case "drift": return { dx: Math.sin(t * 0.4 + ph) * 10, dy: Math.sin(t * 0.7 + ph) * 3, rot: 0 };
    case "pulse": return { dx: 0, dy: 0, rot: 0, s: 1 + Math.sin(t * 3 + ph) * 0.05 };
    default: return { dx: 0, dy: 0, rot: 0 };
  }
}

/**
 * A thing standing on the floor at (0,0), `px` stage px tall, in a style's medium.
 * Its feet stay planted; float and fly lift it off the floor with a faint shadow left behind.
 */
export const ThingView: React.FC<{ thing: Thing; medium: Medium; px: number; f: number; facing?: 1 | -1; talk?: number | null; dim?: number; shadow?: boolean }> = ({ thing, medium, px, f, facing = 1, talk = null, dim = 0, shadow = true }) => {
  const k = px / 100;
  const m = thingMotion(thing, f);
  const lifted = m.dy < -5;
  const op = 1 - thing.seeThrough;
  // the shadow it stands on: as wide as what touches the ground
  const b = thingBounds(expandThing(thing).parts), grounded = b.y1 > 86;
  // a ball rolls about its own middle, wherever on the canvas it was drawn
  const pivot = thing.motion === "roll" ? `${(b.x0 + b.x1) / 2} ${(b.y0 + b.y1) / 2}` : "50 100";
  return (
    <g>
      {shadow ? <ellipse cx={((b.x0 + b.x1) / 2 - 50) * k * facing} cy={0} rx={Math.max(px * 0.12, ((b.x1 - b.x0) / 2) * k * (grounded ? 1.02 : 0.7))} ry={Math.max(4, Math.min(22, px * 0.035))} fill="#000" opacity={lifted || !grounded ? 0.09 : 0.17} /> : null}
      <g transform={`scale(${k * facing} ${k}) translate(-50 -100)`} style={thing.glow ? { filter: `drop-shadow(0 0 ${Math.round(12 / k)}px ${thing.glow})` } : undefined} opacity={op}>
        <g transform={`translate(${m.dx} ${m.dy}) rotate(${m.rot} ${pivot}) ${"s" in m && m.s ? `translate(50 100) scale(${m.s}) translate(-50 -100)` : ""}`}>
          <ThingParts thing={thing} medium={medium} f={f} talk={talk} dim={dim} px={px} />
        </g>
      </g>
    </g>
  );
};

const DEPTH = { far: { s: 0.45, y: 0, dim: 0.35 }, mid: { s: 0.75, y: 0.45, dim: 0.15 }, near: { s: 1.05, y: 1, dim: 0 } } as const;

/**
 * A place the style has no set for, built from the grammar: sky, ground, and things standing at three depths.
 * `personPx` is a grown-up's height on this stage, so a "1" thing is as tall as a person standing in front.
 */
export const BuiltSet: React.FC<{ build: PlaceBuild; things: Map<string, Thing>; medium: Medium; f: number; floor: number; personPx: number; view: (depth: number) => string; W: number; H: number; night: boolean }> = ({ build, things, medium, f, floor, personPx, view, W, H, night }) => {
  const dark = Math.max(build.dark, night ? 0.55 : 0);
  const horizon = H * build.horizon;
  const sky = build.sky.map((c) => (dark ? mix(c, "#0b0d1a", dark * 0.8) : c));
  const groundCol = dark ? mix(build.ground, "#0b0d1a", dark * 0.7) : build.ground;
  const paper = medium.fill === "paper";
  // line art keeps its paper by day; at night the wash darkens so a ghost story still reads as night
  const wash = paper ? 0.85 - dark * 0.6 : 0;
  const uid = `bs${Math.round(hash(JSON.stringify(build.sky) + build.ground) * 1e6)}`;
  const layer = (depth: "far" | "mid" | "near", par: number) => (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, overflow: "visible", transform: view(par), transformOrigin: "0 0" }}>
      {build.items.filter((it) => it.depth === depth).map((it, i) => {
        const th = things.get(it.thing.toLowerCase());
        if (!th) return null;
        const d = DEPTH[depth];
        const y = horizon + (floor - horizon) * d.y;
        return (
          <g key={i} transform={`translate(${(it.x / 100) * W} ${y})`}>
            <ThingView thing={th} medium={medium} px={personPx * th.height * it.size * d.s} f={f} dim={dark * 0.4 + d.dim * (paper ? 0 : 1)} shadow={depth !== "far"} />
          </g>
        );
      })}
    </svg>
  );
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
            {sky.map((c, i) => <stop key={i} offset={sky.length === 1 ? 0 : i / (sky.length - 1)} stopColor={paper ? mix(c, medium.paper, wash) : c} />)}
          </linearGradient>
        </defs>
        <rect width={W} height={H} fill={`url(#${uid}-sky)`} />
        <rect y={horizon} width={W} height={H - horizon} fill={paper ? mix(groundCol, medium.paper, wash) : groundCol} />
        <line x1={0} x2={W} y1={horizon} y2={horizon} stroke={paper ? medium.ink : mix(groundCol, "#000000", 0.25)} strokeWidth={paper ? medium.line : 6} />
      </svg>
      {layer("far", 0.3)}
      {layer("mid", 0.6)}
      {layer("near", 0.9)}
    </>
  );
};
