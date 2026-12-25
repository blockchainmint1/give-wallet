import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Check, Heart, Plus, ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { captureGiveLink, clearPendingLink, GIVE_LINK_EVENT, matchCauseFromLink, readPendingLink, shouldAskForCause } from "@/lib/give/favorites";
import { ChooseCauseDialog } from "./choose-cause-dialog";
import type { Charity } from "@/lib/give/charities";

// "Not now" lasts until the wallet is next opened (a reload locks it and clears this).
let skippedThisVisit = false;
import { useGive } from "@/lib/give/use-give";

/** Wallet-home "Giving" section: favorite causes, the active one, and a cause offered by a link. */
export function GiveFavoritesCard({ onScan, holdPrompt = false }: { onScan: () => void; holdPrompt?: boolean }) {
  const g = useGive();
  const [linkText, setLinkText] = useState<string | null>(null);
  const [skipped, setSkipped] = useState(skippedThisVisit);
  const skip = (v: boolean) => { skippedThisVisit = v; setSkipped(v); };

  useEffect(() => {
    captureGiveLink();
    setLinkText(readPendingLink());
    // A cause code scanned with the camera: show it, and bring the first-time step back if it was set aside.
    const onOffer = () => { setLinkText(readPendingLink()); skip(false); };
    window.addEventListener(GIVE_LINK_EVENT, onOffer);
    return () => window.removeEventListener(GIVE_LINK_EVENT, onOffer);
  }, []);

  const offered = linkText && g.listState === "verified" ? matchCauseFromLink(linkText, g.list) : null;
  const done = () => { clearPendingLink(); setLinkText(null); };
  const active = (c: { code: string; address: string }) => g.isChosen(c as Charity);
  const ask = !holdPrompt && shouldAskForCause({ unlocked: g.unlocked, savedKnown: g.savedKnown, chosen: g.chosen, listReady: g.listState === "verified", skipped });

  return (
    <Card className="space-y-3 border-white/12 bg-white/5 p-5 backdrop-blur-xl">
      <div className="flex items-center justify-between">
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Giving</p>
        <Link to="/give" className="inline-flex items-center gap-1 text-xs text-primary">
          <Plus className="h-3 w-3" /> Add a cause
        </Link>
      </div>

      {linkText && g.listState !== "loading" && (
        offered ? (
          active(offered) ? (
            <div className="space-y-2 rounded-xl border border-primary/40 bg-primary/10 p-3" role="status">
              <p className="text-sm">You're already supporting {offered.name}.</p>
              <Button size="sm" variant="ghost" className="px-0" onClick={done}>OK</Button>
            </div>
          ) : (
            <div className="space-y-2 rounded-xl border border-primary/40 bg-primary/10 p-3" role="group" aria-label={`Support ${offered.name}?`}>
              <p className="text-sm font-medium">Support {offered.name}?</p>
              <p className="text-xs text-muted-foreground">Your link suggested this cause. Nothing changes unless you choose it here.</p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" disabled={g.saving} onClick={async () => { if (await g.save(offered)) done(); }}>Support this cause</Button>
                <Button size="sm" variant="outline" onClick={() => { g.favorite(offered.code); done(); }}>Just add to favorites</Button>
                <Button size="sm" variant="ghost" onClick={done}>Not now</Button>
              </div>
            </div>
          )
        ) : (
          <div className="space-y-2 rounded-xl border border-white/10 bg-black/20 p-3" role="status">
            <p className="text-sm">We couldn't find the cause from your link. You can pick one from the list.</p>
            <Button size="sm" variant="ghost" className="px-0" onClick={done}>Dismiss</Button>
          </div>
        )
      )}

      {g.listState === "loading" ? (
        <p className="text-sm text-muted-foreground">Loading causes…</p>
      ) : g.favoriteCauses.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {g.listState === "unavailable" ? "We couldn't load the list of causes just now." : "Add a church, school or charity and a share of your purchases at Give stores goes to them."}
        </p>
      ) : (
        <>
          {g.favoriteCauses.map((c) => {
            const on = active(c);
            return (
              <button key={c.code} type="button" disabled={on || g.saving} aria-pressed={on} onClick={() => void g.save(c)}
                className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-left transition hover:bg-white/10 disabled:opacity-100 aria-pressed:border-primary/50">
                <Heart className={`h-5 w-5 shrink-0 text-primary ${on ? "fill-current" : ""}`} />
                <span className="min-w-0 truncate text-sm font-medium">{c.name}</span>
                {on
                  ? <span className="flex shrink-0 items-center gap-1 text-xs text-primary"><Check className="h-4 w-4" />Supporting</span>
                  : <span className="shrink-0 text-xs text-muted-foreground">Tap to support</span>}
              </button>
            );
          })}
          <p className="text-xs text-muted-foreground">
            {g.chosen ? "Purchases at Give stores support the cause marked Supporting." : "No cause is active. Tap one so your purchases at Give stores support it."}
          </p>
        </>
      )}

      <Button variant="outline" className="h-11 w-full rounded-full" onClick={onScan}>
        <ScanLine className="mr-1.5 h-4 w-4" /> Scan to pay
      </Button>

      <ChooseCauseDialog
        open={ask}
        list={g.list}
        offered={offered}
        notFound={!!linkText && !offered}
        saving={g.saving}
        onChoose={async (c) => { if (await g.save(c)) done(); }}
        onScan={() => { skip(true); onScan(); }}
        onSkip={() => skip(true)}
      />
    </Card>
  );
}
