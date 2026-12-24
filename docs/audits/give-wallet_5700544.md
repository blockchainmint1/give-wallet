# Give Wallet | Revision 4 review

**Recommendation — hold the footer merge for one remaining routing case.** The original completed sign-out sequence is fixed. An abandoned attempt can still affect a different account in the same tab.

[blockchainmint1/give-wallet · 5700544bb2ff15c1644d05c8b59e91afb8f57ea0](https://github.com/blockchainmint1/give-wallet/commit/5700544bb2ff15c1644d05c8b59e91afb8f57ea0)  
Branch `claude/ecosystem-footer-signout-readme-1798121218`  
[Comparison with revision 3](https://github.com/blockchainmint1/give-wallet/compare/6bfa84db9cd714155e78a528c425b7bc7de17864...5700544bb2ff15c1644d05c8b59e91afb8f57ea0)

## Finding 4 · Medium · Partially resolved

The separate pending marker fixes the original prompt flag issue. On confirmed completion, the helper clears both pending values. The next-login prompt is independent. The [new tests](https://github.com/blockchainmint1/give-wallet/blob/5700544/src/lib/sign-out.test.ts) cover consecutive completed sign-outs, a completed retry, and a same-page retry with storage blocked. All three sequences match the previous acceptance checks.

### Remaining case — leaving before retry

1. A member signs out. The local session clears, but the confirmation read returns an error. The result is unknown, so both pending values survive.
2. The user selects [Back to wallet](https://github.com/blockchainmint1/give-wallet/blob/5700544/src/routes/logout.tsx#L56) and later signs in with an email-only account in that tab. No retry has completed.
3. On the next sign-out, [sign-out.ts lines 44–54](https://github.com/blockchainmint1/give-wallet/blob/5700544/src/lib/sign-out.ts#L44-L54) inherit the previous pending value. Reading a current email-only account cannot turn that value off. After confirmation, [lines 77–83](https://github.com/blockchainmint1/give-wallet/blob/5700544/src/lib/sign-out.ts#L77-L83) clear the marker but still use the inherited decision to send the email user to Honest Money.

The impact is an unexpected external logout during an email-only sign-out. This is a static control-flow finding. Browser behavior has not been independently reproduced.

### Acceptance check for closure

Use one continuous test with no storage or memory reset between calls. Start with a member attempt ending unknown, skip retry, then supply a current email-only session followed by confirmed absence. Expect home, cleared pending state and no new Honest Money prompt. Repeat with storage blocked on the same page. Preserve the existing case where an immediate retry sees no current session and must still complete at Honest Money.

A confirmed current account should govern the destination. Use remembered membership only for continuation of the earlier attempt. The existing tests always complete that attempt before introducing the next account.

## Scope and release order

Findings 1–3 remain closed. GitHub shows only hme.ts, sign-out.ts and sign-out.test.ts changed relative to revision 3. The reviewed commit is eight commits ahead of d0394f9 and zero behind. The signer retains its separate conditional approval and goes first under the prior production checks.

Read-only source and test review. The developer reports 482 passing tests, a clean typecheck and a successful build. These were not independently run. No production checks, application edits, merge or deployment were performed.
