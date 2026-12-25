# Pointing the Telegram bot at this server

The alerts bot has one webhook address registered with Telegram. It stays wherever it was last set
(for us, the old Lovable deployment) until it is set again, so after moving the wallet to a new host
the bot keeps answering from the old code and the old database. The symptom is the bot replying with
old wording and "didn't match a wallet" to a code the new wallet just made.

Run this on the server once, after `TELEGRAM_BOT_TOKEN` is set with `bin/secret give-wallet TELEGRAM_BOT_TOKEN`
and the app is up. It runs inside the web container, so the token never leaves it and is never printed;
the webhook secret is derived from the token exactly as `src/lib/nfc-card.server.ts` derives it.

```bash
cd ~/selfhost && docker compose --env-file apps/give-wallet/.env -f stack/compose.yml --profile web exec web node -e '
const t = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
if (!/^\d{5,15}:[A-Za-z0-9_-]{30,60}$/.test(t)) { console.log("TELEGRAM_BOT_TOKEN is not set in this container (or not a BotFather token)"); process.exit(1); }
const secret = require("crypto").createHash("sha256").update("telegram-webhook:" + t).digest("base64url");
const url = "https://wallet.give.nectar-pay.com/api/public/telegram/webhook";
(async () => {
  const call = (m, body) => fetch(`https://api.telegram.org/bot${t}/${m}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(r => r.json());
  console.log("setWebhook:", JSON.stringify(await call("setWebhook", { url, secret_token: secret, allowed_updates: ["message", "callback_query"], drop_pending_updates: true })));
  const info = await call("getWebhookInfo", {});
  console.log("now registered at:", info.result && info.result.url, "| pending:", info.result && info.result.pending_update_count, "| last error:", (info.result && info.result.last_error_message) || "none");
})();
'
```

Expected: `setWebhook: {"ok":true,"result":true,"description":"Webhook was set"}` and `now registered at:` the wallet's own address.
Then in the wallet open Tap to Pay, make a new code under Telegram alerts, and open the bot from there.

The same applies to the CryptoPOP wallet's bot after its move: run it against the pop app with the pop wallet's address.
