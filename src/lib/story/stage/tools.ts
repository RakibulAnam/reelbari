import type { Step } from "../../../remotion/stage/types";
import type { Told } from "../types";
import type { Scene } from "./scene";
/** What the rows of hands.ts, together.ts and face.ts share. */
export type D = Told["deeds"][number];
/** what somebody carries in front of them with both hands, by its English id; everything else is a thing for one hand */
const BIG = /\b(?:painting|picture|portrait|canvas|frame|mirror|box|crate|carton|chest|parcel|basket|trunk|suitcase|drum|pot|tray|sign|board|poster|banner|sack|pumpkin|watermelon|trophy|cake|tv|radio|harmonium|blanket|quilt|pillow|guitar|baby)\b/;
/** long and thin: one hand has it, however long it is */
const THIN = /\b(?:stick|staff|cane|rod|pole|spear|sword|broom|mop|oar|paddle|bat|racket|whip|rope|flag|torch|lathi)\b/;
export const isBig = (S: Scene, id: string | undefined): boolean => !!id && (BIG.test(id.replace(/[-_]+/g, " ")) || (S.t.things?.find((x) => x.id === id)?.height ?? 0) > 0.62 && !isShade(id) && !THIN.test(id.replace(/[-_]+/g, " ")));
export const isShade = (id: string | undefined): boolean => /umbrella|parasol/.test(id ?? "");
/** who has a thing at a second of the scene, or just before it */
export const holderOf = (S: Scene, id: string | undefined, s: number): string | undefined => { const h = id && S.told.holds.find((q) => q.v.thing === id && S.at(q.a) <= s + 0.02 && S.at(q.b) > s + 0.02); return h ? S.who(h.v.who)[0] : undefined; };
/** what somebody has in their hands then */
export const inHand = (S: Scene, who: string, s: number): string | undefined => S.told.holds.find((q) => /^hands?$/.test(q.v.at) && S.who(q.v.who).includes(who) && S.at(q.a) <= s + 0.02 && S.at(q.b) > s + 0.02)?.v.thing;
/** until when this body has nothing new to do, or the end of the scene */
export const freeTill = (S: Scene, who: string, s: number): number => Math.min(S.sec, ...S.told.deeds.filter((d) => S.who(d.who).includes(who) && /* (something is ready: no hand moves for it) */ !(d.made && d.do === "other" && d.then) || S.who(d.to ?? "").includes(who)).map((d) => S.at(d.at) - 0.35).filter((x) => x > s + 0.2));
/** whether hands are at work then */
export const busy = (S: Scene, who: string, a: number, b: number): boolean => S.steps.some((x) => x.who === who && x.do !== "look" && x.t * S.sec < b && (x.t + x.d) * S.sec > a) || S.acts.some((x) => (x.who === who || x.to === who) && x.t * S.sec > a - 0.5 && x.t * S.sec < b + 0.3);
/** a hand (or both) gets to its place just before the word and works there until `till`: a step of its own would only be there after a third of its time */
export function work(S: Scene, who: string, s: number, till: number, x: Omit<Step, "t" | "d" | "who">): void {
  const a = Math.max(0, s - 0.45), { path, ...to } = x; void path; if (s > 0.12) S.step(who, a, Math.max(0.1, s - 0.04 - a), { ...to, do: "reach" }); if (till - s > 0.15) S.step(who, s > 0.12 ? s : 0, till - (s > 0.12 ? s : 0), x);
}
