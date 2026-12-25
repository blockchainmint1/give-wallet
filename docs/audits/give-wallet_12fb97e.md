# Give Wallet | POP parity re-review

**Changes requested before merge.** P1 and P3 are closed. P2 is partially resolved. Two timing cases remain in the Give screen. The observed risk is inaccurate display or cache state. No incorrect payment routing was established.

[Implementation 12fb97ed49f1b4e30ca8e953d3f00158a26c4d2c](https://github.com/blockchainmint1/give-wallet/commit/12fb97ed49f1b4e30ca8e953d3f00158a26c4d2c)  
Branch `claude/pop-parity-1798161708` · [Comparison](https://github.com/blockchainmint1/give-wallet/compare/45d2427...12fb97e) · [Handoff](https://github.com/blockchainmint1/give-wallet/blob/f4a5c4e/docs/handoffs/2026-12-25-pop-parity-12fb97e.md) · [Previous report](give-wallet_45d2427.md)

## P2 · Medium · Partially resolved

The new lookup guard protects the UI and phone cache from reads started before a save begins. It also supersedes earlier reads when the wallet changes or a later lookup starts. The [helper tests](https://github.com/blockchainmint1/give-wallet/blob/12fb97e/src/lib/give/choice-client.test.ts) cover these cases. Two interactions in the actual hook still need coverage.

### A lookup started during a save can win after it completes

1. Start with an unconfirmed cached cause A. Choose Stop giving and leave the write pending.
2. Select Check again while the write is pending. The [view](https://github.com/blockchainmint1/give-wallet/blob/12fb97e/src/components/give/give-view.tsx#L73-L85) leaves this action enabled. Have the read capture A before the write commits, then delay its response.
3. Confirm the stop, then deliver the delayed A response. [The hook](https://github.com/blockchainmint1/give-wallet/blob/12fb97e/src/lib/give/use-give.ts#L64-L81) invalidates reads at save start only. The new read still passes the guard and can restore A in both the cache and the confirmed display.

**Acceptance** Exercise the real hook or screen with delayed responses. A successful stop must leave the display and cache off. Repeat with a successful change to B. Prevent the overlapping recheck or ensure it cannot commit stale data after the save.

### A failed save can leave Checking on screen indefinitely

[Recheck](https://github.com/blockchainmint1/give-wallet/blob/12fb97e/src/lib/give/use-give.ts#L28-L44) sets checking. If a save begins before that read returns, the save invalidates the read. On a failed write, line 73 returns after the toast and the finally block clears only the saving flag. The original read is discarded. With no cached choice the screen can stay on Checking your Give choice, and Check again is only offered for unconfirmed results.

**Acceptance** Hold the initial read open, start a selection, fail the write and then finish the original read. Verify the screen reaches a confirmed result through a fresh lookup or shows an unconfirmed state with a working retry. Include an empty cache and a cached selection.

## P1 · Closed

[Choice persistence](https://github.com/blockchainmint1/give-wallet/blob/12fb97e/src/lib/give/choice-client.ts) isolates local storage errors from server results. Tests cover confirmed stop, selection and read with a throwing cache, plus failure of both sources. The view offers Check again for an unknown result.

## P3 · Closed

Subscription, affiliate lookup, ecosystem registry and backup now use the shared site-code resolver. The subscription and affiliate tests cover an alternate configuration. Registry and backup were checked by source inspection.

## Scope and release status

Static review of the ten implementation files changed, relevant UI, test assertions and handoff. The developer reports 795 tests across 83 files, clean type checking, successful build and no new lint findings. I did not run the suite or reproduce these sequences in a browser.

Earlier signer and footer decisions stand. The [prior release checks](give-wallet_45d2427.md) remain separate, including migration 0019 and email readiness, login policy, Events availability, configuration and on-device validation. No application changes, live calls, migration or deployment were performed.
