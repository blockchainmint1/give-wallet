// Shared Give state for the Give page and the wallet home: NectarPay's signed
// list, the one saved (active) cause, and this device's favorites.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { approvePayment, notApprovedMessage } from "@/lib/wallet/payment-approval";
import { ownerEnvelope } from "@/lib/wallet/nfc-cards";
import { useWallet } from "@/lib/wallet/wallet-context";
import { CHARITIES, matchCause, parseSignedCauses, type Charity } from "./charities";
import { choiceFlow, phoneChoiceStore, type ChoiceState, type ServerCheck } from "./choice-client";
import { getSignedCauses } from "./causes.functions";
import { getGiveRecipient, setGiveRecipient } from "./recipient.functions";
import type { CauseListState } from "./selection";
import { addFavorite, readFavorites, removeFavorite, writeFavorites } from "./favorites";

export function useGive() {
  const { mnemonic } = useWallet();
  const [list, setList] = useState<Charity[]>(CHARITIES);
  const [listState, setListState] = useState<CauseListState>("loading");
  /** The saved choice exactly as stored: a short code, or a cause's address. */
  const [chosen, setChosen] = useState<string | null>(null);
  /** Whether the server confirmed `chosen`. Anything but "confirmed" means it is this phone's copy. */
  const [check, setCheck] = useState<ServerCheck>("locked");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  // The saved choice (used by card taps too) wins over this phone's copy, but
  // only when the server actually answers. A failed check keeps the phone's copy.
  // The sequencing (which lookup may report, what a save drops, what a failed
  // save restarts) lives in choiceFlow, where it is tested with delayed answers.
  const flow = useRef(choiceFlow(phoneChoiceStore, (s: Partial<ChoiceState>) => {
    if ("saved" in s) setChosen(s.saved ?? null);
    if (s.check) setCheck(s.check);
  }));
  const read = useMemo(() => (mnemonic ? () => getGiveRecipient({ data: ownerEnvelope(mnemonic, "give-get", {}) }) : null), [mnemonic]);
  const recheck = useCallback(() => { void flow.current.recheck(read); }, [read]);
  // A different wallet (or none): whatever the previous one still has in flight stays silent here.
  useEffect(() => {
    const f = flow.current;
    f.reset();
    void f.recheck(read);
    return () => f.stop();
  }, [read]);

  useEffect(() => {
    setChosen(phoneChoiceStore.get());
    setFavorites(readFavorites());
    getSignedCauses()
      .then((r) => {
        const verified = parseSignedCauses(r);
        if (verified && verified.length) setList(verified);
        // A list that fails its signature check is not trusted to say a cause is gone.
        setListState(verified ? "verified" : "unavailable");
      })
      .catch(() => setListState("unavailable"));
  }, []);

  const keep = useCallback((next: string[]) => { writeFavorites(next); setFavorites(next); }, []);
  const favorite = useCallback((code: string) => keep(addFavorite(readFavorites(), code)), [keep]);
  const unfavorite = useCallback((code: string) => keep(removeFavorite(readFavorites(), code)), [keep]);

  /** Make a cause the one purchases support (null = stop giving). Needs the owner's approval. */
  async function save(c: Charity | null): Promise<boolean> {
    if (!mnemonic) { toast.error("Unlock your wallet first to save your Give choice"); return false; }
    // Face ID / fingerprint first, while the tap still counts on phone browsers.
    if (!(await approvePayment(mnemonic, "Approve your Give choice"))) { toast.error(notApprovedMessage("change")); return false; }
    setSaving(true);
    try {
      const r = await flow.current.save(
        (code) => setGiveRecipient({ data: ownerEnvelope(mnemonic, "give-set", { code }) }),
        c,
        () => getGiveRecipient({ data: ownerEnvelope(mnemonic, "give-get", {}) }),
      );
      if (r === null) return false; // the wallet changed meanwhile: that save belongs to the earlier wallet, nothing to say here
      if (!r.ok) { toast.error(r.message); return false; } // nothing changed: the saved cause and Stop giving stay as they were
      if (r.saved) favorite(r.saved);
      toast.success(r.message);
      return true;
    } finally {
      setSaving(false);
    }
  }

  // Favorites the verified list still carries, with the active cause always among them.
  const favoriteCauses = useMemo(() => {
    const codes = chosen ? addFavorite(favorites, chosen) : favorites;
    return codes.map((code) => matchCause(code, list)).filter((c): c is Charity => !!c);
  }, [favorites, chosen, list]);
  const isFavorite = (code: string) => favorites.some((x) => x.toUpperCase() === code.toUpperCase());
  /** True for the cause the member is supporting (compared the way payments compare it). */
  const isChosen = (c: Charity) => !!chosen && matchCause(chosen, list)?.address === c.address;

  return {
    list, listState, chosen, check, recheck,
    /** True once the server answered, so "none" is a fact and not a guess. */
    savedKnown: check === "confirmed",
    saving, save, favoriteCauses, isFavorite, isChosen, favorite, unfavorite, unlocked: !!mnemonic,
  };
}
