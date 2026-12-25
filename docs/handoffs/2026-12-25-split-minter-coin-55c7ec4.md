# NectarGIVE Wallet · developer hand-off for security audit (minter coin split script)

**Repository:** github.com/blockchainmint1/give-wallet
**Branch:** `main`
**Commit for review:** `55c7ec40` (`git show 55c7ec4`), on top of the approved `f82b4f6` release plus docs-only commits `7a57ec0`, `1fe8eac`
**Date:** 2026-12-25
**Scope:** 4 new files, nothing in the app bundle changes. `scripts/split-minter-coin.ts` (one-off CLI), `src/lib/txc-split.ts` (pure planner), `src/lib/txc-split.test.ts` (6 tests), `docs/ops/split-minter-coin.md` (runbook). The script is not built into the server image (the image copies only `.output`); it is run by the owner, by hand, once.

## Why

Both wallets mint POP grants from the same key (owner's decision, 2026-12-25). Every grant spends one coin; the minter address `TbMELaDs18ANkWuF21iCWt7xYdmWx7GS9S` holds a single coin (≈99.98 TXC at the time of writing), so whichever wallet mints second sees nothing spendable until the first mint confirms (`issuer has no UTXOs`, observed in production tonight, self-healed by the retry job). Several coins let concurrent mints pick different ones.

## What it does

- **Plan** (no key): reads the address's coins from the public explorer, drops any the node reports spent (when node settings are present), keeps confirmed coins only unless `--allow-unconfirmed`, and prints N equal outputs back to the same address, remainder on the last, fee at 10 sat/vB on the mint's own size formula (`10 + 148·in + 34·out`). Refuses fewer than 2 or more than 50 parts, or parts under 0.01 TXC.
- **Send** (`--send`): loads `MINTER_WIF` (fallback `TXC_WIF`) from the environment, **refuses unless the key derives to `--issuer`**, builds a plain P2PKH transaction (no OP_RETURN, no Omni payload: the POP balance belongs to the address and does not move), signs, **refuses if the built transaction's fee or size differs from the printed plan**, then broadcasts via the node (`sendrawtransaction`) or, without node settings, the public explorer. `--no-broadcast` signs and prints the raw hex instead of sending.
- Never prints the key. Run inside a throwaway `oven/bun:1` container with the toolkit's secret files mounted read-only and sourced by the shell (values are stored single-quoted, which `docker --env-file` would not unquote).

## Checks run

| Check | Result |
|---|---|
| `bun x tsc --noEmit` | clean |
| `bun x vitest run src/lib/txc-split.test.ts` | 6 passed |
| Plan mode against the live address (public data) | 1 coin → 5 × 19.99530598 TXC, fee 3,280 sats, matches hand calculation |
| Key guard | a random key is refused with the derived address named; nothing sent |
| Live send | **not run**; owner's action |

## Points for the auditor

1. Omni safety: a transaction with no `omni` marker is ignored by Omni Layer, so no POP moves. All outputs go to the input address.
2. The plan→build equality check (fee and size) is the guard against a mismatch between the planner and the PSBT.
3. Concurrency with the two minters: a mint built in the same second can lose a coin race; the ten-minute retry re-sends it. A mint built after the split is in the mempool spends the split's unconfirmed outputs (mempool change lookup), which is normal.
4. Unconfirmed inputs are excluded by default.
