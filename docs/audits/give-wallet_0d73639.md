# Give Wallet | POP parity review 3

**Changes requested before merge.** P1–P3 are closed. P4 concerns a save that finishes after its wallet is no longer current.

[Implementation 0d736399e58bf0f4a3ad599bdeb5775106fe3deb](https://github.com/blockchainmint1/give-wallet/commit/0d736399e58bf0f4a3ad599bdeb5775106fe3deb)  
Branch `claude/pop-parity-1798161708` · [Comparison](https://github.com/blockchainmint1/give-wallet/compare/12fb97e...0d73639) · [Handoff](https://github.com/blockchainmint1/give-wallet/blob/fc7c777/docs/handoffs/2026-12-25-pop-parity-0d73639.md) · [Previous review](give-wallet_12fb97e.md)

## P2 · Closed

The [Give view](https://github.com/blockchainmint1/give-wallet/blob/0d73639/src/components/give/give-view.tsx#L74-L85) disables Check again during saves. The shared flow invalidates older reads at both ends of the save. A delayed response arriving after a successful stop or change is discarded before it can replace the confirmed display or cache. A failed save initiates a fresh lookup that can leave Checking and offer retry.

The [five added scenarios](https://github.com/blockchainmint1/give-wallet/blob/0d73639/src/lib/give/choice-client.test.ts) exercise the production sequencing function through delayed promises. They cover both successful actions, failure with and without a cached choice, and locking during a read. The React wiring was inspected separately. P1 and P3 remain closed.

## P4 · Medium · A previous wallet's pending save can override the current wallet's state

[use-give.ts lines 30–37 and 61–73](https://github.com/blockchainmint1/give-wallet/blob/0d73639/src/lib/give/use-give.ts#L30-L73) retains one flow across wallet changes. Each save supplies a recovery read bound to the wallet that started it. [choice-client.ts lines 99 and 138–173](https://github.com/blockchainmint1/give-wallet/blob/0d73639/src/lib/give/choice-client.ts#L99-L173) guards read results, but a pending save outlives read invalidation.

1. Hold wallet A's save pending. Switch to wallet B and start its lookup on the same flow.
2. Resolve A's save successfully. Its result writes the phone cache and emits confirmed A state. Its cleanup invalidates B's pending lookup, so B's response is discarded.
3. In the failure variant, A's cleanup invalidates B's lookup and starts a fresh read for A. A failed save after a lock or screen cleanup can likewise restart a read after the flow was told to stop.

The result can display the previous wallet's cause as confirmed or replace the locked state. This is a source-based finding about UI and cache consistency. No incorrect payment routing was established.

**Acceptance checks**

- Hold A's write open and start B's read. Complete A with success and failure in separate tests. Verify B's read still completes, only B's result is shown and cached for B, and no recovery read for A starts.
- Repeat with a lock or screen cleanup while the write is pending. Completing the old write must leave the screen locked or inactive without launching another lookup or updating the shared cache.
- Retain the same-wallet P2 recovery tests. Distinguish a new wallet or an abandoned screen from an ordinary recheck within the active wallet. The server may still complete an already submitted write.

## Scope and release order

Static review of five changed source and test files, handoff and prior acceptance criteria. The developer reports 800 passing tests across 83 files, clean type checking, a successful build and no new lint findings. The suite and browser flows were not independently run. No application edits, live calls, migrations or deployments were performed.

Earlier signer and footer decisions remain unchanged. Keep the [release checks](give-wallet_45d2427.md) separate, including migration 0019, email readiness, login policy, Events availability and on-device verification.
