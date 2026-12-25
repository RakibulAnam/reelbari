/** what the storyteller planned for a scene (own/notebookDoodle.ts), read leniently: what cannot be read is left out */
export type Lay = "rule" | "road" | "map" | "stand" | "bigsmall" | "again" | "house" | "margin" | "navy" | "whole" | "bare" | "scribble";
export type Kind = "arrow" | "ring" | "cross" | "measure" | "underline" | "tick" | "vs" | "xray";
export type Note = { t: number; kind: Kind; to?: string };
export type Pic = { t: number; d: number; id: string; n: number; lay: Lay; go: [number, number]; pen: number; notes: Note[] };
export type Own = { page: number; turned: boolean; grave: boolean; tense: boolean; punct?: "?" | "!"; pics: Pic[] };
const LAYS = new Set(["rule", "road", "map", "stand", "bigsmall", "again", "house", "margin", "navy", "whole", "bare", "scribble"]), KINDS = new Set(["arrow", "ring", "cross", "measure", "underline", "tick", "vs", "xray"]), num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
export function readOwn(raw: unknown): Own | null {
  const r = raw as { page?: unknown; turned?: unknown; grave?: unknown; tense?: unknown; punct?: unknown; pics?: unknown } | null; if (!r || typeof r !== "object" || !Array.isArray(r.pics)) return null;
  const pics = r.pics.flatMap((q): Pic[] => { const p = q as Record<string, unknown> | null; if (!p || !num(p.t) || !num(p.d) || !LAYS.has(String(p.lay))) return []; const go = Array.isArray(p.go) && num(p.go[0]) && num(p.go[1]) ? ([p.go[0], p.go[1]] as [number, number]) : ([0, 0] as [number, number]); return [{ t: p.t, d: p.d, id: String(p.id ?? ""), n: num(p.n) ? p.n : 0, lay: p.lay as Lay, go, pen: num(p.pen) ? p.pen : 0, notes: (Array.isArray(p.notes) ? p.notes : []).flatMap((n): Note[] => (n && num(n.t) && KINDS.has(String(n.kind)) ? [{ t: n.t, kind: n.kind, ...(typeof n.to === "string" ? { to: n.to } : {}) }] : [])) }]; }).sort((a, b) => a.t - b.t);
  return { page: num(r.page) ? r.page : 0, turned: !!r.turned, grave: !!r.grave, tense: !!r.tense, ...(r.punct === "?" || r.punct === "!" ? { punct: r.punct } : {}), pics };
}
/** how long the shot of the page drawn last is, and who speaks in it (Stage.tsx draws the page and the pen over it in one go) */
export const now: { dur: number; lead?: string; hush: boolean; /** the small town is drawn: only there a cross says where */ map: boolean; /** people on the bare page: nothing there to point at */ bare: boolean; /** water, fire or a fight of the whole world: no scrawls beside that */ world: boolean } = { dur: 0, hush: false, map: false, bare: false, world: false };
