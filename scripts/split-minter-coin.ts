// Split the POP minter's coins into several, so Give and pop can mint at the
// same time without waiting on each other's change. Plain TXC self-send: no
// Omni payload, the POP balance stays where it is.
//
//   bun scripts/split-minter-coin.ts --issuer <address> [--parts 5]            plan only, no key needed
//   bun scripts/split-minter-coin.ts --issuer <address> [--parts 5] --send     sign with MINTER_WIF and broadcast
//   ... --send --no-broadcast                                                   sign and print the raw transaction only
//
// --send reads MINTER_WIF (or TXC_WIF) from the environment, refuses unless the
// key derives to --issuer, and never prints the key. Node settings (TXC_RPC_URL
// or TXC_RPC_ADDRESS, TXC_RPC_USER, TXC_RPC_PASS or TXC_RPC_PASSWORD) are used
// to check coins against the mempool and to broadcast; without them the public
// explorer is used for both.
import * as bitcoin from "bitcoinjs-lib";
import { ECPairFactory } from "ecpair";
import * as ecc from "@bitcoinerlab/secp256k1";
import bs58check from "bs58check";
import { planSplit, describeSplit, type SplitCoin } from "../src/lib/txc-split";

bitcoin.initEccLib(ecc);
const ECPair = ECPairFactory(ecc);
const MEMPOOL_BASE = "https://mempool.texitcoin.org/api";
const TXC_NETWORK: bitcoin.Network = {
  messagePrefix: "\x19Texitcoin Signed Message:\n",
  bech32: "txc",
  bip32: { public: 0x0488b21e, private: 0x0488ade4 },
  pubKeyHash: 0x42,
  scriptHash: 0x32,
  wif: 0xc1,
};

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const flag = (name: string) => process.argv.includes(name);

const issuer = arg("--issuer");
const parts = Number(arg("--parts") ?? "5");
const send = flag("--send");
const hold = flag("--no-broadcast"); // sign and show the transaction, send nothing
const allowUnconfirmed = flag("--allow-unconfirmed");
if (!issuer || !/^T[1-9A-HJ-NP-Za-km-z]{25,40}$/.test(issuer)) {
  console.error("usage: --issuer <TXC address of the minter> [--parts N] [--allow-unconfirmed] [--send]");
  process.exit(2);
}

function rpcTarget(): { url: string; auth: string } | null {
  const raw = process.env.TXC_RPC_URL ?? process.env.TXC_RPC_ADDRESS;
  const user = process.env.TXC_RPC_USER;
  const pass = process.env.TXC_RPC_PASS ?? process.env.TXC_RPC_PASSWORD;
  if (!raw || !user || !pass) return null;
  return { url: raw.startsWith("http") ? raw : `https://${raw}`, auth: "Basic " + Buffer.from(`${user}:${pass}`).toString("base64") };
}
async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const t = rpcTarget();
  if (!t) throw new Error("node not configured");
  const res = await fetch(t.url, { method: "POST", headers: { "content-type": "text/plain", authorization: t.auth }, body: JSON.stringify({ jsonrpc: "1.0", id: "split", method, params }), signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`rpc ${method} http ${res.status}`);
  const j = (await res.json()) as { result: T; error: { message: string } | null };
  if (j.error) throw new Error(`rpc ${method}: ${j.error.message}`);
  return j.result;
}

async function coinsOf(addr: string): Promise<SplitCoin[]> {
  const res = await fetch(`${MEMPOOL_BASE}/address/${addr}/utxo`);
  if (!res.ok) throw new Error(`explorer utxo list http ${res.status}`);
  const raw = (await res.json()) as Array<{ txid: string; vout: number; value: number; status: { confirmed: boolean } }>;
  const coins: SplitCoin[] = [];
  for (const u of raw) {
    // A coin the node already saw spent (by a mint still in the mempool) is left out.
    if (rpcTarget()) {
      try {
        const out = await rpc<unknown>("gettxout", [u.txid, u.vout, true]);
        if (out === null || out === undefined) { console.log(`skipping ${u.txid}:${u.vout}: the node says it is already spent`); continue; }
      } catch { /* node unreachable: keep the coin and let broadcast decide */ }
    }
    coins.push({ txid: u.txid, vout: u.vout, value: u.value, confirmed: u.status.confirmed });
  }
  return coins;
}

async function txHex(txid: string): Promise<string> {
  const res = await fetch(`${MEMPOOL_BASE}/tx/${txid}/hex`);
  if (res.ok) { const hex = (await res.text()).trim(); if (/^[0-9a-fA-F]+$/.test(hex)) return hex; }
  return rpc<string>("getrawtransaction", [txid]);
}

async function broadcast(rawHex: string): Promise<string> {
  if (rpcTarget()) return rpc<string>("sendrawtransaction", [rawHex]);
  const res = await fetch(`${MEMPOOL_BASE}/tx`, { method: "POST", headers: { "content-type": "text/plain" }, body: rawHex });
  const text = (await res.text()).trim();
  if (!res.ok || !/^[0-9a-f]{64}$/.test(text)) throw new Error(`explorer refused the transaction: ${text.slice(0, 200)}`);
  return text;
}

(async () => {
  const coins = await coinsOf(issuer);
  const plan = planSplit({ coins, parts, allowUnconfirmed });
  console.log(describeSplit(plan, issuer));
  if (!send) { console.log("\nPlan only. Add --send, with MINTER_WIF in the environment, to sign and broadcast."); return; }

  const wif = process.env.MINTER_WIF ?? process.env.TXC_WIF;
  if (!wif) throw new Error("MINTER_WIF (or TXC_WIF) is not in the environment");
  const network: bitcoin.Network = { ...TXC_NETWORK, wif: bs58check.decode(wif)[0] };
  const keyPair = ECPair.fromWIF(wif, network);
  const derived = bitcoin.payments.p2pkh({ pubkey: Buffer.from(keyPair.publicKey), network }).address;
  if (derived !== issuer) throw new Error(`the key in MINTER_WIF belongs to ${derived}, not to --issuer ${issuer}; nothing sent`);

  const psbt = new bitcoin.Psbt({ network });
  for (const c of plan.inputs) psbt.addInput({ hash: c.txid, index: c.vout, nonWitnessUtxo: Buffer.from(await txHex(c.txid), "hex") });
  for (const v of plan.outputs) psbt.addOutput({ address: issuer, value: BigInt(v) });
  const signer: bitcoin.Signer = { publicKey: Buffer.from(keyPair.publicKey), sign: (hash: Buffer) => Buffer.from(keyPair.sign(hash)) };
  for (let i = 0; i < plan.inputs.length; i++) psbt.signInput(i, signer);
  psbt.finalizeAllInputs();
  const tx = psbt.extractTransaction();
  const actualFee = plan.inputSats - plan.outputs.reduce((a, b) => a + b, 0);
  if (tx.virtualSize() > plan.vsize + 20 || actualFee !== plan.fee) throw new Error(`built transaction does not match the plan (vsize ${tx.virtualSize()}, fee ${actualFee}); nothing sent`);
  if (hold) { console.log(`\nSigned, not sent. id ${tx.getId()}\nraw ${tx.toHex()}`); return; }
  const txid = await broadcast(tx.toHex());
  console.log(`\nSent. txid ${txid}\n${MEMPOOL_BASE.replace(/\/api$/, "")}/tx/${txid}`);
  if (txid !== tx.getId()) console.log(`note: the network reported ${txid}, the built id was ${tx.getId()}`);
})().catch((e) => { console.error("split not done:", e instanceof Error ? e.message : e); process.exit(1); });
