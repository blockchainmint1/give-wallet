import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { hmeLogoutUrl, markHmeSignedOut } from "@/lib/hme";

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

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // A member who signed in with Honest Money is still signed in at
      // honest.money after our own sign-out; honest.money/api asks every site to
      // end that session too, or the next tap on "Sign in" signs them right back in.
      let hmeMember = false;
      try {
        const { data } = await supabase.auth.getSession();
        hmeMember = Boolean(data.session?.user.app_metadata?.["hme_member_id"]);
      } catch {
        // ignore: a missing session simply means a local sign-out
      }
      try {
        await supabase.auth.signOut();
      } catch {
        // ignore
      }
      if (cancelled) return;
      if (hmeMember) {
        markHmeSignedOut();
        window.location.replace(hmeLogoutUrl(window.location.origin));
        return;
      }
      navigate({ to: "/", replace: true });
    })();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
      <p className="font-mono text-sm uppercase tracking-widest opacity-70">
        Signing you out…
      </p>
    </div>
  );
}
