import { continueRender, delayRender, staticFile } from "remotion";

/**
 * Hind Siliguri (OFL) is self-hosted from /public/fonts so renders never wait on
 * Google Fonts. It covers Bengali (correct conjunct shaping) and Latin.
 */
export const FONT_FAMILY = "Hind Siliguri";
export const FONT_STACK = `"${FONT_FAMILY}", "Noto Sans Bengali", system-ui, sans-serif`;

const RANGES = {
  bengali:
    "U+0951-0952,U+0964-0965,U+0980-09FE,U+1CD0,U+1CD2,U+1CD5-1CD6,U+1CD8,U+1CE1,U+1CEA,U+1CED,U+1CF2,U+1CF5-1CF7,U+200C-200D,U+20B9,U+25CC,U+A8F1",
  latin:
    "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
} as const;
type Subset = keyof typeof RANGES;

/**
 * The Bangla font set (all SIL OFL 1.1, files in /public/fonts, research 09 §4.2). Each has Latin too, so mixed
 * Bangla and English lines keep one baseline. Roles: Hind Siliguri for captions (clear at small sizes, good digits),
 * Anek Bangla for titles and signs that must fit a box (variable width and weight), Baloo Da 2 for kids, comedy and
 * sound words. Galada, Tiro Bangla and Noto Sans/Serif Bengali are planned (MASTER §2.9) but not shipped yet, so
 * they are not listed: a missing file would silently fall back and break the shaping fixture.
 */
export const FONTS = {
  hind: {
    family: FONT_FAMILY,
    role: "captions",
    // One file per subset and weight.
    files: (subset: Subset, weight: string) => `/fonts/hind-siliguri-${subset}-${weight}-normal.woff2`,
    weights: ["400", "600", "700"],
    variable: false,
  },
  anek: {
    family: "Anek Bangla",
    role: "titles",
    // One variable file per subset covers weights 100–800.
    files: (subset: Subset) => `/fonts/anek-bangla-${subset}-wght-normal.woff2`,
    weights: ["100 800"],
    variable: true,
  },
  baloo: {
    family: "Baloo Da 2",
    role: "kids",
    files: (subset: Subset, weight: string) => `/fonts/baloo-da-2-${subset}-${weight}-normal.woff2`,
    weights: ["500", "600", "700", "800"],
    variable: false,
  },
} as const;

/**
 * Display letters that have no Bangla (Caprasimo, SIL OFL 1.1, licence beside the file). Only for a line that is all
 * Latin: a line with Bangla in it keeps one of the FONTS above, so letters and commas never come from two fonts.
 * `em`: how wide each letter from " " to "~" is, in hundredths of the letter size, read from the font file.
 */
export const LATIN_FONTS = {
  caprasimo: {
    family: "Caprasimo",
    file: "/fonts/caprasimo-latin-400-normal.ttf",
    em: [25,31,43,60,60,81,87,23,50,50,60,60,30,28,30,47,60,60,60,60,60,60,60,60,60,60,30,30,50,60,50,48,80,83,72,72,80,69,66,79,80,41,63,83,63,88,83,78,68,78,78,65,70,82,80,104,79,78,69,50,47,50,50,50,50,57,63,53,65,53,42,58,68,36,37,73,37,96,67,60,67,65,53,48,46,68,63,99,60,62,51,50,50,50,67],
  },
} as const;
export type LatinFontKey = keyof typeof LATIN_FONTS;

/** How wide a Latin line is in these letters, in em. */
export function latinFontEm(key: LatinFontKey, text: string): number {
  const em: readonly number[] = LATIN_FONTS[key].em;
  let sum = 0;
  for (const ch of text) sum += em[ch.charCodeAt(0) - 32] ?? 60;
  return sum / 100;
}

export type FontKey = keyof typeof FONTS;
export const FONT_KEYS = Object.keys(FONTS) as FontKey[];

/** A CSS font stack for a font key; unknown keys get the caption stack. Hind Siliguri stays the fallback for every glyph. */
export function fontStack(key: unknown): string {
  if (typeof key === "string" && key in LATIN_FONTS) return `"${LATIN_FONTS[key as LatinFontKey].family}", "${FONTS.baloo.family}", ${FONT_STACK}`;
  if (key === "hind" || typeof key !== "string" || !(key in FONTS)) return FONT_STACK;
  return `"${FONTS[key as FontKey].family}", ${FONT_STACK}`;
}

const loading = new Map<FontKey, Promise<void>>();

function loadFamily(key: FontKey): Promise<void> {
  const known = loading.get(key);
  if (known) return known;
  const f = FONTS[key];
  const faces = (Object.keys(RANGES) as Subset[]).flatMap((subset) =>
    f.weights.map((weight) => {
      const url = staticFile(f.files(subset, weight));
      const face = new FontFace(f.family, `url(${url}) format("woff2")`, {
        weight,
        style: "normal",
        unicodeRange: RANGES[subset],
        display: "block",
      });
      document.fonts.add(face);
      return face.load();
    }),
  );
  const p = Promise.all(faces)
    .then(() => undefined)
    .catch((err) => {
      console.error(`Font loading failed for ${f.family}, falling back to system fonts`, err);
    });
  loading.set(key, p);
  return p;
}

let latin: Promise<void> | null = null;
/** The Latin display letters, for the art styles that write with them. Never rejects: a failed font logs and falls back. */
export function loadLatinFonts(): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve();
  return (latin ??= Promise.all(
    Object.values(LATIN_FONTS).map((f) => {
      // one weight serves every weight asked for: the browser must not thicken it
      const face = new FontFace(f.family, `url(${staticFile(f.file)}) format("truetype")`, { weight: "100 900", style: "normal", display: "block" });
      document.fonts.add(face);
      return face.load();
    }),
  )
    .then(() => undefined)
    .catch((err) => console.error("Font loading failed for the Latin display letters, falling back", err)));
}

let ready: Promise<void> | null = null;

/**
 * Registers the caption font once and resolves when it is usable (by DOM and canvas textures). Pass more keys to
 * also load the title or kids fonts; with no argument it loads the caption font alone (Hind Siliguri).
 * Never rejects: a failed font logs and falls back.
 */
export function waitForFonts(extra?: readonly FontKey[]): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve();
  if (!ready) {
    const handle = delayRender("Loading Hind Siliguri");
    ready = loadFamily("hind").finally(() => continueRender(handle));
  }
  const more = (extra ?? []).filter((k) => k !== "hind" && k in FONTS);
  if (more.length === 0) return ready;
  const handle = delayRender(`Loading fonts: ${more.join(", ")}`);
  return Promise.all([ready, ...more.map(loadFamily)])
    .then(() => undefined)
    .finally(() => continueRender(handle));
}
