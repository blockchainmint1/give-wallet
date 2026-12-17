import { createHmac } from "crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  parseStripeDisplayStatus,
  preferredStripeNetwork,
  stripeKeyMode,
  stripeKeysMatch,
  stripeStatusPresentation,
  validateStripeSession,
} from "./stripe-onramp";
import {
  StripeBodyTooLargeError,
  parseStripeWebhookEvent,
  readActiveStripeConfig,
  stripeOnrampAllowed,
  readStripeConfig,
  readStripeWebhookBody,
  readStripeWebhookSecret,
  stripeActivationAllowed,
  verifyStripeWebhookSignature,
} from "./stripe-onramp.server";

const ADDRESS = "0x694C2Fd739e13483a63fa874F49797d87c69dB1d";
const REFERENCE = "5ab21624-d612-45f0-a214-b499bda2a0e5";

function session(overrides: Record<string, unknown> = {}) {
  return {
    id: "cos_Test123",
    object: "crypto.onramp_session",
    client_secret: "cos_Test123_secret_exampleValue123",
    created: 1_800_000_000,
    livemode: false,
    metadata: { reference: REFERENCE },
    status: "initialized",
    transaction_details: {
      destination_amount: null,
      destination_currencies: ["usdc"],
      destination_currency: "usdc",
      destination_network: "base",
      destination_networks: ["base"],
      lock_wallet_address: true,
      source_amount: null,
      source_currency: null,
      transaction_id: null,
      wallet_address: null,
      wallet_addresses: { base: ADDRESS },
    },
    ...overrides,
  };
}

describe("Stripe onramp destination lock", () => {
  it("uses Ethereum, the rail Stripe's live account accepted, and does not offer unproven Base", () => {
    expect(preferredStripeNetwork(["ethereum", "base"])).toBe("ethereum");
    expect(preferredStripeNetwork(["ethereum"])).toBe("ethereum");
    expect(preferredStripeNetwork(["base"])).toBeNull();
    expect(preferredStripeNetwork([])).toBeNull();
  });

  it("accepts a session only when every locked value matches", () => {
    const checked = validateStripeSession(session(), { reference: REFERENCE, depositAddress: ADDRESS.toLowerCase(), network: "base", livemode: false });
    expect(checked.id).toBe("cos_Test123");
  });

  it("accepts Stripe's initialized reply with null singular selections and locked lists", () => {
    const initialized = session({ transaction_details: {
      ...session().transaction_details,
      destination_currency: null,
      destination_network: null,
    } });
    const checked = validateStripeSession(initialized, { reference: REFERENCE, depositAddress: ADDRESS, network: "base", livemode: false });
    expect(checked.transaction_details.destination_currencies).toEqual(["usdc"]);
  });

  it.each([
    ["another address", { transaction_details: { ...session().transaction_details, wallet_addresses: { base: "0x0000000000000000000000000000000000000000" } } }],
    ["unlocked address", { transaction_details: { ...session().transaction_details, lock_wallet_address: false } }],
    ["another coin", { transaction_details: { ...session().transaction_details, destination_currency: "eth" } }],
    ["another network", { transaction_details: { ...session().transaction_details, destination_network: "ethereum" } }],
    ["another owner reference", { metadata: { reference: "someone-else" } }],
    ["live and test mixed", { livemode: true }],
  ])("refuses %s", (_name, override) => {
    expect(() => validateStripeSession(session(override), { reference: REFERENCE, depositAddress: ADDRESS, network: "base", livemode: false })).toThrow();
  });
});

describe("Stripe key configuration and status wording", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("reads the saved STRIPE_SECRET and STRIPE_KEY names", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    vi.stubEnv("STRIPE_PUBLISHABLE_KEY", "");
    vi.stubEnv("STRIPE_SECRET", "rk_live_example");
    vi.stubEnv("STRIPE_KEY", "pk_live_example");
    expect(readStripeConfig()).toEqual({
      secretKey: "rk_live_example",
      publishableKey: "pk_live_example",
      livemode: true,
    });
  });

  it("accepts the saved entries in either order without exposing the secret", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    vi.stubEnv("STRIPE_PUBLISHABLE_KEY", "");
    vi.stubEnv("STRIPE_SECRET", "pk_live_example");
    vi.stubEnv("STRIPE_KEY", "rk_live_example");
    expect(readStripeConfig()).toEqual({
      secretKey: "rk_live_example",
      publishableKey: "pk_live_example",
      livemode: true,
    });
  });

  it("accepts matching restricted or standard keys by mode", () => {
    expect(stripeKeyMode("rk_test_example")).toBe("test");
    expect(stripeKeysMatch("rk_live_example", "pk_live_example")).toBe(true);
    expect(stripeKeysMatch("sk_test_example", "pk_test_example")).toBe(true);
  });

  it("fails closed for unknown or mixed-mode keys", () => {
    expect(stripeKeyMode("not-a-key")).toBeNull();
    expect(stripeKeysMatch("rk_live_example", "pk_test_example")).toBe(false);
    expect(stripeKeysMatch("unknown", "pk_live_example")).toBe(false);
  });

  it("requires the reviewed switch, a key pair and the webhook secret together", () => {
    const config = { secretKey: "rk_live_example", publishableKey: "pk_live_example", livemode: true };
    expect(stripeActivationAllowed(false, config, "whsec_example")).toBe(false);
    expect(stripeActivationAllowed(true, null, "whsec_example")).toBe(false);
    expect(stripeActivationAllowed(true, config, "")).toBe(false);
    expect(stripeActivationAllowed(true, config, "whsec_example")).toBe(true);
  });

  it("activates only when the reviewed switch, a key pair and the webhook secret are all present", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    vi.stubEnv("STRIPE_PUBLISHABLE_KEY", "");
    vi.stubEnv("STRIPE_SECRET", "rk_live_example");
    vi.stubEnv("STRIPE_KEY", "pk_live_example");
    vi.stubEnv("STRIPE_ONRAMP_WEBHOOK_SECRET", "");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");
    expect(readStripeConfig()).not.toBeNull();
    expect(readActiveStripeConfig()).toBeNull();
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_example");
    expect(readActiveStripeConfig()).not.toBeNull();
  });

  it("recognizes Bobby's saved STRIPE_WEBHOOK_SECRET name without exposing its value", () => {
    vi.stubEnv("STRIPE_ONRAMP_WEBHOOK_SECRET", "");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "  whsec_example  ");
    expect(readStripeWebhookSecret()).toBe("whsec_example");
  });

  it("does not describe USDC delivery as TSD already credited", () => {
    expect(stripeStatusPresentation("fulfillment_complete").title).toBe("USDC delivered");
    expect(stripeStatusPresentation("fulfillment_complete").detail).toContain("TSD conversion happens separately");
  });

  it("fails closed for an unknown stored status", () => {
    expect(parseStripeDisplayStatus("fulfillment_complete")).toBe("fulfillment_complete");
    expect(parseStripeDisplayStatus("something_unexpected")).toBe("needs_review");
  });

  it("does not claim an interrupted setup definitely did not start", () => {
    expect(stripeStatusPresentation("creation_failed").title).toBe("Start unconfirmed");
  });
});

describe("Stripe webhook verification", () => {
  const secret = "whsec_test_only_not_a_real_credential";
  const raw = JSON.stringify({ id: "evt_Test123", type: "crypto.onramp_session.updated" });
  const timestamp = 1_800_000_000;
  const now = timestamp * 1000;
  const signature = createHmac("sha256", secret).update(`${timestamp}.${raw}`).digest("hex");

  it("accepts a fresh signature over the exact raw body", () => {
    expect(verifyStripeWebhookSignature(raw, `t=${timestamp},v1=${signature}`, secret, now)).toBe(true);
  });

  it("rejects altered content, stale timestamps and bad signatures", () => {
    expect(verifyStripeWebhookSignature(`${raw} `, `t=${timestamp},v1=${signature}`, secret, now)).toBe(false);
    expect(verifyStripeWebhookSignature(raw, `t=${timestamp - 301},v1=${signature}`, secret, now)).toBe(false);
    expect(verifyStripeWebhookSignature(raw, `t=${timestamp},v1=${"0".repeat(64)}`, secret, now)).toBe(false);
    expect(verifyStripeWebhookSignature(raw, null, secret, now)).toBe(false);
  });

  it("caps declared and streamed webhook bodies without changing accepted raw bytes", async () => {
    const raw = JSON.stringify({ ok: true });
    expect(await readStripeWebhookBody(new Request("https://wallet.example/webhook", { method: "POST", body: raw }), 1024)).toBe(raw);
    const tooLarge = "x".repeat(1025);
    await expect(readStripeWebhookBody(new Request("https://wallet.example/webhook", {
      method: "POST", headers: { "content-length": "1025" }, body: tooLarge,
    }), 1024)).rejects.toBeInstanceOf(StripeBodyTooLargeError);
    await expect(readStripeWebhookBody(new Request("https://wallet.example/webhook", {
      method: "POST", body: tooLarge,
    }), 1024)).rejects.toBeInstanceOf(StripeBodyTooLargeError);
  });

  it("validates the complete updated-session event after verification", () => {
    const event = parseStripeWebhookEvent(JSON.stringify({
      id: "evt_Test123",
      object: "event",
      type: "crypto.onramp_session.updated",
      created: timestamp,
      livemode: false,
      data: { object: session() },
    }));
    expect(event.data.object.transaction_details.wallet_addresses?.["base"]).toBe(ADDRESS);
  });
});

describe("Stripe approved-wallet rollout", () => {
  const list = (row: unknown, error: unknown = null) => {
    const seen: string[] = [];
    const sb = {
      from: (table: string) => ({
        select: () => ({
          eq: (_column: string, value: string) => {
            seen.push(`${table}:${value}`);
            return { maybeSingle: async () => ({ data: row, error }) };
          },
        }),
      }),
    } as unknown as Parameters<typeof stripeOnrampAllowed>[0];
    return { sb, seen };
  };

  it("lets a listed wallet start Stripe and refuses an unlisted one", async () => {
    const listed = list({ owner_address: "Tlisted" });
    expect(await stripeOnrampAllowed(listed.sb, "Tlisted", true)).toBe(true);
    expect(listed.seen).toEqual(["bridge_pilot_wallets:Tlisted"]);
    expect(await stripeOnrampAllowed(list(null).sb, "Tother", true)).toBe(false);
  });

  it("refuses when the list cannot be read", async () => {
    expect(await stripeOnrampAllowed(list({ owner_address: "Tlisted" }, { message: "down" }).sb, "Tlisted", true)).toBe(false);
  });

  it("is limited to approved wallets by default, and opens to all only when the switch is off", async () => {
    expect(await stripeOnrampAllowed(list(null).sb, "Tother")).toBe(false);
    const open = list(null);
    expect(await stripeOnrampAllowed(open.sb, "Tother", false)).toBe(true);
    expect(open.seen).toEqual([]);
  });
});
