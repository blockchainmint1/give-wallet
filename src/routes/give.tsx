import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, Heart, Search, Star } from "lucide-react";
import { toast } from "sonner";
import { BottomNav, BottomNavSpacer } from "@/components/bottom-nav";
import { SiteFooter } from "@/components/site-footer";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { findByCode, searchCharities, type Charity } from "@/lib/give/charities";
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
  const { list, chosen, saving, save, isFavorite, favorite, unfavorite } = useGive();

  // A "support this cause" link opens the wallet, which asks before anything changes.
  useEffect(() => {
    if (captureGiveLink()) void navigate({ to: "/wallet" });
  }, [navigate]);

  const results = useMemo(() => searchCharities(q, list), [q, list]);
  const suggestions = list.filter((c) => c.featured);
  const current = list.find((c) => c.code === chosen) ?? null;
  const choose = (c: Charity) => void save(c);
  const row = (c: Charity) => (
    <CharityRow key={c.code} c={c} chosen={chosen === c.code} favorite={isFavorite(c.code)} onChoose={choose}
      onFavorite={() => (isFavorite(c.code) ? unfavorite(c.code) : favorite(c.code))} />
  );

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

        <Card className="border-white/12 bg-white/5 p-4">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">You're supporting</p>
          {current ? (
            <div className="mt-2 flex items-center gap-3">
              <Heart className="h-5 w-5 text-primary" />
              <span className="font-display text-lg uppercase tracking-wide">{current.name}</span>
            </div>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">No cause picked yet. Choose one below.</p>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            When you pay at a store in the giving program, 8% goes to your cause, 2% supports the program, and the store gets 90%. It's paid in full.
            With no cause picked, your payments go fully to the store.
            {" "}At the usual 10% store discount, purchases must be at least $0.50 so both giving shares reach one cent. A store may set a higher minimum.
          </p>
          {current && (
            <Button size="sm" variant="ghost" className="mt-2 px-0" disabled={saving} onClick={() => void save(null)}>
              Stop giving
            </Button>
          )}
        </Card>

        <section className="space-y-2">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Have a code?</p>
          <div className="flex gap-2">
            <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. CCV" className="uppercase" onKeyDown={(e) => e.key === "Enter" && applyCode()} />
            <Button onClick={applyCode} disabled={!code.trim()}>Use code</Button>
          </div>
        </section>

        <section className="space-y-2">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Suggested</p>
          {suggestions.map(row)}
        </section>

        <section className="space-y-2">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Search</p>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Church or charity name" className="pl-9" />
          </div>
          {results.length ? (
            results.map(row)
          ) : (
            <p className="text-sm text-muted-foreground">No matches yet. More causes are on the way.</p>
          )}
        </section>
      </main>
      <SiteFooter />
      <BottomNavSpacer />
      <BottomNav />
    </div>
  );
}

function CharityRow({ c, chosen, favorite, onChoose, onFavorite }: { c: Charity; chosen: boolean; favorite: boolean; onChoose: (c: Charity) => void; onFavorite: () => void }) {
  return (
    <Card className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-2 border-white/12 bg-white/5 p-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
        <Heart className="h-5 w-5" />
      </span>
      <span className="min-w-0">
        <span className="block font-display text-base uppercase tracking-wide">{c.name}</span>
        <span className="block text-xs text-muted-foreground">{[c.city, c.code !== c.address ? `code ${c.code}` : ""].filter(Boolean).join(" · ")}</span>
      </span>
      <Button size="icon" variant="ghost" aria-pressed={favorite || chosen} disabled={chosen} onClick={onFavorite}
        aria-label={favorite || chosen ? `Remove ${c.name} from favorites` : `Add ${c.name} to favorites`}>
        <Star className={`h-5 w-5 ${favorite || chosen ? "fill-current text-primary" : "text-muted-foreground"}`} />
      </Button>
      {chosen ? (
        <span className="flex items-center gap-1 text-xs text-primary"><Check className="h-4 w-4" />Chosen</span>
      ) : (
        <Button size="sm" variant="outline" onClick={() => onChoose(c)}>Choose</Button>
      )}
    </Card>
  );
}
