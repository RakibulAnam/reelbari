import type { LayKey } from "../../remotion/stage/types";
import { stuffIn } from "../../remotion/prop/stuff";
import { isStream, streamOf } from "./first";
import { wornKindOf } from "../../remotion/stage/worn";
import type { Scene } from "./stage/scene";
import { metres, px } from "./stage/spots";
import type { Mark } from "./types";

/**
 * WHAT LIES ON THE FLOOR STAYS THERE. A scene looks for a free spot for each thing by itself; the next scene in the same place would find
 * another one, and the sack would have moved while nobody touched it. And what was tipped out lies before the feet of whoever tipped it.
 */
const KEPT = new WeakMap<object, Map<string, string>>();
/** cream off the mouth, flour from her face: what it is and that it is on the face */
const ONFACE = /\b(cream|flour|chocolate|jam|sauce|ketchup|mud|milk|honey|paint|ink|dust|soot|syrup|curry|icing|soup|ash)\b.*\b(?:from|off) (?:his|her|its|their|the) (?:own )?(?:mouth|lips?|face|chin|cheeks?|nose|forehead)\b/;
const free = (l: LayKey): boolean => !!l.at?.startsWith("@") && !l.lift && !l.wall && !l.under;
export function onGround(S: Scene): void {
  const had = KEPT.get(S.o.rec) ?? new Map<string, string>(); KEPT.set(S.o.rec, had); const { told } = S, rec = S.o.rec;
  const since = (id: string, s: number): Mark | undefined => (told.lies[id] ?? []).filter((q) => (S.at(q.a) < 0 ? q.a.s <= S.a.s : S.at(q.a) <= s + 0.7)).pop()?.a, name = (th: string) => Object.keys(rec.things).find((k) => S.drawn(k) === th) ?? th;
  for (const d of told.deeds) for (const id of Object.keys(d.then ?? {})) {
    if (!id.endsWith("-spill")) continue; const th = S.drawn(id), who = S.who(d.who)[0], m = S.mem.men.get(who), s = S.at(d.at); if (!th || !m || s < 0 || s > S.sec) continue;
    const at = S.keys[who]?.filter((k) => k.at?.startsWith("@") && k.t * S.sec <= s + 0.1).sort((a, b) => a.t - b.t).pop()?.at, [, x0, y0] = /^@(-?\d+),(\d+)/.exec(at ?? "") ?? [], row = Number(y0 ?? 1610), face = S.keys[who]?.filter((k) => k.face && k.t * S.sec <= s + 0.1).sort((a, b) => a.t - b.t).pop()?.face ?? m.face, x = x0 === undefined ? m.loc.x : metres(Number(x0), row);
    // (nobody stands where it is tipped out: whoever does stands a step further off)
    const X = px(x, row); for (const [w, l] of Object.entries(S.keys)) if (w !== who && !S.alive(w) && S.mem.men.get(w)?.loc.kind === "floor") for (const k of l) { const [, a, b] = /^@(-?\d+),(\d+)$/.exec(k.at ?? "") ?? [], d = (Number(a) - X) * face; if (a && d > 0 && d < 330) { const to = X + face * 360; if (to > 110 && to < 970) k.at = `@${Math.round(to)},${b}`; } }
    S.lays = [...S.lays.filter((l) => l.thing !== th), { t: S.T(Math.min(S.sec - 0.1, s + 0.75)), thing: th, at: `@${px(Math.max(-1.1, Math.min(1.1, x + face * 0.42)), row)},${row - 12}` }];
  }
  // (the breath before the first word shows them dressed as they are then)
  if (S.a.s <= 1 && rec.beats[0]?.place === S.place) for (const h of told.holds) { const kind = wornKindOf(h.v.thing.replace(/-/g, " ")), who = S.who(h.v.who)[0]; if (kind && h.a.s === 1 && h.a.k === 0 && S.at(h.a) > S.sec - 0.02 && /^(?:head|eyes|neck|back|foot)$/.test(h.v.at) && S.keys[who] && !S.wears.some((x) => x.who === who && x.kind === kind)) S.wears.push({ t: 0, who, kind, on: true, ...(h.v.at === "head" ? { slot: "crown" as const } : {}), ...(S.drawn(h.v.thing) ? { thing: S.drawn(h.v.thing)! } : {}) }); }
  // what carries people, or is taller than they are, is in nobody's hands and lies about as no second one
  const ride = new Set((S.mem.tr.vehicles ?? []).map((v) => v.toLowerCase())), tallOnes = new Set((S.t.things ?? []).filter((t) => !t.creature && (t.height ?? 0) > 1.3 && !isStream(t.id)).map((t) => t.id)); for (const l of Object.values(S.keys)) for (const k of l) if (k.hold && (tallOnes.has(k.hold) || ride.has(k.hold))) delete k.hold; S.lays = S.lays.filter((l) => !ride.has(l.thing.toLowerCase()));
  // (what is buried under dust, sand or a cloth is not seen until that is taken away)
  S.lays = S.lays.filter((l) => { const over = /^(.+)\.under$/.exec(l.at ?? "")?.[1].replace(/-/g, " "); return !over || !(stuffIn(over) || /\b(?:rug|carpet|mat|blanket|quilt|cloth|leaves|snow|dust|sand|soil|earth|ash|hay|straw)\b/.test(over)); });
  // (an animal in somebody's arms stands nowhere else)
  for (const l of Object.values(S.keys)) { const h = l.filter((k) => k.hold !== undefined).sort((x, y) => x.t - y.t); h.forEach((k, i) => { const pet = k.hold && Object.keys(S.keys).find((w) => S.alive(w) && S.drawn(w) === k.hold); if (!pet) return; const a = k.t, e = h[i + 1]?.t ?? 1.01; S.keys[pet] = S.keys[pet].filter((q) => q.t < a - 1e-4 || q.t >= e - 1e-4); S.keys[pet].push({ t: a, at: "offRight", by: "cut" } as never); S.steps = S.steps.filter((x) => x.who !== pet || x.t >= e || x.t + x.d <= a); }); }
  // who is on a thing that lies on a piece is up there with it
  for (const [id, l] of Object.entries(told.is)) for (const q of l) { const who = S.who(id)[0], th = S.drawn(q.v.of), a = Math.max(0, S.at(q.a)), b = Math.min(S.sec, S.at(q.b)); if (q.v.rel !== "on" || !th || !S.keys[who] || a >= b || !S.alive(who) || /* (supports.ts knows how high it is) */ S.mem.men.get(who)?.loc.up) continue; const on = S.lays.filter((x) => x.thing === th && x.t * S.sec <= a + 0.5).sort((x, y) => x.t - y.t).pop()?.at?.split(".")[0], top = `${on}.top`; if (!on || !S.L.spots[top]) continue;
    const ks = S.keys[who].filter((k) => k.t * S.sec >= a - 0.02 && k.t * S.sec < b); for (const k of ks) if (k.at) { k.at = top; delete k.walk; } if (!ks.some((k) => Math.abs(k.t * S.sec - a) < 0.05)) S.key(who, a, { at: top }); }
  // what is poured falls straight down from the hand for as long as the hand tilts
  S.lays = S.lays.filter((l) => !isStream(l.thing));
  for (const d of told.deeds) { const id = streamOf(d), th = S.drawn(id), jug = S.drawn(d.with), who = S.who(d.who)[0], s = S.at(d.at), tilt = S.steps.find((x) => x.who === who && x.do === "tilt" && x.with === jug && Math.abs(x.t * S.sec - s) < 0.8); if (!th || !jug || !tilt || s < 0 || s > S.sec) continue;
    const own = !d.to || tilt.target?.startsWith("self."), a = tilt.t * S.sec + 0.3, b = Math.max(a + 0.5, Math.min(S.sec, (tilt.t + tilt.d) * S.sec)), face = S.keys[who]?.filter((k) => k.face && k.t * S.sec <= s + 0.1).sort((p, q) => p.t - q.t).pop()?.face ?? S.mem.men.get(who)?.face ?? 1, half = (S.t.things?.find((q) => q.id === jug)?.height ?? 0.3) * 270; const t = S.t.things?.find((q) => q.id === th); if (t) t.height = own ? 0.62 : 0.34;
    const into = own ? undefined : S.drawn(d.to), down = into && into !== jug && S.lays.some((l) => l.thing === into && l.at && l.t * S.sec <= a) ? into : undefined;
    // (whoever pours into something on a table stands as near to it as an arm is long)
    if (down) { const l = S.lays.filter((q) => q.thing === down && q.at && q.t * S.sec <= a).sort((p, q) => p.t - q.t).pop()!, X = (S.L.spots[`${l.at}.top`]?.x ?? NaN) + (l.dx ?? 0), k = S.keys[who]?.filter((q) => q.at && q.t <= tilt.t).sort((p, q) => p.t - q.t).pop(), [, x, y] = /^@(-?\d+),(\d+)$/.exec(k?.at ?? "") ?? []; if (k && x && Math.abs(Number(x) - X) > 150) k.at = `@${Math.round(X + Math.sign(Number(x) - X) * 140)},${y}`; }
    S.lays.push({ t: S.T(a), thing: th, ...(down ? { at: `${down}.on`, dx: 0, lift: /plant|flower|sapling|sprout|seedling|tree|seed/.test(down) ? 0 : Math.round(Math.min(0.5, S.t.things?.find((q) => q.id === down)?.height ?? 0.2) * 200) } : { at: `${jug}.on`, dx: Math.round(face * (half + (own ? 130 : 0) /* (as far as the arm is held out for it) */)), lift: own ? -280 : -130 }) }); if (b < S.sec - 0.05) S.lays.push({ t: S.T(b), thing: th, at: null }); }
  // (what is wiped off a face was on it: from the start of its sentence until the hand has been there)
  for (const d of told.deeds) { const m = d.do === "wipe" && !d.to && ONFACE.exec((d.how ?? "").toLowerCase()), who = S.who(d.who)[0], s = S.at(d.at); if (!m || !S.mem.men.has(who) || !S.keys[who] || s < 0 || s > S.sec) continue; const a = Math.max(0, S.at({ s: d.at.s, k: 0 })), cream = stuffIn(m[1])?.color ?? "#fffaf0"; S.wears.push({ t: S.T(a), who, kind: "smear", on: true, thing: cream }, { t: S.T(Math.min(S.sec, s + 1.3)), who, kind: "smear", on: false, thing: cream }); }
  for (const l of S.lays.filter(free).sort((a, b) => a.t - b.t)) {
    if (S.alive(l.thing)) continue; const a = since(name(l.thing), l.t * S.sec), key = `${S.place}|${l.thing}|${a?.s}|${a?.k}`, old = had.get(key);
    if (old && l.t === 0) { const x = Number(/^@(-?\d+)/.exec(old)![1]); if (l.thing.endsWith("-spill") || ![...S.mem.men.values()].some((m) => m.loc.kind === "floor" && Math.abs(px(m.loc.x, m.loc.row ?? 1610) - x) < 70)) l.at = old; }
    // (what nobody touches lies where it is seen, not behind somebody's feet)
    if (!old && !S.steps.some((x) => x.t > l.t + 0.01 && (x.with === l.thing || x.target?.split(".")[0] === l.thing)) && !Object.values(S.keys).some((k) => k.some((q) => q.hold === l.thing && q.t >= l.t))) {
      const [, x0, y0] = /^@(-?\d+),(\d+)/.exec(l.at!) ?? [], feet = Object.values(S.keys).flatMap((k) => k.flatMap((q, i, all) => { if (all.slice(i + 1).some((z) => z.at && z.t <= l.t)) return []; const m = /^@(-?\d+),(\d+)/.exec(q.at ?? ""); return m ? [Number(m[1])] : []; })), near = (x: number) => Math.min(999, ...feet.map((f) => Math.abs(f - x)));
      if (x0 && near(Number(x0)) < 110) { const best = [0, 110, -110, 170, -170, 230, -230, 290, -290].map((d) => Number(x0) + d).filter((x) => x > 150 && x < 930).find((x) => near(x) >= 110); if (best !== undefined) l.at = l.at!.replace(`@${x0},${y0}`, `@${best},${y0}`); }
    }
    had.set(key, l.at!);
  }
}
