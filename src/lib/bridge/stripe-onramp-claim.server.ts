export type StripeClaimResult = "ok" | "wait" | "error";

type ClaimDb = {
  rpc: (name: "claim_stripe_onramp_session", args: {
    p_reference: string;
    p_owner: string;
    p_deposit_address: string;
    p_destination_network: "base" | "ethereum";
  }) => Promise<{ data: unknown; error: unknown }>;
};

/** The migration is review-gated. Its generated type is absent until approval, so keep
 *  this narrow boundary and accept only the two explicit database answers. */
export async function claimStripeOnrampSession(sb: unknown, input: {
  reference: string;
  owner: string;
  depositAddress: string;
  network: "base" | "ethereum";
}): Promise<StripeClaimResult> {
  try {
    const { data, error } = await (sb as ClaimDb).rpc("claim_stripe_onramp_session", {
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
