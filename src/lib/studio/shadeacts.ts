import type { SceneTimeline, Thing } from "../../remotion/schema";
import { FLOOR, type SetPlan } from "../../remotion/stage/catalog";
import { isMirror, isScreen } from "../../remotion/stage/shades";
import type { CamKey, GlassKey, LayKey, ShadeKey, Shot } from "../../remotion/stage/types";
import type { Hint } from "./finish";
import { effectsIn, readEffect, shadowsSaid } from "./lightwords";

/** the row a tall thing stands in (a mirror, a door off its hinges): behind the people, never in front of them */
export const STANDS = FLOOR + 272;
const MIRROR = { id: "mirror", what: "a tall standing mirror in a wooden frame", height: 0.98 };
const TURN = /ঘুরি|ঘোরা|ফিরি|সোজা কর|\bturns?\b/i, WALLWARD = /দেয়ালের দিকে|দেয়ালের দিকে|উল্টে|\bto(?:wards?)? the wall\b/i, GLASS = /আয়না|আয়না|আরশি|\bmirror/i;

/**
 * Shadows and glasses of a story, put on its staged shots: from each scene's `effects` where the script has them, else
 * from what its picture says (lightwords.ts). A director's own keys stand where the script says nothing. Then the
 * camera: a shadow on the ground is only seen from far enough away, a face in a small dark screen only from near.
 */
export function playShades(shots: Shot[], sets: readonly SetPlan[], t: SceneTimeline, things: Map<string, Thing>, make: (x: typeof MIRROR) => void, dry: boolean, /** a new reel: what has to be seen is said here and no camera is written */ hints?: Hint[]): void {
  const cast = (t.characters ?? []).map((c) => ({ id: c.id, name: c.name || c.id })), ids = new Set(cast.map((c) => c.id));
  const name = (s: string) => cast.find((c) => [c.id, ...c.name.split(/\s+/)].some((w) => w.length > 2 && s.toLowerCase().includes(w.toLowerCase().slice(0, Math.max(3, w.length - 1)))))?.id;
  let owner: string | undefined, seenAt = -1; const state = new Map<string, string>(); let before = "";
  shots.forEach((sh, i) => {
    const sc = t.scenes[i]; if (!sc) return; if (i && (sh.set ?? 0) !== (shots[i - 1].set ?? 0)) { owner = undefined; seenAt = -1; state.clear(); before = ""; }
    const run = shots.flatMap((x, j) => ((x.set ?? 0) === (sh.set ?? 0) ? [j] : [])), pieces = sets[sh.set ?? 0]?.pieces ?? [];
    const at = (g: "mirror" | "screen" | "water") => {
      if (g === "water") return "water"; const own = [...things.values()].find((x) => (g === "mirror" ? isMirror(x) : isScreen(x) && !/phone|mobile|ফোন/i.test(`${x.id} ${x.what}`))); if (own) return own.id;
      if (g === "screen") return pieces.find((p) => p.kind === "tv")?.id; make(MIRROR); return things.has(MIRROR.id) ? MIRROR.id : undefined;
    };
    const written = (sc as { effects?: string[] }).effects ?? [], picture = `${sc.shot ?? ""} ${sc.narrated ? sc.voiceover ?? "" : ""}`.replace(/Heard:.*$/s, ""), again = picture.startsWith("(") && picture === before; before = picture;
    const on = Object.entries(sh.actors ?? {}).filter(([w, ks]) => ids.has(w) && !ks.every((k) => k.at === "off")).map(([w]) => w);
    const eff = written.length ? written.map((w) => readEffect(w, ids, at)).reduce((a, b) => ({ shades: [...a.shades, ...b.shades], glass: [...a.glass, ...b.glass], lights: [] }), { shades: [], glass: [], lights: [] } as ReturnType<typeof readEffect>) : again ? { shades: [], glass: [], lights: [] } : effectsIn(picture, { name, ids: [...ids], at, owner, alone: on.length === 1 ? on[0] : undefined });
    // a line that counts them, when the picture did not ("why are there three shadows here?")
    const said = !eff.shades.length && !sh.shades ? shadowsSaid(sc.voiceover ?? "") : undefined; if (said === 3) eff.shades.push({ n: 1 }); else if (said === 2 && !owner && on.length === 1) eff.shades.push({ who: on[0], n: 2 });
    // what the shadow does by itself begins a moment after the picture opens, so it is seen to begin
    const shades: ShadeKey[] = eff.shades.map((k) => ({ t: k.does && k.does !== "follow" ? 0.18 : 0, ...(k.does && k.does !== "follow" && k.who && k.who !== owner && k.n === undefined ? { n: 1 } : {}), ...k }));
    // (it is there from the first moment, and does what its owner does until then)
    for (const k of [...shades]) if (k.t > 0) shades.unshift({ t: 0, ...(k.who ? { who: k.who } : {}), n: k.n ?? 1, ...(k.like ? { like: k.like } : {}), ...(k.x !== undefined ? { x: k.x } : {}) });
    // what the picture says of the shadow is not what its owner does
    for (const k of shades) if (k.who && k.does && k.does !== "follow" && !sc.acts?.some((a) => a.who === k.who)) for (const q of sh.actors?.[k.who] ?? []) if (q.pose && /wave|point|cheer|clap|give|lean|beckon|swing/i.test(q.pose)) q.pose = "stand";
    if (shades.length) { sh.shades = shades; owner = shades.find((k) => k.who)?.who ?? owner; }
    // a mirror somebody turns shows it once it is round, not from the start of the picture
    const act = (sc.acts ?? []).find((a) => GLASS.test(`${a.text ?? ""} ${a.thing ?? ""}`) && TURN.test(a.text ?? "")), mirror = act ? at("mirror") : undefined;
    const glass: GlassKey[] = eff.glass.filter((g) => !(act && g.in === mirror)).map((g) => ({ t: 0, ...g }));
    if (act && mirror) { const st = sh.steps?.filter((s) => s.who === act.who && s.target === mirror).at(-1), back = WALLWARD.test(act.text ?? ""), opens = eff.glass.find((g) => g.in === mirror && g.shows !== "back"); if (back !== (state.get(mirror) === "back")) glass.push({ t: st ? Math.min(0.94, Math.round((st.t + st.d * 0.6) * 1000) / 1000) : 0.5, ...(back ? { in: mirror, shows: "back" } : { shows: "true", ...opens, in: mirror }) }); }
    const news = glass.filter((g) => state.get(g.in) !== JSON.stringify([g.shows, g.age, g.mood, g.does]) && !(g.shows === "back" && state.get(g.in) === "back"));
    for (const g of news) state.set(g.in, g.shows === "back" ? "back" : JSON.stringify([g.shows, g.age, g.mood, g.does])); if (news.length) sh.glass = news.filter((g, j) => news.findIndex((q) => q.in === g.in && q.t === g.t && q.shows === g.shows) === j).sort((a, b) => a.t - b.t);
    // a standing mirror the set has as an ornament at the edge of the picture: the story looks into it, so it is as tall as a person and stands where it is seen
    // (a script with actions has put its mirror in its place already, acts.ts)
    if (!t.scenes.some((q) => q.acts?.length)) for (const g of sh.glass ?? []) { const m = things.get(g.in), j = pieces.findIndex((p) => p.thing === g.in); if (m && j >= 0 && isMirror(m) && !/\bhand\b|small|pocket|compact|wall|হাত|ছোট|দেয়াল|দেয়াল/i.test(m.what)) { pieces.splice(j, 1); things.set(m.id, { ...m, height: Math.max(m.height, MIRROR.height) }); } }
    // the glass has to stand in the place it is seen in
    for (const g of sh.glass ?? []) if (g.in !== "water" && things.has(g.in) && !pieces.some((p) => p.thing === g.in || p.id === g.in) && !run.some((j) => shots[j].lays?.some((l) => l.thing === g.in))) {
      const xs = run.flatMap((j) => Object.values(shots[j].actors ?? {}).flat().map((k) => /^@(\d+)/.exec(k.at ?? "")?.[1] ?? { left: 170, center: 540, right: 910 }[k.at ?? ""])).filter(Boolean).map(Number), big = (things.get(g.in)!.height ?? 1) > 0.6, x = [540, 380, 700, 250, 830].sort((a, b) => Math.min(400, ...xs.map((q) => Math.abs(q - b))) - Math.min(400, ...xs.map((q) => Math.abs(q - a))))[0], table = pieces.find((p) => /table|desk|counter/.test(p.kind))?.id;
      const lay: LayKey = { t: 0, thing: g.in, at: big || !table ? `@${x},${STANDS}` : table }; (shots[run[0]].lays ??= []).unshift(lay);
    }
    // still water that shows somebody lies before their feet: the place is seen from over the water, and they come to its edge
    if (sh.glass?.some((g) => g.in === "water" && g.shows !== "back") && !run.some((j) => shots[j].water)) {
      const X: Record<string, number> = { left: 300, center: 540, right: 780, backLeft: 300, backRight: 780 }, bank = FLOOR + 250, kind = /পুকুর|দিঘি|\bpond\b|\blake\b/i.test(`${t.scenes[i].place?.detail ?? ""} ${sc.shot ?? ""}`) ? "pond" : "river";
      for (const j of run) {
        shots[j].water = { level: 0.25, flow: 0, kind, place: "front", regions: [{ kind, place: "front", bank, level: 0.25, flow: 0 }] };
        for (const ks of Object.values(shots[j].actors ?? {})) for (const k of ks) { const x = k.at === undefined ? undefined : X[k.at] ?? (/^@(\d+),(\d+)$/.exec(k.at)?.[1]); if (x !== undefined) k.at = `@${x},${bank - 12}`; }
      }
    }
    if (dry) return;
    if (hints) {
      // a shadow on the ground is only seen from far enough away, with whoever it belongs to; so is a standing mirror. What a small glass shows is seen near
      const who = shades.find((k) => k.who && on.includes(k.who))?.who ?? on[0], from = shades.find((k) => k.does && k.does !== "follow")?.t ?? 0;
      if (shades.length && who) hints.push({ scene: i, t0: from, t1: Math.min(1, from + 0.5), purpose: "scale", who, frame: [who], must: true });
      const shown = sh.glass ?? glass, little = shown.find((g) => g.in !== "water" && g.shows !== "back" && things.has(g.in) && !isMirror(things.get(g.in))), tall = shown.find((g) => g.shows !== "back" && (g.in === "water" || isMirror(things.get(g.in))));
      if (little) hints.push({ scene: i, t0: Math.max(0.3, Math.min(0.6, little.t + 0.35)), t1: 1, purpose: "thing", thing: little.in, ...(who ? { who } : {}), must: true });
      else if (tall && who && !shades.length) hints.push({ scene: i, t0: Math.min(0.6, tall.t), t1: Math.min(1, tall.t + 0.45), purpose: "scale", who, frame: [who], must: true });
      return;
    }
    if (!sh.cam?.length) return;
    const wide: CamKey = { t: 0, size: "wide", push: 0.05 };
    if (sh.shades?.length) { sh.cam = [wide]; seenAt = i; }
    // the picture after it still opens on the whole of it, then goes to a face
    else if (seenAt === i - 1 && i && sh.cam[0].size !== "wide") sh.cam = [wide, { ...sh.cam[0], t: 0.5, cut: true }];
    const small = (sh.glass ?? glass).find((g) => g.in !== "water" && g.shows !== "back" && things.has(g.in) && !isMirror(things.get(g.in))), place = small && [...run].reverse().filter((j) => j <= i).flatMap((j) => [...(shots[j].lays ?? [])].reverse()).find((l) => l.thing === small.in)?.at;
    if (small) sh.cam = [wide, { t: Math.max(0.3, Math.min(0.6, small.t + 0.35)), size: "insert", on: place && !place.startsWith("@") ? place : small.in, cut: true, push: 0.04 }];
    else if (glass.some((g) => g.shows !== "back" && (g.in === "water" || isMirror(things.get(g.in))))) sh.cam = [wide];
  });
}
