import { createHmac, timingSafeEqual } from "crypto";
import { z } from "zod";
import {
  STRIPE_API_VERSION,
  StripeSessionSchema,
  stripeKeyMode,
  stripeKeysMatch,
  validateStripeSession,
  type StripeNetwork,
  type StripeSession,
} from "./stripe-onramp";

export type StripeConfig = {
  secretKey: string;
  publishableKey: string;
  livemode: boolean;
};

/** Environment is read per request on Workers. No credential value is logged. */
export function readStripeConfig(): StripeConfig | null {
  const first = (process.env["STRIPE_SECRET_KEY"] || process.env["STRIPE_SECRET"])?.trim() ?? "";
  const second = (process.env["STRIPE_PUBLISHABLE_KEY"] || process.env["STRIPE_KEY"])?.trim() ?? "";
  const secretKey = stripeKeysMatch(first, second) ? first : stripeKeysMatch(second, first) ? second : "";
  const publishableKey = secretKey === first ? second : secretKey === second ? first : "";
  const mode = stripeKeyMode(secretKey);
  if (!mode || !stripeKeysMatch(secretKey, publishableKey)) return null;
  return { secretKey, publishableKey, livemode: mode === "live" };
}

export class StripeRequestError extends Error {
  readonly status: number;
  readonly code: string | null;

  constructor(status: number, code: string | null, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function safeProviderReason(status: number, code: string | null): string {
  if (status === 429) return "Stripe is busy right now. Try again shortly.";
  if (status === 400 && code?.includes("region")) return "Stripe purchases aren't available in this region. Use your USDC address above.";
  if (status === 400 && code?.includes("amount")) return "Stripe couldn't accept that purchase amount. Try a different amount.";
  if (status >= 500) return "Stripe is temporarily unavailable. Try again shortly.";
  return "Stripe couldn't start this purchase. Use your USDC address above for now.";
}

/** Direct REST keeps the Worker small and avoids a Node-only Stripe SDK. */
export async function createStripeSession(input: {
  config: StripeConfig;
  reference: string;
  depositAddress: string;
  network: StripeNetwork;
  customerIp: string | null;
}): Promise<StripeSession> {
  const body = new URLSearchParams();
  body.set("destination_currency", "usdc");
  body.set("destination_network", input.network);
  body.set("destination_currencies[0]", "usdc");
  body.set("destination_networks[0]", input.network);
  body.set(`wallet_addresses[${input.network}]`, input.depositAddress);
  body.set("lock_wallet_address", "true");
  body.set("metadata[reference]", input.reference);
  if (input.customerIp && /^[0-9a-fA-F:.]{3,64}$/.test(input.customerIp)) {
    body.set("customer_ip_address", input.customerIp);
  }

  let response: Response;
  try {
    response = await fetch("https://api.stripe.com/v1/crypto/onramp_sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.config.secretKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "Idempotency-Key": input.reference,
        "Stripe-Version": STRIPE_API_VERSION,
      },
      body,
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new StripeRequestError(0, null, "We couldn't reach Stripe. Check recent top ups before trying again.");
  }

  const raw = await response.text();
  let payload: unknown = null;
  try {
    payload = JSON.parse(raw);
  } catch {
    // Handled below as a provider failure without exposing the response body.
  }
  if (!response.ok) {
    const error = (payload as { error?: { code?: unknown } } | null)?.error;
    const code = typeof error?.code === "string" ? error.code : null;
    console.warn("[stripe onramp] session refused", response.status, code ?? "no_code");
    throw new StripeRequestError(response.status, code, safeProviderReason(response.status, code));
  }
  return validateStripeSession(payload, {
    reference: input.reference,
    depositAddress: input.depositAddress,
    network: input.network,
    livemode: input.config.livemode,
  });
}

function signatureMatches(expected: string, supplied: string): boolean {
  if (!/^[0-9a-f]{64}$/i.test(supplied)) return false;
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(supplied, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Stripe signs `${timestamp}.${rawBody}`; verify before parsing any event. */
export function verifyStripeWebhookSignature(rawBody: string, header: string | null, secret: string, nowMs = Date.now()): boolean {
  if (!header || !secret) return false;
  const parts = header.split(",").map((part) => part.trim().split("=", 2));
  const timestamp = parts.find((part) => part[0] === "t")?.[1] ?? "";
  if (!/^\d{9,11}$/.test(timestamp)) return false;
  if (Math.abs(nowMs / 1000 - Number(timestamp)) > 300) return false;
  const signatures = parts.filter((part) => part[0] === "v1").map((part) => part[1] ?? "");
  if (signatures.length === 0) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  return signatures.some((signature) => signatureMatches(expected, signature));
}

export const StripeWebhookEventSchema = z.object({
  id: z.string().regex(/^evt_[A-Za-z0-9]+$/).max(160),
  object: z.literal("event"),
  type: z.literal("crypto.onramp_session.updated"),
  created: z.number().int().nonnegative(),
  livemode: z.boolean(),
  data: z.object({ object: StripeSessionSchema }),
});

export type StripeWebhookEvent = z.infer<typeof StripeWebhookEventSchema>;

export function parseStripeWebhookEvent(rawBody: string): StripeWebhookEvent {
  return StripeWebhookEventSchema.parse(JSON.parse(rawBody));
}
