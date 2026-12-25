import type { SceneTimeline } from "../../../remotion/schema";
import type { Staging } from "../../../remotion/stage/types";
import type { SceneMust } from "../../story/types";

/**
 * When a feeling is the news of a sentence it has to be seen on a face, or nobody without sound knows of it. The staging says
 * who feels what from when on (actor keys: `feel`, and `felt` for those who only catch it from others, who are no news).
 */
export type News = { scene: number; /** seconds of the scene: from when, and until when it lasts */ on: number; until: number; who: string[]; feel: string; weight: number };
/** how much a feeling is news: what bursts out of somebody, what one has to look at a face for, what may as well be a mood */
const WEIGHT: Record<string, number> = { afraid: 3, shock: 3, cry: 3, joytears: 3, laugh: 3, angry: 3, disgust: 3, sad: 2, shame: 2, shy: 2, proud: 2, love: 2, relief: 2, mischief: 2, yawn: 2, tired: 2, happy: 1, worried: 1 };
/** two that come together are one picture; two of one scene are no nearer than this, or the reel would be nothing but faces */
const TOGETHER = 0.9, APART = 3;

/** The feelings of a reel that are news, in order: at most one for every five seconds of a scene, the strongest of them. `secs`: of each scene. */
export function newsOf(t: SceneTimeline, staging: Staging, secs: readonly number[]): News[] {
  const people = new Set((t.characters ?? []).map((c) => c.id)), last: Record<string, string> = {}, named = staging.shots.some((s) => Object.values(s.actors ?? {}).some((l) => l.some((k) => k.feel)));
  return staging.shots.flatMap((sh, scene): News[] => {
    const sec = secs[scene] ?? 4; if (!t.scenes[scene]?.voiceover?.trim()) return []; // (a silent picture before the first word tells nothing yet)
    const all = Object.entries(sh.actors ?? {}).filter(([w]) => people.has(w)).flatMap(([who, ks]): News[] => {
      const mine: News[] = [], place = ks.filter((k) => k.at).sort((a, b) => a.t - b.t), off = (at: string) => /^off/.test(at); // (whoever comes in later feels it, for us, from then on)
      const from = (at: number): number => { const now = place.findLastIndex((k) => k.t * sec <= at + 0.02); if (now < 0 || !off(place[now].at!)) return at; const x = place.slice(now + 1).find((k, n, l) => !off(k.at!) && !(l[n + 1] && off(l[n + 1].at!) && l[n + 1].t - k.t < 0.03)); return x ? x.t * sec + 0.2 : at; };
      // (a reel staged before there were finer feelings has only moods: "nervous" is half of them and says little)
      for (const k of [...ks].sort((a, b) => a.t - b.t)) { const feel = k.feel ?? (named || k.mood === "nervous" ? undefined : k.mood); if (!feel || feel === last[who]) continue; const on = from(k.t * sec), p = mine.at(-1); if (p) p.until = Math.min(p.until, on); if (p && on - p.on < 0.3) mine.pop(); last[who] = feel; if (WEIGHT[feel] && (k.felt ?? 1) >= 0.9) mine.push({ scene, on, until: sec, who: [who], feel, weight: WEIGHT[feel] }); }
      // what they come in with is only news when nothing else happens to them here
      return mine.filter((n) => n.on > 0.05 || mine.length === 1);
    }).sort((a, b) => b.weight - a.weight || a.on - b.on);
    const out: News[] = [], most = 1 + Math.floor(sec / 5);
    for (const n of all) { const by = out.find((x) => Math.abs(x.on - n.on) < TOGETHER); if (by) { if (by.who.length < 2 && n.weight >= by.weight - 1 && !by.who.includes(n.who[0])) by.who.push(n.who[0]); continue; } if (out.length < most && out.every((x) => Math.abs(x.on - n.on) >= APART)) out.push(n); }
    return out.sort((a, b) => a.on - b.on);
  });
}

/** what the must of a feeling is called: "asha feels shock" */
export const FEELS = / feels /;
/** where the picture of a feeling has to be over before the scene is, and how long after a deed it may begin */
const TAIL = 0.8, AFTER = 1.3;
/**
 * The same as musts of the planner: whoever feels it is in the picture, large and turned to us, for a second and a half; before
 * and after it the picture is as wide as ever. A deed that is seen at the same time keeps its place: done by the same one it
 * shows the face as well, done by another the feeling follows it, and only where there is no time for that are both one picture.
 */
export function feelMusts(news: readonly News[], musts: readonly (readonly SceneMust[])[], secs: readonly number[], fresh: (scene: number) => boolean, here: (scene: number, who: string) => boolean): SceneMust[][] {
  return secs.map((sec, scene) => news.filter((n) => n.scene === scene).flatMap((n): SceneMust[] => {
    const who = n.who.filter((w) => here(scene, w)); if (!who.length || sec < 1.2) return [];
    const hard = (musts[scene] ?? []).filter((m) => m.strict && !m.says).map((m) => ({ m, at: (m.at ?? (m.t0 + m.t1) / 2) * sec })), end = Math.max(0.5, Math.min(sec - TAIL, n.until - 0.3));
    // (the first picture of a reel is its hook, and that of a new place says where we are: the face comes after)
    let at = Math.max(n.on + 0.4, Math.min(end, !scene ? 1.9 : fresh(scene) && sec > 3 ? 1.5 : 0)); at = Math.min(at, Math.max(end, n.on + 0.1));
    for (const d of hard.sort((a, b) => a.at - b.at)) if (Math.abs(d.at - at) < AFTER) { if (who.every((w) => w === d.m.who[0])) return []; if (d.at + AFTER <= end) at = d.at + AFTER; }
    return [{ scene, t0: Math.max(0, at - 0.4) / sec, t1: Math.min(sec, at + 1.1) / sec, at: Math.min(1, at / sec), who, what: `${who[0]} feels ${n.feel}`, strict: true }];
  }));
}
