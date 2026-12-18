/**
 * Timbre and effect chains as ffmpeg filter graphs (MASTER §2.8 V2, V6, V7; 10 "Rendering"; 09 §1.3; 12 §1.4).
 *
 * A chain is pure text: given a timbre and a list of effect ids it returns one `-filter_complex` graph from [0:a] to
 * [out]. Running it is ffmpeg.ts's job. Everything here is deterministic, so the same line always sounds the same
 * (canon lock, V12) and the result can be cached by a hash of its inputs.
 *
 * How pitch, formant and rate are separated (12 §1.4): a resample by F moves pitch, formants and speed together;
 * Rubber Band then puts pitch and speed where we want them while PRESERVING the (already moved) formants. So
 *   asetrate=sr·F → rubberband pitch=P/F tempo=R/F formant=preserved   gives   formant ×F, pitch ×P, speed ×R.
 * Without librubberband the chain falls back to the resample trick plus atempo (pitch and formant move together).
 *
 * Limits (12 §1.4): people ±4 st and ±10% formant; ghosts and creatures ±8 st and ±14%. Rate 0.75-1.3.
 */
import { NEUTRAL, type Timbre } from "./presets";

export const SAMPLE_RATE = 24000;

export const LIMITS = {
  human: { pitchSt: 4, formant: 0.1 },
  creature: { pitchSt: 8, formant: 0.14 },
  rate: [0.75, 1.3] as const,
};

/** a delta added to the cast member's timbre while an effect is on */
type TimbreDelta = Partial<Omit<Timbre, "rate">> & { rate?: number /* multiplier */ };

export type ChainCtx = { /** unique suffix for labels */ k: number; /** expected input length in seconds (before rate) */ durSec: number; rubberband: boolean };

export type EffectChain = {
  id: string;
  label: string;
  /** changes to the voice itself (summed into the timbre core) */
  timbre?: TimbreDelta;
  /** allows creature-sized shifts */
  creature?: boolean;
  /** a linear filter chain (comma separated) */
  chain?: string;
  /** a complex segment from [in] to [out]; used for parallel branches (pre-echo, noise beds, warps) */
  complex?: (i: string, o: string, c: ChainCtx) => string;
  /** "device" effects keep the voice's identity; "identity" effects are part of who is speaking */
  kind: "device" | "space" | "identity" | "delivery";
  /** echoes ring on after the words: keep this much tail (seconds), then cut with a short fade */
  tail?: number;
};

const noiseBed = (level: number, colour: "pink" | "white" | "brown" = "pink") => (i: string, o: string, c: ChainCtx) =>
  `anoisesrc=c=${colour}:r=${SAMPLE_RATE}:a=${level}:seed=${7 + c.k},aformat=sample_fmts=fltp:channel_layouts=mono[nz${c.k}];[${i}][nz${c.k}]amix=inputs=2:duration=first:normalize=0[${o}]`;

/** A reversed echo that arrives BEFORE the words (male ghosts, 09 §1.3). */
const preEcho = (gain: number) => (i: string, o: string, c: ChainCtx) =>
  `[${i}]asplit=2[pa${c.k}][pb${c.k}];[pb${c.k}]areverse,aecho=0.8:0.7:260|520:0.5|0.3,areverse,volume=${gain}[pr${c.k}];[pa${c.k}][pr${c.k}]amix=inputs=2:duration=first:normalize=0[${o}]`;

const ROOM_LONG = "aecho=0.8:0.72:90|210|480|760:0.42|0.3|0.2|0.12";

export const EFFECTS: Record<string, EffectChain> = {
  // ── devices (V2): the voice is the same person, heard through something ──
  phone: { id: "phone", label: "Phone call", kind: "device", chain: "highpass=f=320,lowpass=f=3400,equalizer=f=1500:t=q:w=1:g=6,acrusher=bits=12:mode=log:aa=1:mix=0.25,acompressor=threshold=0.1:ratio=6:attack=5:release=60" },
  radio: { id: "radio", label: "Radio", kind: "device", chain: "highpass=f=400,lowpass=f=4500,equalizer=f=2000:t=q:w=1:g=4,acompressor=threshold=0.15:ratio=4:attack=5:release=80", complex: noiseBed(0.012) },
  tv: { id: "tv", tail: 0.05, label: "Television", kind: "device", chain: "highpass=f=180,lowpass=f=6500,equalizer=f=3000:t=q:w=1:g=3,aecho=0.6:0.4:25:0.25" },
  walkie: { id: "walkie", label: "Walkie-talkie", kind: "device", chain: "highpass=f=500,lowpass=f=2800,equalizer=f=1600:t=q:w=1:g=6,acrusher=bits=8:mode=log:aa=1:mix=0.4,acompressor=threshold=0.08:ratio=8", complex: noiseBed(0.02, "white") },
  megaphone: { id: "megaphone", label: "Megaphone (hand-held)", kind: "device", chain: "highpass=f=600,lowpass=f=3500,equalizer=f=1800:t=q:w=0.8:g=10,acrusher=bits=6:mode=log:aa=1:mix=0.35,acompressor=threshold=0.08:ratio=8:attack=3:release=60,volume=1.2" },
  pa: { id: "pa", tail: 0.3, label: "Loudspeaker PA (outdoors, mela, school)", kind: "device", chain: "highpass=f=350,lowpass=f=4200,equalizer=f=2000:t=q:w=0.8:g=7,acrusher=bits=8:mode=log:aa=1:mix=0.2,acompressor=threshold=0.1:ratio=6,aecho=0.8:0.7:180|420:0.35|0.2" },
  stadium_pa: { id: "stadium_pa", tail: 0.4, label: "Stadium PA", kind: "device", chain: "highpass=f=300,lowpass=f=5000,equalizer=f=2200:t=q:w=0.8:g=6,acompressor=threshold=0.1:ratio=6,aecho=0.8:0.8:250|600|1100:0.4|0.25|0.15" },
  projector_room: { id: "projector_room", tail: 0.1, label: "Old projector / cinema hall", kind: "device", chain: "highpass=f=200,lowpass=f=5000,equalizer=f=900:t=q:w=1:g=3,aecho=0.6:0.5:40|90:0.3|0.2", complex: noiseBed(0.006, "brown") },
  // ── spaces ──
  echo: { id: "echo", tail: 0.4, label: "Echo (well, cave, empty hall)", kind: "space", chain: "aecho=0.8:0.85:300|600|900:0.5|0.3|0.18" },
  dark_room: { id: "dark_room", tail: 0.15, label: "Dark room (horror narration)", kind: "space", chain: "lowshelf=g=2:f=150,aecho=0.7:0.5:60|140:0.22|0.12" },
  underwater: { id: "underwater", tail: 0.15, label: "Underwater", kind: "space", chain: "lowpass=f=700,vibrato=f=1.5:d=0.25,aecho=0.7:0.6:60|130:0.4|0.25,volume=1.4" },
  distance: { id: "distance", tail: 0.12, label: "Far away", kind: "space", chain: "highpass=f=250,lowpass=f=2500,volume=0.45,aecho=0.6:0.5:120:0.3" },
  close_mic: { id: "close_mic", label: "Close mic (narrator)", kind: "space", chain: "lowshelf=g=1.5:f=180,equalizer=f=3500:t=q:w=1.2:g=1.5,acompressor=threshold=0.2:ratio=2.5:attack=10:release=120" },
  inner: { id: "inner", tail: 0.03, label: "Inner voice (thoughts)", kind: "space", chain: "lowpass=f=6000,lowshelf=g=2:f=200,volume=0.9,aecho=0.5:0.3:20:0.2" },
  // ── delivery ──
  whisper: { id: "whisper", label: "Whisper", kind: "delivery", timbre: { breath: 3 }, chain: "afftfilt=real='hypot(re,im)*cos((random(0)*2-1)*2*3.14)':imag='hypot(re,im)*sin((random(1)*2-1)*2*3.14)':win_size=256:overlap=0.75,highpass=f=350,volume=1.6" },
  shout: { id: "shout", label: "Shout / excited", kind: "delivery", chain: "equalizer=f=2500:t=q:w=1:g=4,acompressor=threshold=0.05:ratio=10:attack=2:release=50:makeup=2,volume=1.1" },
  // ── identity (V6, V11): part of who speaks ──
  child: { id: "child", label: "Child (from a female base)", kind: "identity", timbre: { pitchSt: 2, formant: 0.07, rate: 1.08 }, chain: "equalizer=f=3000:t=q:w=1:g=2" },
  old: { id: "old", label: "Old age", kind: "identity", timbre: { pitchSt: -1.5, formant: -0.04, rate: 0.9, tremolo: 0.12, breath: 2, rasp: 1 }, chain: "highpass=f=110,lowpass=f=7000" },
  ghost_f: { id: "ghost_f", tail: 0.4, label: "Ghost, female (petni, shakchunni: khona)", kind: "identity", creature: true, timbre: { rate: 0.92, nasal: 3 }, chain: `bandpass=f=1600:width_type=h:w=1800,equalizer=f=1200:t=q:w=1:g=3,vibrato=f=4:d=0.06,${ROOM_LONG}` },
  ghost_m: { id: "ghost_m", tail: 0.4, label: "Ghost, male (mamdo, brahmodaitya)", kind: "identity", creature: true, timbre: { pitchSt: -2, rate: 0.94 }, complex: preEcho(0.35), chain: ROOM_LONG },
  jinn: { id: "jinn", tail: 0.4, label: "Jinn, smoke spirit", kind: "identity", creature: true, timbre: { pitchSt: -4, formant: -0.06 }, chain: `chorus=0.6:0.9:50|60:0.4|0.32:0.25|0.4:2|1.3,${ROOM_LONG}` },
  giant: { id: "giant", tail: 0.05, label: "Giant, demon, tiger", kind: "identity", creature: true, timbre: { pitchSt: -4, formant: -0.1, rate: 0.9 }, chain: "bass=g=4:f=120,aecho=0.6:0.4:35:0.25" },
  small_creature: { id: "small_creature", label: "Small creature (mouse, sparrow)", kind: "identity", creature: true, timbre: { pitchSt: 5, formant: 0.1, rate: 1.06 } },
  robot: { id: "robot", label: "Robot, device", kind: "identity", chain: "afftfilt=real='hypot(re,im)':imag='0':win_size=512:overlap=0.75,bandpass=f=1800:width_type=h:w=3000,volume=1.5" },
  talking_object: { id: "talking_object", label: "Talking object (kettle, mango)", kind: "identity", timbre: { pitchSt: 2, rate: 1.05 } },
  // ── mimic (V7): the line starts in the target's voice and a warp grows in to 70% ──
  mimic: {
    id: "mimic", label: "Mimic warp (horror)", kind: "identity",
    complex: (i, o, c) => {
      const D = Math.max(0.3, c.durSec);
      const warp = c.rubberband ? "vibrato=f=6:d=0.25,rubberband=pitch=0.92:formant=preserved" : "vibrato=f=6:d=0.35,aecho=0.7:0.6:30:0.3";
      return `[${i}]asplit=2[ma${c.k}][mb${c.k}];[mb${c.k}]${warp},volume='0.7*min(1,t/${D.toFixed(3)})':eval=frame[mw${c.k}];[ma${c.k}]volume='1-0.7*min(1,t/${D.toFixed(3)})':eval=frame[md${c.k}];[md${c.k}][mw${c.k}]amix=inputs=2:duration=first:normalize=0[${o}]`;
    },
  },
};

export const EFFECT_IDS = Object.keys(EFFECTS);
const EFFECT_ALIAS: Record<string, string> = { telephone: "phone", mobile: "phone", loudspeaker: "pa", mic: "pa", miking: "pa", declaim: "pa", stage: "pa", mike: "megaphone", bullhorn: "megaphone", hall: "echo", well: "echo", cave: "echo", reverb: "echo", ghost: "ghost_f", petni: "ghost_f", shakchunni: "ghost_f", mamdo: "ghost_m", demon: "giant", tiger: "giant", mouse: "small_creature", bird: "small_creature", device: "robot", thought: "inner", whispering: "whisper", excited: "shout", elder: "old", elderly: "old", kid: "child", projector: "projector_room", cinema: "projector_room" };

/** Reads effect ids leniently ("device:phone", "Phone", "loudspeaker"); unknown ids are dropped. Max 4. */
export function readEffects(v: unknown): string[] {
  const list = Array.isArray(v) ? v : typeof v === "string" ? v.split(/[,\s]+/) : [];
  const out: string[] = [];
  for (const x of list) {
    if (typeof x !== "string") continue;
    const k = x.trim().toLowerCase().replace(/^(device|fx|chain):/, "").replace(/[\s-]+/g, "_");
    const id = EFFECTS[k] ? k : EFFECT_ALIAS[k];
    if (id && !out.includes(id)) out.push(id);
    if (out.length >= 4) break;
  }
  return out;
}

const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round4 = (v: number) => Math.round(v * 1e4) / 1e4;

/** A lenient timbre: junk becomes neutral, values are clamped to the human (or creature) limits. */
export function cleanTimbre(t: unknown, creature = false): Timbre {
  const o = (t && typeof t === "object" ? t : {}) as Record<string, unknown>;
  const L = creature ? LIMITS.creature : LIMITS.human;
  const out: Timbre = {
    pitchSt: round4(clamp(num(o.pitchSt, 0), -L.pitchSt, L.pitchSt)),
    formant: round4(clamp(num(o.formant, 0), -L.formant, L.formant)),
    rate: round4(clamp(num(o.rate, 1), LIMITS.rate[0], LIMITS.rate[1])),
  };
  for (const k of ["tremolo", "breath", "nasal", "rasp"] as const) {
    const v = num(o[k], 0);
    if (v) out[k] = clamp(v, 0, k === "tremolo" ? 0.3 : k === "rasp" ? 3 : 6);
  }
  return out;
}

/** The cast member's timbre plus every effect's delta (pitch and formant add, rates multiply). */
export function effectiveTimbre(base: Timbre, effects: readonly string[]): { timbre: Timbre; creature: boolean } {
  let t: Timbre = { ...NEUTRAL, ...base };
  let creature = false;
  for (const id of effects) {
    const e = EFFECTS[id];
    if (!e) continue;
    creature ||= !!e.creature;
    const d = e.timbre;
    if (!d) continue;
    t = {
      ...t,
      pitchSt: t.pitchSt + (d.pitchSt ?? 0),
      formant: t.formant + (d.formant ?? 0),
      rate: t.rate * (d.rate ?? 1),
      ...(d.tremolo ? { tremolo: Math.max(t.tremolo ?? 0, d.tremolo) } : {}),
      ...(d.breath ? { breath: (t.breath ?? 0) + d.breath } : {}),
      ...(d.nasal ? { nasal: (t.nasal ?? 0) + d.nasal } : {}),
      ...(d.rasp ? { rasp: (t.rasp ?? 0) + d.rasp } : {}),
    };
  }
  return { timbre: cleanTimbre(t, creature), creature };
}

const f4 = (n: number) => Number(n.toFixed(4)).toString();

/** The pitch / formant / rate core (see the header for why it is built this way). Empty when neutral. */
export function coreFilters(t: Timbre, rubberband: boolean): string[] {
  const P = 2 ** (t.pitchSt / 12), F = 1 + t.formant, R = t.rate;
  const near = (x: number) => Math.abs(x - 1) < 1e-3;
  if (near(P) && near(F) && near(R)) return [];
  if (rubberband) {
    const out: string[] = [];
    if (!near(F)) out.push(`asetrate=${Math.round(SAMPLE_RATE * F)}`, `aresample=${SAMPLE_RATE}`);
    const p = P / F, r = R / F;
    if (!near(p) || !near(r)) out.push(`rubberband=pitch=${f4(p)}:tempo=${f4(r)}:formant=preserved:pitchq=quality:transients=smooth`);
    return out;
  }
  // fallback: pitch and formant move together by the pitch factor; atempo restores the speed
  const k = near(P) ? F : P;
  const out: string[] = [];
  if (!near(k)) out.push(`asetrate=${Math.round(SAMPLE_RATE * k)}`, `aresample=${SAMPLE_RATE}`);
  let tempo = R / k;
  // atempo takes 0.5..100 per stage
  while (tempo < 0.5) { out.push("atempo=0.5"); tempo /= 0.5; }
  if (!near(tempo)) out.push(`atempo=${f4(tempo)}`);
  return out;
}

/** Colour from the timbre: breath, nasal, rasp, elder shake. */
export function colourFilters(t: Timbre): string[] {
  const out: string[] = [];
  if (t.breath) out.push(`equalizer=f=5000:t=q:w=1:g=${f4(t.breath)}`);
  if (t.nasal) out.push(`equalizer=f=1100:t=q:w=1.4:g=${f4(t.nasal)}`);
  if (t.rasp) out.push(`aexciter=amount=${f4(0.6 * t.rasp)}:drive=${f4(4 + t.rasp)}:freq=2500`);
  if (t.tremolo) out.push(`tremolo=f=5:d=${f4(t.tremolo)}`, `vibrato=f=5.5:d=${f4(Math.min(0.08, t.tremolo * 0.4))}`);
  return out;
}

export type BuiltGraph = {
  graph: string;
  timbre: Timbre;
  effects: string[];
  /** output length = input length × lengthFactor + tailSec (exact when durSec was given) */
  lengthFactor: number;
  tailSec: number;
};

/**
 * One filter_complex graph: [0:a] → normalise → timbre core → colour → effects in order → limiter → [out].
 * Output length is the input length divided by the effective rate (no effect pads or trims).
 */
export function buildGraph(timbre: Timbre, effectIds: readonly string[], opts: { durSec?: number; rubberband?: boolean } = {}): BuiltGraph {
  const effects = readEffects([...effectIds]);
  const { timbre: t } = effectiveTimbre(cleanTimbre(timbre, effects.some((e) => EFFECTS[e]?.creature)), effects);
  const rubberband = opts.rubberband !== false;
  const segs: string[] = [];
  let cur = "s0", k = 0;
  const linear = (filters: string[]) => {
    if (!filters.length) return;
    const next = `s${++k}`;
    segs.push(`[${cur}]${filters.join(",")}[${next}]`);
    cur = next;
  };
  segs.push(`[0:a]aresample=${SAMPLE_RATE},aformat=sample_fmts=fltp:channel_layouts=mono[s0]`);
  linear([...coreFilters(t, rubberband), ...colourFilters(t)]);
  const durOut = Math.max(0.05, (opts.durSec ?? 2) / t.rate);
  for (const id of effects) {
    const e = EFFECTS[id];
    if (e.chain) linear([e.chain]);
    if (e.complex) {
      const next = `s${++k}`;
      segs.push(e.complex(cur, next, { k, durSec: durOut, rubberband }));
      cur = next;
    }
  }
  // Exact length: the words at the new rate plus the longest echo tail, padded or cut (with a short fade) to it, so
  // scene timing and lip-sync can trust the duration. Without a known input length, the graph leaves length alone.
  const tailSec = Math.max(0, ...effects.map((id) => EFFECTS[id]?.tail ?? 0));
  const fit: string[] = [];
  if (opts.durSec && opts.durSec > 0) {
    const X = durOut + tailSec;
    fit.push(`apad=whole_dur=${X.toFixed(3)}`, `atrim=end=${X.toFixed(3)}`);
    if (tailSec > 0) fit.push(`afade=t=out:st=${Math.max(0, X - Math.min(0.12, tailSec)).toFixed(3)}:d=${Math.min(0.12, tailSec).toFixed(3)}`);
  }
  segs.push(`[${cur}]${[...fit, "alimiter=limit=0.95:level=false", `aformat=sample_fmts=s16:sample_rates=${SAMPLE_RATE}:channel_layouts=mono`].join(",")}[out]`);
  return { graph: segs.join(";"), timbre: t, effects, lengthFactor: 1 / t.rate, tailSec: opts.durSec && opts.durSec > 0 ? tailSec : 0 };
}

/** A low anchor for the listener test (12 §5.3): the base pushed by `st` semitones WITHOUT formant preservation. */
export function lowAnchorGraph(st: number): string {
  const k = 2 ** (st / 12);
  return `[0:a]aresample=${SAMPLE_RATE},asetrate=${Math.round(SAMPLE_RATE * k)},aresample=${SAMPLE_RATE},atempo=${f4(1 / k)},aformat=sample_fmts=s16:sample_rates=${SAMPLE_RATE}:channel_layouts=mono[out]`;
}
