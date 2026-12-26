import type { Character, SceneTimeline } from "../../remotion/schema";
import { recipeOf } from "../../remotion/recipe";
import { DEFAULT_CHAR } from "../../remotion/stage/play";
import { isAnimal, teamOf } from "./stage/spots";
import { sameIn } from "./rules"; import type { Rec } from "./types";
/** THE SAME AS: three children with the same haircut have hers, a team in the same shirt wears one shirt. What is the same is copied from whoever has it. */
const MADE_OF: [RegExp, string, string][] = [[/\bsnow(?!y owl|y egret| ?leopard)\b/, "#f3f7fb", "#dfe8f1"], [/\b(?:clay|terracotta)\b/, "#b9683f", "#cf8258"], [/\b(?:wooden|wood)\b/, "#b98a55", "#d3aa74"], [/\b(?:paper|origami)\b/, "#f6f1e2", "#e6dec8"], [/\bstone\b/, "#9b9a94", "#b5b3ab"], [/\b(?:golden|gold)\b(?! ?fish| retriever| eagle)/, "#e2b13c", "#f2cf6d"], [/\b(?:tin|metal|iron|steel)\b/, "#9aa5ae", "#bcc5cc"], [/\bstraw\b/, "#dcbf6a", "#ecd892"], [/\bice\b/, "#cfe9f5", "#e6f5fb"]];
/** one of the children is a child, one of the women a woman */
const FEMALE = (id: string) => /girl|wom[ae]n|lad(?:y|ies)|daughter|sister|nurse/.test(id) || /(?:kid|child(?:ren)?|pupil|student)s?\D*2$/.test(id), YOUNG = (id: string) => /kid|child|girl|boy|pupil|toddler/.test(id) && !/cow-?boy/.test(id);
const memberOf = (id: string): Character => ({ ...DEFAULT_CHAR(id), ...(FEMALE(id) ? { gender: "female" } : {}), ...(YOUNG(id) ? { age: "child" } : {}) }) as Character;
export function alike(t: SceneTimeline, rec: Rec): SceneTimeline {
  const chars = [...(t.characters ?? [])]; let any = false;
  for (const b of rec.beats) for (const d of b.deeds) {
    const x = sameIn(d.how ?? "") ?? (/^(?:stand|come|wear|sit|laugh|other|walk|go)$/.test(d.do) ? sameIn(rec.sentences[b.s - 1]?.text ?? "") : undefined); if (!x) continue; const team = teamOf(d.who, rec) ?? [d.who], hair = /^(?:hair|curl|braid)/.test(x);
    /* (whose: the one it was done to, the one it is compared with, else the first who is not of them) */ const cut = rec.beats.filter((q) => q.s <= b.s).flatMap((q) => q.deeds).filter((e) => e.do === "cut" && e.to).map((e) => e.to), of = [d.to, ...(hair ? cut : []), ...rec.cast.map((c) => c.id)].find((w) => w && w !== d.who && !team.includes(w) && chars.some((c) => c.id === w && c.recipe)), from = chars.find((c) => c.id === of); if (!from?.recipe) continue;
    for (const [k, w] of team.entries()) { const i = chars.findIndex((c) => c.id === w), c: Character = i < 0 ? { ...memberOf(w), topColor: ["#3f6fb5", "#c8553d", "#4f9a5b"][k % 3], skin: ["#c68a5e", "#a86f45", "#d9a57b"][k % 3] } : chars[i], own = c.recipe ?? recipeOf(c), like = new RegExp(x.replace(/s$|es$/, "").replace("uniform", "."), "i"), worn = from.recipe.garments.filter((g) => (/^(?:clothes|uniform)/.test(x) ? /^(?:top|bottom|outer|full)$/.test(g.slot) : like.test(g.what) || /^(?:hat|cap)/.test(x) && g.slot === "head"));
      if (!hair && !worn.length) continue; const recipe = hair ? { ...own, hair: structuredClone(from.recipe.hair), garments: own.garments.filter((g) => g.slot !== "head") } : { ...own, garments: [...worn, ...own.garments.filter((g) => !worn.some((q) => q.slot === g.slot))].slice(0, 6) }, made = { ...c, ...(hair ? { hair: from.hair, hairColor: from.hairColor } : { topColor: from.topColor }), recipe } as Character; if (i < 0) chars.push(made); else chars[i] = made; any = true; }
  }
  for (const c of rec.cast) for (const w of teamOf(c.id, rec) ?? []) if (!isAnimal(c.id) && (FEMALE(w) || YOUNG(w)) && !chars.some((q) => q.id === w)) { chars.push(memberOf(w)); any = true; }
  /* (a dog of snow is as white as snow, a horse of clay is clay: an animal somebody made has the colour of what it is made of) */
  const things = (t.things ?? []).map((x) => { const r = x.recipe, c = r && x.creature ? MADE_OF.find(([m]) => m.test(x.id) || m.test((x.what ?? "").split(/[,;]| with /)[0])) : undefined; if (!r || !c) return x; any = true; return { ...x, recipe: { ...r, colors: { ...r.colors, skin: c[1], second: c[2], pattern: "none" as const } } }; });
  return any ? { ...t, characters: chars, things } : t;
}
