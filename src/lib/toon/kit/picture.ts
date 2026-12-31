import type { Drawing } from "./shape";

/** A drawing of the kit as a picture (SVG, in the pen's look), for an AI to judge and for the owner's page. No browser is needed. */
const INK = "#2b1826", TAU = Math.PI * 2, f = (v: number) => Math.round(v * 10) / 10;
type P = [number, number];
export type Look = Record<string, string>;
const colour = (v: unknown, C: Look) => { const w = typeof v === "string" && v[0] === "$" ? C[v.slice(1)] : v; return typeof w === "string" && /^#[0-9a-f]{3,8}$/i.test(w) ? w : "#c9a06a"; };
const curve = (p: P[], closed: boolean) => { const n = p.length, g = (i: number) => (closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]); let s = `M${f(p[0][0])} ${f(p[0][1])}`; for (let i = 0; i < (closed ? n : n - 1); i++) { const a = g(i - 1), b = g(i), c = g(i + 1), e = g(i + 2); s += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`; } return s + (closed ? "Z" : ""); };
let ids = 0;
/** the shapes with `u` pixels a unit, their ground at (x0, y0); `box` grows with what is painted */
function shapes(list: unknown[][] | undefined, C: Look, u: number, x0: number, y0: number, box?: number[], glass = 0.45, ink = 6): string {
  let out = ""; const grow = (p: P[]) => { if (box) for (const [x, y] of p) { box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); } };
  for (const s of list ?? []) {
    const [k, ...a] = s as [string, ...unknown[]], at = (p: number[]): P => [x0 + p[0] * u, y0 - p[1] * u];
    if (k === "line" || k === "mark") { const p = (a[0] as number[][]).map(at), z = curve(p, false), w = Math.max(1.5, (a[1] as number) * u); grow(p); if (k === "line") out += `<path d="${z}" fill="none" stroke="${INK}" stroke-width="${f(w + ink * 1.6)}"/>`; out += `<path d="${z}" fill="none" stroke="${colour(a[2], C)}" stroke-width="${f(w)}"/>`; continue; }
    const oval = k === "el" || k === "glow", p: P[] = oval ? Array.from({ length: 12 }, (_, i) => at([(a[0] as number) + Math.cos((i / 12) * TAU) * (a[2] as number), (a[1] as number) + Math.sin((i / 12) * TAU) * (a[3] as number)])) : (a[0] as number[][]).map(at);
    const path = (q: P[]) => (k === "poly" ? `M${q.map((r) => `${f(r[0])} ${f(r[1])}`).join("L")}Z` : curve(q, true)), z = path(p), col = colour(oval ? a[4] : a[1], C), id = `k${++ids}`; if (k !== "glow") grow(p);
    out += `<path d="${z}" fill="${col}"${k === "glow" ? ` opacity="${glass}"` : ""}/>`;
    if (k !== "glow" && k !== "flat") out += `<clipPath id="${id}"><path d="${z}"/></clipPath><path clip-path="url(#${id})" clip-rule="evenodd" fill-rule="evenodd" fill="#5c3478" opacity=".25" d="M-9000-9000H9000V9000H-9000Z${path(p.map(([x, y]) => [x - 12, y - 9]))}"/><path d="${z}" fill="none" stroke="${INK}" stroke-width="${ink}"/>`;
  }
  return out;
}
const eye = (x: number, y: number, r: number) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 0.9)}" ry="${f(r)}" fill="#fffaf0" stroke="${INK}" stroke-width="5"/><circle cx="${f(x + r * 0.2)}" cy="${f(y)}" r="${f(r * 0.5)}" fill="${INK}"/><circle cx="${f(x + r * 0.35)}" cy="${f(y - r * 0.22)}" r="${f(r * 0.16)}" fill="#fff"/>`;
const smile = (x: number, y: number, w: number) => `<path d="M${f(x - w / 2)} ${f(y - 4)}Q${f(x)} ${f(y + w * 0.75)} ${f(x + w / 2)} ${f(y - 4)}Z" fill="#5a1526" stroke="${INK}" stroke-width="5"/>`;
const limb = (p: P[], w: number, col: string) => { const z = curve(p, false); return `<path d="${z}" fill="none" stroke="${INK}" stroke-width="${f(w + 11)}"/><path d="${z}" fill="none" stroke="${col}" stroke-width="${f(w)}"/>`; };

export function pictureOf(d: Drawing, look: Look = {}, px = 480, bg = "#f3dcc0"): string {
  const C = { ...(d.colors ?? {}), ...look }, wrap = (b: number[], inner: string, back = bg) => { const pad = 34, w = b[2] - b[0] + pad * 2, h = b[3] - b[1] + pad * 2, s = Math.max(w, h), x = b[0] - pad - (s - w) / 2, y = b[1] - pad - (s - h) / 2; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(x)} ${f(y)} ${f(s)} ${f(s)}" width="${px}" height="${px}" stroke-linecap="round" stroke-linejoin="round">${back === "none" ? "" : `<rect x="${f(x)}" y="${f(y)}" width="${f(s)}" height="${f(s)}" fill="${back}"/>`}${inner}</svg>`; };
  if (d.type === "move") {
    const F = d.frames as { hip: number; lean: number; up: number; turn: number; f: P[]; a: P[] }[], L = 150, A = 140, T = 150; let s = "";
    const joint = (a: P, b: P, l: number, bend: number): P[] => { const dx = b[0] - a[0], dy = b[1] - a[1], q = Math.min(l, Math.hypot(dx, dy)) || 1, h = Math.sqrt(Math.max(0, (l * l - q * q) / 4)), n = Math.hypot(dx, dy) || 1; return [a, [(a[0] + b[0]) / 2 + (bend * h * -dy) / n, (a[1] + b[1]) / 2 + (bend * h * dx) / n], b]; };
    F.forEach((q, i) => { const X = i * 360, hip: P = [0, -q.hip * L], sh: P = [Math.sin(q.lean) * T, hip[1] - Math.cos(q.lean) * T], c = ["#7a4fd0", "#e6a233"]; s += `<g transform="translate(${X} ${f(-q.up * L)}) rotate(${f((q.turn * 180) / Math.PI)} 0 ${f(hip[1])})">${limb(joint(hip, [q.f[0][0] * L, -q.f[0][1] * L], L, -1), 20, "#7a5a8a")}${limb(joint(sh, [sh[0] + q.a[0][0] * A, sh[1] + q.a[0][1] * A], A, 1), 15, "#9a6a4a")}${limb([hip, sh], 46, c[0])}${limb(joint(hip, [q.f[1][0] * L, -q.f[1][1] * L], L, -1), 20, "#4a5f9a")}<circle cx="${f(sh[0] + Math.sin(q.lean) * 52 + 4)}" cy="${f(sh[1] - Math.cos(q.lean) * 58)}" r="44" fill="#c98a5c" stroke="${INK}" stroke-width="6"/><circle cx="${f(sh[0] + Math.sin(q.lean) * 52 + 26)}" cy="${f(sh[1] - Math.cos(q.lean) * 58 - 4)}" r="6" fill="${INK}"/>${limb(joint(sh, [sh[0] + q.a[1][0] * A, sh[1] + q.a[1][1] * A], A, 1), 15, "#c98a5c")}</g><line x1="${X - 150}" x2="${X + 150}" y1="8" y2="8" stroke="#a8784a" stroke-width="7"/>`; });
    const w = F.length * 360; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-190 -640 ${w + 20} 700" width="${Math.min(1200, F.length * 230)}" height="${Math.round((Math.min(1200, F.length * 230) * 700) / (w + 20))}" stroke-linecap="round" stroke-linejoin="round"><rect x="-190" y="-640" width="${w + 20}" height="700" fill="${bg}"/>${s}</svg>`;
  }
  if (d.type === "scenery") {
    const u = 4, sky = d.sky as string[], g = d.ground as string[], W = 320 * u, H = 640, hz = 380, stars = d.stars ? Array.from({ length: 60 }, (_, i) => `<circle cx="${(i * 397) % W}" cy="${(i * 211) % hz}" r="${1 + (i % 3)}" fill="#fff3d8"/>`).join("") : "";
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${Math.round(px * 1.4)}" height="${Math.round((px * 1.4 * H) / W)}" stroke-linecap="round" stroke-linejoin="round"><defs><linearGradient id="s" x2="0" y2="1">${sky.map((c, i) => `<stop offset="${f(i / (sky.length - 1))}" stop-color="${colour(c, C)}"/>`).join("")}</linearGradient><linearGradient id="g" x2="0" y2="1"><stop stop-color="${colour(g[0], C)}"/><stop offset="1" stop-color="${colour(g[1], C)}"/></linearGradient></defs><rect width="${W}" height="${hz + 4}" fill="url(#s)"/>${stars}${shapes(d.shapes, C, u, W / 2, hz)}<rect y="${hz}" width="${W}" height="${H - hz}" fill="url(#g)"/><line x2="${W}" y1="${hz}" y2="${hz}" stroke="${INK}" stroke-width="4" opacity=".4"/>${shapes(d.floor as unknown[][], C, 3.2, W / 2, hz)}</svg>`;
  }
  const b = [1e9, 1e9, -1e9, -1e9], u = 5;
  if (d.type === "creature") {
    // its head on a plain body of its measures, as the pen will give it one
    const q = d.body as { height: number; build: number; skin: string; top?: string; bottom?: string }, sk = colour(q.skin, C), top = colour(q.top ?? q.skin, C), bot = colour(q.bottom ?? q.skin, C), hu = 3.1 * (d.big as number), four = !!d.base, H = Math.max(q.height * 400, 330), body = Math.max(120, H - 100 * hu), chin = -body, w = 62 * q.build, back = shapes(d.back as unknown[][], C, H / 100, 0, 0, b);
    const base = four ? limb([[-110, -60], [-110, 0]], 34, sk) + limb([[20, -60], [20, 0]], 34, sk) + limb([[-110, chin + 40], [20, chin + 40]], 110, sk) : [-1, 1].map((s) => limb([[s * w * 0.45, chin * 0.45], [s * w * 0.55, 0]], 26, bot) + limb([[s * w * 0.8, chin * 0.88], [s * w * 1.7, chin * 0.6], [s * w * 1.8, chin * 0.35]], 20, sk)).join("") + `<path d="${curve([[-w * 0.5, chin], [w * 0.5, chin], [w, chin * 0.85], [w * 0.9, chin * 0.4], [-w * 0.9, chin * 0.4], [-w, chin * 0.85]], true)}" fill="${top}" stroke="${INK}" stroke-width="6"/>`;
    b[0] = Math.min(b[0], -w * 2); b[2] = Math.max(b[2], w * 2); b[1] = Math.min(b[1], chin); b[3] = Math.max(b[3], 10); const hx = four ? 60 : 0, head = shapes(d.shapes, C, hu, hx, chin + 12, b), m = d.mouth as number[];
    return wrap(b, `${four ? "" : back}${base}${four ? back : ""}${head}${(d.eyes as number[][]).map((e) => eye(hx + e[0] * hu, chin + 12 - e[1] * hu, e[2] * hu)).join("")}${smile(hx + m[0] * hu, chin + 12 - m[1] * hu, m[2] * hu)}`);
  }
  if (d.type === "worn") {
    const inner = shapes(d.shapes, C, u, 0, 0, b, 0.2);
    return wrap(b, `<ellipse cx="0" cy="${-47 * u}" rx="${33 * u}" ry="${35 * u}" fill="#c98a5c" stroke="${INK}" stroke-width="6"/>${eye(-14 * u, -50 * u, 9 * u)}${eye(14 * u, -50 * u, 9 * u)}${smile(0, -30 * u, 20 * u)}${inner}`);
  }
  const inner = shapes(d.shapes, C, u, 0, 0, b); return b[0] > b[2] ? wrap([0, 0, 10, 10], "") : wrap(b, inner);
}
/** The same as a PNG, for an AI's eye; null when this machine cannot make one (then nobody looks, and the drawing is taken as it is). */
export async function pngOf(d: Drawing, look?: Look, px?: number): Promise<string | null> {
  try { const sharp = (await import("sharp")).default; return `data:image/png;base64,${(await sharp(Buffer.from(pictureOf(d, look, px))).png().toBuffer()).toString("base64")}`; } catch (e) { console.warn(`[kit] no picture: ${e instanceof Error ? e.message.slice(0, 120) : e}`); return null; }
}
