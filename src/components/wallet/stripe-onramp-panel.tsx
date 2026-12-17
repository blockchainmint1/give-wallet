import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CreditCard, Loader2 } from "lucide-react";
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
  stripeStatusSettled,
  type StripeDisplayStatus,
  type StripeNetwork,
} from "@/lib/bridge/stripe-onramp";
import {
  StripeWindowMessageSchema,
  stripeOriginForWallet,
  stripeWindowUrl,
} from "@/lib/bridge/stripe-onramp-origin";

type ActiveSession = {
  clientSecret: string;
  sessionId: string;
  publishableKey: string;
  livemode: boolean;
  network: StripeNetwork;
  parentOrigin: string;
  stripeOrigin: string;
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
  const [popupBlocked, setPopupBlocked] = useState(false);
  const popup = useRef<Window | null>(null);
  const popupOrigin = useRef<string | null>(null);
  const childReady = useRef(false);
  const activeRef = useRef<ActiveSession | null>(null);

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
      if (!wallet.mnemonic) return { allowed: false, sessions: [] };
      return historyFn({ data: stripeEnvelope(wallet.mnemonic, "stripe-onramp-history", {}) });
    },
    enabled: usable && config.data?.enabled === true,
    // The purchase window cannot report back, so status comes only from our server's record.
    refetchInterval: active && !stripeStatusSettled(status) ? 10_000 : false,
    refetchOnWindowFocus: false,
  });
  const create = useMutation({ mutationFn: (input: ReturnType<typeof stripeEnvelope>) => createFn({ data: input }) });

  const refreshHistory = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["stripe-onramp-history", address] });
  }, [queryClient, address]);

  const postSession = useCallback((session: ActiveSession) => {
    popup.current?.postMessage({
      type: "nectargive:stripe-session",
      sessionId: session.sessionId,
      clientSecret: session.clientSecret,
      publishableKey: session.publishableKey,
      livemode: session.livemode,
      network: session.network,
    }, session.stripeOrigin);
  }, []);

  useEffect(() => {
    activeRef.current = active;
    if (active && childReady.current) {
      postSession(active);
      setWidgetReady(true);
    }
  }, [active, postSession]);

  const recorded = active ? history.data?.sessions.find((item) => item.sessionId === active.sessionId)?.status : undefined;
  useEffect(() => {
    if (recorded) setStatus(recorded);
  }, [recorded]);

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      const expectedOrigin = popupOrigin.current;
      if (!expectedOrigin || event.origin !== expectedOrigin || event.source !== popup.current) return;
      const parsed = StripeWindowMessageSchema.safeParse(event.data);
      if (!parsed.success) return;
      childReady.current = true;
      if (activeRef.current) {
        postSession(activeRef.current);
        setWidgetReady(true);
      }
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [postSession]);

  // Shown only once the signed history reply says this wallet is approved.
  if (!usable || config.data?.enabled !== true || history.data?.allowed !== true) return null;

  function openStripeWindow(parentOrigin: string, stripeOrigin: string) {
    const url = stripeWindowUrl(parentOrigin);
    const opened = url ? window.open(url, "_blank") : null;
    popup.current = opened;
    popupOrigin.current = stripeOrigin;
    childReady.current = false;
    setPopupBlocked(!opened);
    return opened;
  }

  function start() {
    const mnemonic = wallet.mnemonic;
    const publishableKey = config.data?.publishableKey;
    const stripeOrigin = config.data?.stripeOrigin;
    const parentOrigin = window.location.origin;
    if (!mnemonic || !publishableKey || !stripeOrigin || create.isPending) return;
    if (stripeOriginForWallet(parentOrigin) !== stripeOrigin) {
      setNote("Open NectarGIVE from its official wallet address before starting Stripe.");
      return;
    }
    setNote(null);
    setActive(null);
    openStripeWindow(parentOrigin, stripeOrigin);
    create.mutate(
      stripeEnvelope(mnemonic, "stripe-onramp-create", {}),
      {
        onSuccess: (result) => {
          if (!result.ok) {
            popup.current?.close();
            popup.current = null;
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
            parentOrigin,
            stripeOrigin,
          });
          refreshHistory();
        },
        onError: () => {
          popup.current?.close();
          popup.current = null;
          setNote("Couldn't start Stripe. Check recent top ups before trying again.");
          refreshHistory();
        },
      },
    );
  }

  if (active) {
    const copy = stripeStatusPresentation(status);
    const windowUrl = stripeWindowUrl(active.parentOrigin);
    return (
      <section className="space-y-3 rounded-2xl border-2 border-primary/50 bg-card p-4" aria-labelledby="stripe-active-title">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="stripe-active-title" className="font-display text-2xl uppercase">Get TSD with Stripe</h2>
            <p className="text-sm text-muted-foreground">Locked to your verified USDC address on {stripeNetworkLabel(active.network)}.</p>
          </div>
          {!active.livemode && <span className="shrink-0 rounded-full border border-primary/40 px-2 py-1 font-mono text-[10px] uppercase text-primary">Test mode</span>}
        </div>
        <div className="rounded-xl border border-border bg-background/60 p-4">
          <p className="text-sm">Stripe opens in its own full window on NectarGIVE's separate secure address. Your wallet stays here and checks for updates every few seconds.</p>
          {!widgetReady && <p role="status" className="mt-3 flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Waiting for Stripe's window…</p>}
          {popupBlocked && <p role="alert" className="mt-3 text-sm text-primary">Your browser blocked the first window. Tap below to open it.</p>}
          {windowUrl && (
            <Button variant="secondary" className="mt-3 min-h-12 w-full rounded-full" onClick={() => openStripeWindow(active.parentOrigin, active.stripeOrigin)}>
              {popupBlocked ? "Open secure Stripe window" : "Reopen Stripe window"}
            </Button>
          )}
        </div>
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
      <h2 id="stripe-start-title" className="font-display text-2xl uppercase">Get TSD with Stripe</h2>
      <p className="text-sm text-muted-foreground">Pay by card in supported regions. Stripe's form shows USDC: it goes only to this wallet's verified address, and TSD Bridge delivers it here as TSD.</p>
      <Button className="min-h-12 w-full rounded-full" disabled={create.isPending} onClick={start}>
        {create.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CreditCard className="mr-2 h-4 w-4" />}
        {create.isPending ? "Starting Stripe…" : "Get TSD with Stripe"}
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
