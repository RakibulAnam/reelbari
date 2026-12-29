import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";

/**
 * Whose voices are being made. Google keeps every designed voice until it is deleted, 200 at most in a project, so a
 * designed voice belongs to ONE reel: it is made for it, used for its lines, and deleted when they are recorded
 * (release.ts). Nothing is shared between reels, so deleting one reel's voices can never take another's.
 */
export type ReelVoices = {
  id: string;
  /** briefs whose voice could not be made in time: all of their lines go to the backup voice, not some of them */
  failed: Set<string>;
  /** the last voice designed without trouble, per gender and language */
  good: Map<string, string>;
  /** the reel is finished: a voice that arrives now is deleted at once */
  closed: boolean;
};
const scope = new AsyncLocalStorage<ReelVoices>();
const fresh = (id: string): ReelVoices => ({ id, failed: new Set(), good: new Map(), closed: false });
const nobody = fresh("");

export const reelVoicesOf = (): ReelVoices => scope.getStore() ?? nobody;
export const inReel = <T>(id: string, fn: (own: ReelVoices) => Promise<T>): Promise<T> => { const own = fresh(id); return scope.run(own, () => fn(own)); };

/** The name a voice gets at Google. The tag says this app made it for a reel, so the clean-up touches nothing else. */
export const voiceName = (gender: string, language: string) => { const { id } = reelVoicesOf(); return `reelbari-${id ? `r${createHash("sha1").update(id).digest("hex").slice(0, 10)}-` : ""}${gender}-${language}`; };
export const isReelVoice = (name: unknown) => typeof name === "string" && /^reelbari-r[0-9a-f]{10}-(?:male|female)-(?:bn|en)$/.test(name);
