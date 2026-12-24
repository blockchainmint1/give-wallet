# Give Wallet | Revision 5 review

**Approved for merge after the signer change.** All four findings are closed for the reviewed commit. No further correction is requested within this review.

[blockchainmint1/give-wallet · 413229a4045794be1e93b32fa1ea86f975ac7394](https://github.com/blockchainmint1/give-wallet/commit/413229a4045794be1e93b32fa1ea86f975ac7394)  
Branch `claude/ecosystem-footer-signout-readme-1798121218`  
[Comparison with revision 4](https://github.com/blockchainmint1/give-wallet/compare/5700544bb2ff15c1644d05c8b59e91afb8f57ea0...413229a4045794be1e93b32fa1ea86f975ac7394)

## Finding 4 · Closed

In [sign-out.ts lines 52–97](https://github.com/blockchainmint1/give-wallet/blob/413229a/src/lib/sign-out.ts#L52-L97), a readable current account determines the destination. An email-only account discards pending membership before sign-out. If the initial session is absent or unreadable, an earlier pending member attempt can still continue. A failed confirmation read still yields an unknown outcome and stops navigation.

The [Back to wallet link](https://github.com/blockchainmint1/give-wallet/blob/413229a/src/routes/logout.tsx#L56-L59) calls the cleanup helper, which clears both page memory and the stored pending marker. The one-time login prompt remains separate.

| Scenario reviewed in the [test source](https://github.com/blockchainmint1/give-wallet/blob/413229a/src/lib/sign-out.test.ts#L102-L205) | Expected outcome covered |
|---|---|
| Unconfirmed member attempt followed by an email account in the same tab | Home, pending state cleared, no new member prompt |
| Same sequence with storage blocked | Home, then a sessionless call also goes home |
| Unconfirmed email attempt followed by a member | Honest Money logout |
| Explicit abandonment followed by a sessionless call | Home |
| Immediate member retry after local session clears | Honest Money logout with storage available or blocked on the same page |

The account-switch tests retain state between attempts. The abandonment test calls the cleanup helper directly. The link wiring was checked in source. With storage blocked, the memory fallback lasts only while the page remains loaded.

## Prior findings and release order

Findings 1 through 3 remain closed. Sign-out confirmation still distinguishes an unreadable result from a remaining session. This revision leaves the mailing-list disclosure and validation changes intact.

GitHub reports the reviewed commit ten commits ahead of d0394f9 and zero behind. The signer retains conditional approval. Complete its separate release sequence first, including owner confirmation of signer and wallet configuration, credential transition timing, feed and signed integration checks, and follow-up tracking for fallback removal. This report does not establish production readiness of the signer.

## Evidence and limits

Read-only functional review of the revision 4 to 5 changes, relevant regression tests and GitHub ancestry. The developer reports 486 tests passing, a clean typecheck and successful production build. These results were not independently rerun. No browser verification, live service calls, repository modifications, merge or deployment were performed.
