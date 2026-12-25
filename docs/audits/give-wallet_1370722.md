# Give Wallet | Minter split review 3

**Hold production execution.** M1 and M4 are closed. M2 and M3 each have a remaining case where incomplete evidence is treated as conclusive.

[Implementation 137072238b8c0545c62f11e3eeebc6fe487de10a](https://github.com/blockchainmint1/give-wallet/commit/137072238b8c0545c62f11e3eeebc6fe487de10a) on main · [Comparison](https://github.com/blockchainmint1/give-wallet/compare/0233963...1370722) · [Handoff](https://github.com/blockchainmint1/give-wallet/blob/2b4e761/docs/handoffs/2026-12-25-split-minter-coin-1370722.md) · [Previous review](give-wallet_0233963.md)

## M2 · Medium · Partial | Missing node value skips agreement

The planner now requires explicit confirmation by default. The node-backed path rejects conflicting amounts and excludes outputs without positive depth. The [CLI's nodeView](https://github.com/blockchainmint1/give-wallet/blob/1370722/scripts/split-minter-coin.ts) maps an absent or nonnumeric amount to null. [judgeCoin lines 170–180](https://github.com/blockchainmint1/give-wallet/blob/1370722/src/lib/txc-split.ts#L170-L180) compare amounts only when the node value is non-null.

With explorer confirmation true and node depth one, a missing node amount still permits selection. This contradicts the handoff's two-source value agreement. M1 independently checks the final fee. This observation does not establish an incorrect fee.

**Acceptance** In default node-backed send mode, stop before signing if the node cannot supply a usable amount. Add offline cases for absent and nonnumeric values with positive depth, plus the matching-value control. Keep the existing disagreement and unavailable-node tests.

## M3 · Medium · Partial | An error envelope alone cannot establish rejection

The new adapters handle the tested timeouts, null results, mismatched IDs and known transactions. The local ID is available before submission. The runbook now requires reconciliation when the outcome is uncertain.

[readNodeSend and readExplorerSend](https://github.com/blockchainmint1/give-wallet/blob/1370722/src/lib/txc-split.ts#L198-L232) still treat any unrecognized object-valued RPC error as a definitive refusal. Even an empty error object produces the fallback reason “rejected.” An explorer HTTP 400 containing generic non-HTML text also becomes a refusal. Neither response establishes transaction rejection. The operator sees “Nothing was sent” and the runbook permits replanning.

**Acceptance** Reserve refusal for recognizable transaction rejection evidence. Test an empty RPC error object, a generic upstream timeout error and a generic HTTP 400 body through the final operator message. Each must remain unconfirmed, show the local ID and prohibit a fresh split pending reconciliation. Keep a known transaction rejection as the refusal control and retain the already-held case.

## Closed findings

- **M1** — Previous-output fee reconciliation and transaction checks remain in place.
- **M4** — [Runbook steps 4–6](https://github.com/blockchainmint1/give-wallet/blob/1370722/docs/ops/split-minter-coin.md) distinguish submission from readiness, require confirmed explorer outputs and unspent node outputs with depth, and call for checking the second wallet's node if different. Grant follow-up remains assigned.

## Evidence limits

Static review of the four implementation, test and documentation files changed in this commit, the handoff and previous criteria. The developer reports 34 passing tests, clean type checking, a live preview and refusal checks. I did not rerun tests or access production, sign, broadcast or modify the application. This report makes no determination about current live coins.
