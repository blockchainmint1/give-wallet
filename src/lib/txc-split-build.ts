// Building and reading the split transaction with bitcoinjs, kept out of the
// script so the whole path can be exercised offline with a throwaway key.
import * as bitcoin from "bitcoinjs-lib";
import type { DecodedTx, SplitPlan } from "./txc-split";

export type SplitSigner = { publicKey: Uint8Array; sign: (hash: Uint8Array) => Uint8Array };

/** One transaction spending the plan's coins to `address` as the plan's outputs, signed. */
export function buildSplitTx(opts: {
  plan: SplitPlan;
  address: string;
  network: bitcoin.Network;
  /** Raw hex of every previous transaction, keyed by txid. */
  prevHex: Map<string, string>;
  signer: SplitSigner;
}): bitcoin.Transaction {
  const psbt = new bitcoin.Psbt({ network: opts.network });
  for (const c of opts.plan.inputs) {
    const hex = opts.prevHex.get(c.txid.toLowerCase());
    if (!hex) throw new Error(`previous transaction ${c.txid} not available`);
    psbt.addInput({ hash: c.txid, index: c.vout, nonWitnessUtxo: Buffer.from(hex, "hex") });
  }
  for (const v of opts.plan.outputs) psbt.addOutput({ address: opts.address, value: BigInt(v) });
  const signer: bitcoin.Signer = { publicKey: Buffer.from(opts.signer.publicKey), sign: (hash: Buffer) => Buffer.from(opts.signer.sign(hash)) };
  for (let i = 0; i < opts.plan.inputs.length; i++) psbt.signInput(i, signer);
  psbt.finalizeAllInputs();
  return psbt.extractTransaction();
}

/** The transaction as it will be seen by the network: inputs by outpoint, outputs by address and amount. */
export function decodeTx(tx: bitcoin.Transaction, network: bitcoin.Network): DecodedTx {
  return {
    inputs: tx.ins.map((i) => ({ txid: Buffer.from(i.hash).reverse().toString("hex"), vout: i.index })),
    outputs: tx.outs.map((o) => {
      let address: string | null = null;
      try { address = bitcoin.address.fromOutputScript(Buffer.from(o.script), network); } catch { address = null; }
      return { address, value: Number(o.value) };
    }),
  };
}

/** Values of the referenced previous outputs, read from the previous transactions themselves. */
export function prevOutputValues(tx: bitcoin.Transaction, prevHex: Map<string, string>): Map<string, number> {
  const out = new Map<string, number>();
  for (const i of tx.ins) {
    const txid = Buffer.from(i.hash).reverse().toString("hex");
    const hex = prevHex.get(txid);
    if (!hex) continue;
    const prev = bitcoin.Transaction.fromHex(hex);
    const o = prev.outs[i.index];
    if (o) out.set(`${txid}:${i.index}`, Number(o.value));
  }
  return out;
}
