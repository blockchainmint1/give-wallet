/** What the footer form tells the member for each mailing-list outcome. Pure, so it is tested. */
import type { SubscribeResult } from "./hme-subscribe";

export type SubscribeNote = { tone: "ok" | "error"; text: string };

const REASONS: Record<Exclude<SubscribeResult, { ok: true }>["reason"], string> = {
  invalid_email: "That doesn't look like an email address.",
  too_many_requests: "Too many tries. Please wait a few minutes.",
  not_configured: "Sign-ups aren't switched on yet. Try honest.money directly.",
  unavailable: "honest.money didn't answer. Please try again shortly.",
};

/** Shown when the request never reached the wallet or came back without a result. */
export const CONNECTION_MESSAGE = "We couldn't reach the wallet. Check your connection and try again.";

export function subscribeNote(res: SubscribeResult): SubscribeNote {
  if (res.ok) {
    return { tone: "ok", text: res.existing ? "You're already on the list. Thank you!" : "You're in. Honest updates, no spam." };
  }
  return { tone: "error", text: REASONS[res.reason] };
}
