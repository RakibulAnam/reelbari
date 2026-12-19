import * as THREE from "three";
import type { CardTier } from "./card";

/**
 * Which TIER each Toon World performer is drawn at this shot (MASTER §1.7.4, performer tiers T8/T14), chosen by how
 * big they are on screen, never by the director:
 *   hero  close and medium (a figure over 60% of the frame's height, or the people the shot is about): the full card,
 *         redrawn every frame; at most 4 per shot in 3D;
 *   talk  a figure 25–60% of the frame's height, or anybody past the hero cap: a half-size texture redrawn only when
 *         its pose, mouth, blink or mood changes (ActorCard { tier: "talk" }); at most 4 more (8 named in all).
 * Smaller still is crowd territory (faceless cards and strips, the crowd system's job); a named cast member that
 * small is still a talk card, which costs almost nothing when it stands still.
 *
 * BENCH.md found the 3D style GPU-bound (SwiftShader is ~54× slower), so the tier mainly saves canvas redraws and
 * texture uploads, the per-frame cost a GPU does not hide. Pure; never throws.
 */
export type PerformerIn = { id: string; /** projected height / frame height, 0..1+ */ frac: number; talking?: boolean; dancing?: boolean; /** the shot is about them (camera `on`) */ focus?: boolean };

export function performerTiers(list: readonly PerformerIn[] | null | undefined, caps: { hero?: number } = {}): Map<string, CardTier> {
  const out = new Map<string, CardTier>();
  try {
    const heroCap = Math.max(0, Math.min(8, Math.round(caps.hero ?? 4)));
    const ranked = [...(list ?? [])].filter((p) => p && typeof p.id === "string").map((p) => ({ ...p, frac: Number.isFinite(p.frac) ? p.frac : 0 }))
      .sort((a, b) => Number(!!b.focus) - Number(!!a.focus) || b.frac - a.frac || a.id.localeCompare(b.id));
    let heroes = 0;
    for (const p of ranked) {
      const big = p.focus || p.frac > 0.6 || (p.frac >= 0.25 && !p.talking && !p.dancing && heroes < 2);
      if (big && heroes < heroCap) { out.set(p.id, "hero"); heroes++; } else out.set(p.id, "talk");
    }
  } catch { /* an unreadable list gives no tiers: every card stays a hero card */ }
  return out;
}

/**
 * How tall a standing figure looks on screen: the share of the frame's height between its feet and the top of its
 * head (`height` world units above `feet`), through the shot's camera. 0 when it is behind the camera.
 */
export function projectedFrac(feet: THREE.Vector3, height: number, camera: THREE.Camera): number {
  try {
    camera.updateMatrixWorld();
    const a = feet.clone().project(camera), b = feet.clone().add(new THREE.Vector3(0, height, 0)).project(camera);
    if (a.z > 1 || b.z > 1) return 0;
    return Math.max(0, Math.abs(b.y - a.y) / 2);
  } catch { return 0; }
}
