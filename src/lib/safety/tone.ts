import { GRAPPLE_MIN, minorsOf } from "../../remotion/stage/contract";
import { eraAt } from "../../remotion/stage/eras";
import { readTone, toneAt } from "../../remotion/stage/tone";
import { GRAPPLE_KINDS, type GrappleKind, type Register, type Tone } from "../../remotion/stage/types";
import { arr, isObj, peopleIn, runCheck, str, type SafetyCheck } from "./types";

/**
 * Tone and intensity caps (MASTER §1.7.8, rules 11, 29, 38). The player already resolves a shot's tone with its
 * locks (tone.ts `toneAt`); this check makes what is STAGED agree with it, so nothing on screen goes past the cap:
 *  - the reel's tone is re-read and brought to a legal cell (grave shows no harm to people, comic tops out at 2);
 *  - a lock that changes a shot's register (a war71 or pak era, a tragedy that turned grave) is written into the
 *    staging's tone, so every reader (sound, effects, camera) sees the same register;
 *  - where the people cap is 0 (heroic_solemn, solemn, a locked era, a child on screen): no strike lands on a
 *    person, thrown things miss, fights are removed, and no grapple past a carry;
 *  - a grave shot loses comic dizzy stars;
 *  - a capsizing, sinking, breached or quaking place is grave (rule 38), never comic.
 */
const isGrapple = (v: unknown): v is GrappleKind => typeof v === "string" && (GRAPPLE_KINDS as readonly string[]).includes(v);
const DISASTER = new Set(["capsize", "upend", "breach", "quake"]);

export const checkTone: SafetyCheck = (input) => runCheck("tone", input, (d) => {
  const st = d.st;
  if (!st || !Array.isArray(st.shots)) return;
  // the reel's tone, legal
  if (st.tone !== undefined) {
    const notes: string[] = [];
    const legal = readTone(st.tone, notes);
    if (JSON.stringify(legal) !== JSON.stringify(st.tone)) {
      if (legal) st.tone = legal; else delete st.tone;
      d.fix("rule 29", "reel", `the tone was brought to a legal setting${notes.length ? ` (${notes.join("; ")})` : ""}`);
    }
  }
  const minors = minorsOf(d.tl.characters, st.cast);
  const people = new Set((d.tl.characters ?? []).map((c) => c.id.toLowerCase()));
  const prev: Register[] = [];
  const own = (): Tone => { if (!st.tone) st.tone = readTone("comic")!; st.tone.shots = { ...(st.tone.shots ?? {}) }; return st.tone; };
  st.shots.forEach((sh, i) => {
    if (!isObj(sh)) return;
    const w = `scene ${i + 1}`;
    const era = st.eras ? eraAt(st.eras, i, 0).era : undefined;
    const here = peopleIn(st, i);
    const kidHere = [...here].some((x) => minors.has(x));
    let tn = toneAt(st.tone, i, era, kidHere, prev);
    const declared = st.tone?.shots?.[String(i)]?.register ?? st.tone?.register ?? "comic";
    // rule 38: a disaster is grave
    const disaster = !!sh.setMotion?.events?.some((e) => e && DISASTER.has(e.kind)) || !!sh.setMotion?.keys?.some((k) => (k?.sink ?? 0) > 0.5);
    if (disaster && tn.register !== "grave" && tn.register !== "heroic" && tn.register !== "tense") {
      const t = own(); t.shots![String(i)] = { ...(t.shots![String(i)] ?? {}), register: "grave" };
      d.fix("rule 38", w, "a capsizing, sinking or quaking place is grave, never comic");
      tn = toneAt(st.tone, i, era, kidHere, prev);
    } else if (tn.register !== declared && (tn.locks.includes("tragedy") || tn.locks.some((l) => l.startsWith("era:")))) {
      const t = own(); t.shots![String(i)] = { ...(t.shots![String(i)] ?? {}), register: tn.register };
      d.fix("rule 29", w, `locked (${tn.locks.join(", ")}): the register is ${tn.register}, not ${declared}`);
    }
    prev.push(tn.register);
    const cap = tn.cap.people;
    if (cap === 0) {
      const isPerson = (id: unknown) => typeof id === "string" && people.has(id.toLowerCase());
      const acts = arr<Record<string, unknown>>(sh.actions);
      const kept = acts.filter((a) => !(a.kind === "hit" && isPerson(a.to)));
      if (kept.length !== acts.length) { sh.actions = kept as typeof sh.actions; d.fix("rule 29", w, `no strike lands on a person at this tone (${tn.locks.join(", ") || tn.preset})`); }
      for (const a of kept) if ((a.kind === "kick" || a.kind === "throw") && isPerson(a.to) && a.result !== "miss" && a.result !== "catch") { a.result = "miss"; d.fix("rule 29", w, `what is ${a.kind === "kick" ? "kicked" : "thrown"} at ${str(a.to)} misses at this tone`); }
      if (sh.combat) { delete sh.combat; d.fix("rule 29", w, "no fight at this tone: people show no harm"); }
      const binds = arr<Record<string, unknown>>(sh.binds);
      const keptB = binds.filter((b) => !(isGrapple(b.grapple) && GRAPPLE_MIN[b.grapple] > 0));
      if (keptB.length !== binds.length) { sh.binds = keptB as typeof sh.binds; d.fix("rule 29", w, "only carries at this tone: the grapple was removed"); }
    }
    if (tn.register === "grave") {
      const vfx = arr<Record<string, unknown>>(sh.vfx);
      const calm = vfx.filter((v) => v.kind !== "stars");
      if (calm.length !== vfx.length) { sh.vfx = calm as typeof sh.vfx; d.fix("rule 29", w, "a grave shot shows no comic dizzy stars"); }
    }
  });
});
