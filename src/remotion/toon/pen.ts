import { makePen as make } from "./engine";

/** The door to the pen (engine.ts, which is not type-checked). `setup` answers, for every shot, what a viewer would trip over. */
export type Pen = { setup(reel: unknown): string[][]; draw(ctx: CanvasRenderingContext2D, shot: number, seconds: number, plain?: boolean): void; free(): void; knows(thing: string): boolean; W: number; H: number };
export const makePen = make as unknown as (face?: string) => Pen;
