/**
 * A page is printed in few inks, chosen for what happens on it: one for the walls, one for the floor, one dark one. People
 * keep their own colours and stand out from it. The page says which (page.tsx, from the plan); whatever is drawn after it uses that.
 */
export type Inks = { wall: string; floor: string; lid: string; dot: string; /** what is far away fades into it */ far: string };
export const INKS = {
  sun: { wall: "#ffdf9e", floor: "#cdb08c", lid: "#7a3a2c", dot: "#d9824a", far: "#c9dcea" },
  mint: { wall: "#c4e4d6", floor: "#c8b49c", lid: "#1f4a5a", dot: "#5fa8a0", far: "#cfe3ea" },
  rose: { wall: "#f8cdb8", floor: "#bd9a8c", lid: "#5a2742", dot: "#d57f7a", far: "#e6d5dc" },
  tender: { wall: "#f3d9c0", floor: "#b5a096", lid: "#54465e", dot: "#c79a88", far: "#d9d6e2" },
  cold: { wall: "#8fa9c2", floor: "#76829a", lid: "#15101c", dot: "#33446a", far: "#a9b9d0" },
  /** no air: a black sky with stars, grey ground */
  space: { wall: "#8d8fb0", floor: "#6f6d88", lid: "#0b0818", dot: "#3a3560", far: "#4a4672" },
  hot: { wall: "#ffc94d", floor: "#d09a72", lid: "#15101c", dot: "#d6301f", far: "#f3d7a6" },
} satisfies Record<string, Inks>;
export type InkId = keyof typeof INKS;
/** a weak device (the last steps of stage/quality.ts): fewer and bigger dots, one pass of ink where there were three. Said by the page, like the inks */
let weak = false;
export const setWeak = (v: boolean): void => { weak = v; };
export const isWeak = (): boolean => weak;
let now: InkId = "sun";
export const setInks = (id: string | undefined): void => { now = id && Object.hasOwn(INKS, id) ? (id as InkId) : "sun"; };
export const inkId = (): InkId => now;
export const inksNow = (): Inks => INKS[now];
