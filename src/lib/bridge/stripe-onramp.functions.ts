import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { parseStripeDisplayStatus, preferredStripeNetwork, STRIPE_PILOT_MESSAGE, STRIPE_UNAVAILABLE, type StripeOnrampHistoryItem } from "./stripe-onramp";
import { stripeOriginForWallet } from "./stripe-onramp-origin";

const Addr = z.string().regex(/^T[1-9A-HJ-NP-Za-km-z]{25,40}$/);
const Envelope = z.object({
  owner: Addr,
  ts: z.number().int(),
  action: z.enum(["stripe-onramp-create", "stripe-onramp-history"]),
  body: z.string().max(240),
  sig: z.string().min(40).max(200),
});

/** The publishable key is safe for Stripe's browser SDK; the secret key never leaves the server. */
export const stripeOnrampConfig = createServerFn({ method: "GET" })
  .handler(async () => {
    const { readActiveStripeConfig } = await import("./stripe-onramp.server");
    const config = readActiveStripeConfig();
    const stripeOrigin = stripeOriginForWallet(new URL(getRequest().url).origin);
    return config && stripeOrigin
      ? { enabled: true as const, publishableKey: config.publishableKey, livemode: config.livemode, stripeOrigin }
      : { enabled: false as const, publishableKey: null, livemode: null, stripeOrigin: null };
  });

/** Mint only against a fresh, server-verified permanent USDC receiving record. */
export const createStripeOnrampSession = createServerFn({ method: "POST" })
  .inputValidator((d) => Envelope.parse(d))
  .handler(async ({ data }) => {
    const { readActiveStripeConfig, createStripeSession, StripeRequestError, stripeOnrampAllowed } = await import("./stripe-onramp.server");
    const config = readActiveStripeConfig();
    const stripeOrigin = stripeOriginForWallet(new URL(getRequest().url).origin);
    if (!config || !stripeOrigin) return { ok: false as const, reason: STRIPE_UNAVAILABLE };

    const { openEnvelope } = await import("./bridge.server");
    const sb = await openEnvelope(data, "stripe-onramp-create");
    if (!(await stripeOnrampAllowed(sb, data.owner))) return { ok: false as const, reason: STRIPE_PILOT_MESSAGE };
    const { readUsdcState } = await import("./usdc-record.server");
    const state = await readUsdcState(sb, data.owner);
    if (state.kind === "none") return { ok: false as const, reason: "Set up your USDC address above first, then come back to Stripe." };
    if (state.kind === "stale") return { ok: false as const, reason: "Confirm your USDC address above first, then come back to Stripe." };
    if (state.kind === "blocked") return { ok: false as const, reason: state.reason };

    const network = preferredStripeNetwork(state.deposit.rails);
    if (!network) return { ok: false as const, reason: "Your verified USDC address isn't available on a Stripe-supported network." };
    const reference = crypto.randomUUID();
    const { claimStripeOnrampSession } = await import("./stripe-onramp-claim.server");
    const claim = await claimStripeOnrampSession(sb, {
      reference,
      owner: data.owner,
      depositAddress: state.deposit.depositAddress,
      network,
    });
    if (claim === "wait") return { ok: false as const, reason: "A Stripe purchase was started in the last minute. Check recent top ups or wait a minute." };
    if (claim !== "ok") return { ok: false as const, reason: "Couldn't prepare your Stripe purchase. Try again." };

    const { clientIp } = await import("../rate-limit.server");
    const ip = clientIp(getRequest().headers);
    let session;
    try {
      session = await createStripeSession({
        config,
        reference,
        depositAddress: state.deposit.depositAddress,
        network,
        customerIp: ip === "unknown" ? null : ip,
      });
    } catch (error) {
      await sb.from("stripe_onramp_sessions").update({ status: "creation_failed", updated_at: new Date().toISOString() }).eq("reference", reference);
      const reason = error instanceof StripeRequestError
        ? error.message
        : error instanceof Error && error.message.includes("couldn't verify")
          ? error.message
          : "We couldn't confirm Stripe started. Check recent top ups before trying again.";
      return { ok: false as const, reason };
    }

    const { error: updateError } = await sb.from("stripe_onramp_sessions").update({
      session_id: session.id,
      status: session.status,
      livemode: session.livemode,
      stripe_created_at: session.created,
      updated_at: new Date().toISOString(),
    }).eq("reference", reference).eq("status", "creating");
    if (updateError) {
      console.error("[stripe onramp] created session could not be saved");
      return { ok: false as const, reason: "We couldn't save your Stripe purchase. Check recent top ups before trying again." };
    }
    return {
      ok: true as const,
      clientSecret: session.client_secret,
      sessionId: session.id,
      status: session.status,
      livemode: session.livemode,
      network,
      reference,
    };
  });

/** Owner-only recent status history; client secrets and receiving addresses stay out. */
export const stripeOnrampHistory = createServerFn({ method: "POST" })
  .inputValidator((d) => Envelope.parse(d))
  .handler(async ({ data }): Promise<{ allowed: boolean; sessions: StripeOnrampHistoryItem[] }> => {
    const { openEnvelope } = await import("./bridge.server");
    const sb = await openEnvelope(data, "stripe-onramp-history");
    const { stripeOnrampAllowed } = await import("./stripe-onramp.server");
    if (!(await stripeOnrampAllowed(sb, data.owner))) return { allowed: false, sessions: [] };
    const { data: rows, error } = await sb.from("stripe_onramp_sessions")
      .select("reference,session_id,status,livemode,source_amount,source_currency,destination_amount,destination_currency,destination_network,transaction_id,created_at")
      .eq("owner_address", data.owner)
      .order("created_at", { ascending: false })
      .limit(5);
    if (error) return { allowed: true, sessions: [] };
    return {
      allowed: true,
      sessions: (rows ?? []).map((row) => ({
        reference: row.reference,
        sessionId: row.session_id,
        status: parseStripeDisplayStatus(row.status),
        livemode: row.livemode,
        sourceAmount: row.source_amount,
        sourceCurrency: row.source_currency,
        destinationAmount: row.destination_amount,
        destinationCurrency: row.destination_currency,
        destinationNetwork: row.destination_network,
        transactionId: row.transaction_id,
        createdAt: row.created_at,
      })),
    };
  });
