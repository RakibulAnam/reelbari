import { REGISTERS, TONE_PRESETS, type Intensity, type Register, type Tone, type ToneCap, type TonePreset } from "./types";

/**
 * Tone as two axes (MASTER §1.7.8, A14). How the audience should feel (`register`) and how much may be shown
 * (`intensity`, with per-target `cap`s) are separate, so a ghost comedy can be comic AND spooky, and a war71
 * operation heroic with no death on screen. Locks (an era, a minor on screen) cap what is SHOWN, never how it
 * feels. The director names one preset; everything else has a default.
 */

/** the presets: v2's five levels (still parsed, T4) and the two v3 additions */
export const PRESETS: Record<TonePreset, { register: Register; intensity: Intensity; cap: ToneCap }> = {
  gentle: { register: "warm", intensity: 0, cap: { people: 0, creatures: 0, objects: 0 } },
  comic: { register: "comic", intensity: 1, cap: { people: 1, creatures: 1, objects: 1 } },
  adventure: { register: "tense", intensity: 2, cap: { people: 2, creatures: 2, objects: 2 } },
  stylised: { register: "tense", intensity: 3, cap: { people: 3, creatures: 1, objects: 3 } },
  solemn: { register: "grave", intensity: 0, cap: { people: 0, creatures: 0, objects: 2 } },
  spooky_comic: { register: "comic", intensity: 2, cap: { people: 2, creatures: 1, objects: 2 } },
  heroic_solemn: { register: "heroic", intensity: 2, cap: { people: 0, creatures: 0, objects: 2 } },
};
/** a reel that names no tone is the comic default: what every reel before v2 was */
export const DEFAULT_PRESET: TonePreset = "comic";

/** the highest intensity each register may carry (implied death is never a laugh; grave shows no harm to people) */
export const REGISTER_MAX: Record<Register, Intensity> = { warm: 1, comic: 2, tense: 3, heroic: 3, grave: 2 };
/** eras whose content locks register to grave or heroic and shows no harm to people (rule 29) */
export const LOCKED_ERAS = new Set(["war71", "pak"]);

const toI = (v: unknown): Intensity | undefined => { const n = typeof v === "string" ? parseFloat(v) : v; return typeof n === "number" && Number.isFinite(n) ? (Math.max(0, Math.min(3, Math.round(n))) as Intensity) : undefined; };
const isReg = (v: unknown): v is Register => typeof v === "string" && (REGISTERS as readonly string[]).includes(v);
const isPreset = (v: unknown): v is TonePreset => typeof v === "string" && (TONE_PRESETS as readonly string[]).includes(v);
const minI = (a: number, b: number) => Math.min(a, b) as Intensity;

/** keeps a cell legal: intensity and caps within the register's ceiling; grave never shows harm to people */
function legal(register: Register, intensity: Intensity, cap: ToneCap): { intensity: Intensity; cap: ToneCap } {
  const top = REGISTER_MAX[register];
  return { intensity: minI(intensity, top), cap: { people: register === "grave" ? 0 : minI(cap.people, top), creatures: minI(cap.creatures, top), objects: minI(cap.objects, top) } };
}

/**
 * Reads a tone the way a director may write it: a preset name ("spooky_comic"), v2's {level}, or the full
 * {preset, register, intensity, cap, tags, shots}. Unknown values fall back to the preset's; illegal cells are
 * brought down to the nearest legal one, with a note. Never throws.
 */
export function readTone(raw: unknown, notes: string[] = []): Tone | undefined {
  if (raw == null || raw === "") return undefined;
  const o: Record<string, unknown> = typeof raw === "string" ? { preset: raw } : typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const named = isPreset(o.preset) ? o.preset : isPreset(o.level) ? o.level : undefined;
  if ((o.preset ?? o.level) !== undefined && !named) notes.push(`tone: unknown preset "${String(o.preset ?? o.level)}", the ${named ?? DEFAULT_PRESET} preset was used`);
  const preset: TonePreset = named ?? DEFAULT_PRESET;
  const base = PRESETS[preset];
  if (o.register !== undefined && !isReg(o.register)) notes.push(`tone: unknown register "${String(o.register)}"`);
  const register = isReg(o.register) ? o.register : base.register;
  const intensity = toI(o.intensity) ?? (register === base.register ? base.intensity : minI(base.intensity, REGISTER_MAX[register]));
  const c = o.cap && typeof o.cap === "object" ? (o.cap as Record<string, unknown>) : {};
  // a cap not written: one that followed the preset's intensity follows the intensity asked for; one the preset
  // set apart (heroic_solemn's people 0, solemn's objects 2) stays where the preset put it
  const capOf = (k: keyof ToneCap) => toI(c[k]) ?? (base.cap[k] === base.intensity ? intensity : base.cap[k]);
  const want = { people: capOf("people"), creatures: capOf("creatures"), objects: capOf("objects") };
  const fixed = legal(register, intensity, want);
  if (fixed.intensity !== intensity || fixed.cap.people !== want.people || fixed.cap.creatures !== want.creatures || fixed.cap.objects !== want.objects) notes.push(`tone: ${register} cannot carry that much; brought down to ${register} × ${fixed.intensity}`);
  const tags = Array.isArray(o.tags) ? [...new Set(o.tags.filter((t): t is string => typeof t === "string" && /^[a-z0-9_]{2,24}$/.test(t)))].slice(0, 8) : [];
  const shots: Tone["shots"] = {};
  if (o.shots && typeof o.shots === "object") {
    for (const [k, v] of Object.entries(o.shots as Record<string, unknown>).slice(0, 40)) {
      const i = Number(k);
      if (!Number.isInteger(i) || i < 0 || !v || typeof v !== "object") continue;
      const s = v as Record<string, unknown>;
      const r = isReg(s.register) ? s.register : undefined, n = toI(s.intensity);
      // a shot lowers intensity, never raises it
      if (n !== undefined && n > fixed.intensity) notes.push(`tone: shot ${i + 1} asked for more intensity than the reel; kept at ${fixed.intensity}`);
      const entry = { ...(r ? { register: r } : {}), ...(n !== undefined ? { intensity: minI(n, fixed.intensity) } : {}) };
      if (Object.keys(entry).length) shots[String(i)] = entry;
    }
  }
  return { preset, register, intensity: fixed.intensity, cap: fixed.cap, ...(tags.length ? { tags } : {}), ...(Object.keys(shots).length ? { shots } : {}) };
}

/** What a register and an intensity mean to the stage: defaults every effect, sound and camera device can read. */
export type ToneNow = {
  preset: TonePreset; register: Register; intensity: Intensity; cap: ToneCap;
  /** the effect style of hits and magic */
  fx: "stars" | "sparks" | "ink" | "none";
  music: "gentle" | "playful" | "suspense" | "triumph" | "sombre";
  sting: "chime" | "boing" | "riser" | "brass_hit" | "low_bell";
  /** camera devices that suit the register, best first */
  devices: string[];
  /** how a contact ends: none shown, a bounce with stars, an impact with no injury, decisive and implied */
  contact: "none" | "bounce" | "impact" | "decisive";
  /** horror dressing is allowed (spooky comedy, or tense from intensity 2) */
  horror: boolean;
  /** what locked this shot's caps, if anything */
  locks: string[];
};
const BY_REGISTER: Record<Register, Pick<ToneNow, "fx" | "music" | "sting" | "devices">> = {
  warm: { fx: "stars", music: "gentle", sting: "chime", devices: ["slow_push", "soft_focus"] },
  comic: { fx: "stars", music: "playful", sting: "boing", devices: ["crash_zoom", "whip", "snap_cut"] },
  tense: { fx: "ink", music: "suspense", sting: "riser", devices: ["dutch", "slow_push", "rack_focus"] },
  heroic: { fx: "sparks", music: "triumph", sting: "brass_hit", devices: ["low_angle", "push", "slow_motion"] },
  grave: { fx: "none", music: "sombre", sting: "low_bell", devices: ["hold", "high_angle"] },
};
const CONTACT: ToneNow["contact"][] = ["none", "bounce", "impact", "decisive"];

/**
 * The tone of one shot: the reel's tone, the shot's own override, then the locks of the shot's era and of any
 * minor on screen. `eraKey` is the shot's era (eras.ts); `minorOnScreen` is true when a child is in the shot.
 */
export function toneAt(tone: Tone | undefined, shotIndex: number, eraKey?: string, minorOnScreen = false, prevRegisters: Register[] = []): ToneNow {
  const t: Partial<Tone> = tone && typeof tone === "object" ? tone : { preset: DEFAULT_PRESET, ...PRESETS[DEFAULT_PRESET] };
  const preset = isPreset(t.preset) ? t.preset : DEFAULT_PRESET;
  let register: Register = isReg(t.register) ? t.register : PRESETS[preset].register;
  let intensity: Intensity = toI(t.intensity) ?? PRESETS[preset].intensity;
  const cap0 = t.cap && typeof t.cap === "object" ? t.cap : PRESETS[preset].cap;
  let cap: ToneCap = { people: toI(cap0.people) ?? intensity, creatures: toI(cap0.creatures) ?? intensity, objects: toI(cap0.objects) ?? intensity };
  const own = t.shots && typeof t.shots === "object" ? t.shots[String(shotIndex)] : undefined;
  if (own) {
    if (isReg(own.register)) register = own.register;
    const n = toI(own.intensity);
    if (n !== undefined && n < intensity) { intensity = n; cap = { people: minI(cap.people, n), creatures: minI(cap.creatures, n), objects: minI(cap.objects, n) }; }
  }
  const locks: string[] = [];
  // a tragedy never turns from grave back to comic: the laugh becomes warmth
  if (register === "comic" && Array.isArray(t.tags) && t.tags.includes("tragedy") && prevRegisters.includes("grave")) { register = "warm"; locks.push("tragedy"); }
  if (eraKey && LOCKED_ERAS.has(eraKey)) {
    if (register !== "grave" && register !== "heroic") register = register === "warm" ? "grave" : "heroic";
    cap = { ...cap, people: 0 };
    locks.push(`era:${eraKey}`);
  }
  if (minorOnScreen) { cap = { ...cap, people: 0 }; locks.push("minor"); }
  const fixed = legal(register, intensity, cap);
  return { preset, register, intensity: fixed.intensity, cap: fixed.cap, ...BY_REGISTER[register], contact: CONTACT[fixed.intensity], horror: preset === "spooky_comic" || (register === "tense" && fixed.intensity >= 2), locks };
}
