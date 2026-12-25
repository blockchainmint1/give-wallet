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
  // Only a coin the explorer positively calls confirmed is used; an absent or
  // unknown status is not "confirmed" (audit 0233963 M2).
  const inputs = opts.coins
    .filter((c) => opts.allowUnconfirmed || c.confirmed === true)
    .filter((c) => Number.isInteger(c.value) && c.value > 0 && c.vout >= 0 && /^[0-9a-f]{64}$/i.test(c.txid))
    .sort((a, b) => b.value - a.value);
  if (inputs.length === 0) throw new Error("no spendable coins" + (opts.coins.length ? " (only unconfirmed ones, or ones with no confirmation status; pass --allow-unconfirmed to use them)" : ""));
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

// ---------- judging each coin before it goes into the plan (pure) ----------

/** What the node said about one output, through gettxout with the mempool included. */
export type NodeCoinView =
  | { kind: "unavailable"; reason: string }
  /** gettxout answered null: the node knows no such unspent output (spent, or never seen). */
  | { kind: "spent" }
  | { kind: "output"; confirmations: unknown; valueSats: number | null };

export type CoinJudgement = { use: true } | { use: false; why: string } | { stop: string };

/**
 * Whether one coin may go into the plan. Default mode wants positive evidence
 * from both sources and stops on missing or contradictory evidence; it never
 * guesses. `node` is null when no node is consulted (plan mode without node
 * settings, or --without-node).
 */
export function judgeCoin(
  explorer: { txid: string; vout: number; value: number; confirmed: unknown },
  node: NodeCoinView | null,
  opts: { requireNode: boolean; allowUnconfirmed: boolean },
): CoinJudgement {
  const name = `${explorer.txid}:${explorer.vout}`;
  const explorerConfirmed = explorer.confirmed === true;
  if (!Number.isInteger(explorer.value) || explorer.value <= 0) return { use: false, why: `${name}: the explorer gives no usable value` };
  if (opts.requireNode && !node) return { stop: "node settings are not in the environment; send mode needs them (or --without-node, explorer only)" };
  if (node?.kind === "unavailable") {
    if (opts.requireNode) return { stop: `the node could not be asked about ${name} (${node.reason}); stopping` };
    return explorerConfirmed || opts.allowUnconfirmed ? { use: true } : { use: false, why: `${name}: not confirmed by the explorer` };
  }
  if (node?.kind === "spent") return { use: false, why: `${name}: the node says it is already spent` };
  if (node?.kind === "output") {
    const depth = typeof node.confirmations === "number" && Number.isFinite(node.confirmations) ? node.confirmations : null;
    if (node.valueSats === null) {
      // Two-source value agreement is part of the evidence; a node that gives no usable amount is not evidence.
      if (opts.requireNode) return { stop: `${name}: the node gives no usable amount for it; stopping` };
      return { use: false, why: `${name}: the node gives no usable amount` };
    }
    if (node.valueSats !== explorer.value) return { stop: `${name}: the node says ${node.valueSats} sats, the explorer ${explorer.value}; stopping` };
    if (depth === null) return opts.allowUnconfirmed ? { use: true } : { use: false, why: `${name}: the node gives no confirmation depth` };
    if (depth >= 1 && !explorerConfirmed && !opts.allowUnconfirmed) return { stop: `${name}: the node calls it confirmed, the explorer does not; stopping` };
    if (depth < 1 && explorerConfirmed) return { stop: `${name}: the explorer calls it confirmed, the node says ${depth} confirmations; stopping` };
    if (depth < 1) return opts.allowUnconfirmed ? { use: true } : { use: false, why: `${name}: ${depth} confirmations at the node` };
    return { use: true };
  }
  // No node consulted.
  return explorerConfirmed || opts.allowUnconfirmed ? { use: true } : { use: false, why: `${name}: not confirmed by the explorer` };
}

// ---------- reading the network's reply to a broadcast (pure) ----------

export type BroadcastReply =
  | { kind: "id"; id: string }
  /** The network already holds this exact transaction, so the send changed nothing. */
  | { kind: "held"; reason: string }
  /** The network looked at the transaction and definitively said no. */
  | { kind: "refused"; reason: string }
  /** No usable answer: it is not known whether the transaction was taken. */
  | { kind: "lost"; reason: string };

/** The node already holds this exact transaction (same wording the grant code trusts). */
const ALREADY_HELD = /already in block chain|already in mempool|txn-already-in-mempool|txn-already-known|already known/i;

/**
 * Evidence that the node looked at this transaction and rejected it: the
 * verification error codes (-22 decode, -25 verify error, -26 verify rejected)
 * and the reject reasons the mempool gives. An error envelope alone is not
 * evidence; a generic or empty error says nothing about the transaction.
 */
const REJECT_CODES = new Set([-22, -25, -26]);
/** Reject reasons that cannot occur as incidental text: hyphenated or multi-word mempool reasons. */
const REJECT_WORDS = /txn-mempool-conflict|bad-txns-|missing-inputs|missing inputs|inputs-missingorspent|insufficient fee|min relay fee|mempool min fee|absurdly-high-fee|max-fee-exceeded|non-BIP68-final|too-long-mempool-chain|mandatory-script-verify-flag|non-mandatory-script-verify-flag|TX decode failed/i;
/** One-word reject reasons the node gives on their own; matched only as the entire reason, never inside other text. */
const STANDALONE_REASONS = /^(version|dust|non-final|scriptpubkey|tx-size|multi-op-return|bare-multisig|scriptsig-size|scriptsig-not-pushonly)$/i;

/** Is this reason text a transaction rejection the node could have given? */
function isRejectReason(text: string): boolean {
  const t = text.trim().replace(/^sendrawtransaction RPC error:\s*/i, "").trim();
  return REJECT_WORDS.test(t) || STANDALONE_REASONS.test(t);
}

/** Classify a node error object: held, a recognizable rejection, or nothing usable. */
function readNodeError(e: { code?: unknown; message?: unknown }): BroadcastReply {
  const message = typeof e.message === "string" ? e.message : "";
  const code = typeof e.code === "number" ? e.code : null;
  const reason = (message || (code !== null ? `code ${code}` : "")).slice(0, 200);
  if (ALREADY_HELD.test(message)) return { kind: "held", reason };
  if ((code !== null && REJECT_CODES.has(code)) || isRejectReason(message)) return { kind: "refused", reason };
  return { kind: "lost", reason: reason ? `the node answered with an error that is not a transaction rejection (${reason})` : "the node answered with an empty error" };
}

/** The node's JSON-RPC reply to sendrawtransaction. Only recognizable rejection evidence is a refusal; anything else is lost. */
export function readNodeSend(httpOk: boolean, status: number, body: unknown): BroadcastReply {
  const b = body && typeof body === "object" ? (body as { result?: unknown; error?: unknown }) : null;
  if (b?.error && typeof b.error === "object") return readNodeError(b.error as { code?: unknown; message?: unknown });
  if (httpOk && typeof b?.result === "string" && /^[0-9a-f]{64}$/i.test(b.result)) return { kind: "id", id: b.result };
  return { kind: "lost", reason: b?.result === null ? "the node answered with an empty result" : `http ${status}, no transaction id in the reply` };
}

/**
 * The public explorer's reply to POST /tx. It forwards the node's rejection
 * text with a 400; a timeout, rate limit or server error says nothing about
 * whether the transaction was taken.
 */
export function readExplorerSend(status: number, text: string): BroadcastReply {
  const t = text.trim();
  if (status >= 200 && status < 300) return /^[0-9a-f]{64}$/i.test(t) ? { kind: "id", id: t } : { kind: "lost", reason: `explorer ${status} without a transaction id` };
  if (ALREADY_HELD.test(t)) return { kind: "held", reason: t.slice(0, 200) };
  // The explorer forwards the node's rejection as JSON ({"code":-26,"message":"..."}) or as plain
  // text. Only the node's own reason fields and codes are evidence; field names and other
  // metadata in the body are not scanned.
  if (status === 400 && !t.startsWith("<")) {
    const json = /\{[\s\S]*\}/.exec(t);
    let parsed: { code?: unknown; message?: unknown; error?: unknown } | null = null;
    if (json) { try { parsed = JSON.parse(json[0]); } catch { parsed = null; } }
    if (parsed) {
      const code = typeof parsed.code === "number" ? parsed.code : null;
      const reasons = [parsed.message, parsed.error].filter((v): v is string => typeof v === "string");
      if ((code !== null && REJECT_CODES.has(code)) || reasons.some(isRejectReason)) return { kind: "refused", reason: t.slice(0, 200) };
    } else if (isRejectReason(t)) {
      return { kind: "refused", reason: t.slice(0, 200) };
    }
  }
  return { kind: "lost", reason: `explorer answered ${status}${t && !t.startsWith("<") ? ` (${t.slice(0, 120)})` : ""}` };
}

/**
 * What to tell the operator after a broadcast. Only an exact echo of the local
 * id is "sent". A refusal is final (nothing is in the network). A lost reply or
 * a different id means the transaction may be in the network: unconfirmed, and
 * the operator must look the local id up before trying anything again.
 */
export function readBroadcast(localId: string, reply: BroadcastReply): { status: "sent"; note?: string } | { status: "refused"; message: string } | { status: "unconfirmed"; message: string } {
  if (reply.kind === "held") return { status: "sent", note: `The network already held this exact transaction (${reply.reason}).` };
  if (reply.kind === "refused") return { status: "refused", message: `The network refused the transaction (${reply.reason}). Nothing was sent.` };
  if (reply.kind === "lost") return { status: "unconfirmed", message: `No answer from the network (${reply.reason}). The transaction may still have gone through: reconcile ${localId} with the submitting node and the explorer (runbook step 4) before doing anything else. Do not run the split again until that is settled.` };
  if (reply.id.toLowerCase() === localId.toLowerCase()) return { status: "sent" };
  return { status: "unconfirmed", message: `The network answered with id ${reply.id}, not the built ${localId}. Treat the split as unconfirmed: reconcile both ids with the submitting node and the explorer (runbook step 4) before doing anything else. Do not run the split again until that is settled.` };
}
