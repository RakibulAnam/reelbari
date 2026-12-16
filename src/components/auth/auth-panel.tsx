"use client";
import { ArrowLeft, Loader2, Mail, MailCheck } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { Input, Label } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

/** The official multicolour "G" (Google's sign-in branding asks for this mark on a white button). */
export function GoogleG({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

type Props = {
  demo: boolean;
  /** Where to land after an OAuth redirect, email confirmation or sign-in link. */
  resumePath: string;
  /** Called when signed in without leaving the page (password, or demo Google). */
  onAuthed: (next?: string) => void;
  heading?: string;
  subheading?: string;
  primaryCta?: string;
  /** Element id for the heading, so a dialog can point aria-labelledby at it. */
  headingId?: string;
  compact?: boolean;
};

/**
 * Google first; email + password is a secondary option that opens in place; sign-in links as a fallback.
 * Works against Supabase, or against the local demo backend in demo mode.
 */
export function AuthPanel({
  demo,
  resumePath,
  onAuthed,
  heading = "রিল বানাতে সাইন ইন করুন।",
  subheading = "Sign in to write your script and keep your reels. Your first 15-second reel is free.",
  primaryCta = "Continue",
  headingId = "auth-heading",
  compact,
}: Props) {
  const [view, setView] = useState<"choose" | "email" | "sent">("choose");
  const [mode, setMode] = useState<"signup" | "signin">("signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState<null | "google" | "form" | "magic">(null);
  const [error, setError] = useState<string | null>(null);
  const [magicLink, setMagicLink] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  const callbackUrl = () => `${window.location.origin}/auth/callback?next=${encodeURIComponent(resumePath)}`;

  async function demoCall(body: Record<string, unknown>) {
    const res = await fetch("/api/demo/auth", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, next: resumePath }) });
    const data = (await res.json()) as { error?: string; link?: string; next?: string };
    if (!res.ok) throw new Error(data.error ?? "Something went wrong");
    return data;
  }

  async function google() {
    setLoading("google");
    setError(null);
    try {
      if (demo) {
        await demoCall({ mode: "google" });
        onAuthed();
        return;
      }
      const { error: err } = await createClient().auth.signInWithOAuth({ provider: "google", options: { redirectTo: callbackUrl() } });
      if (err) throw err;
      // The browser now leaves for Google; the callback brings the visitor back to resumePath.
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed");
      setLoading(null);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading("form");
    setError(null);
    try {
      if (demo) {
        await demoCall({ mode, email, password, name });
        onAuthed();
        return;
      }
      const supabase = createClient();
      if (mode === "signin") {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
        onAuthed();
      } else {
        const { data, error: err } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: callbackUrl(), data: { full_name: name } } });
        if (err) throw err;
        if (data.session) onAuthed();
        else setView("sent");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(null);
    }
  }

  async function magic() {
    if (!email) {
      setError("Enter your email first.");
      emailRef.current?.focus();
      return;
    }
    setLoading("magic");
    setError(null);
    try {
      if (demo) {
        const data = await demoCall({ mode: "magic", email });
        setMagicLink(data.link ?? null);
      } else {
        const { error: err } = await createClient().auth.signInWithOtp({ email, options: { emailRedirectTo: callbackUrl() } });
        if (err) throw err;
      }
      setView("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(null);
    }
  }

  if (view === "sent") {
    return (
      <div className="py-2 text-center">
        <MailCheck className="mx-auto h-12 w-12 text-leaf" />
        <h2 id={headingId} className="mt-2 text-[26px] font-extrabold">
          Check your inbox
        </h2>
        <p className="mt-1 text-[16px] text-muted-foreground">
          We sent a link to <b className="text-ink">{email}</b>. Open it on this device and you&apos;ll carry on right where you left off.
        </p>
        {magicLink ? (
          <a href={magicLink} className="press mt-5 flex h-12 items-center justify-center rounded-2xl border-[3px] border-ink bg-marigold text-[17px] font-bold text-ink">
            Open the email and continue
          </a>
        ) : null}
        <button
          className="mt-4 text-[15px] font-bold text-pink"
          onClick={() => {
            setView("email");
            setMagicLink(null);
          }}
        >
          Use a different email
        </button>
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col", compact ? "gap-3" : "gap-4")}>
      <div>
        <h2 id={headingId} className={cn("font-extrabold leading-[1.05] text-ink", compact ? "text-[28px]" : "text-[34px]")}>
          {heading}
        </h2>
        <p className="mt-1.5 text-[15px] text-muted-foreground sm:text-[16px]">{subheading}</p>
      </div>

      <button
        type="button"
        onClick={google}
        disabled={loading !== null}
        className="press flex h-[58px] items-center justify-center gap-3 rounded-2xl border-[3px] border-ink bg-white text-[18px] font-extrabold text-ink shadow-[5px_5px_0_#1a1033] disabled:opacity-60"
      >
        {loading === "google" ? <Loader2 className="h-5 w-5 animate-spin" /> : <GoogleG />}
        {loading === "google" ? "Connecting to Google…" : "Continue with Google"}
      </button>
      {view === "choose" ? <p className="-mt-1 text-center text-[14px] text-muted-foreground">One tap, no password. We only receive your name and email.</p> : null}

      <div className="flex items-center gap-3 text-[14px] font-bold text-muted-foreground">
        <span className="h-0.5 flex-1 bg-border" />
        or
        <span className="h-0.5 flex-1 bg-border" />
      </div>

      {view === "choose" ? (
        <button
          type="button"
          onClick={() => {
            setView("email");
            setTimeout(() => emailRef.current?.focus(), 30);
          }}
          className="press flex h-[50px] items-center justify-center gap-2.5 rounded-2xl border-[2.5px] border-ink bg-background text-[16px] font-bold text-ink"
        >
          <Mail className="h-[18px] w-[18px]" /> Use email and password
        </button>
      ) : (
        <form onSubmit={submit} className="flex animate-[billboard-text_300ms_ease-out] flex-col gap-3">
          {mode === "signup" ? (
            <div className="space-y-1.5">
              <Label htmlFor="ap-name">Your name</Label>
              <Input id="ap-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
          ) : null}
          <div className="space-y-1.5">
            <Label htmlFor="ap-email">Email</Label>
            <Input id="ap-email" ref={emailRef} type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ap-password">Password</Label>
            <Input
              id="ap-password"
              type="password"
              required
              minLength={6}
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button
            type="submit"
            disabled={loading !== null}
            className="press flex h-[52px] items-center justify-center gap-2 rounded-2xl border-[3px] border-ink bg-ink text-[17px] font-extrabold text-marigold shadow-[5px_5px_0_#e5007e] disabled:opacity-60"
          >
            {loading === "form" ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
            {mode === "signup" ? `${primaryCta} with email` : "Sign in with email"}
          </button>
          <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-[14px] font-bold">
            <button type="button" className="text-pink hover:underline" onClick={magic} disabled={loading !== null}>
              {loading === "magic" ? "Sending…" : "Email me a link instead"}
            </button>
            <button
              type="button"
              className="text-pink hover:underline"
              onClick={() => {
                setMode(mode === "signup" ? "signin" : "signup");
                setError(null);
              }}
            >
              {mode === "signup" ? "I have an account" : "New here? Create account"}
            </button>
          </div>
          <button type="button" onClick={() => setView("choose")} className="flex items-center gap-1 self-start text-[14px] font-semibold text-muted-foreground hover:text-ink">
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
        </form>
      )}

      {error ? <p className="rounded-xl border-2 border-ink bg-rose/15 px-3 py-2 text-[15px] font-semibold text-ink">{error}</p> : null}

      <p className="text-[13px] leading-snug text-muted-foreground">
        By continuing you agree to the{" "}
        <Link href="/terms" className="font-semibold text-pink">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="font-semibold text-pink">
          Privacy Policy
        </Link>
        .{demo ? " Demo mode: Google and email sign-in are simulated." : ""}
      </p>
    </div>
  );
}
