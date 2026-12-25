/**
 * What the words cover, where the edge cuts and how near the crowd comes, measured on the frames as they are drawn (the
 * camera's own frame and the boxes Stage.tsx puts the words in), not on what the planner believed. Used by check-words.ts.
 * It keeps its own idea of a head, a doing hand and a named thing, so that it does not agree with the code it looks at by construction.
 */
// the engine is loaded by path, so that two copies of it can be measured by the same rules
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
type Rect = { x0: number; y0: number; x1: number; y1: number };
const W = 1080, H = 1920, over = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0)), area = (a: Rect) => Math.max(1, (a.x1 - a.x0) * (a.y1 - a.y0));
export type Words = { /** which words: a caption's phrase or the line in a bubble, in one hold of the camera */ id: string; kind: "caption" | "bubble"; sec: number; head: string[]; hand: string[]; thing: string[]; crowd: number; unsafe: boolean; places: number };
export type Cut = { sec: number; scene: number; bad: string[]; people: number };
export type Many = { sec: number; big: number; n: number; grows: string[] };
export type Look = { words: Words[]; cuts: Cut[]; crowds: Many[]; hops: number; phrases: number };
export type Engine = { shotFrame: Any; wordBoxes: Any; computeTimelineMeta: Any; FULL: Any; kit: () => Any; gamesOf: Any; fromMetres: Any };
/** the platforms' own buttons and names lie over the picture above and below these */
export const SAFE = { top: 200, bottom: 1560 };

export async function engineOf(load: (file: string) => Promise<Any>): Promise<Engine> {
  await load("remotion/stage/styles/index.ts"); await load("remotion/sports/inmetres.ts").catch(() => undefined);
  const words = await load("remotion/stage/words.ts").catch(() => null), st = words ?? (await load("remotion/stage/Stage.tsx")); // (an engine from before it has the same probe in Stage.tsx)
  const [sf, meta, q, late, games, room] = await Promise.all(["remotion/stage/shotframe.ts", "remotion/meta.ts", "remotion/stage/quality.ts", "remotion/stage/styles/figure/late.ts", "remotion/sports/late.ts", "remotion/stage/room.ts"].map(load));
  return { shotFrame: sf.shotFrame, wordBoxes: st.wordBoxes, computeTimelineMeta: meta.computeTimelineMeta, FULL: q.qualityAt("flat", 0), kit: late.lensKit, gamesOf: games.gamesOf, fromMetres: room.fromMetres };
}

const headBox = (f: { x: number; y: number; r: number }): Rect => ({ x0: f.x - f.r * 1.12, x1: f.x + f.r * 1.12, y0: f.y - f.r * 1.42, y1: f.y + f.r * 1.05 });
const seen = (r: Rect) => over(r, { x0: 0, y0: 0, x1: W, y1: H }) / area(r) > 0.35;
/** who does something with their hands just now, and with what */
function doing(shot: Any, u: number, dur: number, fps: number): { hands: Set<string>; things: Set<string> } {
  const hands = new Set<string>(), things = new Set<string>(), T = u * dur / fps, near = (t: number, d = 0) => { const a = t * dur / fps; return T >= a - 0.25 && T <= a + Math.max(1, d * dur / fps); };
  for (const s of shot.steps ?? []) if (near(s.t, s.d)) { hands.add(s.who); for (const x of [s.target?.split(".")[0], s.thing, s.with]) if (x) things.add(x); }
  for (const a of shot.actions ?? []) if (near(a.t)) { hands.add(a.who); if (a.thing) things.add(a.thing); }
  return { hands, things };
}

export function lookAt(e: Engine, t: Any, step = 0.4): Look {
  const meta = e.computeTimelineMeta(t, null), fps = meta.fps as number, people = new Set((t.characters ?? []).map((c: Any) => c.id)), out: Look = { words: [], cuts: [], crowds: [], hops: 0, phrases: 0 };
  let from = 0;
  t.scenes.forEach((scene: Any, i: number) => {
    const dur = meta.sceneFrames[i] as number, shot0 = t.staging?.shots[i], cam = (shot0?.cam ?? []).filter((k: Any) => !k.lens?.skip), starts = [0, ...cam.slice(1).filter((k: Any) => k.cut || k.lens).map((k: Any) => k.t)], holdOf = (f: number) => starts.findLastIndex((s) => s * dur <= f + 1e-6), keyOf = (f: number) => cam.findLast((k: Any) => k.t * dur <= f + 1e-6) ?? cam[0];
    const said = new Map<string, Words & { at: Set<number> }>(); let was: { hold: number; y: number } | null = null;
    const step1 = Math.max(1, Math.round(step * fps)), frames = new Set<number>(); for (let f = 2; f < dur; f += step1) frames.add(f); const firsts = new Map<number, number>(); // (a page of a style slides, turns or lands first: its first picture is the one that lies still)
    const lies = (f: number) => { const b = e.wordBoxes(t, i, f, dur, from, e.FULL); if (!b.page) return ""; for (const q of b.page.faces) { const a = b.sf0.faces.find((x: Any) => x.who === q.who); if (a && a.r > 4) return [q.r / a.r, (q.x - (a.x * q.r) / a.r) / 40, (q.y - (a.y * q.r) / a.r) / 40].map((v) => v.toFixed(1)).join(); } return "-"; };
    starts.forEach((s, k) => { const f0 = Math.ceil(s * dur) + 3, end = Math.ceil((starts[k + 1] ?? 1) * dur) - 3; let f = Math.min(dur - 1, f0); for (let g = f; g <= Math.min(end, f0 + 18); g += 3) if (lies(g) === lies(Math.min(dur - 1, g + 2))) { f = g; break; } frames.add(f); firsts.set(f, k); });
    for (const f of [...frames].sort((a, b) => a - b)) {
      let b: Any; try { b = e.wordBoxes(t, i, f, dur, from, e.FULL); } catch (x) { throw new Error(`${t.template} scene ${i + 1} frame ${f}: ${x instanceof Error ? x.message : x}`); }
      const sf = b.sf0, pl = sf.pl, sec = +((from + f) / fps).toFixed(2), faces = (b.page?.faces ?? sf.faces) as Any[], own = new Map<string, Any>((sf.faces as Any[]).map((q) => [q.who, q])), lens = cam.length ? keyOf(f)?.lens : undefined;
      const onStage = pl.actors.filter((a: Any) => people.has(a.who) && !/^off/.test(a.spot) && a.variant !== "none" && a.variant !== "hidden"), faceOf = (who: string) => faces.find((q) => q.who === who);
      // a point of somebody's body on a page of the style (a panel, a sewn field): it went there with the face
      const put = (who: string, p: { x: number; y: number }) => { const a = own.get(who), n = faceOf(who); if (!b.page || !a || !n) return b.page ? null : p; const k = n.r / Math.max(1, a.r); return { x: n.x + (p.x - a.x) * k, y: n.y + (p.y - a.y) * k, k }; };
      const pairs = b.page ? faces.filter((q) => own.has(q.who) && own.get(q.who).r > 4).map((q) => { const a = own.get(q.who), k = q.r / a.r; return { k, x: q.x - a.x * k, y: q.y - a.y * k }; }) : [], laid = !b.page ? { k: 1, x: 0, y: 0 } : pairs.length && pairs.every((q) => Math.abs(q.k - pairs[0].k) < 0.01 && Math.abs(q.x - pairs[0].x) < 8 && Math.abs(q.y - pairs[0].y) < 8) && faces.every((q) => own.has(q.who)) ? pairs[0] : null, on = (q: { x: number; y: number }) => (laid ? { x: q.x * laid.k + laid.x, y: q.y * laid.k + laid.y } : q), whole = !!laid && laid.k > 0.86, E = t.template === "nakshiKantha" ? { x0: 34, y0: 132, x1: 1046, y1: 1788 } : { x0: 0, y0: 0, x1: W, y1: H };
      const scr = (a: Any, q: { x: number; y: number }) => put(a.who, sf.toScreen({ x: a.x + q.x, y: a.y + q.y }));
      const busy = doing(pl.shot, f / dur, dur, fps); for (const w of lens?.frame ?? []) if (!people.has(w)) busy.things.add(w);
      const heads = onStage.flatMap((a: Any) => { const q = faceOf(a.who); return q && q.r > 9 && q.x > -400 ? [{ who: a.who, r: headBox(q) }] : []; }).filter((q: Any) => seen(q.r));
      const hands = onStage.filter((a: Any) => busy.hands.has(a.who) && a.at && !a.thingPx).flatMap((a: Any) => { const q = faceOf(a.who); if (!q || q.r <= 9) return []; return [a.at.hand].flatMap((h) => { const p = scr(a, h), r = q.r * 0.42; return p ? [{ who: a.who, r: { x0: p.x - r, x1: p.x + r, y0: p.y - r, y1: p.y + r } }] : []; }); }).filter((q: Any) => seen(q.r));
      const things = [...busy.things].flatMap((id) => {
        const holder = onStage.find((a: Any) => a.held === id && a.at), size = Math.max(0.12, Math.min(1.2, (t.things ?? []).find((q: Any) => q.id === id)?.height ?? 0.3));
        if (holder) { const q = faceOf(holder.who), p = scr(holder, holder.at.hand); if (!p || !q) return []; const r = q.r * Math.min(1.6, size * 2.2); return [{ who: id, r: { x0: p.x - r * 0.8, x1: p.x + r * 0.8, y0: p.y - r * 1.2, y1: p.y + r * 0.5 } }]; }
        const l = pl.act.loose.find((q: Any) => q.id === id && !q.below); if (!l || !laid) {
          // a piece of the set that is not half the picture (a lamp post, a bell, a pot on the stove)
          const pc = !laid ? undefined : pl.layout.placed.find((q: Any) => q.id === id || q.thing === id), mk = pc && pl.layout.marks[pc.id]; if (!mk || pc.def.row === "floor") return []; const c = on(sf.toScreen({ x: mk.x, y: mk.y })), kk = (sf.lens ? sf.lens.kAt(b.sfs.pl.layout.marks[pc.id] ?? mk, pc.id) : sf.v.s) * laid!.k, w2 = (pc.w * kk) / 2; return w2 * 2 > W * 0.45 ? [] : [{ who: id, r: { x0: c.x - w2 * 0.8, x1: c.x + w2 * 0.8, y0: c.y - w2 * 0.8, y1: c.y + w2 * 0.8 } }];
        }
        const p = on(sf.toScreen({ x: l.x, y: l.y - l.lift })), k = (sf.lens ? sf.lens.kAt(sf.lens.pl.act.loose.find((q: Any) => q.id === id) ?? l, id) : sf.v.s) * laid.k, h = Math.max(80, Math.min(640, size * 540)) * k; return [{ who: id, r: { x0: p.x - h * 0.45, x1: p.x + h * 0.45, y0: p.y - h, y1: p.y } }];
      }).filter((q) => seen(q.r));
      // ── the crowd, through the same camera ──
      const mob: { r: Rect; feet: number; h: number; back: boolean }[] = [], w = (pl.shot.world ?? null) as Any;
      if (w?.formations?.length && laid) {
        const kit = e.kit(), off = (b.sfs.pl as Any).off, lf = b.sfs.lens, M = kit.METRE, to = (p: Any) => { const page = !!w.arena && lf?.cam.kind !== "lens", p1 = page ? kit.onPage(p) : p; return kit.project(lf ? lf.cam : (b.sfs.cam ?? { kind: "crop", s: 1, tx: 0, ty: 0 }), off ? [p1[0] - off[0] * M, p1[1] - off[1] * M, p1[2]] : p1); };
        const now0 = (b.sfs.pl as Any).world ?? kit.worldAt(kit.worldOf(pl.shot), { sec: f / fps, dur: dur / fps, seed: pl.seed }), G = e.gamesOf(w), solid = t.template === "clay" ? true : t.template === "retro3d" ? "light" : undefined, cast = Object.values(now0.supports ?? {}).map((q: Any) => q.at);
        const many = G?.manyAt(kit.worldOf(pl.shot), { sec: f / fps, dur: dur / fps, seed: pl.seed, q: e.FULL, solid, cast, backdrop: pl.plan.backdrop, ...(G.leadsOf ? { leads: G.leadsOf(b.sfs) } : {}) });
        for (const q of many?.formations ?? []) for (const m of q.now.members) { const l0 = laid!, a0 = to(e.fromMetres(m.at)), a = { ...on(a0), z: a0.z, k: a0.k * l0.k }, k = a.k * M * 1.7 * (m.size ?? 1), r = k * 0.085; if (a.z < 0.6 || k < 20) continue; mob.push({ r: { x0: a.x - r, x1: a.x + r, y0: a.y - k, y1: a.y - k + r * 2 }, feet: a.y, h: k, back: true }); }
      }
      const crowd = mob.filter((m) => m.r.x1 > 0 && m.r.x0 < W && m.feet > 0 && m.r.y0 < H);
      // ── words ──
      for (const [kind, r] of [["caption", b.cap], ["bubble", b.bubble]] as const) {
        if (!r) continue; const hold = Math.max(0, holdOf(f)), id = `${i}|${hold}|${kind}|${kind === "caption" ? r.from.toFixed(2) : "line"}`; let q = said.get(id); if (!q) { said.set(id, (q = { id, kind, sec, head: [], hand: [], thing: [], crowd: 0, unsafe: false, places: 0, at: new Set() })); if (kind === "caption") { out.phrases++; if (was && was.hold === hold && Math.abs(was.y - r.y0) > 30) out.hops++; was = { hold, y: r.y0 }; } }
        const hit = (l: Any[], share: number, to: string[]) => { for (const x of l) if (over(r, x.r) / area(x.r) > share && !to.includes(x.who)) { to.push(x.who); q!.sec = sec; } };
        hit(heads, 0.03, q.head);
        // the tail is a part of the bubble: over whose head does it run on its way to the mouth
        if (kind === "bubble") { const me = pl.speaker && faceOf(pl.speaker.who); if (me) { const ax = Math.min(Math.max(me.x, r.x0 + 40), r.x1 - 40), ay = b.down === false || r.y0 > me.y ? r.y0 : r.y1; for (const o of heads) { if (o.who === me.who) continue; for (let u = 0; u <= 1; u += 0.05) { const x = ax + (me.x - ax) * u, y = ay + (me.y - ay) * u; if (Math.hypot(x - me.x, y - me.y) < me.r) break; if (x > o.r.x0 + 6 && x < o.r.x1 - 6 && y > o.r.y0 + 6 && y < o.r.y1 - 6) { if (!q.head.includes(o.who)) { q.head.push(o.who); q.sec = sec; } break; } } } } } hit(hands, 0.3, q.hand); hit(things, 0.3, q.thing); q.crowd = Math.max(q.crowd, crowd.filter((m) => over(r, m.r) / area(m.r) > 0.3).length); if (r.y0 < SAFE.top - 1 || r.y1 > SAFE.bottom + 1) q.unsafe = true; q.at.add(Math.round(r.y0 / 10)); q.places = q.at.size;
      }
      // ── the first picture of a hold ──
      if (firsts.has(f) && whole) {
        const bad: string[] = []; let n = 0; const close = !!lens && lens.share >= 0.8, near = lens?.near;
        for (const a of onStage) {
          if (a.who === near || !a.at || a.thingPx || (sf.lens && b.sfs.lens.cut.out.has(a.who))) continue; const P = (q: { x: number; y: number }) => on(sf.toScreen({ x: a.x + q.x, y: a.y + q.y })), hd = faceOf(a.who), k = (sf.lens ? 1 : sf.v.s) * laid!.k; if (!hd || hd.r < 14) continue;
          const c = P({ x: 0, y: 0 }), box: Rect = { x0: c.x + a.at.box.l * k, x1: c.x + a.at.box.r * k, y0: c.y + a.at.box.t * k, y1: c.y + a.at.box.b * k }, inside = over(box, E) / area(box); if (inside < 0.04) continue; n++; if (a.walking && inside < 0.6) continue;
          const top = hd.y - hd.r * 1.15, chin = hd.y + hd.r, hip = P(a.at.hip).y, foot = P(a.at.foot).y, upright = !a.ride && !/\.(?:ride|drive)$/.test(a.spot) && !(pl.aboard ?? []).some((q: Any) => q.who === a.who) /* (in a boat or on a saddle the hull ends a body, not the picture) */ && foot - hip > hd.r * 1.2 && hip - chin > hd.r * 0.6, L = hd.x - hd.r, R = hd.x + hd.r, sideCut = Math.max(E.x0 - L, R - E.x1) / (2 * hd.r);
          if (top > E.y1 || chin < E.y0) bad.push(`${a.who} without a head`); else if (sideCut > 0.12) bad.push(sideCut >= 1 ? `${a.who} without a head` : `${a.who} half a face`); else if (top < E.y0 - hd.r * 0.45 && !close) bad.push(`${a.who} head cut above`);
          else if (E.y1 < chin + hd.r * 0.55) bad.push(`${a.who} cut at the neck`); else if (upright && E.y1 > hip + (foot - hip) * 0.4 && E.y1 < foot - hd.r * 0.12) bad.push(`${a.who} cut ${E.y1 < hip + (foot - hip) * 0.68 ? "at the knee" : "at the shin"}`);
        }
        const inPic = crowd.filter((m) => over({ x0: m.r.x0 - 10, x1: m.r.x1 + 10, y0: m.r.y0, y1: m.feet }, E) > 0), headless = inPic.filter((m) => m.r.y0 + (m.r.y1 - m.r.y0) * 0.5 < E.y0); if (inPic.length > 2 && headless.length / inPic.length > 0.34) bad.push(`the crowd without heads (${headless.length} of ${inPic.length})`);
        out.cuts.push({ sec, scene: i, bad, people: n });
      }
      // ── the crowd behind the leads ──
      if (crowd.length && heads.length) {
        const lead = onStage.flatMap((a: Any) => { const h = heads.find((q: Any) => q.who === a.who), q = faceOf(a.who); if (!h || !a.at) return []; const tall = (a.at.box.b - a.at.box.t) * (sf.lens ? 1 : sf.v.s) * (laid?.k ?? 1); return a.at.foot.y - a.at.hip.y > a.at.r * 1.2 && a.at.box.b - a.at.box.t > a.at.r * 3.6 ? [{ who: a.who, f: q, tall }] : [{ who: a.who, f: q, tall: 0 }]; }), stands = lead.filter((q: Any) => q.tall > 0).map((q: Any) => q.tall), tallest = Math.max(0, ...stands), hs = crowd.map((m) => m.h).sort((a, b) => b - a);
        const grows = lead.filter((q: Any) => crowd.some((m) => { const x = (m.r.x0 + m.r.x1) / 2, y = (m.r.y0 + m.r.y1) / 2, r = (m.r.x1 - m.r.x0) / 2, d = Math.hypot((x - q.f.x) / 1.05, (y - q.f.y) / 1.2); return d < q.f.r + r * 0.7 && d > q.f.r * 0.55; })).map((q: Any) => q.who);
        out.crowds.push({ sec, n: crowd.length, big: tallest ? hs[Math.floor(hs.length * 0.1)] / tallest : 0, grows });
      }
    }
    for (const q of said.values()) { const { at: _a, ...x } = q; void _a; out.words.push(x); }
    from += dur;
  });
  return out;
}

/** a feeling that is news: is there a stretch of it in which whoever feels it is in the picture, turned to us, whole in the face and a quarter of it high */
export type Felt = { sec: number; who: string; feel: string; there: boolean; turned: boolean; whole: boolean; large: boolean; ok: boolean; /** nobody else in that picture is nearer; undefined: they are alone in it */ nearest?: boolean };
export function feltIn(e: Engine, t: Any, news: readonly { scene: number; on: number; until: number; who: string[]; feel: string }[]): Felt[] {
  const meta = e.computeTimelineMeta(t, null), fps = meta.fps as number, people = new Set((t.characters ?? []).map((c: Any) => c.id)), starts = (meta.sceneFrames as number[]).map((_, i) => (meta.sceneFrames as number[]).slice(0, i).reduce((a, b) => a + b, 0));
  return news.flatMap((n) => n.who.map((who): Felt => {
    const dur = meta.sceneFrames[n.scene] as number, a = n.on * fps, b = Math.min(dur - 1, n.until * fps, a + (n.on < 0.6 ? 3 : 2.2) * fps), l: (Omit<Felt, "who" | "feel">)[] = [];
    for (let f = Math.round(a); f <= b; f += Math.round(fps / 5)) {
      const q = e.wordBoxes(t, n.scene, f, dur, starts[n.scene], e.FULL), sf = q.sf0, faces = (q.page?.faces ?? sf.faces) as Any[], own = (sf.faces as Any[]).find((x) => x.who === who), h = faces.find((x) => x.who === who), me = sf.pl.actors.find((x: Any) => x.who === who && !/^off/.test(x.spot)), sec = +((starts[n.scene] + f) / fps).toFixed(2);
      const k = own && h ? (h.r / Math.max(1, own.r)) * (sf.lens ? 1 : sf.v.s) : 1, box = me?.at?.box, r = h?.r ?? 0, there = !!h && !!me && r > 8 && !q.sfs.lens?.cut.out.has(who) && h.x > -r * 0.3 && h.x < W + r * 0.3 && h.y > -r * 0.3 && h.y < H + r * 0.3, others = there ? faces.filter((x) => !n.who.includes(x.who) && people.has(x.who) && x.r > 8 && x.x > 0 && x.x < W && x.y > 0 && x.y < H) : [];
      const v = { there, turned: there && Math.abs(me.seen?.yaw ?? 0) < 100, whole: there && h.x - r * 0.8 > 0 && h.x + r * 0.8 < W && h.y - r > 0 && h.y + r < H, large: there && !!box && (Math.max(box.b - box.t, (box.r - box.l) * 0.8) * k) / H >= 0.25 };
      l.push({ sec, ...v, ok: v.turned && v.whole && v.large, ...(others.length ? { nearest: others.every((x) => x.r <= r * 1.06) } : {}) });
    }
    // three looks running are long enough to read it; where that never is, the best single look says what was missing
    const run = l.findIndex((_, i) => [0, 1, 2].every((d) => l[i + d]?.ok || i + d >= l.length && l.length < 3)), best = run >= 0 ? l[run + (l[run + 1] ? 1 : 0)] : [...l].sort((x, y) => +y.there + +y.whole + +y.turned + +y.large - (+x.there + +x.whole + +x.turned + +x.large))[0];
    return { ...(best ?? { sec: 0, there: false, turned: false, whole: false, large: false }), ok: run >= 0, who, feel: n.feel };
  }));
}
