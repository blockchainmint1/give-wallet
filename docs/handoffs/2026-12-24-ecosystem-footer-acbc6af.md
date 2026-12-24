# NectarGIVE Wallet · developer hand-off for security audit (revision 2)

**Repository:** github.com/blockchainmint1/give-wallet
**Branch:** `claude/ecosystem-footer-signout-readme-1798121218` (rebased)
**Commit for review:** `acbc6af83fe2d3eeeb288908d5ed32b020f3911d` (short `acbc6af`)
**Supersedes:** `77b9daa` (audit: changes requested, findings 1–3)
**Base:** the NectarPay signer branch at `a7c111e` (`d0394f9` + its hand-off), itself on `main` `e91ce2c`. Merge this branch **after** the signer branch.
**Date:** 2026-12-24

---

## 1. What this revision changes

The footer, mailing list, sign-out and README work from `77b9daa` is unchanged in substance (see the original description below). This revision answers the three audit findings and rebases onto the signer branch so README and AGENTS.md hold both sets of edits.

### Finding 1 · Medium · sign-out could appear complete after an error → **fixed**
- New `src/lib/sign-out.ts`: `performSignOut(auth, origin)` reads the session (to learn whether this is an Honest Money member), calls `signOut()`, records a returned error or a thrown failure, then **re-reads the session**. Only when no session remains does it return `home` or `honest-money` (with the logout URL and the prompt-login flag set). Otherwise it returns `failed`.
- `src/routes/logout.tsx` renders the outcome: spinner → navigate home, or `window.location.replace` to honest.money/logout, or a failure card ("Your account is still signed in on this device") with **Try again** and **Back to wallet**.
- Tests (`src/lib/sign-out.test.ts`, 7): both successful destinations; returned error with lingering session; thrown failure with lingering session; signOut "success" but session still present; server-side 4xx with local session cleared completes; unreadable session afterwards never redirects to honest.money.
- Acceptance mapping: returned error ✔, thrown failure ✔, both destinations ✔, failure with remaining session shows retry ✔ (route renders `failed` → retry button; the decision logic is the tested unit, the route is a thin renderer).

### Finding 2 · Medium · privacy notice understated the data → **fixed**
- Privacy policy bullet and footer caption now read, in substance: *when you tap Subscribe we send Honest Money your email address, the wallet site you signed up from, and the Honest Money and TEXITcoin newsletter topics.* The policy adds that no wallet address or account details go with it.
- Owner confirmed both topics are intended. The request body asserted in `hme-subscribe.test.ts` is exactly `{ email, source: "wallet.give.nectar-pay.com", interests: ["honest-money","texitcoin"] }`; the server additionally sends the `X-HME-Site: np-give` header, which is the site identity, not subscriber data.

### Finding 3 · Low · connection errors reported as invalid email → **fixed**
- New `src/lib/hme-subscribe-messages.ts` maps structured results to messages; a thrown browser call shows "We couldn't reach the wallet. Check your connection and try again." The address stays in the field (it is cleared only on success) and the button re-enables in `finally`.
- Tests (`hme-subscribe-messages.test.ts`, 3) keep the validation message exclusive to the validation result.

## 2. Verification

| Check | Result |
|---|---|
| `bun x tsc --noEmit` | clean |
| `bun x vitest run` | 59 files, **475 tests passed** (453 on the signer branch + 22 on this branch: hme 5, hme-subscribe 7, sign-out 7, messages 3) |
| `bun run build` | succeeded |
| eslint on changed files | no new rule violations (repository-wide prettier formatting diffs pre-exist) |
| Browser | dev server on 127.0.0.1: `/logout` with no session completes to `/`; footer renders with the new caption at 420 px. The failure card is exercised by unit tests (a lingering session cannot be staged without credentials). |
| Live calls | none to honest.money; no credential used or seen |

## 3. Original scope (from the first hand-off, unchanged)

| Area | What | Why |
|---|---|---|
| Shared site footer | `src/components/site-footer.tsx` on home, give, merchants, events, leaderboard, help, terms, privacy, manifesto; replaces ad-hoc link rows | Owner rule: every page carries "Part of the honest.money ecosystem", Terms, Privacy, Manifesto; promotes TXC/ISK/ZCU/TSD and the tool family |
| Honest Money mailing list | Footer form → server function → `POST honest.money/api/public/subscribe` with the `HME_ECOSYSTEM` bearer and `X-HME-Site: np-give`; opt-in only; zod validation; 5 attempts / 10 min per IP; status-only logging; 10 s timeout | honest.money/api §4 |
| Honest Money sign-out | `/logout` ends the honest.money session for members and flags `prompt=login` for the next sign-in; settings button routes via `/logout` | honest.money/api "Signing out" |
| README, AGENTS.md | Ecosystem-focused README; rule lines | Owner request |

No database change, no new secrets, no change to signing, payments, custody, Stripe, bridge, NFC or POP code.

## 4. Integration checks still for the owner at release
Rendered footer at mobile width with the bottom navigation; subscribe with a test address and observe new/existing responses; sign out as an email user and as an Honest Money member and confirm the next sign-in shows the honest.money sign-in box.
