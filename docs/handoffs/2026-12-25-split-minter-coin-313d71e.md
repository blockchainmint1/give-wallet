# NectarGIVE Wallet · developer hand-off for security audit (minter coin split, re-review 3)

**Repository:** github.com/blockchainmint1/give-wallet
**Branch:** `main`
**Commit for review (full id):** `313d71e5c52d84fb01fc63f1480c357bb85632cc`
**Previous reviewed commit:** `137072238b8c0545c62f11e3eeebc6fe487de10a` — report `docs/audits/give-wallet_1370722.md` on `auditor/reports` (publication `2a369fa`): Hold; M1 and M4 closed, M2 and M3 partial.
**Date:** 2026-12-25
**Scope:** `src/lib/txc-split.ts`, `src/lib/txc-split.test.ts`, `docs/ops/split-minter-coin.md` only. The script file is unchanged (it already routes through these functions). Nothing in the app bundle changes. The split has **not** been run.

---

## M2 · Missing node value skipped agreement — **Fixed**

`judgeCoin`: when the node reports an output but no usable amount (`valueSats === null`, which is how the CLI maps an absent or non-numeric `gettxout.value`), default send mode now **stops before signing** ("the node gives no usable amount for it; stopping"), even with positive depth and even with `--allow-unconfirmed`. Plan mode leaves the coin out instead. The value comparison therefore always runs in send mode.

Tests: absent amount with depth 1 → stop; absent amount with depth 5 under `--allow-unconfirmed` → stop; matching amount with depth 1 → use (control); disagreeing amount → stop (kept); unavailable node → stop (kept); plan mode → excluded with reason.

## M3 · An error envelope alone counted as rejection — **Fixed**

Refusal is now reserved for **recognizable rejection evidence**:
- node JSON-RPC error with code **-22, -25 or -26** (decode failed, verify error, verify rejected), or a message carrying a mempool reject reason (`txn-mempool-conflict`, `bad-txns-*`, missing inputs, fee and dust reasons, non-final, script-verify flags, size, decode);
- explorer HTTP 400 whose body carries one of those reasons or one of those codes (the node's text forwarded).

Everything else that used to be "refused" is now **lost → unconfirmed**, keeping the local id and forbidding a new split pending reconciliation: an empty error object, a generic upstream timeout error (code -1), a warming-up error (-28), a plain `Bad Request` 400, a 400 with generic text. Already-held wording (`already in block chain`, `txn-already-known`, …) stays "sent" with a note.

Tests, each through `readBroadcast` to the operator message: empty error object → unconfirmed naming the id and "Do not run the split again"; `upstream request timeout` → unconfirmed; `Loading block index` (-28) → unconfirmed; explorer 400 `Bad Request` → unconfirmed; explorer 400 `upstream request timeout` → unconfirmed. Controls: -26 `txn-mempool-conflict` → refused; -25 `Missing inputs` → refused; -26 with empty message → refused (the code is evidence); explorer 400 with `{"code":-26,"message":"txn-mempool-conflict"}` → refused; explorer 400 with `bad-txns-inputs-missingorspent` → refused; -27 `already in block chain` and explorer `txn-already-known` → sent.

Runbook step 4 wording updated to match: only those codes and reasons are reported as a refusal; generic or empty errors land in the unconfirmed case.

## Checks run

| Check | Result |
|---|---|
| `bun x tsc --noEmit` | clean |
| `bun x vitest run src/lib/txc-split.test.ts src/lib/txc-split-build.test.ts` | **39 passed** (34 at `1370722`) |
| eslint on the changed files | no rule violations beyond repository-wide prettier formatting |
| Plan mode against the live address | same plan, approval code `1f531f33ef13` |
| Send mode with an unreachable configured node | stops before signing |
| Live send | **not run**; held for re-approval |
