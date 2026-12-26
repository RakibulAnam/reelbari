import { brakeParts } from "../../remotion/prop/after";
import { madeFor } from "../../remotion/prop/made";
import type { Thing } from "../../remotion/schema";
import { VEHICLE } from "./repair";

const words = (id: string): string => id.replace(/[-_]+/g, " ").trim();
/**
 * How big things are beside people, by their English names: 1 is about 1.2 m. A story's thing comes as "a box" or "a painting" without a
 * size, or with one that somebody guessed (soap like a suitcase, a rucksack like a cup): the true size of its kind decides, and a told size only bends it.
 */
const SIZE: [RegExp, number][] = [
  [/\b(?:doors?|doorway|portal)$/, 1.75],
  [/\b(?:ring|coin|pearl|gem|seed|button|bead|tooth|pill|bindi|match|earring|screw|marble|(?:golf|ping ?pong|table tennis) ball)\b/, 0.05], [/\b(?:(?:cricket|tennis|base|hockey|leather|red) ?ball|soap|crust|eraser|chalk|sim|battery|dice|lipstick|whistle|egg|biscuit|cookies?|sweet|singara|samosa|cigarette|bidi|moustache|chilli|key)\b/, 0.07], [/\b(?:(?:tea)?cup|mug|mango|apple|orange|onion|potato|tomato|watch|wallet|camera|bulb|cards?)\b/, 0.1],
  [/\b(?:cutting|chopping|rolling|pastry|bread|wooden)[- ]board\b/, 0.14], [/\b(?:keys|glass|phone|smartphone|cellphone|mobile|spoon|fork|pen|pencil|note|banknote|money|cash|remote|microphone|mic|bandage)\b/, 0.13],
  [/\b(?:candle|diya|torch|flashlight|jar|letter|envelope|ticket|photo|brush|wrench|hammer|bell|toy|shoes?|sandals?|slippers?|banana|loaf|loaves|bread|sausages?|glove|tiffin|medicine|comb|bowl|ball|football|basketball|volleyball)\b/, 0.18], [/\b(?:bottle|plate|book|notebook|diary|teapot|clock)\b/, 0.21],
  [/\b(?:cloth|towel|gamchha|rag|napkin|handkerchief|paper|newspaper|knife|lantern|lamp|flowers?|trophy|kettle|cap|hat|helmet|pots?|clay|dough|plane|boots?|tin|muri|cake|radio)\b/, 0.26], [/\b(?:rock|stone|tray|basket|parcel|gift|present|bouquet|bag|scarf|map|drum|laptop|pan|sari|lungi)\b/, 0.34],
  /* (what is brought in a hand is a hand mirror; one that stands or hangs is a piece) */ [/\bmirror\b/, 0.28],
  [/\b(?:box|crate|carton|chest|trunk|suitcase|pillow|sack|coat|jacket|shawl|backpack|rucksack|schoolbag|bat|racket|bucket|kite|sword|rod|wreath)\b/, 0.46], [/\b(?:painting|portrait|canvas|picture|poster|sign|board|umbrella|parasol|guitar|blanket|quilt|banner|dhol|stick|cane|oar|bow|gun|axe|pickaxe|net|sickle)\b/, 0.64], [/\b(?:broom|mop|spade|shovel|hoe|rake|spear|flag|ladder|fishing rod|surfboard|balloons?|pole|paddle|hand ?rail|wheelchair)\b/, 0.95], [/\b(?:table|desk|chair|bench|stool)$/, 0.75], [/\b(?:fish|jug|scales?|pins?|cable|rope)\b/, 0.3], [/\b(?:needle|thread|top|bolt|nail)\b/, 0.16],
];
/** what a thing is called before anything is said about it: "a cup of pencils" is a cup */
export const head = (what: string) => what.toLowerCase().replace(/[-_]+/g, " ").split(/ (?:of|with|on|in|full|for|from|lying|leaning|that|which|dusted|tied)\b|,/)[0];
export const sizeOf = (l: string[]): number | undefined => { for (const w of l) { const h = SIZE.find(([re]) => re.test(w)); if (h) return h[1]; } return undefined; };
/** the brakes, the wheel of a tram are no second tram, whatever the designer drew */
export const partOfRide = (x: Thing): Thing => { const id = words(x.id), made = !x.creature && !x.recipe && !VEHICLE.test(id) && VEHICLE.test(head(x.what ?? "")) ? (/\b(?:brakes?|lever|gears?|pedals?|handle)\b/.test(id) ? brakeParts() : madeFor(id)?.parts) : undefined; return made ? { ...x, what: id, prop: undefined, height: 0.36, parts: made } as Thing : x; };
/** a length of cloth one wears lies folded, never as a stiff box */
export const foldedCloth = (x: Thing): Thing => (!x.prop && !x.creature && /(?:^|-)(?:lungi|sari|saree|shawl|gamchha|dupatta|orna)$/.test(x.id) ? ({ ...x, parts: madeFor(`cloth, ${x.what ?? ""}`)?.parts ?? x.parts } as Thing) : x);
