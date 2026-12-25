# Give Wallet | Minter coin split re-review

**Hold production execution.** The fee check is corrected. Default confirmation handling, uncertain responses and the readiness instructions still need attention before the split.

[Implementation 02339636dca51d976ddc24560f3a7d4f8aed3d3d](https://github.com/blockchainmint1/give-wallet/commit/02339636dca51d976ddc24560f3a7d4f8aed3d3d) on main · [Comparison](https://github.com/blockchainmint1/give-wallet/compare/55c7ec44...0233963) · [Handoff](https://github.com/blockchainmint1/give-wallet/blob/1df1e8a/docs/handoffs/2026-12-25-split-minter-coin-0233963.md) · [First review](give-wallet_55c7ec4.md)

## M1 · High · Closed

[Reconciliation](https://github.com/blockchainmint1/give-wallet/blob/0233963/src/lib/txc-split.ts#L113-L135) checks outpoints, duplicate inputs, output count, destinations and individual amounts. It subtracts built outputs from referenced previous output values. The [CLI](https://github.com/blockchainmint1/give-wallet/blob/0233963/scripts/split-minter-coin.ts#L143-L154) checks the extracted transaction object before broadcast. The offline test source includes a matching build, altered plan, different destination and missing previous transaction. The sample balances at 9,997,656,270 base units including 3,280 in fees.

## M2 · Medium · Partial | Unknown confirmation still qualifies

The approval code binds the preview to the selected plan. The default send path stops on a missing node or a failed lookup. However, [the planner](https://github.com/blockchainmint1/give-wallet/blob/0233963/src/lib/txc-split.ts#L45-L49) excludes only explicit false. An absent confirmed field passes. [The CLI](https://github.com/blockchainmint1/give-wallet/blob/0233963/scripts/split-minter-coin.ts#L85-L100) asks the node about outputs including its mempool and checks presence without examining confirmation depth. A non-null output with zero confirmations can pass if the explorer says confirmed or omits that field.

**Close when** default mode requires positive confirmation evidence. In node-backed mode, require positive node depth and stop on missing or contradictory evidence before signing. Cover missing explorer status, zero or absent node depth, disagreement and an unavailable configured node in offline tests. Preserve the changed-plan refusal.

## M3 · Medium · Partial | Some uncertain replies still imply a safe retry

The local ID is printed first. Lost responses and different IDs now produce uncertainty. But [the transport adapter](https://github.com/blockchainmint1/give-wallet/blob/0233963/scripts/split-minter-coin.ts#L110-L123) classifies a nonempty explorer HTTP 408 response as refusal. A timeout does not establish that submission failed. An already-known transaction response can likewise mean the transaction exists. A null RPC result reaches [the ID comparison](https://github.com/blockchainmint1/give-wallet/blob/0233963/src/lib/txc-split.ts#L145-L149) without runtime validation and can fall through to “split not done.”

**Close when** only definitive rejections are labeled refused. Test the transport response through the operator message for HTTP 408, already-known replies, malformed or null RPC results, mismatched IDs and a definitive rejection. Uncertain cases must retain the local ID and prohibit a fresh split pending reconciliation. [Runbook lines 65–73](https://github.com/blockchainmint1/give-wallet/blob/0233963/docs/ops/split-minter-coin.md#L65-L73) should remove the suggestion that a few minutes of explorer absence settles the outcome. Require reconciliation with the submitting node and input spend status, with manual review if unresolved.

## M4 · Medium · Partial | Recovery responsibilities clarified, availability still overstated

The [coordination instructions](https://github.com/blockchainmint1/give-wallet/blob/0233963/docs/ops/split-minter-coin.md#L26-L36) distinguish pre-broadcast shortages from broadcast conflicts. The runbook includes checks for both wallets and assigns excluded cases to the respective developer. Lines 65–66 still promise both wallets can use the outputs at their next mint. An echoed transaction ID alone does not establish that each wallet sees and can select the new outputs.

**Close when** the runbook separates submission from readiness. Require verification of the intended outputs in each wallet's coin source before declaring both ready. Keep unresolved awards assigned for follow-up. This remaining item is documentation only.

## Scope

Static review of the six changed files, handoff and prior criteria. The developer reports a clean type check, 20 passing tests and a live preview. I did not rerun tests, inspect the production node, access secrets, sign or broadcast. No application or production changes were made.
