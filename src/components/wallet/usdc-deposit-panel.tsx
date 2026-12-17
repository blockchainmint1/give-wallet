import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Copy, Loader2 } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { useWallet } from "@/lib/wallet/wallet-context";
import { usdcEnvelope } from "@/lib/bridge/usdc-envelope";
import { derivePrivateKey } from "@/lib/wallet/sign";
import { signTxcMessage, verifyTxcMessage } from "@/lib/wallet/txc-message";
import { receivingIssuedAt, receivingMessage } from "@/lib/bridge/tsd-receiving";
import { usdcDepositAddress, usdcDepositNonce } from "@/lib/bridge/usdc-deposit.functions";
import { acceptDeposit, feeLabel, keepDeposit, keptDeposit, networksLabel, USDC_PILOT_MESSAGE, type UsdcDeposit } from "@/lib/bridge/usdc-deposit";

/** The wallet's own USDC landing address: this wallet approves its own receiving
 *  address on this device, TSD Bridge creates the address, nothing can be spent. */
export function UsdcDepositPanel({ address }: { address: string | null }) {
  const [requested, setRequested] = useState(false);

  if (!requested) return (
    <Button
      variant="outline"
      className="min-h-12 w-full rounded-full"
      onClick={() => setRequested(true)}
    >
      Get USDC address
    </Button>
  );

  return <UsdcDepositDetails address={address} />;
}

function UsdcDepositDetails({ address }: { address: string | null }) {
  const wallet = useWallet();
  const nonceFn = useServerFn(usdcDepositNonce);
  const registerFn = useServerFn(usdcDepositAddress);
  const usable = wallet.status === "unlocked" && Boolean(wallet.mnemonic) && Boolean(address) && wallet.address === address;
  const [deposit, setDeposit] = useState<UsdcDeposit | null>(() => keptDeposit(address));
  const [note, setNote] = useState<string | null>(null);
  const [approvedOnly, setApprovedOnly] = useState(false);
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  const load = useCallback(async () => {
    const mnemonic = wallet.mnemonic;
    if (!usable || !mnemonic || !address || running.current) return;
    running.current = true; setBusy(true); setNote(null); setApprovedOnly(false); setPaused(false);
    let key: Uint8Array | null = null;
    try {
      const n = await nonceFn({ data: usdcEnvelope(mnemonic, "usdc-deposit-nonce", {}) });
      if ("deposit" in n) {
        const checked = acceptDeposit(n.deposit, address);
        if (!checked) { setNote("Couldn't verify your saved USDC details. Don't send funds."); return; }
        keepDeposit(checked); setDeposit(checked);
        return;
      }
      if (!("nonce" in n)) {
        setApprovedOnly("approved" in n && n.approved === false);
        setPaused("paused" in n && n.paused === true);
        setNote(n.reason);
        return;
      }
      const issuedAt = receivingIssuedAt(n.now);
      const message = receivingMessage(address, n.nonce, issuedAt);
      key = derivePrivateKey(mnemonic);
      const signature = signTxcMessage(key, message);
      if (!verifyTxcMessage(address, message, signature)) { setNote("This wallet couldn't approve its own receiving address."); return; }
      const r = await registerFn({ data: usdcEnvelope(mnemonic, "usdc-deposit", { destination: address, nonce: n.nonce, issuedAt, signature }) });
      if (!r.ok) {
        setApprovedOnly("approved" in r && r.approved === false);
        setPaused("paused" in r && r.paused === true);
        setNote(r.reason);
        return;
      }
      const checked = acceptDeposit(r, address);
      if (!checked) { setNote("TSD Bridge sent details we couldn't verify. Don't send funds until it's confirmed."); return; }
      keepDeposit(checked); setDeposit(checked);
    } catch (e) {
      console.warn("[usdc deposit] request failed", e instanceof Error ? e.name : "");
      setNote("Couldn't get your address right now. Try again.");
    } finally { key?.fill(0); running.current = false; setBusy(false); }
  }, [usable, wallet.mnemonic, address, nonceFn, registerFn]);

  useEffect(() => {
    const saved = keptDeposit(address);
    setDeposit(saved);
    if (!saved) void load();
  }, [address, load]);

  if (!usable) return <p role="status" className="rounded-xl border border-border bg-muted p-3 text-sm">Unlock your wallet to see your USDC address.</p>;

  if ((!deposit || deposit.destination !== address) && approvedOnly) return (
    <p role="status" data-testid="usdc-deposit-pilot" className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">
      {note ?? USDC_PILOT_MESSAGE}
    </p>
  );

  if ((!deposit || deposit.destination !== address) && paused) return (
    <div role="alert" data-testid="usdc-deposit-paused" className="space-y-2 rounded-2xl border-2 border-destructive/60 bg-card p-4 text-sm">
      <p className="font-semibold text-destructive">{note ?? "USDC top-ups are paused for this wallet. Don't send funds."}</p>
      <p className="text-muted-foreground">No address is shown while this is paused. Use a step-by-step guide below, or check back later.</p>
    </div>
  );

  if (!deposit || deposit.destination !== address) return (
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4 text-sm" data-testid="usdc-deposit-pending">
      {busy && <p role="status" className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Getting your USDC address…</p>}
      {note && <p role="alert" className="break-words text-destructive">{note}</p>}
      {!busy && <>
        <p className="text-muted-foreground">No address is shown, so don't send anything yet.</p>
        <Button variant="outline" className="min-h-12 w-full rounded-full" onClick={() => void load()}>Try again</Button>
      </>}
    </div>
  );

  const networks = networksLabel(deposit.rails);
  return (
    <section className="space-y-4 rounded-2xl border-2 border-primary/50 bg-primary/10 p-4" aria-labelledby="usdc-deposit-title">
      <h2 id="usdc-deposit-title" className="font-display text-2xl uppercase leading-tight">Send your USDC on {networks} to this address</h2>
      <p className="break-all rounded-xl bg-background/60 p-3 font-mono text-xl leading-relaxed sm:text-2xl" data-testid="usdc-deposit-address">{deposit.depositAddress}</p>
      <Button
        className="min-h-14 w-full rounded-full text-base"
        onClick={async () => {
          try { await navigator.clipboard.writeText(deposit.depositAddress); toast.success("Address copied"); }
          catch { toast.error("Couldn't copy. Select and copy the address above."); }
        }}
      >
        <Copy className="mr-2 h-5 w-5" /> Copy address
      </Button>
      <div className="mx-auto w-fit rounded-lg bg-bone p-3"><QRCodeSVG value={deposit.depositAddress} size={168} /></div>
      <p className="text-sm">It arrives in this wallet as TSD.</p>
      <p className="text-sm">This is your permanent USDC receiving address for this wallet.</p>
      <p className="font-mono text-xs text-muted-foreground">Checked with TSD in the last day: minimum ${deposit.minUsd} · maximum ${deposit.maxUsd} · {feeLabel(deposit.feeBps)}</p>
      <p className="text-sm text-destructive"><strong>USDC only, on {networks} only.</strong> Other coins or networks may not be recoverable.</p>
      <p className="break-all text-xs text-muted-foreground">TSD goes to: {deposit.destination}</p>
    </section>
  );
}
