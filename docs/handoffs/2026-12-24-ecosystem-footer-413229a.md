# NectarGIVE Wallet · developer hand-off for security audit (revision 5)

**Repository:** github.com/blockchainmint1/give-wallet
**Branch:** `claude/ecosystem-footer-signout-readme-1798121218`
**Commit for review:** `413229a4045794be1e93b32fa1ea86f975ac7394` (short `413229a`)
**Supersedes:** `5700544` (revision 4: finding 4 partially resolved)
**Base:** the NectarPay signer branch at `a7c111e` (`d0394f9`), on `main` `e91ce2c`. Merge **after** the signer branch.
**Date:** 2026-12-24

---

## Finding 4 · Medium · remaining case (abandoned attempt, different account later) → **closed**

**Rule now implemented in `src/lib/sign-out.ts`:** a confirmed current account governs the destination. Remembered membership is used only to continue an earlier attempt when no session can be read.

- `performSignOut` reads the session first. If a session is present: member → honest.money path; non-member → home path **and** any pending member attempt is discarded (`abandonSignOut()`: in-page memory and the `hme:sign-out-pending` marker are cleared). If no session is present or the read throws: the remembered membership applies, as the continuation of the earlier attempt.
- On completion the pending state is retired; the prompt-login flag is set only for a member's completed sign-out (unchanged from revision 4).
- `src/routes/logout.tsx`: **Back to wallet** calls `abandonSignOut()`, so leaving the page without retrying forgets the attempt even before another account appears.

**Acceptance mapping, `src/lib/sign-out.test.ts` (18 tests; no storage or memory reset inside a test):**
- Member attempt → unknown (local session cleared, confirmation read errors), no retry; email-only session signs out → **home**, pending state cleared, **no** Honest Money prompt set. ✔
- Same sequence with all storage calls throwing on the same page → home; a following no-session call goes home (nothing remembered). ✔
- Mirror case: abandoned email attempt, then a member signs out → honest.money (current account governs both ways). ✔
- Back to wallet after an unknown member attempt → pending cleared; a following no-session call goes home. ✔
- Preserved: immediate member retry with no current session → honest.money, with storage and with storage blocked; completed member sign-out never redirects a later email user; email user never redirected. ✔

## Findings 1–3 · closed in revisions 2–3, unchanged.

## Verification

| Check | Result |
|---|---|
| `bun x tsc --noEmit` | clean |
| `bun x vitest run` | 59 files, **486 tests passed** (482 + 4) |
| `bun run build` | succeeded |
| eslint on changed files | no new rule violations (repository-wide prettier formatting diffs pre-exist) |
| Live calls | none; no credential used or seen |

## Release order (unchanged)
Publish `d0394f9` first under its conditional approval and complete its owner checks. Then merge this branch. Browser confirmation of the same-tab sequences is recommended at release.
