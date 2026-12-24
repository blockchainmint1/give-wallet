# Give Wallet | Revision 2 re-review

**Request changes before merging the footer branch.** Finding 2 is closed. Findings 1 and 3 have narrower remaining cases. The original sign-out retry screen and connection message are both present.

[blockchainmint1/give-wallet at acbc6af83fe2d3eeeb288908d5ed32b020f3911d](https://github.com/blockchainmint1/give-wallet/tree/acbc6af83fe2d3eeeb288908d5ed32b020f3911d)  
Branch `claude/ecosystem-footer-signout-readme-1798121218` · Prior review `77b9daa`  
[GitHub comparison with signer commit](https://github.com/blockchainmint1/give-wallet/compare/d0394f97f5fd8b20da89a53c0d2e49558caa127e...acbc6af83fe2d3eeeb288908d5ed32b020f3911d)

## 1 · Medium · Session verification can report success when the result is unknown

[Sign-out helper](https://github.com/blockchainmint1/give-wallet/blob/acbc6af/src/lib/sign-out.ts#L13-L56) and [logout route](https://github.com/blockchainmint1/give-wallet/blob/acbc6af/src/routes/logout.tsx)

The helper now checks the session after sign-out. A remaining session or a thrown read stops navigation and offers a retry. The seven tests cover these cases and both destinations.

The local SessionResult type omits the error field Supabase can return. The final read checks only data.session. If the read resolves with an error and a null session, the helper treats that as confirmed absence and proceeds home or to Honest Money. The test for an unreadable session covers a rejected promise only. This is a gap in confirmation. It does not establish that a session actually persisted.

**Close when** a resolved read error with a null session keeps the user on the retry page for both member types. Use wording such as “We couldn’t confirm sign-out” when the state is unknown. Retain successful completion when sign-out reports an error but a subsequent error-free read confirms absence. Verify retry proceeds to the expected destination.

## 2 · Medium · Closed · Mailing-list disclosure

[Privacy notice](https://github.com/blockchainmint1/give-wallet/blob/acbc6af/src/routes/privacy.tsx#L133-L140) and [footer](https://github.com/blockchainmint1/give-wallet/blob/acbc6af/src/components/site-footer.tsx) now disclose the email, originating site and both newsletter topics. These agree with the email, source and interests fields in [subscribeBody](https://github.com/blockchainmint1/give-wallet/blob/acbc6af/src/lib/hme-subscribe.ts#L22-L29). No further change requested.

## 3 · Low · Validation failure can appear as a connection failure

The [footer](https://github.com/blockchainmint1/give-wallet/blob/acbc6af/src/components/site-footer.tsx#L80-L121) now preserves input and re-enables submission after a rejected call. The message helper distinguishes structured responses. However, the [input validator](https://github.com/blockchainmint1/give-wallet/blob/acbc6af/src/lib/hme-subscribe.functions.ts#L9-L14) throws invalid_email, and the footer maps every thrown failure to the connection message.

For example, a@b can pass native email validation but fails the [six-character minimum](https://github.com/blockchainmint1/give-wallet/blob/acbc6af/src/lib/hme-subscribe.ts#L17-L19). Retrying on a better connection cannot resolve that input. The helper tests alone do not exercise this path.

**Close when** the form distinguishes a known schema failure from a network rejection. Verify a@b gets input guidance, a valid address during an outage gets retry guidance, and both preserve the field and enable another attempt. A shared form-side schema check would distinguish these cases before submission.

## Release order and evidence

GitHub reports four commits ahead and zero behind d0394f9, with that signer commit as the merge base. README lines 249 and 253 retain both configuration entries. AGENTS.md lines 33–34 retain both rules. Publish the signer change first under its existing conditional approval. Its owner checks remain outstanding, including signer and partner configuration, credential transition timing, feed and signed integration confirmation, and tracking fallback retirement.

This was a read-only static re-review of the three findings, related test changes, branch comparison and revised handoff. The developer reports 475 tests passing, a clean typecheck, successful build and browser review. Those results were not independently rerun. No live calls, repository edits, merge or deployment were performed.
