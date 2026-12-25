import type { Thing } from "../../../remotion/schema";
import { machineSize } from "../../../remotion/prop/machines";
import { dressThing } from "../../../remotion/stage/worn";
import { sizeSaid } from "../sentences";
/**
 * How big things are beside people, by their English names: 1 is about 1.2 m. A story's thing comes as "a box" or "a painting" without a
 * size, or with one that somebody guessed (soap like a suitcase, a rucksack like a cup): the true size of its kind decides, and a told size only bends it.
 */
const SIZE: [RegExp, number][] = [
  [/\b(?:ring|coin|seed|button|bead|tooth|pill|bindi|match|cigarette|bidi|earring|screw)\b/, 0.08], [/\b(?:soap|crust|eraser|chalk|sim|battery|dice|lipstick|whistle)\b/, 0.11], [/\b(?:keys?|(?:tea)?cup|mug|glass|egg|phone|smartphone|cellphone|mobile|watch|spoon|fork|pen|pencil|note|banknote|money|cash|wallet|mango|apple|orange|biscuit|sweet|singara|samosa|moustache|remote|camera|microphone|mic|cards|chilli)\b/, 0.14],
  [/\b(?:cutting|chopping|rolling|pastry|bread|wooden)[- ]board\b/, 0.14],
  [/\b(?:candle|diya|torch|flashlight|bottle|jar|letter|envelope|card|ticket|photo|brush|wrench|hammer|bulb|bell|toy|shoes?|sandals?|slippers?|banana|loaf|bread|glove|tiffin|medicine|comb)\b/, 0.19],
  [/\b(?:cloth|towel|gamchha|rag|napkin|handkerchief|paper|plate|bowl|book|notebook|diary|newspaper|knife|lantern|lamp|clock|ball|football|basketball|flowers?|trophy|teapot|kettle|cap|hat|helmet|pots?|clay|dough|plane|boots?|tin|muri)\b/, 0.26], [/\b(?:rock|stone|cake|tray|basket|radio|parcel|gift|present|bouquet|bag|scarf|map|drum|laptop|pan|sari|lungi)\b/, 0.36],
  [/\b(?:box|crate|carton|chest|trunk|suitcase|mirror|pillow|sack|coat|jacket|shawl|backpack|rucksack|schoolbag|bat|racket|bucket|kite|sword|rod|wreath)\b/, 0.46], [/\b(?:painting|portrait|canvas|picture|poster|sign|board|umbrella|parasol|guitar|blanket|quilt|banner|stick|cane|oar|bow|gun|axe|pickaxe|net|sickle)\b/, 0.64], [/\b(?:broom|mop|spade|shovel|hoe|rake|spear|flag|ladder|fishing rod|surfboard|pole|paddle|hand ?rail|wheelchair)\b/, 0.95], [/\b(?:table|desk|chair|bench|stool)$/, 0.75], [/\b(?:fish|jug|scales?|pins?|cable|rope)\b/, 0.3], [/\b(?:needle|thread|top|bolt|nail)\b/, 0.16],
];
/** what a thing is called before anything is said about it: "a cup of pencils" is a cup */
const head = (what: string) => what.toLowerCase().replace(/[-_]+/g, " ").split(/ (?:of|with|on|in|full|for|from|lying|leaning|that|which|dusted|tied)\b|,/)[0];
const sizeOf = (l: string[]): number | undefined => { for (const w of l) { const h = SIZE.find(([re]) => re.test(w)); if (h) return h[1]; } return undefined; };
/** the things of a reel at their true size; one that lives keeps its own */
export const sized = (l: readonly Thing[], texts: readonly string[] = []): Thing[] => l.map((x0) => {
  const x = dressThing(x0); if (x.creature || x.voice || x.recipe || machineSize(x.what || x.id)) return x; const id = x.id.toLowerCase().replace(/[-_]+/g, " "), what = head(x.what ?? ""), h = sizeOf([id, what]); if (!h) return x;
  const all = `${sizeSaid(texts, x.id) ?? ""} ${id} ${what}`, big = /\b(?:big|huge|giant|large|great)\b/.test(all), small = /\b(?:small|tiny|little|mini)\b/.test(all), own = x.height === undefined || Math.abs(x.height - 0.22) < 0.02 || x.height >= 1 ? h * (big ? 1.7 : small ? 0.7 : 1) : big ? Math.max(x.height, h * 1.7) : x.height;
  // (what stands in the room, a board, a ladder, a shelf, was fitted to it: only what a hand holds is brought to its size)
  if (h > 0.5) return { ...x, height: own };
  return { ...x, height: Math.round(Math.max(h * (small ? 0.5 : 0.8), Math.min(h * (big ? 2.4 : 1.35), own)) * 1000) / 1000 };
});
