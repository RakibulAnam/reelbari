// STUB: only the fingerprint's type; `shots` writes the planner's costs here
import type { SetupId } from "../../../remotion/stage/cam";
import type { TemplateId } from "../../../remotion/schema";
import type { JokeId } from "../../looks/direction/types";

/** What a finished reel used, so that the customer's next one in this style is another film:
 *  { style: "clay", opening: "small-wrong-thing", ending: "wide-three", signatures: ["deadpan"], joke: "lateSmallThing", palette: "dusk", place: "kitchen" } */
export type Fingerprint = { style: TemplateId; opening: SetupId; ending: SetupId; signatures: SetupId[]; joke: JokeId; palette: string; place: string };
