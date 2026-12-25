import type { LightMove, LightPlan, Shade } from "../../../../remotion/stage/lightplan";
import { clamp, close, during, has, hook, mid, only, people, plainTalk, styleOwn, type Pic, type Sc } from "./kit";

/**
 * The keeper of the lamp. Nothing is cut that the light could do: headlights cross, a door opens a slab, a lamp comes nearer,
 * gutters, goes out. The plan is ONE lamp for the shot (stage/lightplan.ts) with every change of it, and the shadows that
 * tell what is not shown. A change of light every two seconds or so, and none longer dark than 0.8 s.
 */
const r3 = (v: number) => Math.round(v * 1000) / 1000;
const CARRIAGE = /\btrain|\bbus\b|carriage|berth|compartment|ট্রেন|বাস(?:ে|ের)?(?![\u0980-\u09ff])|রেল/i, wordsOf = (s: Sc) => `${s.f.line} ${s.c.t.scenes[s.f.i]?.shot ?? ""} ${s.c.t.title ?? ""}`;
/** only what was built of boards: "he gave up" and "the foam came down" are something else */
const BUILT = "(?:the whole thing|(?:book)?shel(?:f|ves)|cupboard|wardrobe|table|bench|bed|chair|ladder|tent|hut|roof|scaffold(?:ing)?|তাক|আলমারি|টেবিল|খাট|চেয়ার|মই|মাচা|ছাদ)", DOWN = new RegExp(`${BUILT}[^.!?।]{0,30}?(gave up|gives up|gave way|collaps|fell apart|falls apart|came (?:crashing |tumbling )?down|toppl|ভেঙে পড়|ভাইঙ্গা পড়|ধসে|হুড়মুড়)`, "i");
/** what the words say somebody has in mind: their shadow already does it */
const WISHES: readonly (readonly [RegExp, string])[] = [[/\b(?:cr[ey]pt|creep|sneak|tiptoe|stole|thief)|চুপি|চোর/i, "tiptoe"], [/danc|cheer|\bwon\b|নাচ|জিত/i, "cheer"], [/hungry|starv|begg|please|খিদা|ক্ষুধা|মিনতি/i, "beg"], [/afraid|scared|terrified|hid\b|hiding|ভয়|লুকা/i, "hide"], [/furious|angry|shout|রাগ|রেগে/i, "swing"], [/laugh|giggl|হাসি|হেসে|হাসল/i, "laugh"], [/\bcr(?:y|ied|ying)\b|tears|wept|কাঁদ|কান্না/i, "cry"], [/wonder|thought|think|remember|wanted|wish|ভাব|মনে পড়|চাই/i, "think"], [/tired|exhausted|asleep|ঘুম|ক্লান্ত/i, "slump"]];
type Lamp = Omit<LightPlan, "moves" | "shades">;
/** which lamp burns in this place at this hour, and where it hangs */
function lampOf(s: Sc): Lamp {
  const left = s.rnd("side") < 0.5, x = left ? 0.26 : 0.74, words = `${s.f.line} ${s.c.t.scenes[s.f.i]?.shot ?? ""}`;
  if (s.is === "space") return { lamp: "void", x, y: 0.2, r: 0.12, k: 1 }; if (s.is === "water") return { lamp: "deep", x: 0.5, y: 0.08, r: 0.5, k: 0.8 }; if (s.is === "flood") return { lamp: "rain", x, y: 0.24, r: 0.6, k: 0.85, mask: s.f.indoor ? "window" : "none" };
  if ((s.f.shot.vfx ?? []).some((q) => /rain|storm/.test(q.kind)) || /\brain|storm\b|বৃষ্টি|ঝড়/i.test(words)) return { lamp: "rain", x, y: 0.22, r: 0.65, k: 0.8 };
  // on and beside brown water the light is the storm's, until it is over
  const wet = (s.f.shot as { world?: { medium?: { parts?: { kind?: string; region?: string }[] } } }).world?.medium?.parts?.some((q) => q.kind === "water" && q.region === "below"); if (wet && !s.f.indoor && !s.f.night) return { lamp: s.ending ? "dawn" : "rain", x, y: 0.2, r: 0.7, k: 0.95 };
  if (s.f.indoor) return /hospital|office|corridor|হাসপাতাল|অফিস/i.test(words) ? { lamp: "tube", x: 0.5, y: 0.1, r: 0.5, k: 0.85, mask: "none" } : s.f.night || /\bnight\b(?! ?stand)|\bmidnight|রাত/i.test(words) ? { lamp: "oil", x, y: 0.36, r: 0.5, k: 0.9 } : { lamp: "day", x, y: 0.28, r: 0.65, k: 0.9, mask: s.f.door && !s.f.window ? "door" : "window" };
  return s.f.night ? { lamp: "moon", x, y: 0.16, r: 0.6, k: 0.8 } : s.opening || s.ending ? { lamp: "ember", x, y: 0.42, r: 0.75, k: 0.95 } : { lamp: "day", x, y: 0.2, r: 0.9, k: 0.95 };
}
function plan(s: Sc, pics: readonly Pic[]): LightPlan {
  const lamp = lampOf(s), moves: LightMove[] = [], shades: Shade[] = [], other = r3(1 - lamp.x), fr = (n: number) => n / s.frames;
  const add = (p: Pic, at: number, frames: number, kind: LightMove["kind"], o: Partial<LightMove> = {}) => { const t = p.t + p.d * at; moves.push({ t: r3(t), d: r3(Math.min(fr(frames), Math.max(fr(3), 1 - t))), kind, ...o }); };
  const shade = (p: Pic, on: Shade["on"], from: number, to: number, alone?: boolean, inner?: boolean) => { const who = p.v.frame[0] ?? p.m?.who ?? s.f.here[0]; if (who) shades.push({ t: p.t, d: p.d, who, on, from, to, ...(alone ? { alone } : {}), ...(inner ? { inner } : {}) }); };
  // where the lamp stands after a cut: never two pictures with the same light
  pics.forEach((p, i) => {
    const x = i % 2 ? other : lamp.x, sec = p.d * s.sec; if (i) add(p, 0, 1, "approach", { x, y: r3(clamp(lamp.y + (i % 3 === 2 ? 0.14 : 0), 0.06, 0.6)) });
    switch (p.id) {
      case "long-wall": shade(p, "wall", 2.2 - 0.3 * p.n, 1.7 - 0.3 * p.n, p.n === 0); add(p, 0.25, 26, "pass", { x: -0.2, y: 0.46, r: 0.2, k: 1, from: s.f.vehicles[0] }); break;
      case "eaten-from-below": add(p, 0.1, sec * 24, "set", { y: r3(lamp.y - 0.06), r: r3(lamp.r * (0.7 - 0.2 * p.n)), k: r3(0.75 - 0.15 * p.n) }); if (!s.real && p.n === 1) add(p, 0.45, 6, "flash"); break;
      case "behind-the-planet": add(p, 0.1, sec * 24, p.n === 1 ? "eclipse" : "rise", p.n === 1 ? {} : { y: 0.12 }); break;
      case "light-from-above": add(p, 0.1, sec * 24, "swing", {}); shade(p, "floor", 1.2, 1.5); break;
      case "floodlit": add(p, 0, 24, "sweep", { x: other }); shade(p, "floor", 1.6, 1.2); break;
      case "blows-on-the-wall": shade(p, "wall", 1.6 + 0.3 * p.n, 1.9 + 0.3 * p.n, p.n === 1); add(p, 0.1, 40, "swing"); break;
      case "lamp-goes-out": if (p.n === p.of - 1) { add(p, 0, 6, "out"); add(p, Math.min(0.5, 0.55 / sec), 10, "on", { x, r: 0.25, k: 0.8 }); } else { add(p, 0.1, sec * 24, "gutter"); shade(p, "wall", 1.2, 2.2); } break;
      case "shadow-first": shade(p, "wall", p.n ? 1.3 : 2.4, p.n ? 1.2 : 1.8, p.n === 0); if (p.n) add(p, 0.05, 20, "approach", { r: r3(lamp.r * 1.2) }); break;
      case "light-finds": if (!p.n) { moves.push({ t: r3(p.t), d: r3(fr(1)), kind: "approach", r: 0.08, k: 0.7 }); add(p, 0.1, 30, "approach", { r: 0.3, k: 1 }); } else add(p, 0, 16, "approach", { r: lamp.r, k: lamp.k }); break;
      case "door-slab": if (!p.n) add(p, 0.06, 36, "door", { x: 0.5, k: 1 }); break;
      case "last-light": case "long-road-end": case "two-shadows": add(p, 0.1, sec * 24, "set", { y: r3(clamp(lamp.y + 0.2, 0, 0.62)), ...(p.n === p.of - 1 ? { k: 0.72, r: r3(lamp.r * 0.75) } : {}) }); shade(p, "floor", 1.2, 1.9); break;
      case "two-on-the-wall": case "bigger-than-he-is": shade(p, "wall", p.n ? 2.1 : 1.2, p.n ? 2.4 : 1.4, false, p.n > 0); add(p, 0.1, 36, "approach", { y: r3(clamp(lamp.y + 0.12, 0, 0.6)) }); break;
      default:
        if (p.m?.purpose === "turn") add(p, 0.1, 24, "approach", { k: 0.6, r: r3(lamp.r * 0.6) }); else if (s.f.moving) add(p, 0.2, 28, "pass", { x: -0.2, y: 0.5, r: 0.2, k: 1 }); else if (lamp.lamp === "oil") add(p, 0.2, Math.min(50, sec * 20), "gutter"); else if (sec > 1.6) add(p, 0.1, sec * 24, i % 2 ? "rise" : "set", { y: r3(clamp(lamp.y + (i % 2 ? -0.05 : 0.08), 0.05, 0.62)) });
        if (p.m?.joke) /* the shadow is a giant, the light comes down to its owner, who is small */ { const who = p.v.frame[0] ?? p.m?.who ?? s.f.here[0], cut = Math.min(0.5, 1.2 / sec);
          // (whoever speaks is never hidden: then the giant stands behind them from the start)
          if (who) shades.push({ t: p.t, d: r3(p.d * cut), who, on: "wall", from: 2.5, to: 2.3, ...(who === s.f.say ? {} : { alone: true }) }, { t: r3(p.t + p.d * cut), d: r3(p.d * (1 - cut)), who, on: "wall", from: 2.3, to: 0.8 });
          add(p, cut, 22, "approach", { r: r3(lamp.r * 0.8), y: 0.42 }); } else if (p.v.by === "shadow") shade(p, "wall", 1.5, 1.7);
    }
  });
  // in a train or a bus at night the lights outside go through the carriage, one after the other
  if (s.f.indoor && lamp.lamp === "oil" && CARRIAGE.test(wordsOf(s))) for (let i = 0, at = 0.9 + s.rnd("rail"); at < s.sec - 0.6; at += 2.6 + 0.7 * s.rnd(`rail${i}`), i++) moves.push({ t: r3(at / s.sec), d: r3(Math.min(0.6 / s.sec, 1 - at / s.sec)), kind: "pass", x: -0.2, y: 0.34, r: 0.3, k: 1 });
  // what was built comes down: seen on the wall, over the words that say so
  const text = s.f.line, down = DOWN.exec(text); if (down && s.f.indoor && s.sec > 1.6) { /* it stands 0.8 s, then gives way on the word */ const at = clamp(Math.min(1 - 1.6 / s.sec, (down.index + down[0].length - down[1].length) / Math.max(1, text.length)) - 0.8 / s.sec, 0, 0.9); for (const q of shades) if (q.on === "wall" && q.t + q.d > at) q.d = r3(Math.max(0.01, at - q.t)); shades.push({ t: r3(at), d: r3(1 - at), who: "", on: "wall", from: 1, to: 1, falls: true }); }
  // whoever does not speak answers on the wall: their shadow does what they feel (light at the draw: people.tsx felt)
  const does = s.f.say ? undefined : WISHES.find(([w]) => w.test(text))?.[1], last = pics[pics.length - 1], hears = s.f.here.filter((w) => w !== s.f.say); if (last && !shades.some((q) => q.falls) && s.f.indoor && !s.f.moving && s.sec > 2 && s.f.here.length < 5 && !shades.some((q) => q.on === "wall" && q.t >= last.t - 0.01)) { const who = last.v.frame.find((w) => hears.includes(w)) ?? (s.f.say ? undefined : last.v.frame[0]); if (who && s.f.here.includes(who)) shades.push({ t: r3(last.t + last.d * 0.12), d: r3(last.d * 0.88), who, on: "wall", from: 1.35, to: 1.75, inner: true, ...(does ? { act: does } : {}) }); }
  return { ...lamp, moves: moves.sort((a, b) => a.t - b.t).slice(0, 26), ...(shades.length ? { shades: shades.slice(0, 12) } : {}) };
}
const wall = { yaw: 62 };
export const own = styleOwn({
  id: "lightShadow", projection: "cards", cutOn: "light", lens: 24, lean: 0.24, face: 0.4,
  // the light turns a little about every two and a quarter seconds, never on the same frame in two scenes
  ticks: (s) => { const out: { at: number; kind: "light"; strong?: boolean }[] = [], lead = 0.45 + s.rnd("light") * 0.9; for (let k = 0, at = lead; at < s.sec; k++, at += s.opening ? 0.55 : 1.1 /* the first look is short: there the light may turn sooner */) out.push({ at, kind: "light", strong: k % 2 === 0 }); return out; },
  pages: [
    { id: "long-wall", on: during("chase"), love: 3, cells: [1, 3], pace: [1.7, 1, 1.1], /* (the shadows run alone for longest; cut in equal thirds he fell in with the others' chases) */ looks: [{ ...wall, share: 0.2, who: "all", by: "shadow", move: { kind: "track", amount: 0.2 } }, { yaw: -62, share: 0.27, who: "all", move: { kind: "track", amount: 0.2 } }, { ...wall, share: 0.16, who: "all" }] },
    { id: "eaten-from-below", on: (s, p) => s.is === "flood" && s.stage !== "after" && mid(s, p), love: 3, cells: [1, 3], looks: [{ yaw: 0, share: 0.26, who: "all" }, { ...wall, share: 0.16, who: "all", by: "light" }, { yaw: 30, pitch: 12, share: 0.24, who: "all" }] },
    { id: "still-water", on: (s, p) => s.is === "flood" && s.stage === "after" && mid(s, p), love: 1, looks: [{ ...wall, share: 0.3, who: "ab" }, { yaw: 0, share: 0.18, who: "all", by: "light" }] },
    { id: "behind-the-planet", on: during("space"), love: 2.5, looks: [{ yaw: 20, pitch: -10, share: 0.26, who: "a" }, { ...wall, share: 0.14, who: "all", by: "light" }, { yaw: -30, share: 0.3, who: "a" }] },
    { id: "light-from-above", on: during("water"), love: 2.5, looks: [{ ...wall, share: 0.28, who: "ab" }, { yaw: 10, share: 0.16, who: "all", by: "light" }, { yaw: -62, share: 0.3, who: "a" }] },
    { id: "floodlit", on: during("sport"), love: 1.1, looks: [{ ...wall, share: 0.24, who: "all", by: "shadow" }, { yaw: -20, pitch: -8, share: 0.36, who: "ab" }] },
    { id: "blows-on-the-wall", on: during("fight"), love: 2.8, cells: [1, 3], step: 0.8, looks: [{ ...wall, share: 0.34, who: "ab" }, { yaw: -62, share: 0.38, who: "ab", by: "shadow" }, { yaw: 10, share: 0.24, who: "ab" }] },
    { id: "lamp-goes-out", on: during("fear"), love: 1.1, looks: [{ yaw: 28, share: 0.34, who: "ab" }, { ...wall, share: 0.22, who: "a", by: "shadow" }, { yaw: -20, share: 0.44, who: "a" }] },
    { id: "two-on-the-wall", on: (s, p) => plainTalk(s, p) && people(s, p) > 1, love: 0.75, looks: [{ ...wall, share: 0.32, who: "ab" }, { yaw: 28, pitch: 6, share: 0.42, who: "a" }] },
    { id: "bigger-than-he-is", on: (s, p) => mid(s, p) && has(p, "turn", "deed") && !s.f.moving && people(s, p) > 0, love: 0.75, looks: [{ yaw: 20, share: 0.36, who: "a" }, { ...wall, share: 0.26, who: "ab", by: "shadow" }] },
    { id: "light-finds", on: (s, p) => hook(s, p) && only(p, "hook"), love: 0.85, looks: [{ yaw: 0, share: 0.26, who: "a", by: "light" }, { ...wall, share: 0.34, who: "ab" }] },
    { id: "shadow-first", on: (s, p) => hook(s, p) && people(s, p) > 0, love: 0.85, looks: [{ yaw: 40, share: 0.3, who: "a", by: "shadow" }, { yaw: -10, share: 0.38, who: "ab" }] },
    { id: "door-slab", on: (s, p) => hook(s, p) && s.f.door, love: 0.9, looks: [{ yaw: 0, share: 0.18, who: "all", by: "light" }, { ...wall, share: 0.34, who: "ab" }] },
    { id: "last-light", on: close, love: 0.8, looks: [{ yaw: 20, share: 0.34, who: "ab" }, { ...wall, share: 0.18, who: "all", by: "light" }] },
    { id: "two-shadows", on: (s, p) => close(s, p) && people(s, p) > 1, love: 0.8, looks: [{ ...wall, share: 0.36, who: "ab" }, { yaw: 0, share: 0.2, who: "ab", by: "shadow" }] },
  ],
  draw: (s, pics) => plan(s, pics),
});
