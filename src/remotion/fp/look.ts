import { rand } from "../stage/seed";
import type { FpLook } from "./types";

/**
 * The POV person's arms, read from the cast (MASTER A13: "`sleeve` from the POV character's costume"). The viewer
 * sees only forearms and hands, so all that matters is the skin, how far the sleeve comes, its colour and cuff, and
 * the few things worn on a wrist. Lenient: any character-ish object (or nothing) gives a sensible pair of arms.
 */

const hexOk = (v: unknown): string | null => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim() : null);
const SHORT = new Set(["tshirt", "saree", "dress", "vest", "blouse", "polo", "frock"]);
const NONE = new Set(["none", "bare", "shirtless", "gamchha"]);
const BANGLE_SETS = [["#c0392b", "#f2c14e", "#c0392b"], ["#2f7a5a", "#f2c14e"], ["#7d3c98", "#e8c35a", "#7d3c98"], ["#d2577a", "#ffffff", "#d2577a"], ["#2f63b5", "#c0c6cc"]];

export const DEFAULT_LOOK: FpLook = { skin: "#c98e62", sleeve: "long", sleeveColor: "#3f6fb5", cuff: null, bangles: [], watch: false, child: false };

/**
 * Arms for a character (the schema's Character, its `figure`, or a bare `{ skin, top, topColor }`). `seed` picks the
 * bangle colours and whether a watch is worn, so the same person keeps the same wrists through a reel.
 */
export function povLook(ch: unknown, seed = 0): FpLook {
  const c = ch && typeof ch === "object" ? (ch as Record<string, unknown>) : {};
  const fig = c.figure && typeof c.figure === "object" ? (c.figure as Record<string, unknown>) : {};
  const look2 = c.look2 && typeof c.look2 === "object" ? (c.look2 as Record<string, unknown>) : {};
  // a style that draws people from their recipe: the same skin and the same sleeve as in every other shot
  const rec = c.recipe && typeof c.recipe === "object" ? (c.recipe as { colors?: { skin?: unknown }; garments?: { slot?: string; color?: unknown }[] }) : null, worn = ["outer", "top", "full"].flatMap((s) => rec?.garments?.filter((g) => g.slot === s) ?? [])[0];
  const skin = hexOk(rec?.colors?.skin) ?? hexOk(fig.skin) ?? hexOk(look2.skin) ?? hexOk(c.skin) ?? DEFAULT_LOOK.skin;
  const top = String(c.top ?? fig.top ?? "shirt").toLowerCase();
  const colour = hexOk(worn?.color) ?? hexOk(c.topColor) ?? hexOk(fig.topColor) ?? DEFAULT_LOOK.sleeveColor;
  const age = String(c.age ?? fig.age ?? "adult").toLowerCase();
  const female = String(c.gender ?? fig.gender ?? "").toLowerCase() === "female";
  const sleeve: FpLook["sleeve"] = NONE.has(top) ? "none" : SHORT.has(top) ? "short" : "long";
  // the cuff: a panjabi or kurta has a self-coloured band, a suit shows a white shirt cuff, a hoodie a rib
  const cuff = top === "suit" ? "#f4f4f0" : top === "hoodie" ? "#2b2b2b" : top === "panjabi" || top === "kurta" ? "#ffffff" : top === "uniform" ? "#ffffff" : null;
  const wearsChuri = female && (top === "saree" || top === "kameez" || top === "dress") && age !== "child";
  const r = rand(seed, `fp.wrist.${String(c.id ?? "pov")}`);
  return {
    skin, sleeve, sleeveColor: colour, cuff,
    bangles: wearsChuri ? BANGLE_SETS[Math.floor(r * BANGLE_SETS.length) % BANGLE_SETS.length] : [],
    watch: !wearsChuri && age !== "child" && r > 0.55,
    child: age === "child",
  };
}

/** A look the scene asked for, filled from the default (anything malformed is the default). */
export function readLook(raw: unknown): FpLook {
  const l = raw && typeof raw === "object" ? (raw as Partial<FpLook>) : {};
  return {
    skin: hexOk(l.skin) ?? DEFAULT_LOOK.skin,
    sleeve: l.sleeve === "short" || l.sleeve === "none" || l.sleeve === "long" ? l.sleeve : DEFAULT_LOOK.sleeve,
    sleeveColor: hexOk(l.sleeveColor) ?? DEFAULT_LOOK.sleeveColor,
    cuff: hexOk(l.cuff) ?? null,
    bangles: Array.isArray(l.bangles) ? l.bangles.map(hexOk).filter((x): x is string => !!x).slice(0, 6) : [],
    watch: l.watch === true,
    child: l.child === true,
  };
}
