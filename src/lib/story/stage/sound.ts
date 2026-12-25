import type { Shot } from "../../../remotion/stage/types";
import { pieceId } from "../../studio/brief";
import type { Scene } from "./scene";
import { airOf } from "./world";
/** Sound words, shakes and noises from deeds and world, and the air of the shot: fields to be laid over the finished shot. */
export function soundOf(S: Scene, shot: Shot): Partial<Shot> {
  // what stands in the set as a piece of it does not lie there a second time as a thing
  const own = new Set(S.L.placed.flatMap((p) => [p.id, p.thing ?? ""])), lays = shot.lays?.filter((k) => !own.has(pieceId(k.thing)) && !own.has(k.thing));
  return { ...airOf(S), ...(lays && lays.length !== shot.lays!.length ? { lays } : {}) };
}
