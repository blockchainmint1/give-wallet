# Give Wallet | Revision 3 re-review

**Recommendation — request one routing correction before merging the footer branch.** All three original findings are closed. Revision 3 introduces a separate issue when different sign-in methods are used in the same tab.

[blockchainmint1/give-wallet · 6bfa84db9cd714155e78a528c425b7bc7de17864](https://github.com/blockchainmint1/give-wallet/commit/6bfa84db9cd714155e78a528c425b7bc7de17864)  
Branch `claude/ecosystem-footer-signout-readme-1798121218`  
[Changes since acbc6af](https://github.com/blockchainmint1/give-wallet/compare/acbc6af83fe2d3eeeb288908d5ed32b020f3911d...6bfa84db9cd714155e78a528c425b7bc7de17864)

## 4 · Medium · A previous Honest Money sign-out can redirect a later email user

[hme.ts lines 23–45](https://github.com/blockchainmint1/give-wallet/blob/6bfa84d/src/lib/hme.ts#L23-L45) uses the same browser flag for two decisions. It records whether the next Honest Money login should request credentials and whether the current logout belongs to an Honest Money member. A successful logout leaves that flag set for the next Honest Money login.

[sign-out.ts lines 33–61](https://github.com/blockchainmint1/give-wallet/blob/6bfa84d/src/lib/sign-out.ts#L33-L61) starts with that flag and can only change membership to true. A current email-only user cannot override a previous true value.

**Expected user-visible sequence from static review**

1. An Honest Money member completes logout and returns to the wallet in the same tab.
2. Someone signs in with email in that tab. This does not consume the next Honest Money login prompt.
3. On email sign-out, the helper selects the external Honest Money logout destination even when the current account has no Honest Money membership. The expected destination is wallet home.

The email retry test in [sign-out.test.ts](https://github.com/blockchainmint1/give-wallet/blob/6bfa84d/src/lib/sign-out.test.ts) begins with fresh storage. It misses the sequence above.

**Acceptance checks**

- Keep retry membership specific to the current logout attempt and its retries. Retire it on completion. Keep the next-login prompt independent.
- In one test with continuous tab storage, complete a member logout followed by an email-only logout. Verify the second destination is home and the next Honest Money login still requests credentials once.
- Retain the existing member retry case where the local session has already cleared. Check the same retry when browser storage is unavailable, since the current persistence helper silently skips writes in that case.

## Previous findings

| Finding | Decision | Evidence |
|---|---|---|
| 1 · Sign-out confirmation | Closed | A returned read error or exception yields unknown. A remaining session yields failed. The logout page offers retry for both and navigates only on confirmed absence. Tests cover both user types and retry destinations with fresh storage. |
| 2 · Mailing-list disclosure | Closed | The revision preserves the previously reviewed disclosure and request fields. |
| 3 · Validation and connectivity | Closed | [Footer lines 91–108](https://github.com/blockchainmint1/give-wallet/blob/6bfa84d/src/components/site-footer.tsx#L91-L108) validate before setting busy or submitting. The schema test includes a@b. A rejected call preserves the input and resets busy. The connection message is generic and cannot establish the cause of every exception. |

## Scope and release order

GitHub reports this revision six commits ahead of d0394f9 and zero behind. The signer change retains its separate conditional approval and should go first under the prior production checks. This review makes no determination about current production status.

Read-only static review of the revision, related tests and GitHub comparisons. The developer reports 479 passing tests, clean type checking and a successful build. These were not independently run. The same-tab sequence is a source-based prediction awaiting browser confirmation. No application changes, live service calls or deployment were made.
