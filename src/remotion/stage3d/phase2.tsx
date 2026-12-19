import React, { useMemo } from "react";
import * as THREE from "three";
import { packPlacePlanForSet as placePlanForSet } from "../packs/stage";
import { placeLight } from "../place/light";
import type { PlacePlan } from "../place/types";
import type { Play } from "../stage/play";
import { rand } from "../stage/seed";
import type { Crowd, Shot } from "../stage/types";

/**
 * Phase 2 in Toon World (MASTER §6 items 15–21), the cheap 3D equivalents: the composed place's sky colours, one
 * water plane at the shot's level, and a crowd as rows of simple faceless figures behind the actors. A ride
 * (`travel`), props on paths, declared surfaces and the shot's lighting are 2D-only for now (Phase 7 builds them
 * in 3D): Toon World ignores them and plays the shot as before. Nothing here throws; a shot or set without the new
 * fields gets nothing from this file.
 */

/** the place plan of the shot's set, or null (memoised in place/contract.ts) */
export function place3(pl: Play): PlacePlan | null {
  try { return placePlanForSet(pl.plan, { seed: pl.staging?.seed ?? 0, index: (pl.shot as Shot).set ?? 0, style: "toonWorld" }) ?? null; } catch { return null; }
}

/** the composed place's sky at the shot's hour (top and bottom of the gradient), for an outdoor place */
export function placeSky(place: PlacePlan | null, hour: number, weatherK?: number): { top: string; bottom: string } | null {
  if (!place || !place.outdoor) return null;
  try { const L = placeLight(place, hour, weatherK); return { top: L.top, bottom: L.low }; } catch { return null; }
}

const SKINS = ["#8d5a3b", "#a8714c", "#c68b62", "#6e4630", "#d9a77e"];
const CLOTHES = ["#3f6fb5", "#c0392b", "#27ae60", "#f2c14e", "#8e44ad", "#e67e22", "#2c3e50", "#ecf0f1", "#16a085", "#d35400"];

/** One shot's water and crowds as 3D objects (rebuilt only when the shot's own fields change). */
export const Phase2World: React.FC<{ pl: Play; place: PlacePlan | null }> = ({ pl, place }) => {
  const shot = pl.shot as Shot;
  const level = typeof pl.waterLevel === "number" && Number.isFinite(pl.waterLevel) ? Math.max(0, Math.min(1, pl.waterLevel)) : null;
  const water = useMemo(() => {
    if (!shot.water) return null;
    try {
      const flood = shot.water.kind === "flood" || shot.water.place === "all" || (!shot.water.kind && pl.plan.place === "room");
      const geo = new THREE.PlaneGeometry(flood ? 120 : 240, flood ? 60 : 90);
      const col = shot.water.color ?? (place?.pal.water ?? (flood ? "#7a6a48" : "#4a90c8"));
      const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(col), transparent: true, opacity: flood ? 0.78 : 0.88, roughness: 0.2, metalness: 0.05 });
      const m = new THREE.Mesh(geo, mat);
      m.rotation.x = -Math.PI / 2;
      m.userData.flood = flood;
      return m;
    } catch { return null; }
  }, [shot.water, place, pl.plan.place]);
  if (water) {
    const flood = !!water.userData.flood;
    // a room flood rises up the walls; a river or a pond lies in front of the people, its surface a little above the bank
    water.position.set(0, flood ? 0.02 + (level ?? 0.2) * 3.2 : 0.04 + (level ?? 0.2) * 0.3, flood ? 0 : 52);
  }
  const crowd = useMemo(() => {
    const list: Crowd[] = Array.isArray(shot.crowds) ? shot.crowds.slice(0, 2) : [];
    if (!list.length) return null;
    try {
      const g = new THREE.Group();
      const body = new THREE.CapsuleGeometry(0.32, 0.9, 4, 8), head = new THREE.SphereGeometry(0.3, 10, 8);
      list.forEach((c, ci) => {
        // outdoors the crowd stands in rows behind the people; a room has one or two rows against the back wall
        const room = pl.plan.place === "room";
        const n = Math.min(room ? 24 : 48, Math.max(1, c.count ?? 12));
        const seated = !!c.posture && c.posture !== "stand";
        for (let i = 0; i < n; i++) {
          const r = (s: string) => rand(pl.seed, `c3.${c.id}.${ci}.${i}.${s}`);
          const row = Math.floor(i / 12), col = i % 12;
          const x = (col - 5.5) * 1.5 + (r("x") - 0.5) * 0.8, z = room ? 0.7 + row * 0.55 + ci * 0.25 : -4 - row * 2.2 - ci * 1.1 - r("z") * 0.6;
          const s = 0.85 + r("s") * 0.3, h = seated ? 0.55 : 1;
          const cloth = new THREE.MeshToonMaterial({ color: new THREE.Color(CLOTHES[Math.floor(r("c") * CLOTHES.length)]) });
          const skin = new THREE.MeshToonMaterial({ color: new THREE.Color(SKINS[Math.floor(r("k") * SKINS.length)]) });
          const b = new THREE.Mesh(body, cloth); b.position.set(x, (0.77 * h) * s, z); b.scale.set(s, s * h, s);
          const hd = new THREE.Mesh(head, skin); hd.position.set(x, (1.55 * h + 0.25) * s, z); hd.scale.setScalar(s);
          b.castShadow = true; hd.castShadow = true;
          b.userData.phase = r("p"); hd.userData.phase = r("p");
          g.add(b, hd);
        }
      });
      return g;
    } catch { return null; }
  }, [shot.crowds, pl.seed, pl.plan.place]);
  // a crowd is alive: everybody bobs a little, out of step (a cheer bobs more)
  if (crowd) {
    const cheer = (shot.crowds ?? []).some((c) => (c.keys ?? []).some((k) => k.state === "cheer" && k.t <= pl.shotT));
    crowd.children.forEach((o, i) => { const base = o.userData.base ?? (o.userData.base = o.position.y); o.position.y = base + Math.abs(Math.sin(pl.g / (cheer ? 5 : 14) + (o.userData.phase ?? 0) * 6.28 + (i >> 1))) * (cheer ? 0.25 : 0.05); });
  }
  return (
    <>
      {water ? <primitive object={water} dispose={null} /> : null}
      {crowd ? <primitive object={crowd} dispose={null} /> : null}
    </>
  );
};
