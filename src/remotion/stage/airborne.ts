/**
 * Which designed things go through the air rather than over the floor: a gull, a crow, a butterfly, a ghost that
 * floats. They fly in, they leave no footfalls and no STOMP! sticker. Pure (no drawing code): the stage, the
 * contacts and the script repair all ask the same question.
 */
/** a creature that flies (ground birds such as a hen, a duck or a peacock walk) */
export const FLYER = /\b(?:birds?|gulls?|crows?|ravens?|pigeons?|doves?|sparrows?|parrots?|owls?|eagles?|hawks?|falcons?|swallows?|mynahs?|mynas?|kingfishers?|storks?|herons?|egrets?|butterfl\w*|bees?|moths?|dragonfl\w*|fireflies|firefly)\b|seagulls?|পাখি|কাক|কবুতর|পায়রা|চড়ুই|টিয়া|শালিক|গাংচিল|ঈগল|বাদুড়|প্রজাপতি|মৌমাছি|জোনাকি/i;
const GROUND_BIRD = /\b(?:hens?|chickens?|chicks?|roosters?|cocks?|ducks?|ducklings?|geese|goose|peacocks?|peahens?|ostrich\w*|emus?|penguins?|turkeys?)\b|মুরগি|মোরগ|হাঁস|ময়ূর/i;
/** not the creature itself: a cage, a toy, a picture of one */
const NOT_ALIVE = /\b(?:cage|toy|statue|painting|picture|drawing|poster|sticker|figurine|feathers?|nest|egg)\b|খাঁচা|খেলনা|ছবি/i;

/** a thing that is a flying creature by its words (whatever motion the writer gave it) */
export function fliesByName(t: { id: string; what?: string | null }): boolean {
  const words = `${t.id.replace(/[-_]/g, " ")} ${t.what ?? ""}`;
  return FLYER.test(words) && !GROUND_BIRD.test(words) && !NOT_ALIVE.test(t.what ?? "");
}

/** a thing that moves through the air: it flies, floats or drifts, or is a flying creature by its words */
export function airborne(t: { id: string; what?: string | null; motion?: string | null }): boolean {
  if (t.motion === "fly" || t.motion === "float" || t.motion === "drift") return true;
  if (t.motion === "swim" || t.motion === "crawl" || t.motion === "roll") return false;
  return fliesByName(t);
}
