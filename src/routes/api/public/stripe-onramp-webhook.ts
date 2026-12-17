import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

export const Route = createFileRoute("/api/public/stripe-onramp-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { readStripeWebhookBody, StripeBodyTooLargeError, readStripeWebhookSecret, verifyStripeWebhookSignature, parseStripeWebhookEvent } = await import("@/lib/bridge/stripe-onramp.server");
        let raw: string;
        try {
          raw = await readStripeWebhookBody(request);
        } catch (error) {
          if (error instanceof StripeBodyTooLargeError) return new Response("Payload too large", { status: 413 });
          return new Response("Could not read payload", { status: 400 });
        }
        const secret = readStripeWebhookSecret();
        if (!verifyStripeWebhookSignature(raw, request.headers.get("stripe-signature"), secret)) {
          return new Response("Invalid signature", { status: 401 });
        }

        let event;
        try {
          const kind = z.object({ type: z.string() }).parse(JSON.parse(raw)).type;
          if (kind !== "crypto.onramp_session.updated") return Response.json({ received: true });
          event = parseStripeWebhookEvent(raw);
        } catch {
          return new Response("Invalid payload", { status: 400 });
        }
        const session = event.data.object;
        if (session.livemode !== event.livemode) return new Response("Invalid payload", { status: 400 });
        const { stripeSessionCurrency, stripeSessionNetwork } = await import("@/lib/bridge/stripe-onramp");
        const details = session.transaction_details;
        const network = stripeSessionNetwork(details);
        const walletAddress = details.wallet_address ??
          (network ? details.wallet_addresses?.[network] : null) ?? null;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: result, error } = await supabaseAdmin.rpc("record_stripe_onramp_event", {
          p_event_id: event.id,
          p_event_created: event.created,
          p_reference: session.metadata?.reference ?? "",
          p_session_id: session.id,
          p_status: session.status,
          p_livemode: session.livemode,
          p_wallet_address: walletAddress ?? "",
          p_source_amount: details.source_amount ?? "",
          p_source_currency: details.source_currency ?? "",
          p_destination_amount: details.destination_amount ?? "",
          p_destination_currency: stripeSessionCurrency(details) ?? "",
          p_destination_network: network ?? "",
          p_transaction_id: details.transaction_id ?? "",
          p_session_created: session.created,
        });
        if (error) {
          console.error("[stripe onramp] status update failed");
          return new Response("Could not record event", { status: 500 });
        }
        if (result === "refused") return new Response("Invalid session", { status: 400 });
        return Response.json({ received: true });
      },
    },
  },
});
