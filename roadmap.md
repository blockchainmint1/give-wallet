# Roadmap
## Repeated TSD activity (Dec 12)
- [x] Read both screenshots: the same shortened +10 TSD ID appears twice; the full ID and receiving address are still unknown, so the specific network credit cannot be confirmed.
- [x] Trace the display: current and legacy address histories were concatenated without removing repeated full transaction IDs; balances use separate network reads.
- [x] Add display-only full-ID de-duplication, retaining distinct IDs and token rows without adding amounts. No payment or balance changes.
- [x] 372 tests across 46 files pass; build OK. Phone (390×844) and desktop (1280×1800) browser checks with controlled duplicate current/legacy activity show one +10 TSD row. Feature guide v24 and auditor handoff prepared.
- [x] Auditor cleared `a31c329` (review 18) and named the deeper cause; the owner chose to fix attribution before publishing.
- [x] History credits a simple or type 55 send only to the address Omni credits; a transaction paying both wallet addresses shows the sum. 381 tests across 47 files pass; rule matches 17 real transactions on the public explorer. Commit `bcd003828e0b507eb41ab14995177708037f64b8`, guide v25, auditor file prepared.
- [x] Auditor cleared `bcd0038` (review 19): the one-sender-output rule matches Omni Core and the TEXITcoin node. Publish requested Dec 12 from `58822ff` (notes only on top of `bcd0038`).
- [x] Chad reported on the live site (Dec 12) that the repeated activity row is gone.
- [ ] Optional, not started: show a payment whose only output is the sender as a send to self (node parity); needs the owner's yes and a fresh review. The screenshot's +10 payment still needs its full transaction ID or Receive address.
## Open USDC address top-ups to everyone (Dec 12)
- [x] The owner asked to clear the USDC address for every wallet. Auditor condition 1 built: a saved address is confirmed with TSD again at least once a day before it is shown; a different address or a "not receiving" answer pauses the wallet and shows "Don't send funds"; an unanswered check shows no address and changes nothing.
- [x] Auditor condition 2 built: a matching daily check refreshes minimum, maximum, fee and networks; the address, owner and creation time still cannot change.
- [x] Auditor notes done: pause reasons reach the screen with no retry button; addresses show with standard capitals; operations runbook written; live privilege listing captured.
- [x] 358 safety tests across 45 files pass; paused and confirmed screens checked at phone and desktop width with controlled replies. A real daily check against TSD has not been run (needs an unlocked approved wallet).
- [x] The owner asked for the TSD Bridge acceptance package: request written for TSD to answer in writing (open registration, rate-limit numbers, repeat-registration behaviour, pause replies).
- [ ] Auditor condition 3: TSD's written acceptance of open registration and its rate-limit numbers. Waits on TSD Bridge.
- [ ] Lift the approved list: only after the auditor clears this change and TSD's answer; a daily ceiling on brand-new addresses is set from TSD's numbers at that point. Until then the list stays in force.
- [ ] Owner: send the auditor the Base transaction hash for the 22 USDC and the TXC transaction that credited 22 TSD.
## TSD connection approval and pilot (Dec 9)
- [x] Dec 10: auditor cleared the password visibility change (`a69737f`, tree `ac97737`) to publish. Open browser check, not blocking: iPhone with 1Password, no form-history save while the password is revealed.
- [x] Dec 10 answers to the auditor: the address in the Bridge customer row is the owner-key address (ends HvBnc), not the home receiving address; the owner's first one-tap ran Dec 9 23:54 UTC before any rolled-back SQL exercise on TSD, and succeeded: wallet's own receiving address (ends E3WQo) bound, Bridge bank account created, landing rail `base`, no failed-check flag. No money sent.
- [ ] Correction owed to the owner: the agent's Dec 9 warning that E3WQo was "not the approved wallet" was wrong; HvBnc (owner key) and E3WQo (receiving) belong to the same wallet. Told Dec 10.
- [ ] Still closed: Gate 2 (any money) until TSD items 7-10 and Bridge's written position. TSD chat owes: exact text/author of its "auditor acceptance" record and the diff `26d3a8a`..`4d025d2ec094`, the five Gate 1 evidence items, and the rolled-back SQL output (still useful after the tap). Bridge: fate of the second active customer in the owner's name.
- Notes rule (auditor, Dec 10): this repository is public; write wallet addresses in truncated form only.
- [x] Dec 9 23:51 UTC: Bobby confirmed the new wallet is his and approved replacing his old link. Moved the same approved personal Bridge customer from wallet ending XtCsUo to the wallet whose owner-key address ends HvBnc, conditional on no existing bank account/delivery/receiving binding or conflicting link. Read-back: one new-wallet link, zero old-wallet links, one link for the customer, zero bank accounts and zero receiving bindings. No duplicate customer, TSD registration or money movement.
- [x] Dec 9 late-evening check: TSD snapshot `f9cc5300` claims auditor acceptance (CORRECTION Dec 10: the auditor states no such acceptance was given; TSD side stays conditional, not cleared) and Bobby's publication of `4d025d2ec094` at 22:43 UTC; a fresh authenticated nonce request here returned HTTP 200 with a nonce. Earlier disabled-gate notes below are historical, not current readiness.
- [ ] Dec 9 23:45 UTC TSD requests owner-signed registration for that fresh wallet, followed by its five registration checks; Bridge customer linkage is verified, next step is Bobby reopening Bridge Topup and tapping Get my bank details in his unlocked wallet. No wallet signature or money transfer may be fabricated; capture displayed addresses, terms and minimum only after a successful approved run. A bank deposit still requires separate Bridge hosted-destination clearance and owner approval.
- [x] Prepare the two-sided auditor sign-off checklist for TSD receive-only reference 26d3a8a and wallet 9ed2c773; legacy connections stay unchanged and the new route refuses them.
- [ ] Independent auditor: clear the exact release candidates and receiving-account database/custody/processing evidence before activation; current TSD snapshot is later than the reference version.
- [ ] After clearance: securely save the matching new np-give shared password on both sides and coordinate approved-version activation; blocked on auditor and TSD release owner.
- [x] Dec 9 19:35 UTC: published site confirmed on ce1e7c6 (after 0d15438, so no retired pop-wallet panel); third signed nonce check still 401 partner_auth; saved password is 32+ chars with no stray spaces.
- [x] Dec 9 21:13 UTC: signed nonce request returned 503 partner_disabled, so the shared password matches (TSD authenticates before its gate); TSD gate still off.
- [ ] TSD side conditional after auditor review of 26d3a8a: TSD owes rolled-back SQL output, route files, user_accounts definition, clean test run and activation diff (Gate 1); enumeration rules, custody/issuer statement and helper sources (Gate 2). Request sent via owner.
- [ ] Fresh-wallet small deposit acceptance: confirm pilot access, Bridge pay-in/customer eligibility, permitted TSD destination and actual fees/limits, then agree the amount and obtain transfer approval; blocked on service confirmations and owner action.
## Bridge audit fixes (Dec 9)
- [x] Accepted and done: M2 (pay-in approval + restricted), L7 (retry keys), H1 (withhold on change, no re-point), M4 (single-use requests), L5/L6/N3 (exact hosts), N1 (return address asked of Bridge), N2 (no navigating away), M3 (approved wallets + daily cap of 25).
- [ ] Owner: ask Bridge whether delivering USDC to TSD's address is allowed and whether travel-rule details are needed (L10); Bridge's fee and whether NectarGIVE takes one (L9); TSD's written word that landing addresses never change.
- [ ] Owner: name the wallets to approve for the pilot, and confirm the daily ceiling (25 is a placeholder).
- [ ] Not verified live: Bridge's return to the wallet after the identity check (N1) — needs a real identity run.
## Seamless Bridge-to-wallet delivery (Dec 9)
- [x] Return to the wallet after Bridge's identity check: return address added to the identity link (own /bridge-return page only), wallet closes the check window and refreshes; opener link to the identity site is cut.
- [x] Wallet side of TSD's receiving-only contract (handoff 183d585) built and kept inert: one-tap "Get my bank details", strict reply checks, permanent wallet binding; 7 new tests.
- [ ] Switch it on: needs TSD Bridge to finish and enable its side (answers 401 today), the shared np-give credential saved as TSD_PARTNER_SECRET, TSD to confirm the exact shape of `networks`, then a real identity → bank → USDC → TSD test the owner approves. Popup fallback stays until then.
- [ ] Remove the honest.money/TSD popup from bank top-ups: needs TSD Bridge to offer a permanent USDC landing address for a wallet-signed TSD address (request written: nectargive-tsd-seamless-delivery-request.md). Wallet side waits on that contract and the shared partner secret.
- [ ] The owner's Bridge account: identity active; Bridge still lists bank pay-in as pending on its side. Recheck before a live deposit test.
## Direct Bridge Topup entry (Dec 9)
- [x] The owner requested fast, accessible, easy top-ups: remove the irrelevant stablecoin guides and legacy readiness notice from the bank path; retain mandatory verification and receiving-address checks.
- [x] Separate Bridge Topup from stablecoin guides; show Bridge terms/identity first, request verified TSD receiving connection only after Bridge verification. Keep saved bank instructions hidden without a matching verified connection.
- [x] Direct entry verified with unlocked unfunded wallet on phone and desktop: real new-customer status read, Bridge terms visible, zero stablecoin provider buttons or TSD popup; 286 wallet tests pass, build OK; audit handoff prepared.
- [ ] Live identity/bank/settlement acceptance and publication require the owner's own approvals and independent audit; no funds test authorized.
## Homepage tile imagery (Dec 9)
- [x] The owner asked for the Find your cause tile to show a youth group raising money: replaced the food-pantry picture with a little league team at a bake-sale fundraiser.
- [x] Replace the two icon panels and repeated gathering picture with separate content-matched local-shop, cause-volunteer and community-gathering images; uploaded screenshot confirms the three Life together tiles.
- [x] All three images load at phone (393px) and desktop (1081px) widths; crops inspected, no horizontal overflow or browser errors, build OK; review handoff prepared. Publication requires independent audit approval.
## iPhone installed-app startup (Dec 6)
- [x] Diagnosed every installed-icon tap opening `/`: manifest now starts at `/wallet`; a one-time standalone-launch redirect covers existing icons without trapping in-app homepage links. Vault locking and payment checks unchanged.
- [x] Nine launch regressions and full 283-test suite pass; iPhone-sized standalone/browser flows verified without errors; feature guide and independent-audit handoff prepared.
- [ ] The owner's physical-iPhone check of the existing icon and publication — requires independent auditor approval and publication first; no real-device test claimed.
## POP reward delivery (Nov 26)
- [x] $8 purchase verified: 8 POP minted and confirmed on-chain (block 388255) to the wallet address; the "1 POP" on screen belonged to an earlier small sale.
- [x] Found a stranded reward: the 1 POP was left pending with no transaction written, while its sale already read "awarded" — so the 10-minute timer never revisited it.
- [x] Added a recovery sweep to the same timer (10-minute guard, conditional flip so a live mint always wins, sale re-opened for re-claim) with 5 regression tests; 274/274 tests pass, typecheck clean, build OK.
- [x] Recovery sweep ran at 03:11 UTC and minted the stranded 1 POP (read back on-chain to the wallet address); award row now sent, sale reads awarded.
- [ ] Publication awaits independent auditor approval; no code is live yet.
## Give split regression (Nov 26)
- [x] Diagnose screenshots ($0.22) and signed settled sale ($0.33): below existing $0.50 minimum at 10% discount; previous $1.11 transaction split $1.01 / $0.08 / $0.02. Preserve speed, settings and settled records.
- [x] Add under-minimum explanation to payment review and Give page; regression tests, phone layout check and auditor handoff prepared.
- [ ] Owner phone check of the new review explanation and publication — needs the owner's next checkout and independent auditor approval; no funds sent by assistant.
## Give checkout and installation (Nov 26)
- [x] Reduce Review → Confirm waits: prefetch/parallel Give reads, nonblocking optional notices and selected-input coin checks; unsigned preparation measured 1,334 → 874 ms without signing or sending.
- [x] Repair shared Install action/fallback; verify Android/iPhone/desktop, unlocked wallet and Settings.
- [x] Diagnose Give payment: cause saved; latest $1.80 payment confirmed as valid three-way type-7 transaction ($1.63 / $0.14 / $0.03); no settled record changed. Both wallet scanners now share verified merchant checkout.
- [x] Run 264 safety tests (36 files), update the feature guide and prepare auditor handoff; do not publish.
- [ ] Owner phone acceptance and publication — requires independent auditor approval and the owner's real Review → Confirm/installation tests; no unpaid QR supplied for full phone timing.
## NFC card readiness (Nov 25)
- [x] Check saved partner authorization with a signed read-only NectarPay lookup: 401 Invalid partner signature; handoff prepared for NectarPay to verify its active entry/matching key.
- [x] Add Android Chrome card URL programming with signed owner/UID check and URL/UID read-back; simulate writer against a real unfunded test card; limits saved/read back and test card retired.
- [x] Check fresh approved Give program-address support; inherited fixed executor remains unchanged and funded Give remains blocked pending coordinated signed invoice/reservation migration.
- [x] Run safety tests (244/244), phone-sized checks and provide auditor handoff. Physical NFC and publication await review/partner acceptance.
## Content-first homepage (Nov 25)
- [x] Adapt CCV's community-first homepage to generic NectarGIVE branding and content.
- [x] Keep wallet setup/unlock/dashboard reachable and preserve payment/navigation entry points.
- [x] Verify phone/desktop homepage and wallet access, including reload/password unlock with an unfunded test wallet; 238 safety tests passed; update feature guide and auditor handoff. Not published pending third-party review.
## NectarGIVE remix setup (Nov 25)
- [x] NFC settings: tables and saved encryption key present; unfunded card linked, settings read back, card shut down and key removed; NectarGIVE Notifications connected and protected receiver registered/checked. No existing card data imported or encryption key rotated.
- [x] NectarPay request isolation: own key saved; every signed outbound request requires explicit partner UUID; removed legacy/default-wallet fallback and credential-derived logging.
- [ ] NectarPay live authorization — partner UUID now saved; signed harmless lookup returns 401 Invalid partner signature. NectarPay must verify active partner entry/matching credentials; no cross-project database access here.
- [x] POP retained by the owner; property #37 confirmed on configured node; dedicated MINTER_WIF saved. No token created, funds moved, or issuer key disclosed.
- [ ] POP reward delivery — needs verified issuer authority/funding, NectarPay partner UUID, and an approved sale test. Schedule tool lists no HTTP jobs; configure audited hourly retry scheduling for this remix after publication.
- [x] Honest Money identity changed to `np-give` across ticket checks, registry, backup, affiliate and activity calls; signed live registry verified (47 sites); affiliate destination now canonical NectarGIVE origin.
- [ ] Real-member HME sign-in/backup/affiliate phone test — requires the owner's member session and confirmed origin/permission settings; registry access alone does not prove it.
- [x] Full safety suite 238/238 passed; mobile 390×844 and desktop card setup verified; auditor and partner handoffs prepared.
- [ ] Funded NFC/Give acceptance and publishing — needs third-party audit, NectarPay partner UUID, real phone tap, wallet Telegram enrollment, and correction/review of inherited fixed program-wallet validation. No funds sent or app published.
- [x] NectarPay progress audit fixes: native Workers `waitUntil` with ALS fallback and missing-hook warning, 5-min server cache for signed invoice merchant addresses (1.5s lookup fallback with `redirect: "manual"`), 3s inline cap with retries offloaded to background, constant-time HMAC signature checks, no-retry on 4xx, 20/min per-IP rate limit on `lookupNectarQr` and `getNectarInvoice`, and feature guide G2 wording updated.
- [ ] NectarPay progress live acceptance: NectarPay has instant scan updates ready in its commit 08d2a78, but its live site still identifies the earlier d79a770 build; NectarPay needs publish, CryptoPOP needs audit approval/publish, then jointly approved normal/Give register tests. No funds sent automatically.
- [x] HME affiliate links: protected UUID-based lookup, wallet-specific invite link and 6 tests; 198-test suite passed
- [ ] HME affiliate live acceptance: HME profile endpoint returns 401 for pop-wallet site key; the owner's wallet account also needs Honest Money SSO sign-in. Requires HME profiles:read approval/key verification; no personal code guessed.
- [x] Directory: Give participants filter, live NectarPay field verification, tests and updated feature guide (3 participants lack full public listings; no API field needed)
- [ ] eGiving: remix the giving experience as its own app (the /give page and its leaderboard link were removed from CryptoPOP on 2026-10-28; the card-tap 90/8/2 split still runs here)
- [x] TSD Bridge: implement receiving-only popup connection, verified wallet signatures, release-gated in-wallet deposit address and progress (54 safety tests; controlled popup flow verified without funds)
- [ ] TSD Bridge: live new/existing-member acceptance (needs TSD publish, approved-origin member sign-in; any funds test requires the owner's separate approval)
- [x] Audit: independently validate transactions locally before signing (32 tests pass)
- [ ] Audit: fully local transaction construction and funded end-to-end send (needs funded test wallet)
- [x] Audit: disable custodial creation/key export and preserve protected historical records
- [ ] Audit: legacy balance reconciliation and ownership-verified migration (135 records; ownership/funds not reconciled)
- [x] Audit: exact-host HME scan/link allowlisting; signed registry verified (35 sites)
- [x] Audit: remove tracking scripts from all wallet pages; memory-only unlocked phrase
- [x] Audit: payment-owner checks, atomic QR consumption, admin-only guest increases, 20-guest ceiling
- [x] Audit: durable check-in entitlements, truthful delivery status, immutable merchant ledger
- [ ] Audit: controlled award retries/wallet attachment (needs ownership and uncertain-broadcast reconciliation)
- [x] Audit: HME issuer/site/nonce checks and stable member-id mapping; handoff documented
- [ ] Audit: real HME sign-in/backup round trip (needs member approval on approved domains)
- [x] Audit: POP/phPOP blocked in send, signing and relay; merchant-dollar rewards remain separate
- [x] Audit: safe smaller privacy fixes, patched native dependencies, CI regression tests
- [ ] Audit: rebuild APK/iOS with native hardening (binary release not made)
- [ ] Audit: automated merchant settlement reconciliation (NectarPay idempotency/status contract needed)
- [ ] Audit: replace unauthenticated blast cron (old caller now rejected; authenticated scheduler needed)
- [x] Audit: public endpoint rate limits (downloads 10/min, link relay 30/min, other public reads 120/min per IP)
- [x] Rewards backend tables + POP manager screen (/admin/rewards)
- [x] Earn store/community rewards after NectarPay TSD payments; wallet balances
- [x] Pay with rewards in wallet (live once NectarPay endpoint exists)
- [x] NectarPay hand-off doc
- [ ] Save NECTARPAY_REWARDS_SECRET (blocked: user doing setup)
- [ ] NectarPay-side build (blocked: other project)
- [ ] On-chain reward tokens per store/market (later; ledger works without it)

## Face ID / fingerprint audit fixes (Nov 16)
- [x] Fail closed: "approval required" flag inside the password-locked wallet; missing/out-of-date Face ID copy asks for password
- [x] Tell the phone's password manager to drop the passkey on password change / wallet removal
- [x] Tighter checks: exact 32-byte secret, byte compare of passkey ID, confirm face/fingerprint (UV) flag
- [x] Clean up half-made passkey on any setup failure
- [x] Face ID for card setting changes (except turning off / lost) and Give cause changes
- [x] Auditor's 3 tests + updated audit brief + code bundle for auditor
- [x] Line-level review (Nov 16): production embedding lock, password change keeps the payment check, phone-app check honours it, 2-min setup timeout, "wallet locked" message, faster prompt hint, credential-bound key; brief v3 + bundle
- [x] Auditor verified all seven fixes in v3 and signed off pending hardware runs
- [x] Auditor follow-ups: v1 passkey record support removed (refused in loadPasskeyRecord, HKDF salt always bound to credId); restore-drops-flag documented in brief 2.4
- [x] Publish requested (Nov 16, 23:28 UTC) — live at https://cryptopop-wallet.lovable.app
- [x] Live-site check after publish: page serves on phone + desktop, production frame-ancestors confirmed in the real header; release feed found reaching two hosts the CSP/CORS refused, fixed to own origin + database only and re-published
- [ ] Owner: real payment on iPhone and Android (incl. iPhone with non-Apple password manager)

## NFC tap-to-pay cards
- [x] /nfc test page: read card (Android Chrome), link, pockets at 1110'/0/N, balances, on/off, fund, lost
- [x] Server card service: encrypted per-card key, PIN, limits ($100/tap, $500/day)
- [x] Telegram approvals over limits (code built; bot webhook pending the owner's OK)
- [x] NectarPay tap → pay endpoint /api/public/card/pay
- [ ] NectarPay builds checkout side + saves NFC_PAY_SECRET
- [x] Publish so the endpoint is live (requested Nov 16)
- [ ] Owner: register 1110' "CryptoPOP NFC cards" in HME path list

## Bridge top-up (Nov 29)
- [x] Built Bridge bank top-ups: terms → hosted ID check → per-user bank details; USDC delivered to the user's verified TSD deposit address (non-custodial).
- [x] Dec 9: approved read-only live check accepted `bridge_api` (HTTP 200); account table exists, zero linked customers/bank accounts. 25 targeted tests passed.
- [x] Restore an initial existing-account connection button: automatic setup does not populate the popup connection needed to display Bridge bank setup.
- [x] All 283 wallet tests pass; iPhone-sized unlocked unfunded wallet displayed the enabled entry and opened the real TSD `/connect` popup without browser errors. No authenticated TSD/Bridge end-to-end acceptance claimed.
- [x] Dec 9 review follow-ups (R2–R4): popup route stops creating bank details once one-tap delivery is configured; TSD nonce needs an existing Bridge account; old `pop-wallet` automatic setup retired.
- [ ] Ask TSD: is the one-tap landing address the same as the popup (member inbox) address for the same wallet?
- [ ] Real member/popup/Bridge ID-check and bank-detail acceptance needs the owner's unlocked wallet and hosted identity approval; no customer created or money sent. Independent audit approval remains required before publication and funded testing.

## Auditor follow-up small fixes (Dec 9)
- [x] Bridge approved-wallet list and used-request log: outside roles revoked
- [x] One-tap button offered to wallets with popup-made bank details
- [x] README lists src/lib/bridge instead of the removed tsd-partner files
- [ ] Waiting on TSD: same landing address on both routes; networks list layout
- [ ] Waiting on Bridge: USDC delivery to TSD address allowed

## Public repository preparation (Dec 9)
- [x] Owner chose to make this repository public as it is: names, a transaction id and an invoice id removed from tracked notes; twelve audit and partner handoffs moved out of the repository to private Files; README corrected (live address, no editor link, ecosystem section).
- [x] MIT license added (owner's choice); copyright holder is NectarPay LLC (owner's answer).
- [x] Auditor's replay check: a test proves a repeated card or Give-cause request is refused, and one real repeated card-list request was refused by the running app.
- [x] Card and Give-cause owner requests are single-use like the Bridge ones; every owner request carries a random tag. Card list, card page and Give page checked on a phone-sized screen with an unfunded test wallet; no failed calls.
- [x] Repository is already public (auditor confirmed by anonymous clone, Dec 9). Auditor's full-history secret scan (2,086 commits, three passes) found no private credential; only browser/publishable keys.
- [ ] Now that it is public: tell NectarPay, TSD and Honest Money the full history is readable (the earlier request asked for approval before the flip); owner or helper disables the two older Maps browser keys in Google Cloud if still active; confirm the two earlier backend projects are gone or locked down (one still answers, the other did not respond); switch on GitHub secret scanning with push protection, dependency alerts and branch protection — all need the owner's Google Cloud / GitHub access.
- [ ] Later, low priority: rename the used-signature table, which now also holds card and Give signatures (auditor note, not blocking).
- [ ] Not done: capacitor app id and assetlinks placeholder still carry old names (native boundary; needs a rebuilt binary to change).

## Auditor Gate 1 conditions for the TSD connection (Dec 9)
- [x] Condition 1: one wallet can receive for only one Bridge identity (unique rule + plain refusal).
- [x] Condition 2: "Re-check delivery" action for wallets that already have bank details.
- [x] Condition 3: auditor accepted the outsider refusals plus the live privilege listing in place of a signed-in request; sign-in settings stay unchanged.
- [x] Auditor verified `a728a8e`: wallet side cleared for the no-funds Gate 1 once condition 4 is done.
- [x] A re-check that finds a mismatch is saved and bank details stay withheld after reload until a re-check passes (auditor to verify).
- [ ] Before general release (auditor): Bridge written position (L10), popup-era wallet behaviour, atomic daily cap, tell TSD a re-check uses two of its shared calls — wait on partners/owner.
- [ ] Condition 4: `TSD_PARTNER_SECRET` is saved here (owner, Dec 9) and TSD Bridge reports its half saved as `NECTARGIVE_TSD_PARTNER_SECRET`; both ahead of TSD clearance, owner keeping them. A signed harmless nonce request at 19:18 UTC returned 401 `partner_auth`, identical to a deliberately wrong key, so a match is NOT confirmed: either the values differ or TSD's live site has not picked up its password. Needs: owner to confirm the exact value was pasted (or re-enter), TSD to say whether its live site reads the new password; auditor told of the early save.
- [x] Owner decision (Dec 9, 19:23 UTC): keep `TSD_PARTNER_SECRET` saved despite the auditor's advice to leave it unset until TSD's review is done; owner confirms it is the exact value from TSD's form. Auditor note written.

## Wallet password visibility (Dec 10)
- [x] Check setup, confirmation, unlock, restore, backup and approval password fields; add shared eye controls and inline mismatch feedback without changing institution sign-in.
- [x] Verified mobile (390×844) and desktop (1076×930) setup mismatch/correction, independent eye controls, unfunded wallet creation, reload lock and password unlock with no runtime errors or horizontal overflow; 316 tests across 41 files passed; auditor handoff prepared. Publication remains held for independent review.

## Favorite causes and cause links (Dec 10)
- [x] Giving section on the wallet home, right under Top up: favorite causes, the one being supported, Add a cause, Scan to pay.
- [x] More than one favorite (device-only shortlist, up to 12); star on the Give page adds or removes; Give page back arrow returns to the wallet.
- [x] Cause link `/#churchname` (also on /wallet and /give): offers the cause from NectarPay's verified list; nothing changes without the owner's approved choice.
- [x] Owner chose (Dec 10): one active cause at a time; purchases support it until the person switches.
- [x] Auditor cleared to publish (Dec 10); real-phone link test is listed under the next section.


## Choose a cause at the start (Dec 10)
- [x] Owner chose: every wallet with no saved cause (new and existing) gets a "Who do you want to support?" step each time the wallet opens, with "Not now".
- [x] Camera: scanning a cause's code (this wallet's own link with #name) offers that cause; it still needs the owner's approved choice.
- [x] Auditor cleared `056bd23` + `662c6a4` to publish (Dec 10, 329 tests, no changes requested). Two cosmetic notes left as is: one signed read per visit to the home or Give page; a possible brief flash of the step on a wallet switch without reload.
- [ ] After publishing, on real phones: camera reading a printed cause code (iPhone and Android), the approval prompt on choosing, a cause link opened from an installed home-screen copy, a list longer than six causes.
- [ ] Printed cause codes for institutions are not made yet.

## Top up leads with a USDC address; Bridge Topup hidden (Dec 10)
- [x] Dec 12: corrected USDC requests to sign as the main receiving wallet instead of the separate card-settings identity; registration also requires owner/destination equality. Existing card, Give and bank identities unchanged.
- [ ] Dec 12 correction publication and Bobby's live address-setup retry await independent audit; no real deposit approved or exercised.
- [x] Owner asked: hide Bridge Topup (keep the code) because Bridge has no bank pull; lead Top up with one big copyable "send USDC on Ethereum or Base" address created automatically by TSD Bridge.
- [x] Built: address panel on the Top up screen, wallet-signed registration with TSD (no Bridge customer, nothing stored), Bridge Topup button hidden, PYUSD guides warn that the big address is USDC only.
- [x] Checked on a phone-sized screen with an unfunded test wallet: real nonce from TSD, failed registration shows no address, a stand-in "ready" reply shows the address and copies it. No TSD account was created by the test.
- [ ] Not exercised: a real registration through this new route, and a real deposit arriving as TSD. Independent audit before publishing; Gate 2 (TSD custody, sweep and issuer evidence) still open.
- [x] Owner first chose everyone (Dec 10), then accepted the auditor's condition: approved wallets first until one small deposit arrives. Both USDC nonce and registration calls now require the approved-wallet list before any TSD call, with no existing-customer exception; unapproved wallets see the guides-only message. Owner wallet ending HvBnc added to the live approved list Dec 10; no TSD registration or deposit made by that list addition.
- [x] Gate verified Dec 10: 339 tests across 43 files and typecheck pass; phone-sized browser run with an unapproved unfunded wallet received the real server refusal (`approved: false`), showed no address or Try again, opened the guides, and had no page errors or horizontal overflow. No TSD registration was made. Approved-wallet live registration and a real deposit remain unexercised.
- [ ] PayPal and Venmo send PYUSD, which the new address does not take; those two guides still depend on the older TSD connect window. Owner to decide whether to keep them.

## NectarPay audit re-check (Dec 10, nectarpay-app 2343ec0 + 7d674f9) — not this project
- Reviewed for impact on the wallet: none. This wallet neither receives giving-sale reports nor sends the institutions feed; no wallet code change requested or made.
- [ ] Owner: in Google Cloud, restrict every public Maps browser key (this wallet's included) to our own site addresses and the Maps APIs it uses, with a quota cap — needs the owner's Google Cloud access.
- [ ] For the NectarPay and NectarGive (institution portal) chats, not here: L-1 DNS preflight on the give-sale sender, L-2 rep email in data-sharing terms, L-4 diagnostic fields, confirm the feed cadence against the 24 h alert, publish/requeue webhooks, MFA on the new admin account, archive the old repo.

## First real USDC deposit test (Dec 12)
- Address setup through Top up worked for the approved wallet ending CYzLgb: TSD Bridge returned receiving address ending 311f19 (Ethereum or Base, min $10, max $100,000, no fee).
- Bobby sent 22 USDC. Checked 03:52 UTC: 22.000000 USDC sits at that address on Base (0 on Ethereum); TSD balance of the wallet still 0.
- Open: TSD Bridge to confirm it detected the deposit and delivers 22 TSD; auditor to be told a real deposit was sent ahead of the money-test clearance. Re-check the wallet's TSD balance.

## Permanent USDC address reuse (Dec 12)
- [x] Bobby reports the $22 test delivered; uploaded screenshot shows 22.00 TSD. Independent TSD processing evidence and audit clearance remain separate.
- [x] Save only server-validated receiving details permanently; reuse them before any TSD nonce/provisioning call. Keep signed ownership, pilot gating, immutable binding and no browser-storage trust.
- [x] 350 safety tests pass; real unapproved refusal checked in phone preview; phone and desktop saved-address/copy/reopen/reload checks pass with a controlled saved-record reply. Updated guide and auditor handoff prepared. Live permanent-record registration has not been exercised.
- [x] Dec 12 auditor report 13 clears eaede608 for publication with the pilot list intact; existing wallets need one final verified retrieval to populate the new record, not guessed historical backfill.
- [ ] General access: requires independently reviewed daily idempotent delivery re-check with disable/"Don't send funds" handling, refreshable minimum/maximum/fee without repointing, and TSD's written open-registration acceptance and rate-limit numbers. Do not lift the list before all three conditions are cleared.
- [ ] Auditor evidence: live table/column grants output, Base deposit transaction and TXC credit transaction; first post-release owner opening must retain the address ending 311f19. Report 13 also confirms only bank mode is hidden; step-by-step guides keep the older gated TSD connection.

## Opening USDC address setup to everyone (Dec 12)
- [x] Built `3208e45`: saved addresses are confirmed with TSD at least daily; a mismatch or pause hides the address with "Don't send funds"; limits and fee refresh on every confirmation. Awaiting independent review.
- [x] TSD Bridge's written acceptance received (Dec 12): open registration accepted with conditions — 100 first-time wallets per UTC day enforced by NectarGIVE, 20 shared requests a minute, $10 minimum, $100,000 maximum, 0% fee, USDC on Ethereum or Base.
- [x] TSD's one-minute fresh-wallet test (wallet ending YHgpx): TSD's record shows registration 20:24:45 UTC, 11.11 USDC found 56 s later, 11.11 TSD minted 94 s after registration. Checked here on two public Base endpoints: transaction 0xf7167b5b…4d88 succeeded in block 69,583,690 (20:25:13 UTC), 11.11 USDC to the address ending 69dB1d, which matches this wallet's saved record. The TXC-side mint is TSD's own node reading, not re-read here.
- [x] Built the daily ceiling: a brand-new wallet takes one of 100 places per UTC day (and at most 5 a minute) before TSD is contacted; saved wallets and daily checks take none. Dry run against the live database (undone, nothing saved): 5th new wallet in a minute refused, 101st new wallet of the day refused, a wallet already holding a place still passes. 363 tests pass.
- [x] The approved-wallet list is still in force (`USDC_PILOT_ONLY` true). Opening to everyone is that one switch.
- [x] Auditor report 15 (Dec 12): `3208e45` cleared to publish with the list on; TSD's acceptance meets condition 3; the 22 USDC deposit and 22 TSD mint verified by the auditor on public data.
- [x] Built the auditor's other two items: a limiter in front of TSD (one attempt per wallet per minute, 6 attempts a minute for everyone, one registration per started attempt, "Too many tries" with no TSD call) and the wording "Don't send funds until it's confirmed" after an unreadable reply. Dry run on the live database undone, nothing saved.
- [ ] Auditor: review `29454d2` (daily ceiling) and the limiter commit. Not published until then, because publishing sends the whole current version.
- [ ] After that review: publish; Bobby opens Top up in the wallet ending CYzLgb (address must end 311f19), opens it again a day later so the daily check is seen to pass; then the auditor clears turning the list off (one-line change).
- [ ] TSD Bridge owes the auditor: the evidence archive named in the acceptance (incl. migration 0079 smoke source and read-back) and an explanation of the 15 h 32 min between the 22 USDC deposit and its credit. These close TSD's Gate 1/Gate 2; the auditor did not make them a condition of lifting the list.
- [ ] The hidden Bridge one-tap route uses the same TSD allowance without this limiter; it needs an approved Bridge customer and stays hidden.
- [ ] The 5-a-minute figure is our own choice (half of TSD's 20 shared requests); TSD has not been asked to confirm it.

## USDC address setup opened to everyone (Dec 12, 21:27 UTC)
- [x] Auditor report 16 cleared `542146b` (published 21:12 UTC, list on) and cleared the switch in advance after a live re-check.
- [x] Live check on the published site, read from the records: wallet ending YHgpx re-checked with TSD after its last-checked time was cleared (21:24:00, same address 69dB1d); wallet ending CYzLgb saved 311f19 first-time (21:25:22) using one daily place and one limiter attempt. Re-check was done on YHgpx rather than CYzLgb because CYzLgb had no saved row yet.
- [x] List switched off in `3ee0f71` (constant plus two test files); 366 tests pass; publication requested 21:27 UTC.
- [ ] Auditor: confirm the `3ee0f71` diff (file `nectargive-usdc-list-lifted-audit-dec12.md`).
- [ ] Confirm from a wallet that was never on the list that Top up shows an address on the published site.
- [ ] Third deposit: 12.12 USDC to 69dB1d (Base tx 0xb81329d6…cd96, 21:15:38 UTC, swept 21:16:32). Owner reports it arrived; credit transaction not re-read here.
- [ ] TSD Bridge still owes the auditor its evidence archive and the explanation of the 15 h 32 min credit delay on the 22 USDC.
- Later, if volume grows: count only completed registrations toward the 100 a day; ask TSD to raise its 20-a-minute allowance before raising ours.
- [x] 21:30 UTC: published version is `f0a45a8` (list off). 12.12 USDC credited: wallet ending YHgpx reads 23.23 TSD on our node (21:33 UTC).
- [x] TSD Bridge's evidence archive (identical to the 20:20 upload; 52 of 53 checksums verify, the list's own line cannot) and its 15½-hour explanation received and passed to the auditor with a cover note (`nectargive-auditor-package-cover-dec12.md`). TSD's review is the auditor's.
- [ ] Auditor questions likely for TSD: other members' Base deposits during the 46-hour recording stop, an end-to-end test for no-login accounts, deposits older than the 5½-hour search window, receipt-based confirmation.
- [x] Auditor (21:37 UTC upload): TSD Gate 1 items 1–5 closed, Gate 2 items 7–9 closed at TSD `ff310a7`, item 10 moot while Bridge Topup is hidden, 15½-hour explanation accepted. Nothing on the TSD side blocks open USDC addresses.
- [ ] That report was written before the auditor saw the list-off hand-over: its steps 1–4 are already done (published, both checks, switch). Remaining: auditor confirms the `3ee0f71` diff. CYzLgb's last-checked time was cleared at 21:38 UTC so the owner can repeat the re-check on that exact wallet, as the auditor's step 3 words it.
- [x] Auditor confirmed (21:41 UTC): `3ee0f71` is the cleared switch and nothing else; later commits are notes only; 366 tests pass. USDC address route is live for every wallet with no open condition on the NectarGIVE side. The re-check on YHgpx satisfies the condition.
- [ ] Owner: open Top up on the published site from a wallet that was never on the list and see an address appear (auditor's one remaining ask).
- [ ] Questions for TSD Bridge, not conditions: how many orders the 16:32 UTC backfill created beyond the two named; the receipt-based confirmation package.
- [ ] Still untried: real-phone checks for the Give and password features. Bridge.xyz's written position is moot while Bridge Topup is hidden.

## iPhone home-screen wallet transfer (Dec 13, design only)

- [x] Auditor report 21 reviewed the design: relay (Option A) acceptable in principle with conditions; permanent copy in the icon link (Option B) rejected; key-in-link route discouraged because iOS likely opens the manifest `start_url` and a platform analytics script runs before app code. Auditor recommends a typed one-time pairing code instead. No code exists; nothing cleared.
- [x] Builder note for the redesign: a key derived from a short typed code adds little protection against the server itself, so the honest claim is "server briefly holds a password-locked copy, as cloud backup already does"; code length and attempt limits must make guessing impractical.
- [x] iPhone wording built (`a30e9ed`, two files, text only); preview-checked at phone size with icon state simulated; 381 tests pass; guide v26; handoff `nectargive-iphone-wording-audit-dec13.md`.
- [x] Dec 13: auditor report 22 cleared the iPhone wording (`a30e9ed`) to publish; publish requested from `b25da66` (notes only on top). Not yet confirmed served.
- [ ] Real-iPhone check after publishing (the member who reported it): the three ways to bring the wallet in, and the "Open as Web App" switch; remove that sentence if a device contradicts it.
- [ ] Optional auditor tidy, not built (any text change needs a fresh review): say "your recovery words" instead of "your 12 words", since coins hold 12 or 24.
- [x] Report 22 on typed-code transfer design v2: acceptable shape; build deferred until the wording has been tried on a device. If built: derive lookup and key from the whole 12-character code; global caps 30 creates/min and 60 failed redeems/min, anything but a clear "ok" refuses; one message for miss/expired/used on the icon side; copy-and-paste rejected; disjoint envelope action names; limiter-first redeem with constant failure message and no request logging; origin-bound associated data; refuse when a wallet exists; inner blob validated with the backup schema; no wallet address in the row; returns to the auditor as a commit before publication.
- [x] Typed-code transfer design v2 written (`nectargive-iphone-icon-transfer-design-v2-dec13.md`): 6+6 code, 10-minute single-use relay, password to start, copy/paste alternative raised.
- [ ] Build the typed-code transfer — waits on auditor review of design v2; no code exists.
- [ ] Still open, not blocking: full id or Receive address for the photographed +10 TSD payment; a never-listed wallet trying Top up on the live site.

## Simpler first-install setup and immediate backup (Dec 15)
- [x] Put **Create a new seed phrase** first and **Scan a Cold Storage Coin** second; keep import and both restore routes available.
- [x] Newly generated phrases require the existing backup-strong password rule (12+ characters and three character types); coin and imported-wallet setup keep the 8-character minimum.
- [x] Immediately offer the existing encrypted Honest Money backup after a new phrase is created. **Not now** is available; the cause prompt waits until the backup prompt is closed, and skipping does not mark the wallet as backed up.
- [x] Verified at 390×844 and 1280×1800: order, 12-word confirmation, weak-password refusal, creation, backup-first prompt, skip, cause-second prompt, reload/unlock and backup reminder returning. 383 tests across 48 files pass; preview builds are clean.
- [x] Auditor report 23 cleared `ead17b7` to publish (Dec 15), no required changes: seven files, 383 tests, no custody or storage change.
- [x] Bobby chose to set Stripe aside so the cleared change can go live: the Stripe wallet code, public webhook route, security-header additions and packages are removed from the working code and kept in history at `1a452c7` for review. The two Stripe database tables (already applied to the live database, private, unused) and their migration/type files stay.
- [x] Published Dec 15 from `2f397db` (cleared `ead17b7` plus notes, with Stripe set aside). Live check 15:26 UTC: the wallet script serves "Create a new seed phrase" and "Back up your new wallet"; no Stripe script reference and no Stripe entry in the live security header.
- [x] Once-per-visit **Not now** built (Bobby's choice, auditor note 1): rule in `src/lib/wallet/backup-offer.ts`, cleared on lock and wallet removal; 387 tests across 49 files; phone journey passes (leave and return: no offer; lock and unlock: offer returns; reload: offer returns).
- [x] Auditor report 24 (Dec 15): publish of `2f397db` confirmed served; keeping the six Stripe database-record files accepted; resetting the skip on lock accepted; once-per-visit `fe8875d` cleared to publish (four files, 387 tests).
- [ ] Publish of `fe8875d` HELD: the working code above it also holds the starter TXC gift (`2006ef6`) and no-pin stores (`aa77a6b`), neither reviewed, and publishing sends everything together. Bobby chose (Dec 15) to wait: publish all three together once the auditor clears the starter gift and no-pin stores.
- [ ] Auditor request going forward (report 24): schema changes wait for review before they are applied, because preview and the live site share one database. Note for the auditor: the starter TXC tables (migration `0016`) were applied before this request arrived; they are private and nothing live uses them.
- [x] Dec 16: Bobby approved restoring Stripe preparation in preview before review; restored from `1a452c7`, without database changes. Hidden without matching credentials; publication still waits for independent review and real Stripe testing.
- [ ] After publication: one real member completes the Honest Money approval, save, return and restore on a second device before the immediate offer is described as proven.
- [ ] Auditor notes, not conditions: (1) "Not now" is remembered only until the wallet home is re-opened, so never-backed-up generated wallets see the sheet on every return to the wallet tab; a per-visit skip like the cause prompt's would stop that (code change, needs review). (2) Generated wallets with an 8–11 character password are sent to Settings to change it first. (3) A successful backup lands on Settings, not the wallet home.
- [ ] Next guide version: remove Part 5 gap 1 (Settings does have a change-password control) and correct A1's wording on when the backup offer returns.

## Stripe embedded USDC top-up (Dec 15)
- [x] Dec 16: restored the eight original Stripe files, Top up attachment, scoped CSP additions and official client packages in preview only. No migration run, credential configured, Stripe session created or publication performed.
- [x] Dec 16 restoration: 416 tests across 52 files pass; build OK. Phone (390×844) and desktop (1280×1800) Top up shows guides with Stripe disabled and no Stripe requests/page errors; unsigned webhook returns 401. Browser POST server calls were blocked to avoid provisioning/fund activity. Fresh restoration audit handoff and guide v32 prepared.
- [x] Bobby supplied Stripe dashboard evidence of live-mode Crypto Onramp approval; hosting domains are already registered.
- [x] Use the website Embedded onramp from the guides Bobby supplied, customized to NectarGIVE's dark theme. Lock each purchase to native USDC and the wallet's fresh, server-verified permanent receiving address; retain the manual address and step-by-step guides.
- [x] Prepare the wallet interface, signed session creation, verified status webhook, durable status history and safety tests without contacting Stripe or receiving credentials. 399 tests across 49 files pass; preview builds are clean. Rolled-back database checks confirm correct delivery survives stale/duplicate notices and wrong address/mode becomes needs_review; no test rows remain. Phone/desktop manual Top up passes with Stripe hidden and no early Stripe script; unsigned webhook returns 401.
- [ ] Independent auditor review of the prepared code before any publication; auditor packet and guide v28 prepared.
- [ ] Wait on Bobby for the Stripe key; no API key, publishable key or webhook signing secret has been received. The secure connection card was declined because the key is not available yet. Bobby's second dashboard screenshot confirms: "These credentials aren't available yet. The Stripe team will contact you soon." The available no-code link is not being used because its basic customization cannot lock each buyer to the wallet's verified receiving address.
- [ ] After credentials: configure secure key storage, run a sandbox purchase, verify the real widget and webhook/status handling and the USDC-to-TSD handoff, then obtain any further auditor clearance before publishing. No live purchase is approved or tested yet.
- [ ] Confirm ACH separately: Stripe's website Embedded onramp guide lists cards, while its Embedded Components material lists ACH. Do not claim the bank-debit requirement is solved by this website integration.

## Starter TXC gift (Dec 15)
- [x] Bobby approved 0.1 TXC per new wallet, released after real wallet activity.
- [x] Built (`2006ef694c2766b058be73c77a976f82ae1e2be3`): sent automatically, once per wallet address, when the wallet's own address holds at least 1 TSD and less than 0.02 TXC. Owner-signed single-use request; server reads the balances itself; database enforces one grant per address, 100 first-time grants a day (10 TXC) and 5 a minute; the signed transaction is saved before it is broadcast so a retry can only re-send the same one. Separate company wallet `TekFHcoeT6K5K8S3gXxEVPLRzMRU525ynS` (key derived from the generated secret STARTER_TXC_SEED; nobody has seen it). Low-balance Telegram alert below 2 TXC. Public health read at /api/public/starter-txc-status.
- [x] 396 tests across 50 files; database rules dry-run and undone; throwaway-wallet checks: fresh wallet refused (no activity), replayed/cross-action/other-owner requests refused, no rows written.
- [ ] NOT tested: a real grant. The company wallet is empty, so signing, broadcast and the "sent" path have never run. Needs Bobby to fund the company wallet with a small amount, then one real wallet with TSD and no TXC.
- [ ] Independent auditor review before publication (`nectargive-starter-txc-audit-dec15.md`). The database tables for it are already in the shared live database, unused by the published site.
- [ ] Known limit for the auditor: someone could pass 1 TSD through many fresh wallets to collect grants; the daily ceiling and the company wallet's balance cap the loss at 10 TXC a day.

## Stores without a map pin (Dec 15)
- [x] Bobby asked (from the NectarPay chat) to drop the map-pin requirement for a store to show up. Built (`aa77a6ba1b6c3546e10a9e3275745d15a5aca3e0`): named TSD stores are listed by name and city even with no pin; they are left off the map, show no distance or directions button, stay listed under a distance limit and sort after stores with a known distance; nearby alerts skip them. Display only; payments and Give untouched. 400 tests across 51 files; phone and desktop list check passes with all six stores.
- [x] Limon Urban Kitchen arrived in the wallet's copy of the directory at the routine refresh (15:43 UTC) and already has a pin, so it does not depend on this change. The three stores this change adds today: Kira Gray, Blockchain Mint, Nectar-Pay.
- [ ] Independent auditor review before publication (`nectargive-no-pin-stores-audit-dec15.md`).

## Report 25 and the three-change publish (Dec 15)
- [x] Report 25 cleared the starter TXC gift (`2006ef6`) and the no-pin stores (`aa77a6b`) with no required changes; with the already cleared once-per-visit "Not now" (`fe8875d`) all three were published together from `b00d05c` (notes only above `aa77a6b`) at about 16:58 UTC. Security scan before publish: three info notes on public directory tables, nothing critical.
- [ ] Starter gift is live but inert: company wallet `TekFHcoeT6K5K8S3gXxEVPLRzMRU525ynS` is empty. Auditor's condition before the sending path is trusted: fund it with a small amount (1 TXC = ten grants), let one real wallet with TSD and no TXC receive the first grant, send the transaction id to the auditor. Until then describe it as "built, unfunded, untested with real coins".
- [ ] Optional, not built (any change goes back for review): (1) repair rule for a stuck pending grant — discard and rebuild a saved transaction only when one of its inputs is confirmed spent by a different transaction id; until then a stuck row is a manual fix. (2) a global per-minute slot taken before the balance reads, like the USDC route.
- [ ] Auditor still wants: the publish hash (sent), the Stripe packet when wanted, the +10 TSD payment's full id or Receive address, a never-listed wallet opening Top up live, the iPhone device checks, a member's backup round trip.

### Report 26 (Dec 15) — publish of `b00d05c` confirmed, no required changes
- Auditor confirmed all three changes are served; starter gift live but unfunded (balance 0, 0 grants).
- Builder check 17:20 UTC at phone width on the live /merchants page: Kira Gray, Blockchain Mint, Nectar-Pay and Limon Urban Kitchen all listed.
- Auditor advice: build the stuck-gift repair before the gift is promoted widely, not before the first real grant. Not built; needs Bobby's go-ahead and a review.
- Still open: fund `TekFHcoeT6K5K8S3gXxEVPLRzMRU525ynS` and one real grant; +10 TSD payment id or Receive address; never-listed wallet Top up; Chad's iPhone checks with iOS version; backup round trip; Stripe packet.

## Stripe credentials check (Dec 16, 20:26 UTC)
- [x] Bobby confirmed the labels: `stripe_key` = publishable key, `stripe_secret` = secret or restricted key.
- [x] The wallet's own setup code still refuses the pair. Checked without printing either value: the entry saved as `stripe_secret` is a valid Stripe server key (Stripe's API recognises it and returns a permission error, not an invalid-key error), and it stays valid after removing invisible pasted characters.
- [ ] The entry saved as `stripe_key` is not a Stripe publishable key — it does not have the publishable-key form, with or without invisible characters. Bobby to re-copy it from Stripe Dashboard → Developers → API keys → Publishable key and re-save it; the secure replace form is opened for him.
- [ ] After the publishable key is correct: confirm the restricted key holds the Crypto Onramp permission, then run one real purchase from an unlocked wallet with a verified USDC address.
- [x] Bobby re-saved the publishable key. The wallet's own setup code now accepts the pair and reports live mode.
- [x] Stripe's API confirms the saved server key: it reads Crypto Onramp sessions (HTTP 200) and is allowed to create them (a deliberately invalid create request returns a parameter error, not a permission error). Nothing was created.
- [x] Phone-sized browser run (390×844) with a fresh test wallet: the Top up sheet shows "Buy USDC with Stripe" with no console errors.
- [ ] Webhook signing secret is still not saved, so automatic purchase-status updates are not live; the panel still reads status from the database.
- [ ] One real purchase from an unlocked wallet with a verified USDC address has not been made.
- [x] Bobby chose audit review next. Full suite against the current code: 418 tests across 52 files pass. Auditor handoff v2 prepared for code target `cafdc6fa59f71f8e349bad335e1c3518fb8083f2`; current HEAD `bd0147c15bd134ad4f2b2910f13fcde5a61faaf1` is notes-only above it.
- [ ] Activation warning for auditor: the saved live key pair enables Stripe as soon as this code is published; there is no separate launch switch, and the webhook secret is still absent. Hold publication for explicit audit clearance and an approved webhook/enablement sequence.

## Report 28 (Dec 16) — Stripe `cafdc6f`: HOLD for publication, no code defect
- Auditor verified 13 files, 418 tests across 52 files, types clean; made no Stripe call. Cleared now: test-mode configuration, one session created and opened without paying (needs Bobby's approval), and the webhook proof.
- Hold reason: live keys are saved and the only enable test is "a matching key pair exists", so a publish would open live card purchases to every wallet with no webhook secret.
- [ ] Condition 1: `STRIPE_ONRAMP_VISIBLE` constant in the presentation module, default false (like `BANK_TOPUP_VISIBLE`); server config also requires the webhook secret. Activation = separate reviewed one-line commit. Builder view: sensible, breaks nothing; note it also hides the panel in the preview, so the no-payment session test runs server-side or before the switch lands.
- [ ] Condition 2: webhook signing secret saved through the form, only `crypto.onramp_session.updated` subscribed; one genuine signed event accepted, one altered or stale delivery refused. Endpoint exists on the live site only after an inert publish.
- [ ] Condition 3: one valid session opened without paying (Bobby's approval), then one small real purchase (Bobby's separate approval) confirmed on the public chain and on the TSD side.
- [ ] Owner decision (open): run Stripe's widget on a separate origin framed into the wallet (auditor's recommendation), or accept it on the wallet page with the wallet locking before the widget mounts. Builder view: separate origin is the safer choice; needs a second web address and it is unverified whether Stripe's widget and domain approval work from that address.
- [ ] Recommendations, not conditions: `needs_review` stays until a person clears it; completed/rejected never overwritten except to `needs_review`; per-wallet ceiling on session creation; cap webhook body size. The first three change database functions, so they wait for review before being applied (schema rule, report 24).
- Nothing built from this report yet: waiting on Bobby's answers (workspace rule: discuss audits before acting).
- Auditor still wants: first starter grant's transaction id, the +10 TSD payment id or Receive address, a never-listed wallet opening Top up live, iPhone checks with iOS version, a member's backup round trip.

## Stripe separate-origin isolation and report-28 hardening (Dec 16)
- [x] Bobby chose the separate web origin, the activation condition plus all four recommendations, and approved one genuine session opened without paying. No card charge or money movement is approved.
- [x] Move only Stripe's widget to the existing second site address `https://nectar-give-wallet.lovable.app/stripe-onramp-window`; the wallet signs and creates the session on the main origin, then passes only the publishable key and client secret through verified cross-origin messages. No recovery phrase, private key or signed envelope enters Stripe's window.
- [x] Keep wallet pages off the Stripe origin; scope Stripe script permissions to the isolated window. Live test found Stripe refuses every iframe, so the implementation uses a full top-level window and grants no wallet framing permission. **This differs from report 28's framed recommendation and needs fresh auditor review.** The cross-origin opener is retained for verified messages; Stripe cannot read the wallet through same-origin policy, but opener-navigation risk is explicitly called out for the auditor.
- [x] Add `STRIPE_ONRAMP_VISIBLE = false`; configuration and session creation also require a webhook signing secret and an exact approved wallet origin. Browser check confirms saved live keys return disabled with no publishable key while the switch is off. Activation remains a separate reviewed one-line change.
- [x] Add the four recommendations: sticky needs_review, terminal completed/rejected protection except mismatch escalation, one session per wallet per minute, and a 256 KiB webhook body cap. Oversized notice returns 413; tampered notice returns 401.
- [x] Prepared migration 0017 SQL as `nectargive-stripe-onramp-review-hardening.sql`; NOT APPLIED. The platform refused a direct migration-file write and named the migration tool; use that tool only after clearance. Until then the durable session claim is unavailable and activation would fail closed.
- [x] Live API acceptance corrected two prepared assumptions: create only `destination_currencies[]`/`destination_networks[]` (initialized singular selections may be null), and Stripe's account rejects `wallet_addresses[base]`. Only Ethereum is offered now; Base stays blocked pending new live acceptance.
- [x] One genuine live session `cos_1UnPG5GbCqiJYknnU9kDwx9O` created for the recent throwaway wallet's verified Ethereum address and opened successfully at phone size. Real purchase form showed USDC and the locked flow; no Continue, card details, payment or money movement. No shared record was written by this direct acceptance test. Wrong-origin and malformed messages refused; no wallet vault on Stripe origin; wallet pages redirect off it; no Stripe requests in the parent. Stripe's two 403s were its own `.deploy_status_henson.json` probes and did not block the form.
- [x] Auditor handoff `nectargive-stripe-separate-window-audit-dec16.md` and review-only `nectargive-stripe-onramp-review-hardening.sql` prepared. Exact code review target: `7994fb813a3d7c35e7cd6e55e0368ff5e1b1fe83` (parent `393dc5a19af2b5b3461fc0be54d16676ed89205a`). 433 tests across 53 files pass; latest build clean.
- [ ] Publish only inert code if cleared; genuine webhook proof and activation remain separate. A real purchase still needs Bobby's separate approval. The auditor must decide the full-window opener design because Stripe rejects iframes.

## Audit report 29 (Dec 16) — Stripe separate window, commit `7994fb8`
- Auditor: design accepted; hidden publish (`STRIPE_ONRAMP_VISIBLE = false`) cleared; migration 0017 cleared to apply through the migration tool. No change made yet — waiting on Bobby's answers.
- Deployment defect confirmed by my own check (Dec 16, 21:14 UTC): `nectar-give-wallet.lovable.app/stripe-onramp-window` returns a platform 301 to the wallet domain, so the production pair would loop. My no-payment form load used the localhost pair only. Blocks activation, not the hidden publish.
- Open, awaiting Bobby: (1) publish hidden + apply 0017; (2) Stripe address — dedicated subdomain (auditor's recommendation, e.g. pay.give.nectar-pay.com) or switch off the platform redirect; (3) build hardening: drop the opener before Stripe loads with 10-second history polling, `Cross-Origin-Opener-Policy: same-origin-allow-popups` on wallet pages, keep stored `livemode` on mismatch.
- Still held for activation: Stripe origin serving from the public internet, webhook secret + one signed event proven, one-line activation commit reviewed alone, one small purchase with Bobby's separate approval. Note preview pairs to the production Stripe origin with live keys.
- Dec 16, 21:15 UTC — Bobby's answers: publish hidden + apply 0017 now (yes); Stripe address `pay.give.nectar-pay.com`; build all three safety extras.
- [x] Migration 0017 applied through the migration tool (SQL identical to the cleared proposal; header comment only differs).
- [x] Published with `STRIPE_ONRAMP_VISIBLE = false` from `cfb0d006ec5d13bfc2ab3365407a0ee08ee37a44` (~21:16 UTC; 433 tests).
- [x] Built in preview as `7224ad28c8c4557f69b4609530469a70e3abe9ae` (438 tests, awaiting review; handoff `nectargive-stripe-dedicated-address-audit-dec16.md`): switch the Stripe origin constants to `https://pay.give.nectar-pay.com`; null the opener in the window once the session arrives and poll history every 10 s; `Cross-Origin-Opener-Policy: same-origin-allow-popups` on wallet documents; new migration (held for review) keeping stored `livemode` on mismatch; remove the untyped claim boundary now that types include the function.
- [ ] Needs Bobby: connect `pay.give.nectar-pay.com` to this project in Project Settings → Domains (not as the primary address), and check whether Stripe needs it on its approved-domain list.
- Platform finding: every connected address except the primary is forwarded to the primary, so the dedicated address only serves once the primary is unset; the Worker then redirects the hosting default host to the wallet. Connect the address and unset the primary only AFTER `7224ad28c8c4557f69b4609530469a70e3abe9ae` is published (today's live code would serve a full wallet there).
- [ ] Awaiting auditor: COOP exemptions (`/sso`, `/bridge-return`), the address arrangement, proposed migration 0018 (livemode kept; not applied), publish of `7224ad28c8c4557f69b4609530469a70e3abe9ae` with the switch off.

## Audit report 30 (Dec 16, 21:47 UTC) — recorded, awaiting Bobby's go-ahead

- Confirmed live: `cfb0d00` served, wallet CSP names no Stripe host, unsigned webhook POST returns 401, applied 0017 matches the cleared SQL.
- `7224ad2` CLEARED to publish with `STRIPE_ONRAMP_VISIBLE = false` (438 tests, typecheck clean). Opener-policy exemptions (`/sso`, `/bridge-return`, Stripe window) ACCEPTED. Address arrangement ACCEPTED. Migration 0018 (keep stored livemode on mismatch) CLEARED.
- Required order: (1) publish `7224ad2`, (2) connect `pay.give.nectar-pay.com`, (3) unset the primary address, then show five public checks: wallet domain unchanged; default host page 302s to wallet domain; window path on `pay.give` serves the window page with Stripe CSP and no opener-policy header; `/wallet` on `pay.give` redirects to wallet domain; whether Stripe's dashboard needs the new address registered.
- Still held: webhook secret + one signed event accepted and one altered refused; no-payment form load on the production pair; iOS home-screen pop-up behaviour; activation commit reviewed alone; one small purchase with Bobby's separate approval.
- Watch after publish: first real Honest Money backup sign-in and Bridge terms return under the new opener policy (reasoned, not exercised).
- [x] Bobby's go-ahead to publish `7224ad2` (switch off) — given Dec 16, 21:49 UTC.
- [x] Bobby's go-ahead to apply migration 0018 — given Dec 16, 21:49 UTC.

## Audit report 30 execution (Dec 16, 21:49 UTC)

- [x] Published with `STRIPE_ONRAMP_VISIBLE = false` from the cleared tree (`7224ad2` code, `c8dbc34` notes on top) at ~21:49 UTC. Security scan before publish: no critical findings (three info notes on public directory tables).
- [x] Migration 0018 applied through the migration tool as `drizzle/migrations/0018_stripe_onramp_livemode_keep.sql`; body verified byte-identical to the cleared proposal, only the header comment differs. `src/integrations/supabase/types.ts` unchanged by the regeneration.
- [x] Database verified after apply: `record_stripe_onramp_event` has 14 arguments, the mismatch branch now keeps the stored `livemode` through `COALESCE(s.livemode, p_livemode)`, and the normal path still records the reported mode.
- [ ] Edge lag: the platform recorded the publish (`published_commit_sha` `c8dbc34`, `published_at` 21:50:48 UTC), but `wallet.give.nectar-pay.com` still serves the `cfb0d00` bundle as of 21:57 UTC. Do NOT connect `pay.give.nectar-pay.com` until the live page's `data-commit-sha` shows the new version — the old code would otherwise serve a full wallet at the new address.
- [x] Bobby connected `pay.give.nectar-pay.com` (not primary) and unset the primary address, Dec 16 ~22:50 UTC. Certificate served from 22:53 UTC.
- [x] Public checks, Dec 16 22:53 UTC (document requests): wallet domain `/wallet` 200 with opener policy, no Stripe CSP; default host `/` → 302 to wallet domain (app redirect, no longer the platform 301); `pay.give/stripe-onramp-window` 200 with Stripe CSP and no opener-policy header; `pay.give/wallet` and `pay.give/` → 302 to wallet domain; wallet-domain window path → 302 to `pay.give` with the parent parameter.
- [x] No-payment form load on the production pair, 22:55 UTC, phone-sized browser: opener page at the real wallet origin (test page body substituted in the browser; window page served live from `pay.give`), reusing the one existing no-payment session. Stripe form rendered, opener null, wallet got only the ready message, no alerts, no page errors, `pay.give` storage empty (no vault key). Nothing submitted, no new session.
- [ ] Not verified: whether Stripe's dashboard needs `pay.give.nectar-pay.com` registered (form loaded without it; the test used a session created earlier).
- [ ] Watch: first real Honest Money backup sign-in and Bridge terms return under the new opener policy.
- Still held: webhook secret + one signed event proven; iOS home-screen pop-up behaviour; activation commit reviewed alone; one small purchase with Bobby's separate approval.

## Stripe webhook credential saved (Dec 17, 00:07 UTC)

- [x] Bobby saved `STRIPE_WEBHOOK_SECRET`; secret listing confirms 23 saved names. No value displayed or logged.
- [x] Found and fixed a name mismatch: reviewed code expected only `STRIPE_ONRAMP_WEBHOOK_SECRET`. Preview commit `c86a0de0f230033d1f7b9471554cceda234f6b45` adds one shared reader accepting either name in both activation and webhook verification; original name remains supported. Three files, no schema/dependency/UI/activation changes.
- [x] 439 tests across 53 files pass; targeted 39 Stripe tests pass; preview build OK.
- [x] Real-credential, builder-signed non-payment checks: preview fresh valid notice 200, altered body 401, expired timestamp 401; live valid notice before alias publish 401; live unsigned notice 401. Non-target event type meant no session/payment record was written.
- [ ] **Not yet proven:** a genuine Stripe-sent signed delivery accepted live. Builder-signed credential checks do not satisfy that condition. Alias commit awaits independent review and hidden publish; Stripe remains off.
- [ ] Still held: genuine live webhook proof, iOS home-screen pop-up check, one-line activation reviewed alone, and one small purchase with Bobby's separate approval. No new session, purchase or money movement this turn.
- [x] Auditor handoff `nectargive-stripe-webhook-credential-audit-dec17.md` and feature guide v35 prepared.

## Audit report 31 execution (Dec 17, 00:59 UTC)

- [x] Report 31 cleared `c86a0de` (webhook credential alias) to publish with `STRIPE_ONRAMP_VISIBLE = false`; no required changes. Advisories: keep only one webhook-secret name saved; rename the generic name if a second Stripe endpoint is ever added.
- [x] Published at ~00:59 UTC from `703074f` (code `c86a0de`). Before publish: 439 tests across 53 files pass; security scan shows three warn-level public-read notes (pop_markets, market_news, games), nothing critical.
- [x] Live checks, 01:00 UTC on `wallet.give.nectar-pay.com`: commit marker `703074f`; 0 Stripe mentions in the page; unsigned notice 401; builder-signed valid notice (non-target type, writes nothing) 200; altered body 401; 301-second-old 401. These are builder-signed, NOT Stripe-sent.
- [ ] Gate 1 — genuine Stripe-sent delivery accepted live. Needs Bobby: confirm the Stripe endpoint URL is `https://wallet.give.nectar-pay.com/api/public/stripe-onramp-webhook` listening for `crypto.onramp_session.updated`; proof comes from Stripe's delivery log (dashboard test delivery proves signature only; the recording path is proven by the first real session event).
- [ ] Gate 2 — iPhone home-screen pop-up check (Chad, with iOS version).
- [ ] Gate 3 — one-line activation commit prepared and reviewed alone.
- [ ] Gate 4 — one small real purchase with Bobby's separate approval, then public-chain delivery and TSD conversion evidence.

## Stripe activation switch prepared (Dec 17, 01:05 UTC)

- [x] Bobby confirmed the Stripe notice address is `https://wallet.give.nectar-pay.com/api/public/stripe-onramp-webhook` — the one the wallet listens on.
- [x] Bobby chose: prepare the one-line activation now for the auditor's own review; he will make the one small purchase with his own card once it is cleared.
- [x] Built `fa1ddf64372362e2de5c8cc6c7a9918ca40ca1c6` (2 files, +8/−5): `STRIPE_ONRAMP_VISIBLE` false -> true, plus the test that pinned the old off state now pinning keys-alone-off / keys-plus-webhook-secret-on. 439 tests across 53 files pass; preview build OK.
- [x] Phone-sized (390x844) preview run with a freshly created test wallet: Top up shows "BUY USDC WITH STRIPE" and its button, no page errors. The button was not pressed — no Stripe session created, no money moved.
- [x] Security scan 01:04 UTC: 3 warn-level public-read notes (pop_markets, market_news, games), nothing critical, no new finding.
- [ ] NOT published. Live site still serves `703074f` with the switch off. Auditor handoff `nectargive-stripe-activation-audit-dec17.md`.
- [ ] Gate 1 still open: the database holds 0 sessions and 0 events, so nothing Stripe-sent has arrived. Builder-signed checks (valid 200 / altered 401 / stale 401) do not satisfy it. Question raised for the auditor: is a Stripe dashboard test delivery enough, or must it be a real session event — and if the latter, the wallet only creates sessions while this switch is on.
- [ ] Gate 2 still open: iPhone home-screen pop-up check (Chad, with iOS version).
- [ ] Gate 4 still open: one small real purchase with Bobby's separate approval.

## Audit report 32 (Dec 17): Stripe switch-on `fa1ddf6`
- Auditor held `fa1ddf6` as a switch-on for everyone; cleared an early-access version instead (same switch plus `STRIPE_PILOT_ONLY = true`, enforced when a purchase is started, button shown only to listed wallets). Bobby's wallet is already on the early-access list (checked Dec 17, 1 row).
- Gate 1 split: (a) one test notice sent by Stripe itself and accepted live — waits on Bobby in the Stripe dashboard; (b) altered and stale notices refused live — done at the `c86a0de` publish; (c) a real purchase updating its record — proven by the first purchase.
- Waiting on Bobby: early-access first (auditor's and builder's recommendation) or open to everyone now as a recorded owner decision. Nothing built or published until he answers.
- Builder note for the early-access build: give Stripe its own list check so the Bridge early-access switch can never open Stripe by accident.
- Live at time of report: Stripe off, 0 purchases, 0 notices, unsigned notice refused (401).
- Bobby chose "My wallet first" (Dec 17). Built in `9fc2852db97ee1de571c37223371358e03be470d`: `STRIPE_PILOT_ONLY = true`, list check when a purchase starts and before the button shows. 442 tests pass; an unlisted test wallet sees no Stripe at phone size. Waiting on: auditor's short review, Stripe-sent test notice (Bobby), then publish, Bobby's small purchase, Chad's iPhone check, then `STRIPE_PILOT_ONLY = false` reviewed alone.

## Audit report 33 execution (Dec 17, 01:33 UTC)

- [x] Report 33 cleared `9fc2852` (approved-wallets-first Stripe activation) to publish, no required changes; the separate Stripe list check was confirmed as the right shape.
- [x] Gate 1 settled either way: publish on a Stripe-sent test notice answered 200 if Stripe offers one for the live endpoint, otherwise Bobby's own purchase is the first genuine Stripe-sent event. Record to capture then: the live endpoint's response to that event and the row's status change.
- [x] Before publish: 442 tests across 53 files pass; security scan shows the same three warn-level public-read notes (pop_markets, market_news, games), nothing critical.
- [x] Publish requested ~01:33 UTC from `3c95bbd` (code `9fc2852`), `STRIPE_ONRAMP_VISIBLE = true`, `STRIPE_PILOT_ONLY = true`.
- [x] Owner call (Bobby, Dec 17 01:46 UTC): keep all four. The approved list holds four wallets (Bobby's `…HvBnc`, two Bobby-approved test wallets, Tim's). All four see the Stripe entry. The list is shared with bank-transfer early access, so removing a row also removes that wallet's bank-transfer access.
- [ ] Next, in order: Bobby's one small purchase with separate approval -> event row, session complete, USDC on chain, TSD conversion -> Chad's iPhone check -> `STRIPE_PILOT_ONLY = false` reviewed alone.

## First live Stripe attempt (Dec 17, 01:47 UTC)

- Bobby started a purchase from approved wallet `TfxPG4…HgBpx` (not `…HvBnc`). The window opened on `pay.give.nectar-pay.com` and Stripe's form loaded; after he entered his email, Stripe's own form showed "Something went wrong".
- Our record: 1 session `cos_1UnTnFGbCqiJYknnNLKyAsZ2`, status `initialized`, live mode, USDC on Ethereum locked to `0x694c2fd7…db1d`, 0 events. Stripe's record of the same session: `initialized`, `last_error` null, no customer, no payment method. No money moved.
- Likely cause, NOT confirmed: location. Stripe's docs say the embedded onramp is available only in the EU and US (excluding Hawaii); Bobby's connection appears to be in Argentina and his phone showed a VPN icon. Stripe gives no reason on its error screen.
- [ ] Retry from a US connection (VPN off or set to US), or have a US-based approved wallet (Tim) try. If it still fails in the US, reproduce in a browser to read Stripe's error.

## Tap-to-open USDC address (Dec 17)
- [x] Top up now starts with Get USDC address. Details mount only after a tap; closing Top up or changing wallets resets the choice. Existing verification, cache and Stripe pilot checks are untouched.
- [x] Browser regression at 390×844 and 1280×1800: no address request before tap; Stripe fully in view with controlled allowed-history response; tap shows controlled verified details; reopening is collapsed; cached details still wait for tap. No Stripe purchase started.
- [x] All 442 tests across 53 files pass; build OK. Browser regression retained under scripts/browser-checks.
- [ ] Independent review and publication. No server/schema/payment changes.

## Queued: P2P TSD sales API with SEEDS and Cannabis Coins (Bobby, Dec 17 2026 02:40 UTC)
- Started Dec 17 2026 02:42 UTC: Bobby parked Stripe ("done for now, waiting on Tim's feedback") and released this task. Stripe real-purchase proof stays open.
- Then: read the SEEDS (0ce4bcf5-5883-4de0-96d3-b161585d1bf4) and Cannabis Coins (1bbff9b0-9fcd-4b46-8211-734c1738bc17) projects and their chat history, and work out the API for integrating peer-to-peer TSD crypto sales.
- Nothing built or decided yet. Any design goes to Bobby and the auditor before code.
- Findings (Dec 17 2026, SEEDS read at 5a89a623, Cannabis Coins at 186cbc13; live SEEDS checked 02:45 UTC):
  - SEEDS publishes a read-only, no-key seller list: GET https://seeds.honest.money/api/public/v1/p2p/offers (filters asset, side, method, amount, online, limit, minScore, maxFeePct, newBuyers and more; 60 requests/minute per connection; cached 60s; max 200 rows) and GET .../api/public/v1/p2p/info (coins, methods, link format). Older address /api/public/p2p/offers answers from the same code; Cannabis Coins still reads that one.
  - Buy link: https://seeds.honest.money/p2p?asset=TSD&offer=<ad id>&to=<buyer's TSD address>&app=<short app key>. Only TSD sell ads may deliver outside SEEDS. SEEDS shows the address in full, the buyer must confirm it, and the server re-checks at trade open. `app` is an unverified note (2-20 lowercase letters, digits, hyphens); our `np-give` fits.
  - No trade, escrow or status API exists for outside apps: the trade, dollar payment, chat, disputes and release all happen on SEEDS, which needs a SEEDS sign-in. No webhook back to the wallet; arrival is seen on-chain.
  - Cannabis Coins pattern to mirror: one server-side read with no wallet data, every row validated, links only on the fixed SEEDS origin, address added in the browser on tap only while unlocked and shown before the tap, redirect mode "manual" (published runtime refuses "error"), plain link fallback, and a "TSD on the way" notice for unconfirmed arrivals.
  - Live now: 2 TSD sellers (Cory 2.8% fee, $20-$1,770; StephanieBartsch 2.5%, $20-$100).
  - Not verified: a full purchase from a partner wallet delivered to that wallet's address. NectarGIVE has none of this yet (no seller list, no buy link).
  - Waiting on Bobby: whether to build it into Top up now.
  - Bobby's answer (Dec 17 02:45 UTC): "Yes, build it now". Built in preview only: commit 719eb1ed034740a3edaa147fd6cd648499d49ac5. Top up gains a collapsed "Buy TSD from a person" button; tapping it lists live Seeds TSD sellers and each Buy link carries the unlocked wallet's own TSD address and app key np-give. 449 tests across 55 files pass; phone and desktop check passes against the live Seeds list (scripts/browser-checks/seeds-sellers.py).
  - Open: auditor review before publishing; one real purchase delivered to a NectarGIVE wallet; "TSD on the way" note not built; privacy page does not yet mention sharing the address with Seeds on tap; guide v39.

## Stripe wording and Tim's first attempt (Dec 17 2026 02:52 UTC)
- Bobby asked for "Get TSD with Stripe" since TSD is what lands in the wallet. Wording-only commit 1ef9d01b3d5b77ba5f33ce74e44af6ff3261afe4 (preview, not published): title and button renamed; description now says Stripe's form shows USDC, sent to the wallet's verified address, and TSD Bridge delivers it as TSD. No logic change. 449 tests across 55 files pass; both Top up browser checks pass.
- Tim's screenshot (8:33, pay.give window): signed in with Link, reached "Add a payment method" for "Buy 100 USDC", then "Your card was declined ... you have not been charged". So the form works from his location up to payment; no purchase completed. Cause of the decline is not known (Bobby: US banks often block credit cards for crypto).
- Still unproven: any completed Stripe purchase, and USDC from Stripe arriving as TSD. ACH through this Stripe window is unconfirmed.
- Bobby (Dec 17 03:02 UTC): the seller list showed "can't be shown here right now" in his preview; he asked to drop that message and just send people to Seeds. Measured Seeds answering in 3-4 s against our 6 s limit. Change: no error text when the list is unavailable (the Seeds button becomes the main action), and the read limit raised to 12 s.
  - Built in preview: commit ed8dc56302d6da569cc4db466c25990fd8aa2f17. Cause of Bobby's failed load not confirmed (no server log line; a refused reply was not logged before this commit, now it is). 449 tests pass; browser check covers list loaded and list unreachable.

## Audit report 34 (Dec 17 2026)
- Cleared: 719eb1e (Seeds) with a two-line follow-up, 1734430 (USDC collapse, retroactively), 1ef9d01 (Stripe wording). Open-to-every-wallet accepted.
- Follow-up built: 1c11496f46e57e4f35305d273d5f2bde8171cca2 (USD-only ads, privacy sentence). Also awaiting review: ed8dc56 (no error text when the list is unreachable, 12 s limit, status log), which report 34 did not see.
- Publish set once the follow-up is cleared and Bobby says go: 719eb1e + ed8dc56 + 1c11496f46e57e4f35305d273d5f2bde8171cca2 + 1ef9d01. Then one small Seeds purchase into a NectarGIVE wallet, watched.
- Stripe path unchanged: US retry (debit card), recording and chain evidence, iPhone check, then the pilot constant off.

## Audit report 35 (Dec 17 2026)
- Cleared: ed8dc56 (no error text when the Seeds list is unreachable, 12 s limit, status-code log).
- The report was written before it saw 1c11496 (USD-only ads + privacy sentence), which is already built; that commit is the last one awaiting review. Publish set after that: 719eb1e + 1ef9d01 + ed8dc56 + 1c11496.
- Auditor guidance on later ideas: Seeds sign-in with the wallet only as a signed challenge (phrase and key never leave the wallet); trade-finished notice is low risk; trade inside the wallet needs a design review first; selling TSD from the wallet is a full review and Bobby's decision.

## Audit report 36 execution (Dec 17 2026)
- [x] Report 36 cleared `719eb1e`, `1ef9d01`, `ed8dc56` and `1c11496` together; no code changes followed `1c11496`.
- [x] Published settings confirm `ff1d53ea86912f99a86454811fcda409f3109bb8` at 03:20:35 UTC, with no unpublished changes. Public build-id answers match on the wallet and default addresses.
- [x] Public-site checks at 390×844 and 1280×1800: Top up shows the new Stripe wording (controlled approved-history reply), two real Seeds sellers load, every Buy link uses the fixed Seeds origin with the fresh wallet's own receiving address and `np-give`, and reopening starts collapsed. No seller link was followed and no Stripe session or purchase started.
- [x] Controlled unavailable-list run: loading finishes with no error text and **See TSD sellers on Seeds** as the main action. Live privacy page contains the receiving-address disclosure.
- [x] Fresh security scan at 03:22:19 UTC: only the same three warn-level public-read notes (pop_markets, market_news, games), nothing critical.
- [ ] Next acceptance: one real Seeds purchase of about $20 into a NectarGIVE wallet, watched landing in Recent activity. No completed purchase or delivery has been verified.
- Stripe remains limited to the same four approved wallets; completed purchase and Stripe-to-TSD conversion remain unproven. Guide v40 and publication record prepared.
