# Give Wallet | POP parity review 4

**Approved for merge after the signer and footer changes.** P4 is closed. P1–P3 remain closed. No further corrections are requested for the reviewed cases.

[Implementation f82b4f605cee5bd3841e853ce432162e62225b5c](https://github.com/blockchainmint1/give-wallet/commit/f82b4f605cee5bd3841e853ce432162e62225b5c)  
Branch `claude/pop-parity-1798161708` · [Comparison with 0d73639](https://github.com/blockchainmint1/give-wallet/compare/0d73639...f82b4f6) · [Handoff at 8582dd7](https://github.com/blockchainmint1/give-wallet/blob/8582dd7/docs/handoffs/2026-12-25-pop-parity-f82b4f6.md) · [Prior report](give-wallet_0d73639.md)

## P4 · Closed

[choiceFlow](https://github.com/blockchainmint1/give-wallet/blob/f82b4f6/src/lib/give/choice-client.ts) now distinguishes a wallet change from a new lookup. Each submitted save captures the current wallet generation. A reset makes that save ineligible to write the phone cache, publish a result, invalidate the next wallet's lookup or start recovery. A server write already submitted for the previous wallet may still complete.

[useGive](https://github.com/blockchainmint1/give-wallet/blob/f82b4f6/src/lib/give/use-give.ts#L34-L79) resets the flow when its wallet-dependent reader changes and stops it on cleanup. It handles a discarded result before showing a toast or adding a favorite. [useGiveSelection](https://github.com/blockchainmint1/give-wallet/blob/f82b4f6/src/lib/give/use-give-selection.ts#L41-L50) also resets when the wallet changes.

| Acceptance case | Evidence in the [regression tests](https://github.com/blockchainmint1/give-wallet/blob/f82b4f6/src/lib/give/choice-client.test.ts) |
|---|---|
| Wallet A's save succeeds or fails after switching to B | Both outcomes are discarded. B's lookup completes and its result remains cached. The failure test counts recovery reads for A and expects zero. |
| Lock during save | Both success and failure preserve the locked state and prior cache without another read. |
| Screen closes during save | A late success returns no result and leaves the cache unchanged. The failure path uses the same generation check, verified by inspection. |
| Same wallet rechecks during save | The stop remains confirmed and the delayed read is ignored. Same-wallet failure recovery remains in place. |

## Release and scope

Keep the signer conditions first, then the footer, then this port. Before rollout, address migration 0019 and confirmation email delivery, the magic-link decision, site configuration and the Events feed. Retain the [original operational checks](give-wallet_45d2427.md) for NFC, Telegram, POP grants, Maps and domain behavior.

This was a static functional re-review of the four changed implementation and test files. The tests exercise the shared flow directly. React lifecycle wiring was checked in source. The developer reports 805 passing tests across 83 files, clean type checking, a successful build and no new lint findings. I did not rerun the suite or perform browser, device or production checks. No application changes, migration, merge or deployment were performed.
