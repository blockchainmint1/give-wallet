/**
 * Honest Money mailing list (honest.money/api §4 "Mailing list") — pure
 * helpers shared by the browser form and the server handler so both agree on
 * what counts as a valid address and what gets sent.
 */
import { z } from "zod";
import { WALLET_ORIGIN } from "./hme-config";

export const HME_SUBSCRIBE_URL = "https://honest.money/api/public/subscribe";

/** honest.money records where a subscriber came from; ours is the wallet host. */
export const HME_SUBSCRIBE_SOURCE = new URL(WALLET_ORIGIN).hostname;

/** Only interests honest.money lists as available for ecosystem partners. */
export const HME_SUBSCRIBE_INTERESTS = ["honest-money", "texitcoin"] as const;

export const subscribeInput = z.object({
  email: z.string().trim().toLowerCase().min(6).max(254).email(),
});
export type SubscribeInput = z.infer<typeof subscribeInput>;

/** Exactly what the wallet posts to honest.money: email, source, interests. No name, no IP, no wallet address. */
export function subscribeBody(input: SubscribeInput) {
  return {
    email: input.email,
    source: HME_SUBSCRIBE_SOURCE,
    interests: [...HME_SUBSCRIBE_INTERESTS],
  };
}

export type SubscribeResult =
  | { ok: true; existing: boolean }
  | { ok: false; reason: "invalid_email" | "too_many_requests" | "not_configured" | "unavailable" };
