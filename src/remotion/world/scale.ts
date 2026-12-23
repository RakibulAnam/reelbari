// STUB: a person's size; `physics` writes it
import type { Scale } from "./types";

/** the scale of a shot that has none: the picture is about 5 m high */
export const PERSON: Scale = { m: 5, far: 200 };
export const scaleOf = (s?: Scale): Scale => s ?? PERSON;
