# Give Wallet | POP parity review

**Changes requested before merge.** The Give screen can contradict the server after a successful save. The mailing list also ignores a configured site code. No change to the prior signer or footer verdicts.

[Implementation 45d2427e068b0062170633e9f69675baf878e26a](https://github.com/blockchainmint1/give-wallet/commit/45d2427e068b0062170633e9f69675baf878e26a)  
Branch `claude/pop-parity-1798161708`  
[92-file comparison against 969d9f856283dd7445fb60a653cdc1278a84f1f7](https://github.com/blockchainmint1/give-wallet/compare/969d9f8...45d2427) · [Developer handoff at 57f7b61](https://github.com/blockchainmint1/give-wallet/blob/57f7b61/docs/handoffs/2026-12-25-pop-parity-45d2427.md)

GitHub confirms the implementation is one commit beyond the stated base. The base adds only the handoff to approved 413229a. The following commit 57f7b61 adds only the parity handoff.

## P1 · Medium · A local storage failure can reverse the message after a successful save

[choice-client.ts lines 7–10 and 27–60](https://github.com/blockchainmint1/give-wallet/blob/45d2427/src/lib/give/choice-client.ts#L7-L60) and [use-give.ts](https://github.com/blockchainmint1/give-wallet/blob/45d2427/src/lib/give/use-give.ts#L56-L72)

The server write and phone cache update share a catch block. If the server confirms Stop giving and the local removal throws, the user is told their cause is still saved. The hook returns before updating the displayed choice. A confirmed read can likewise fall back to an older copy when caching fails. The fallback read itself can throw.

**Acceptance** Treat the server result as authoritative and handle device storage separately. With a throwing cache, verify a confirmed stop displays off, a confirmed selection displays the new cause and a confirmed read remains confirmed. When both server and cache are unavailable, show unknown. Keep the existing server-failure cases.

## P2 · Medium · A delayed lookup can overwrite a newer confirmed choice

[use-give.ts lines 28–68](https://github.com/blockchainmint1/give-wallet/blob/45d2427/src/lib/give/use-give.ts#L28-L68) · [choice-client.ts lines 27–34](https://github.com/blockchainmint1/give-wallet/blob/45d2427/src/lib/give/choice-client.ts#L27-L34)

A lookup started on mount can return cause A after the user has saved cause B. The lookup writes A to phone storage before its caller also displays A as confirmed. The server can still hold B. This is a display and cache inconsistency. The review did not establish incorrect payment routing.

**Acceptance** Hold an older read open, confirm a new selection, then resolve the older read. The UI and cache must both retain the new selection. Repeat with Stop giving and with a wallet change during the read. Guard the cache write as well as the displayed result.

## P3 · Medium when an override is used · Mailing list still sends the default site code

[hme.server.ts lines 5–16](https://github.com/blockchainmint1/give-wallet/blob/45d2427/src/lib/hme.server.ts#L5-L16) defines a configurable code for every HME call. The existing [subscription handler](https://github.com/blockchainmint1/give-wallet/blob/45d2427/src/lib/hme-subscribe.server.ts#L1-L18) uses the fixed np-give value from hme-config.ts. A site provisioned under another code can therefore sign in under one identity and submit subscriptions under another. Default installations are unaffected.

**Acceptance** Verify the outgoing subscription site header matches the configured site for both the default and an alternate valid code. If subscription intentionally requires a different identity, document the provider contract and test that exception.

## Parity evidence and operational checks

Compared selected source files with [POP 61862d0db83a3a529f18f11ae1053d79694e0f43](https://github.com/blockchainmint1/pop-wallet/tree/61862d0db83a3a529f18f11ae1053d79694e0f43). The split rule, pocket-spend tracker, card removal, sweep, grant broadcast and email-wallet modules matched exactly. The NFC page, card server, Telegram server and checkout sheet differ. File differences alone do not establish a defect. Full behavioral parity remains unverified.

| Area | Release evidence still needed |
|---|---|
| NFC | Exercise rapid successive taps, interrupted removal and a pocket above 100 inputs on a device. The queue uses in-memory maps. Verify behavior across deployed workers before relying on cross-worker ordering. |
| Telegram | Verify delivery and linking on the selected host after any bot change and webhook registration. Check the gateway-only configuration separately. |
| Give and top-up | Confirm the existing signer deployment checks, active recipient, no-split explanation and a retained bridge flow. The pinned signer value matches the prior review. |
| Events | The developer reports both new APIs return 404. Verify event and market payloads and RSVP navigation before advertising Events as live. The market catalog has a local fallback. |
| Default host, Maps and referrals | Check sitemap, checkout return, browser map rendering and shared QR destination on the intended wallet domain. |
| HME | Owner to confirm removal of magic-link login. Coordinate migration 0019 and confirmation email delivery before switching existing users. Check an existing account, a new account and mobile return navigation. |
| POP grants | Verify the release environment reaches the intended node. Retain refusal, uncertain-response and resend eligibility regression coverage. |

**Release order** Keep the signer conditions first, then the approved footer, then the corrected port. The approval of earlier commits does not extend to the combined release.

**Scope** Read-only static functional review of selected paths, tests, GitHub comparisons and the handoff. The developer reports 784 tests across 82 files, clean type checking, a successful build and no new lint findings. These were not independently run. No live service, device, migration or production verification was performed. This report provides no repository-wide security assurance.
