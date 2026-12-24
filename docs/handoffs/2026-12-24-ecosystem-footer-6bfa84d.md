# NectarGIVE Wallet · developer hand-off for security audit (revision 3)

**Repository:** github.com/blockchainmint1/give-wallet
**Branch:** `claude/ecosystem-footer-signout-readme-1798121218`
**Commit for review:** `6bfa84db9cd714155e78a528c425b7bc7de17864` (short `6bfa84d`)
**Supersedes:** `acbc6af` (revision 2: finding 2 closed; findings 1 and 3 partially resolved)
**Base:** the NectarPay signer branch at `a7c111e` (`d0394f9`), on `main` `e91ce2c`. Merge **after** the signer branch.
**Date:** 2026-12-24

---

## Finding 1 · Medium · session verification could report success when the result was unknown → **closed**

- `SessionResult` now carries Supabase's `error`. After sign-out the helper reads the session once more and returns one of three outcomes: **home / honest-money** only on an error-free read with no session; **failed** when a session is still present; **unknown** when the read resolves with an error or throws. `unknown` never navigates and never redirects to honest.money.
- Route wording: *failed* → "We couldn't finish signing you out. Your account is still signed in on this device." *unknown* → "We couldn't confirm sign-out. This device couldn't check whether your account is still signed in." Both offer **Try again** and **Back to wallet**.
- Retained: a sign-out that reports an error but whose follow-up read is error-free and empty completes (Supabase clears the local session on 401/403/404 and still returns the error).
- Retry: Honest Money membership is written to sessionStorage the moment it is learned (same flag that later adds `prompt=login`), so a retry after an unconfirmed attempt, when the local session is already gone, still ends at honest.money/logout. An email user is never redirected, with or without a retry.
- Tests (`src/lib/sign-out.test.ts`, 11): resolved read error + null session for a **member** and for an **email user** → unknown; thrown read → unknown; retry proceeds to honest.money for the member and home for the email user; the earlier seven cases unchanged.

## Finding 3 · Low · validation failure could appear as a connection failure → **closed**

- The footer runs the shared zod schema (`subscribeInput`, the same object the server function validates with) **before** the call. A schema failure, e.g. `a@b` which passes the browser's native check but not the six-character minimum, shows "That doesn't look like an email address." without any request. Only input that passed the schema is submitted, so a thrown call means the wallet was unreachable and shows the connection message with retry guidance.
- In both cases the address stays in the field (cleared only on success) and the button re-enables (`finally`, or immediately for a schema failure since `busy` is never set).
- Test added: `a@b` is rejected by the shared schema (`hme-subscribe.test.ts`). Message mapping tests unchanged (`hme-subscribe-messages.test.ts`).

## Finding 2 · closed in revision 2, unchanged.

## Verification

| Check | Result |
|---|---|
| `bun x tsc --noEmit` | clean |
| `bun x vitest run` | 59 files, **479 tests passed** (475 in revision 2 + 4) |
| `bun run build` | succeeded |
| eslint on changed files | no new rule violations (repository-wide prettier formatting diffs pre-exist) |
| Live calls | none; no credential used or seen |

## Release order (unchanged)
Publish `d0394f9` first under its conditional approval and complete its owner checks (signer and partner configuration, credential transition timing, feed and signed-call confirmation, fallback retirement tracking). Then merge this branch.
