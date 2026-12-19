import { modernMoodOf, songForm2, type ModernMood, type SongForm2 } from "../../lib/sound/moods2";
import { toBanglaDigits } from "../text/graphemes";

/**
 * The "day in the life" montage (A18, MASTER item 33, Bangla H14): a planner over shots for the routine reel, the
 * format feeds are full of: an alarm, brushing, tea, the commute, work, back home, sleep, each a quick cut with its
 * time stamp, cut on the music's bars, the big move (leaving the house) landing on the drop. Optional repeats make
 * the "same routine, every day" joke (day 2 and day 3 shorter and faster), and jump cuts split a slow action into
 * two takes.
 *
 * `planDay` is pure and lenient: unknown activities are dropped (with a note), times are repaired to run forward,
 * the plan always fits the length asked. It returns beats; `routineDirection` (direction.ts) turns them into a
 * staging direction the stage engine already knows how to play, and `stampOf` the time stamp card for each beat.
 */

export type Place = "home" | "street" | "work";
export type Activity = {
  bn: string; en: string; place: Place;
  /** the default clock time, 24 h "HH:MM" */
  at: string;
  /** where on the set and how the performer is posed (stage poses and spots) */
  spot: string; act: string; mood?: string; hold?: string; emote?: string;
  /** the sound of it (contact bus effect ids) and a written sound word for the comic styles */
  sfx: string[]; word?: { bn: string; en: string };
  vfx?: { kind: string; from: string };
  /** a slow action shown as two quick takes (a jump cut) */
  jump?: boolean;
  /** the big moment of the day: it lands on the drop */
  hero?: boolean;
  /** framing: an insert on a piece, a medium on the performer, or the wide */
  cam: "insert" | "medium" | "close" | "wide"; camOn?: string;
  /** hours of light for the shot (evening and night beats darken the set) */
  hour?: number;
};

export const ACTIVITIES: Record<string, Activity> = {
  alarm: { bn: "অ্যালার্ম", en: "Alarm", place: "home", at: "06:30", spot: "bed.lie", act: "lie", mood: "sleepy", emote: "sleep", sfx: ["bell"], word: { bn: "ক্রিং ক্রিং!", en: "RING!" }, cam: "insert", camOn: "clock", hour: 6.5 },
  wake: { bn: "ঘুম ভাঙা", en: "Wake up", place: "home", at: "06:35", spot: "bed.lie", act: "liePhone", mood: "sleepy", hold: "phone", sfx: ["phone_buzz"], cam: "medium", hour: 6.6 },
  brush: { bn: "দাঁত ব্রাশ", en: "Brush", place: "home", at: "06:40", spot: "left", act: "drink", mood: "sleepy", sfx: ["swish", "swish"], word: { bn: "ঘষ ঘষ", en: "scrub" }, jump: true, cam: "close", hour: 6.7 },
  wash: { bn: "মুখ ধোয়া", en: "Wash", place: "home", at: "06:45", spot: "left", act: "facepalm", mood: "shock", sfx: ["swish"], word: { bn: "ছপাৎ!", en: "splash!" }, cam: "close", hour: 6.75 },
  tea: { bn: "চা", en: "Tea", place: "home", at: "07:00", spot: "chair.sit", act: "drink", mood: "happy", hold: "cup", sfx: ["tea_pour", "cup_clink"], vfx: { kind: "steam", from: "@who" }, cam: "medium", hour: 7 },
  breakfast: { bn: "নাস্তা", en: "Breakfast", place: "home", at: "07:15", spot: "chair.sit", act: "sit", mood: "happy", sfx: ["cup_clink"], cam: "medium", hour: 7.25 },
  dress: { bn: "রেডি হওয়া", en: "Get ready", place: "home", at: "07:45", spot: "center", act: "handsHips", mood: "happy", emote: "sparkle", sfx: ["whoosh"], cam: "wide", hour: 7.75 },
  commute: { bn: "রিকশায় অফিস", en: "Commute", place: "street", at: "08:10", spot: "rickshaw.seat", act: "sitPhone", mood: "neutral", hold: "phone", sfx: ["honk", "traffic"], hero: true, cam: "wide", hour: 8.2 },
  bus: { bn: "বাসে ঝুলে", en: "The bus", place: "street", at: "08:10", spot: "left", act: "holdUp", mood: "nervous", hold: "bag", sfx: ["honk", "traffic"], hero: true, cam: "wide", hour: 8.2 },
  walk: { bn: "হেঁটে রওনা", en: "Walk", place: "street", at: "08:10", spot: "right", act: "run", mood: "happy", hold: "bag", sfx: ["footsteps"], hero: true, cam: "wide", hour: 8.2 },
  work: { bn: "অফিস", en: "Work", place: "work", at: "09:00", spot: "desk.sit", act: "sitPhone", mood: "deadpan", sfx: ["message_ping"], word: { bn: "খটখট", en: "clack" }, jump: true, cam: "medium", hour: 11 },
  class: { bn: "ক্লাস", en: "Class", place: "work", at: "09:00", spot: "desk.sit", act: "sitRead", mood: "sleepy", hold: "book", sfx: ["school_bell"], cam: "medium", hour: 10 },
  lunch: { bn: "দুপুরের খাবার", en: "Lunch", place: "work", at: "13:30", spot: "desk.sit", act: "sit", mood: "happy", emote: "love", sfx: ["cup_clink"], cam: "medium", hour: 13.5 },
  study: { bn: "পড়া", en: "Study", place: "work", at: "15:00", spot: "desk.sit", act: "sitRead", mood: "neutral", hold: "book", sfx: ["swish"], jump: true, cam: "medium", hour: 15 },
  gym: { bn: "দৌড়", en: "Run", place: "street", at: "17:30", spot: "left", act: "run", mood: "happy", sfx: ["footsteps"], cam: "wide", hour: 17.5 },
  market: { bn: "বাজার", en: "Market", place: "street", at: "18:00", spot: "left", act: "give", mood: "neutral", hold: "bag", sfx: ["crowd_murmur"], cam: "wide", hour: 18 },
  back_home: { bn: "বাসায় ফেরা", en: "Back home", place: "home", at: "18:45", spot: "center", act: "slump", mood: "sleepy", hold: "bag", sfx: ["door_creak"], cam: "wide", hour: 18.75 },
  cook: { bn: "রান্না", en: "Cook", place: "home", at: "19:30", spot: "right", act: "stand", mood: "happy", sfx: ["sizzle"], vfx: { kind: "steam", from: "@who" }, word: { bn: "ছ্যাঁৎ", en: "sizzle" }, cam: "medium", hour: 19.5 },
  dinner: { bn: "রাতের খাবার", en: "Dinner", place: "home", at: "21:00", spot: "chair.sit", act: "sit", mood: "happy", sfx: ["cup_clink"], cam: "medium", hour: 21 },
  scroll: { bn: "ফোন স্ক্রল", en: "Scrolling", place: "home", at: "23:00", spot: "bed.lie", act: "liePhone", mood: "deadpan", hold: "phone", sfx: ["message_ping"], jump: true, cam: "medium", hour: 23 },
  sleep: { bn: "ঘুম", en: "Sleep", place: "home", at: "23:45", spot: "bed.lie", act: "lie", mood: "sleepy", emote: "sleep", sfx: [], cam: "wide", hour: 23.75 },
};
export const ACTIVITY_IDS = Object.keys(ACTIVITIES);
const ALIAS: Record<string, string> = {
  wake_up: "wake", wakeup: "wake", alarm_clock: "alarm", brushing: "brush", teeth: "brush", toothbrush: "brush", face: "wash", washing: "wash",
  cha: "tea", chai: "tea", coffee: "tea", nasta: "breakfast", food: "lunch", ready: "dress", get_ready: "dress", dressing: "dress",
  rickshaw: "commute", office_commute: "commute", travel: "commute", go_to_work: "commute", metro: "bus", school: "class", college: "class", university: "class",
  office: "work", job: "work", homework: "study", reading: "study", exercise: "gym", run: "gym", jog: "gym", bazar: "market", shopping: "market",
  home: "back_home", return: "back_home", come_home: "back_home", cooking: "cook", phone: "scroll", social_media: "scroll", bed: "sleep", night: "sleep",
};
export function activityOf(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const k = v.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return ACTIVITIES[k] ? k : ALIAS[k];
}

/** the default day: wake to sleep in nine beats */
export const DEFAULT_DAY = ["alarm", "brush", "tea", "dress", "commute", "work", "back_home", "dinner", "sleep"];

export type RoutineInput = {
  /** activity ids (or loose words), or { activity, at: "07:10", text } to set a time or a caption */
  activities?: readonly (string | { activity?: string; at?: string; text?: string })[];
  lang?: "bn" | "en";
  /** a modern mood (moods2.ts); default upbeat_pop */
  mood?: string;
  /** the reel's length (seconds); default 24 */
  seconds?: number;
  /** who lives the day (the cast id) */
  who?: string;
  /** repeat the routine as day 2 and day 3, each shorter (the "every day the same" joke), 1..3 */
  days?: number;
  /** quick: one cut per half bar when bars are long; steady: a bar each */
  pace?: "quick" | "steady";
  seed?: number;
};

export type RoutineBeat = {
  i: number; activity: string; label: string;
  /** 24 h "HH:MM" and how it is written on screen */
  clock: string; stamp: string;
  /** which day (1..3) and which take of a jump cut (0, 1) */
  day: number; take: number;
  startSec: number; endSec: number;
  def: Activity;
};
export type RoutinePlan = {
  beats: RoutineBeat[]; seconds: number; who: string; lang: "bn" | "en";
  mood: ModernMood; form: SongForm2;
  notes: string[];
};

/** a shot is at least this long (seconds): the timeline's scene floor */
export const MIN_SHOT = 2;
const HHMM = /^(\d{1,2})[:.](\d{2})$/;
const toMin = (s: string) => { const m = HHMM.exec(s.trim()); return m ? Math.min(23, +m[1]) * 60 + Math.min(59, +m[2]) : NaN; };
const fromMin = (n: number) => { const m = ((Math.round(n) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };

/** a clock as people say it: "সকাল ৬:৩০" in Bangla (the part of the day, 12-hour), "6:30 AM" in English */
export function stampOf(clock: string, lang: "bn" | "en" = "bn"): string {
  const m = toMin(clock);
  if (!Number.isFinite(m)) return clock;
  const h = Math.floor(m / 60), mm = String(m % 60).padStart(2, "0"), h12 = h % 12 === 0 ? 12 : h % 12;
  if (lang === "en") return `${h12}:${mm} ${h < 12 ? "AM" : "PM"}`;
  const part = h < 4 ? "রাত" : h < 6 ? "ভোর" : h < 12 ? "সকাল" : h < 15 ? "দুপুর" : h < 17.5 ? "বিকেল" : h < 19 ? "সন্ধ্যা" : "রাত";
  return `${part} ${toBanglaDigits(`${h12}:${mm}`)}`;
}

/**
 * Plans the montage. Beats are cut on the bars of the chosen modern mood's song form: one bar each (half a bar when
 * bars are long and the pace is quick), a jump-cut activity in two takes, the hero beat (the commute) moved onto
 * the first drop when the form has one. Days 2 and 3 repeat the routine in half the time with a "দিন ২" stamp.
 */
export function planDay(input0: RoutineInput = {}): RoutinePlan {
  const input: RoutineInput = input0 && typeof input0 === "object" ? input0 : {};
  const notes: string[] = [];
  const lang = input.lang === "en" ? "en" : "bn";
  const seconds = Math.max(8, Math.min(90, Number.isFinite(input.seconds) ? Number(input.seconds) : 24));
  const mood = modernMoodOf(input.mood) ?? "upbeat_pop";
  const form = songForm2(mood, seconds);
  const who = typeof input.who === "string" && input.who.trim() ? input.who.trim().slice(0, 24) : "me";
  const days = Math.max(1, Math.min(3, Math.round(Number(input.days) || 1)));

  // ── the activities, cleaned and timed forward ──
  type Want = { id: string; at?: string; text?: string };
  const raw = Array.isArray(input.activities) && input.activities.length ? input.activities : DEFAULT_DAY;
  const wants: Want[] = [];
  for (const a of raw.slice(0, 16)) {
    const id = activityOf(typeof a === "string" ? a : a?.activity);
    if (!id) { notes.push(`"${String(typeof a === "string" ? a : a?.activity).slice(0, 24)}" is not an activity the routine knows; left out`); continue; }
    const o = typeof a === "object" && a ? a : {};
    wants.push({ id, ...(typeof o.at === "string" && Number.isFinite(toMin(o.at)) ? { at: o.at } : {}), ...(typeof o.text === "string" && o.text.trim() ? { text: o.text.trim().slice(0, 40) } : {}) });
  }
  if (!wants.length) for (const id of DEFAULT_DAY) wants.push({ id });
  let last = -1;
  const timed = wants.map((w) => {
    let m = toMin(w.at ?? ACTIVITIES[w.id].at);
    // time only runs forward: an earlier clock is moved to a little after the last one
    if (m <= last) { if (w.at) notes.push(`${w.at} for ${w.id} is before the beat before it; moved later`); m = last + 5; }
    last = m;
    return { ...w, clock: fromMin(m) };
  });

  // ── the grid: a cut every bar (or half bar) ──
  const quick = input.pace !== "steady";
  // a cut is never shorter than two seconds (a scene's floor), so the unit is the shortest run of half bars (quick)
  // or whole bars (steady) that reaches it; every cut still lands on the music's grid
  const step = quick ? form.barSec / 2 : form.barSec;
  const unit = step * Math.max(1, Math.ceil(MIN_SHOT / step - 1e-9));
  const total = Math.max(unit * 2, Math.min(seconds, form.bars * form.barSec));
  const slots = Math.max(2, Math.floor(total / unit + 1e-6));
  // a day 2 and day 3 take half and a quarter of the units day 1 has
  // which activities each day shows: all on day 1 (trimmed to fit); day 2 the first, the hero and the last; day 3
  // only the first and the last (the joke speeds up)
  const heroT = timed.find((x) => ACTIVITIES[x.id].hero);
  const lists = [timed, [timed[0], ...(heroT && heroT !== timed[0] ? [heroT] : []), timed[timed.length - 1]], [timed[0], timed[timed.length - 1]]]
    .map((l) => l.filter((x, k, arr) => arr.indexOf(x) === k));
  // later days get their share (at least a unit per beat); day 1 gets the rest
  const later = [0, Math.round(slots * (days === 2 ? 0.35 : 0.28)), Math.round(slots * 0.17)].map((u, d) => (d === 0 || d >= days ? 0 : Math.max(lists[d].length, u)));
  if (days === 3) later[2] = Math.min(later[2], Math.max(lists[2].length, later[1] - 1));
  const dayUnits = [Math.max(2, slots - later[1] - later[2]), later[1], later[2]];
  const beats: RoutineBeat[] = [];
  for (let d = 0; d < days; d++) {
    const units = dayUnits[d];
    let list = lists[d];
    // each activity takes one unit, a jump cut two; trim from the middle when there is too little room
    const want = (x: typeof timed[number]) => (d === 0 && ACTIVITIES[x.id].jump ? 2 : 1);
    while (list.reduce((a, x) => a + want(x), 0) > units && list.length > 2) {
      const drop = list.findIndex((x, k) => k > 0 && k < list.length - 1 && !ACTIVITIES[x.id].hero);
      if (drop < 0) break;
      notes.push(`no room for ${list[drop].id} in ${Math.round(total)} s; left out`);
      list = list.filter((_, k) => k !== drop);
    }
    // spare units go to the hero beat and the last beat (a held ending reads as the end)
    const counts = list.map(want);
    let spare = units - counts.reduce((a, b) => a + b, 0);
    const heroK = list.findIndex((x) => ACTIVITIES[x.id].hero);
    for (let k = 0; spare > 0; k++) { const tgt = k % 2 === 0 ? list.length - 1 : heroK >= 0 ? heroK : list.length - 1; counts[tgt]++; spare--; }
    if (spare < 0) for (let k = counts.length - 1; spare < 0 && k >= 0; k--) while (counts[k] > 1 && spare < 0) { counts[k]--; spare++; }
    const dayStart = beats.length ? beats[beats.length - 1].endSec : 0;
    // day 1's hero (the commute) is moved onto the first drop: units shift from after it to before it, or back
    if (d === 0 && heroK > 0 && form.drops.length) {
      const want = Math.round((form.drops[0] - dayStart) / unit);
      let before = counts.slice(0, heroK).reduce((a, b) => a + b, 0);
      const after = () => { for (let k = counts.length - 1; k >= heroK; k--) if (counts[k] > 1) return k; return -1; };
      for (let g = 0; g < 40 && before < want; g++) { const from = after(); if (from < 0) break; counts[from]--; counts[heroK - 1 - (g % heroK)]++; before++; }
      for (let g = 0; g < 40 && before > want; g++) { const from = counts.slice(0, heroK).findIndex((c) => c > 1); if (from < 0) break; counts[from]--; counts[heroK]++; before--; }
    }
    let tcur = dayStart;
    list.forEach((x, k) => {
      const def = ACTIVITIES[x.id];
      const takes = d === 0 && def.jump && counts[k] >= 2 ? 2 : 1;
      const len = counts[k] * unit;
      for (let tk = 0; tk < takes; tk++) {
        const a = tcur + (len * tk) / takes, b = tcur + (len * (tk + 1)) / takes;
        const label = x.text ?? (lang === "bn" ? def.bn : def.en);
        const stamp = d === 0 ? stampOf(x.clock, lang) : `${lang === "bn" ? "দিন" : "Day"} ${lang === "bn" ? toBanglaDigits(String(d + 1)) : d + 1} · ${stampOf(x.clock, lang)}`;
        beats.push({ i: beats.length, activity: x.id, label, clock: x.clock, stamp, day: d + 1, take: tk, startSec: +a.toFixed(3), endSec: +b.toFixed(3), def });
      }
      tcur += len;
    });
  }
  // ── the hero beat lands on the drop: shift its cut onto the nearest drop when that keeps every beat ≥ half a unit ──
  const drop = form.drops[0];
  const hk = beats.findIndex((b) => b.def.hero && b.day === 1);
  if (drop !== undefined && hk > 0) {
    const shift = drop - beats[hk].startSec;
    const prev = beats[hk - 1], cur = beats[hk];
    // the shot before the hero is its activity's whole run (all its takes), and both must stay a full shot long
    const prevRun = beats.filter((b) => b.activity === prev.activity && b.day === prev.day);
    const runLen = prevRun[prevRun.length - 1].endSec - prevRun[0].startSec;
    if (Math.abs(shift) > 1e-3 && prevRun[prevRun.length - 1] === prev && runLen + shift >= MIN_SHOT && cur.endSec - cur.startSec - shift >= MIN_SHOT) {
      prev.endSec = +(prev.endSec + shift).toFixed(3);
      cur.startSec = prev.endSec;
    }
  }
  return { beats, seconds: beats.length ? beats[beats.length - 1].endSec : total, who, lang, mood, form, notes };
}
