# Give Wallet | Minter split review 5

**Approved within the scope of the static review.** M3 is closed. M1, M2 and M4 remain closed. The previous review hold is lifted for this revision. The owner retains the decision on any live transaction.

[Implementation ce22c303a7c5b85eb1856fe2791859b46724175c](https://github.com/blockchainmint1/give-wallet/commit/ce22c303a7c5b85eb1856fe2791859b46724175c) on main · [Comparison](https://github.com/blockchainmint1/give-wallet/compare/313d71e...ce22c30) · [Handoff at 61e0030](https://github.com/blockchainmint1/give-wallet/blob/61e0030/docs/handoffs/2026-12-25-split-minter-coin-ce22c30.md) · [Prior review](give-wallet_313d71e.md)

## M3 · Closed for the reported rejection cases

[The classifier](https://github.com/blockchainmint1/give-wallet/blob/ce22c30/src/lib/txc-split.ts#L209-L276) matches standalone reasons such as version and dust against the whole normalized reason. For parsed explorer HTTP 400 JSON, the rejection decision uses the numeric code and string message or error fields. The version field name no longer counts as rejection evidence.

| Case | Result traced in source and asserted in the [tests](https://github.com/blockchainmint1/give-wallet/blob/ce22c30/src/lib/txc-split.test.ts) |
|---|---|
| Explorer 400 with version metadata and an upstream timeout | Unconfirmed, with local ID and instruction against repeating the split |
| Node 504 with gateway version in the timeout message | Same unconfirmed outcome |
| Incidental dust wording or scriptpubkey metadata | Unconfirmed |
| Standalone version or dust, recognized transaction conflict or verification code | Refused |
| Recognized already-held replies | Reported as submitted |

**Scope note.** The handoff describes all explorer text handling as field-specific. The separate already-held check at line 246 still scans the full response before parsing. Treat a reported submission as provisional until the exact transaction and outputs are independently reconciled. A useful follow-up is to test an unrelated metadata field containing “already known” and limit that check to transaction-specific evidence.

## Operational boundary

The [runbook](https://github.com/blockchainmint1/give-wallet/blob/ce22c30/docs/ops/split-minter-coin.md) remains applicable. Verify the reviewed revision, current inputs, issuer, amounts and fee against a fresh preview using the default confirmation checks. Coordinate both wallets. Reconcile an uncertain result before any repeat attempt and verify output readiness separately from submission. No previous preview or approval code was validated for present use.

The developer reports 43 passing tests, clean type checking and no lint findings. I reviewed the changed source and test assertions without running them. No live balance checks, server access, signing, broadcasting or application changes were performed.
