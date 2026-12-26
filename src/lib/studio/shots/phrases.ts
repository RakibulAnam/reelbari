import type { SceneTimeline } from "../../../remotion/schema";
import type { CamView, Purpose } from "../../../remotion/stage/cam";
import type { CamKey, Shot, Staging } from "../../../remotion/stage/types";
import { clockOf } from "../../story/recut";
import { play } from "../../story/play";
import type { Rec, Told } from "../../story/types";
import { wordStarts } from "./clock";
import { factsOf, isLocked } from "./facts";
import { facingOf, pictured, type Pictured } from "./look";

/**
 * ONE PHRASE, ONE PICTURE (docs/CLAY_DIRECTION.md). The narration is cut at its commas and joints, about a second and a half each, and every
 * phrase gets a picture of its own: the thing or the hands, who does it, the face, where they are, and round again, never the same twice
 * running. The camera stands where the face looks, holds still or creeps, and changes by a hard cut. What is chosen is looked at through the
 * real lens; a face that is cut off or turned away is tried from elsewhere.
 */
type Kind = "thing" | "person" | "face" | "two" | "wide";
const MIN = 0.85, MAX = 2.3, TAG = "ph-", W = 1080, H = 1920;
const JOINT = /^(?:and|but|then|until|so|because|who|while|when|as|before|after|with|এবং|আর|কিন্তু|তারপর|তখন|যখন|কারণ)$/i, /** a picture never changes between such a word and the next */ LEANS = /^(?:an?|the|of|to|in|on|at|his|her|its|their|my|your|and|but|or|with|from|এক|একটা|তার)$/i, STOP = /[,;:.!?।…—]["”'’)]*$/;
export const isPhrased = (cam: readonly CamKey[] | undefined): boolean => !!cam?.some((k) => k.lens?.setup.startsWith(TAG));

/** the words at which a new picture begins; the first is 0 */
export function phrasesOf(words: readonly string[], at: readonly number[], end: number): number[] {
  const out = [0]; for (let i = 1; i < words.length; i++) { const last = out[out.length - 1], gone = at[i] - at[last], left = end - at[i]; if (left < MIN) break; if (LEANS.test(words[i - 1]) && gone < MAX * 1.5) continue; if (gone >= MIN && (STOP.test(words[i - 1]) || JOINT.test(words[i].replace(/[^\p{L}\p{M}]/gu, "")) && gone >= MIN * 1.15) || gone >= MAX) out.push(i); }
  return out;
}

const LENS: Record<Kind, { size: CamKey["size"]; fov: number; share: number; pitch: number; at?: [number, number]; why: Purpose }> = {
  thing: { size: "insert", fov: 26, share: 0.52, pitch: 14, why: "thing" }, person: { size: "medium", fov: 28, share: 0.9, pitch: 0, at: [0.5, 0.36], why: "deed" }, face: { size: "close", fov: 25, share: 1.8, pitch: -1, at: [0.5, 0.43], why: "turn" },
  two: { size: "two", fov: 30, share: 0.46, pitch: 2, why: "contact" }, wide: { size: "wide", fov: 34, share: 0.2, pitch: 12, why: "place" },
};
/** what the pictures of a reel are of (counted in 20 films) */
const SHARES: Record<Kind, number> = { face: 0.36, thing: 0.24, person: 0.2, two: 0.11, wide: 0.09 };
/** how good a face stands in the picture, 0 bad .. 1 */
function faceIn(p: Pictured | null, who: string, kind: Kind): number {
  const b = p?.bodies.find((x) => x.who === who); if (!b) return 0; const { x, y, r } = b.head, cx = Math.abs(x / W - 0.5), cy = y / H; if (kind === "wide") return b.inside > 0.9 ? 1 : b.inside * 0.8;
  const whole = x - r * 0.85 > 0 && x + r * 0.85 < W && y - r > 30 && y + r < H * 0.86 ? 1 : 0.25; return whole * (b.face ? 1 : 0.35) * (1 - Math.min(0.6, cx * 1.3)) * (cy < 0.14 || cy > 0.66 ? 0.5 : 1);
}

export function phrased(t: SceneTimeline): SceneTimeline {
  const st = t.staging as Staging | undefined, rec = t.story as (Rec & { told?: Told }) | undefined, told = rec ? rec.told ?? play(rec) : undefined; if (!st || !rec || !told) return t;
  const facts = factsOf(t, st), C = clockOf(t, rec), human = new Set((t.characters ?? []).map((c) => c.id)), drawn = new Set((t.things ?? []).map((x) => x.id)); const all: Kind[] = []; let kinds: Kind[] = [], lastWho = "", side = 1, reel = 0; const seenPlace = new Set<number>();
  const shots = st.shots.map((sh0, i): Shot => {
    const sh = sh0 as Shot, f = facts[i], sc = t.scenes[i]; if (!f || isLocked(sh)) return sh;
    const words = sc.voiceover.trim().split(/\s+/).filter(Boolean), at = words.length ? wordStarts(sc, f.sec) : [0], cuts = words.length ? phrasesOf(words, at, f.sec) : f.sec > 2.6 ? [0, 1] : [0], from = cuts.map((w, k) => (words.length ? (k ? Math.max(0, at[w] - 0.06) : 0) : (k * f.sec) / cuts.length)), alive = new Set([...human, ...Object.keys(sh.actors ?? {})]);
    const deeds = told.deeds.filter((d) => C.at(d.at).scene === i).map((d) => ({ d, s: C.at(d.at).u * f.sec })), lays = (id: string, s: number) => { const l = (sh.lays ?? []).filter((x) => x.thing === id && x.t * f.sec <= s + 0.15).at(-1); return !!l?.at && !l.at.includes("."); };
    const held = (id: string, s: number) => Object.entries(sh.actors ?? {}).some(([, ks]) => ks.filter((k) => k.t * f.sec <= s + 0.15 && k.hold !== undefined).at(-1)?.hold === id);
    const cam = cuts.map((word, k): CamKey => {
      const a = from[k], b = from[k + 1] ?? f.sec, mid = (a + b) / 2, share = mid / f.sec, now = deeds.filter((q) => q.s >= a - 0.25 && q.s < b - 0.1).map((q) => q.d), next = deeds.find((q) => q.s >= a - 0.25)?.d, d = now[0] ?? next ?? deeds.at(-1)?.d;
      const here = f.here.filter((w) => { const l = (sh.actors?.[w] ?? []).filter((x) => x.t * f.sec <= mid && x.at).at(-1); return l ? !/^off/.test(l.at!) : f.at0.includes(w); }), first = reel === 0, doer = now.map((x) => x.who).find((w) => here.includes(w)) ?? (d && here.includes(d.who) ? d.who : undefined) ?? (here.includes(lastWho) ? lastWho : here[0]);
      // (whoever hears or gets it is looked at after whoever did it)
      const other = here.find((w) => w !== doer), who = kinds.at(-1) === "face" && lastWho === doer && other && human.has(other) ? other : doer, thing = [...now, ...(d ? [d] : [])].flatMap((x) => [x.with, x.to, drawn.has(x.who) && !alive.has(x.who) ? x.who : undefined]).concat(told.see.filter((q) => { const m = C.at(q.a), z = C.at(q.b); return m.scene === i && m.u * f.sec < b && (z.scene > i || z.u * f.sec > a); }).flatMap((q) => q.things ?? [])).find((x): x is string => !!x && drawn.has(x) && !alive.has(x) && (lays(x, mid) || held(x, mid)));
      const want: Kind[] = []; const push = (...l: Kind[]) => { for (const x of l) if (!want.includes(x)) want.push(x); };
      if (first) push(...(thing ? ["thing" as const] : who ? ["face" as const] : ["wide" as const])); if (!who && thing) push("thing"); if (!seenPlace.has(sh.set ?? 0) && k + (reel ? 0 : -1) >= 0 && !first) push("wide");
      if (now.length && thing && kinds.at(-1) !== "thing") push("thing"); if (now.some((x) => x.to && human.has(x.to) && here.includes(x.to))) push("two");
      const news = Object.entries(told.feel).some(([w, l]) => w === who && l.some((q) => { const m = C.at(q.a); return m.scene === i && m.u * f.sec >= a - 0.4 && m.u * f.sec < b; })); if (news) push("face"); /* (then whatever the reel has had least of, by the shares it should have) */ const last = kinds.at(-1), owed = (x: Kind) => SHARES[x] - (all.filter((y) => y === x).length + 0.4) / (all.length + 1); push(...(Object.keys(SHARES) as Kind[]).sort((x, y) => owed(y) - owed(x)));
      const order = want.filter((x) => x !== last && (x !== "wide" || !kinds.slice(-5).includes("wide")) && (x !== "thing" || !!thing) && (x !== "two" || here.length > 1)), list = order.length ? order : (["person"] as Kind[]), heads = who ? (() => { try { return facingOf(t, st, i, share, [who]); } catch { return {}; } })() : {}, turn = who ? heads[who] ?? 0 : 0;
      const key = (kind: Kind, yaw: number, more: Partial<CamView> = {}): CamKey => { const L = LENS[kind], frame = kind === "thing" ? [thing!] : kind === "two" ? [who!, other!].filter(Boolean) : kind === "wide" ? here.slice(0, 5) : who ? [who] : [], small = who && !human.has(who); return { t: Math.round((a / f.sec) * 1e5) / 1e5, size: L.size, ...(frame[0] ? { on: frame[0] } : {}), cut: true, lens: { setup: `${TAG}${kind}`, why: L.why, must: true, ...(words.length ? { cue: { word } } : {}), frame, yaw: Math.round(yaw), pitch: L.pitch, fov: L.fov, share: small && kind !== "wide" ? Math.min(L.share, 0.62) : kind === "thing" && held(thing!, mid) ? 0.4 : L.share, ...(L.at ? { at: L.at } : {}), move: b - a > 1.1 ? { kind: "creep", amount: kind === "wide" ? 0.03 : 0.05 } : { kind: "hold", amount: 0 }, ...more } }; };
      let best: { k: CamKey; kind: Kind; v: number } | null = null; const clampY = (y: number) => Math.max(-62, Math.min(62, y));
      for (const [n, kind] of list.slice(0, 5).entries()) {
        const base = kind === "thing" ? [22 * side, -22 * side, 0] : kind === "wide" ? [16 * side, -16 * side] : kind === "two" ? [18 * side, -18 * side, 0] : [clampY(turn + 20 * side), clampY(turn - 20 * side), clampY(turn)];
        for (const yaw of base) {
          let c = key(kind, yaw), v = 0.7;
          if (kind === "thing" || who) try {
            const fps = t.fps || 30, look = (k1: CamKey, x: number) => pictured(t, st, i, b < f.sec - 0.01 ? [k1, { ...k1, t: Math.round((b / f.sec) * 1e5) / 1e5 }] : [k1], 0, Math.round(x * fps), alive), good = (k1: CamKey) => Math.min(...[a + Math.min(0.2, (b - a) * 0.2), mid, b - Math.min(0.2, (b - a) * 0.2)].map((x) => { const p = look(k1, x); if (kind === "thing") { const q = p?.things.find((y) => y.id === thing); return q && q.x > W * 0.12 && q.x < W * 0.88 && q.y > H * 0.12 && q.y < H * 0.86 ? 0.8 : 0; } return kind === "two" && other ? Math.min(faceIn(p, who!, "person"), faceIn(p, other, "person") + 0.2)   : faceIn(p, who!, kind); }));
            v = good(c);
            // (who leans or steps aside is brought back to where a face belongs)
            if (v < 0.85 && (kind === "face" || kind === "person")) { const h = look(c, mid)?.bodies.find((x) => x.who === who)?.head, at0 = LENS[kind].at!; if (h) { const c1 = key(kind, yaw, { at: [Math.max(0.05, Math.min(0.95, at0[0] - (h.x / W - 0.5))), Math.max(0.15, Math.min(0.7, at0[1] - (h.y / H - at0[1])))] }), v1 = good(c1); if (v1 > v) { c = c1; v = v1; } } }
          } catch { v = 0.1; }
          v -= n * 0.07; if (!best || v > best.v) best = { k: c, kind, v }; if (v > 0.72 - n * 0.07) break;
        }
        if (best && best.v > 0.6) break;
      }
      const got = best ?? { k: key("wide", 0), kind: "wide" as Kind, v: 0 }; all.push(got.kind); kinds = [...kinds, got.kind].slice(-6); if (got.kind === "wide") seenPlace.add(sh.set ?? 0); if (who && got.kind !== "thing") lastWho = who; side = -side as 1 | -1; reel++; return got.k;
    });
    const { told: _t, ...rest } = sh as Shot & { told?: unknown }; void _t; return { ...rest, cam } as Shot;
  });
  return { ...t, staging: { ...st, shots } } as SceneTimeline;
}

/** once the voice is there each picture begins at its own word again */
export function rephrased(sc: SceneTimeline["scenes"][number], cam: readonly CamKey[], sec: number): CamKey[] {
  const at = wordStarts(sc, sec); return cam.map((k, n) => { const w = k.lens?.cue?.word; return !n ? { ...k, t: 0 } : w === undefined || at[w] === undefined ? k : { ...k, t: Math.round((Math.max(0, at[w] - 0.06) / sec) * 1e5) / 1e5 }; });
}
