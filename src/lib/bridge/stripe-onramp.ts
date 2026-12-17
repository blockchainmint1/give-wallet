import { z } from "zod";
import type { DepositRail } from "./usdc-deposit";

export const STRIPE_API_VERSION = "2026-11-18.endive";
export const STRIPE_PILOT_MESSAGE = "Stripe top up is open to approved wallets only for now. Use your USDC address above.";
export const STRIPE_UNAVAILABLE = "Stripe top up is temporarily unavailable. Use your USDC address above for now.";

export const STRIPE_NETWORKS = ["base", "ethereum"] as const;
export type StripeNetwork = (typeof STRIPE_NETWORKS)[number];

/** Stripe's live account refused wallet_addresses[base] on Dec 16. Use only its
 *  proven Ethereum rail; do not offer Base again without a fresh live acceptance test. */
export function preferredStripeNetwork(rails: readonly DepositRail[]): StripeNetwork | null {
  return rails.includes("ethereum") ? "ethereum" : null;
}

export function stripeNetworkLabel(network: StripeNetwork): string {
  return network === "base" ? "Base" : "Ethereum";
}

export type StripeKeyMode = "test" | "live";

/** Only the key's public prefix is inspected; the value is never logged. */
export function stripeKeyMode(secretKey: string): StripeKeyMode | null {
  const key = secretKey.trim();
  if (key.startsWith("sk_test_") || key.startsWith("rk_test_")) return "test";
  if (key.startsWith("sk_live_") || key.startsWith("rk_live_")) return "live";
  return null;
}

export function stripeKeysMatch(secretKey: string, publishableKey: string): boolean {
  const mode = stripeKeyMode(secretKey);
  const publishable = publishableKey.trim();
  return (mode === "test" && publishable.startsWith("pk_test_")) ||
    (mode === "live" && publishable.startsWith("pk_live_"));
}

const nullableText = z.string().nullish();
const transactionDetails = z.object({
  destination_amount: nullableText,
  destination_currencies: z.array(z.string()).nullish(),
  destination_currency: nullableText,
  destination_network: nullableText,
  destination_networks: z.array(z.string()).nullish(),
  lock_wallet_address: z.boolean(),
  source_amount: nullableText,
  source_currency: nullableText,
  transaction_id: nullableText,
  wallet_address: nullableText,
  wallet_addresses: z.record(z.string(), z.string().nullable()).nullish(),
});

export const stripeSessionStatuses = [
  "initialized",
  "rejected",
  "requires_payment",
  "fulfillment_processing",
  "fulfillment_complete",
  "error",
] as const;

export const StripeSessionSchema = z.object({
  id: z.string().regex(/^cos_[A-Za-z0-9]+$/).max(160),
  object: z.literal("crypto.onramp_session"),
  client_secret: z.string().min(20).max(512),
  created: z.number().int().nonnegative(),
  livemode: z.boolean(),
  metadata: z.record(z.string(), z.string()).nullish(),
  status: z.enum(stripeSessionStatuses),
  transaction_details: transactionDetails,
});

export type StripeSession = z.infer<typeof StripeSessionSchema>;
type TransactionDetails = StripeSession["transaction_details"];

/** Stripe's initialized reply can leave the singular selection null. The locked
 *  one-item lists remain authoritative; a non-null singular choice must still match. */
export function stripeSessionCurrency(details: TransactionDetails): string | null {
  if (details.destination_currency) return details.destination_currency;
  const currencies = details.destination_currencies;
  return currencies?.length === 1 ? currencies[0] ?? null : null;
}

export function stripeSessionNetwork(details: TransactionDetails): string | null {
  if (details.destination_network) return details.destination_network;
  const networks = details.destination_networks;
  return networks?.length === 1 ? networks[0] ?? null : null;
}

/** A client secret is returned only when Stripe confirms every locked parameter. */
export function validateStripeSession(raw: unknown, expected: {
  reference: string;
  depositAddress: string;
  network: StripeNetwork;
  livemode: boolean;
}): StripeSession {
  const session = StripeSessionSchema.parse(raw);
  const details = session.transaction_details;
  const suppliedAddress = details.wallet_addresses?.[expected.network];
  const oneCurrency = details.destination_currencies?.length === 1 && details.destination_currencies[0] === "usdc";
  const oneNetwork = details.destination_networks?.length === 1 && details.destination_networks[0] === expected.network;
  const valid = session.status === "initialized" &&
    session.livemode === expected.livemode &&
    session.metadata?.reference === expected.reference &&
    session.client_secret.startsWith(`${session.id}_secret_`) &&
    stripeSessionCurrency(details) === "usdc" &&
    stripeSessionNetwork(details) === expected.network &&
    details.lock_wallet_address === true &&
    oneCurrency && oneNetwork &&
    suppliedAddress?.toLowerCase() === expected.depositAddress.toLowerCase();
  if (!valid) throw new Error("Stripe sent purchase details we couldn't verify. Nothing was started.");
  return session;
}

export type StripeDisplayStatus = StripeSession["status"] | "creating" | "creation_failed" | "needs_review";

const DISPLAY_STATUSES: readonly string[] = [...stripeSessionStatuses, "creating", "creation_failed", "needs_review"];
/** Unknown stored status fails closed instead of being shown as a successful purchase. */
/** Statuses after which nothing more will arrive, so the wallet stops asking. */
export function stripeStatusSettled(status: StripeDisplayStatus): boolean {
  return status === "fulfillment_complete" || status === "rejected" || status === "error"
    || status === "creation_failed" || status === "needs_review";
}

export function parseStripeDisplayStatus(status: string): StripeDisplayStatus {
  return DISPLAY_STATUSES.includes(status) ? status as StripeDisplayStatus : "needs_review";
}

export function stripeStatusPresentation(status: StripeDisplayStatus): {
  title: string;
  detail: string;
  tone: "pending" | "ok" | "bad";
} {
  switch (status) {
    case "initialized":
      return { title: "Ready to buy", detail: "Finish your purchase with Stripe.", tone: "pending" };
    case "requires_payment":
      return { title: "Payment needed", detail: "Your purchase is waiting for payment.", tone: "pending" };
    case "fulfillment_processing":
      return { title: "Payment received", detail: "Stripe is delivering your USDC. TSD conversion happens separately.", tone: "pending" };
    case "fulfillment_complete":
      return { title: "USDC delivered", detail: "TSD conversion happens separately. Check your wallet balance shortly.", tone: "ok" };
    case "rejected":
      return { title: "Purchase not approved", detail: "Stripe couldn't approve this purchase. No TSD was added.", tone: "bad" };
    case "needs_review":
      return { title: "Being checked", detail: "We're checking this purchase before showing it as delivered.", tone: "bad" };
    case "creation_failed":
      return { title: "Start unconfirmed", detail: "Check recent top ups or Stripe before trying again.", tone: "bad" };
    case "error":
      return { title: "Purchase needs attention", detail: "Stripe reported a problem. Check Stripe before trying again.", tone: "bad" };
    default:
      return { title: "Starting", detail: "Your Stripe purchase is being prepared.", tone: "pending" };
  }
}

export type StripeOnrampHistoryItem = {
  reference: string;
  sessionId: string | null;
  status: StripeDisplayStatus;
  livemode: boolean | null;
  sourceAmount: string | null;
  sourceCurrency: string | null;
  destinationAmount: string | null;
  destinationCurrency: string | null;
  destinationNetwork: string | null;
  transactionId: string | null;
  createdAt: string;
};
