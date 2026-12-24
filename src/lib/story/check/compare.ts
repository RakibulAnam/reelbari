import type { SceneTimeline } from "../../../remotion/schema";
import { nowOf } from "../play";
import { clockOf } from "../recut";
import { isMob, teamOf } from "../stage/spots";
import type { Fault, Mark, Pose, Rec, Seen, SeenBody, Told } from "../types";
/** the families a pose may be drawn as */
const LIKE: Partial<Record<Pose, RegExp>> = { stand: /stand|crouch/, sit: /sit|ride|crouch/, lie: /lie/, kneel: /kneel|crouch|sit/, crouch: /crouch|kneel|sit/, crawl: /crawl|lie|kneel/, hang: /hang/, climb: /climb|stand/, swim: /swim|float/, float: /float|swim/, ride: /ride|sit|stand/ };
/** What the picture shows against what the record says (STORY 7). Pure; it never throws. */
export function compare(told: Told, seen: Seen, t: SceneTimeline, rec: Rec): Fault[] {
  const C = clockOf(t, rec), start: number[] = []; t.scenes.reduce((a, _, i) => { start[i] = a; return a + C.sec(i); }, 0);
  const when = (m: Mark) => { const q = C.at(m); return start[q.scene] + q.u * C.sec(q.scene); }, out: Fault[] = seen.faults.map((f) => ({ ...f, scene: f.scene ?? seen.looks.find((l) => l.t >= f.t - 0.01)?.scene }));
  const lookAt = (s: number, scene: number) => seen.looks.filter((l) => l.scene === scene && l.t >= s).at(0) ?? seen.looks.filter((l) => l.scene === scene).at(-1), find = (l: { bodies: SeenBody[] } | undefined, w: string) => l?.bodies.find((b) => b.who === w);
  for (const c of rec.cast) {
    if (isMob(c.id, rec)) continue;
    for (const who of teamOf(c.id, rec) ?? [c.id]) for (const { a, b, v } of told.is[c.id] ?? []) {
      const s0 = when(a), s1 = when(b); if (s1 - s0 < 0.9 || v.pose === "fly") continue; const scene = C.at(a).scene, from = nowOf(told.is[c.id], { ...a, k: a.k - 0.01 }), l = lookAt(Math.min(s0 + /* (out from under something first, then up) */ (from?.rel === "under" ? 2.2 : 0.8), s1 - 0.1), scene), body = find(l, who); if (!l || l.t > s1) continue;
      if (v.pose === "gone") { if (body && body.inside > 0.3 && l.t > s0 + 1.6) out.push({ code: "C12", t: l.t, who: [who], why: `${who} is gone and still in the picture`, scene, s: a.s }); continue; }
      if (body && !LIKE[v.pose]?.test(body.pose)) out.push({ code: s0 > 0.1 && /hang|crawl|lie|ride/.test(body.pose) ? "C5" : "C2", t: l.t, who: [who], why: `${who} should ${v.pose}, the picture has ${body.pose}`, scene, s: a.s });
      if (!body && !seen.looks.some((x) => x.t >= s0 && x.t <= s1 && find(x, who))) out.push({ code: "C3", t: l.t, who: [who], why: `${who} should ${v.pose} here and is never seen`, scene, s: a.s });
    }
  }
  for (const d of told.deeds) if (d.key) { const who = isMob(d.who, rec) ? null : teamOf(d.who, rec)?.[0] ?? (rec.cast.some((c) => c.id === d.who) ? d.who : null); if (!who) continue; const s = when(d.at), l = seen.looks.filter((x) => x.scene === C.at(d.at).scene && Math.abs(x.t - s) < 0.7); if (l.length && !l.some((x) => (find(x, who)?.inside ?? 0) >= 0.6)) out.push({ code: "C1", t: s, who: [who], why: `${who} ${d.do}: not in the picture when it happens`, scene: C.at(d.at).scene, s: d.at.s, deed: d.n }); }
  return out;
}
