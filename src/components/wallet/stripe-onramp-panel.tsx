import { lazy, Suspense, useCallback, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClientOnly } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CreditCard, Loader2 } from "lucide-react";
import type { OnrampSessionResult } from "@stripe/crypto";
import { Button } from "@/components/ui/button";
import { useWallet } from "@/lib/wallet/wallet-context";
import { stripeEnvelope } from "@/lib/bridge/stripe-onramp-envelope";
import {
  createStripeOnrampSession,
  stripeOnrampConfig,
  stripeOnrampHistory,
} from "@/lib/bridge/stripe-onramp.functions";
import {
  stripeNetworkLabel,
  stripeStatusPresentation,
  type StripeDisplayStatus,
  type StripeNetwork,
} from "@/lib/bridge/stripe-onramp";

const StripeClient = lazy(() => import("./stripe-onramp-client"));

type ActiveSession = {
  clientSecret: string;
  sessionId: string;
  publishableKey: string;
  livemode: boolean;
  network: StripeNetwork;
};

export function StripeOnrampPanel({ address }: { address: string | null }) {
  const wallet = useWallet();
  const queryClient = useQueryClient();
  const configFn = useServerFn(stripeOnrampConfig);
  const createFn = useServerFn(createStripeOnrampSession);
  const historyFn = useServerFn(stripeOnrampHistory);
  const usable = wallet.status === "unlocked" && Boolean(wallet.mnemonic) && Boolean(address) && wallet.address === address;
  const [active, setActive] = useState<ActiveSession | null>(null);
  const [status, setStatus] = useState<StripeDisplayStatus>("creating");
  const [widgetReady, setWidgetReady] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const config = useQuery({
    queryKey: ["stripe-onramp-config"],
    queryFn: () => configFn(),
    enabled: usable,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });
  const history = useQuery({
    queryKey: ["stripe-onramp-history", address],
    queryFn: async () => {
      if (!wallet.mnemonic) return { sessions: [] };
      return historyFn({ data: stripeEnvelope(wallet.mnemonic, "stripe-onramp-history", {}) });
    },
    enabled: usable && config.data?.enabled === true && !active,
    refetchOnWindowFocus: false,
  });
  const create = useMutation({ mutationFn: (input: ReturnType<typeof stripeEnvelope>) => createFn({ data: input }) });

  const refreshHistory = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["stripe-onramp-history", address] });
  }, [queryClient, address]);
  const handleChange = useCallback((session: OnrampSessionResult) => {
    setStatus(session.status);
    if (session.status === "fulfillment_complete" || session.status === "rejected" || session.status === "error") refreshHistory();
  }, [refreshHistory]);
  const handleReady = useCallback(() => setWidgetReady(true), []);
  const handleWidgetError = useCallback(() => {
    setNote("Stripe couldn't load. Check your connection and try again.");
  }, []);

  if (!usable || config.data?.enabled !== true) return null;

  function start() {
    const mnemonic = wallet.mnemonic;
    const publishableKey = config.data?.publishableKey;
    if (!mnemonic || !publishableKey || create.isPending) return;
    setNote(null);
    create.mutate(
      stripeEnvelope(mnemonic, "stripe-onramp-create", {}),
      {
        onSuccess: (result) => {
          if (!result.ok) {
            setNote(result.reason);
            refreshHistory();
            return;
          }
          setStatus(result.status);
          setWidgetReady(false);
          setActive({
            clientSecret: result.clientSecret,
            sessionId: result.sessionId,
            publishableKey,
            livemode: result.livemode,
            network: result.network,
          });
          refreshHistory();
        },
        onError: () => {
          setNote("Couldn't start Stripe. Check recent top ups before trying again.");
          refreshHistory();
        },
      },
    );
  }

  if (active) {
    const copy = stripeStatusPresentation(status);
    return (
      <section className="space-y-3 rounded-2xl border-2 border-primary/50 bg-card p-4" aria-labelledby="stripe-active-title">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="stripe-active-title" className="font-display text-2xl uppercase">Buy USDC with Stripe</h2>
            <p className="text-sm text-muted-foreground">Locked to your verified USDC address on {stripeNetworkLabel(active.network)}.</p>
          </div>
          {!active.livemode && <span className="shrink-0 rounded-full border border-primary/40 px-2 py-1 font-mono text-[10px] uppercase text-primary">Test mode</span>}
        </div>
        {!widgetReady && <p role="status" className="flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Loading Stripe…</p>}
        <ClientOnly fallback={<div className="min-h-[420px] rounded-2xl bg-background" />}>
          <Suspense fallback={<div className="min-h-[420px] rounded-2xl bg-background" />}>
            <StripeClient
              publishableKey={active.publishableKey}
              clientSecret={active.clientSecret}
              onReady={handleReady}
              onChange={handleChange}
              onError={handleWidgetError}
            />
          </Suspense>
        </ClientOnly>
        <div role="status" className={`rounded-xl border p-3 text-sm ${copy.tone === "ok" ? "border-success/50 bg-success/10" : copy.tone === "bad" ? "border-destructive/50 bg-destructive/10" : "border-primary/40 bg-primary/10"}`}>
          <p className="font-semibold">{copy.title}</p>
          <p className="text-muted-foreground">{copy.detail}</p>
        </div>
        {note && <p role="alert" className="text-sm text-destructive">{note}</p>}
        <Button
          variant="outline"
          className="min-h-12 w-full rounded-full"
          onClick={() => {
            setActive(null);
            setNote(null);
            refreshHistory();
          }}
        >
          Back to Top up
        </Button>
      </section>
    );
  }

  const recent = history.data?.sessions ?? [];
  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-4" aria-labelledby="stripe-start-title">
      <h2 id="stripe-start-title" className="font-display text-2xl uppercase">Buy USDC with Stripe</h2>
      <p className="text-sm text-muted-foreground">Pay by card in supported regions. Your USDC goes only to this wallet's verified address. TSD conversion happens separately.</p>
      <Button className="min-h-12 w-full rounded-full" disabled={create.isPending} onClick={start}>
        {create.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CreditCard className="mr-2 h-4 w-4" />}
        {create.isPending ? "Starting Stripe…" : "Buy USDC with Stripe"}
      </Button>
      <p className="text-xs text-muted-foreground">Stripe handles identity checks and card details. NectarGIVE never receives your card or bank credentials.</p>
      {note && <p role="alert" className="rounded-xl border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{note}</p>}
      {recent.length > 0 && (
        <div className="space-y-2 border-t border-border pt-3">
          <h3 className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Recent Stripe top ups</h3>
          {recent.slice(0, 3).map((item) => {
            const copy = stripeStatusPresentation(item.status);
            const amount = item.sourceAmount && item.sourceCurrency
              ? `${item.sourceAmount} ${item.sourceCurrency.toUpperCase()}`
              : item.destinationAmount
                ? `${item.destinationAmount} ${(item.destinationCurrency ?? "usdc").toUpperCase()}`
                : "USDC purchase";
            return (
              <div key={item.reference} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/60 px-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="block truncate">{amount}</span>
                  <span className="block font-mono text-[10px] text-muted-foreground">{new Date(item.createdAt).toLocaleDateString()}{item.livemode === false ? " · Test" : ""}</span>
                </span>
                <span className={`shrink-0 text-xs ${copy.tone === "ok" ? "text-success" : copy.tone === "bad" ? "text-destructive" : "text-primary"}`}>{copy.title}</span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
