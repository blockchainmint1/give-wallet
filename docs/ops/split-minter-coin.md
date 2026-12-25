# Splitting the POP minter's coin

NectarGIVE and CryptoPOP both send POP grants from the same minter key, and every grant spends one
TXC coin and leaves one change coin. With a single coin at the address, whichever wallet mints second
finds nothing spendable until the first mint confirms, logs `issuer has no UTXOs`, and waits for the
retry. Several coins let concurrent mints pick different ones.

`scripts/split-minter-coin.ts` builds one plain TXC transaction that spends the address's coins back
to itself as N equal coins. It carries no Omni payload, so the POP balance, which belongs to the
address, does not move. Minter address: `TbMELaDs18ANkWuF21iCWt7xYdmWx7GS9S`.

## Plan first (no key, public data only)

From any checkout:

```bash
bun scripts/split-minter-coin.ts --issuer TbMELaDs18ANkWuF21iCWt7xYdmWx7GS9S --parts 5
```

It prints the coins it would spend, the coins it would make and the fee. Unconfirmed coins are left
out unless `--allow-unconfirmed` is given.

## Send (on the server, key stays in a throwaway container)

On `hme_wallets`, after `git -C ~/src/give-wallet pull`. The minter key and node settings are read
from the toolkit's secret files, mounted read-only into a one-off Bun container; they are not passed
on a command line and the script never prints them. It refuses to sign unless the key derives to
`--issuer`, and refuses to send if the built transaction differs from the plan it printed.

```bash
touch ~/selfhost/shared.env && cd ~/src/give-wallet && docker run --rm -v "$PWD":/app -v ~/selfhost/apps/give-wallet/app.env:/secrets/app.env:ro -v ~/selfhost/shared.env:/secrets/shared.env:ro -w /app oven/bun:1 sh -c 'set -a; . /secrets/shared.env; . /secrets/app.env; set +a; bun install --frozen-lockfile >/dev/null && bun scripts/split-minter-coin.ts --issuer TbMELaDs18ANkWuF21iCWt7xYdmWx7GS9S --parts 5 --send'
```

Add `--no-broadcast` to sign and print the raw transaction without sending it. The run leaves a
`node_modules` folder in the checkout; it is ignored by git and by the image build.

Pick a quiet moment: a grant minted while the split is unconfirmed is fine (it spends the split's
unconfirmed output), but a grant built in the same second as the split can lose a coin race and is
simply retried by the ten-minute job.

Afterwards both wallets see the new coins on the next mint; nothing needs restarting.
