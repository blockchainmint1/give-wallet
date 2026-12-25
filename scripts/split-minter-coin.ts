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
import { describeSplit, judgeCoin, planCode, planSplit, readBroadcast, readExplorerSend, readNodeSend, reconcileSplit, type BroadcastReply, type NodeCoinView, type SplitCoin } from "../src/lib/txc-split";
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
async function rpcRaw(method: string, params: unknown[]): Promise<{ ok: boolean; status: number; body: unknown }> {
  const t = rpcTarget();
  if (!t) throw new Error("node not configured");
  const res = await fetch(t.url, { method: "POST", headers: { "content-type": "text/plain", authorization: t.auth }, body: JSON.stringify({ jsonrpc: "1.0", id: "split", method, params }), signal: AbortSignal.timeout(30_000) });
  return { ok: res.ok, status: res.status, body: await res.json().catch(() => null) };
}
async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const r = await rpcRaw(method, params);
  if (!r.ok) throw new Error(`rpc ${method} http ${r.status}`);
  const j = (r.body ?? {}) as { result?: T; error?: { message: string } | null };
  if (j.error) throw new Error(`rpc ${method}: ${j.error.message}`);
  if (!("result" in j)) throw new Error(`rpc ${method}: unreadable reply`);
  return j.result as T;
}

/** What the node knows about one output, for judgeCoin. */
async function nodeView(txid: string, vout: number): Promise<NodeCoinView> {
  let out: unknown;
  try {
    out = await rpc<unknown>("gettxout", [txid, vout, true]);
  } catch (e) {
    return { kind: "unavailable", reason: e instanceof Error ? e.message : String(e) };
  }
  if (out === null || out === undefined) return { kind: "spent" };
  const o = out as { confirmations?: unknown; value?: unknown };
  const valueSats = typeof o.value === "number" && Number.isFinite(o.value) ? Math.round(o.value * 1e8) : null;
  return { kind: "output", confirmations: o.confirmations, valueSats };
}

/**
 * The address's coins that may go into the plan. Default send mode wants
 * positive confirmation from both the explorer and the node and stops on
 * missing or contradictory evidence (judgeCoin). Plan mode previews with
 * whatever is available.
 */
async function coinsOf(addr: string, requireNode: boolean): Promise<SplitCoin[]> {
  const res = await fetch(`${MEMPOOL_BASE}/address/${addr}/utxo`);
  if (!res.ok) throw new Error(`explorer utxo list http ${res.status}`);
  const raw = (await res.json()) as Array<{ txid: string; vout: number; value: number; status?: { confirmed?: unknown } }>;
  const coins: SplitCoin[] = [];
  for (const u of raw) {
    const explorer = { txid: u.txid, vout: u.vout, value: u.value, confirmed: u.status?.confirmed };
    const node = rpcTarget() ? await nodeView(u.txid, u.vout) : null;
    const j = judgeCoin(explorer, node, { requireNode, allowUnconfirmed });
    if ("stop" in j) throw new Error(j.stop);
    if (!j.use) { console.log(`leaving out ${j.why}`); continue; }
    coins.push({ txid: u.txid, vout: u.vout, value: u.value, confirmed: explorer.confirmed === true });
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
    if (rpcTarget()) { const r = await rpcRaw("sendrawtransaction", [rawHex]); return readNodeSend(r.ok, r.status, r.body); }
    const res = await fetch(`${MEMPOOL_BASE}/tx`, { method: "POST", headers: { "content-type": "text/plain" }, body: rawHex, signal: AbortSignal.timeout(30_000) });
    return readExplorerSend(res.status, await res.text());
  } catch (e) {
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
  if (outcome.status === "sent") { console.log(`${outcome.note ?? "Sent."} ${EXPLORER}/tx/${id}\nSubmitted, not yet ready: follow runbook step 5 before declaring the coins usable.`); return; }
  console.error(outcome.message);
  process.exit(outcome.status === "refused" ? 1 : 3);
})().catch((e) => { console.error("split not done:", e instanceof Error ? e.message : e); process.exit(1); });
