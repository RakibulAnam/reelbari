/**
 * What the model wrote, as the pen can read it: a number where a number belongs, a word where a word belongs, and a field of the
 * wrong kind left out (each has a default). Unknown words are harmless, the pen reads them as the plain case.
 */
type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
export const objs = (v: unknown): Obj[] => (Array.isArray(v) ? v.filter(isObj) : isObj(v) ? [v] : []);
const NUM = new Set(["x", "y", "z", "s", "dx", "height", "build", "size", "from", "gone", "arc", "for", "glasses", "fem", "old", "gap", "open", "flip", "hidden", "seed", "talk", "n", "fast"]), LIST = new Set(["do", "who", "things", "pieces", "shapes", "fx", "move", "cam", "on", "at"]);
const num = (v: unknown, lim = 50): number | undefined => { const n = typeof v === "boolean" ? +v : typeof v === "string" && v.trim() ? Number(v) : v; return typeof n === "number" && Number.isFinite(n) ? Math.max(-lim, Math.min(lim, n)) : undefined; };
const word = (v: unknown): string | undefined => (typeof v === "string" ? v.trim().slice(0, 80) || undefined : typeof v === "number" ? String(v) : undefined);
/** the plain fields of an object */
function plain(o: Obj, size = false): Obj { const out: Obj = {}; for (const [k, v] of Object.entries(o)) { if (LIST.has(k) || k === "size" && !size) continue; const x = NUM.has(k) ? num(v) : word(isObj(v) ? (v.id ?? v.what) : v); if (x !== undefined) out[k] = x; } return out; }
/** the colours a drawing of the kit is given here */
const colors = (v: unknown): Obj | undefined => { const c = isObj(v) ? Object.entries(v).filter(([, x]) => typeof x === "string" && /^#[0-9a-f]{3,8}$/i.test(x)).slice(0, 8) : []; return c.length ? Object.fromEntries(c.map(([k, x]) => [k.replace(/^\$/, "").toLowerCase(), x])) : undefined; };
/** (over 1: written in seconds, direct.ts makes a part of the shot of it) */
const at = (v: unknown) => { const n = num(v, 20); return n !== undefined ? Math.max(0, n) : word(v); };
const thing = (v: unknown): Obj | null => { if (typeof v === "string") return v.trim() ? { what: v.trim() } : null; if (!isObj(v) || typeof v.what !== "string") return null; const m = isObj(v.move) ? v.move : null, o = plain(v), on = word(v.on), cs = colors(v.colors); if (cs) o.colors = cs; else delete o.colors; if (on) o.on = on; if (m) o.move = Object.fromEntries(["x", "y", "arc", "at", "for"].flatMap((k) => { const n = num(m[k], 20); return n === undefined ? [] : [[k, n]]; })); return o; };
const things = (v: unknown, max: number) => (Array.isArray(v) ? v : []).map(thing).filter((x): x is Obj => !!x).slice(0, max);

export const tidyCast = (c: Obj): Obj => { const o = plain(c), cs = colors(c.colors); if (cs) o.colors = cs; else delete o.colors; if (typeof o.height === "number") o.height = Math.max(0.1, Math.min(4, o.height)); if (typeof o.build === "number") o.build = Math.max(0.6, Math.min(1.8, o.build)); return o; };
export const tidyPlace = (p: Obj): Obj => ({ ...plain(p), pieces: things(p.pieces, 9) });
export function tidyDraw(d: Obj): Obj | null {
  // (now and then it wraps the drawing in one more name)
  if (!Array.isArray(d.shapes)) { const inner = Object.values(d).find((x): x is Obj => isObj(x) && Array.isArray(x.shapes)); return inner ? tidyDraw(inner) : null; }
  const c = (v: unknown) => word(v) ?? "#c9a06a", pts = (v: unknown) => (Array.isArray(v) ? v : []).flatMap((p) => { const x = Array.isArray(p) ? num(p[0], 200) : undefined, y = Array.isArray(p) ? num(p[1], 200) : undefined; return x === undefined || y === undefined ? [] : [[x, y]]; }).slice(0, 60);
  const shapes = (Array.isArray(d.shapes) ? d.shapes : []).slice(0, 40).flatMap((s): unknown[] => {
    if (!Array.isArray(s)) return []; const [k, ...a] = s;
    if (k === "el") { const n = a.slice(0, 4).map((x) => num(x, 200)); return n.length === 4 && n.every((x) => x !== undefined) ? [[k, ...n, c(a[4])]] : []; }
    const p = pts(a[0]); if (k === "poly" || k === "blob") return p.length > 2 ? [[k, p, c(a[1])]] : []; return k === "line" && p.length > 1 ? [[k, p, num(a[1], 40) ?? 5, c(a[2])]] : [];
  });
  return shapes.length ? { size: Math.max(0.05, Math.min(6, num(d.size) ?? 0.4)), shapes } : null;
}
/** A drawing nobody would know: a line or two, or nothing but boxes (a pond was once one blue rectangle). */
export function onlyBoxes(d: unknown): boolean {
  const shapes = isObj(d) && Array.isArray(d.shapes) ? (d.shapes as unknown[][]) : [], drawn = shapes.filter((s) => s[0] !== "line");
  const box = (s: unknown[]) => s[0] === "poly" && Array.isArray(s[1]) && s[1].length <= 5 && (s[1] as number[][]).every((p, i, all) => { const q = all[(i + 1) % all.length]; return Math.abs(p[0] - q[0]) < 4 || Math.abs(p[1] - q[1]) < 4; });
  return shapes.length < 3 || drawn.length > 0 && drawn.every(box);
}
export function tidyShot(s: Obj): Obj {
  const { who: _w, things: _t, cam: _c, fx: _f, ...rest } = s; void _w; void _t; void _c; void _f; const cam = isObj(s.cam) ? s.cam : {}, o = plain(rest); delete o.n;
  const on = (Array.isArray(cam.on) ? cam.on : [cam.on]).map(word).filter((x): x is string => !!x).slice(0, 6);
  o.cam = { ...plain(cam), ...(word(cam.size) ? { size: word(cam.size) } : {}), ...(word(cam.move) ? { move: word(cam.move) } : {}), on };
  o.who = objs(s.who).filter((w) => word(w.id)).slice(0, 8).map((w) => ({ ...plain(w), id: word(w.id)!.toLowerCase(), ...(word(w.on) ? { on: word(w.on) } : {}), do: objs(w.do).slice(0, 4).map((b) => { const q = plain(b), a = at(b.at); if (a !== undefined) q.at = a; if (word(b.on)) q.on = word(b.on); return q; }) }));
  o.things = things(s.things, 14); const fx = (Array.isArray(s.fx) ? s.fx : [s.fx]).map(word).filter(Boolean).slice(0, 3); if (fx.length) o.fx = fx;
  return o;
}
