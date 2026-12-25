import * as THREE from "three";
import type { Hour3 } from "../look3";

/**
 * THE LAMP OVER THE TABLE, and what else changes from picture to picture without a thing being made anew: how wide the pool of
 * light is, where the window's light falls, what the lens is focused on. Set for every picture from the frame alone (near.ts),
 * read by the surfaces (look.ts) and by the film (film.ts); so the same frame is the same picture, whichever was drawn before it.
 */
const V4 = THREE.Vector4;
/** uPool: x, z of its middle, where it begins to fall off, over how much. uPoolK: how strong, how dark outside it (the bench under the set stays warmer), the glow kept in skin, the water's time. uPane: how strong, -, z and height of the window */
export const POOL = { uPool: { value: new V4(0, -30, 8, 8) }, uPoolK: { value: new V4(0, 0.4, 0, 0) }, uPane: { value: new V4() }, /** the water that came is the sea, not the brown of a street */ uSea: { value: 0 } };
export const lampAt = {
  key: null as THREE.DirectionalLight | null, hour: null as Hour3 | null,
  /** distances from the lens: sharp from a to b; blur in px far behind; how dark the corners are; 0 none */
  focus: { a: 0, b: 999, blur: 0, corner: 0 },
  /** the light of a fire, put where it burns */
  fire: null as THREE.PointLight | null, /** a little light from before, left out on a weak phone: every lamp is reckoned in every pixel */ front: null as THREE.DirectionalLight | null,
  /** brown water lies over the street */
  brown: false,
  /** everything at rest: nothing of the picture before is left in the far picture, which is taken before `near` is asked */
  still(_pose: number) { POOL.uPoolK.value.set(0, 0.4, 0, 0); POOL.uPane.value.set(0, 0, 0, 0); POOL.uSea.value = 0; this.brown = false; this.focus = { a: 0, b: 999, blur: 0, corner: 0 }; },
};
