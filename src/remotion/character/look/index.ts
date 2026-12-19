/**
 * The character look kit (MASTER §6 item 22, part 2): face kit, hair and headwear, costumes, archetypes, the
 * distinctness rule and the seeded picker. `castLook(text, opts)` composes a person; `toLook2` draws them with
 * today's body slots. Pure and deterministic; nothing here throws.
 */
export * from "./types";
export { ARCHETYPES, ARCHETYPE_BY_ID, type Archetype } from "./archetype";
export { COSTUMES, COSTUME_BY_ID, costumeFits, type CostumeRow } from "./costume";
export { FAMILIES, HAIR, SKIN_BD, SKIN_WORLD, UNIFORM, hueOf } from "./colour";
export { faceKitMarks, faceShapeMarks } from "./face";
export { HAIR_INFO, HEADWEAR_INFO, hairMarks, headwearMarks } from "./hair";
export { readText, matchArchetype, readAge, readGender, gatesOf, type Reading } from "./read";
export { castLook, castLooks, describeLook, distinctness, lookClashes, signatureOf, yearOf, mainGarmentOf, type CastAsk } from "./cast";
export { toLook2, withColour, oldFields, lookBrief, backMarks } from "./compile";
