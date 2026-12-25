/** how high, in stage px, a thing that stands about may be drawn: what is higher than a person keeps its own height */
export const highest = (height: number | undefined | null, back?: boolean): number => ((height ?? 0) > 1.2 ? Math.max(back ? 420 : 260, height! * 540) : back ? 420 : 260);
