import { makePen as make } from "./engine";

/** The door to the pen (engine.ts, which is not type-checked). `setup` answers, for every shot, what a viewer would trip over. */
export type Pen = { setup(reel: unknown): string[][]; draw(ctx: CanvasRenderingContext2D, shot: number, seconds: number, plain?: boolean): void; free(): void; /** the shot in words, as it will really be seen */ tell(shot: number): string; knows(thing: string): boolean; /** it has its own drawing of this very thing (not a stand-in) */ draws(thing: string): boolean; /** it can draw an animal of this kind */ beast(kind: string): boolean; /** somebody can move like this (a pose, a dance, a movement of the kit) */ moves(name: string): boolean; /** how much two people cover each other in a shot, 0 to 1 */ covered(shot: number): number; W: number; H: number };
export const makePen = make as unknown as (face?: string) => Pen;
