import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { BottomNav, BottomNavSpacer } from "@/components/bottom-nav";
import { SiteFooter } from "@/components/site-footer";
import { GiveView } from "@/components/give/give-view";
import { findByCode, type Charity } from "@/lib/give/charities";
import { captureGiveLink } from "@/lib/give/favorites";
import { useGive } from "@/lib/give/use-give";

export const Route = createFileRoute("/give")({
  head: () => ({
    meta: [
      { title: "Give — Choose a cause | NectarGIVE" },
      { name: "description", content: "Pick a church or charity to support. A share of every eGiving purchase goes to them." },
      { property: "og:title", content: "Give — Choose a cause | NectarGIVE" },
      { property: "og:description", content: "Pick a church or charity to support with your everyday spending." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GivePage,
});

function GivePage() {
  const [q, setQ] = useState("");
  const [code, setCode] = useState("");
  const navigate = useNavigate();
  const { list, listState, chosen, check, recheck, saving, save, isFavorite, favorite, unfavorite } = useGive();

  // A "support this cause" link opens the wallet, which asks before anything changes.
  useEffect(() => {
    if (captureGiveLink()) void navigate({ to: "/wallet" });
  }, [navigate]);

  const choose = (c: Charity) => void save(c);

  function applyCode() {
    const c = findByCode(code, list);
    if (!c) return toast.error("We couldn't find that code. Check it and try again.");
    setCode("");
    choose(c);
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <main className="mx-auto max-w-md space-y-6 px-4 pb-6 pt-5">
        <div className="flex items-center gap-3">
          <Link to="/wallet" aria-label="Back to wallet" className="rounded-full p-2 hover:bg-white/10">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="font-display text-3xl uppercase tracking-wide">Give</h1>
        </div>

        <GiveView
          list={list}
          listState={listState}
          saved={chosen}
          check={check}
          onRecheck={recheck}
          saving={saving}
          q={q}
          code={code}
          onQ={setQ}
          onCode={setCode}
          onUseCode={applyCode}
          onChoose={choose}
          onStop={() => void save(null)}
          isFavorite={isFavorite}
          onFavorite={(c) => (isFavorite(c.code) ? unfavorite(c.code) : favorite(c.code))}
        />
      </main>
      <SiteFooter />
      <BottomNavSpacer />
      <BottomNav />
    </div>
  );
}
