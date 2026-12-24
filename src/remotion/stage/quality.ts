import * as React from "react";

/** A reel made by the new directors. Old reels carry no `gen` and keep camera, bodies, cuts and length exactly. */
export const isNew = (t: { gen?: 1 | 2 }) => t.gen === 2;

/** full, calm, figures held, light 3D, small, picture held, hand over */
export type Step = 0 | 1 | 2 | 3 | 4 | 5 | 6;
/**
 * What the customer's device draws, one step for the whole reel. figures: the frames a figure stands at least (its manner may hold it
 * longer). picture: the frames a whole picture stands (stage/heldpicture.ts says where it does not).
 * Never dropped: people who act or speak, faces, hands and held things, captions, what the story names, set-ups, cuts, sound.
 */
export type Quality = { step: Step; still: boolean; figures: 1 | 2 | 3; picture: 1 | 2 | 3; shadow: 2048 | 1024; msaa: boolean; particles: 1 | 0.5; px: 1080 | 720; lite: boolean; crowd: { real: number; cards: number } };
export const ORDER: { flat: readonly Step[]; solid: readonly Step[] } = { flat: [0, 1, 2, 5, 4, 6], solid: [0, 1, 3, 4, 2, 6] };
const FULL: Quality = { step: 0, still: false, figures: 1, picture: 1, shadow: 2048, msaa: true, particles: 1, px: 1080, lite: false, crowd: { real: 14, cards: 40 } };
const LITE = { lite: true, particles: 0.5, crowd: { real: 5, cards: 16 } } as const;
const ADDS: Record<"flat" | "solid", Record<Step, Partial<Quality>>> = {
  // 720 lines hardly help a drawn style (its time goes into shapes, not pixels), so its last rung holds the picture longer too
  flat: { 0: {}, 1: { still: true }, 2: { figures: 2 }, 5: { picture: 2, ...LITE }, 4: { px: 720, picture: 3 }, 3: {}, 6: {} },
  solid: { 0: {}, 1: { still: true }, 3: { shadow: 1024, msaa: false, ...LITE }, 4: { px: 720 }, 2: { figures: 2, picture: 2 }, 5: {}, 6: {} },
};
/**
 * The rungs worth trying. Measured (check:phone): a flat picture is written out and painted whole as soon as anything in it moves, so still
 * grass or held figures save nothing there; only a held picture does. In 3D the light step and the small picture count too.
 */
export const WORTH: { flat: readonly number[]; solid: readonly number[] } = { flat: [0, 3, 4], solid: [0, 2, 3, 4] };
/** adds up everything from rung 0 of ORDER[kind] to this one */
export function qualityAt(kind: "flat" | "solid", rung: number): Quality { return RUNGS[kind][Math.max(0, Math.min(ORDER[kind].length - 1, Math.round(rung) || 0))]; }
const climb = (kind: "flat" | "solid"): Quality[] => { let q = FULL; return ORDER[kind].map((step) => (step ? (q = { ...q, ...ADDS[kind][step], step }) : q)); };
const RUNGS = { flat: climb("flat"), solid: climb("solid") };

// A reel carries its step with it: what works out where people stand is asked far from any component (stage/manner/clock.ts).
const marks = new WeakMap<object, Quality>();
/** the reel, drawn at this step: another object for another step, so nothing kept for the one is taken for the other */
export function atStep<T extends object>(t: T, q: Quality): T { if ((marks.get(t) ?? FULL) === q) return t; const c = { ...t }; marks.set(c, q); return c; }
/** the frames a figure stands at least in this reel, on this device */
export const figuresOf = (t: object): number => marks.get(t)?.figures ?? 1;

// made at the first use, not on import: the server's React has no contexts, and it reads isNew from this file
let ctx: React.Context<Quality> | undefined;
export const qualityContext = (): React.Context<Quality> => (ctx ??= React.createContext(FULL));
/** the reel's step; without a provider = full */
export const useQuality = (): Quality => React.useContext(qualityContext());
