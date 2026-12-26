import type { Thing } from "../../../remotion/schema";
import { machineSize } from "../../../remotion/prop/machines"; import { dressThing } from "../../../remotion/stage/worn";
import { madeFor } from "../../../remotion/prop/made"; import { VEHICLE } from "../repair"; import { words } from "./spots"; import { brakeParts, lettered, spillParts, streamParts } from "../../../remotion/prop/after"; import { labelSaid, sizeSaid } from "../sentences";
/**
 * How big things are beside people, by their English names: 1 is about 1.2 m. A story's thing comes as "a box" or "a painting" without a
 * size, or with one that somebody guessed (soap like a suitcase, a rucksack like a cup): the true size of its kind decides, and a told size only bends it.
 */
const SIZE: [RegExp, number][] = [
  [/\b(?:ring|coin|pearl|gem|seed|button|bead|tooth|pill|bindi|match|earring|screw|marble|(?:golf|ping ?pong|table tennis) ball)\b/, 0.05], [/\b(?:(?:cricket|tennis|base|hockey|leather|red) ?ball|soap|crust|eraser|chalk|sim|battery|dice|lipstick|whistle|egg|biscuit|sweet|singara|samosa|cigarette|bidi|moustache|chilli|key)\b/, 0.07], [/\b(?:(?:tea)?cup|mug|mango|apple|orange|onion|potato|tomato|watch|wallet|camera|bulb|cards?)\b/, 0.1],
  [/\b(?:cutting|chopping|rolling|pastry|bread|wooden)[- ]board\b/, 0.14], [/\b(?:keys|glass|phone|smartphone|cellphone|mobile|spoon|fork|pen|pencil|note|banknote|money|cash|remote|microphone|mic|bandage)\b/, 0.13],
  [/\b(?:candle|diya|torch|flashlight|jar|letter|envelope|ticket|photo|brush|wrench|hammer|bell|toy|shoes?|sandals?|slippers?|banana|loaf|bread|glove|tiffin|medicine|comb|bowl|ball|football|basketball|volleyball)\b/, 0.18], [/\b(?:bottle|plate|book|notebook|diary|teapot|clock)\b/, 0.21],
  [/\b(?:cloth|towel|gamchha|rag|napkin|handkerchief|paper|newspaper|knife|lantern|lamp|flowers?|trophy|kettle|cap|hat|helmet|pots?|clay|dough|plane|boots?|tin|muri|cake|radio)\b/, 0.26], [/\b(?:rock|stone|tray|basket|parcel|gift|present|bouquet|bag|scarf|map|drum|laptop|pan|sari|lungi)\b/, 0.34],
  /* (what is brought in a hand is a hand mirror; one that stands or hangs is a piece) */ [/\bmirror\b/, 0.28],
  [/\b(?:box|crate|carton|chest|trunk|suitcase|pillow|sack|coat|jacket|shawl|backpack|rucksack|schoolbag|bat|racket|bucket|kite|sword|rod|wreath)\b/, 0.46], [/\b(?:painting|portrait|canvas|picture|poster|sign|board|umbrella|parasol|guitar|blanket|quilt|banner|stick|cane|oar|bow|gun|axe|pickaxe|net|sickle)\b/, 0.64], [/\b(?:broom|mop|spade|shovel|hoe|rake|spear|flag|ladder|fishing rod|surfboard|pole|paddle|hand ?rail|wheelchair)\b/, 0.95], [/\b(?:table|desk|chair|bench|stool)$/, 0.75], [/\b(?:fish|jug|scales?|pins?|cable|rope)\b/, 0.3], [/\b(?:needle|thread|top|bolt|nail)\b/, 0.16],
];
/** what a thing is called before anything is said about it: "a cup of pencils" is a cup */
const head = (what: string) => what.toLowerCase().replace(/[-_]+/g, " ").split(/ (?:of|with|on|in|full|for|from|lying|leaning|that|which|dusted|tied)\b|,/)[0];
const sizeOf = (l: string[]): number | undefined => { for (const w of l) { const h = SIZE.find(([re]) => re.test(w)); if (h) return h[1]; } return undefined; };
/** the brakes, the wheel of a tram are no second tram, whatever the designer drew */
const partOfRide = (x: Thing): Thing => { const id = words(x.id), made = !x.creature && !x.recipe && !VEHICLE.test(id) && VEHICLE.test(head(x.what ?? "")) ? (/\b(?:brakes?|lever|gears?|pedals?|handle)\b/.test(id) ? brakeParts() : madeFor(id)?.parts) : undefined; return made ? { ...x, what: id, prop: undefined, height: 0.36, parts: made } as Thing : x; };
/** the things of a reel at their true size; one that lives keeps its own */
export const sized = (l: readonly Thing[], texts: readonly string[] = []): Thing[] => l.map((x0) => {
  const x = lettered(dressThing(partOfRide(x0)), labelSaid(texts, x0.id)); if (x.id.endsWith("-stream")) return { ...x, prop: undefined, height: 0.5, parts: streamParts(x.id) } as Thing; if (x.id.endsWith("-spill") || /^(?:dust|sand|soil|dirt|mud|ash|ashes|flour|earth)$/.test(x.id)) return { ...x, prop: undefined, height: 1.1, parts: spillParts(x.id) } as Thing; if (x.creature || x.voice || x.recipe || x.parts.some((p) => p.shape === "text") && labelSaid(texts, x.id) /* (as big as it takes to read it) */ || machineSize(x.what || x.id)) return x; const id = x.id.toLowerCase().replace(/[-_]+/g, " "), what = head(x.what ?? ""), h = sizeOf(/* ("ball", a cricket ball: the fuller name knows the size) */ what.endsWith(` ${id}`) ? [what, id] : [id, what]); if (!h) return x;
  const all = `${sizeSaid(texts, x.id) ?? ""} ${id} ${what}`, big = /\b(?:big|huge|giant|large|great)\b/.test(all), small = /\b(?:small|tiny|little|mini)\b/.test(all), own = x.height === undefined || Math.abs(x.height - 0.22) < 0.02 || x.height >= 1 ? h * (big ? 1.7 : small ? 0.7 : 1) : big ? Math.max(x.height, h * 1.7) : x.height;
  // (what stands in the room, a board, a ladder, a shelf, was fitted to it: only what a hand holds is brought to its size)
  if (h > 0.5) return { ...x, height: own };
  return { ...x, height: Math.round(Math.max(h * (small ? 0.5 : 0.8), Math.min(h * (big ? 2.4 : h < 0.15 ? 1.1 : 1.35), own)) * 1000) / 1000 };
});
