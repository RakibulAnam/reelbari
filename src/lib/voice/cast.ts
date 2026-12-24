/**
 * Casting voices so no two people sound alike (MASTER §2.8 V6 v3.1, 12 §1.3, 10 V1/V6/V12).
 *
 * The distinctness rule: two speakers in one reel must differ by BASE voice (as actually heard, after dormant
 * suppliers fall back to their stand-ins), or, on the same base, by ALL of formant ≥ 6%, pitch ≥ 2 semitones and
 * rate ≥ 8% together. Pitch alone sounds like the same man a bit higher (12 §1.4). Listener test B sets the final
 * numbers, so they live in DISTINCT.
 *
 * castVoices() gives every cast member a preset, a heard base and a timbre variant. Canon and explicit presets go
 * first (V12: a series voice never moves); then the narrator; then everyone else in order. Each person tries their
 * preset's bases and three timbre variants (centre, up, down) until they are distinct from everyone already cast.
 * With only Edge on, that still gives six distinct men: 2 male bases × 3 variants. Beyond that, a minor part is
 * flagged for the narrator to carry in reported speech (V6) and gets the least-clashing voice.
 *
 * Pure and deterministic: the same cast always gets the same voices.
 */
import { BASE_VOICES, NEUTRAL, VOICE_PRESETS, getPreset, presetBases, presetFor, readPresetId, type SupplierId, type Timbre, type VoiceLang, type VoicePreset } from "./presets";
import { LIMITS, cleanTimbre, readEffects } from "./chains";
import { supplierOrder } from "./config";

export const DISTINCT = { formant: 0.06, pitchSt: 2, rate: 0.08, maxSpeakers: 6 } as const;

/**
 * Variant offsets tried on a base, in order. Each step moves pitch, formant and rate TOGETHER along one diagonal
 * (half a V6 step per unit), so voices on one base line up and pack as tightly as the rule allows. Variant 0 is the
 * preset as designed; 1 and 2 are a full V6 step up and down; then half steps, then further out. A canon voice keeps
 * its variant number for ever (V12).
 */
export const VARIANT_STEPS: readonly number[] = [0, 2, -2, 1, -1, 3, -3, 4, -4];
const HALF = { pitchSt: DISTINCT.pitchSt / 2, formant: DISTINCT.formant / 2, rate: DISTINCT.rate / 2 };
export const VARIANTS: readonly Timbre[] = VARIANT_STEPS.map((k) => ({ pitchSt: k * HALF.pitchSt, formant: k * HALF.formant, rate: 1 + k * HALF.rate }));
/** cast voices stay inside a natural speaking pace (chains alone may go wider) */
const CAST_RATE = [0.84, 1.2] as const;

export type CastVoice = {
  /** cast member id ("narrator" for the narrator) */
  id: string;
  preset: string;
  /** the base asked for by the preset */
  wantedBase: string;
  /** the base that will be heard with the active suppliers */
  base: string;
  /** which supplier and voice name renders it */
  supplier: SupplierId;
  supplierVoice: string;
  variant: number;
  /** preset timbre + variant, clamped */
  timbre: Timbre;
  /** effect chains always on for this person (preset effects + the cast record's `timbre` if it names one) */
  effects: string[];
  /** set when no distinct voice was left: the id it clashes with */
  clash?: string;
  /** set when the director should let the narrator carry this part (V6) */
  absorb?: "narrator";
};

export type CastInput = {
  id: string;
  /** a preset id or alias the director wrote (cast record `voice`) */
  voice?: unknown;
  /** an effect id always on (cast record `timbre`: "old", "ghost_f") or a variant "v0".."v2" */
  timbre?: unknown;
  gender?: unknown;
  age?: unknown;
  role?: unknown;
  locale?: unknown;
  /** from series canon: this voice is locked (V12), cast it first and never move it */
  canon?: unknown;
  /**
   * the person's composed look (src/remotion/character/look LookRecord, or just its `voice` part: { preset, gender,
   * age }). When present, look and voice agree: its gender and age fill in what the member lacks, its preset is used
   * when none was named, and a named preset of the other gender or a grown-up preset on a child is replaced.
   */
  look?: unknown;
};

/** The look's voice facts, read leniently from a LookRecord or its `voice` part. */
function lookVoice(look: unknown): { preset?: string; gender?: "male" | "female"; age?: string } | null {
  if (!look || typeof look !== "object") return null;
  const o = look as Record<string, unknown>;
  const v = (o.voice && typeof o.voice === "object" ? o.voice : o) as Record<string, unknown>;
  const gender = v.gender === "male" || v.gender === "female" ? v.gender : o.gender === "male" || o.gender === "female" ? (o.gender as "male" | "female") : undefined;
  const age = typeof v.age === "string" ? v.age : typeof o.age === "string" ? (o.age === "middle" ? "adult" : (o.age as string)) : undefined;
  return { preset: readPresetId(v.preset), gender, age };
}

/** The base that will really be heard: the first active supplier offering it, else its stand-in (recursively). */
export function resolveBase(baseId: string, active: readonly SupplierId[] = supplierOrder()): { base: string; supplier: SupplierId; voice: string } | null {
  const seen = new Set<string>();
  let id: string | undefined = baseId;
  while (id && !seen.has(id)) {
    seen.add(id);
    const b: (typeof BASE_VOICES)[string] | undefined = BASE_VOICES[id];
    if (!b) return null;
    for (const s of active) {
      const v = b.supply[s];
      if (v) return { base: id, supplier: s, voice: v };
      // a designed-voice supplier can voice any base from its description
      if (s === "gemini") return { base: id, supplier: s, voice: `design:${id}` };
    }
    id = b.standIn;
  }
  return null;
}

const rateGap = (a: number, b: number) => Math.max(a, b) / Math.max(1e-6, Math.min(a, b)) - 1;
const EPS = 1e-6;

/** Whether two voices are heard as different people, and why not. */
export function distinct(a: Pick<CastVoice, "base" | "timbre">, b: Pick<CastVoice, "base" | "timbre">): { ok: boolean; reason: string } {
  if (a.base !== b.base) return { ok: true, reason: "different base voice" };
  const df = Math.abs(a.timbre.formant - b.timbre.formant), dp = Math.abs(a.timbre.pitchSt - b.timbre.pitchSt), dr = rateGap(a.timbre.rate, b.timbre.rate);
  const miss: string[] = [];
  if (df < DISTINCT.formant - EPS) miss.push(`formant ${(df * 100).toFixed(1)}% < ${DISTINCT.formant * 100}%`);
  if (dp < DISTINCT.pitchSt - EPS) miss.push(`pitch ${dp.toFixed(2)} st < ${DISTINCT.pitchSt}`);
  if (dr < DISTINCT.rate - EPS) miss.push(`rate ${(dr * 100).toFixed(1)}% < ${DISTINCT.rate * 100}%`);
  return miss.length ? { ok: false, reason: `same base ${a.base}: ${miss.join(", ")}` } : { ok: true, reason: "same base, chain far enough apart" };
}

/** How far apart two voices are (for the least-bad pick when nothing distinct is left). */
function gap(a: Pick<CastVoice, "base" | "timbre">, b: Pick<CastVoice, "base" | "timbre">): number {
  if (a.base !== b.base) return 10;
  return Math.min(Math.abs(a.timbre.formant - b.timbre.formant) / DISTINCT.formant, Math.abs(a.timbre.pitchSt - b.timbre.pitchSt) / DISTINCT.pitchSt, rateGap(a.timbre.rate, b.timbre.rate) / DISTINCT.rate);
}

const addTimbre = (p: Timbre, v: Timbre): Timbre => cleanTimbre({ ...p, pitchSt: p.pitchSt + v.pitchSt, formant: p.formant + v.formant, rate: p.rate * v.rate });
/** a variant is usable only if clamping did not squash it (else two variants could collapse onto one voice) */
const fits = (p: Timbre, v: Timbre, t: Timbre) => Math.abs(p.pitchSt + v.pitchSt - t.pitchSt) < 1e-6 && Math.abs(p.formant + v.formant - t.formant) < 1e-6 && t.rate >= CAST_RATE[0] - 1e-6 && t.rate <= CAST_RATE[1] + 1e-6;

function memberEffects(presetId: string, timbre: unknown): { effects: string[]; variant?: number } {
  const effects = [...(VOICE_PRESETS[presetId]?.effects ?? [])];
  if (typeof timbre === "string") {
    const t = timbre.trim().toLowerCase();
    const m = /^v([0-8])$/.exec(t);
    if (m) return { effects, variant: Number(m[1]) };
    const age = VOICE_PRESETS[presetId]?.age;
    // "old" on a grandfather or "child" on a boy would age or shrink them twice
    for (const id of readEffects(t)) if (!effects.includes(id) && !(id === "old" && age === "old") && !(id === "child" && age === "child")) effects.push(id);
  }
  return { effects };
}

/** the most an English grown-up's voice is raised or lowered, in half-tones: more sounds like a machine */
const EN_PITCH = 1.5;
/** A preset's timbre on an English voice: inside that limit, and a real child's voice stays as it is. */
const enTimbre = (p: VoicePreset, b?: (typeof BASE_VOICES)[string]): Timbre => (b?.child ? { ...p.timbre, pitchSt: p.gender === "male" ? -1 : 0, formant: 0, rate: Math.min(1.04, p.timbre.rate) } : p.age === "child" ? p.timbre : { ...p.timbre, pitchSt: Math.max(-EN_PITCH, Math.min(EN_PITCH, p.timbre.pitchSt)) });
const heardHz = (v: Pick<CastVoice, "base" | "timbre">): number => (BASE_VOICES[v.base]?.hz ?? (BASE_VOICES[v.base]?.gender === "female" ? 195 : 130)) * 2 ** (v.timbre.pitchSt / 12);

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/**
 * Gives every cast member a distinct voice. Lenient: junk members are skipped, unknown presets fall back by
 * gender/age/role, duplicates keep their first entry. Returns the voices by id plus plain-English notes.
 */
export function castVoices(members: readonly CastInput[] | unknown, opts: { lang?: VoiceLang; suppliers?: readonly SupplierId[]; /** the story's country (lib/world): British people sound British where there are voices for it */ country?: string } = {}): { voices: Record<string, CastVoice>; notes: string[] } {
  const lang: VoiceLang = opts.lang === "en" ? "en" : "bn";
  const active = opts.suppliers?.length ? [...opts.suppliers] : supplierOrder();
  const list = (Array.isArray(members) ? members : []).filter((m): m is CastInput => !!m && typeof m === "object" && typeof (m as CastInput).id === "string" && !!(m as CastInput).id.trim());
  const seen = new Set<string>();
  const uniq = list.filter((m) => { const k = m.id.trim().toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
  const en = lang === "en", home = opts.country === "gb" ? "en-GB" : opts.country === "in" ? "en-IN" : "en-US";
  // canon first, then explicit presets, then the narrator, then the rest in the order given
  const rank = (m: CastInput) => (m.canon ? 0 : readPresetId(m.voice) ? 1 : str(m.role).toLowerCase() === "narrator" || m.id.toLowerCase() === "narrator" ? 2 : 3);
  const ordered = uniq.map((m, i) => ({ m, i })).sort((a, b) => rank(a.m) - rank(b.m) || a.i - b.i).map((x) => x.m);

  // 1. every member's options, best first: preset bases in order (each heard base once), variants nearest first
  type Member = { id: string; preset: VoicePreset; options: CastVoice[] };
  const notes: string[] = [];
  const people: Member[] = ordered.map((m0) => {
    // a composed look settles gender and age; a preset that contradicts it is dropped (never a man's voice on a girl)
    const lv = lookVoice(m0.look);
    let m = m0;
    if (lv) {
      const gender = m0.gender ?? lv.gender, age = m0.age ?? lv.age;
      const asked = readPresetId(m0.voice);
      const meta = asked ? VOICE_PRESETS[asked] : undefined;
      const wrong = !!meta && !m0.canon && meta.role === "character" && ((gender && meta.gender !== gender) || ((age === "child") !== (meta.age === "child")));
      if (wrong) notes.push(`${m0.id}: preset ${asked} does not match the look (${gender ?? "?"}, ${age ?? "?"}); used the look's voice`);
      m = { ...m0, gender, age, voice: !asked || wrong ? lv.preset ?? undefined : m0.voice };
    }
    const id = m.id.trim().toLowerCase();
    const role = id === "narrator" ? "narrator" : m.role;
    const presetId = readPresetId(m.voice) ?? presetFor({ gender: m.gender, age: m.age, role, locale: m.locale });
    const preset = getPreset(presetId, { gender: m.gender, age: m.age });
    if (m.voice !== undefined && m.voice !== null && m.voice !== "" && !readPresetId(m.voice)) notes.push(`${id}: unknown voice preset "${String(m.voice).slice(0, 32)}", used ${preset.id}`);
    const { effects, variant: forced } = memberEffects(preset.id, m.timbre);
    const variants = forced !== undefined ? [forced] : VARIANTS.map((_, i) => i);
    // every base this preset may use, then any base of the same gender and language as a last resort
    const extra = Object.values(BASE_VOICES).filter((x) => x.gender === preset.gender && x.lang === lang).map((x) => x.id);
    const bases = [...presetBases(preset, lang), ...extra].filter((x, i, l) => l.indexOf(x) === i);
    // children may not fall back to a male base (chipmunk rule)
    const fit = preset.age === "child" ? bases.filter((x) => BASE_VOICES[x]?.gender === "female") : bases.filter((x) => !BASE_VOICES[x]?.child);
    // English: the voices of the story's own country first (a child's own voice stays first for a child)
    const near = (x: string) => (BASE_VOICES[x]?.child ? 0 : BASE_VOICES[x]?.locale === home ? 1 : 2), allowed = en ? fit.map((x, i) => ({ x, i })).sort((a, b) => near(a.x) - near(b.x) || a.i - b.i).map((q) => q.x) : fit;
    const options: CastVoice[] = [];
    const heard = new Set<string>();
    for (const wanted of allowed) {
      const r = resolveBase(wanted, active);
      if (!r || heard.has(r.base)) continue;
      heard.add(r.base);
      for (const vi of variants) {
        const own = en ? enTimbre(preset, BASE_VOICES[r.base]) : preset.timbre, off = VARIANTS[vi] ?? NEUTRAL, timbre = addTimbre(own, off);
        if (vi !== 0 && forced === undefined && (!fits(own, off, timbre) || (en && preset.age !== "child" && Math.abs(timbre.pitchSt) > EN_PITCH + EPS))) continue;
        options.push({ id, preset: preset.id, wantedBase: wanted, base: r.base, supplier: r.supplier, supplierVoice: r.voice, variant: vi, timbre, effects });
      }
    }
    // a canon voice never moves (V12): only its first option counts
    return { id, preset, options: m.canon && options.length ? options.slice(0, 1) : options };
  });

  // 2. a bounded branch-and-bound search for the fully distinct cast that stays closest to what was asked:
  //    cost = how far each voice moved from its preset (half-steps) + 2 per fallback base; the narrator, heard most,
  //    counts double. Bounded so a huge cast never stalls; then the best found so far wins.
  const costOf = (p: Member, o: CastVoice) => {
    const baseRank = [...new Set(p.options.map((x) => x.base))].indexOf(o.base);
    const k = VARIANT_STEPS[o.variant] ?? 0;
    // moving against age reads wrong (a father brighter than his son): older voices pay double to go up, younger to go down
    const older = p.preset.age === "old" || p.preset.age === "adult", against = (older && k > 0) || (!older && k < 0);
    return (Math.abs(k) * (against ? 2 : 1) + (en ? 0.3 : 2) * Math.max(0, baseRank)) * (p.preset.role === "character" ? 1 : 2);
  };
  // English has a voice for everybody: two people on one voice only when there is no other, least of all with the
  // narrator; and nobody old speaks higher than a grown-up of their sex
  const pairCost = (i: number, o: CastVoice): number => {
    if (!en) return 0; let c = 0;
    pick.forEach((q, j) => {
      const a = people[i].preset, b = people[j].preset;
      if (q.base === o.base) c += a.role !== "character" || b.role !== "character" ? 12 : 6;
      if (a.gender === b.gender && a.role === "character" && b.role === "character") { const [old, grown] = a.age === "old" && b.age === "adult" ? [o, q] : b.age === "old" && a.age === "adult" ? [q, o] : []; if (old && grown && heardHz(old) > heardHz(grown)) c += 5; }
    });
    return c;
  };
  const ranks = people.map((p) => (en ? new Map(p.options.map((o) => [o, costOf(p, o)])) : new Map<CastVoice, number>()));
  if (en) people.forEach((p, i) => { p.options = p.options.slice().sort((a, b) => ranks[i].get(a)! - ranks[i].get(b)!); });
  let budget = 60_000, bestCost = Infinity;
  let bestPick: CastVoice[] | null = null;
  const pick: CastVoice[] = [];
  const solve = (i: number, cost: number) => {
    if (cost >= bestCost || budget-- <= 0) return;
    if (i === people.length) { bestCost = cost; bestPick = [...pick]; return; }
    for (const o of people[i].options) {
      if (pick.some((c) => !distinct(c, o).ok)) continue;
      const more = (en ? ranks[i].get(o)! : costOf(people[i], o)) + pairCost(i, o);
      pick.push(o);
      solve(i + 1, cost + more);
      pick.pop();
    }
  };
  solve(0, 0);
  let chosen: CastVoice[] | null = bestPick;

  // 3. no full solution: greedy, giving whoever does not fit the least-clashing voice and flagging them (V6)
  if (!chosen) {
    chosen = [];
    for (const p of people) {
      let best: { v: CastVoice; gap: number } | null = null, got: CastVoice | null = null;
      for (const o of p.options) {
        const clash = chosen.find((c) => !distinct(c, o).ok);
        if (!clash) { got = o; break; }
        const g = Math.min(...chosen.map((c) => gap(c, o)));
        if (!best || g > best.gap) best = { v: { ...o, clash: clash.id }, gap: g };
      }
      if (!got && best) {
        got = { ...best.v, ...(p.preset.role === "character" ? { absorb: "narrator" as const } : {}) };
        notes.push(`${p.id}: no distinct ${p.preset.gender} voice left (sounds like ${best.v.clash}); ${p.preset.role === "character" ? "let the narrator carry this part in reported speech" : "kept, but listeners may confuse them"}`);
      }
      if (!got) {
        // nothing resolvable at all (no suppliers): still return something renderable
        const fb = resolveBase(p.preset.gender === "female" ? "bn_bd_f" : "bn_bd_m", ["edge"])!;
        got = { id: p.id, preset: p.preset.id, wantedBase: fb.base, base: fb.base, supplier: fb.supplier, supplierVoice: fb.voice, variant: 0, timbre: p.preset.timbre, effects: [...(p.preset.effects ?? [])] };
        notes.push(`${p.id}: no supplier offers this voice; used Edge ${fb.voice}`);
      }
      chosen.push(got);
    }
  }

  const voices: Record<string, CastVoice> = {};
  const genderCount = { male: 0, female: 0 };
  for (const [i, v] of chosen.entries()) {
    const p = people[i];
    if (v.wantedBase !== presetBases(p.preset, lang)[0] || v.variant !== 0) notes.push(`${p.id}: ${p.preset.id} on ${v.base}${v.base !== v.wantedBase ? ` (stand-in for ${v.wantedBase})` : ""}, variant ${v.variant}`);
    voices[p.id] = v;
    if (p.preset.role === "character" && BASE_VOICES[v.base]?.gender === p.preset.gender) genderCount[p.preset.gender]++;
  }
  for (const g of ["male", "female"] as const) if (genderCount[g] > DISTINCT.maxSpeakers) notes.push(`${genderCount[g]} ${g} speakers: V6 allows at most ${DISTINCT.maxSpeakers}; cut to fewer speaking parts`);
  return { voices, notes };
}

/** Every pair that breaks the rule (for validators and the check script). */
export function clashes(voices: Record<string, CastVoice> | readonly CastVoice[]): { a: string; b: string; reason: string }[] {
  const list = Array.isArray(voices) ? voices : Object.values(voices);
  const out: { a: string; b: string; reason: string }[] = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const d = distinct(list[i], list[j]);
    if (!d.ok) out.push({ a: list[i].id, b: list[j].id, reason: d.reason });
  }
  return out;
}

/** The voice of one preset on its own (a preview, or a line whose speaker was not cast). */
export function soloVoice(presetOrAlias: unknown, opts: { lang?: VoiceLang; suppliers?: readonly SupplierId[]; id?: string; country?: string } = {}): CastVoice {
  return castVoices([{ id: opts.id ?? "solo", voice: readPresetId(presetOrAlias) ?? "young_woman" }], opts).voices[(opts.id ?? "solo").toLowerCase()];
}

/** Supplier-independent check: does LIMITS still hold for a timbre (used by tests). */
export const withinHumanLimits = (t: Timbre) => Math.abs(t.pitchSt) <= LIMITS.human.pitchSt + EPS && Math.abs(t.formant) <= LIMITS.human.formant + EPS;
