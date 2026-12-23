// STUB: the moments as they are; `shots` lets the director order the showing
import type { DirectorProfile, Moment } from "../../looks/direction/types";

/** Reorders the SHOWING, delays, splits and merges by `telling`. Words, voices and the length of the reel are never touched. seconds: of each scene */
export function tell(m: readonly Moment[], _p: DirectorProfile, _seconds: readonly number[]): Moment[] { return [...m]; }
