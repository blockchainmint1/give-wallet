# Give Wallet | Minter split review 4

**Hold production execution.** M1, M2 and M4 are closed. M3 remains partially resolved. The new tests cover the previously reported examples, but the operator can still receive an unsupported assurance that nothing was sent.

[Implementation 313d71e5c52d84fb01fc63f1480c357bb85632cc](https://github.com/blockchainmint1/give-wallet/commit/313d71e5c52d84fb01fc63f1480c357bb85632cc) on main · [Comparison](https://github.com/blockchainmint1/give-wallet/compare/1370722...313d71e) · [Handoff at ee0b682](https://github.com/blockchainmint1/give-wallet/blob/ee0b682/docs/handoffs/2026-12-25-split-minter-coin-313d71e.md) · [Previous review](give-wallet_1370722.md)

## M3 · Medium · Partial | Generic version metadata can turn a timeout into a refusal

The new [tests](https://github.com/blockchainmint1/give-wallet/blob/313d71e/src/lib/txc-split.test.ts#L199-L241) cover an empty error object, upstream timeout, generic Bad Request, known rejection and already-held response. The uncertainty cases check the local ID and no-retry instruction.

[The rejection matcher at line 209](https://github.com/blockchainmint1/give-wallet/blob/313d71e/src/lib/txc-split.ts#L206-L218) accepts the word “version” anywhere, including inside unrelated text. The [explorer path at line 240](https://github.com/blockchainmint1/give-wallet/blob/313d71e/src/lib/txc-split.ts#L234-L252) scans the whole non-HTML HTTP 400 body, including field names. The default node path scans the RPC error message.

| Offline case | Current result by inspection | Expected |
|---|---|---|
| Explorer HTTP 400 with body `{"version":"1","error":"upstream timeout"}` | Refused because the field name matches | Unconfirmed |
| Node HTTP 504 with RPC error code −1 and message “Upstream timeout (gateway version 2)” | Refused because the message matches | Unconfirmed |

Neither reply establishes a transaction decision. Line 252 says “Nothing was sent.” That can prompt another split before the first outcome is known.

**Close when** the classifier requires a recognized transaction-specific reason or verification code. If the node uses a standalone version rejection, distinguish that exact reason from incidental metadata. Test both cases through the final operator message. Require unconfirmed status, the local transaction ID and the instruction to avoid another split pending reconciliation. Retain positive controls for definitive rejection and already-held transactions.

## M2 · Closed

[The CLI](https://github.com/blockchainmint1/give-wallet/blob/313d71e/scripts/split-minter-coin.ts) maps missing and nonnumeric node amounts to null. [judgeCoin](https://github.com/blockchainmint1/give-wallet/blob/313d71e/src/lib/txc-split.ts#L170-L183) stops a node-required send on null before signing. The tests cover the normalized null case, matching and conflicting values, and an unavailable node. The prior fee reconciliation and readiness decisions remain closed.

## Scope

Static review of the implementation diff, CLI integration, tests, runbook and handoff. The developer reports 39 passing tests, clean type checking, a live preview and an unreachable-node check. I did not rerun tests or access production, sign, broadcast or change the application. The two examples above are source-based predictions.
