import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { abandonSignOut, performSignOut } from "@/lib/sign-out";

export const Route = createFileRoute("/logout")({
  head: () => ({ meta: [
    { title: "Sign out — NectarGIVE Wallet" },
    { name: "description", content: "Sign out of your NectarGIVE account." },
    { property: "og:title", content: "Sign out — NectarGIVE Wallet" },
    { property: "og:description", content: "Sign out of your NectarGIVE account." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: LogoutPage,
});

function LogoutPage() {
  const navigate = useNavigate();
  const [problem, setProblem] = useState<"failed" | "unknown" | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setProblem(null);
    (async () => {
      // Confirms the local session is really gone before leaving. Honest Money
      // members are then sent to honest.money/logout too (honest.money/api,
      // "Signing out"), so the next tap on "Sign in" doesn't sign them straight back in.
      const outcome = await performSignOut(supabase.auth, window.location.origin);
      if (cancelled) return;
      if (outcome.kind === "failed" || outcome.kind === "unknown") { setProblem(outcome.kind); return; }
      if (outcome.kind === "honest-money") { window.location.replace(outcome.url); return; }
      navigate({ to: "/", replace: true });
    })();
    return () => { cancelled = true; };
  }, [navigate, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 text-center text-foreground">
      {problem ? (
        <div className="max-w-sm">
          <p className="font-display text-xl">
            {problem === "failed" ? "We couldn't finish signing you out." : "We couldn't confirm sign-out."}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {problem === "failed"
              ? "Your account is still signed in on this device. Check your connection and try again."
              : "This device couldn't check whether your account is still signed in. Check your connection and try again."}
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <Button onClick={retry} className="rounded-full">Try again</Button>
            <Button asChild variant="outline" className="rounded-full">
              <Link to="/wallet" onClick={abandonSignOut}>Back to wallet</Link>
            </Button>
          </div>
        </div>
      ) : (
        <p className="flex items-center gap-2 font-mono text-sm uppercase tracking-widest opacity-70">
          <Loader2 className="h-4 w-4 animate-spin" /> Signing you out…
        </p>
      )}
    </div>
  );
}
