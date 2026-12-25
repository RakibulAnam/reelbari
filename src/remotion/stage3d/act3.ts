import { type Acting, type Body, type Recipe } from "../recipe";
import { ageLook, stoopPose } from "../stage/alive";
import type { ActorNow, Play } from "../stage/play";
import type { Placing } from "../recipe/act";
import { actingFor } from "../stage/styles/figure";
import { partAt, raised, spotsOf, upHigh } from "../stage/styles/figure/where";

/**
 * Where one hand meets somebody else's body. A thing goes over in the open between the two, as high as the shorter one's
 * chest, so no sleeve crosses a face; a phone held to an ear comes to the side of the head that is nearer, past no nose.
 */
function meets(me: ActorNow, who: ActorNow, part: string, held = 0): { x: number; y: number } | null {
  const a = me.at, b = who.at; if (!a || !b || me.pose.hip < 100 || Math.abs(me.pose.lean) > 45 || Math.abs(who.pose.lean) > 45) return null; const s = who.x > me.x ? 1 : -1;
  // a cup stops before the lips, and a hand on a cheek lies along the jaw: the face stays to be seen
  if (part === "mouth" && held) return { x: who.x + b.head.x - s * (b.r * 1.12 + held * 0.3), y: who.y + b.chin.y + held * 0.4 };
  if (/^(?:cheek|face|chin)$/.test(part)) return { x: who.x + b.head.x - s * b.r * 1.2, y: who.y + b.head.y + b.r * 0.85 };
  if (part === "ear") return { x: who.x + b.head.x - s * b.r * (held ? 1.3 : 1.25), y: who.y + b.head.y + b.r * (held ? 0.12 : 1.2) }; // (an empty hand there goes with a whisper: under the ear, the eyes stay free)
  if (part !== "front" && part !== "hand" || who.pose.hip < 100) return null;
  const l = me.x + s * a.half, r = who.x - s * b.half, lap = (r - l) * s < 0 ? 0 : 0.5; return { x: l + (r - l) * lap, y: Math.max(me.y + a.belly.y, who.y + b.belly.y) - 34 };
}
/** the actor as the body sits on its spot: somebody carried is put up to the seat the bind gave them */
export const drawnAt = (a: ActorNow, bound: number, on: boolean): ActorNow => { const r = raised(a, on && bound > 0.5 && !a.ride); return r === a || a.lift ? r : { ...r, lift: { dx: 0, dy: a.y - r.y } as ActorNow["lift"] }; };
/**
 * What the stage says about somebody now (stage/perform.ts has acted it already), as an acting for their body: a hand at
 * work goes to what it works on, and hands a bind or a ride holds keep still.
 */
export function actingFor3(a: ActorNow, body: Body, px: number, o: { talk: number; blink: boolean; floorPx?: number; held: number; frame: number; speaking: boolean; links: number; seed: number; sec: number; recipe: Recipe; touch?: Play["touch"][string]; /** something flies at them: how far their arms have come up before the face */ shield?: number; /** the far hand does the reaching and the holding this shot: held up to somebody's ear, the near arm would turn their own back on us */ far?: boolean; self: ActorNow; actors: ActorNow[] }): Acting {
  const over = !o.far && !a.held && !!o.touch && o.links < 0.5 && body.form === "upright" && body.limbs.filter((l) => l.use === "arm").length > 1 && upHigh(o.self, o.touch); let p = o.far || over ? { ...a.pose, armN: [18, 26] as [number, number] } : a.pose; const free = !a.ride && o.links < 0.5, t = o.frame, old = ageLook(a.tune?.age).stoop;
  p = stoopPose(p, old);
  // leaning in at somebody: no deeper than a scolding bow, the fists back, not a body hung over like a coat
  if (free && !o.far && p.lean > 26 && p.lean < 55 && p.hip > 150 && p.armN[0] + p.armN[1] < 40 && !((o.touch?.k ?? 0) > 0.02)) { const k = Math.min(1, (p.lean - 26) / 12); const s = 1 - 0.7 * k; p = { ...p, legN: [p.legN[0] * s, p.legN[1] * s], legF: [p.legF[0] * s, p.legF[1] * s], hip: p.hip + (224 - p.hip) * (1 - s), lean: 26 + (p.lean - 26) * 0.2, armN: [p.armN[0] - 38 * k, p.armN[1] + 34 * k], armF: [p.armF[0] - 34 * k, p.armF[1] + 20 * k] }; }
  // both arms fold up in front, never stretched out at whoever threw it
  if (o.shield) { const k = Math.min(1, o.shield * 1.6), m = (x: number, y: number) => x + (y - x) * k, r = o.self.pose; p = { ...p, lean: m(r.lean, -8), armN: [m(24, 62), m(70, 172)], armF: [m(20, 74), m(64, 178)] }; }
  // a hand held out goes in under the face of a shorter one who stands there, not into it (measured on the drawn body, only when it comes near)
  if (free && a.at && p.lean > -40 && p.armN[0] + p.armN[1] > 60 && p.armN[0] < 130 && (o.touch?.k ?? 0) < 0.3) for (const q of o.actors) {
    if (q.who === a.who || !q.at || (q.x - a.x) * a.face <= 0) continue; const hx = q.x + q.at.head.x - a.x, hy = q.y + q.at.head.y - a.y, R = q.at.r * 1.5 + 0.04 * px, n0 = p.armN;
    const far = (h: { x: number; y: number }) => Math.hypot(h.x - hx, h.y - hy); if (Math.abs(hx) > R * 1.4 + 0.5 * px) continue;
    let k = 1; const drawn = (v: number) => far(spotsOf({ ...a, pose: { ...p, armN: [n0[0] * v, n0[1] * v] } }, o.recipe, o.sec).hand); while (k > 0.25 && drawn(k) < R) k -= 0.075; if (k < 1) p = { ...p, armN: [n0[0] * k, n0[1] * k] };
  }
  // a hand at work: somebody's cheek, the cup on the table
  const reach: { by: 0 | 1; at: { x: number; y: number }; k: number }[] = [], T = o.touch;
  if (T?.part === "mouth" && a.thingPx && body.form !== "upright") reach.push({ by: 0, at: T.at, k: T.k ?? 1 });
  if (T && !(a as ActorNow & Placing).touches?.some((q) => q.deed) && (T.k ?? 0) > 0.02 && T.part !== "foot" && !a.ride && !a.thingPx) {
    const [id, part] = (T.target ?? "").split("."), who = id === "self" ? o.self : o.actors.find((q) => q.who === id), to = { ...((who && part ? (who !== o.self && meets(o.self, who, part, o.held)) || partAt(who, part) : null) ?? T.at) }; // a hand held up is the outer one, above and beside the head: it never crosses its own face
    if (who && who !== o.self && /^(?:hair|head)$/.test(part ?? "") && who.at) { to.x = who.x + who.at.head.x + Math.sign(a.x - who.x || 1) * who.at.r * 0.8; to.y = who.y + who.at.head.y - who.at.r * 0.35; }
    // a voice message, a microphone: before the chin, not over the face
    if (part === "mouth" && who === o.self && who.at && /phone|mobile|\bmic/i.test(String(a.held ?? ""))) { to.x = who.x + who.at.head.x + who.face * who.at.r * 1.15; to.y = who.y + who.at.head.y + who.at.r * 1.75; }
    if (part === "wave" && who === o.self && who.at) { const r = who.at.r, s = o.held ? who.face : -who.face, up = 1 - (T.k ?? 1); /* on its way up it swings out to the side, not past the eyes */ to.x = who.x + who.at.head.x + s * r * (2 + 2.4 * up); to.y = who.y + who.at.head.y - r * (0.5 - 2.6 * up); }
    const to2 = { x: to.x + a.face * 16 + (T.off2?.x ?? 0), y: to.y + 10 + (T.off2?.y ?? 0) }; if (T.off && !(part === "hand" && who !== o.self)) { to.x += T.off.x; to.y += T.off.y; }
    if (part === "wave" && who) to.x += Math.sin(t / 3.1) * 34 * (T.kind === "wipe" && !T.off ? 1 : 0); reach.push({ by: T.part === "grasper2" && !(id === "self" && !o.held && /^(?:front|chest|belly)$/.test(part ?? "")) ? 1 : 0, at: to, k: T.k ?? 1 }); if (T.part === "graspers") reach.push({ by: 1, at: to2, k: T.k ?? 1 });
  }
  if (o.far || over) for (const r of reach) r.by = 1;
  const out = actingFor({ recipe: o.recipe, a: { ...a, pose: p }, talk: o.talk, blink: o.blink, sec: o.sec, floorPx: o.floorPx, reach, held: o.held ? { node: null, size: o.held } : null }, body, px);
  return o.far && out.hold ? { ...out, hold: out.hold.map((q) => ({ ...q, by: 1 as const })) } : out;
}
