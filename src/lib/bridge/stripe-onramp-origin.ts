import { z } from "zod";
import { stripeSessionStatuses } from "./stripe-onramp";

/** Existing public deployment reserved for Stripe's isolated purchase window. */
export const STRIPE_ONRAMP_ORIGIN = "https://nectar-give-wallet.lovable.app";
export const WALLET_ORIGIN = "https://wallet.give.nectar-pay.com";
export const PREVIEW_WALLET_ORIGIN = "https://id-preview--c7bb009f-8558-4091-867b-65807fa0748b.lovable.app";
export const STRIPE_ONRAMP_PATH = "/stripe-onramp-window";
const LOCAL_WALLET_ORIGIN = "http://localhost:8080";
const LOCAL_STRIPE_ORIGIN = "http://127.0.0.1:8080";

function parsedOrigin(value: string): string | null {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

/** Exact origin pairs only. A lookalike host or arbitrary Lovable site never qualifies. */
export function stripeOriginForWallet(walletOrigin: string): string | null {
  const origin = parsedOrigin(walletOrigin);
  if (origin === WALLET_ORIGIN || origin === PREVIEW_WALLET_ORIGIN) return STRIPE_ONRAMP_ORIGIN;
  if (origin === LOCAL_WALLET_ORIGIN) return LOCAL_STRIPE_ORIGIN;
  return null;
}

export function stripeWindowUrl(walletOrigin: string): string | null {
  const parent = parsedOrigin(walletOrigin);
  const stripeOrigin = parent ? stripeOriginForWallet(parent) : null;
  if (!parent || !stripeOrigin) return null;
  const url = new URL(STRIPE_ONRAMP_PATH, stripeOrigin);
  url.searchParams.set("parent", parent);
  return url.toString();
}

export function stripeWindowParentAllowed(stripeOrigin: string, parentOrigin: string): boolean {
  const stripe = parsedOrigin(stripeOrigin);
  const parent = parsedOrigin(parentOrigin);
  return Boolean(stripe && parent && stripeOriginForWallet(parent) === stripe);
}

export function isStripeOnrampOrigin(origin: string): boolean {
  const parsed = parsedOrigin(origin);
  return parsed === STRIPE_ONRAMP_ORIGIN || parsed === LOCAL_STRIPE_ORIGIN;
}

/** Keep every wallet page off Stripe's origin, and the purchase window off wallet origins.
 *  Static assets and non-document API requests are untouched. */
export function stripeDocumentRedirect(request: Request): string | null {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const documentRequest = request.headers.get("sec-fetch-dest") === "document" ||
    (request.headers.get("accept") ?? "").includes("text/html");
  if (!documentRequest) return null;
  const url = new URL(request.url);
  if (isStripeOnrampOrigin(url.origin)) {
    if (url.pathname === STRIPE_ONRAMP_PATH) return null;
    const walletOrigin = url.origin === LOCAL_STRIPE_ORIGIN ? LOCAL_WALLET_ORIGIN : WALLET_ORIGIN;
    return new URL(`${url.pathname}${url.search}`, walletOrigin).toString();
  }
  if (url.pathname === STRIPE_ONRAMP_PATH && stripeOriginForWallet(url.origin)) {
    return stripeWindowUrl(url.origin);
  }
  return null;
}

export const StripeWindowSessionMessageSchema = z.object({
  type: z.literal("nectargive:stripe-session"),
  sessionId: z.string().regex(/^cos_[A-Za-z0-9]+$/).max(160),
  clientSecret: z.string().regex(/^cos_[A-Za-z0-9]+_secret_[A-Za-z0-9_-]+$/).max(1024),
  publishableKey: z.string().regex(/^pk_(live|test)_[A-Za-z0-9]+$/).max(256),
  livemode: z.boolean(),
  network: z.enum(["base", "ethereum"]),
}).strict().superRefine((message, context) => {
  if (!message.clientSecret.startsWith(`${message.sessionId}_secret_`)) {
    context.addIssue({ code: "custom", message: "Session secret does not match session id" });
  }
  if (message.publishableKey.startsWith("pk_live_") !== message.livemode) {
    context.addIssue({ code: "custom", message: "Publishable key mode does not match session" });
  }
});

export type StripeWindowSessionMessage = z.infer<typeof StripeWindowSessionMessageSchema>;

export const StripeWindowMessageSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("nectargive:stripe-window-ready") }).strict(),
  z.object({
    type: z.literal("nectargive:stripe-status"),
    sessionId: z.string().regex(/^cos_[A-Za-z0-9]+$/).max(160),
    status: z.enum(stripeSessionStatuses),
  }).strict(),
  z.object({
    type: z.literal("nectargive:stripe-error"),
    sessionId: z.string().regex(/^cos_[A-Za-z0-9]+$/).max(160),
    message: z.string().min(1).max(200),
  }).strict(),
]);

export type StripeWindowMessage = z.infer<typeof StripeWindowMessageSchema>;
