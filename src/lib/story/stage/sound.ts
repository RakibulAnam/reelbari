import type { Shot } from "../../../remotion/stage/types";
import { pieceId } from "../../studio/brief";
import { aftersOf } from "./parts";
import type { Scene } from "./scene";
import { airOf } from "./world";
/** Sound words, shakes and noises from deeds and world, and the air of the shot: fields to be laid over the finished shot. */
export function soundOf(S: Scene, shot: Shot): Partial<Shot> {
  // what stands in the set as a piece of it does not lie there a second time as a thing
  const own = new Set(S.L.placed.flatMap((p) => [p.id, p.thing ?? ""])), lays = shot.lays?.filter((k) => !own.has(pieceId(k.thing)) && !own.has(k.thing));
  // a piece that opens or shuts by itself: a lift, a gate, a lid. It stays so, and it was the other way before
  const keys = S.told.deeds.flatMap((d) => { const s = S.at(d.at), by = S.isOne(d.who), id = pieceId(by ? d.to ?? "" : d.who); if (!/^(?:open|close)$/.test(d.do) || !own.has(id) || s < 0 || s > S.sec) return []; const v = d.do === "open" ? 1 : 0; return [{ t: 0, piece: id, open: 1 - v, over: 0.01 }, { t: S.T(s), piece: id, open: v, over: 0.9 }]; });
  const all = [...keys, ...aftersOf(S)]; return { ...(all.length ? { setKeys: [...(shot.setKeys ?? []), ...all].slice(0, 12) } : {}), ...airOf(S), ...(lays && lays.length !== shot.lays!.length ? { lays } : {}) };
}
