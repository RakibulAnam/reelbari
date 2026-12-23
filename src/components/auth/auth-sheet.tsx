"use client";
import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useSay } from "@/components/lang";
import { AuthPanel } from "./auth-panel";
import { ReelStub } from "./reel-stub";

export type DraftSummary = { templateId: string; templateName: string; topic: string; meta?: string };

/**
 * "Reel ticket" sign-in sheet, shown at the last step of making a reel. The reel the visitor set up is
 * the ticket stub; Google is the main way in; email + password opens in place.
 */
export function AuthSheet({
  open,
  onClose,
  onAuthed,
  summary,
  demo,
  resumePath,
}: {
  open: boolean;
  onClose: () => void;
  onAuthed: () => void;
  summary: DraftSummary;
  demo: boolean;
  resumePath: string;
}) {
  const { t } = useSay();
  const dialog = useRef<HTMLDivElement>(null);
  // the page gives a new onClose each time it draws: read here, so that the focus moves once, when the sheet opens,
  // and never away from a box somebody is typing in
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const timer = setTimeout(() => dialog.current?.querySelector<HTMLElement>("button[type=button]:not([data-close])")?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close.current();
      if (e.key === "Tab" && dialog.current) {
        const f = dialog.current.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], input");
        if (f.length === 0) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      prev?.focus();
    };
  }, [open]);

  if (!open) return null;

  // Portal to <body>: the sheet opens from inside the new-reel <form>, and forms must not nest.
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/55 backdrop-blur-sm sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-heading"
        className="relative flex max-h-[94svh] w-full max-w-[820px] animate-[sheet-up_280ms_ease-out] flex-col overflow-y-auto rounded-t-[28px] border-4 border-b-0 border-ink bg-card shadow-[0_-8px_0_#1a1033] sm:flex-row sm:overflow-hidden sm:rounded-[28px] sm:border-b-4 sm:shadow-[10px_10px_0_#1a1033]"
      >
        <ReelStub summary={summary} />
        <div className="flex-1 overflow-y-auto bg-card p-5 sm:p-8">
          <AuthPanel demo={demo} resumePath={resumePath} onAuthed={onAuthed} headingId="sheet-heading" compact />
        </div>
        <button
          type="button"
          onClick={onClose}
          data-close
          aria-label={t("বন্ধ করুন", "Close")}
          className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full border-[3px] border-ink bg-card sm:right-4 sm:top-4"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>,
    document.body,
  );
}
