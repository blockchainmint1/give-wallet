# Give Wallet | Release review

**Repository** [blockchainmint1/give-wallet](https://github.com/blockchainmint1/give-wallet)  
**Reported base** e91ce2cb8a997198d45b285c6cb8d899743fa087, also observed on main at review time.

| Commit | Recommendation |
|---|---|
| [d0394f9](https://github.com/blockchainmint1/give-wallet/commit/d0394f97f5fd8b20da89a53c0d2e49558caa127e) | Proceed first after confirming the production configuration below. No blocking functional defect identified in the change. |
| [77b9daa](https://github.com/blockchainmint1/give-wallet/commit/77b9daa18164c0bf88652cb0fed7ece21dc4b508) | Request changes. Resolve findings 1 and 2 before release. |

Read-only static review of the two GitHub changes, selected surrounding source, test changes and the signer handoff. No application execution, independent test run, live service calls, production configuration inspection or deployment. This review covers functional behavior and release readiness. It provides no repository-wide security or cryptographic assurance.

## 1. NectarPay signer and configuration

Branch `claude/nectarpay-signer-key-1798132308`  
Commit `d0394f97f5fd8b20da89a53c0d2e49558caa127e`  
Handoff `docs/handoffs/2026-12-24-nectarpay-signer-key-d0394f9.md`

The production change in `src/lib/give/charities.ts` replaces the pinned address with `Tetg3kWkTKonYZgfSvSmFhdLQstkYJVHF5`. The parser logic is unchanged. The updated tests cover the new list and program address, altered payloads and the retired fixture. The handoff reports owner confirmation, a live feed check, clean type checking and 453 passing tests. These are developer-reported results. The handoff records no signed endpoint exercise.

In `src/lib/nectarpay-key.server.ts`, the first nonblank trimmed value wins, first NECTARPAY_KEY and then NECTARPAY_PARTNER_KEY. The fallback applies at configuration lookup only. A populated but incorrect new value will still be selected. The sticker and POP claim changes are comments only.

### Release checks for the owner

1. Confirm the pinned address against the approved NectarPay Admin record. Confirm NECTARPAY_PARTNER_ID matches the intended wallet row and that the active credential matches the corresponding Admin setup details. Keep credential material out of the review record.
2. If publishing before setting the new value as proposed in the handoff, verify NectarPay still accepts the old configuration during that interval. Otherwise coordinate activation with publication. A working public causes feed cannot establish that partner calls work.
3. Check that the deployed wallet loads the expected causes and program address. Record the result of an approved non-financial integration check for a signed partner request and response before declaring the migration complete.
4. Track removal of the former environment variable fallback separately after retirement. Recheck the final README after integrating the other branch, whose patch still shows the old name in its context.

## 2. Ecosystem footer, mailing list, sign-out and README

Branch `claude/ecosystem-footer-signout-readme-1798121218`  
Commit `77b9daa18164c0bf88652cb0fed7ece21dc4b508`

### Finding 1 | Medium | Sign-out can appear complete after an error

[Settings lines 402–406](https://github.com/blockchainmint1/give-wallet/blob/77b9daa18164c0bf88652cb0fed7ece21dc4b508/src/components/wallet/wallet-settings.tsx#L402-L406) now direct the user to [logout lines 20–47](https://github.com/blockchainmint1/give-wallet/blob/77b9daa18164c0bf88652cb0fed7ece21dc4b508/src/routes/logout.tsx#L20-L47). That route ignores the result of signOut and catches exceptions without feedback. It then navigates away even if local sign-out failed. This behavior predates the patch in the route. The patch brings the settings button onto that path and adds the external redirect.

**Requested change** Check the returned error and handle thrown failures. Confirm local sign-out before presenting completion. Give the user a retry when completion cannot be established.

**Acceptance** Cover a returned error, a thrown failure and both successful destinations in route tests. Check that a failure with a remaining local session shows a retry. The added URL and prompt flag tests do not exercise this sequence.

### Finding 2 | Medium | Privacy notice understates the subscription data

[Privacy line 134](https://github.com/blockchainmint1/give-wallet/blob/77b9daa18164c0bf88652cb0fed7ece21dc4b508/src/routes/privacy.tsx#L134) says the wallet sends the address “and nothing else.” [subscribeBody](https://github.com/blockchainmint1/give-wallet/blob/77b9daa18164c0bf88652cb0fed7ece21dc4b508/src/lib/hme-subscribe.ts) also includes the wallet hostname and two fixed interests, honest-money and texitcoin. The server supplies a site identifier as well. The interest labels are assigned by the application. The reviewed body contains no wallet address.

**Requested change** Align the notice and form with the submitted fields. Suggested wording follows.

> When you select Subscribe, we send Honest Money your email address, the wallet site you signed up from, and the Honest Money and Texitcoin newsletter topics.

**Acceptance** Compare the final rendered wording with the request body asserted in the subscription test. Confirm both topics are intended for this form.

### Finding 3 | Low | Connection errors are reported as invalid email

[Footer lines 90–105](https://github.com/blockchainmint1/give-wallet/blob/77b9daa18164c0bf88652cb0fed7ece21dc4b508/src/components/site-footer.tsx#L90-L105) map every rejected browser submission to the invalid-email message. A connection failure between browser and wallet can reject before the server returns its structured result. A user with a valid address would be prompted to correct it.

**Requested change and acceptance** Reserve the validation message for known input errors. Simulate a rejected call with a valid address and verify that the form retains the address, offers a retry and re-enables submission. Keep the existing specific messages for structured results.

### Integration checks

The subscription tests address server response handling and the sign-in tests cover URL construction and single-use prompt storage. Before release, check the rendered footer at mobile width alongside bottom navigation, exercise new and existing subscription responses with test data, and verify both sign-out destinations and the next sign-in in a browser. Record these separately from unit test results.
