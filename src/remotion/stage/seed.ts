import type { Shot, Staging } from "./types";

/**
 * Seeds (MASTER §1.9.1, the seventh contract): every seeded draw in a shot hashes (reel seed, shot.seedKey) and
 * nothing else, never the shot's index or position. So a replay that names its source (`link.of`) inherits the
 * source's seedKey and lays out the same crowds, dressing and light jitter, and moving or inserting a shot does
 * not reshuffle the shots after it. With no seedKey the key is the shot index as a string, so a reel written
 * before seeds existed draws exactly what it drew before.
 */

/** FNV-1a, 32 bits: small, fast and the same on every machine */
export function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}

/** The seedKey a shot draws with: its own, its link source's (followed through chains), else its index. */
export function shotSeedKey(staging: Pick<Staging, "shots"> | null | undefined, index: number): string {
  const shots: Shot[] = Array.isArray(staging?.shots) ? staging!.shots : [];
  const seen = new Set<number>();
  let i = index;
  // a linked shot draws with the shot it links to; a chain of links is followed, a loop is cut
  while (shots[i] && !seen.has(i)) {
    seen.add(i);
    const sh = shots[i];
    if (typeof sh.seedKey === "string" && sh.seedKey) return sh.seedKey;
    const of = sh.link && typeof sh.link.of === "string" ? sh.link.of : undefined;
    const j = of ? shots.findIndex((s) => s?.id === of) : -1;
    if (j < 0) break;
    i = j;
  }
  return String(i);
}

/** The shot's seed: a 32-bit number from the reel seed and the shot's seedKey. */
export function shotSeed(staging: Pick<Staging, "shots" | "seed"> | null | undefined, index: number): number {
  const reel = typeof staging?.seed === "number" && Number.isFinite(staging.seed) ? staging.seed : 0;
  return hash32(`${reel}|${shotSeedKey(staging, index)}`);
}

/**
 * A seeded number in 0..1 for one named draw ("crowd.3.x", "light.jitter"). Stateless: the same seed and salt
 * always give the same number, so draws never depend on the order they are made in.
 */
export function rand(seed: number, salt: string | number = 0): number {
  let x = (hash32(`${seed >>> 0}:${salt}`) + 0x6d2b79f5) >>> 0;
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}

/** A stream of seeded numbers in 0..1 (mulberry32), for a solver that needs many in a fixed order. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), a | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth seeded noise in -1..1 over time (two octaves of interpolated seeded values): a shake, a flicker. */
export function noise(seed: number, salt: string, x: number): number {
  const oct = (f: number, s: string) => {
    const i = Math.floor(x * f), u = x * f - i, w = u * u * (3 - 2 * u);
    const a = rand(seed, `${salt}${s}${i}`) * 2 - 1, b = rand(seed, `${salt}${s}${i + 1}`) * 2 - 1;
    return a + (b - a) * w;
  };
  return Math.max(-1, Math.min(1, oct(1, "a") * 0.7 + oct(2.3, "b") * 0.3));
}
