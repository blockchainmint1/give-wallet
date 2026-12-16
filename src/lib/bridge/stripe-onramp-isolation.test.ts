import { describe, expect, it } from "vitest";
import {
  PREVIEW_WALLET_ORIGIN,
  STRIPE_ONRAMP_ORIGIN,
  StripeWindowMessageSchema,
  StripeWindowSessionMessageSchema,
  WALLET_ORIGIN,
  stripeDocumentRedirect,
  stripeOriginForWallet,
  stripeWindowParentAllowed,
  stripeWindowUrl,
} from "./stripe-onramp-origin";
import { claimStripeOnrampSession } from "./stripe-onramp-claim.server";

const SESSION = {
  type: "nectargive:stripe-session",
  sessionId: "cos_Test123",
  clientSecret: "cos_Test123_secret_exampleValue123",
  publishableKey: "pk_test_example123",
  livemode: false,
  network: "base",
} as const;

describe("Stripe separate-origin pairing", () => {
  it("maps only the exact wallet addresses to the existing second address", () => {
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

  it("accepts status only with a session id and known Stripe status", () => {
    expect(StripeWindowMessageSchema.safeParse({ type: "nectargive:stripe-status", sessionId: SESSION.sessionId, status: "requires_payment" }).success).toBe(true);
    expect(StripeWindowMessageSchema.safeParse({ type: "nectargive:stripe-status", sessionId: SESSION.sessionId, status: "paid_and_credit_tsd" }).success).toBe(false);
  });
});

describe("Stripe durable per-wallet claim boundary", () => {
  const input = { reference: crypto.randomUUID(), owner: "T123456789ABCDEFGHJKLMNPQRST", depositAddress: "0x694C2Fd739e13483a63fa874F49797d87c69dB1d", network: "base" as const };

  it("accepts only an explicit ok and lowercases the receiving address", async () => {
    let args: Record<string, unknown> = {};
    const db = { rpc: async (_name: string, supplied: Record<string, unknown>) => { args = supplied; return { data: "ok", error: null }; } };
    expect(await claimStripeOnrampSession(db, input)).toBe("ok");
    expect(args["p_deposit_address"]).toBe(input.depositAddress.toLowerCase());
  });

  it("fails closed for a wait, an error, an unknown answer or a throw", async () => {
    expect(await claimStripeOnrampSession({ rpc: async () => ({ data: "wait", error: null }) }, input)).toBe("wait");
    expect(await claimStripeOnrampSession({ rpc: async () => ({ data: null, error: new Error("missing") }) }, input)).toBe("error");
    expect(await claimStripeOnrampSession({ rpc: async () => ({ data: "yes", error: null }) }, input)).toBe("error");
    expect(await claimStripeOnrampSession({ rpc: async () => { throw new Error("missing"); } }, input)).toBe("error");
  });
});
