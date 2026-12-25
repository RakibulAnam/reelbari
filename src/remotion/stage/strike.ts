import type { Pose } from "./rig";

/** How one pose becomes another (play.ts), and how a pose that is an ACT is let go of again (perform.ts). */
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (t: number) => { const u = clamp(t); return u * u * (3 - 2 * u); }, sin = (d: number) => Math.sin((clamp(d, 0, 180) * Math.PI) / 180);
/** how many frames a change of pose takes: the further the arms have to go the longer, so a hand travels and never teleports */
export const strikeLen = (a: Pose, b: Pose): number => { const far = Math.max(...([[a.armN, b.armN], [a.armF, b.armF]] as const).map(([p, q]) => Math.hypot(q[0] - p[0], q[1] - p[1]))); return Math.round(clamp(9 + far / 17, 11, 23)); };
/** the way into a pose: it gathers speed, arrives a little past it and settles */
export const strike = (t: number): number => smooth(t / 0.75) + (t > 0.5 ? 0.05 * Math.sin(Math.PI * clamp((t - 0.5) / 0.5)) : 0);
/** acts that are struck and let go: how long they stand, and how much of them stays (a point is made, then the arm comes down) */
export const STRUCK: Record<string, [number, number]> = { point: [38, 0], stop: [38, 0.15], shrug: [30, 0], facepalm: [46, 0], startled: [30, 0.12], wave: [70, 0], cheer: [56, 0.12], clap: [80, 0], laugh: [1500, 0.35], give: [44, 0.2], throw: [16, 0], swing: [16, 0], beg: [70, 0.5], run: [12, 0] };
/** the mouth of somebody who laughs is open and goes, whoever speaks meanwhile; 0: they do not laugh */
export const laughs = (act: { name: string } | undefined, g: number): number => (act && plainName(act.name) === "laugh" ? 0.55 + 0.45 * Math.abs(Math.sin(g * 0.42)) : 0);
export const plainName = (n: string) => n.replace(/^(?:sit|ground):/, "").replace(/^sit(?=[A-Z])(.)/, (_, c: string) => c.toLowerCase());
/** 0..1 how far somebody has let go of an act that began `age` frames (at 30 a second) ago; `slow` an old or heavy body takes longer */
export const letGo = (name: string, age: number, slow = 1): number => { const s = STRUCK[plainName(name)]; return s ? smooth((age - s[0] * slow) / (24 * slow)) : 0; };
/** 0..1 how far a pose turns the body to the side, so an arm held straight out is seen (recipe/solve.ts `forward`) */
export const outward = (p: Pose): number => { const k = (a: number, b: number, v: number) => smooth((v - a) / (b - a)); return k(0.55, 0.9, sin(p.armN[0])) * k(0.5, 0.9, sin(p.armN[1])); };
