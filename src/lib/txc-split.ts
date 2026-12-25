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

// ---------- approval, reconciliation and broadcast reading (pure) ----------

/**
 * A short code for exactly this plan: the coins it spends, the coins it makes,
 * the fee and the address. Plan mode prints it; send mode requires it and stops
 * when the live plan no longer produces the same code (the coins changed).
 */
export async function planCode(plan: SplitPlan, address: string): Promise<string> {
  const text = [
    address,
    ...plan.inputs.map((c) => `${c.txid.toLowerCase()}:${c.vout}:${c.value}`),
    "->",
    ...plan.outputs.map(String),
    `fee:${plan.fee}`,
  ].join("|");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest).slice(0, 6), (b) => b.toString(16).padStart(2, "0")).join("");
}

export type DecodedTx = {
  inputs: Array<{ txid: string; vout: number }>;
  outputs: Array<{ address: string | null; value: number }>;
};

/**
 * Does the signed transaction do exactly what the approved plan says? Checked
 * from the transaction's own inputs and serialized outputs, with the fee taken
 * from the referenced previous outputs, never from the plan's numbers.
 */
export function reconcileSplit(opts: {
  plan: SplitPlan;
  address: string;
  tx: DecodedTx;
  /** Value of each referenced previous output, keyed "txid:vout", read from the previous transactions. */
  prevValues: Map<string, number>;
}): { ok: true; fee: number } | { ok: false; reason: string } {
  const { plan, address, tx } = opts;
  const no = (reason: string) => ({ ok: false as const, reason });
  const key = (c: { txid: string; vout: number }) => `${c.txid.toLowerCase()}:${c.vout}`;
  const planned = new Set(plan.inputs.map(key));
  const actual = tx.inputs.map(key);
  if (actual.length !== plan.inputs.length) return no(`spends ${actual.length} coin(s), the plan has ${plan.inputs.length}`);
  if (new Set(actual).size !== actual.length) return no("spends the same coin twice");
  for (const k of actual) if (!planned.has(k)) return no(`spends ${k}, which is not in the plan`);
  if (tx.outputs.length !== plan.outputs.length) return no(`makes ${tx.outputs.length} coin(s), the plan has ${plan.outputs.length}`);
  for (let i = 0; i < tx.outputs.length; i++) {
    const o = tx.outputs[i];
    if (o.address !== address) return no(`output #${i + 1} pays ${o.address ?? "an unreadable script"}, not ${address}`);
    if (o.value !== plan.outputs[i]) return no(`output #${i + 1} is ${o.value} sats, the plan says ${plan.outputs[i]}`);
  }
  let inSats = 0;
  for (const k of actual) {
    const v = opts.prevValues.get(k);
    if (v === undefined) return no(`no previous output value known for ${k}`);
    inSats += v;
  }
  const fee = inSats - tx.outputs.reduce((s, o) => s + o.value, 0);
  if (fee !== plan.fee) return no(`fee is ${fee} sats, the plan says ${plan.fee}`);
  return { ok: true, fee };
}

export type BroadcastReply = { kind: "id"; id: string } | { kind: "refused"; reason: string } | { kind: "lost"; reason: string };

/**
 * What to tell the operator after a broadcast. Only an exact echo of the local
 * id is "sent". A refusal is final (nothing is in the network). A lost reply or
 * a different id means the transaction may be in the network: unconfirmed, and
 * the operator must look the local id up before trying anything again.
 */
export function readBroadcast(localId: string, reply: BroadcastReply): { status: "sent" } | { status: "refused"; message: string } | { status: "unconfirmed"; message: string } {
  if (reply.kind === "refused") return { status: "refused", message: `The network refused the transaction (${reply.reason}). Nothing was sent.` };
  if (reply.kind === "lost") return { status: "unconfirmed", message: `No answer from the network (${reply.reason}). The transaction may still have gone through: look up ${localId} on the explorer before doing anything else. Do not run the split again until that id is confirmed absent.` };
  if (reply.id.toLowerCase() === localId.toLowerCase()) return { status: "sent" };
  return { status: "unconfirmed", message: `The network answered with id ${reply.id}, not the built ${localId}. Treat the split as unconfirmed: look up both ids on the explorer before doing anything else.` };
}
