/**
 * The pictures the strangers praised, kept (keep/*.json): the few scenes of a finished film they were in and what was seen
 * there. Whoever changes the engine sees at once that a good picture has gone: somebody is missing, stands otherwise, has
 * their face turned away, let go of what they held, or is much larger, smaller or elsewhere in the picture.
 */
import type { Any } from "./run";
import type { Seen } from "./types";

export type Person = { who: string; /** share of the looks */ there: number; pose: string; posed: number; face: number; holds: string[]; touches: string[]; /** middle and height in the picture */ x: number; y: number; h: number };
export type Kept = { name: string; why: string; from: number; to: number; people: Person[]; world: string[]; timeline: Any };
const top = (v: string[]): [string, number] => { const n = new Map<string, number>(); for (const x of v) n.set(x, (n.get(x) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1])[0] ?? ["", 0]; }, mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length), r2 = (v: number) => Math.round(v * 100) / 100;

export function peopleOf(seen: Seen, from: number, to: number): { people: Person[]; world: string[] } {
  const looks = seen.looks.filter((l) => l.t >= from && l.t <= to), n = Math.max(1, looks.length), ids = [...new Set(looks.flatMap((l) => l.bodies.filter((b) => !b.thing && b.inside > 0.35).map((b) => b.who)))];
  return { world: [...new Set(looks.flatMap((l) => l.world))].sort(), people: ids.map((who) => { const b = looks.flatMap((l) => l.bodies.filter((q) => q.who === who && q.inside > 0.35)), [pose, k] = top(b.map((q) => q.pose)); return { who, there: r2(b.length / n), pose, posed: r2(k / b.length), face: r2(b.filter((q) => q.face).length / b.length), holds: [...new Set(b.flatMap((q) => q.holds.map((h) => h.split(" ")[0])))].sort(), touches: [...new Set(b.flatMap((q) => (q.touches ? [q.touches] : [])))].sort(), x: r2(mean(b.map((q) => (q.box[0] + q.box[2]) / 2))), y: r2(mean(b.map((q) => (q.box[1] + q.box[3]) / 2))), h: r2(mean(b.map((q) => q.box[3] - q.box[1]))) }; }).filter((p) => p.there >= 0.3) };
}
/** what is no longer as it was praised; empty: the picture is still there */
export function lost(k: Kept, seen: Seen): string[] {
  const now = peopleOf(seen, k.from, k.to), out: string[] = [];
  for (const p of k.people) {
    const q = now.people.find((x) => x.who === p.who); if (!q) { out.push(`${p.who} is not there`); continue; }
    if (q.there < p.there - 0.3) out.push(`${p.who} is there for ${q.there}, was ${p.there}`); if (q.pose !== p.pose && p.posed > 0.6) out.push(`${p.who} ${q.pose}s, was ${p.pose}`); if (q.face < p.face - 0.35) out.push(`${p.who}'s face is seen for ${q.face}, was ${p.face}`);
    for (const h of p.holds) if (!q.holds.includes(h)) out.push(`${p.who} no longer holds ${h}`); for (const h of p.touches) if (!q.touches.includes(h)) out.push(`${p.who} no longer touches ${h}`);
    if (Math.abs(q.x - p.x) > 0.15 || Math.abs(q.y - p.y) > 0.15) out.push(`${p.who} is elsewhere in the picture`); if (q.h < p.h * 0.7 || q.h > p.h * 1.45) out.push(`${p.who} is ${q.h} of the picture high, was ${p.h}`);
  }
  for (const w of k.world) if (!now.world.includes(w)) out.push(`the world is no longer ${w}`);
  return out;
}
