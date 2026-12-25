import type { Scene } from "./scene";
import { holderOf, work, type D } from "./tools";

/** the last steps to somebody before the word, for whoever can walk and stands further off than an arm's length */
export function near(S: Scene, who: string, to: string, s: number, gap: number): void {
  const me = S.mem.men.get(who)!, other = S.mem.men.get(to)!, still = me.loc.kind === "floor" || me.loc.kind === "high"; if (!still || me.is.pose !== "stand" || other.loc.kind === "floor" && me.loc.row !== other.loc.row || Math.abs(me.loc.x - other.loc.x) < gap + 0.08 || s < 0.5) return;
  const x = other.loc.x + (me.loc.x > other.loc.x ? gap : -gap); me.loc = { ...me.loc, x, at: S.floor(x, false, me.loc.row ?? (me.loc.kind === "high" ? 1480 : 1610)) }; S.key(who, Math.max(0.02, s - 0.9), { at: me.loc.at, walk: true });
}
/** Two bodies at once: hand over, hug, take a hand, pull, push. false: not one of these. `to` is a person who is in the picture. */
export function withSomebody(S: Scene, who: string, to: string, d: D, s: number): boolean {
  const pre = Math.max(0, s - 0.4), { sec } = S, thing = S.drawn(d.with), other = S.mem.men.get(to), me = S.mem.men.get(who)!; if (!other || other.loc.kind === "off") return false; const full = () => { S.rungs[d.n] = "a"; return true; }, still = (k: string) => k !== "floor" && k !== "high";
  switch (d.do) {
    case "hug": {
      const end = Math.min(sec, s + 2.6); S.turn(who, to, pre); S.turn(to, who, pre);
      near(S, who, to, s, 0.42); if (me.is.pose !== "stand" && other.is.pose === "stand") near(S, to, who, s, 0.42);
      if (still(other.loc.kind) || other.is.pose !== "stand" || me.is.pose !== "stand") { work(S, who, s, end, { do: "hold", part: "graspers", target: `${to}.shoulder` }); return full(); }
      work(S, who, s, end, { do: "hold", part: "graspers", target: `${to}.back` }); work(S, to, s + 0.1, end, { do: "hold", part: "graspers", target: `${who}.back` }); return full();
    }
    case "give": if (!thing) return false; S.acts.push({ t: S.T(s), kind: "give", who, thing, to }); S.turn(to, who, pre); keeps(S, to, thing, s); return full();
    case "take": { const from = thing && holderOf(S, d.with, s - 0.1); if (!thing || from !== to) return false; S.acts.push({ t: S.T(s), kind: "give", who: to, thing, to: who }); S.turn(to, who, pre); keeps(S, who, thing, s); return full(); }
    // laid round somebody's shoulders, or put into their hand
    case "put": { const on = S.told.holds.find((h) => h.v.thing === d.with && S.who(h.v.who)[0] === to && Math.abs(S.at(h.a) - s) < 0.05)?.v.at; if (!on || on === "pocket") return false; if (/^hands?$/.test(on) && thing) return withSomebody(S, who, to, { ...d, do: "give" }, s); near(S, who, to, s, 0.5); work(S, who, s, Math.min(sec, s + 0.9), { do: "hold", part: "graspers", target: `${to}.${on === "head" ? "hair" : on === "eyes" ? "eyes" : "shoulder"}`, amount: 0 }); return full(); }
    case "touch": case "wipe": case "reach": case "hold": if (thing && d.do !== "wipe") return false; { near(S, who, to, s, d.part === "mouth" || d.do === "wipe" ? 0.5 : 0.62); const low = me.is.pose !== "stand" && other.is.pose === "stand"; if (low) near(S, to, who, s, 0.4); /* (who sits, kneels or lies stays: the other one comes and bends down with a hand) */ const at = d.part === "head" ? "hair" : d.part === "mouth" ? "mouth" : d.part === "back" ? "shoulder" : d.do === "wipe" ? "cheek" : "hand", len = Math.min(sec - pre, 2.2); work(S, who, s, pre + len, { do: d.do === "wipe" ? "wipe" : "hold", part: "grasper", target: `${to}.${at}`, amount: d.do === "wipe" ? 0.4 : 0 }); if (at === "hand" && !S.told.holds.some((h) => S.who(h.v.who)[0] === to && S.at(h.a) < s && S.at(h.b) > s)) work(S, to, Math.max(0.13, s - 0.1), pre + len, { do: "hold", part: "grasper", ...(low ? { target: `${who}.front` } : { target: "self.front", amount: 0 }) }); /* (their hand comes up to be taken: nobody bends down for it) */ S.step(to, s + 0.2, 1, { do: "look", target: who }); return full(); }
    case "push": S.step(who, pre, 0.4, { do: "reach", part: "graspers", target: `${to}.shoulder` }); S.step(who, s, 0.6, { do: "push", part: "graspers", target: `${to}.shoulder` }); return full();
  }
  return false;
}
/** whoever has been given something looks at it, and keeps it before them: with both hands when it is big */
export function keeps(S: Scene, who: string, thing: string, s: number) {
  const a = s + 0.55; if (a > S.sec - 0.3) return; S.step(who, a, Math.min(1.3, S.sec - a), { do: "look", target: thing });
}
