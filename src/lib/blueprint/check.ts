/** The checks of a blueprint (docs/BLUEPRINT.md): each gap in words the AI can act on. They find gaps and contradictions, not misread jokes. */
import { DO, FEEL, POSE } from "../story/types";

type States = Record<string, string>;
export type Action = { who: string; does: string; verb: string; to?: string; with?: string; word?: string };
export type Scene = { n: number; place: string; time?: string; air?: string; start?: States; why?: string; names?: States; actions?: Action[]; end: States; see?: States; feel?: States; not_shown?: States };
export type Plan = { people: { id: string; kind: string; look?: string; wears?: string; count?: number; narrator?: boolean }[]; things: { id: string; kind: string; look?: string; count?: number }[]; places: { id: string; kind: string; look?: string; inside?: boolean; around?: string; has?: string[] }[]; scenes: Scene[] };

const norm = (s: string) => s.normalize("NFC").toLowerCase().replace(/[’‘]/g, "'").replace(/য়/g, "য়").replace(/ড়/g, "ড়").replace(/ঢ়/g, "ঢ়");
export const words = (s: string): string[] => norm(s).replace(/[^\p{L}\p{M}\p{N}'\s-]/gu, " ").split(/[\s-]+/).map((w) => w.replace(/^'+|'+$|'s$/g, "")).filter(Boolean);
/** words that show nothing by themselves */
const SMALL = new Set(words(`a an the and or but so of in on at to from by with into onto over up down out off for as is was were are be been had has have did do does not no nor than then when while where there here this that these those who whom which what it its him his her hers their theirs them he she they we us our i me my mine you your
 himself herself itself themselves very too also just only still even ever never again once all every each both some any other another one same own such if because before after until behind under above across toward towards through around inside between near like about could would can will began begin begins started suddenly soon later now today mr mrs dr
 এক একটা একটি একজন এই সেই ওই এ ও সে তার তাকে তারা তাদের তিনি তাঁর তাঁকে আমি আমার আমাকে আমরা আমাদের তুমি তোমার আপনি এটা ওটা সেটা যে যা কি কী না নয় নেই তো আর এবং কিন্তু বা তবে তাই যেন মতো জন্য থেকে দিয়ে নিয়ে করে হয়ে গিয়ে এসে উঠে পরে আগে মধ্যে ভেতর ভেতরে ভিতরে উপর উপরে ওপরে নিচে নীচে সামনে পেছনে পেছন পাশে কাছে দিকে সঙ্গে সাথে মাঝখানে সব সবাই সকলে খুব অনেক আবার শেষে হঠাৎ তখন যখন এখন আজ গেল গেলেন দিল দিলেন নিল হলো হল ছিল ছিলেন আছে আছেন রইল লাগল লাগলেন পড়ল করল করলেন করছে করে শুরু হয় হয়ে ফেলল এল এলেন ধীরে একদিন পরদিন একদম`));
/** slips of the form that change nothing in the picture: told to the AI once, not counted afterwards */
export const soft = (g: string): boolean => /names: "|letter by letter|neither in names|verb list|feel "|see is empty/.test(g);
const CARRIED = /^carried by /, WHERE = /\b(?:on|in|under|above|beside|behind|before|at|around|by)\s+([a-z0-9-]+)/, FREE = /^(?:floor|ground|ceiling|water|sky|air|wall|earth|sand|road|street|path|dust|snow|grass|river|sea|space|roof|hill)$/;

const SAME: Record<string, string> = { enter: "come", arrive: "come", move: "go", walk: "go", fly: "go", grab: "take", snatch: "take", steal: "take", pick: "take", place: "put", set: "put", speak: "other", say: "other", talk: "other", swing: "other", scream: "shout", smile: "laugh", dig: "work", sleep: "lie", dive: "swim" };
const PLACED = /^(?:gone|carried)\b|\b(?:on|in|under|above|beside|behind|before|at|around|inside|between|against|over|from|near|toward|by|to)\s/;
/** a state in the one form: "run on ground" is standing for whoever looks at the end; "closed" alone is where it was, closed */
const tidy = (person: boolean, now: unknown, was = "gone"): string => {
  if (now === undefined || now === null || now === "") return was; let v = String(now).trim().toLowerCase().replace(/^(?:run|walk|dance|move|wait|lean|jump)(?:s|ning|ing)?\b/, "stand").replace(/^(?:asleep|sleep|fall|fallen|slip)\b/, "lie");
  if (!PLACED.test(v) && !(POSE as readonly string[]).includes(v.split(/[\s;]/)[0])) { const at = was.split(";")[0].trim(); if (at !== "gone") v = `${at}; ${v}`; }
  return person && !/^(?:gone|carried)\b/.test(v) && !(POSE as readonly string[]).includes(v.split(/[\s;]/)[0]) ? `stand ${v}` : v; };
const ME = /(?:^|[^\p{L}\p{M}])(?:i|me|my|we|us|our|আমি|আমার|আমাকে|আমরা|আমাদের)(?=[^\p{L}\p{M}]|$)/iu;
/** the teller is in the story; not when only somebody in it says "I" */
const hasMe = (script: string[]): boolean => script.some((s) => ME.test(s) && !/["“”]|বলল|বললেন|\bsaid\b|\bsays\b/.test(s));
/** what needs no question: whoever is not told of is as before, or not there yet; and what a correction changes, put in its place */
export function complete(p: Plan, script: string[] = []): Plan {
  // (a "me" that the script does not have is taken out)
  if (script.length && !hasMe(script)) { const x = (p.people ?? []).filter((q) => q.narrator || q.id === "me").map((q) => q.id); if (x.length) p = { ...p, people: p.people.filter((q) => !x.includes(q.id)), scenes: (p.scenes ?? []).map((s) => { const no = (st?: States) => (st ? Object.fromEntries(Object.entries(st).filter(([k]) => !x.includes(k))) : st); return { ...s, start: no(s.start), end: no(s.end) ?? {}, see: no(s.see), feel: no(s.feel), actions: (s.actions ?? []).filter((a) => !x.includes(a.who)) }; }) }; }
  const loose = [...(p.people ?? []), ...(p.things ?? [])].map((x) => x.id); let last: States = {}; const has = new Set((p.places ?? []).flatMap((x) => x.has ?? []));
  const things = (p.things ?? []).filter((x) => !has.has(x.id) || (p.scenes ?? []).some((s) => s.end?.[x.id] || s.start?.[x.id]));
  const scenes = [...(p.scenes ?? [])].sort((a, b) => a.n - b.n).map((s, i) => {
    const fill = (st: States | undefined, from: States): States => Object.fromEntries([...new Set([...loose, ...Object.keys(st ?? {})])].map((id) => [id, tidy(p.people.some((x) => x.id === id), st?.[id], from[id])]));
    const actions = (s.actions ?? []).map((a) => ({ ...a, verb: SAME[a.verb] ?? a.verb }));
    const start = s.start || !i ? fill(s.start, last) : undefined, end = fill(s.end, start ?? last); last = end; return { ...s, actions, ...(start ? { start } : {}), end }; });
  // (somebody listed whom no scene has is a slip of the list: "me" in a story without a me)
  const there = (id: string) => scenes.some((s) => [s.start?.[id], s.end[id]].some((v) => v && v !== "gone") || s.actions.some((a) => a.who === id || a.to === id || a.with === id)), people = p.people.filter((x) => there(x.id) || !(x.narrator || x.id === "me"));
  const gone = p.people.filter((x) => !people.includes(x)).map((x) => x.id); for (const s of scenes) for (const id of gone) { delete s.start?.[id]; delete s.end[id]; }
  // (what something stands on, though no list has it, belongs to the place: the stove under the pot)
  const listed = new Set([...loose, ...p.places.flatMap((x) => [x.id, ...(x.has ?? [])])]), places = p.places.map((x) => ({ ...x, has: [...new Set([...(x.has ?? []), ...scenes.filter((s) => s.place === x.id).flatMap((s) => [...Object.values(s.start ?? {}), ...Object.values(s.end)]).flatMap((v) => { const at = /^(?:[a-z]+ )?(?:on|in|under|beside|behind|before|at) ([a-z][a-z-]{2,})$/.exec(v.split(";")[0].trim())?.[1]; return at && !listed.has(at) && !FREE.test(at) && at !== "scene" ? [at] : []; })])] }));
  return { ...p, people, things, places, scenes };
}
export function patch(p: Plan, q: Partial<Plan>): Plan {
  const by = <T extends { id: string }>(a: T[] = [], b: T[] = []): T[] => [...a.map((x) => b.find((y) => y.id === x.id) ?? x), ...b.filter((y) => !a.some((x) => x.id === y.id))];
  return { people: by(p.people, q.people), things: by(p.things, q.things), places: by(p.places, q.places), scenes: [...p.scenes.filter((s) => !(q.scenes ?? []).some((x) => Number(x.n) === Number(s.n))), ...(q.scenes ?? [])].sort((a, b) => a.n - b.n) };
}
const BODY = /^(?:head|hair|eyes?|hands?|arms?|legs?|foot|feet|face|neck|back|lap|shoulders?|mouth|voice|heart|bald|beard|knees?)$/;
/** two forms of one word: খড়ের, খড় */
const kin = (a: string, b: string) => { let k = 0; while (k < a.length && a[k] === b[k]) k++; return k >= 3 && k >= Math.min(a.length, b.length) * 0.75; };

export function check(p0: Plan, script: string[]): string[] {
  if (!Array.isArray(p0.people) || !Array.isArray(p0.scenes) || !Array.isArray(p0.places)) return ["people, places and scenes must all be there"];
  const p = complete(p0, script);
  const out: string[] = [], say = (n: number | null, t: string) => out.push(n === null ? t : `scene ${n}: ${t}`);
  const people = new Set(p.people.map((x) => x.id)), things = new Set(p.things.map((x) => x.id)), places = new Set(p.places.map((x) => x.id)), fixed = new Set(p.places.flatMap((x) => x.has ?? [])), loose = [...people, ...things], all = new Set([...loose, ...places, ...fixed]);
  const known = (v: string) => v.split("+").every((x) => all.has(x.trim())), stem = (v: string) => (v.startsWith("far ") ? v.slice(4) : v);
  for (const id of people) if (things.has(id)) say(null, `"${id}" is in people and in things: keep it in one`);
  if (hasMe(script) && !p.people.some((x) => x.narrator || x.id === "me")) say(null, 'the script says "I" or "me": that person is not in people (id "me", narrator true)');
  /** the word is told elsewhere: another form of a name, or in the plain words of the plan */
  const allNames = p.scenes.flatMap((s) => words([...Object.keys(s.names ?? {}), ...(s.actions ?? []).map((a) => a.word ?? "")].join(" "))), lists = words([...p.people, ...p.things, ...p.places].map((x) => `${x.id} ${x.kind} ${x.look ?? ""} ${(x as { wears?: string }).wears ?? ""}`).join(" "));
  const known1 = (w: string, s: Scene) => allNames.some((x) => x === w || kin(x, w)) || [...lists, ...words([...(s.actions ?? []).map((a) => a.does), ...Object.values(s.end), ...Object.values(s.see ?? {}), s.time ?? "", s.air ?? "", s.why ?? ""].join(" "))].some((x) => x === w || (w.length > 3 && kin(x, w)));
  let last: States | null = null, where = "";
  script.forEach((text, i) => {
    const n = i + 1, parts = p.scenes.filter((x) => Number(x.n) === n); if (!parts.length) { say(n, "is missing"); return; }
    const told = new Set<string>(), shown: Scene[] = []; for (const s of parts) {
    if (!places.has(s.place)) say(n, `place "${s.place}" is not in places`);
    const moved = !!where && s.place !== where; where = s.place;
    if (!last && !s.start) say(n, "the first scene needs start"); if (moved && !s.start) say(n, "another place than the scene before: it needs start and why");
    if (last && s.start && !s.why && loose.some((id) => s.start![id] !== undefined && s.start![id] !== last![id])) say(n, "start is not how the scene before ended: say why");
    const from: States = { ...(last ?? {}), ...(s.start ?? {}) };
    for (const [name, st] of [["start", s.start], ["end", s.end]] as const) {
      if (!st) { if (name === "end") say(n, "end is missing"); continue; }
      const lack = loose.filter((id) => typeof st[id] !== "string"); if (lack.length) say(n, `${name} does not say how ${lack.join(", ")} ${lack.length > 1 ? "are" : "is"}`);
      for (const [id, v0] of Object.entries(st)) {
        const v = String(v0).trim().toLowerCase(); if (!all.has(id)) { say(n, `"${id}" in ${name} is in no list`); continue; } if (v === "gone" || !loose.includes(id)) continue;
        const head = v.split(";")[0].trim(), at = WHERE.exec(head)?.[1];
        if (people.has(id)) {
          if (CARRIED.test(head)) { if (!people.has(at ?? "")) say(n, `${id} is "${v}" in ${name}: carried by whom?`); continue; }
          if (!(POSE as readonly string[]).includes(head.split(/\s+/)[0])) say(n, `${id} is "${v}" in ${name}: it must begin with a pose (stand, sit, lie ...)`);
          const beast = !/human|man|woman|boy|girl|child/i.test(p.people.find((x) => x.id === at)?.kind ?? "human"), small = !/human|man|woman|boy|girl|child/i.test(p.people.find((x) => x.id === id)?.kind ?? "human");
          if (at && people.has(at) && /\s(?:on|in)\s/.test(` ${head} `) && !beast && !small) say(n, `${id} is "${v}" in ${name}: nobody sits or stands on a person; name the seat or the ground, or "carried by ${at}"`);
          if (at === id) say(n, `${id} is ${name} "${v}": on itself`);
        } else if (things.has(id) && !/\b(?:on|in|under|above|beside|behind|before|at|around|far|inside|between|against|over|through|from|near|toward|by|to)\b/.test(head)) say(n, `${id} is "${v}" in ${name}: say where it is`);
        if (at && !all.has(at) && !FREE.test(at) && !/^(?:the|a|an|mid|front|half|pieces|two|air|scene|ice|sight|place|place|bed|rain|sun|shade|dark|fire|flames|[a-z]+-air)$/.test(at) && !all.has(head.split(/\s+/).slice(-1)[0])) say(n, `${id} is "${v}" in ${name}: "${at}" is in no list; add it to things or to the place's has`);
        const host = at && loose.includes(at) ? st[at] : undefined; if (host === "gone") say(n, `${id} is "${v}" in ${name}, but ${at} is gone`);
      }
    }
    const acts = Array.isArray(s.actions) ? s.actions : [], end = s.end ?? {};
    for (const a of acts) {
      if (!all.has(a.who)) say(n, `an action is done by "${a.who}", who is in no list`);
      for (const f of ["to", "with"] as const) if (a[f] && !known(stem(String(a[f]))) && !FREE.test(String(a[f]))) say(n, `the action "${a.does}" has ${f} "${a[f]}", which is in no list`);
      if (!(DO as readonly string[]).includes(a.verb)) say(n, `the verb "${a.verb}" is not in the verb list`);
      if (a.word && !norm(text).includes(norm(a.word).trim())) say(n, `the word "${a.word}" is not in the sentence letter by letter`);
      if (loose.includes(a.who) && from[a.who] === "gone" && end[a.who] === "gone" && acts.filter((b) => b.who === a.who).length < 2 && !/come|other/.test(a.verb)) say(n, `${a.who} acts ("${a.does}") but is gone before and after`);
      const t = a.with && things.has(a.with) ? a.with : undefined, after = t ? String(end[t] ?? "") : "", later = acts.slice(acts.indexOf(a) + 1).some((b) => b.with === t || b.to === t || b.who === t);
      if (t && !later) {
        if (/^(?:drop|throw)$/.test(a.verb) && new RegExp(`\\b${a.who} hands?\\b`).test(after)) say(n, `${a.who} drops or throws ${t}, but at the end it is still "${after}"`);
        if (a.verb === "give" && a.to && people.has(a.to) && !after.includes(a.to) && after !== "gone") say(n, `${t} is given to ${a.to}, but at the end it is "${after}"`);
        if (/^(?:take|catch|lift)$/.test(a.verb) && after === from[t] && !after.includes(a.who)) say(n, `${a.who} takes ${t}, but at the end it is where it was: "${after}"`);
      }
      if (a.verb === "leave" && people.has(a.who) && end[a.who] !== "gone" && !moved && !acts.slice(acts.indexOf(a) + 1).some((b) => b.who === a.who)) say(n, `${a.who} leaves, but is still "${end[a.who]}" at the end`);
      if (things.has(a.who) && /sink|sank|burn|break|broke|crack|fall|fell|vanish|disappear|stop|go out|went out|goes out/.test(a.does) && end[a.who] === from[a.who]) say(n, `"${a.does}", but ${a.who} is the same before and after: "${end[a.who]}"`);
    }
    const seen = Object.keys(s.see ?? {}); if (!seen.length) say(n, "see is empty");
    for (const id of seen) { if (!all.has(id)) say(n, `see names "${id}", which is in no list`); else if (loose.includes(id) && end[id] === "gone" && (from[id] ?? "gone") === "gone" && !acts.some((a) => a.who === id || a.with === id)) say(n, `see names ${id}, who is not in this scene; for an absence name the empty place`); }
    for (const [w, id] of Object.entries(s.names ?? {})) if (!known(String(id)) && !BODY.test(String(id)) && !FREE.test(String(id)) && String(id) !== s.air && String(id) !== s.time) say(n, `names: "${w}" means "${id}", which is in no list`);
    for (const [id, f] of Object.entries(s.feel ?? {})) { if (!people.has(id)) say(n, `feel names "${id}", who is not in people`); else if (!(FEEL as readonly string[]).includes(f)) say(n, `feel "${f}" is not in the list`); }
    for (const w of words([...acts.map((a) => a.word ?? ""), ...Object.keys(s.names ?? {}), ...Object.keys(s.not_shown ?? {})].join(" "))) told.add(w); shown.push(s);
    last = Object.fromEntries(loose.map((id) => [id, end[id]])); }
    const left = [...new Set(words(text))].filter((w) => !told.has(w) && !SMALL.has(w) && !shown.some((s) => known1(w, s))); if (left.length) say(n, `these words of the sentence are neither in names, an action nor not_shown: ${left.join(", ")}`);
  });
  for (const x of p.people) if (!p.scenes.some((s) => [s.start?.[x.id], s.end?.[x.id]].some((v) => v && v !== "gone") || s.actions?.some((a) => a.who === x.id))) say(null, `${x.id} is in people but never in the picture`);
  return [...new Set(out)];
}
