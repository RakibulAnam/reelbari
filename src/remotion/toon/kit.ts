// @ts-nocheck
/**
 * THE KIT'S HAND: draws what is not in the pen's own list, from data (src/lib/toon/kit makes and keeps it): things, creatures that
 * walk and talk, whole places, what hangs in the sky, and movements. A drawing is a list of shapes in a field 100 high (y up from
 * the ground), painted back to front; a colour "$name" is looked up in its `colors`, so one drawing serves many stories.
 *   el x y rx ry colour | poly points colour | blob points colour | line points width colour    with ink
 *   mark points width colour | flat points colour | glow x y rx ry colour                       without ink
 * `anim` moves some of the shapes: {of:[first,last], move, at:[x,y], by, sec}.
 */
export function kitHand({ S, L, el, P, G, INK, getC }) {
  const TAU = Math.PI * 2, N = (v, d = 0) => (typeof v == "number" && isFinite(v) ? v : d);
  const looks = (d, o = {}) => ({ ...(d.colors ?? {}), ...((d.variations ?? []).find((v) => v.name == (o.look ?? ""))?.colors ?? {}), ...(o.colors ?? {}) });
  const colour = (v, C) => { const w = typeof v == "string" && v[0] == "$" ? C[v.slice(1)] : v; return typeof w == "string" && /^#[0-9a-f]{3,8}$/i.test(w) ? w : "#c9a06a"; };
  /** the shapes, with u pixels for one unit of the field */
  function paint(shapes, u, t, C, anim, o = {}) {
    const c = getC(), q = (p) => [p[0] * u, -p[1] * u], ink = o.ink ?? 6;
    (shapes ?? []).forEach((s, i) => { try {
      const [k, ...a] = s; c.save();
      let flow = 0;
      for (const m of anim ?? []) if (i >= m.of[0] && i <= m.of[1]) {
        const x = N(m.at?.[0]) * u, y = -N(m.at?.[1]) * u, w = (t / Math.max(0.15, N(m.sec, 1.6))) * TAU, by = N(m.by, 6), v = Math.sin(w);
        if (m.move == "sway" || m.move == "flap") { c.translate(x, y); m.move == "sway" ? c.rotate((by * v * Math.PI) / 180) : c.scale(1, 1 - (Math.min(60, by * 3) / 100) * (0.5 + 0.5 * v)); c.translate(-x, -y); }
        else if (m.move == "spin") { c.translate(x, y); c.rotate(w); c.translate(-x, -y); }
        else if (m.move == "bob") c.translate(0, -by * 0.5 * u * v); else if (m.move == "drift") c.translate(by * 0.5 * u * v, 0);
        else if (m.move == "pulse") { const z = 1 + (Math.min(40, by) / 100) * v; c.translate(x, y); c.scale(z, z); c.translate(-x, -y); }
        else if (m.move == "twinkle") c.globalAlpha *= 0.25 + 0.75 * Math.abs(Math.sin(w / 2 + i * 1.3)); else if (m.move == "flow") flow = t / Math.max(0.15, N(m.sec, 1.6));
      }
      if (k == "el" || k == "glow") { const e = el(a[0] * u, -a[1] * u, Math.abs(a[2] * u), Math.abs(a[3] * u), 0, 12); if (k == "glow") c.globalAlpha *= o.glass ?? 0.45; S(e, colour(a[4], C), k == "el" ? { ln: ink } : { ln: 0, sh: 0 }); }
      else if (k == "poly" || k == "blob" || k == "flat") S(a[0].map(q), colour(a[1], C), { poly: k == "poly", ln: k == "flat" ? 0 : ink, ...(k == "flat" ? { sh: 0 } : {}) });
      else if (k == "line" || k == "mark") {
        const p = a[0].map(q), w = Math.max(1.5, a[1] * u), col = colour(a[2], C);
        if (k == "line") L(p, w + ink * 1.6, INK);
        // (a liquid: bright pieces run along it)
        if (flow && k == "mark") { c.setLineDash([26 * u * 0.3, 20 * u * 0.3]); c.lineDashOffset = -flow * 46 * u * 0.3; }
        L(p, w, col);
        if (flow && k == "line") { c.setLineDash([w * 1.4, w * 2.2]); c.lineDashOffset = -flow * w * 3.6; L(p, w * 0.3, "#ffffff", { a: 0.6 }); }
      }
      } catch { /* (a shape that cannot be drawn is left out) */ } finally { c.restore(); } });
  }
  const spread = (shapes) => { const xs = [20], ys = [10]; for (const s of shapes ?? []) { if (s[0] == "el" || s[0] == "glow") { xs.push(Math.abs(s[1]) + (s[0] == "glow" ? 0 : s[3])); ys.push(s[2] + (s[0] == "glow" ? 0 : s[4])); } else for (const p of s[1] ?? []) { xs.push(Math.abs(p[0])); ys.push(p[1]); } } return [Math.max(...xs), Math.max(...ys)]; };
  /** as the pen keeps a thing: its width and height, how to draw it, and the drawing itself. A small thing is drawn large and made small, so that its ink does not fill it. */
  function thing(d, M) {
    const H = N(d.size, 0.4) * M, big = Math.max(H, 190), k = H / big, [w, h] = spread(d.shapes);
    const out = [(w * 2 * H) / 100, (h * H) / 100, (t, o = {}) => G(0, 0, k, () => paint(d.shapes, big / 100, t, looks(d, o), d.anim))]; out.kit = d; return out;
  }
  /** a place of its own: the far things in three widths side by side, every second one turned round */
  const far = (d, t, C) => { const c = getC(), W = 320 * 6.6; for (let i = -2; i <= 2; i++) { c.save(); c.translate(i * W, 0); if (i % 2) c.scale(-1, 1); paint(d.shapes, 6.6, 0, C, null, { ink: 5 }); c.restore(); } };
  const floor = (d, C) => { const c = getC(), W = 320 * 5; for (let i = -1; i <= 1; i++) { c.save(); c.translate(i * W, 0); if (i % 2) c.scale(-1, 1); paint(d.floor, 5, 0, C, null, { ink: 5 }); c.restore(); } };
  /** a movement at a moment: between two of its pictures, round and round */
  function moveAt(d, t) {
    const F = d.frames, n = F.length, q = ((((t / Math.max(0.2, N(d.sec, 1.2))) % 1) + 1) % 1) * n, i = Math.floor(q) % n, a = F[i], b = F[(i + 1) % n], r = q - Math.floor(q), e = r * r * (3 - 2 * r), m = (x, y) => x + (y - x) * e, mm = (x, y) => x.map((z, j) => z.map((v, l) => m(v, y[j][l])));
    return { hip: m(a.hip, b.hip), lean: m(a.lean, b.lean), up: m(a.up, b.up), rot: m(a.turn, b.turn), f: mm(a.f, b.f), a: mm(a.a, b.a), k: null };
  }
  return { paint, thing, looks, colour, far, floor, moveAt };
}
/** movements that belong to the pen itself, in the same form: hip and up in leg lengths, lean and turn in radians, feet (y up) and hands (y down) in limb lengths from hip and shoulder */
export const OWN_MOVES = {
  dig: { sec: 0.9, frames: [{ hip: 0.8, lean: 0.75, up: 0, turn: 0, f: [[-0.35, 0], [0.4, 0]], a: [[0.35, 0.85], [0.55, 0.75]] }, { hip: 0.72, lean: 0.95, up: 0, turn: 0, f: [[-0.35, 0], [0.4, 0]], a: [[0.6, 0.9], [0.85, 0.7]] }, { hip: 0.9, lean: 0.3, up: 0, turn: 0, f: [[-0.35, 0], [0.4, 0]], a: [[-0.5, 0.2], [-0.25, -0.05]] }] },
  swim: { sec: 1.3, frames: [{ hip: 0.97, lean: 0, up: 0.15, turn: 1.35, f: [[-0.25, 0.1], [0.25, 0.02]], a: [[-0.2, -0.95], [0.2, 0.9]] }, { hip: 0.97, lean: 0, up: 0.22, turn: 1.35, f: [[0.25, 0.02], [-0.25, 0.1]], a: [[0.7, 0.2], [-0.7, 0.2]] }, { hip: 0.97, lean: 0, up: 0.15, turn: 1.35, f: [[-0.25, 0.1], [0.25, 0.02]], a: [[0.2, 0.9], [-0.2, -0.95]] }, { hip: 0.97, lean: 0, up: 0.22, turn: 1.35, f: [[0.25, 0.02], [-0.25, 0.1]], a: [[-0.7, 0.2], [0.7, 0.2]] }] },
  fly: { sec: 1.8, frames: [{ hip: 0.97, lean: 0, up: 1, turn: 1.15, f: [[-0.16, 0.02], [0.1, 0.05]], a: [[-0.3, 0.85], [0.16, -0.97]] }, { hip: 0.97, lean: 0, up: 1.16, turn: 1.15, f: [[-0.06, 0.05], [0.2, 0.02]], a: [[-0.36, 0.82], [0.1, -0.98]] }] },
};
