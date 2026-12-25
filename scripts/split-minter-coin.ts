// Split the POP minter's coins into several, so Give and pop can mint at the
// same time without waiting on each other's change. Plain TXC self-send: no
// Omni payload, the POP balance stays where it is.
//
//   bun scripts/split-minter-coin.ts --issuer <address> [--parts 5]
//       plan only, public data, no key: prints the coins, the outputs, the fee
//       and an approval code for exactly that plan
//   bun scripts/split-minter-coin.ts --issuer <address> [--parts 5] --send --approve <code>
//       signs with MINTER_WIF and broadcasts, only if the live plan still has that code
//   ... --send --approve <code> --no-broadcast     sign and print the transaction, send nothing
//
// --send reads MINTER_WIF (or TXC_WIF) from the environment, refuses unless the
// key derives to --issuer, refuses unless the signed transaction reconciles
// exactly with the approved plan, and never prints the key. In send mode every
// coin must be confirmed by the node (TXC_RPC_URL or TXC_RPC_ADDRESS,
// TXC_RPC_USER, TXC_RPC_PASS or TXC_RPC_PASSWORD) and the node must answer;
// --without-node drops that requirement and uses the public explorer only.
import * as bitcoin from "bitcoinjs-lib";
import { ECPairFactory } from "ecpair";
import * as ecc from "@bitcoinerlab/secp256k1";
import bs58check from "bs58check";
import { describeSplit, planCode, planSplit, readBroadcast, reconcileSplit, type BroadcastReply, type SplitCoin } from "../src/lib/txc-split";
import { buildSplitTx, decodeTx, prevOutputValues } from "../src/lib/txc-split-build";

bitcoin.initEccLib(ecc);
const ECPair = ECPairFactory(ecc);
const MEMPOOL_BASE = "https://mempool.texitcoin.org/api";
const EXPLORER = "https://mempool.texitcoin.org";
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
const approve = arg("--approve");
const hold = flag("--no-broadcast");
const withoutNode = flag("--without-node");
const allowUnconfirmed = flag("--allow-unconfirmed");
if (!issuer || !/^T[1-9A-HJ-NP-Za-km-z]{25,40}$/.test(issuer)) {
  console.error("usage: --issuer <TXC address of the minter> [--parts N] [--allow-unconfirmed] [--send --approve <code> [--no-broadcast] [--without-node]]");
  process.exit(2);
}
if (send && !/^[0-9a-f]{12}$/.test(approve ?? "")) {
  console.error("--send needs --approve <code>: run without --send first and copy the approval code it prints");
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

/**
 * The address's coins. In send mode (unless --without-node) every coin is
 * checked with the node and the node must answer: a coin the node says is
 * spent is left out, and a node that cannot be reached stops the run.
 */
async function coinsOf(addr: string, requireNode: boolean): Promise<SplitCoin[]> {
  const res = await fetch(`${MEMPOOL_BASE}/address/${addr}/utxo`);
  if (!res.ok) throw new Error(`explorer utxo list http ${res.status}`);
  const raw = (await res.json()) as Array<{ txid: string; vout: number; value: number; status: { confirmed: boolean } }>;
  if (requireNode && !rpcTarget()) throw new Error("node settings are not in the environment; send mode needs them (or --without-node, explorer only)");
  const coins: SplitCoin[] = [];
  for (const u of raw) {
    if (rpcTarget()) {
      let out: unknown;
      try {
        out = await rpc<unknown>("gettxout", [u.txid, u.vout, true]);
      } catch (e) {
        if (requireNode) throw new Error(`the node could not confirm ${u.txid}:${u.vout} (${e instanceof Error ? e.message : e}); stopping`);
        out = {}; // plan mode: keep the coin, the plan is only a preview
      }
      if (out === null || out === undefined) { console.log(`leaving out ${u.txid}:${u.vout}: the node says it is already spent`); continue; }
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

async function broadcast(rawHex: string): Promise<BroadcastReply> {
  try {
    if (rpcTarget()) return { kind: "id", id: await rpc<string>("sendrawtransaction", [rawHex]) };
    const res = await fetch(`${MEMPOOL_BASE}/tx`, { method: "POST", headers: { "content-type": "text/plain" }, body: rawHex, signal: AbortSignal.timeout(30_000) });
    const text = (await res.text()).trim();
    if (/^[0-9a-f]{64}$/i.test(text)) return { kind: "id", id: text };
    if (res.status >= 400 && res.status < 500 && text) return { kind: "refused", reason: text.slice(0, 200) };
    return { kind: "lost", reason: `explorer answered ${res.status}` };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    // The node names a refusal in its error message; anything else is a lost answer.
    if (/^rpc sendrawtransaction: /.test(msg)) return { kind: "refused", reason: msg.replace(/^rpc sendrawtransaction: /, "") };
    return { kind: "lost", reason: e instanceof Error ? e.name : "network error" };
  }
}

(async () => {
  const coins = await coinsOf(issuer, send && !withoutNode);
  const plan = planSplit({ coins, parts, allowUnconfirmed });
  const code = await planCode(plan, issuer);
  console.log(describeSplit(plan, issuer));
  console.log(`Approval code: ${code}`);
  if (!send) { console.log(`\nPlan only. To do this: add --send --approve ${code}, with MINTER_WIF in the environment.`); return; }
  if (code !== approve) throw new Error(`the coins changed since the plan you approved (code ${approve}); this run's plan is ${code}. Read it, and run again with --approve ${code} if it is still what you want`);

  const wif = process.env.MINTER_WIF ?? process.env.TXC_WIF;
  if (!wif) throw new Error("MINTER_WIF (or TXC_WIF) is not in the environment");
  const network: bitcoin.Network = { ...TXC_NETWORK, wif: bs58check.decode(wif)[0] };
  const keyPair = ECPair.fromWIF(wif, network);
  const derived = bitcoin.payments.p2pkh({ pubkey: Buffer.from(keyPair.publicKey), network }).address;
  if (derived !== issuer) throw new Error(`the key in MINTER_WIF belongs to ${derived}, not to --issuer ${issuer}; nothing sent`);

  const prevHex = new Map<string, string>();
  for (const c of plan.inputs) prevHex.set(c.txid.toLowerCase(), await txHex(c.txid));
  const tx = buildSplitTx({ plan, address: issuer, network, prevHex, signer: { publicKey: keyPair.publicKey, sign: (h) => keyPair.sign(h) } });

  // The signed transaction, read back from its own bytes, must do exactly what was approved.
  const check = reconcileSplit({ plan, address: issuer, tx: decodeTx(tx, network), prevValues: prevOutputValues(tx, prevHex) });
  if (!check.ok) throw new Error(`the signed transaction does not match the approved plan: ${check.reason}; nothing sent`);
  const id = tx.getId();
  console.log(`\nSigned transaction id ${id} (fee ${check.fee} sats, reconciled against the plan).`);
  if (hold) { console.log(`Not sent (--no-broadcast).\nraw ${tx.toHex()}`); return; }

  console.log(`Sending. If this run is interrupted, look up ${EXPLORER}/tx/${id} before doing anything else.`);
  const outcome = readBroadcast(id, await broadcast(tx.toHex()));
  if (outcome.status === "sent") { console.log(`Sent. ${EXPLORER}/tx/${id}`); return; }
  console.error(outcome.message);
  process.exit(outcome.status === "refused" ? 1 : 3);
})().catch((e) => { console.error("split not done:", e instanceof Error ? e.message : e); process.exit(1); });
