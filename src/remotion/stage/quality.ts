// STUB: every rung is step 0 (full); `ladder` measures and fills the others
import * as React from "react";

/** A reel made by the new directors. Old reels carry no `gen` and keep camera, bodies, cuts and length exactly. */
export const isNew = (t: { gen?: 1 | 2 }) => t.gen === 2;

/** full, calm, figures held, light 3D, small, picture held, hand over */
export type Step = 0 | 1 | 2 | 3 | 4 | 5 | 6;
/**
 * What the customer's device draws, one step for the whole reel. figures: frames a figure stands, on top of its manner.
 * Never dropped: people who act or speak, faces, hands and held things, captions, what the story names, set-ups, cuts, sound.
 *   step 2: { step: 2, still: true, figures: 2, picture: 1, ... }: figures stand for 2 frames, the layer named in ArtStyle.fullRate runs on
 */
export type Quality = { step: Step; still: boolean; figures: 1 | 2 | 3; picture: 1 | 2 | 3; shadow: 2048 | 1024; msaa: boolean; particles: 1 | 0.5; px: 1080 | 720; lite: boolean; crowd: { real: number; cards: number } };
export const ORDER: { flat: readonly Step[]; solid: readonly Step[] } = { flat: [0, 1, 2, 5, 4, 6], solid: [0, 1, 3, 4, 2, 6] };
const FULL: Quality = { step: 0, still: false, figures: 1, picture: 1, shadow: 2048, msaa: true, particles: 1, px: 1080, lite: false, crowd: { real: 14, cards: 40 } };
/** adds up everything from rung 0 of ORDER[kind] to this one */
export function qualityAt(_kind: "flat" | "solid", _rung: number): Quality { return FULL; }

// made at the first use, not on import: the server's React has no contexts, and it reads isNew from this file
let ctx: React.Context<Quality> | undefined;
export const qualityContext = (): React.Context<Quality> => (ctx ??= React.createContext(FULL));
/** the reel's step; without a provider = full */
export const useQuality = (): Quality => React.useContext(qualityContext());
