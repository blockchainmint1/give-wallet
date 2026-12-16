import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { ClientOnly } from "@tanstack/react-router";
import type { OnrampSessionResult } from "@stripe/crypto";
import { Loader2, ShieldCheck } from "lucide-react";
import {
  StripeWindowSessionMessageSchema,
  stripeWindowParentAllowed,
  type StripeWindowSessionMessage,
} from "@/lib/bridge/stripe-onramp-origin";

const StripeClient = lazy(() => import("./stripe-onramp-client"));

/** The only component that mounts Stripe. It has no wallet provider, vault or signing access. */
export function StripeOnrampWindow() {
  const [session, setSession] = useState<StripeWindowSessionMessage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [widgetReady, setWidgetReady] = useState(false);

  useEffect(() => {
    const parent = new URLSearchParams(window.location.search).get("parent") ?? "";
    const opener: Window | null = window.opener;
    if (!opener || !stripeWindowParentAllowed(window.location.origin, parent)) {
      setError("Open this secure purchase window from your NectarGIVE wallet.");
      return;
    }
    let done = false;
    const receive = (event: MessageEvent) => {
      if (done || event.origin !== parent || event.source !== opener) return;
      const parsed = StripeWindowSessionMessageSchema.safeParse(event.data);
      if (!parsed.success) return;
      // One session only, then cut the link to the wallet tab before any Stripe script loads:
      // Stripe's code can then neither steer nor message the wallet.
      done = true;
      window.removeEventListener("message", receive);
      try { window.opener = null; } catch { /* ignore */ }
      if (window.opener) {
        setError("This browser couldn't separate the purchase window from your wallet. Close it and try again.");
        return;
      }
      setSession(parsed.data);
    };
    window.addEventListener("message", receive);
    opener.postMessage({ type: "nectargive:stripe-window-ready" }, parent);
    return () => window.removeEventListener("message", receive);
  }, []);

  const handleChange = useCallback((_result: OnrampSessionResult) => {}, []);
  const handleReady = useCallback(() => setWidgetReady(true), []);
  const handleError = useCallback(() => {
    setError("Stripe couldn't load. Check your connection and try again.");
  }, []);

  return (
    <main className="mx-auto min-h-screen w-full max-w-lg bg-background px-4 py-5 text-foreground">
      <div className="mb-4 flex items-center gap-3">
        <ShieldCheck className="h-6 w-6 shrink-0 text-primary" />
        <div>
          <h1 className="font-display text-xl uppercase">Secure Stripe purchase</h1>
          <p className="text-xs text-muted-foreground">A separate NectarGIVE page. Stripe cannot access your wallet or recovery words.</p>
        </div>
      </div>
      {error && <p role="alert" className="rounded-xl border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      {!session && !error && (
        <p role="status" className="flex items-center gap-2 rounded-xl border border-border bg-card p-4 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" /> Waiting for your wallet's verified purchase…
        </p>
      )}
      {session && (
        <section aria-label="Stripe purchase form" className="overflow-hidden rounded-2xl border border-primary/40 bg-card p-3">
          {!widgetReady && <p role="status" className="flex items-center gap-2 p-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Loading Stripe…</p>}
          <ClientOnly fallback={<div className="min-h-[420px] rounded-2xl bg-background" />}>
            <Suspense fallback={<div className="min-h-[420px] rounded-2xl bg-background" />}>
              <StripeClient
                publishableKey={session.publishableKey}
                clientSecret={session.clientSecret}
                onReady={handleReady}
                onChange={handleChange}
                onError={handleError}
              />
            </Suspense>
          </ClientOnly>
        </section>
      )}
      <p className="mt-4 text-xs text-muted-foreground">Stripe handles card and identity details. NectarGIVE never receives them. When you finish, close this window and return to your wallet.</p>
    </main>
  );
}
