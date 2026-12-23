"use client";
import { Loader2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSay } from "@/components/lang";

/** Deletes a script or a reel for good, after asking. */
export function DeleteReel({ id, title }: { id: string; title: string }) {
  const { t, err } = useSay(), router = useRouter();
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  async function remove() {
    if (!window.confirm(t(`“${title}” চিরতরে মুছে যাবে: স্ক্রিপ্ট, কণ্ঠ আর ভিডিও। মুছবেন?`, `“${title}” will be gone for good: script, voices and video. Delete it?`))) return;
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error);
      router.refresh();
    } catch (e) { setError(err(e)); setBusy(false); }
  }
  return (
    <>
      <button type="button" onClick={() => void remove()} disabled={busy} data-delete={id} aria-label={t(`“${title}” মুছুন`, `Delete “${title}”`)} className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-xl text-muted-foreground hover:bg-muted hover:text-destructive">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-[18px] w-[18px]" />}
      </button>
      {error ? <p role="alert" className="w-full text-[14px] font-semibold text-destructive">{error}</p> : null}
    </>
  );
}
