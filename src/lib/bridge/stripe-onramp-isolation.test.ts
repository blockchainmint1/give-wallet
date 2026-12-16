import { describe, expect, it } from "vitest";
import {
  DEFAULT_HOST_ORIGIN,
  PREVIEW_WALLET_ORIGIN,
  STRIPE_ONRAMP_ORIGIN,
  StripeWindowMessageSchema,
  StripeWindowSessionMessageSchema,
  WALLET_ORIGIN,
  openerPolicyForDocument,
  stripeDocumentRedirect,
  stripeOriginForWallet,
  stripeWindowParentAllowed,
  stripeWindowUrl,
} from "./stripe-onramp-origin";
import { claimStripeOnrampSession } from "./stripe-onramp-claim.server";
import { stripeStatusSettled } from "./stripe-onramp";

type ClaimDb = Parameters<typeof claimStripeOnrampSession>[0];
const fakeDb = (rpc: (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>) => ({ rpc }) as unknown as ClaimDb;

const SESSION = {
  type: "nectargive:stripe-session",
  sessionId: "cos_Test123",
  clientSecret: "cos_Test123_secret_exampleValue123",
  publishableKey: "pk_test_example123",
  livemode: false,
  network: "base",
} as const;

describe("Stripe separate-origin pairing", () => {
  it("uses the dedicated purchase address, never the shared hosting address", () => {
    expect(STRIPE_ONRAMP_ORIGIN).toBe("https://pay.give.nectar-pay.com");
    expect(stripeOriginForWallet(DEFAULT_HOST_ORIGIN)).toBeNull();
    expect(stripeWindowParentAllowed(STRIPE_ONRAMP_ORIGIN, DEFAULT_HOST_ORIGIN)).toBe(false);
  });

  it("sends every page on the hosting default address to the wallet address", () => {
    const page = new Request(`${DEFAULT_HOST_ORIGIN}/wallet?x=1`, { headers: { accept: "text/html" } });
    expect(stripeDocumentRedirect(page)).toBe(`${WALLET_ORIGIN}/wallet?x=1`);
    const window = new Request(`${DEFAULT_HOST_ORIGIN}/stripe-onramp-window`, { headers: { accept: "text/html" } });
    expect(stripeDocumentRedirect(window)).toBe(`${WALLET_ORIGIN}/stripe-onramp-window`);
    const asset = new Request(`${DEFAULT_HOST_ORIGIN}/assets/wallet.js`, { headers: { accept: "*/*" } });
    expect(stripeDocumentRedirect(asset)).toBeNull();
  });

  it("sends the purchase window from the wallet address to the dedicated address", () => {
    const onWallet = new Request(`${WALLET_ORIGIN}/stripe-onramp-window`, { headers: { accept: "text/html" } });
    expect(stripeDocumentRedirect(onWallet)).toBe(`${STRIPE_ONRAMP_ORIGIN}/stripe-onramp-window?parent=${encodeURIComponent(WALLET_ORIGIN)}`);
  });

  it("maps only the exact wallet addresses to the dedicated address", () => {
    expect(stripeOriginForWallet(WALLET_ORIGIN)).toBe(STRIPE_ONRAMP_ORIGIN);
    expect(stripeOriginForWallet(PREVIEW_WALLET_ORIGIN)).toBe(STRIPE_ONRAMP_ORIGIN);
    expect(stripeOriginForWallet("http://localhost:8080")).toBe("http://127.0.0.1:8080");
    expect(stripeOriginForWallet("https://wallet.give.nectar-pay.com.evil.example")).toBeNull();
    expect(stripeOriginForWallet("https://someone-else.lovable.app")).toBeNull();
  });

  it("accepts only the matching parent and Stripe origin pair", () => {
    expect(stripeWindowParentAllowed(STRIPE_ONRAMP_ORIGIN, WALLET_ORIGIN)).toBe(true);
    expect(stripeWindowParentAllowed(STRIPE_ONRAMP_ORIGIN, "https://evil.example")).toBe(false);
    expect(stripeWindowParentAllowed(WALLET_ORIGIN, WALLET_ORIGIN)).toBe(false);
    expect(stripeWindowUrl(WALLET_ORIGIN)).toBe(`${STRIPE_ONRAMP_ORIGIN}/stripe-onramp-window?parent=${encodeURIComponent(WALLET_ORIGIN)}`);
  });

  it("redirects wallet documents away from Stripe's origin without blocking assets or APIs", () => {
    const walletOnStripe = new Request(`${STRIPE_ONRAMP_ORIGIN}/wallet`, { headers: { accept: "text/html" } });
    expect(stripeDocumentRedirect(walletOnStripe)).toBe(`${WALLET_ORIGIN}/wallet`);
    const asset = new Request(`${STRIPE_ONRAMP_ORIGIN}/assets/wallet.js`, { headers: { accept: "*/*" } });
    expect(stripeDocumentRedirect(asset)).toBeNull();
    const webhook = new Request(`${STRIPE_ONRAMP_ORIGIN}/api/public/stripe-onramp-webhook`, { method: "POST", headers: { accept: "text/html" } });
    expect(stripeDocumentRedirect(webhook)).toBeNull();
    const isolated = new Request(`${STRIPE_ONRAMP_ORIGIN}/stripe-onramp-window?parent=${encodeURIComponent(WALLET_ORIGIN)}`, { headers: { accept: "text/html" } });
    expect(stripeDocumentRedirect(isolated)).toBeNull();
  });
});

describe("Stripe cross-origin message validation", () => {
  it("accepts a matching session and publishable-key mode", () => {
    expect(StripeWindowSessionMessageSchema.parse(SESSION)).toEqual(SESSION);
  });

  it.each([
    ["a different session secret", { clientSecret: "cos_Other_secret_exampleValue123" }],
    ["mixed live and test modes", { livemode: true }],
    ["a private key", { publishableKey: "rk_test_example123" }],
    ["an extra field", { owner: "Tsomething" }],
  ])("refuses %s", (_name, override) => {
    expect(StripeWindowSessionMessageSchema.safeParse({ ...SESSION, ...override }).success).toBe(false);
  });

  it("accepts only the ready message from the purchase window", () => {
    expect(StripeWindowMessageSchema.safeParse({ type: "nectargive:stripe-window-ready" }).success).toBe(true);
    expect(StripeWindowMessageSchema.safeParse({ type: "nectargive:stripe-window-ready", extra: 1 }).success).toBe(false);
    expect(StripeWindowMessageSchema.safeParse({ type: "nectargive:stripe-status", sessionId: SESSION.sessionId, status: "fulfillment_complete" }).success).toBe(false);
    expect(StripeWindowMessageSchema.safeParse({ type: "nectargive:stripe-error", sessionId: SESSION.sessionId, message: "x" }).success).toBe(false);
  });
});

describe("Wallet opener policy and status polling", () => {
  it("protects wallet pages and leaves only the pop-up return pages and Stripe's window open", () => {
    for (const path of ["/", "/wallet", "/give", "/merchants", "/bridge-return/extra"]) {
      expect(openerPolicyForDocument(path)).toBe("same-origin-allow-popups");
    }
    for (const path of ["/sso", "/bridge-return", "/stripe-onramp-window"]) {
      expect(openerPolicyForDocument(path)).toBeNull();
    }
  });

  it("keeps asking until a purchase is finished, refused, failed or flagged", () => {
    for (const status of ["creating", "initialized", "requires_payment", "fulfillment_processing"] as const) {
      expect(stripeStatusSettled(status)).toBe(false);
    }
    for (const status of ["fulfillment_complete", "rejected", "error", "creation_failed", "needs_review"] as const) {
      expect(stripeStatusSettled(status)).toBe(true);
    }
  });
});

describe("Stripe durable per-wallet claim boundary", () => {
  const input = { reference: crypto.randomUUID(), owner: "T123456789ABCDEFGHJKLMNPQRST", depositAddress: "0x694C2Fd739e13483a63fa874F49797d87c69dB1d", network: "base" as const };

  it("accepts only an explicit ok and lowercases the receiving address", async () => {
    let args: Record<string, unknown> = {};
    const db = fakeDb(async (_name, supplied) => { args = supplied; return { data: "ok", error: null }; });
    expect(await claimStripeOnrampSession(db, input)).toBe("ok");
    expect(args["p_deposit_address"]).toBe(input.depositAddress.toLowerCase());
  });

  it("fails closed for a wait, an error, an unknown answer or a throw", async () => {
    expect(await claimStripeOnrampSession(fakeDb(async () => ({ data: "wait", error: null })), input)).toBe("wait");
    expect(await claimStripeOnrampSession(fakeDb(async () => ({ data: null, error: new Error("missing") })), input)).toBe("error");
    expect(await claimStripeOnrampSession(fakeDb(async () => ({ data: "yes", error: null })), input)).toBe("error");
    expect(await claimStripeOnrampSession(fakeDb(async () => { throw new Error("missing"); }), input)).toBe("error");
  });
});
