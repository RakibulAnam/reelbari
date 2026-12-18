/**
 * Which voice suppliers are switched on, and in what order (MASTER §2.8 supplier table, D4).
 *
 * A supplier is active only when its key is set; nothing here calls out. Default order: Azure Neural (licensed, the
 * only native Bangladeshi man), Google Chirp 3 HD (licensed, 16 men), then Edge (free, drafts only, always present as
 * the last resort). Gemini designed voices join only when VOICE_SUPPLIERS names "gemini" (untested for presets).
 * VOICE_SUPPLIERS="chirp,azure,edge" reorders. Read lazily so a script can set env before calling.
 */
import type { SupplierId } from "./presets";

const read = (name: string): string | undefined => {
  const v = process.env[name];
  if (!v || !v.trim() || v.includes("YOUR_") || v.startsWith("your-")) return undefined;
  return v.trim();
};

export const supplierKeys = {
  azure: () => ({ key: read("AZURE_SPEECH_KEY"), region: read("AZURE_SPEECH_REGION") ?? "eastus" }),
  chirp: () => ({ key: read("GOOGLE_TTS_API_KEY") }),
  gemini: () => ({ key: read("GEMINI_API_KEY") }),
};

export const ALL_SUPPLIERS: readonly SupplierId[] = ["azure", "chirp", "gemini", "edge"];
const DEFAULT_ORDER: readonly SupplierId[] = ["azure", "chirp", "edge"];

export function supplierHasKey(s: SupplierId): boolean {
  if (s === "edge") return read("VOICE_NO_EDGE") !== "1";
  return Boolean(supplierKeys[s]().key);
}

/** The active suppliers in fallback order. Edge stays last unless VOICE_NO_EDGE=1, so a reel always gets a voice. */
export function supplierOrder(): SupplierId[] {
  const wanted = read("VOICE_SUPPLIERS")?.split(",").map((s) => s.trim().toLowerCase()).filter((s): s is SupplierId => (ALL_SUPPLIERS as readonly string[]).includes(s)) ?? [...DEFAULT_ORDER];
  const order = wanted.filter((s, i, l) => l.indexOf(s) === i).filter(supplierHasKey);
  if (!order.includes("edge") && supplierHasKey("edge")) order.push("edge");
  return order;
}
