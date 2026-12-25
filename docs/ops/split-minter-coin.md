# Splitting the POP minter's coin

NectarGIVE and CryptoPOP both send POP grants from the same minter key, and every grant spends one
TXC coin and leaves one change coin. With a single coin at the address, whichever wallet mints second
finds nothing spendable until the first mint confirms, logs `issuer has no UTXOs`, and is retried.
Several coins let concurrent mints pick different ones.

`scripts/split-minter-coin.ts` builds one plain TXC transaction that spends the address's coins back
to itself as N equal coins. It carries no Omni payload, so the POP balance, which belongs to the
address, does not move. Minter address: `TbMELaDs18ANkWuF21iCWt7xYdmWx7GS9S`.

## 1. Plan (no key, public data only)

From any checkout:

```bash
bun scripts/split-minter-coin.ts --issuer TbMELaDs18ANkWuF21iCWt7xYdmWx7GS9S --parts 5
```

It prints the coins it would spend, the coins it would make, the fee, and an **approval code** that
stands for exactly that plan. Read the plan. Unconfirmed coins are left out unless
`--allow-unconfirmed` is given.

## 2. Pick the moment

The split spends every confirmed coin at the address. A grant that one of the wallets builds in the
same seconds can lose the coin race, and the two cases recover differently:

- A grant that finds **no coin before broadcast** (`issuer has no UTXOs`) is re-sent by Give's
  ten-minute retry job and pop's hourly one. No action.
- A grant that is **refused at broadcast** (`broadcast failed: ... txn-mempool-conflict`) is recorded
  as a broadcast failure and is **never re-sent automatically** by either wallet, by design, because
  the server cannot be sure it did not go out. A person has to look at it (step 4).

So run the split when no one is paying at a store, and do not run pop's and Give's operations at the
same time. Only one split at a time: a second one would spend the same coins and be refused.

## 3. Send (on the server; the key stays in a throwaway container)

On `hme_wallets`, after `git -C ~/src/give-wallet pull`. The minter key and node settings are read
from the toolkit's secret files, mounted read-only into a one-off Bun container; they are not passed
on a command line and the script never prints them. Put the approval code from step 1 after
`--approve`.

```bash
touch ~/selfhost/shared.env && cd ~/src/give-wallet && docker run --rm -v "$PWD":/app -v ~/selfhost/apps/give-wallet/app.env:/secrets/app.env:ro -v ~/selfhost/shared.env:/secrets/shared.env:ro -w /app oven/bun:1 sh -c 'set -a; . /secrets/shared.env; . /secrets/app.env; set +a; bun install --frozen-lockfile >/dev/null && bun scripts/split-minter-coin.ts --issuer TbMELaDs18ANkWuF21iCWt7xYdmWx7GS9S --parts 5 --send --approve CODE'
```

What the script enforces in send mode, each one stopping the run with nothing sent:

- every coin needs positive confirmation from both sources: the explorer must call it confirmed and
  the node must report it unspent with one or more confirmations; a coin the node says is spent, or
  with zero or unknown depth, is left out; a node that cannot be asked, or a node and explorer that
  disagree on depth or value, stops the run (`--without-node` drops the node side and uses the
  explorer's confirmed flag only; do not use it unless the node is down and you accept that);
- the live plan must have the **same approval code** you passed, otherwise the coins changed since you
  planned: read the new plan it prints and decide again;
- the key must derive to `--issuer`;
- the signed transaction, read back from its own bytes, must spend exactly the planned coins, pay
  exactly the planned amounts to the issuer and nothing else, with the fee computed from the previous
  outputs equal to the planned fee.

It then prints the transaction id **before** sending. `--no-broadcast` stops there and prints the raw
transaction instead of sending it.

## 4. Read the outcome, and reconcile before anything else

- `Sent.` or `The network already held this exact transaction`, with an explorer link: **submitted**.
  Go to step 5; the coins are not declared usable yet.
- `The network refused the transaction`: nothing went out. Only recognizable rejection evidence is
  reported this way: the node's verification error codes (-22, -25, -26) or its reject reasons such
  as `txn-mempool-conflict` or `bad-txns-inputs-missingorspent`, directly or forwarded by the explorer.
  A generic error, an empty error or a plain "Bad Request" is **not** treated as a refusal; it lands
  in the unconfirmed case below. Usually a coin was spent meanwhile; plan again.
- **`No answer from the network` or `answered with id ... not the built ...`** (exit code 3): the
  transaction may or may not be in the network. A timeout, a rate limit, a server error, an empty or
  unreadable reply all land here on purpose. Reconcile the printed id with the **submitting node**
  and the explorer:

  ```bash
  cd ~/selfhost && docker compose --env-file apps/give-wallet/.env -f stack/compose.yml --profile web exec web node -e '
  const id = process.argv[1]; const url = (process.env.TXC_RPC_URL || process.env.TXC_RPC_ADDRESS || "").replace(/^(?!http)/, "https://");
  const auth = "Basic " + Buffer.from(process.env.TXC_RPC_USER + ":" + (process.env.TXC_RPC_PASS || process.env.TXC_RPC_PASSWORD)).toString("base64");
  const rpc = async (m, p) => { const r = await fetch(url, { method: "POST", headers: { "content-type": "text/plain", authorization: auth }, body: JSON.stringify({ jsonrpc: "1.0", id: "rec", method: m, params: p }) }); return (await r.json()); };
  (async () => {
    const t = await rpc("getrawtransaction", [id, 1]);
    if (t.result) { console.log("node HAS", id, "confirmations:", t.result.confirmations ?? 0); for (const i of t.result.vin) { const o = await rpc("gettxout", [i.txid, i.vout, true]); console.log("  input", i.txid + ":" + i.vout, o.result ? "still unspent at node (!)" : "spent"); } }
    else console.log("node does NOT have", id, "-", t.error && t.error.message);
  })();' ID
  ```

  Also look at `https://mempool.texitcoin.org/tx/<id>`. Then:
  - node has it: the split went out; continue with step 5.
  - node does not have it **and** every planned input is still unspent at the node (`gettxout` on
    each returns an output; use the same command with the input ids): the split did not go out and
    the coins are intact; you may plan again.
  - anything else (node unreachable, inputs spent by something the node does not show, explorer and
    node disagree): **manual review before any new split**. Absence from the explorer for a while
    does not settle it on its own. Do not run the split again until a person has resolved it: a
    second split on top of an unseen first one would split the new coins again and pay another fee.
- If the run was interrupted after "Sending.", treat it as unconfirmed, same as above.

## 5. Readiness: when both wallets can actually use the new coins

Submission is not readiness. Both wallets pick coins the same way: the explorer's list for the
address, each coin checked against the node. Declare the coins usable only when both sources show
them:

```bash
curl -s https://mempool.texitcoin.org/api/address/TbMELaDs18ANkWuF21iCWt7xYdmWx7GS9S/utxo | python3 -c 'import json,sys; [print(u["txid"][:16], u["vout"], u["value"], "confirmed" if u["status"]["confirmed"] else "unconfirmed") for u in json.load(sys.stdin)]'
```

Expect the N new outputs of the split id, all `confirmed` (wait for a block if they are not). Then the
node, for each new output (vout 0 to N-1 of the split id):

```bash
cd ~/selfhost && docker compose --env-file apps/give-wallet/.env -f stack/compose.yml --profile web exec web node -e '
const [id, n] = [process.argv[1], Number(process.argv[2])]; const url = (process.env.TXC_RPC_URL || process.env.TXC_RPC_ADDRESS || "").replace(/^(?!http)/, "https://");
const auth = "Basic " + Buffer.from(process.env.TXC_RPC_USER + ":" + (process.env.TXC_RPC_PASS || process.env.TXC_RPC_PASSWORD)).toString("base64");
(async () => { for (let v = 0; v < n; v++) { const r = await fetch(url, { method: "POST", headers: { "content-type": "text/plain", authorization: auth }, body: JSON.stringify({ jsonrpc: "1.0", id: "r", method: "gettxout", params: [id, v, true] }) }); const j = await r.json(); console.log(id.slice(0, 16) + ":" + v, j.result ? "unspent, " + (j.result.confirmations ?? 0) + " confirmations" : "NOT at node"); } })();' ID 5
```

Only when the explorer lists them confirmed **and** the node reports each one unspent with one or
more confirmations are the coins ready for both wallets (pop uses the same explorer and, if its node
settings differ, run the node check from the `cryptopop` app as well). Until then grants from either
wallet may still log `issuer has no UTXOs` and be retried.

Then check for grants that lost a coin race during the operation, in both wallets:

```bash
cd ~/selfhost && for app in give-wallet cryptopop; do echo "== $app"; docker compose --env-file apps/$app/.env -f stack/compose.yml exec -T db psql -U supabase_admin -d postgres -Atc "select id, status, left(coalesce(error,''),60), created_at from pop_awards where created_at > now() - interval '1 hour' and status <> 'sent' order by created_at"; done
```

Rows with `issuer has no UTXOs` clear by themselves once the coins are ready. A row with
`broadcast failed` needs a person: check whether its grant is on the explorer, and if it is not, the
developer of that wallet re-queues it. The shopper's POP is not lost either way; it is late.

What the retry code re-sends on its own is only what `neverLeftServer` in
`src/lib/email-wallet.server.ts` lists: "not configured", "issuer has no UTXOs" and "insufficient
TXC funds". Nothing else is promised here.
