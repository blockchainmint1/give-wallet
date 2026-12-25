import { useEffect, useRef, useState } from "react";
import { parseSignedCauses, type Charity } from "./charities";
import { getSignedCauses } from "./causes.functions";
import { getGiveRecipient } from "./recipient.functions";
import { choiceFlow, phoneChoiceStore, type ChoiceState, type ServerCheck } from "./choice-client";
import { giveSelection, type CauseListState, type GiveSelection } from "./selection";
import { ownerEnvelope } from "@/lib/wallet/nfc-cards";

/**
 * The member's Give choice for places that only show it (the POP page tile),
 * together with whether the server confirmed it. Starts from this phone's
 * copy, then asks for the account's saved choice when the wallet is unlocked.
 * A failed lookup is tried again when the phone comes back online or the app
 * is brought back to the front. Names come only from NectarPay's verified list.
 */
export function useGiveSelection(mnemonic: string | null): { selection: GiveSelection; check: ServerCheck } {
  const [saved, setSaved] = useState<string | null>(null);
  const [check, setCheck] = useState<ServerCheck>(mnemonic ? "checking" : "locked");
  const [list, setList] = useState<Charity[]>([]);
  const [listState, setListState] = useState<CauseListState>("loading");
  // Only the newest lookup may show or cache its answer (an older one can arrive after a wallet change).
  const flow = useRef(choiceFlow(phoneChoiceStore, (s: Partial<ChoiceState>) => {
    if ("saved" in s) setSaved(s.saved ?? null);
    if (s.check) setCheck(s.check);
  }));

  useEffect(() => {
    let alive = true;
    setSaved(phoneChoiceStore.get());
    getSignedCauses()
      .then((r) => {
        if (!alive) return;
        const verified = parseSignedCauses(r);
        if (verified?.length) setList(verified);
        setListState(verified ? "verified" : "unavailable");
      })
      .catch(() => alive && setListState("unavailable"));
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    const f = flow.current;
    f.reset(); // a different wallet, or none
    if (!mnemonic) {
      void f.recheck(null);
      return;
    }
    let alive = true;
    let failed = false;
    const ask = () => {
      if (!alive) return;
      void f.recheck(() => getGiveRecipient({ data: ownerEnvelope(mnemonic, "give-get", {}) })).then((shown) => {
        if (alive && shown) failed = shown === "unconfirmed";
      });
    };
    const again = () => { if (failed && document.visibilityState === "visible") ask(); };
    ask();
    window.addEventListener("online", again);
    document.addEventListener("visibilitychange", again);
    return () => {
      alive = false;
      f.stop();
      window.removeEventListener("online", again);
      document.removeEventListener("visibilitychange", again);
    };
  }, [mnemonic]);

  return { selection: giveSelection(saved, list, listState), check };
}
