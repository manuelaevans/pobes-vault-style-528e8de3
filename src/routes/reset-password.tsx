import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page";
import { supabase } from "@/integrations/supabase/client";
import {
  clearRecoveryPending,
  isRecoveryPending,
  markRecoveryPending,
  parseRecoveryLink,
} from "@/lib/recovery";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Reset Password — Pobe's Vault" },
      { name: "description", content: "Choose a new password for your Pobe's Vault account." },
      { property: "og:title", content: "Reset Password — Pobe's Vault" },
      { property: "og:description", content: "Choose a new password for your account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

type Status = "checking" | "ready" | "invalid";

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<Status>("checking");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const ready = () => {
      if (cancelled) return;
      markRecoveryPending();
      setStatus("ready");
    };
    const invalid = (msg?: string) => {
      if (cancelled) return;
      if (msg) setLinkError(msg);
      setStatus("invalid");
    };

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") ready();
    });

    const link = parseRecoveryLink(window.location.search, window.location.hash);

    (async () => {
      if (link.kind === "error") return invalid(link.message);
      if (link.kind === "token_hash") {
        const { error } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: link.tokenHash });
        return error ? invalid(error.message) : ready();
      }
      if (link.kind === "code") {
        const { error } = await supabase.auth.exchangeCodeForSession(link.code);
        if (!error) return ready();
      }
      // Implicit links (#access_token=…&type=recovery) are read by the sign-in system itself;
      // wait for it, then confirm a recovery session is active.
      const { data } = await supabase.auth.getSession();
      if (data.session && (link.kind !== "none" || isRecoveryPending())) return ready();
      invalid();
    })();

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  const input =
    "h-11 w-full rounded-sm border border-border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-gold focus:outline-none";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) {
      toast.error("Passwords do not match");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      clearRecoveryPending();
      await supabase.auth.signOut();
      toast.success("Password updated. Log in with your new password.");
      navigate({ to: "/login", search: { mode: "signin" } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update password");
    } finally {
      setBusy(false);
    }
  };

  if (status === "checking") {
    return (
      <>
        <PageHeader eyebrow="My Account" title="Reset Password" />
        <p className="mx-auto max-w-md px-4 py-10 text-center text-sm text-muted-foreground">
          Checking your reset link…
        </p>
      </>
    );
  }

  if (status === "invalid") {
    return (
      <>
        <PageHeader eyebrow="My Account" title="Reset Password" />
        <div className="mx-auto max-w-md px-4 py-10 text-center">
          <p className="text-sm text-muted-foreground">
            {linkError
              ? "This reset link has expired or was already used. Please request a new one."
              : "This page only works from the reset link we email you. Request a new link from the sign-in page."}
          </p>
          <Link
            to="/login"
            search={{ mode: "forgot" }}
            className="label-xs mt-5 inline-block rounded-sm bg-gold px-5 py-3 text-gold-foreground"
          >
            Request a new link
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="My Account"
        title="Choose a New Password"
        subtitle="Enter a new password for your account."
      />
      <form onSubmit={submit} className="mx-auto max-w-md space-y-4 px-4 py-10">
        <div>
          <label className="label-xs text-muted-foreground" htmlFor="password">
            New Password
          </label>
          <input
            id="password"
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={input + " mt-1"}
          />
        </div>
        <div>
          <label className="label-xs text-muted-foreground" htmlFor="confirm">
            Confirm New Password
          </label>
          <input
            id="confirm"
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className={input + " mt-1"}
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="label-xs w-full rounded-sm bg-gold py-3 text-gold-foreground disabled:opacity-60"
        >
          {busy ? "Updating…" : "Update Password"}
        </button>
      </form>
    </>
  );
}
