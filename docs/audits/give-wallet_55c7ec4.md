# Give Wallet | Minter coin split

**Hold production execution.** The example balances, but the final fee check does not independently verify the transaction. Request changes and a re-review before moving funds.

[Reviewed implementation 55c7ec44a83ed19070e10b0970ff7c33fc4342d4](https://github.com/blockchainmint1/give-wallet/commit/55c7ec44a83ed19070e10b0970ff7c33fc4342d4) · [Handoff on main](https://github.com/blockchainmint1/give-wallet/blob/52a91ca/docs/handoffs/2026-12-25-split-minter-coin-55c7ec4.md)

GitHub rejected the supplied 55c7ec40. The seven-character prefix 55c7ec4 resolved to the four files described. [Comparison with main at review](https://github.com/blockchainmint1/give-wallet/compare/55c7ec44...52a91ca) confirms the sole following change was the handoff. Correct the identifier and pin the reviewed revision in the operating record.

## Arithmetic and scope

In base units, 5 × 1,999,530,598 + 3,280 = 9,997,656,270. This accounts for the stated 99.97656270 TXC. The script defaults to planning, checks the derived address against the issuer, and constructs issuer-only outputs with no explicit Omni payload. No live input, signed transaction, current balance or resulting POP state was verified.

## M1 · High · The final check uses planned values twice

[Script lines 110–119](https://github.com/blockchainmint1/give-wallet/blob/55c7ec44/scripts/split-minter-coin.ts#L110-L119) compute actualFee from plan.inputSats and plan.outputs. The comparison repeats the planner arithmetic. The size check is an upper bound with 20 bytes of tolerance. Neither establishes equality of actual amounts or destinations.

**Close when** the final transaction is independently reconciled against the approved plan using referenced previous output values and the actual serialized outputs. Check exact inputs, output count, destinations, amounts and total fee. Offline tests should show a matching fixture passes and any disagreement stops before broadcast. The six planner tests do not exercise this path.

## M2 · Medium · A new invocation can spend a different set of coins

[Planner lines 45–50](https://github.com/blockchainmint1/give-wallet/blob/55c7ec44/src/lib/txc-split.ts#L45-L50) select every eligible coin and exclude only explicit false confirmation flags. [Script lines 65–80 and 97–101](https://github.com/blockchainmint1/give-wallet/blob/55c7ec44/scripts/split-minter-coin.ts#L65-L101) refresh the list, retain candidates on a failed node check and proceed after printing. A shared minter can change between preview and execution. Printing the replacement plan gives no opportunity to approve it.

**Close when** execution requires the approved input list, amounts, outputs and fee to match. Require positive confirmation in default mode and stop if required checks are unavailable. Test a changed input set, missing confirmation and an unavailable configured node with offline fixtures.

## M3 · Medium · An uncertain broadcast can be reported as failed

[Script lines 89–95 and 119–123](https://github.com/blockchainmint1/give-wallet/blob/55c7ec44/scripts/split-minter-coin.ts#L119-L123) report “split not done” for a lost response even if the node accepted the transaction. A different returned ID is labeled sent before a warning. A fresh run could split the resulting coins again and pay another fee.

**Close when** the locally computed transaction ID is available before submission, an ambiguous response or ID mismatch is reported as unconfirmed, and the runbook requires reconciliation by that ID before any new attempt. Cover lost replies and mismatched IDs without a live send.

## M4 · Medium · The runbook overstates automatic grant recovery

[Runbook lines 37–40](https://github.com/blockchainmint1/give-wallet/blob/55c7ec44/docs/ops/split-minter-coin.md#L37-L40) promise a ten-minute retry for a competing mint. [Give's retry eligibility](https://github.com/blockchainmint1/give-wallet/blob/55c7ec44/src/lib/email-wallet.server.ts) excludes broadcast-stage failures. A pre-broadcast shortage and a broadcast conflict have different recovery paths.

**Close when** the runbook distinguishes these cases, coordinates both wallets during the operation and requires checking outstanding grants afterward. Document who reconciles excluded failures. Avoid promising immediate visibility in both wallets without operational evidence.

## Evidence limits

Static functional review of the four changed files, handoff and Give retry policy. The developer reports six passing planner tests, type checking, a public preview and a key mismatch check. I independently checked arithmetic and source only. No server or secret access, signing, broadcasting, application edits or production changes occurred.
