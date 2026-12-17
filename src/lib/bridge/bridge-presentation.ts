/** Bank instructions are visible only after a verified receiving connection matches. */
export function canShowBankInstructions(
  connectedAddress: string | null,
  connectedRail: "base" | "ethereum" | null,
  bankAddress: string | null,
  bankRail: string | null,
  destinationChanged: boolean,
): boolean {
  return Boolean(connectedAddress && /^0x[0-9a-fA-F]{40}$/.test(connectedAddress) &&
    connectedRail && bankAddress && !destinationChanged &&
    connectedAddress.toLowerCase() === bankAddress.toLowerCase() && connectedRail === bankRail);
}
/** One-tap delivery is offered to verified wallets without bank details, and to
 *  wallets whose bank details were made through the old popup and are not yet
 *  bound to a wallet. Never when the saved landing address has changed. */
export function offerOneTap(st: {
  stage: string; auto?: boolean; destinationChanged?: boolean; receivingDestination?: string | null;
} | null, showingInstructions: boolean): boolean {
  if (!st || st.auto !== true) return false;
  if (st.stage === "needs-tsd") return true;
  return st.stage === "ready" && !showingInstructions && !st.destinationChanged && !st.receivingDestination;
}
/** Wallets already bound to their bank details can ask TSD again that the
 *  landing address is unchanged. Only when one-tap delivery is configured. */
export function offerRecheck(st: {
  stage: string; auto?: boolean; destinationChanged?: boolean; receivingDestination?: string | null;
} | null, walletAddress: string | null | undefined): boolean {
  return Boolean(st && st.auto === true && st.stage === "ready" && !st.destinationChanged &&
    st.receivingDestination && walletAddress && st.receivingDestination === walletAddress);
}
/** Same-site channel the identity-check return page uses to wake the wallet. */
export const KYC_CHANNEL = "nectargive-bridge-kyc";
/** Bridge Topup (bank transfer) is kept but hidden from the Top up screen: Bridge
 *  has no bank pull. Showing it again is a release decision, not a code change elsewhere. */
export const BANK_TOPUP_VISIBLE: boolean = false;
/** Stripe's purchase entry is switched on by this one reviewed line. Server session
 *  creation still requires matching live credentials and a webhook signing secret. */
export const STRIPE_ONRAMP_VISIBLE: boolean = true;
/** While true, only wallets on the approved list see or start a Stripe purchase.
 *  Turning it off opens Stripe to every wallet and is its own reviewed commit. */
export const STRIPE_PILOT_ONLY: boolean = true;
