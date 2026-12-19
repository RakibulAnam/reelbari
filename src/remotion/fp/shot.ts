import { povLook } from "./look";
import { readPropKind } from "./props";
import { planTutorial } from "./tutorial";
import type { FpKey, FpPropSpec, FpScene } from "./types";

/**
 * A director's shot (MASTER A13 data: `pov: "fp"`, `povWho`, `hands: [{ t, hand, verb, on, d }]`, plus the shot's
 * `cloth` and an optional `tutorial`) read into a first-person scene. Returns null for any shot that is not first
 * person, so a caller can try every shot and old timelines are untouched.
 *
 * Props: the shot's `fp.props` when given; otherwise each `on` / `with` / `to` name the hands use becomes a prop
 * of the kind its name says ("cup1" → a cup, "kettle" → a kettle), so a director can write only the hands.
 */
export function readFpShot(raw: unknown, opts: { sec: number; cast?: unknown[]; seed?: number; lang?: "bn" | "en"; part?: { i: number; n: number } }): FpScene | null {
  const s = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : null;
  if (!s) return null;
  const cams = Array.isArray(s.camera) ? s.camera : [];
  const fp = s.pov === "fp" || s.pov === "FP" || cams.some((c) => c && typeof c === "object" && String((c as { pov?: unknown }).pov ?? "").toLowerCase() === "fp");
  if (!fp) return null;
  const sec = Number.isFinite(opts.sec) && opts.sec > 0 ? opts.sec : 4;
  const who = typeof s.povWho === "string" ? s.povWho : null;
  const ch = (opts.cast ?? []).find((c) => c && typeof c === "object" && (c as { id?: unknown }).id === who) ?? (opts.cast ?? [])[0];
  const look = povLook(ch, opts.seed ?? 0);
  const age = ch && typeof ch === "object" ? String((ch as { age?: unknown }).age ?? "") : "";
  const tut = s.tutorial && typeof s.tutorial === "object" ? (s.tutorial as Record<string, unknown>) : typeof s.tutorial === "string" ? { id: s.tutorial } : null;
  if (tut) {
    const sc = planTutorial(String(tut.id ?? "cha"), { sec, seed: opts.seed, lang: opts.lang, look, povAge: age, ...(opts.part ? { part: opts.part } : {}) });
    return sc;
  }
  const extra = s.fp && typeof s.fp === "object" ? (s.fp as Record<string, unknown>) : {};
  const keys = (Array.isArray(s.hands) ? s.hands : []).slice(0, 24) as FpKey[];
  let props = (Array.isArray(extra.props) ? extra.props : []) as FpPropSpec[];
  if (!props.length) {
    const names = new Set<string>();
    for (const k of keys) for (const n of [k?.on, k?.with, k?.to]) if (typeof n === "string" && n.trim()) names.add(n.split(".")[0].trim());
    props = [...names].flatMap((id) => {
      const kind = readPropKind(id.replace(/[_\d]+$/, "")) ?? readPropKind(id);
      return kind ? [{ id, kind }] : [];
    });
  }
  // cloth actions done by the POV person are played by the FP hands
  const cloth = (Array.isArray(s.cloth) ? s.cloth : []).filter((c) => c && typeof c === "object" && (!who || (c as { by?: unknown }).by === who || (c as { by?: unknown }).by === undefined));
  return { sec, seed: opts.seed, props, keys, look, cloth, povAge: age, lang: opts.lang, surface: (extra.surface as FpScene["surface"]) ?? undefined };
}
