import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { PlacePlan } from "../place/types";
import type { Play } from "../stage/play";
import type { Shot } from "../stage/types";
import { BASE, FLOOR, H } from "../stage/catalog";
import { crowd3, type Crowd3 } from "./crowd3";
import { events3, type Events3 } from "./events3";
import type { Kit } from "./kit";
import { setMotion3, type Motion3 } from "./motion3";
import { placeWorld3, type Frame3, type PlaceWorld3 } from "./place3";
import { enableWaterClipping, water3, type Water3 } from "./water3";
import type { World3D } from "./world";
import { applyForm, morphAt, Puff3 } from "./toon/change";

/**
 * Phase 7 in Toon World (MASTER item 38): the composed place, water, crowds, the set's own motion and the shot's
 * events, built in 3D from the very plans the 2D stage draws (place3, water3, crowd3, motion3, events3), and the
 * morphs of people and things. It replaces Phase 2's stand-ins (a sky colour, a water strip, capsule crowds).
 *
 * Each builder is made once per shot field (the play state hands back the same shot object every frame) and is
 * disposed when the shot changes; every frame only updates it. A shot without these fields builds nothing, and a
 * set without a recipe keeps the art style's own backdrop exactly as before (World3D.usePlace(null)).
 *
 * Where things go: the sky, far parts and open water never move with the set, so they hang in motion3's worldRoot
 * (identity unless the camera is bolted to a rolling set); the ground, the near parts, the crowds and the events
 * stand on the set and ride it (`setRoot`). Nothing here throws.
 */
export type Phase7 = {
  place: PlaceWorld3 | null;
  water: Water3 | null;
  crowd: Crowd3 | null;
  motion: Motion3 | null;
  events: Events3 | null;
  /** what to mount outside the set group */
  outside: React.ReactNode;
  /** the per-frame update (after the camera is placed) */
  update: (frame: number, f: Frame3) => void;
  /** a body standing at world (x, z) in water: how far it sinks and where to cut it (null: not in water) */
  wade: (obj: THREE.Object3D, x: number, z: number, frame: number, camera: THREE.Camera) => void;
};

const safe = <T,>(f: () => T): T | null => { try { return f(); } catch { return null; } };

export function usePhase7(pl: Play, kit: Kit, world: World3D, setRoot: THREE.Group, place: PlacePlan | null, gl: THREE.WebGLRenderer, durationInFrames: number, fps: number): Phase7 {
  const shot = pl.shot as Shot;
  const sec = Math.max(0.1, durationInFrames / (fps || 30));
  const seed = (pl.staging?.seed ?? 0) + (shot.set ?? 0) * 7919;
  const outdoor = place ? !!place.outdoor : pl.plan.place !== "room";
  // Toon World only: the block styles (voxel, avatar) keep Phase 2's stand-ins until they get builders of their own
  const toon = kit.id === "toon";
  // the composed place (once per set's plan): sky dome, ground, low-poly parts
  const placeW = useMemo(() => (kit.id === "toon" && place ? safe(() => placeWorld3(place, { hour: pl.timeOfDay, kit })) : null), [place, kit]); // eslint-disable-line react-hooks/exhaustive-deps
  const motion = useMemo(() => (toon && shot.setMotion ? safe(() => setMotion3(shot.setMotion, { seed, sec, place: placeW, outdoor })) : null), [shot.setMotion, placeW, sec]); // eslint-disable-line react-hooks/exhaustive-deps
  // A boat set with no water of its own (the 2D stage draws the river round a boat from its ride and backdrop, which
  // Toon World has no builder for): the boat floats on a shallow creek over the whole floor (a dry bank in front of
  // the boat would fill every close shot with land). Its riders are carried: Stage3D never wades them; anybody on the
  // floor wades the shallows. An old reel has no boat here.
  const boatRow = useMemo(() => {
    if (!toon || shot.water || !outdoor) return null;
    const boat = pl.layout.placed.find((p) => /boat|nouka|nauka|dingi|dinghy|launch|ferry|ship|raft|canoe|sampan|ভেলা|নৌকা/i.test(`${p.id} ${p.kind} ${p.build?.id ?? ""} ${(p as { label?: string }).label ?? ""}`));
    return boat ? FLOOR + BASE : null;
  }, [pl.layout, shot.water, outdoor, toon]); // eslint-disable-line react-hooks/exhaustive-deps
  const water = useMemo(() => {
    if (toon && !shot.water && boatRow !== null) return safe(() => water3([{ id: "river", kind: "river", place: "back", bank: H + 40, level: 0.12 }], { hint: { place: "outdoor", backdrop: "river", night: pl.dark }, seed }));
    if (!toon || !shot.water) return null;
    const level = typeof pl.waterLevel === "number" ? pl.waterLevel : undefined;
    const rain = /rain|storm/.test(shot.weather ?? "") ? Math.max(0.3, pl.weatherIntensity || 0.8) : 0;
    const hint = { place: pl.plan.place, backdrop: place?.outdoor === false ? "none" : place && /river|ghat|beach|sea|pond/.test(place.recipe) ? (place.recipe.includes("beach") ? "sea" : "river") : pl.plan.backdrop, night: pl.dark };
    return safe(() => water3(shot.water, { level, hint, seed, rain, floats: shot.water?.floats }));
  }, [shot.water, place, boatRow]); // eslint-disable-line react-hooks/exhaustive-deps
  const crowd = useMemo(() => (toon && shot.crowds?.length ? safe(() => crowd3(shot.crowds, pl.layout, seed, { fps, dur: durationInFrames, outdoor, backdrop: pl.plan.backdrop })) : null), [shot.crowds, pl.layout]); // eslint-disable-line react-hooks/exhaustive-deps
  const events = useMemo(() => (toon && shot.events?.length ? safe(() => events3(shot.events, { layout: pl.layout, seed, sec, place: placeW, hour: pl.timeOfDay, kit })) : null), [shot.events, pl.layout, placeW]); // eslint-disable-line react-hooks/exhaustive-deps
  // a morph of somebody into something (shot.events morph): a puff of smoke over the swap, by the event's style
  const morphs = useMemo(() => (toon ? shot.events ?? [] : []).filter((e) => e && e.kind === "morph" && typeof (e as { on?: unknown }).on === "string").slice(0, 2).map((e, i) => ({ ev: e as { t: number; d?: number; on: string; to?: string; style?: unknown }, puff: new Puff3(2.4, seed + i) })), [shot.events]); // eslint-disable-line react-hooks/exhaustive-deps

  // mounting: the ground and the near parts, crowds, events and dust ride the set; a place that the camera rides is
  // tipped by motion3's world root
  useEffect(() => {
    const on: THREE.Object3D[] = [];
    if (placeW) on.push(placeW.onSet);
    if (crowd) on.push(crowd.root);
    if (events) { on.push(events.root); for (const p of events.places) on.push(p.onSet); }
    if (motion) on.push(motion.root);
    for (const m of morphs) on.push(m.puff.root);
    for (const o of on) setRoot.add(o);
    return () => { for (const o of on) setRoot.remove(o); };
  }, [setRoot, placeW, crowd, events, motion, morphs]);
  // the style's own backdrop and floor step aside for a composed place (an old reel: nothing changes)
  useEffect(() => { world.usePlace(placeW ? { hideBackdrop: true, hideFloor: true, wall: placeW.wall } : null); return () => world.usePlace(null); }, [world, placeW]);
  useEffect(() => { if (water) enableWaterClipping(gl); }, [gl, water]);
  // disposal when a shot's field changes or the scene ends
  useEffect(() => () => placeW?.dispose(), [placeW]);
  useEffect(() => () => water?.dispose(), [water]);
  useEffect(() => () => crowd?.dispose(), [crowd]);
  useEffect(() => () => motion?.dispose(), [motion]);
  useEffect(() => () => events?.dispose(), [events]);

  const worldRoot = motion?.worldRoot;
  const farOnes = [placeW?.root, water?.root, ...(events?.places.map((p) => p.root) ?? [])].filter((o): o is THREE.Group => !!o);
  const outside = worldRoot
    ? <primitive object={worldRoot} dispose={null}>{farOnes.map((o) => <primitive key={o.uuid} object={o} dispose={null} />)}</primitive>
    : <>{farOnes.map((o) => <primitive key={o.uuid} object={o} dispose={null} />)}</>;

  const update = (frame: number, f: Frame3) => {
    const ctx: Frame3 = { ...f, sec, fps, shotT: pl.shotT };
    // a water level drawn as a curve rises and falls: the regions read their level live
    if (water && typeof pl.waterLevel === "number" && shot.water && typeof shot.water.level !== "number") for (const r of water.regions) (r as { level: number }).level = pl.waterLevel;
    for (const l of [motion, placeW, water, crowd, events]) l?.update(frame, ctx);
    // a collapsed piece is its shards now
    if (events) world.hidePieces(events.hidden(pl.shotT));
    // morphs: the first form goes, the second comes, under a puff (or as a silhouette, or a blend)
    for (const m of morphs) {
      const now = morphAt(m.ev, pl.shotT);
      const from = world.actors.get(m.ev.on)?.root ?? world.thingActors.get(m.ev.on);
      const to = m.ev.to ? world.actors.get(m.ev.to)?.root ?? world.thingActors.get(m.ev.to) : undefined;
      if (from) { applyForm(from, now.from, from.userData.baseScale ?? (from.userData.baseScale = from.scale.clone())); if (now.p > 0 && now.p < 1 && to && !now.to.visible) to.visible = false; }
      if (to && now.swapped && from) { to.position.copy(from.position); applyForm(to, now.to, to.userData.baseScale ?? (to.userData.baseScale = to.scale.clone())); }
      if (from) m.puff.root.position.copy(from.position);
      m.puff.update(now.puff, frame);
    }
  };
  const wade = (obj: THREE.Object3D, x: number, z: number, frame: number, camera: THREE.Camera) => {
    if (!water) return;
    try {
      const cut = water.cutAt(x, z, frame);
      if (!cut) { water.clip(obj, null); return; }
      obj.position.y -= cut.sink;
      const under = water.underwater(camera, frame)?.under;
      water.clip(obj, under ? null : cut.y);
    } catch { /* a body that cannot be cut stands whole */ }
  };
  return { place: placeW, water, crowd, motion, events, outside, update, wade };
}
