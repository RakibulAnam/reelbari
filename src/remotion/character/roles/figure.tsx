import React from "react";
import { CharacterSchema, type Character } from "../../schema";
import { solve, type ActorDraw } from "../../stage/rig";
import { fromHsl, hsl, parse } from "../../stage/restyle";
import { rand } from "../../stage/seed";
import { artStyle } from "../../stage/styles/registry";
import { HandArt, handFrame } from "../hands/draw";
import { placeProp, type Grip, type Placed } from "../hands/grips";
import { handShape, readHandStyle, type HandKind, type HandStyle } from "../hands/shapes";
import { PROP_ART, RoleProp } from "./props";
import { dressCharacter, roleFrame, type RoleFrame, type RoleInstance } from "./roles";

/**
 * A role, drawn: the art style's own body in the role's pose, with shaped hands and the role's props in their
 * sockets. This is the reference wiring for the body builder (rig.tsx owns the body; it should draw the same
 * hands in place of its round ones and the same props in place of heldItem) and what the role sheet shows.
 *
 * Layering: a prop in the far hand goes behind the body; in the near hand it is sandwiched between the palm and
 * the folded fingers, so the grip reads; head, shoulder and hip loads go over the body.
 */
const SKINS = ["#f1c9a5", "#e0ac84", "#c98e62", "#a86f48", "#8a5634", "#6b4228"];
/** hand size per style, so the shaped hand covers the round hand the body still draws */
const HAND_K: Record<HandStyle, number> = { flat: 1.25, doodle: 1.1, stick: 1.1 };

/** A plain character for a role instance (when the story brings none): seeded skin, the role's gender and age. */
export function roleCharacter(inst: RoleInstance, id = inst.role.id): Character {
  const base = CharacterSchema.parse({ id, name: inst.role.name.en, gender: inst.gender, age: inst.age === "young" && inst.role.minorOk ? "child" : inst.age, skin: SKINS[Math.floor(rand(inst.seed, "skin") * SKINS.length)], hairColor: inst.age === "old" ? "#d8d6d0" : "#1f1612" });
  return dressCharacter(base, inst);
}

export type RoleFigureProps = {
  inst: RoleInstance;
  /** art style id (flatCartoon, notebookDoodle, stickman) */
  template: string;
  sec: number;
  fps?: number;
  action?: { start: number; dur?: number } | null;
  char?: Character;
  /** hand shapes forced over the frame's own (the hand sheet) */
  hands?: [HandKind | null, HandKind | null];
};

export const RoleFigure: React.FC<RoleFigureProps> = ({ inst, template, sec, fps = 30, action, char, hands }) => {
  const style = artStyle(template), hs = readHandStyle(template);
  const rf: RoleFrame = roleFrame(inst, sec, { fps, action });
  const c = char ? dressCharacter(char, inst) : roleCharacter(inst);
  const pose = rf.pose, s = solve(pose);
  const d: ActorDraw = { char: c, pose, mood: "neutral", talk: rf.talk ?? 0, look: [0, 0], blink: false, held: null, frame: Math.round(sec * fps) };
  const [hN, hF] = hands ?? rf.hands;
  const k = HAND_K[hs];
  const ink = hs === "stick" ? stickInk(c.topColor) : undefined;
  const skin = hs === "stick" ? "#ffffff" : c.skin ?? "#d9a77e";
  const place = (g: Grip): Placed => placeProp(g, s, pose, { hs: style.head, handScale: k });
  const placed = rf.holds.map((g) => ({ g, p: place(g) }));
  const prop = (g: Grip, p: Placed) => {
    const tilt = g.prop === "kettle" ? (rf.prop.tilt ?? 0) * 55 : 0;
    return <g key={g.prop} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${(p.rot + tilt).toFixed(1)}) scale(${p.scale})`}><RoleProp id={g.prop} style={hs} state={rf.prop} ink={ink} /></g>;
  };
  // the tea stream: from the kettle's spout down to the glass, while pouring
  let stream: React.ReactNode = null;
  const kettle = placed.find((x) => x.g.prop === "kettle"), glass = placed.find((x) => x.g.prop === "tea_glass" || x.g.prop === "cup");
  if (kettle && glass && (rf.prop.pour ?? 0) > 0.05) {
    const tip = PROP_ART.kettle.tip!, r = ((kettle.p.rot + (rf.prop.tilt ?? 0) * 55) * Math.PI) / 180;
    const sx = kettle.p.x + tip[0] * Math.cos(r) - tip[1] * Math.sin(r), sy = kettle.p.y + tip[0] * Math.sin(r) + tip[1] * Math.cos(r);
    stream = <path d={`M${sx.toFixed(1)} ${sy.toFixed(1)} Q${(sx + 6).toFixed(1)} ${((sy + glass.p.y) / 2).toFixed(1)} ${glass.p.x.toFixed(1)} ${(glass.p.y - 14).toFixed(1)}`} fill="none" stroke={hs === "stick" ? ink : "#b9744a"} strokeWidth={5 * (rf.prop.pour ?? 0)} strokeLinecap="round" opacity={0.9} />;
  }
  const frN = handFrame(s.haN, pose.armN[1], k), frF = handFrame(s.haF, pose.armF[1], k);
  const handArt = (kind: HandKind | null, fr: ReturnType<typeof handFrame>, layer: "back" | "front" | "all", far = false) => kind ? <HandArt geo={handShape(kind, hs, { sec })} frame={fr} skin={far && hs === "flat" ? shadeSkin(skin) : skin} ink={ink} layer={layer} /> : null;
  const behind = placed.filter((x) => x.p.behind), inNear = placed.filter((x) => x.p.hand === "N" || x.p.hand === "both"), over = placed.filter((x) => x.p.hand === null), farFront = placed.filter((x) => x.p.hand === "F" && !x.p.behind);
  return (
    <g>
      {behind.map((x) => prop(x.g, x.p))}
      <style.Actor d={d} />
      {handArt(hF, frF, "back", true)}
      {farFront.map((x) => prop(x.g, x.p))}
      {handArt(hF, frF, "front", true)}
      {over.map((x) => prop(x.g, x.p))}
      {handArt(hN, frN, "back")}
      {inNear.map((x) => prop(x.g, x.p))}
      {stream}
      {handArt(hN, frN, "front")}
    </g>
  );
};

function shadeSkin(hex: string): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16), f = (v: number) => Math.round(v * 0.88).toString(16).padStart(2, "0");
  return `#${f((n >> 16) & 255)}${f((n >> 8) & 255)}${f(n & 255)}`;
}

/** the stickman draws a person and all they hold in their own colour, kept readable on the page (as stick.tsx does) */
function stickInk(c: string | null | undefined): string {
  const rgb = parse(c ?? "#3f6fb5") ?? [63, 111, 181];
  const [h, sat] = hsl(rgb as [number, number, number]);
  return fromHsl(h, Math.max(0.55, Math.min(0.9, sat + 0.2)), 0.4);
}
