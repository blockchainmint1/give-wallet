<div align="center">

<img src="src/assets/cryptopop-logo.png" alt="NectarGIVE" width="88" />

# NectarGIVE Wallet

### Pay local. Give as you go. Earn POP for showing up.

**A non-custodial, phone-first wallet for paying NectarPay merchants in Texas Stable Dollars, earning POP rewards, and supporting a cause with every purchase.**

[Open the wallet](https://wallet.give.nectar-pay.com) · [Help center](https://wallet.give.nectar-pay.com/help) · [Manifesto](https://wallet.give.nectar-pay.com/manifesto) · [honest.money](https://honest.money)

![Web app](https://img.shields.io/badge/ships_as-installable_web_app-F6A21E?style=flat-square&labelColor=0D1B33)
![Non-custodial](https://img.shields.io/badge/keys-stay_on_your_device-F9C33E?style=flat-square&labelColor=0D1B33)
![Safety tests](https://img.shields.io/badge/safety_tests-run_on_every_push-1E9E6A?style=flat-square&labelColor=0D1B33)
![Audited](https://img.shields.io/badge/releases-independently_audited-7C3AED?style=flat-square&labelColor=0D1B33)
![Network](https://img.shields.io/badge/network-TEXITcoin_%2B_Omni-E8880C?style=flat-square&labelColor=0D1B33)
![License](https://img.shields.io/badge/license-MIT-FAF8F3?style=flat-square&labelColor=0D1B33)

<br/>

**Proudly part of the [Honest Money Ecosystem](https://honest.money)**

[![TXC](https://img.shields.io/badge/TXC-TEXITcoin-E8880C?style=for-the-badge&labelColor=0D1B33)](https://texitcoin.org)
[![ISK](https://img.shields.io/badge/ISK-Iskander-1E9E6A?style=for-the-badge&labelColor=0D1B33)](https://iskandercoin.com)
[![ZCU](https://img.shields.io/badge/ZCU-Zero_Chill-7C3AED?style=for-the-badge&labelColor=0D1B33)](https://zerochill.com)
[![TSD](https://img.shields.io/badge/TSD-Texas_Stable_Dollar-F6A21E?style=for-the-badge&labelColor=0D1B33)](https://tsd.honest.money)

</div>

---

## Table of contents

- [What it is](#what-it-is)
- [The assets](#the-assets)
- [How a store payment works](#how-a-store-payment-works)
- [Get TSD](#get-tsd)
- [Security model](#security-model)
- [The Honest Money Ecosystem](#the-honest-money-ecosystem)
- [Tech stack](#tech-stack)
- [Project layout](#project-layout)
- [Running it locally](#running-it-locally)
- [Tests, audits and releases](#tests-audits-and-releases)
- [License](#license)

---

## What it is

NectarGIVE Wallet lives on the web. You add it to your home screen from Chrome on Android or Safari on iPhone. There's no app store and no download, and nothing about your money ever sits on our servers.

It does three things well:

| | |
|---|---|
| 🏪 **Pay at the register** | Scan a NectarPay store sticker or register QR. The wallet looks up the store and its wallet address, you type or confirm the amount, and you pay in **TSD** (Texas Stable Dollar). |
| 🎆 **Earn POP** | Every confirmed purchase at a NectarPay merchant earns **1 POP per $1**, rounded up, with fireworks when it lands. POP is a reward and not a currency to trade. |
| 💛 **Give while you shop** | If the store is in the Give program and you've picked a cause, one payment splits on the spot: **90% to the store, 8% to your cause, 2% to the Give program**. NectarPay still records the sale as paid in full. |

On top of that: tap-to-pay NFC cards, Face ID or fingerprint unlock, a merchant map, community events with door check-in, an in-app Help center, and three ways to get TSD into your own wallet.

> **Your keys, your money.** The 12-word recovery phrase is created on your device and encrypted with your password. It never reaches our servers. Reloading the page locks the wallet.

---

## The assets

| Token | Chain | What it's for |
|---|---|---|
| **TSD** · Texas Stable Dollar | TEXITcoin Omni layer | What you spend. A dollar-pegged token. |
| **POP** · Proof of Participation | TEXITcoin Omni layer | Rewards for buying from merchants and joining in. Not spendable. |
| **TXC** · TEXITcoin | TEXITcoin | The base coin. It pays the small network fees. |

TEXITcoin uses SLIP-44 coin type `696969'`; its sister network ISK uses `969696'`. Every Honest Money app derives from one seed on its own reserved branch, published at [honest.money/api](https://honest.money/api), so one wallet serves the whole ecosystem.

---

## How a store payment works

```mermaid
sequenceDiagram
    autonumber
    actor Shopper
    participant W as NectarGIVE Wallet (phone)
    participant S as Wallet server
    participant N as NectarPay
    participant C as TEXITcoin network

    Shopper->>W: Scan sticker / register QR
    W->>S: Look up this code
    S->>N: Signed partner lookup
    N-->>S: Store, wallet, Give status (signed)
    S-->>W: Verified store details
    Shopper->>W: Confirm amount + Face ID
    Note over W: Builds the payment on the device.<br/>Checks every output, the fee and change<br/>before signing anything.
    W->>C: Broadcast signed TSD payment
    W->>S: Report paid + claim POP
    S->>N: Confirm the sale
    N-->>S: Sale confirmed
    S->>C: Mint POP reward to shopper
    W-->>Shopper: 🎆 "+N POP earned"
```

Give payments go out as **one** Omni Send-To-Many transaction, so the three shares arrive together and nobody in between can change them. Cause wallets come fresh from NectarPay's **signed** list before every Give payment. Church addresses are never typed into the code or saved.

---

## Get TSD

| Route | How it works |
|---|---|
| 🏦 **Bank or stablecoin top-up** | The [TSD bridge](https://tsd.honest.money) turns USDC or a bank transfer into TSD delivered to a receiving-only address in your wallet. |
| 💳 **Card with Stripe** | Stripe's crypto onramp runs in its own window on a separate origin, and the TSD lands in your wallet. |
| 🤝 **Buy from a person** | [Seeds](https://seeds.honest.money) lists peer-to-peer TSD sellers; the wallet shows live USD offers and hands off with your address pre-filled. |

The wallet never holds the money in between. Each route lands TSD directly in keys only you control.

---

## Security model

This is a live wallet that handles real money, and every change goes through an independent security audit before it's published.

- **Non-custodial.** Keys are generated and encrypted on the device. Unlocked keys stay in memory only. Retired custodial code is kept read-only until old balances are reconciled.
- **Sign only what you meant.** Before signing, every transaction is checked against addresses the device owns, the outputs you intended, and local fee limits. Only TXC and TSD can be sent.
- **A fresh check for every payment.** Outgoing payments and spend-enabling card or Give changes need Face ID, fingerprint or your password, asked for right when you tap.
- **Face ID done right.** A WebAuthn passkey (PRF) wraps a second encrypted copy of the vault. We never store a password, and your biometric data never leaves your phone. If the passkey copy is missing or out of date, the wallet falls back to your password.
- **One custody exception, kept narrow.** NFC tap-to-pay cards use separate per-card "pocket" keys on their own derivation branch, encrypted at rest. Main-wallet keys are never exposed. Partner card calls are HMAC-signed.
- **Signed everything.** NectarPay lookups, cause lists, POP claims, Honest Money sign-in tickets and ecosystem wallet links are all signature-checked. Unknown sites fail closed.
- **Locked-down browser policy.** A strict Content-Security-Policy, no third-party tracking scripts on the wallet, Stripe isolated on its own origin, and the app can only be framed by itself and the Lovable editor.
- **No double-spending rewards.** Reward redemptions and QR use run inside database transactions, and door-scanner limits need admin approval.

Architecture rules and the reasons behind them live in [`AGENTS.md`](./AGENTS.md).

---

## The Honest Money Ecosystem

NectarGIVE is built inside the **[Honest Money Ecosystem](https://honest.money)** (HME): the networks, coins, wallets, games and tools built around one idea, that money should be honest and stay in the hands of the people who earn it. Mined, not minted. Open source, peer to peer, and forged in Texas.

### Three networks, one seed

| Coin | Network | What makes it tick |
|---|---|---|
| **TXC** · [TEXITcoin](https://texitcoin.org) | Layer 1 proof-of-work | Scrypt mining, 3-minute blocks, and an **Omni layer 2** that carries TSD, POP and other tokens. Open-source core, public mempool API, node spinner and pool. SLIP-44 `696969'`. [Build on TXC →](https://texitcoin.org/build) |
| **ISK** · [Iskander](https://iskandercoin.com) | Layer 1 proof-of-work | TEXITcoin's sister network: same tooling and address family, its own coin type `969696'`. |
| **ZCU** · [Zero Chill](https://zerochill.com) | EVM, proof-of-work | A go-ethereum fork secured by Scrypt **merged mining** (AuxPoW) with authenticated nodes. Chain ID `90031273`, RPC `node-zcu.honest.money`, explorer [mempool.zerochill.com](https://mempool.zerochill.com). Powers Proof of Play gaming. [Build on ZCU →](https://zerochill.com/build) |

### How this wallet plugs in

- 🔐 **Sign in with Honest Money.** One account across every ecosystem site, keyed by permanent member ID, with signed single-use tickets. Signing out here also ends the honest.money session.
- 🔗 **Ecosystem wallet links.** Trusted sites from honest.money's signed registry can ask for watch-only account keys; Seeds-style trading pockets live on their own reserved branches, never your savings.
- 📣 **Hub activity, referrals and mailing list.** Sign-ups report to the hub, affiliate links come from your own Honest Money profile, and the footer's "Stay in the loop" box joins the ecosystem newsletter.
- 🧭 **Branches, not collisions.** The wallet derives only the branches honest.money reserves for each app, so one 12-word phrase serves every Honest Money tool.

### The family of tools

| | |
|---|---|
| **[honest.money](https://honest.money)** | The hub: ecosystem sign-in, member dashboard, trusted-site registry, calendar and news, Honest Money LIVE, and the [integration guide](https://honest.money/api) |
| **[NectarPay](https://nectar-pay.com)** | Checkout for local merchants, store stickers and register QR codes, and the Give program's signed list of causes |
| **[Texas Stable Dollar](https://tsd.honest.money)** | The TSD bridge from bank transfers and stablecoins into TSD |
| **[Seeds](https://seeds.honest.money)** | Peer-to-peer trading and TSD sellers |
| **[mineTXC](https://minetxc.com)** | Mining enrollment and the mine |
| **[CryptoPOP](https://cryptopop.org)** | Community events, RSVPs and POP participation rewards |
| **[TEXITcoin explorer & mempool](https://mempool.texitcoin.org)** | Blocks, transactions, fees and a broadcast endpoint for TXC |
| **[Zero Chill](https://zerochill.com)** | Games, tournaments and the Proof of Play leaderboard on ZCU |

Want to build here? Start at [honest.money/api](https://honest.money/api) for sign-in, wallet links, hub events and the mailing list, [texitcoin.org/build](https://texitcoin.org/build) for TXC and Omni, and [zerochill.com/build](https://zerochill.com/build) for ZCU.

---

## Tech stack

| Layer | Choice |
|---|---|
| Framework | [TanStack Start](https://tanstack.com/start) v1 (React 19, SSR, server functions) on Vite 7 |
| Runtime | Cloudflare Workers (edge) |
| Styling | Tailwind CSS v4 with design tokens in `src/styles.css`, plus shadcn/ui |
| Backend | Lovable Cloud (Postgres with row-level security, auth, storage, scheduled jobs) |
| Crypto | `@noble/curves`, `@noble/hashes`, `@scure/bip32`/`bip39`, `bitcoinjs-lib`, plus Omni layer encoding |
| Install | Progressive Web App: manifest, service worker, offline page, home-screen install guidance |
| Tests | Vitest wallet safety suite, run on every push |

---

## Project layout

```text
src/
├── routes/                 Pages and API endpoints (file-based routing)
│   ├── index.tsx           Community home
│   ├── wallet.index.tsx    Wallet home
│   ├── my-pop.tsx          POP balance, history, ways to earn
│   ├── give.tsx            Pick a cause to support
│   ├── nfc*.tsx            Tap-to-pay cards
│   ├── merchants.tsx       Merchant map
│   ├── events*.tsx         Community events and RSVPs (read from give.nectar-pay.com's public events feed)
│   ├── help.tsx            Help center (shoppers, support, store owners)
│   ├── settings.tsx        Security, backup, Face ID, legal
│   ├── sso.tsx, logout.tsx Honest Money sign-in and sign-out
│   ├── terms / privacy / manifesto
│   └── api/public/         Partner webhooks: card pay, POP retry, Stripe, Telegram, release feed
├── lib/
│   ├── wallet/             On-device engine: vault, signing, scan parsing,
│   │                       transaction policy, passkeys, payment approval
│   ├── give/               Give split rule and signed cause list
│   ├── ecosystem/          Trusted-site registry, wallet links, trading pockets
│   ├── hme*.ts             Honest Money sign-in, hub events, affiliate links, mailing list
│   ├── seeds-*.ts          Seeds P2P offers and hand-off links
│   ├── nectarpay*.ts       Signed NectarPay proxy (stickers, QR lookup, claims)
│   ├── pop-claim.server.ts POP reward claims and minting
│   ├── nfc-card.server.ts  Card pocket keys and tap-to-pay
│   └── bridge/             Bank, USDC and Stripe top-ups, receiving-only TSD delivery
├── components/             UI, including wallet sheets, dialogs and the site footer
└── styles.css              Brand tokens (colors, fonts, effects)
drizzle/migrations/         Database schema history
docs/                       Living feature guide
```

---

## Running it locally

You'll need [Bun](https://bun.sh) (npm works too).

```sh
git clone <this-repository-url>
cd <repository-folder>
bun install
bun run dev          # http://localhost:8080
```

| Command | What it does |
|---|---|
| `bun run dev` | Start the dev server |
| `bun run build` | Production build for Cloudflare Workers |
| `bun run test` | Run the full wallet safety test suite |
| `bun run lint` | Lint the code |

### Configuration

The browser only gets publishable values, which come from `.env`. Private keys are stored as server secrets in Lovable Cloud and are **never** committed. The main ones, by name:

| Area | Secrets |
|---|---|
| TEXITcoin node and POP minting | `TXC_RPC_URL`, `TXC_RPC_USER`, `TXC_RPC_PASS`, `TXC_WIF`, `TXC_TOKEN_ID`, `TXC_TSD_TOKEN_ID` |
| NectarPay | `NECTARPAY_KEY` (this wallet's own key from NectarPay Admin → Give → Wallets; the former `NECTARPAY_PARTNER_KEY` is still read as a fallback), `NECTARPAY_PARTNER_ID` (the wallet partner UUID, not the HME site code), `NECTARPAY_REWARDS_SECRET` for separate merchant-dollar redemption |
| NFC cards | `CARD_KEY_ENC` |
| TSD bridge | `TSD_PARTNER_SECRET` |
| Stripe onramp | `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_ONRAMP_WEBHOOK_SECRET` (or `STRIPE_WEBHOOK_SECRET`) |
| Honest Money ecosystem | `HME_ECOSYSTEM` (per-site key: sign-in tickets, hub events, affiliate lookup, mailing list), `HME_SITE_CODE` (this site's stable site code; `np-give` if unset), `ECOSYSTEM_SITES_URL` |
| Maps, alerts, email | `GOOGLE_MAPS_SERVER_KEY`, `GOOGLE_MAPS_BROWSER_KEY` (the browser map key for this site's address; the built-in key is the fallback), `TELEGRAM_BOT_TOKEN` (the alerts bot's own token from BotFather; without it the Lovable gateway's `TELEGRAM_API_KEY` is used), `AWS_SES_*` |

The values above belong to each deployment. If you run your own copy, you need your own partner credentials from NectarPay and Honest Money, and your own keys for everything else; nothing in this repository grants access to the live service.

---

## Tests, audits and releases

```sh
bun run test
```

The suite covers what matters most: transaction signing policy, split-payment checks, scan parsing, passkey and Face ID crypto, payment approval, POP claim signing, NFC card auth, Honest Money tickets and mailing-list calls, rate limits and the TSD bridge protocol. The `Wallet safety tests` workflow runs it on every push and pull request.

The live wallet is at **https://wallet.give.nectar-pay.com**. Work lands on `main` as it is written, so `main` can be ahead of the live site. Every release gets a third-party security review before it goes live.

Found a security problem? Please report it privately to the maintainers rather than opening a public issue.

---

## Deploying

The wallet runs on our own server, not on Lovable or Cloudflare: a Docker compose project built by the [selfhost toolkit](https://github.com/blockchainmint1/selfhost) (`NITRO_PRESET=node-server`, plain Node behind the shared Caddy proxy). Nothing publishes on a push; after a release is approved and merged to `main`, the owner updates the server by hand:

```bash
cd ~/selfhost && bin/backup give-wallet && cd ~/src/give-wallet && git pull && cd ~/selfhost && bin/migrate give-wallet ~/src/give-wallet && bin/up give-wallet && sleep 30 && bin/status
```

That backs up the database, pulls `main`, applies any migration not yet applied (each file once, in journal order), rebuilds and swaps the web container, and prints the app's health. If a release reads new settings, `bin/secret give-wallet --scan ~/src/give-wallet` lists which names are set and `bin/secret give-wallet NAME` sets one. To roll back, check out the previous commit and run `bin/up give-wallet` again.

`bun.lock` must match `package.json` (the image builds with `--frozen-lockfile`), so run `bun install` after changing dependencies and commit the lockfile.

## License

[MIT](./LICENSE). Use it, learn from it, build on it.

---

<div align="center">

**Part of the [honest.money](https://honest.money) ecosystem** ·
[Terms](https://wallet.give.nectar-pay.com/terms) ·
[Privacy](https://wallet.give.nectar-pay.com/privacy) ·
[Manifesto](https://wallet.give.nectar-pay.com/manifesto)

[TEXITcoin](https://texitcoin.org) · [Iskander](https://iskandercoin.com) · [Zero Chill](https://zerochill.com) · [NectarPay](https://nectar-pay.com) · [Texas Stable Dollar](https://tsd.honest.money) · [Seeds](https://seeds.honest.money) · [mineTXC](https://minetxc.com) · [CryptoPOP](https://cryptopop.org)

<sub>Built with care for real communities. Never financial advice. POP is a reward and not an investment.</sub>

</div>
