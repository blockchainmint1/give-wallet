import { deriveTxcAddress } from "@/lib/wallet";
import { derivePrivateKey } from "@/lib/wallet/sign";
import { signTxcMessage } from "@/lib/wallet/txc-message";

export type StripeEnvelopeAction = "stripe-onramp-create" | "stripe-onramp-history";

/** Main-wallet approval, single-use on the server; no key or phrase leaves the device. */
export function stripeEnvelope(mnemonic: string, action: StripeEnvelopeAction, body: object) {
  const owner = deriveTxcAddress(mnemonic);
  const ts = Math.floor(Date.now() / 1000);
  const b = JSON.stringify({ ...body, n: crypto.randomUUID() });
  const key = derivePrivateKey(mnemonic);
  try {
    const sig = signTxcMessage(key, `cp-card|${action}|${ts}|${b}`);
    return { owner, ts, action, body: b, sig };
  } finally {
    key.fill(0);
  }
}
