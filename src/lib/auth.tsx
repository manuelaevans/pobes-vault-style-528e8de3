import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { markRecoveryPending } from "@/lib/recovery";

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      // A reset link that landed on another page (e.g. the home page) still opens the reset form.
      if (event === "PASSWORD_RECOVERY") {
        markRecoveryPending();
        if (window.location.pathname !== "/reset-password") window.location.assign("/reset-password");
      }
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!session?.user) {
      setIsAdmin(false);
      return;
    }
    // Grants admin to the first signed-in owner; afterwards it only reports status.
    supabase.rpc("claim_admin").then(({ data, error }) => {
      if (cancelled) return;
      if (error) {
        setIsAdmin(false);
        return;
      }
      setIsAdmin(Boolean(data));
    });
    return () => {
      cancelled = true;
    };
  }, [session?.user?.id]);

  return {
    session,
    user: session?.user ?? null,
    loading,
    isAdmin,
    signOut: () => supabase.auth.signOut(),
  };
}
