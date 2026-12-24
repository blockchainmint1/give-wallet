# NectarGIVE Wallet · developer hand-off for security audit

**Repository:** github.com/blockchainmint1/give-wallet
**Branch:** `claude/nectarpay-signer-key-1798132308`
**Commit for review:** `d0394f97f5fd8b20da89a53c0d2e49558caa127e` (short `d0394f9`)
**Base:** `main` at `e91ce2c`
**Date:** 2026-12-24
**Urgency:** production impact. The deployed wallet currently shows an empty Give list and performs no Give split, because NectarPay's live feed is signed by a key the wallet does not trust.

---

## 1. What happened upstream

NectarPay moved from Lovable to its own AWS server on 23 Dec 2026. Two credentials changed:

1. **The Give cause-list signing key was lost** in the move and NectarPay's operator set a new one on 24 Dec. The public feed `GET https://app.nectar-pay.com/api/public/v1/egiving/causes` is live again, signed by `Tetg3kWkTKonYZgfSvSmFhdLQstkYJVHF5` instead of the pinned `TmFtZmNYbLmK9uiS3zcXdWUrShB9WqxVdQ`.
2. **The shared partner HMAC key is being replaced with one key per wallet**, generated in NectarPay Admin → Give → Wallets. The owner chose the wallet-side setting name `NECTARPAY_KEY`.

The wallet's pinned-signer check did its job: with the old pin the parsers return null, so the list is empty and no program wallet is trusted. That is the intended fail-closed behaviour, and it is why Give is down until this change ships.

## 2. The change

| File | Change |
|---|---|
| `src/lib/give/charities.ts` | `NECTARPAY_CAUSES_SIGNER` pinned to the new address, with a comment recording the rotation, the old address and the rule that the pin changes only after the owner confirms it in NectarPay Admin. Parsing and verification logic untouched. |
| `src/lib/give/charities.test.ts` | Fixture replaced with the live signed list fetched 2026-12-24 16:06 UTC (3 causes + program address). New assertions: program address read only from the verified payload; a swapped cause or program address is refused; a different signer is refused; **the retired signer with its genuine old signature is refused.** |
| `src/lib/nectarpay-key.server.ts` | `nectarPayPartnerKey()` reads `NECTARPAY_KEY` first (trimmed), then falls back to `NECTARPAY_PARTNER_KEY`. Nothing else: the legacy `NFC_PAY_SECRET` is still never read. |
| `src/lib/nectarpay-key.server.test.ts` | Tests for precedence, fallback, and the legacy-secret refusal. |
| `src/lib/nectarpay-sticker.server.ts`, `src/lib/pop-claim.server.ts` | Comment text only (`NFC_PAY_SECRET` → `NECTARPAY_KEY`). |
| `README.md`, `AGENTS.md` | Secrets table and rule lines updated; new rule on how the signer pin may change. |

No database change. No change to signing shape, headers (`X-HME-Partner`, `X-HME-Timestamp`, `X-HME-Signature`), timestamps, reply verification, split logic or custody. Every outbound signed call still requires `NECTARPAY_PARTNER_ID`.

## 3. How the new signer was established

- The new address was reported by the NectarPay developer (via its Claude session) and **then confirmed by the owner** before pinning. The pin was not taken from the feed.
- Independently, I fetched the live feed and ran the wallet's own `verifyTxcMessage` against it: the signature verifies for the new signer and fails for the old one. The embedded `program_address` equals the top-level one.
- The retired signer is kept in the test suite as a negative case so a revert would fail CI.

## 4. Verification

| Check | Result |
|---|---|
| `bun x tsc --noEmit` | clean |
| `bun x vitest run` | 55 files, **453 tests passed** (449 on main; 4 net new) |
| eslint on changed files | no new rule violations (pre-existing repository-wide prettier formatting diffs only) |
| Live calls | one unauthenticated GET of the public causes feed; no NectarPay signed endpoint was called, no key used or seen |

## 5. Deployment notes for the owner (not for the auditor to action)

1. Publish this commit.
2. In NectarPay Admin → Give → Wallets, create this wallet's key and save it in the wallet's secrets as `NECTARPAY_KEY` (secrets form only; never in chat, code or logs). The old `NECTARPAY_PARTNER_KEY` may stay until NectarPay retires it; the wallet prefers `NECTARPAY_KEY` whenever it is set.
3. Confirm `NECTARPAY_PARTNER_ID` still equals this wallet's row id in NectarPay's partner table; without it NectarPay verifies against the default wallet's key and taps fail with a signature error.
4. Compare key fingerprints through NectarPay's "copy setup details", not through wallet logs: the wallet does not log credential fingerprints or lengths (AGENTS.md), and this change keeps that rule.

## 6. Follow-up (separate audited change)

Remove the `NECTARPAY_PARTNER_KEY` fallback once the old shared key is retired on NectarPay's side.
