import * as THREE from "three";
import type { Thing } from "../schema";
import { movedFrom, movesOf, turnedBy } from "../prop/moving";
import type { Look3 } from "./look3";
import { thingForm } from "./things3";

/**
 * A thing with moving parts in the round: what stands still is one form, and everything that turns together is another,
 * turned about its own point (a blade round its pole, a lid on its hinge). Built once; a frame only turns them.
 */
export function movingForm(form: (key: string, make: () => THREE.Object3D) => THREE.Object3D, th: Thing, look: Look3): THREE.Group | null {
  const q = movedFrom(th); if (!q) return null;
  const { still, s } = q, moves = movesOf(still.parts), keys = moves.map((m) => (m ? JSON.stringify(m) : "")), out = new THREE.Group(), seed = th.id.length * 7, base = `mv|${th.id}|${still.parts.length}`;
  const a = form(`${base}|still`, () => thingForm(still, look, seed, (_p, i) => !keys[i])); a.position.set(0, 0, 0); a.rotation.set(0, 0, 0); a.scale.setScalar(1); out.add(a);
  for (const key of new Set(keys.filter(Boolean))) {
    const i = keys.indexOf(key), t = turnedBy(moves[i]!, still.parts[i], s); if (t.gone) continue;
    const o = form(`${base}|${key}`, () => thingForm(still, look, seed, (_p, j) => keys[j] === key)), px = (t.x - 50) / 100, py = (100 - t.y) / 100, turn = new THREE.Group();
    o.position.set(-px, -py, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1);
    // round a pole: the blade is laid flat first, a little raised at its front edge, then sent round
    if (t.round !== undefined) { const lie = new THREE.Group(); lie.add(o); lie.rotation.x = -1.15; turn.add(lie); turn.rotation.y = (-t.round * Math.PI) / 180; } else if (t.door !== undefined) { turn.add(o); turn.rotation.y = ((t.x > 50 ? 1 : -1) * t.door * Math.PI) / 180; } else { turn.add(o); turn.rotation.z = (-t.rot * Math.PI) / 180; }
    turn.position.set(px + t.dx / 100, py - t.dy / 100, 0); out.add(turn);
  }
  return out;
}
