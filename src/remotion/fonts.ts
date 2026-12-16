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
const WEIGHTS = ["400", "600", "700"] as const;

let ready: Promise<void> | null = null;

/** Registers all font faces once and resolves when they are usable (by DOM and canvas textures). */
export function waitForFonts(): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve();
  if (!ready) {
    const handle = delayRender("Loading Hind Siliguri");
    const faces = (Object.keys(RANGES) as (keyof typeof RANGES)[]).flatMap((subset) =>
      WEIGHTS.map((weight) => {
        const url = staticFile(`/fonts/hind-siliguri-${subset}-${weight}-normal.woff2`);
        const face = new FontFace(FONT_FAMILY, `url(${url}) format("woff2")`, {
          weight,
          style: "normal",
          unicodeRange: RANGES[subset],
          display: "block",
        });
        document.fonts.add(face);
        return face.load();
      }),
    );
    ready = Promise.all(faces)
      .then(() => undefined)
      .catch((err) => {
        console.error("Font loading failed, falling back to system fonts", err);
      })
      .finally(() => continueRender(handle));
  }
  return ready;
}
