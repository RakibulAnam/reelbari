/**
 * Coarse map outlines and place points for map overlays (A11). Drawn, not copied: no map tiles, no map service.
 *
 *  - Bangladesh: the national outline simplified from Natural Earth's 1:110m admin-0 data (public domain), about
 *    forty points, plus three great rivers as coarse polylines and ~35 towns (all eight division seats and the
 *    district towns reels most often travel to). Districts are pins, not polygons: 64 district borders at this
 *    scale would be wrong more often than right.
 *  - The world: continents only, hand-drawn coarse polygons (no country borders at all), so no disputed border is
 *    ever drawn as fact (rule 32). Cities are plain-text names (rule 57).
 *
 * Rule 32 says Bangladesh maps must be accurate and reviewed: this outline is a stylised illustration, flagged
 * `BD_MAP_REVIEW` so a reel that needs a factual map (history, news-explainer) is held for the owner's review.
 * Coordinates are [longitude, latitude] in degrees.
 */
export type LonLat = [number, number];

export const BD_MAP_REVIEW = { status: "stylised", note: "coarse illustration from Natural Earth 1:110m; owner review before factual or 1971 use (rule 32)" } as const;

export const BD_OUTLINE: LonLat[] = [
  [92.673, 22.041], [92.652, 21.324], [92.303, 21.475], [92.369, 20.671], [92.083, 21.192], [92.025, 21.702], [91.835, 22.183],
  [91.417, 22.765], [90.496, 22.805], [90.587, 22.393], [90.273, 21.836], [89.847, 22.039], [89.702, 21.857], [89.419, 21.966],
  [89.032, 22.056], [88.876, 22.879], [88.530, 23.631], [88.700, 24.234], [88.084, 24.502], [88.306, 24.866], [88.932, 25.239],
  [88.210, 25.768], [88.563, 26.447], [89.355, 26.014], [89.832, 25.965], [89.921, 25.270], [90.872, 25.133], [91.800, 25.147],
  [92.376, 24.977], [91.915, 24.130], [91.468, 24.073], [91.159, 23.504], [91.706, 22.985], [91.870, 23.624], [92.146, 23.627],
];
/** a few islands of the coast, drawn as small blobs */
export const BD_ISLANDS: LonLat[][] = [
  [[90.55, 22.75], [90.75, 22.55], [90.7, 22.1], [90.6, 22.2], [90.58, 22.5]], // Bhola
  [[91.0, 22.5], [91.15, 22.45], [91.1, 22.35], [90.98, 22.4]], // Hatiya
  [[92.3, 20.65], [92.34, 20.6], [92.32, 20.58], [92.29, 20.61]], // Saint Martin's
];
export const BD_RIVERS: { id: string; bn: string; en: string; pts: LonLat[] }[] = [
  { id: "padma", bn: "পদ্মা", en: "Padma", pts: [[88.1, 24.82], [88.6, 24.32], [89.2, 24.02], [89.8, 23.72], [90.35, 23.42], [90.6, 23.22]] },
  { id: "jamuna", bn: "যমুনা", en: "Jamuna", pts: [[89.82, 25.95], [89.7, 25.3], [89.76, 24.6], [89.78, 23.86]] },
  { id: "meghna", bn: "মেঘনা", en: "Meghna", pts: [[91.05, 24.45], [90.92, 23.95], [90.64, 23.5], [90.6, 23.22], [90.7, 22.75], [90.92, 22.35]] },
];

export type Place = { id: string; bn: string; en: string; at: LonLat; region: "bd" | "world"; seat?: boolean; aka?: string[] };

export const BD_PLACES: Place[] = ([
  ["dhaka", "ঢাকা", "Dhaka", 90.41, 23.81, true],
  ["chattogram", "চট্টগ্রাম", "Chattogram", 91.83, 22.36, true, ["chittagong", "ctg"]],
  ["khulna", "খুলনা", "Khulna", 89.56, 22.82, true],
  ["rajshahi", "রাজশাহী", "Rajshahi", 88.6, 24.37, true],
  ["sylhet", "সিলেট", "Sylhet", 91.87, 24.89, true],
  ["barishal", "বরিশাল", "Barishal", 90.35, 22.7, true, ["barisal"]],
  ["rangpur", "রংপুর", "Rangpur", 89.25, 25.75, true],
  ["mymensingh", "ময়মনসিংহ", "Mymensingh", 90.4, 24.75, true],
  ["coxs_bazar", "কক্সবাজার", "Cox's Bazar", 91.98, 21.43, false, ["cox", "coxsbazar", "cox_bazar"]],
  ["cumilla", "কুমিল্লা", "Cumilla", 91.18, 23.46, false, ["comilla"]],
  ["bogura", "বগুড়া", "Bogura", 89.37, 24.85, false, ["bogra"]],
  ["jashore", "যশোর", "Jashore", 89.21, 23.17, false, ["jessore"]],
  ["kuakata", "কুয়াকাটা", "Kuakata", 90.12, 21.82],
  ["saint_martin", "সেন্ট মার্টিন", "Saint Martin's", 92.32, 20.62, false, ["st_martin", "saint_martins"]],
  ["sundarbans", "সুন্দরবন", "Sundarbans", 89.4, 21.95, false, ["sundarban"]],
  ["sreemangal", "শ্রীমঙ্গল", "Sreemangal", 91.73, 24.31, false, ["srimangal"]],
  ["rangamati", "রাঙামাটি", "Rangamati", 92.18, 22.65],
  ["bandarban", "বান্দরবান", "Bandarban", 92.22, 22.19],
  ["dinajpur", "দিনাজপুর", "Dinajpur", 88.64, 25.63],
  ["narayanganj", "নারায়ণগঞ্জ", "Narayanganj", 90.5, 23.62],
  ["gazipur", "গাজীপুর", "Gazipur", 90.42, 24.0],
  ["tangail", "টাঙ্গাইল", "Tangail", 89.92, 24.25],
  ["faridpur", "ফরিদপুর", "Faridpur", 89.84, 23.61],
  ["noakhali", "নোয়াখালী", "Noakhali", 91.1, 22.87],
  ["chandpur", "চাঁদপুর", "Chandpur", 90.67, 23.23],
  ["pabna", "পাবনা", "Pabna", 89.24, 24.0],
  ["kushtia", "কুষ্টিয়া", "Kushtia", 89.12, 23.9],
  ["satkhira", "সাতক্ষীরা", "Satkhira", 89.07, 22.72],
  ["bhola", "ভোলা", "Bhola", 90.65, 22.68],
  ["patuakhali", "পটুয়াখালী", "Patuakhali", 90.33, 22.35],
  ["sunamganj", "সুনামগঞ্জ", "Sunamganj", 91.4, 25.07],
  ["teknaf", "টেকনাফ", "Teknaf", 92.3, 20.86],
  ["mongla", "মোংলা", "Mongla", 89.6, 22.48],
  ["sirajganj", "সিরাজগঞ্জ", "Sirajganj", 89.7, 24.45],
  ["feni", "ফেনী", "Feni", 91.4, 23.01],
] as [string, string, string, number, number, boolean?, string[]?][]).map(([id, bn, en, lon, lat, seat, aka]) => ({ id, bn, en, at: [lon, lat] as LonLat, region: "bd" as const, ...(seat ? { seat: true } : {}), ...(aka ? { aka } : {}) }));

/** continents, very coarse (no country borders, on purpose) */
export const WORLD_LAND: LonLat[][] = [
  // North America
  [[-168, 66], [-162, 70], [-140, 70], [-125, 70], [-95, 72], [-80, 73], [-62, 66], [-55, 52], [-66, 45], [-70, 42], [-76, 35], [-81, 31], [-80, 25], [-82, 29], [-90, 30], [-97, 27], [-97, 22], [-92, 18], [-87, 21], [-88, 16], [-83, 10], [-79, 9], [-80, 7], [-86, 12], [-92, 14], [-105, 20], [-110, 24], [-112, 30], [-117, 32], [-124, 40], [-124, 48], [-133, 56], [-146, 61], [-155, 58], [-165, 60]],
  // Greenland
  [[-73, 78], [-60, 82], [-30, 83], [-20, 75], [-22, 70], [-42, 60], [-50, 65], [-55, 72]],
  // South America
  [[-80, 9], [-77, 7], [-80, 0], [-81, -5], [-76, -14], [-71, -18], [-70, -30], [-73, -37], [-74, -45], [-75, -52], [-68, -55], [-65, -55], [-68, -50], [-65, -42], [-57, -38], [-53, -34], [-48, -27], [-41, -22], [-39, -13], [-35, -7], [-38, -4], [-50, 0], [-52, 4], [-60, 8], [-62, 10], [-72, 12], [-76, 9]],
  // Eurasia (with Arabia and the subcontinent)
  [[-10, 36], [-9, 43], [-2, 43.5], [-5, 48], [2, 51], [5, 53], [8, 57], [5, 62], [14, 68], [25, 71], [40, 68], [45, 68], [60, 70], [70, 73], [80, 73], [100, 78], [115, 74], [140, 72], [160, 70], [180, 69], [178, 64], [163, 60], [157, 51], [155, 58], [142, 59], [135, 54], [141, 46], [132, 43], [129, 35], [126, 37], [121, 40], [122, 31], [119, 25], [110, 21], [108, 16], [109, 12], [105, 9], [103, 13], [100, 13], [102, 6], [104, 1], [100, 3], [98, 8], [98, 16], [94, 19], [92, 22], [89, 22], [87, 21], [80, 15], [80, 10], [77, 8], [73, 16], [72, 22], [67, 25], [62, 25], [57, 26], [56, 27], [50, 30], [48, 30], [51, 26], [56, 25], [57, 23], [59, 22], [55, 17], [52, 16], [43, 12], [42, 16], [39, 21], [35, 28], [34, 31], [36, 36], [30, 36], [27, 37], [26, 40], [24, 40], [23, 36.5], [21, 38], [19, 41], [13, 45], [12, 44], [16, 41], [16, 38], [15, 40], [12, 42], [9, 44], [3, 43], [-1, 38], [-6, 36.5]],
  // Africa
  [[-17, 21], [-16, 28], [-9, 32], [-6, 36], [10, 37], [11, 33], [20, 31], [25, 32], [32, 31], [34, 28], [38, 22], [43, 12], [51, 12], [50, 8], [44, 2], [40, -3], [39, -10], [40, -16], [35, -22], [32, -28], [27, -34], [20, -35], [18, -32], [15, -27], [12, -18], [13, -10], [9, -1], [10, 3], [6, 4], [-4, 5], [-8, 4], [-13, 8], [-17, 14]],
  // Australia
  [[114, -22], [114, -34], [117, -35], [124, -33], [132, -31], [138, -35], [141, -38], [147, -38], [150, -37], [153, -31], [153, -25], [146, -19], [142, -11], [141, -17], [136, -12], [132, -11], [129, -15], [122, -18]],
  // islands that read at reel scale
  [[-5, 50], [1, 51], [2, 53], [-2, 56], [-3, 58.6], [-5, 58], [-6, 56], [-5, 54], [-3, 54], [-5, 52]],
  [[-10, 52], [-6, 52], [-6, 55], [-9, 54.5]],
  [[130, 31], [132, 34], [136, 34], [141, 38], [142, 43], [145, 44], [141, 45], [140, 41], [136, 37]],
  [[95, 5], [98, 4], [104, -2], [106, -6], [102, -4], [96, 3]],
  [[109, 1], [111, -3], [116, -4], [119, 1], [117, 7], [115, 5]],
  [[106, -6], [114, -7], [114, -8], [106, -7.5]],
  [[131, -1], [141, -3], [150, -10], [143, -9], [138, -8], [134, -4]],
  [[44, -25], [47, -25], [50, -15], [49, -12], [44, -16]],
  [[172, -34], [178, -38], [175, -41], [167, -46], [170, -46], [174, -41]],
  [[120, 18], [122, 18], [126, 7], [124, 7], [120, 14]],
  [[80, 9.8], [81.8, 7.5], [81, 6], [79.8, 7]],
  [[-24, 65], [-14, 66], [-14, 64], [-22, 63.5]],
];

export const WORLD_PLACES: Place[] = ([
  ["dhaka", "ঢাকা", "Dhaka", 90.41, 23.81], ["kolkata", "কলকাতা", "Kolkata", 88.36, 22.57], ["delhi", "দিল্লি", "Delhi", 77.2, 28.6],
  ["kathmandu", "কাঠমান্ডু", "Kathmandu", 85.3, 27.7], ["london", "লন্ডন", "London", -0.13, 51.5], ["paris", "প্যারিস", "Paris", 2.35, 48.86],
  ["rome", "রোম", "Rome", 12.5, 41.9], ["berlin", "বার্লিন", "Berlin", 13.4, 52.5], ["istanbul", "ইস্তাম্বুল", "Istanbul", 29, 41],
  ["dubai", "দুবাই", "Dubai", 55.27, 25.2], ["doha", "দোহা", "Doha", 51.5, 25.3], ["riyadh", "রিয়াদ", "Riyadh", 46.7, 24.7],
  ["jeddah", "জেদ্দা", "Jeddah", 39.2, 21.5], ["kuwait", "কুয়েত", "Kuwait", 47.98, 29.37], ["muscat", "মাস্কাট", "Muscat", 58.4, 23.6],
  ["kuala_lumpur", "কুয়ালালামপুর", "Kuala Lumpur", 101.7, 3.14, ["kl", "malaysia"]], ["singapore", "সিঙ্গাপুর", "Singapore", 103.8, 1.35],
  ["bangkok", "ব্যাংকক", "Bangkok", 100.5, 13.75], ["tokyo", "টোকিও", "Tokyo", 139.7, 35.7], ["seoul", "সিউল", "Seoul", 127, 37.55],
  ["beijing", "বেইজিং", "Beijing", 116.4, 39.9], ["sydney", "সিডনি", "Sydney", 151.2, -33.9], ["melbourne", "মেলবোর্ন", "Melbourne", 144.96, -37.8],
  ["new_york", "নিউ ইয়র্ক", "New York", -74, 40.7, ["nyc", "newyork"]], ["toronto", "টরন্টো", "Toronto", -79.4, 43.7], ["los_angeles", "লস অ্যাঞ্জেলেস", "Los Angeles", -118.2, 34, ["la"]],
  ["mexico_city", "মেক্সিকো সিটি", "Mexico City", -99.1, 19.4], ["sao_paulo", "সাও পাওলো", "São Paulo", -46.6, -23.5], ["cairo", "কায়রো", "Cairo", 31.2, 30],
  ["lagos", "লাগোস", "Lagos", 3.4, 6.5], ["nairobi", "নাইরোবি", "Nairobi", 36.8, -1.3], ["johannesburg", "জোহানেসবার্গ", "Johannesburg", 28, -26.2],
  ["moscow", "মস্কো", "Moscow", 37.6, 55.75], ["maldives", "মালদ্বীপ", "Maldives", 73.5, 4.2, ["male"]],
] as [string, string, string, number, number, string[]?][]).map(([id, bn, en, lon, lat, aka]) => ({ id, bn, en, at: [lon, lat] as LonLat, region: "world" as const, ...(aka ? { aka } : {}) }));

const norm = (s: string) => s.trim().toLowerCase().replace(/[’'.]/g, "").replace(/[\s-]+/g, "_");
/** a place by id, English name, alias or Bangla name, in the region asked first; undefined when unknown */
export function findPlace(name: unknown, region: "bd" | "world" = "bd"): Place | undefined {
  if (typeof name !== "string" || !name.trim()) return undefined;
  const k = norm(name), raw = name.trim();
  const lists = region === "bd" ? [BD_PLACES, WORLD_PLACES] : [WORLD_PLACES, BD_PLACES];
  for (const list of lists) {
    const hit = list.find((p) => p.id === k || norm(p.en) === k || p.bn === raw || (p.aka ?? []).includes(k));
    if (hit) return hit;
  }
  return undefined;
}

// ───────────── projection and framing ─────────────

/** what part of the earth the map shows: a centre and a width in degrees of longitude */
export type GeoView = { lon: number; lat: number; span: number };
export type Box = { x: number; y: number; w: number; h: number };

/** equirectangular with longitude shrunk by cos(latitude) at the view's centre (true shapes near Bangladesh) */
export function project(p: LonLat, v: GeoView, box: Box): { x: number; y: number } {
  const k = Math.cos((v.lat * Math.PI) / 180);
  const s = box.w / Math.max(0.05, v.span);
  return { x: box.x + box.w / 2 + (p[0] - v.lon) * s, y: box.y + box.h / 2 - ((p[1] - v.lat) * s) / Math.max(0.3, k) * 1 };
}
/** the smallest view that shows every point with `pad` (share of the box) to spare */
export function fitView(pts: LonLat[], box: Box, pad = 0.18, minSpan = 1.2): GeoView {
  if (!pts.length) return { lon: 90.3, lat: 23.7, span: 6 };
  const lons = pts.map((p) => p[0]), lats = pts.map((p) => p[1]);
  const lon0 = Math.min(...lons), lon1 = Math.max(...lons), lat0 = Math.min(...lats), lat1 = Math.max(...lats);
  const lat = (lat0 + lat1) / 2, k = Math.cos((lat * Math.PI) / 180);
  // width needed for the longitudes, and for the latitudes given the box's shape
  const spanLon = (lon1 - lon0) / (1 - 2 * pad);
  const spanLat = ((lat1 - lat0) / Math.max(0.3, k)) * (box.w / Math.max(1, box.h)) / (1 - 2 * pad);
  return { lon: (lon0 + lon1) / 2, lat, span: Math.max(minSpan, spanLon, spanLat) };
}
/** between two views (a zoom moves in scale, not linearly, so it feels like one move) */
export function lerpView(a: GeoView, b: GeoView, u: number): GeoView {
  const x = Math.max(0, Math.min(1, u));
  return { lon: a.lon + (b.lon - a.lon) * x, lat: a.lat + (b.lat - a.lat) * x, span: Math.exp(Math.log(a.span) + (Math.log(b.span) - Math.log(a.span)) * x) };
}
export const BD_VIEW_PTS: LonLat[] = [[88.0, 20.6], [92.7, 26.6]];
export const WORLD_VIEW: GeoView = { lon: 60, lat: 20, span: 200 };
