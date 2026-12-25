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

- the node must answer for every coin, and a coin the node says is spent is left out (`--without-node`
  drops this and uses the explorer only; do not use it unless the node is down and you accept that);
- the live plan must have the **same approval code** you passed, otherwise the coins changed since you
  planned: read the new plan it prints and decide again;
- the key must derive to `--issuer`;
- the signed transaction, read back from its own bytes, must spend exactly the planned coins, pay
  exactly the planned amounts to the issuer and nothing else, with the fee computed from the previous
  outputs equal to the planned fee.

It then prints the transaction id **before** sending. `--no-broadcast` stops there and prints the raw
transaction instead of sending it.

## 4. Read the outcome

- `Sent.` with an explorer link: done. Both wallets use the new coins from their next mint onwards;
  nothing restarts.
- `The network refused the transaction`: nothing went out. Usually a coin was spent meanwhile; plan
  again.
- **`No answer from the network` or `answered with id ... not the built ...`**: the transaction may be
  in the network. Look the printed id up at `https://mempool.texitcoin.org/tx/<id>` and wait for it to
  appear or to be absent for a few minutes. **Do not run the split again until that id is settled**:
  a second split on top of an unseen first one would split the new coins again and pay another fee.
- If the run was interrupted after "Sending.", treat it the same way.

Then check for grants that lost a coin race during the operation, in both wallets:

```bash
cd ~/selfhost && for app in give-wallet cryptopop; do echo "== $app"; docker compose --env-file apps/$app/.env -f stack/compose.yml exec -T db psql -U supabase_admin -d postgres -Atc "select id, status, left(coalesce(error,''),60), created_at from pop_awards where created_at > now() - interval '1 hour' and status <> 'sent' order by created_at"; done
```

Rows with `issuer has no UTXOs` will clear by themselves. A row with `broadcast failed` needs a
person: check whether its grant is on the explorer, and if it is not, the developer of that wallet
re-queues it. The shopper's POP is not lost either way; it is late.

The runbook claims about automatic recovery are limited to what the retry code does
(`src/lib/email-wallet.server.ts`, `neverLeftServer`): only "not configured", "issuer has no UTXOs"
and "insufficient TXC funds" are ever re-sent.
