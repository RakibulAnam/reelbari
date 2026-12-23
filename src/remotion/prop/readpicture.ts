import type { PicItem, PictureKind, PictureSpec } from "./picture";

/** A picture from whatever a model or a stored reel holds, put right: unknown kinds, bad numbers and nameless items go. Never throws. */
export const PICTURE_WORDS: [PictureKind, RegExp][] = [["worldmap", /world ?map/], ["map", /map/], ["photo", /photo|portrait|snapshot/], ["painting", /paint|canvas/], ["drawing", /draw|sketch|doodle|crayon/], ["chalk", /chalk|tally/], ["writing", /writ|letter|text|sign|graffiti/], ["stain", /stain|spill|splash/], ["screen", /screen|tv|video|film|game/], ["patch", /patch|sticker|badge|emblem/], ["prints", /print/]];
const num = (v: unknown, lo: number, hi: number): number | undefined => { const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? parseFloat(v) : NaN; return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n > 1 && hi <= 1 && n <= 100 ? n / 100 : n)) : undefined; };
const str = (v: unknown, n: number): string | undefined => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : undefined), hex = (v: unknown): string | undefined => { const s = str(v, 9); return s && /^#[0-9a-f]{6}$/i.test(s) ? s.toLowerCase() : undefined; };
export function readPicture(raw: unknown): PictureSpec | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined; const o = raw as Record<string, unknown>;
  const said = String(o.kind ?? o.type ?? "").toLowerCase().trim(), kind = PICTURE_WORDS.find(([k]) => k === said)?.[0] ?? PICTURE_WORDS.find(([, re]) => re.test(said))?.[0]; if (!kind) return undefined;
  const items: PicItem[] = (Array.isArray(o.items) ? o.items : []).slice(0, 10).flatMap((x): PicItem[] => {
    if (typeof x === "string" && x.trim()) return [{ what: x.trim().slice(0, 40) }]; if (!x || typeof x !== "object" || Array.isArray(x)) return [];
    const q = x as Record<string, unknown>, who = str(q.who, 24)?.toLowerCase(), what = str(q.what, 40) ?? (who ? "person" : undefined); if (!what) return [];
    const at = { x: num(q.x, 0.02, 0.98), y: num(q.y, 0.05, 1), size: num(q.size, 0.06, 1), color: hex(q.color), holds: str(q.holds, 40), holdsColor: hex(q.holdsColor) }, out: PicItem = { what: /^(?:person|people|man|woman|boy|girl|child|figure)$/i.test(what) ? "person" : what };
    for (const [k, v] of Object.entries(at)) if (v !== undefined) Object.assign(out, { [k]: v });
    if (who) out.who = who; if (q.look && typeof q.look === "object" && typeof (q.look as { skin?: unknown }).skin === "string" && typeof (q.look as { hairStyle?: unknown }).hairStyle === "string") out.look = q.look as PicItem["look"];
    if (q.young === true || /^(?:boy|girl|child)$/i.test(what)) out.young = true; if (q.old === true) out.old = true; if (q.female === true || /^(?:woman|girl)$/i.test(what)) out.female = true; if (q.pose === "sit" || q.pose === "wave") out.pose = q.pose;
    return [out];
  });
  const out: PictureSpec = { kind, items }, text = str(o.text, 60), paper = hex(o.paper), color = hex(o.color), back = o.back === "" ? "" : str(o.back, 60), wrapped = o.wrapped === true ? "#d9cfb4" : hex(o.wrapped);
  if (text) out.text = text; if (paper) out.paper = paper; if (color) out.color = color; if (o.faded === true) out.faded = true; if (back !== undefined) out.back = back; if (wrapped) out.wrapped = wrapped; if (hex(o.frame)) out.frame = hex(o.frame)!;
  if (o.indoors && typeof o.indoors === "object") out.indoors = { wall: hex((o.indoors as { wall?: unknown }).wall), floor: hex((o.indoors as { floor?: unknown }).floor) };
  return items.length || ["chalk", "worldmap", "prints", "stain", "writing"].includes(kind) || out.text ? out : undefined;
}
