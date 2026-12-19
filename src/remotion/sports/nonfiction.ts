import { gradeFor } from "../kinetic/grade";
import { LOCKED_ERAS } from "../stage/tone";
import { PatchBuilder, digits, ident, ids, num, say, type Lang, type ShotPatch } from "../combat/patch";

/**
 * NON-FICTION: a documentary and explainer re-enactment grammar (MASTER 11 §2.0–2.3, §2.10, rules 11, 26–27, 33).
 * A history-in-60-seconds or "how it happened" reel is a short list of beats; each beat is one shot with one fact:
 *
 *   establish  the place and the year: a wide that creeps in, a lower third "Murshidabad · ১৭৫৭"
 *   date       a year card (the shot's title) and a date-card bridge into the next era
 *   reenact    the cast acts the moment out, labelled "পুনর্নির্মাণ" (re-enactment) so nobody takes it for footage
 *   fact       one fact as a callout ("জানেন কি?"), a number as a counter that counts up, with its source (rule 33)
 *   map        a route or a place on the overlay map (a fleet, a caravan, a river's course)
 *   compare    then and now, two labels side by side
 *   quote      a line attributed to a role ("a merchant of the time"), never to a living person (rule 26)
 *   outro      "and that's why…": the narrator's closing line over a slow pull-out
 *
 * The ARCHIVAL LOOK comes from the era grade (kinetic/grade.ts): the beat names an era and a year and the planner
 * returns `era: {era, year, grade}` for the reel's era track, so a 1757 re-enactment reads as a painted scroll and a
 * 1965 one as a black-and-white print. The narrator's words are returned as `narration` (one fact per beat, present
 * tense, Bangla first); the voice system speaks them.
 *
 * Respect: 1971 and 1952 (locked eras) keep rule 11 (silhouettes, no gore, a faceless army; maps accurate and never
 * comic) and are flagged for review; a figure with no source is refused as a fact (it may be shown as
 * "illustrative"); historical figures appear only as roles or reviewed portraits (rules 26–27).
 */

export const DOC_KINDS = ["establish", "date", "reenact", "fact", "map", "compare", "quote", "outro"] as const;
export type DocKind = (typeof DOC_KINDS)[number];
export type DocBeat = {
  kind: DocKind;
  era?: string; year?: number;
  /** a place name, a label, a fact's words, a quote */
  place?: string; text?: string;
  /** a number to count to (a fact), with its source line */
  value?: number; unit?: string; source?: string; illustrative?: boolean;
  /** the cast that acts it out (reenact), the role a quote is from */
  who?: string[]; role?: string;
  /** a route for the map: from, to, how */
  route?: { from: string; to: string; mode?: string; via?: string[] };
  /** then and now (compare) */
  then?: string; now?: string;
  /** the narrator's words; else a line is made from the beat */
  narration?: string;
  /** the grade by name (sepia, mono, folk_paint ...); else the era's */
  grade?: string;
};
export type DocCtx = { lang?: Lang; len?: number; seed?: number | string };
export type DocPlan = ShotPatch & { kind: DocKind; review: boolean };

export function planDoc(beat: DocBeat, ctx: DocCtx = {}): DocPlan {
  const b = new PatchBuilder();
  const kind: DocKind = (DOC_KINDS as readonly string[]).includes(beat?.kind) ? beat.kind : "fact";
  let review = false;
  const L = ctx.lang;
  try {
    const year = num(beat?.year) !== undefined ? Math.round(num(beat.year)!) : undefined;
    const era = ident(beat?.era, 24)?.toLowerCase();
    const yr = year !== undefined ? digits(year, L) : "";
    const place = typeof beat?.place === "string" ? beat.place.trim().slice(0, 30) : "";
    const text = typeof beat?.text === "string" ? beat.text.trim().slice(0, 80) : "";
    if (era || year !== undefined) {
      const g = gradeFor(era, year, beat?.grade);
      b.p.era = { era: era ?? "timeless", ...(year !== undefined ? { year } : {}), grade: g.id };
    }
    if ((era && LOCKED_ERAS.has(era)) || (year !== undefined && (year === 1971 || year === 1952))) {
      review = true;
      b.note("1952 and 1971 keep rule 11: silhouettes, no gore, a faceless army; maps accurate; flagged for review");
    }
    let narration = typeof beat?.narration === "string" && beat.narration.trim() ? beat.narration.trim().slice(0, 240) : "";
    switch (kind) {
      case "establish":
        b.cam({ t: 0, size: "wide", move: "creep" });
        b.overlay({ id: "where", kind: "lower_third", layer: "overlay", text: [place, yr].filter(Boolean).join(" · ") || say(L, "এখানে", "Here"), t: 0.08, d: 0.7 });
        narration ||= place ? say(L, `${yr ? `${yr} সাল। ` : ""}${place}।`, `${place}${yr ? `, ${yr}` : ""}.`) : "";
        break;
      case "date":
        b.p.title = { t: 0.05, text: yr || text || "—", fx: [{ t: 0.05, kind: "counter", d: 0.5 }] };
        b.cam({ t: 0, size: "wide", move: "creep" });
        narration ||= yr ? say(L, `${yr} সাল।`, `The year is ${yr}.`) : text;
        break;
      case "reenact": {
        const who = ids(beat?.who, 6);
        b.cam({ t: 0, size: who.length > 2 ? "wide" : "two", move: "handheld@0.4" });
        // dramatisation is always labelled: a re-enactment never passes for footage
        b.overlay({ id: "reenact", kind: "caption", layer: "overlay", text: say(L, "পুনর্নির্মাণ", "Re-enactment"), t: 0, d: 0.35 });
        if (text) b.overlay({ id: "what", kind: "lower_third", layer: "overlay", text, t: 0.4, d: 0.5 });
        narration ||= text;
        break;
      }
      case "fact": {
        b.overlay({ id: "know", kind: "callout", layer: "overlay", text: text || say(L, "জানেন কি?", "Did you know?"), t: 0.05, d: 0.9 });
        const v = num(beat?.value);
        if (v !== undefined) {
          const source = typeof beat?.source === "string" ? beat.source.trim().slice(0, 60) : "";
          if (!source && !beat?.illustrative) {
            b.note("a number with no source is not shown as a fact (rule 33); give a source or mark it illustrative");
          } else {
            b.overlay({ id: "figure", kind: "icon", icon: "counter", layer: "overlay", data: `0>${v}`, text: [beat?.unit, beat?.illustrative ? say(L, "(উদাহরণ)", "(illustrative)") : source ? `${say(L, "সূত্র", "Source")}: ${source}` : ""].filter(Boolean).join(" ").slice(0, 40), t: 0.25, d: 0.7 });
          }
        }
        b.cam({ t: 0, size: "medium", move: "creep" });
        narration ||= text;
        break;
      }
      case "map": {
        const r = beat?.route;
        if (r && typeof r.from === "string" && typeof r.to === "string") {
          // the overlay's inline route: "dhaka>sonargaon>chittagong@boat" (overlay/spec.ts readRoute)
          const stops = [r.from, ...(Array.isArray(r.via) ? r.via.slice(0, 4) : []), r.to].map((x) => String(x).trim().toLowerCase().replace(/[>@]/g, " ")).filter(Boolean);
          b.overlay({ id: "map", kind: "map", layer: "overlay", data: `${stops.join(">")}${r.mode ? `@${r.mode}` : ""}`, text: text || place, t: 0.05, d: 0.9 });
        } else b.overlay({ id: "map", kind: "map", layer: "overlay", text: text || place, t: 0.05, d: 0.9 });
        b.cam({ t: 0, size: "wide" });
        narration ||= text || place;
        break;
      }
      case "compare":
        b.overlay({ id: "then", kind: "label", layer: "overlay", text: (beat?.then ?? say(L, "তখন", "Then")).slice(0, 40), t: 0.05, d: 0.9 });
        b.overlay({ id: "now", kind: "label", layer: "overlay", text: (beat?.now ?? say(L, "এখন", "Now")).slice(0, 40), t: 0.45, d: 0.5 });
        narration ||= text;
        break;
      case "quote": {
        const role = typeof beat?.role === "string" ? beat.role.trim().slice(0, 30) : "";
        b.overlay({ id: "quote", kind: "lower_third", layer: "overlay", text: text ? `“${text}”` : "…", t: 0.1, d: 0.8 });
        if (!role) { review = true; b.note("a quote needs a role (\"a weaver of the time\"); a real person's words are reviewed first (rules 26–27)"); }
        else b.overlay({ id: "who", kind: "caption", layer: "overlay", text: `— ${role}`, t: 0.2, d: 0.7 });
        b.cam({ t: 0, size: "medium", move: "creep" });
        narration ||= text;
        break;
      }
      case "outro":
        b.cam({ t: 0, size: "medium" }).cam({ t: 0.3, size: "wide", move: "pull" });
        narration ||= text || say(L, "আর এই কারণেই…", "And that's why…");
        break;
    }
    if (narration) b.p.narration = narration;
    return { ...b.done(), kind, review };
  } catch (e) {
    b.note(`the beat could not be planned (${e instanceof Error ? e.message : "bad input"})`);
    return { ...b.done(), kind, review };
  }
}

/** A run of documentary beats: one patch per shot, with the era grade carried until a beat names another. */
export function planDocReel(beats: DocBeat[], ctx: DocCtx = {}): DocPlan[] {
  const out: DocPlan[] = [];
  let era: DocBeat["era"], year: DocBeat["year"];
  for (const raw of (Array.isArray(beats) ? beats : []).slice(0, 24)) {
    if (!raw || typeof raw !== "object") continue;
    era = raw.era ?? era; year = raw.year ?? year;
    out.push(planDoc({ ...raw, ...(era ? { era } : {}), ...(year !== undefined ? { year } : {}) }, ctx));
  }
  return out;
}
