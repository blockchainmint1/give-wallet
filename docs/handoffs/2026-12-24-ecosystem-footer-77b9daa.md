# NectarGIVE Wallet · developer hand-off for security audit

**Repository:** github.com/blockchainmint1/give-wallet (formerly nectar-give-wallet)
**Branch:** `claude/ecosystem-footer-signout-readme-1798121218`
**Commit for review:** `77b9daa18164c0bf88652cb0fed7ece21dc4b508` (short `77b9daa`)
**Base:** `main` at `e91ce2c` ("Routine package update")
**Diff size:** 20 files, +539 / −73
**Date:** 2026-12-24

This is a live, in-production wallet. Nothing in this change has been published. It stays on the branch until the auditor clears it and the owner merges.

---

## 1. Summary of the change

| Area | What changed | Why |
|---|---|---|
| Shared site footer | New `src/components/site-footer.tsx`, rendered once on home, give, merchants, events, leaderboard, help, terms, privacy and manifesto, above the bottom navigation. Replaces the ad-hoc link rows on help and manifesto. | Owner's standing rule: every page carries "Part of the honest.money ecosystem" (linked), Terms, Privacy, Manifesto. Also promotes TXC, ISK, ZCU, TSD and the family of tools. |
| Honest Money mailing list | Footer "Stay in the loop" box → server function `subscribeToHonestMoney` → `POST https://honest.money/api/public/subscribe` with `Authorization: Bearer <HME_ECOSYSTEM>` and `X-HME-Site: np-give`. | honest.money/api §4 "Mailing list"; owner asked that the wallet participate in mailing lists. |
| Honest Money sign-out | `/logout` now, for Honest Money members only, redirects to `https://honest.money/logout?return_to=<origin>/` after the local Supabase sign-out, and flags the next sign-in to use `prompt=login`. Settings sign-out button now routes through `/logout`. | honest.money/api "Signing out (do this or members get signed right back in)". |
| Privacy policy | New bullet under "What we collect" describing the mailing-list send. | Disclosure of a new data flow. |
| README | Rewritten to promote the Honest Money Ecosystem, TXC/ISK/ZCU, the family of tools and the three TSD routes. Secret names corrected to what the code reads. | Owner request. Documentation only. |
| AGENTS.md | One rule line recording the footer, mailing-list and sign-out behaviour. | Keeps the builder's rule list current. |

No database migration. No new secrets. No change to signing, payments, custody, Stripe, bridge, NFC or POP code.

## 2. Security-relevant details for the auditor

### 2.1 Mailing-list data flow (`src/lib/hme-subscribe*.ts`)
- **Opt-in only.** Nothing is sent unless the member types an address and taps Subscribe. Account emails are never auto-subscribed. (Test: `subscribeBody` keys are exactly `email`, `source`, `interests`.)
- **Minimal payload.** `{ email, source: "wallet.give.nectar-pay.com", interests: ["honest-money","texitcoin"] }`. No name, IP, wallet address or member ID. Interests are from honest.money's published list.
- **Key stays server-side.** `HME_ECOSYSTEM` is read only in `hme-subscribe.server.ts` (dynamic import inside the server function), consistent with the existing `hme.server.ts` pattern and AGENTS.md.
- **Input validation.** zod: trim, lowercase, 6–254 chars, email format. Invalid input throws before any network call.
- **Rate limit.** Per client IP, 5 attempts per 10 minutes (`checkRateLimit`, key `hme-subscribe:<ip>`), on top of the existing 180/min `/_serverFn` limit. This is per-instance (edge worker), as all existing limits are.
- **Failure handling.** 400 → "invalid_email", 429 → "too_many_requests", other non-2xx → "unavailable", missing key → "not_configured". 10 s timeout via AbortController. Logs status code only, never the address or key (test asserts the address is absent from `console.warn`).
- **Response handling.** Only `ok === true` and `existing === true` are read from honest.money's JSON; nothing else from the response reaches the browser.
- **Cache-Control: no-store** on the server function response.
- **Privacy page** discloses the flow. The footer copy itself says the address goes to honest.money and links the privacy policy.

### 2.2 Sign-out (`src/routes/logout.tsx`, `src/lib/hme.ts`)
- The honest.money redirect happens **only** when the signed-in user has `app_metadata.hme_member_id` (set at SSO exchange). Email/Google users see the old behaviour (local sign-out → `/`).
- Order: read session → local `supabase.auth.signOut()` → `window.location.replace(hmeLogoutUrl(origin))`. The local session is cleared before leaving the site.
- `return_to` is `${window.location.origin}/`. honest.money only honours approved return addresses; otherwise the member lands on its sign-in page. No user input enters the URL.
- `prompt=login` flag lives in `sessionStorage` (`hme:prompt-login`), set at sign-out, consumed by exactly one subsequent `openHmeLogin()` call. Storage failures are swallowed (fails open to the normal popup, which honest.money already guards with its "Continue as …" step).
- `hmeLoginUrl` now builds with `URL`/`searchParams` (previously template string); `return_to` is still `${origin}/sso`. Covered by tests.

### 2.3 Footer (`src/components/site-footer.tsx`)
- All external links are `target="_blank" rel="noopener noreferrer"`. Hosts: honest.money, texitcoin.org, iskandercoin.com (iskandernetwork.com 301s there), zerochill.com, tsd.honest.money, nectar-pay.com, seeds.honest.money, minetxc.com, cryptopop.org. All verified reachable on 2026-12-24.
- Internal links use the router `Link` (`/terms`, `/privacy`, `/manifesto`, `/help`).
- No third-party scripts, images or fonts are loaded (wallet-origin rule in AGENTS.md).
- Not rendered on `/login`, `/sso`, `/logout`, wallet dashboard, NFC, arcade, my-pass, or the Stripe window (unchanged `RootComponent` branch).

### 2.4 Things deliberately **not** done
- No `/.well-known/hm-events.json` publication: the wallet's events are owned by cryptopop.org; that site should publish them, otherwise honest.money would see duplicates.
- No Hub calendar/news pushes, no admin-roles publishing: no server-side scheduler was added and the wallet has no admin roles to publish.
- No change to the SSO ticket verification, nonce table or account linking.

## 3. Verification performed

| Check | Result |
|---|---|
| `bun x tsc --noEmit` | clean |
| `bun x vitest run` | 57 files, **461 tests passed** (449 on `main` + 12 new in `hme.test.ts`, `hme-subscribe.test.ts`) |
| `bun run build` (Cloudflare Workers / nitro) | succeeded; footer and server function compile under SSR |
| `eslint` on changed files | no new rule violations (only the repository-wide pre-existing `prettier/prettier` formatting diffs, 7 069 on `main`) |
| Visual | `vite dev` on 127.0.0.1, footer screenshotted on `/`, `/manifesto`, `/privacy` at 420 px; SSR HTML contains the footer |
| Live calls | **None.** No request was made to honest.money's subscribe endpoint with a real key; all server-side behaviour is covered by mocked-fetch tests. |

## 4. Files changed

```
AGENTS.md                                   +1 rule line
README.md                                   rewritten
src/components/site-footer.tsx              new
src/components/wallet/wallet-settings.tsx   sign-out button → /logout
src/lib/hme.ts                              URL builder, logout URL, prompt-login flag
src/lib/hme.test.ts                         new (5 tests)
src/lib/hme-subscribe.ts                    new: schema, body, constants
src/lib/hme-subscribe.functions.ts          new: server function + rate limit
src/lib/hme-subscribe.server.ts             new: call to honest.money
src/lib/hme-subscribe.test.ts               new (7 tests)
src/routes/logout.tsx                       honest.money sign-out step
src/routes/{index,give,merchants,events.index,leaderboard,help,terms,privacy,manifesto}.tsx   <SiteFooter />
src/routes/privacy.tsx                      + mailing-list disclosure
```

## 5. Questions the auditor may want to settle
1. Is a per-instance 5/10 min limit acceptable for the subscribe call, or should it be backed by the database like the POP claim limiter?
2. honest.money treats partner-posted subscribers as "confirmed by default". The form copy discloses the send and the policy explains it; confirm this is acceptable under the owner's privacy stance, or ask honest.money for a double opt-in flag.
3. Confirm `wallet.give.nectar-pay.com/` is on honest.money's approved `return_to` list for `/logout` (it must already be, since `/sso` on the same origin is approved for sign-in).
