import type { FpCard, FpKey, FpPropSpec, FpResult, FpScene } from "./types";

/**
 * TUTORIAL STEP SETS (A19 step sets; MASTER §1.7.9 "step sets only for tutorial-format tasks", N20): a recipe, craft
 * or how-to reel as ordered steps. Each step is a numbered card, then the viewer's hands doing it (first person),
 * landing on a drawn state; the reel ends on a result shot (a push-in and a "done!" badge).
 *
 * A tutorial is data: its props (appearing at a step), and per step the words (Bangla and English) and the hand
 * keys with durations in SECONDS. `planTutorial` lays the steps on one clock and returns an ordinary `FpScene`, so
 * the same planner, solver and layer play it. Give `sec` to fit a reel length (the doing stretches or squeezes,
 * the cards and the result shot keep their length).
 */

export type Words = { bn: string; en: string };
export type TutorialKey = Omit<FpKey, "t" | "d"> & { d: number };
export type TutorialStep = { text: Words; keys: TutorialKey[]; cloth?: { action: string; on?: string; cover?: string; d: number }[] };
export type TutorialDef = {
  id: string; title: Words;
  surface: NonNullable<FpScene["surface"]>;
  /** props, each shown from the step `step` (0-based; default from the start) */
  props: (FpPropSpec & { step?: number })[];
  steps: TutorialStep[];
  result: { on: string; text: Words };
  /** dressing tutorials refuse a child's POV */
  adultOnly?: boolean;
};

const W = (bn: string, en: string): Words => ({ bn, en });

/** The built-in step sets: Bangla first (making cha, a paper boat, tying a lungi). */
export const TUTORIALS: Record<string, TutorialDef> = {
  cha: {
    id: "cha", title: W("দুধ-চা বানানো", "Making milk tea"), surface: "table",
    props: [
      { id: "pot", kind: "hari", x: 520, y: 1260, scale: 1.05 },
      { id: "kettle", kind: "kettle", x: 860, y: 1080, state: { level: 0.85, liquid: "water", wet: 1 } },
      { id: "spoon", kind: "spoon", x: 830, y: 1560, state: { liquid: "leaves" } },
      { id: "milk", kind: "jug", x: 220, y: 1120, state: { level: 0.8, liquid: "milk" } },
      { id: "cup", kind: "cup", x: 250, y: 1540, step: 4 },
    ],
    steps: [
      { text: W("হাঁড়িতে পানি ঢালো", "Pour water in the pot"), keys: [{ verb: "pour", hand: "R", with: "kettle", on: "pot", d: 2.4 }] },
      { text: W("চা-পাতা দাও", "Add tea leaves"), keys: [{ verb: "pour", hand: "R", with: "spoon", on: "pot", d: 1.8 }] },
      { text: W("দুধ মেশাও", "Add the milk"), keys: [{ verb: "pour", hand: "L", with: "milk", on: "pot", d: 2.2 }] },
      { text: W("ফুটিয়ে নাড়ো", "Boil and stir"), keys: [{ verb: "stir", hand: "R", with: "spoon", on: "pot", d: 2.2, n: 3 }] },
      { text: W("কাপে ঢালো", "Pour into the cup"), keys: [{ verb: "pour", hand: "R", with: "pot", on: "cup", d: 2.4 }] },
    ],
    result: { on: "cup", text: W("চা তৈরি!", "Cha is ready!") },
  },
  paper_boat: {
    id: "paper_boat", title: W("কাগজের নৌকা", "A paper boat"), surface: "table",
    props: [{ id: "paper", kind: "paper", x: 540, y: 1420, scale: 1.15 }],
    steps: [
      { text: W("মাঝখান থেকে ভাঁজ", "Fold it in half"), keys: [{ verb: "fold", hand: "both", on: "paper", d: 1.4 }] },
      { text: W("দুই কোণ নামাও", "Fold the corners down"), keys: [{ verb: "fold", hand: "both", on: "paper", d: 1.4 }] },
      { text: W("নিচের পাড় তোলো", "Fold the strips up"), keys: [{ verb: "fold", hand: "both", on: "paper", d: 1.4 }] },
      { text: W("খুলে চারকোনা করো", "Open into a square"), keys: [{ verb: "fold", hand: "both", on: "paper", d: 1.4 }] },
      { text: W("আবার ত্রিভুজ", "Fold up a triangle"), keys: [{ verb: "fold", hand: "both", on: "paper", d: 1.4 }] },
      { text: W("দুই পাশ টানো", "Pull the sides out"), keys: [{ verb: "fold", hand: "both", on: "paper", d: 1.4 }] },
    ],
    result: { on: "paper", text: W("নৌকা তৈরি!", "Boat ready!") },
  },
  lungi: {
    id: "lungi", title: W("লুঙ্গি বাঁধা", "Tying a lungi"), surface: "lap", adultOnly: true,
    props: [{ id: "lungi", kind: "lungi" }],
    steps: [
      { text: W("এক পাশ অন্য পাশে আনো", "Wrap one side across"), keys: [{ verb: "fold", hand: "both", on: "lungi", d: 1.6 }] },
      { text: W("কোমরে প্যাঁচ দাও", "Twist at the waist"), keys: [{ verb: "tie", hand: "both", on: "lungi", d: 2.2, n: 2 }] },
      { text: W("গিঁট গুঁজে দাও", "Tuck the knot in"), keys: [{ verb: "press", hand: "R", on: "lungi.waist", d: 1.0 }] },
    ],
    result: { on: "lungi", text: W("লুঙ্গি বাঁধা হলো!", "All tied!") },
  },
};

export const TUTORIAL_IDS = Object.keys(TUTORIALS);

const CARD = 1.0, GAP = 0.15, HOLD = 0.35, RESULT = 1.8;
const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);

/** The plain length of a tutorial (cards + doing + result) before any fitting. */
export function tutorialLength(def: TutorialDef): number {
  return def.steps.reduce((s, st) => s + CARD + st.keys.reduce((a, k) => a + Math.max(0.3, fin(k.d, 1)) + GAP, 0) + HOLD, 0) + RESULT;
}

/**
 * A tutorial (a built-in id or a definition) as one first-person scene. Lenient: an unknown id is the cha
 * tutorial, empty steps are skipped, a dressing tutorial for a child POV comes back with no steps and a note.
 */
export function planTutorial(which: string | TutorialDef, opts: { sec?: number; seed?: number; lang?: "bn" | "en"; look?: FpScene["look"]; povAge?: string; part?: { i: number; n: number } } = {}): FpScene & { notes: string[]; title: string } {
  const def = typeof which === "string" ? TUTORIALS[which] ?? TUTORIALS.cha : which;
  const lang = opts.lang === "en" ? "en" : "bn";
  const notes: string[] = [];
  if (typeof which === "string" && !TUTORIALS[which]) notes.push(`no tutorial "${which}"; made cha instead`);
  const all = (Array.isArray(def?.steps) ? def.steps : []).filter((s) => s && Array.isArray(s.keys) && s.keys.length).slice(0, 10);
  // a tutorial told over several shots: each shot plays its own share of the steps (shot 1 of 2: steps 1-2, shot 2:
  // steps 3-5 and the result), so the reel never starts the recipe again. One shot (the default) plays them all.
  const pn = opts.part && Number.isFinite(opts.part.n) ? Math.max(1, Math.min(all.length || 1, Math.floor(opts.part.n))) : 1;
  const pi = opts.part && Number.isFinite(opts.part.i) ? Math.max(0, Math.min(pn - 1, Math.floor(opts.part.i))) : 0;
  const first = Math.floor((pi * all.length) / pn), last = Math.floor(((pi + 1) * all.length) / pn);
  const steps = all.slice(first, last);
  const ends = pi === pn - 1;
  if (def?.adultOnly && String(opts.povAge ?? "").toLowerCase() === "child") {
    notes.push(`${def.id} is dressing: never for a child's POV`);
    return { sec: 2, seed: opts.seed, props: [], keys: [], lang, notes, title: def.title[lang] };
  }
  const natural = tutorialLength({ ...def, steps });
  const fixed = steps.length * (CARD + HOLD) + (ends ? RESULT : 0);
  const doing = Math.max(0.1, natural - fixed);
  // fit a reel length by stretching the doing only (never below half or above twice its own pace)
  const k = opts.sec && Number.isFinite(opts.sec) ? Math.max(0.5, Math.min(2, (opts.sec - fixed) / doing)) : 1;
  const total = fixed + doing * k;
  const keys: FpKey[] = [], cards: FpCard[] = [], results: FpResult[] = [];
  const stepStart: number[] = [];
  let t = 0;
  steps.forEach((st, i) => {
    stepStart.push(t);
    cards.push({ t0: t / total, t1: (t + CARD) / total, n: first + i + 1, of: all.length, text: st.text[lang] });
    t += CARD;
    for (const key of st.keys) {
      const d = Math.max(0.3, fin(key.d, 1)) * k;
      keys.push({ ...key, t: t / total, d: d / total });
      t += d + GAP * k;
    }
    t += HOLD;
  });
  if (ends) results.push({ t0: t / total, t1: 1, on: def.result.on, text: def.result.text[lang] });
  // a prop arrives at its step: in this share of the steps, at that step's start; one from a later share is not shown yet
  const props: FpPropSpec[] = (def.props ?? []).filter(({ step }) => !step || step < last || ends).map(({ step, ...p }) => {
    const j = (step ?? 0) - first;
    return { ...p, from: step && j > 0 && stepStart[j] !== undefined ? stepStart[j] / total : 0 };
  });
  return { sec: total, seed: opts.seed, surface: def.surface, props, keys, cards, results, look: opts.look, lang, povAge: opts.povAge, notes, title: def.title[lang] };
}
