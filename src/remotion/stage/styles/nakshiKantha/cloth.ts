/**
 * What the storyteller planned for a scene (own/nakshiKantha.ts), as this style draws it: which picture lies where on the
 * cloth, and what the border does meanwhile. Reading is lenient: what cannot be read is left out.
 */
export type Motif = "lotus" | "paddy" | "wave" | "fish" | "diamond" | "eye" | "scorpion" | "ladder" | "wheel" | "amulet" | "star" | "pen" | "flag" | "ball";
export type Does = "flow" | "count" | "look" | "echo" | "gossip" | "break" | "unpick" | "close" | "gate";
export type Lay = "field" | "storeys" | "lanes" | "map" | "column" | "bigsmall" | "patch" | "bare" | "rows" | "quilt" | "tree" | "medal";
export type Edge = { motif: Motif; does: Does; t: number; d: number; dir: 1 | -1; who?: string; dye?: Dye; was?: Dye };
export type Dye = "madder" | "indigo" | "slate" | "turmeric";
export type Pic = { t: number; d: number; id: string; n: number; lay: Lay; now: number; thread?: string; pucker?: number };
export type Own = { border: Edge; pics: Pic[]; at: [number, number]; again: boolean };
const LAYS = new Set(["field", "storeys", "lanes", "map", "column", "bigsmall", "patch", "bare", "rows", "quilt", "tree", "medal"]), DOES = new Set(["flow", "count", "look", "echo", "gossip", "break", "unpick", "close", "gate"]), DYES = new Set(["madder", "indigo", "slate", "turmeric"]), num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
export function readOwn(raw: unknown): Own | null {
  const r = raw as { at?: unknown; again?: unknown; border?: Partial<Edge>; pics?: unknown[] } | null; if (!r || typeof r !== "object") return null; const b = r.border ?? {};
  const pics = (Array.isArray(r.pics) ? r.pics : []).flatMap((q): Pic[] => { const p = q as { t?: unknown; d?: unknown; id?: unknown; n?: unknown; lay?: unknown; lanes?: { now?: unknown }; thread?: unknown; pucker?: unknown }; return p && num(p.t) && num(p.d) && LAYS.has(String(p.lay)) ? [{ t: p.t, d: p.d, id: String(p.id ?? ""), n: num(p.n) ? p.n : 0, lay: p.lay as Lay, now: num(p.lanes?.now) ? p.lanes.now : 0, ...(typeof p.thread === "string" ? { thread: p.thread } : {}), ...(num(p.pucker) ? { pucker: p.pucker } : {}) }] : []; }).sort((a, c) => a.t - c.t);
  const at = Array.isArray(r.at) && num(r.at[0]) && num(r.at[1]) ? ([r.at[0], r.at[1]] as [number, number]) : ([0, 0] as [number, number]);
  return { at, again: !!r.again, pics, border: { motif: (b.motif ?? "lotus") as Motif, does: DOES.has(String(b.does)) ? (b.does as Does) : "flow", t: num(b.t) ? b.t : 0, d: num(b.d) ? Math.max(0.02, b.d) : 1, dir: b.dir === -1 ? -1 : 1, ...(typeof b.who === "string" ? { who: b.who } : {}), ...(DYES.has(String(b.dye)) ? { dye: b.dye as Dye } : {}), ...(DYES.has(String(b.was)) ? { was: b.was as Dye } : {}) } };
}
/** the field inside the border */
export const FIELD = { x: 34, y: 132, w: 1012, h: 1656 } as const, STRIP = 132, SIDE = 34;
/** how long the shot of the page drawn last is, frames: the border is told no length of its own (Stage.tsx draws both in one go) */
export const now = { dur: 0 };
