/**
 * The per-wallet key NectarGIVE uses to sign every call to (and verify every
 * call from) NectarPay. NectarPay issues one key per wallet from Admin → Give →
 * Wallets; the setting is NECTARPAY_KEY. The former name NECTARPAY_PARTNER_KEY
 * is still read so rotating the secret cannot leave a running wallet unsigned;
 * drop that fallback once the old secret is retired. A remix must have its own
 * key and id; never use another wallet's key or NectarPay's default partner.
 */
export function nectarPayPartnerKey(): string | undefined {
  return process.env["NECTARPAY_KEY"]?.trim() || process.env["NECTARPAY_PARTNER_KEY"]?.trim() || undefined;
}

export function nectarPayPartnerId(): string | undefined {
  const id = process.env["NECTARPAY_PARTNER_ID"]?.trim();
  return id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? id : undefined;
}
