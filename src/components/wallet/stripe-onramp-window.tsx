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
  const [parentOrigin, setParentOrigin] = useState<string | null>(null);
  const [session, setSession] = useState<StripeWindowSessionMessage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [widgetReady, setWidgetReady] = useState(false);

  useEffect(() => {
    const parent = new URLSearchParams(window.location.search).get("parent") ?? "";
    if (!window.opener || !stripeWindowParentAllowed(window.location.origin, parent)) {
      setError("Open this secure purchase window from your NectarGIVE wallet.");
      return;
    }
    setParentOrigin(parent);
    const receive = (event: MessageEvent) => {
      if (event.origin !== parent || event.source !== window.opener) return;
      const parsed = StripeWindowSessionMessageSchema.safeParse(event.data);
      if (!parsed.success) return;
      setError(null);
      setWidgetReady(false);
      setSession(parsed.data);
    };
    window.addEventListener("message", receive);
    window.opener.postMessage({ type: "nectargive:stripe-window-ready" }, parent);
    return () => window.removeEventListener("message", receive);
  }, []);

  const postStatus = useCallback((result: OnrampSessionResult) => {
    if (!parentOrigin || !session) return;
    window.opener?.postMessage({
      type: "nectargive:stripe-status",
      sessionId: session.sessionId,
      status: result.status,
    }, parentOrigin);
  }, [parentOrigin, session]);
  const handleReady = useCallback(() => setWidgetReady(true), []);
  const handleError = useCallback(() => {
    if (!parentOrigin || !session) return;
    const message = "Stripe couldn't load. Check your connection and try again.";
    setError(message);
    window.opener?.postMessage({
      type: "nectargive:stripe-error",
      sessionId: session.sessionId,
      message,
    }, parentOrigin);
  }, [parentOrigin, session]);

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
                onChange={postStatus}
                onError={handleError}
              />
            </Suspense>
          </ClientOnly>
        </section>
      )}
      <p className="mt-4 text-xs text-muted-foreground">Stripe handles card and identity details. NectarGIVE never receives them.</p>
    </main>
  );
}
