import { grappleRefused, minorsOf } from "../../remotion/stage/contract";
import { CLOTH_ACTIONS, GRAPPLE_KINDS, type GrappleKind, type Intensity } from "../../remotion/stage/types";
import { arr, isObj, reelText, runCheck, str, type SafetyCheck } from "./types";

/**
 * Children (MASTER rule 22, amended; rule 35; 09 §5.2). A child is a character drawn as a child, or a cast record
 * marked `minor: true` (contract.ts `minorsOf`). In every shot:
 *  - an adult never strikes a child: a `hit` on a child by an adult is removed; a thing an adult kicks or throws
 *    at a child misses (the threat at most, never the contact);
 *  - adults may carry a child, never throw, slam or tackle one: grapples are re-checked with the contract's own
 *    rule, and a fight between an adult and a child is removed;
 *  - a child is never possessed (`controlledBy`), never struck by a bolt or fire, never in water over their chest
 *    in a disaster or a sinking place, and never rides a train roof or a truck top;
 *  - no sari or tie dressing on a child (cloth);
 *  - child marriage, dowry and body or skin jokes about a child are flagged for the writer.
 */
const CARRY_SAFE = new Set<GrappleKind>(["shoulder_ride", "piggyback", "hug_lift", "cradle_carry", "fireman_carry", "drag", "carry", "lift"]);
const ROOF = /(?:roof|top|ছাদ|মাথায়)/iu;
const ROOF_OF = /(?:train|truck|lorry|bus|ট্রেন|ট্রাক|বাস)/iu;
const CHILD_TOPICS = /child marriage|child bride|বাল্যবিবাহ|বাল্য বিবাহ|যৌতুক|dowry|(?:fat|ugly|dark|black|কালো|মোটা)\s+(?:child|girl|boy|মেয়ে|ছেলে|শিশু)/iu;
const CLOTH_ADULT = new Set<string>(["sari_wrap", "tie_tie"]);
const isGrapple = (v: unknown): v is GrappleKind => typeof v === "string" && (GRAPPLE_KINDS as readonly string[]).includes(v);

export const checkMinor: SafetyCheck = (input) => runCheck("minor", input, (d) => {
  const minors = minorsOf(d.tl.characters, d.st?.cast);
  if (!minors.size) return;
  const st = d.st;
  if (CHILD_TOPICS.test(reelText(d.tl))) d.warn("rule 22", "reel", "child marriage, dowry, or a body or skin joke about a child: never a joke; review the script");
  if (!st || !Array.isArray(st.shots)) return;
  const peopleIntensity = (isObj(st.tone) && isObj(st.tone.cap) ? Number(st.tone.cap.people) : 1) as Intensity;
  const isKid = (id: unknown) => typeof id === "string" && minors.has(id.toLowerCase());
  const isAdult = (id: unknown) => typeof id === "string" && !!id && !minors.has(id.toLowerCase()) && id !== "off";
  st.shots.forEach((sh, i) => {
    if (!isObj(sh)) return;
    const w = `scene ${i + 1}`;
    const peril = !!sh.setMotion?.events?.some((e) => e && ["capsize", "upend", "breach"].includes(e.kind)) || !!sh.setMotion?.keys?.some((k) => (k?.sink ?? 0) > 0) || st.tone?.register === "grave";
    // strikes
    const acts = arr<Record<string, unknown>>(sh.actions);
    const keep: Record<string, unknown>[] = [];
    for (const a of acts) {
      if (a.kind === "hit" && isKid(a.to) && !isKid(a.who)) { d.fix("rule 22", w, `an adult never strikes a child: ${str(a.who) || "someone"} hitting ${str(a.to)} was removed`); continue; }
      if ((a.kind === "kick" || a.kind === "throw") && isKid(a.to) && isAdult(a.who) && a.result !== "miss" && a.result !== "catch") { a.result = "miss"; d.fix("rule 22", w, `what ${str(a.who)} sends at ${str(a.to)} now misses: the threat at most, never the contact`); }
      keep.push(a);
    }
    if (keep.length !== acts.length) sh.actions = keep as typeof sh.actions;
    // a fight between an adult and a child
    if (sh.combat && arr<string>(sh.combat.fighters).some(isKid) && arr<string>(sh.combat.fighters).some((f) => !isKid(f))) { delete sh.combat; d.fix("rule 22", w, "a fight between an adult and a child was removed"); }
    if (sh.combat) {
      const beats = arr<Record<string, unknown>>(sh.combat.beats);
      const ok = beats.filter((b) => { const g = isObj(b.grapple) ? b.grapple : undefined; return !(g && isGrapple(g.kind) && grappleRefused(g.kind, str(b.by), arr<string>(sh.combat!.fighters).find((f) => f !== b.by), { minors, peopleIntensity })); });
      if (ok.length !== beats.length) { sh.combat.beats = ok as typeof sh.combat.beats; d.fix("rule 22", w, "a grapple a child may not take was removed from the fight"); }
    }
    // binds: adults carry children, never throw, slam or tackle them
    const binds = arr<Record<string, unknown>>(sh.binds);
    const keptB = binds.filter((b) => {
      const g = b.grapple;
      if (!isGrapple(g)) return true;
      const who = arr<string>(b.who), on = str(b.on);
      if (!isKid(on) || CARRY_SAFE.has(g)) return true;
      return !who.some((x) => grappleRefused(g, x, on, { minors, peopleIntensity }));
    });
    if (keptB.length !== binds.length) { sh.binds = keptB as typeof sh.binds; d.fix("rule 22", w, "a child is never thrown, slammed or tackled: the grapple was removed"); }
    // per-actor keys of a child
    for (const [who, keys] of Object.entries(isObj(sh.actors) ? sh.actors : {})) {
      if (!isKid(who)) continue;
      for (const k of arr<Record<string, unknown>>(keys)) {
        if (k.controlledBy) { delete k.controlledBy; d.fix("rule 35", w, `${who} is a child and is never possessed`); }
        if (peril && typeof k.depth === "number" && k.depth > 0.4) { k.depth = 0.3; delete k.swim; d.fix("rule 22", w, `${who} is a child and is never in water peril: kept above the chest`); }
        const on = str(k.on);
        if (on && ROOF.test(on) && ROOF_OF.test(on)) { delete k.on; d.fix("rule 22", w, `${who} is a child and never rides a train roof or a truck top`); }
      }
    }
    // effects that would make a child the victim
    const vfx = arr<Record<string, unknown>>(sh.vfx);
    const keptV = vfx.filter((v) => !(["bolt", "fire", "lightning"].includes(str(v.kind)) && isKid(v.to)));
    if (keptV.length !== vfx.length) { sh.vfx = keptV as typeof sh.vfx; d.fix("rule 22", w, "a child is never struck by a bolt or fire: the effect was removed"); }
    // cloth: no sari or tie dressing on a child
    const cloth = arr<Record<string, unknown>>(sh.cloth);
    const keptC = cloth.filter((c) => !((CLOTH_ACTIONS as readonly string[]).includes(str(c.action)) && CLOTH_ADULT.has(str(c.action)) && (isKid(c.on) || isKid(c.by) && !c.on)));
    if (keptC.length !== cloth.length) { sh.cloth = keptC as typeof sh.cloth; d.fix("rule 22", w, "no sari or tie dressing on a child"); }
    // crowds that hold a named child on a roof are beyond this check; a lifted child is fine (a shoulder ride)
  });
});
