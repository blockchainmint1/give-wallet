# NectarGIVE Wallet · developer hand-off for security audit (minter coin split, re-review 4)

**Repository:** github.com/blockchainmint1/give-wallet
**Branch:** `main`
**Commit for review (full id):** `ce22c303a7c5b85eb1856fe2791859b46724175c`
**Previous reviewed commit:** `313d71e5c52d84fb01fc63f1480c357bb85632cc` — report `docs/audits/give-wallet_313d71e.md` on `auditor/reports` (publication `55b2337`): Hold; M1, M2, M4 closed; M3 partial (incidental "version" text).
**Date:** 2026-12-25
**Scope:** `src/lib/txc-split.ts` and `src/lib/txc-split.test.ts` only. Script and runbook unchanged. Nothing in the app bundle changes. The split has **not** been run.

---

## M3 · Generic "version" metadata could turn a timeout into a refusal — **Fixed**

- The bare `version` alternative is gone from the hyphenated/multi-word reason list. One-word reasons the node gives on their own (`version`, `dust`, `non-final`, `scriptpubkey`, `tx-size`, `multi-op-return`, `bare-multisig`, `scriptsig-size`, `scriptsig-not-pushonly`) are matched **only as the entire reason text** (after stripping the explorer's "sendrawtransaction RPC error:" prefix), never inside other words or sentences.
- Explorer 400 bodies: if the body carries a JSON object, **only** its `code`, `message` and `error` fields are read; field names and other text are never scanned. A body without JSON is tested as one reason text with the same rule.
- Node error objects: the message is tested with the same rule; codes -22/-25/-26 remain evidence on their own.

Tests (through `readBroadcast` to the operator message), the auditor's two cases first:
- explorer 400 `{"version":"1","error":"upstream timeout"}` → **unconfirmed**, names the local id, forbids a new split;
- node 504, error -1 "Upstream timeout (gateway version 2)" → **unconfirmed**, same;
- node -1 "dust storm took the gateway down" and explorer 400 `{"scriptpubkey":"n/a","message":"service unavailable"}` → unconfirmed;
- controls: node -1 "version" (standalone) → refused; node -1 "dust" → refused; -26 `txn-mempool-conflict` → refused ("Nothing was sent"); -26 with empty message → refused; explorer forwarded `{"code":-26,"message":"txn-mempool-conflict"}` → refused; explorer `{"code":-1,"message":"version"}` → refused; explorer plain `bad-txns-inputs-missingorspent` → refused; `txn-already-known` and `already in block chain` → sent.

## Checks run

| Check | Result |
|---|---|
| `bun x tsc --noEmit` | clean |
| `bun x vitest run src/lib/txc-split.test.ts src/lib/txc-split-build.test.ts` | **43 passed** (39 at `313d71e`) |
| eslint on the changed files | no rule violations beyond repository-wide prettier formatting |
| Live send | **not run**; held for re-approval |
