/**
 * The CREATURE SYSTEM (MASTER §2.3, item 34; research 04; abilities A8 and A1): creatures composed from body plans
 * and a face kit with seeded variation, never fixed puppets.
 *   - face kit (face.ts): eyes, brows, snouts and muzzles, a trunk, beaks, ears, horns and antlers, blunt teeth;
 *   - rigs (rigs/): Q4 four-legged (walk, trot, run, sit, lie), BW birds and winged (flap, glide, hop, peck, perch),
 *     FS fish and serpents (swim, slither, leap, crawl), IN insects, RB original robots, GH the ghost pack;
 *   - the catalogue (species.ts): ~40 species, Bangla first, named in English and Bangla;
 *   - `creatureFor(words | id, { seed, style, tone, intensity, minor, size, tint })` → CreaturePlan, drawn by
 *     `<CreatureDraw>` in each 2D style's pen; `poseCreature` for the raw marks and sockets;
 *   - mouths (mouth.ts): lip-sync from the line's words; sockets: ride, back, neck, mouth, head, feet, lap, hold, tail
 *     (`creatureSocket`, `placeBy`);
 *   - swarms (swarm.ts, boids, deterministic per frame) and herds (herd.ts, along nav paths), drawn by `<SwarmDraw>`
 *     and `<HerdDraw>`.
 * Toon World (3D) draws the 2D Flat Cartoon creature for now (noted on the plan).
 */
export * from "./types";
export { SPECIES, SPECIES_IDS, CRITTER, speciesDef } from "./species";
export { creatureFor, matchCreature, creatureMenu, spookyOf, readStyle, type CreatureMatch } from "./plan";
export { poseCreature, gaitFor, creatureSocket, placeBy } from "./pose";
export { mouthAt, mouthAtFrame, vowelShape, type MouthNow, type MouthShape } from "./mouth";
export { eyeP, beakP, teethP, browP, q4Head, jawAngle, readMood, type FaceState } from "./face";
export { CreatureDraw, creatureNode, primsToSvg, type CreatureDrawProps } from "./draw";
export { swarmAt, swarmTune, SWARM_KINDS, type SwarmSpec, type SwarmAgent, type SwarmKind } from "./swarm";
export { herdAt, type HerdSpec, type HerdMember } from "./herd";
export { SwarmDraw, HerdDraw, type SwarmDrawProps, type HerdDrawProps } from "./groups";
export { creaturePlanOfThing, creatureScaleFor, creatureGaitNow, kitCreatureOf, PERSON_RIG, type CreatureMoodCtx } from "./stagewire";
