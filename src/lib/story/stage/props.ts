import type { Thing } from "../../../remotion/schema";
import { dressThing } from "../../../remotion/stage/worn";
/**
 * How big things are beside people, by their English names: 1 is about 1.2 m. A story's thing comes as "a box" or "a painting" without a
 * size, and everything without one was drawn as big as a cup. The first row that fits counts.
 */
const SIZE: [RegExp, number][] = [
  [/\b(?:ring|coin|seed|button|bead|tooth|pill|bindi|match)\b/, 0.08], [/\b(?:key|keys|cup|teacup|mug|glass|egg|phone|mobile|watch|spoon|pen|pencil|note|banknote|money|mango|apple|orange|biscuit|sweet)\b/, 0.14], [/\b(?:candle|diya|torch|flashlight|bottle|jar|letter|envelope|card|ticket|photo|brush|wrench|hammer|bulb|bell|toy|shoe|shoes|sandal|slipper)\b/, 0.19],
  [/\b(?:cloth|towel|rag|napkin|handkerchief|paper|plate|bowl|book|notebook|diary|newspaper|knife|lantern|lamp|clock|ball|football|basketball|flower|flowers|trophy|teapot|kettle|cap|hat|helmet|plane|kite)\b/, 0.26], [/\b(?:cake|pot|tray|basket|radio|parcel|gift|present|bouquet|bag|scarf|map|drum|laptop|pan)\b/, 0.36],
  [/\b(?:box|crate|carton|chest|trunk|suitcase|mirror|pillow|sack|coat|jacket|shawl|bat|racket|bucket|sword|rod|wreath)\b/, 0.46], [/\b(?:painting|portrait|canvas|picture|poster|sign|board|umbrella|parasol|guitar|blanket|quilt|banner|stick|cane|oar|bow|gun)\b/, 0.64], [/\b(?:broom|spear|flag|ladder|fishing rod|surfboard|pole)\b/, 0.95],
];
/** the things of a reel at their true size; one that somebody gave a size of its own (or lives) keeps it */
export const sized = (l: readonly Thing[]): Thing[] => l.map((x0) => { const x = dressThing(x0); if (x.creature || x.voice || x.recipe) return x; const w = `${x.id} ${x.what ?? ""}`.toLowerCase().replace(/[-_]+/g, " "), h = SIZE.find(([re]) => re.test(w))?.[1]; return h && (x.height === undefined || Math.abs(x.height - 0.22) < 0.02 || x.height >= 1 && h < 0.9) ? { ...x, height: h } : x; });
