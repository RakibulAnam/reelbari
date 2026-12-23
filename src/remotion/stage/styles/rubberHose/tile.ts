/**
 * Two small pictures made by code, once: watercolour that has pooled and dried, and the grain of old film. They are laid
 * over shapes as patterns, which every renderer can do; an SVG turbulence filter would cost a phone its whole frame.
 */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
function chunk(type: string, data: number[]): number[] { const b = [...type].map((c) => c.charCodeAt(0)).concat(data); let c = 0xffffffff; for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8); return [...u32(data.length), ...b, ...u32((c ^ 0xffffffff) >>> 0)]; }
/** `N` x `N` steps 0..255, each with its own colour and opacity, as a PNG address (not compressed: it is 17 KB) */
function png(N: number, at: (x: number, y: number) => number, colour: (v: number) => [number, number, number, number]): string {
  const raw: number[] = []; for (let y = 0; y < N; y++) { raw.push(0); for (let x = 0; x < N; x++) raw.push(Math.max(0, Math.min(255, Math.round(at(x, y))))); }
  let a = 1, b = 0; for (const v of raw) { a = (a + v) % 65521; b = (b + a) % 65521; }
  const z = [0x78, 1, 1, raw.length & 255, raw.length >> 8, ~raw.length & 255, (~raw.length >> 8) & 255, ...raw, ...u32(((b << 16) | a) >>> 0)], pal: number[] = [], op: number[] = [];
  for (let v = 0; v < 256; v++) { const c = colour(v); pal.push(c[0], c[1], c[2]); op.push(Math.round(c[3] * 255)); }
  const all = [137, 80, 78, 71, 13, 10, 26, 10, ...chunk("IHDR", [...u32(N), ...u32(N), 8, 3, 0, 0, 0]), ...chunk("PLTE", pal), ...chunk("tRNS", op), ...chunk("IDAT", z), ...chunk("IEND", [])];
  let s = ""; for (const v of all) s += String.fromCharCode(v); return `data:image/png;base64,${btoa(s)}`;
}
const jog = (x: number, y: number, s: number) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
/** soft noise that repeats every `n` cells */
const soft = (x: number, y: number, n: number, s: number) => { const i = Math.floor(x * n), j = Math.floor(y * n), u = x * n - i, v = y * n - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), q = (p: number, r: number) => jog(((p % n) + n) % n, ((r % n) + n) % n, s); return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
const once = <T,>(f: () => T) => { let v: T | undefined; return () => (v ??= f()); };
/** dried watercolour: dark where the paint pooled, light where the paper shows, with a thin tide line between */
export const washTile = once(() => { const N = 112; return png(N, (x, y) => { const u = x / N, v = y / N, wx = u + 0.08 * (soft(u, v, 4, 5) - 0.5), wy = v + 0.08 * (soft(u, v, 4, 9) - 0.5), n = soft(wx + 1, wy + 1, 3, 1) * 0.55 + soft(wx + 1, wy + 1, 7, 2) * 0.3 + soft(u, v, 28, 3) * 0.15, tide = Math.max(0, 1 - Math.abs(n - 0.56) / 0.022) * 0.13; return 255 * Math.max(0, Math.min(1, (n - 0.5) * 1.7 + 0.5 + tide + (jog(x, y, 4) - 0.5) * 0.07)); }, (v) => { const k = v / 255 - 0.5; return k > 0 ? [82, 48, 28, Math.min(0.24, k * 0.42)] : [255, 244, 214, Math.min(0.36, -k * 0.74)]; }); });
/** film grain, and here and there a speck */
export const grainTile = once(() => { const N = 120; return png(N, (x, y) => 128 + (jog(x, y, 6) - 0.5) * 200 * (0.45 + 0.55 * jog(x >> 1, y >> 1, 7)), (v) => { const k = v / 255 - 0.5; return k > 0 ? [40, 24, 14, k * 0.3] : [255, 240, 208, -k * 0.24]; }); });
