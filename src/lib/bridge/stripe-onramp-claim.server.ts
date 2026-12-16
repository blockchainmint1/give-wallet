import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type StripeClaimResult = "ok" | "wait" | "error";

/** Durable one-per-minute claim per wallet (migration 0017). Only the two explicit database
 *  answers are accepted; an error, an unknown answer or a throw fails closed. */
export async function claimStripeOnrampSession(sb: Pick<SupabaseClient<Database>, "rpc">, input: {
  reference: string;
  owner: string;
  depositAddress: string;
  network: "base" | "ethereum";
}): Promise<StripeClaimResult> {
  try {
    const { data, error } = await sb.rpc("claim_stripe_onramp_session", {
      p_reference: input.reference,
      p_owner: input.owner,
      p_deposit_address: input.depositAddress.toLowerCase(),
      p_destination_network: input.network,
    });
    if (error) return "error";
    return data === "ok" || data === "wait" ? data : "error";
  } catch {
    return "error";
  }
}
