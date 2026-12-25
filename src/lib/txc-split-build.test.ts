// The whole signing path, offline: a throwaway key, a made-up previous
// transaction paying it, the plan, the build, and the read-back reconciliation.
import { describe, expect, it } from "vitest";
import * as bitcoin from "bitcoinjs-lib";
import { ECPairFactory } from "ecpair";
import * as ecc from "@bitcoinerlab/secp256k1";
import { planSplit, reconcileSplit } from "./txc-split";
import { buildSplitTx, decodeTx, prevOutputValues } from "./txc-split-build";

bitcoin.initEccLib(ecc);
const ECPair = ECPairFactory(ecc);
const network: bitcoin.Network = { messagePrefix: "\x19Texitcoin Signed Message:\n", bech32: "txc", bip32: { public: 0x0488b21e, private: 0x0488ade4 }, pubKeyHash: 0x42, scriptHash: 0x32, wif: 0xc1 };

function fixture(value = 9_997_656_270) {
  const key = ECPair.fromPrivateKey(Buffer.alloc(32, 7), { network });
  const address = bitcoin.payments.p2pkh({ pubkey: Buffer.from(key.publicKey), network }).address!;
  const prev = new bitcoin.Transaction();
  prev.addInput(Buffer.alloc(32, 1), 0);
  prev.addOutput(bitcoin.address.toOutputScript("TiWTfUnX2ir14AiSqD98gvyp7pUMCqVoeR", network), 123n);
  prev.addOutput(bitcoin.address.toOutputScript("TiWTfUnX2ir14AiSqD98gvyp7pUMCqVoeR", network), 456n);
  prev.addOutput(bitcoin.address.toOutputScript(address, network), BigInt(value)); // vout 2, like the real coin
  const txid = prev.getId();
  const prevHex = new Map([[txid, prev.toHex()]]);
  const signer = { publicKey: key.publicKey, sign: (h: Uint8Array) => key.sign(h) };
  return { key, address, txid, prevHex, signer };
}

describe("building the split and reading it back", () => {
  it("a built transaction reconciles with its plan, and its real size is within the planned size", () => {
    const f = fixture();
    const plan = planSplit({ coins: [{ txid: f.txid, vout: 2, value: 9_997_656_270, confirmed: true }], parts: 5 });
    const tx = buildSplitTx({ plan, address: f.address, network, prevHex: f.prevHex, signer: f.signer });
    const decoded = decodeTx(tx, network);
    expect(decoded.inputs).toEqual([{ txid: f.txid, vout: 2 }]);
    expect(decoded.outputs.map((o) => o.address)).toEqual(Array(5).fill(f.address));
    expect(decoded.outputs.map((o) => o.value)).toEqual(plan.outputs);
    expect(prevOutputValues(tx, f.prevHex).get(`${f.txid}:2`)).toBe(9_997_656_270);
    expect(reconcileSplit({ plan, address: f.address, tx: decoded, prevValues: prevOutputValues(tx, f.prevHex) })).toEqual({ ok: true, fee: plan.fee });
    expect(tx.virtualSize()).toBeLessThanOrEqual(plan.vsize); // the fee rate paid is at least the planned one
    expect(tx.virtualSize()).toBeGreaterThan(plan.vsize - 20);
  });

  it("the read-back catches a transaction built from a tampered plan", () => {
    const f = fixture();
    const plan = planSplit({ coins: [{ txid: f.txid, vout: 2, value: 9_997_656_270, confirmed: true }], parts: 3 });
    const tampered = { ...plan, outputs: [...plan.outputs] };
    tampered.outputs[0] -= 50_000; // 50,000 sats would silently become extra fee
    const tx = buildSplitTx({ plan: tampered, address: f.address, network, prevHex: f.prevHex, signer: f.signer });
    const r = reconcileSplit({ plan, address: f.address, tx: decodeTx(tx, network), prevValues: prevOutputValues(tx, f.prevHex) });
    expect(r).toMatchObject({ ok: false, reason: expect.stringContaining("output #1 is") });
  });

  it("the read-back catches an output sent to another address", () => {
    const f = fixture();
    const plan = planSplit({ coins: [{ txid: f.txid, vout: 2, value: 9_997_656_270, confirmed: true }], parts: 2 });
    const tx = buildSplitTx({ plan, address: "TiWTfUnX2ir14AiSqD98gvyp7pUMCqVoeR", network, prevHex: f.prevHex, signer: f.signer });
    const r = reconcileSplit({ plan, address: f.address, tx: decodeTx(tx, network), prevValues: prevOutputValues(tx, f.prevHex) });
    expect(r).toMatchObject({ ok: false, reason: expect.stringContaining("pays TiWTfUnX2ir14AiSqD98gvyp7pUMCqVoeR") });
  });

  it("refuses to build when a previous transaction is missing", () => {
    const f = fixture();
    const plan = planSplit({ coins: [{ txid: f.txid, vout: 2, value: 9_997_656_270, confirmed: true }], parts: 2 });
    expect(() => buildSplitTx({ plan, address: f.address, network, prevHex: new Map(), signer: f.signer })).toThrow("not available");
  });
});
