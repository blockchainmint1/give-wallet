// Planning a "split": one transaction that spends the minter's coins back to
// the minter as several equal coins. POP grants and the pop wallet's grants are
// sent from the same key, and each grant spends one coin; with a single coin,
// whoever mints second has to wait for the first mint's change to confirm. A
// handful of coins lets concurrent mints pick different ones.
//
// No Omni payload is attached: the POP balance belongs to the address and is
// untouched by a plain TXC transaction.

export type SplitCoin = { txid: string; vout: number; value: number; confirmed?: boolean };

export type SplitPlan = {
  inputs: SplitCoin[];
  /** Each output value in sats; all equal except the last, which takes the remainder. */
  outputs: number[];
  fee: number;
  vsize: number;
  inputSats: number;
};

export const SPLIT_DUST_SATS = 10_000;
export const SPLIT_FEE_SATS_PER_VBYTE = 10; // same floor the mints use
/** A coin must at least cover a few grants' fees, or splitting it is pointless. */
export const SPLIT_MIN_PART_SATS = 1_000_000; // 0.01 TXC

export function splitVsize(inputs: number, outputs: number): number {
  return 10 + 148 * inputs + 34 * outputs;
}

/**
 * The plan, or an Error saying why none is possible. Pure: no network, no keys.
 * Confirmed coins come first; unconfirmed ones are used only when `allowUnconfirmed`.
 */
export function planSplit(opts: {
  coins: SplitCoin[];
  parts: number;
  allowUnconfirmed?: boolean;
  feeRate?: number;
  minPart?: number;
}): SplitPlan {
  const { parts } = opts;
  if (!Number.isInteger(parts) || parts < 2 || parts > 50) throw new Error("parts must be a whole number from 2 to 50");
  const feeRate = opts.feeRate ?? SPLIT_FEE_SATS_PER_VBYTE;
  const minPart = opts.minPart ?? SPLIT_MIN_PART_SATS;
  const inputs = opts.coins
    .filter((c) => opts.allowUnconfirmed || c.confirmed !== false)
    .filter((c) => Number.isInteger(c.value) && c.value > 0 && c.vout >= 0 && /^[0-9a-f]{64}$/i.test(c.txid))
    .sort((a, b) => b.value - a.value);
  if (inputs.length === 0) throw new Error("no spendable coins" + (opts.coins.length ? " (only unconfirmed ones; pass --allow-unconfirmed to use them)" : ""));
  const inputSats = inputs.reduce((s, c) => s + c.value, 0);
  const vsize = splitVsize(inputs.length, parts);
  const fee = vsize * feeRate;
  const available = inputSats - fee;
  const each = Math.floor(available / parts);
  if (each < Math.max(minPart, SPLIT_DUST_SATS)) {
    throw new Error(`${parts} parts of ${inputSats} sats after a ${fee} sat fee would be ${each} sats each; the minimum is ${Math.max(minPart, SPLIT_DUST_SATS)}`);
  }
  const outputs = Array.from({ length: parts }, () => each);
  outputs[parts - 1] += available - each * parts; // remainder, so nothing is left over as an extra fee
  return { inputs, outputs, fee, vsize, inputSats };
}

/** What the plan does, for a person to read before sending. */
export function describeSplit(plan: SplitPlan, address: string): string {
  const txc = (s: number) => (s / 1e8).toFixed(8).replace(/0+$/, "").replace(/\.$/, "");
  const lines = [
    `Spends ${plan.inputs.length} coin(s) of ${address}, ${txc(plan.inputSats)} TXC in all:`,
    ...plan.inputs.map((c) => `  ${c.txid}:${c.vout}  ${txc(c.value)} TXC${c.confirmed === false ? "  (unconfirmed)" : ""}`),
    `Makes ${plan.outputs.length} coins back to the same address:`,
    ...plan.outputs.map((v, i) => `  #${i + 1}  ${txc(v)} TXC`),
    `Fee ${txc(plan.fee)} TXC (${plan.vsize} vbytes at ${plan.fee / plan.vsize} sat/vB). No POP moves.`,
  ];
  return lines.join("\n");
}
