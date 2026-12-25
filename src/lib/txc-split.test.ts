import { describe, expect, it } from "vitest";
import { describeSplit, judgeCoin, planCode, planSplit, readBroadcast, readExplorerSend, readNodeSend, reconcileSplit, splitVsize } from "./txc-split";

const T = "9ae4ab7ff87c2958251b35a6e6f0701fe85c405121e031e92f04da779f6cb999";
const coin = (value: number, confirmed = true, vout = 0, txid = T) => ({ txid, vout, value, confirmed });

describe("planSplit", () => {
  it("splits one coin into equal parts, remainder on the last, fee at the mint floor", () => {
    const p = planSplit({ coins: [coin(9_997_656_270, true, 2)], parts: 5 });
    expect(p.inputs).toHaveLength(1);
    expect(p.vsize).toBe(splitVsize(1, 5));
    expect(p.fee).toBe(splitVsize(1, 5) * 10);
    expect(p.outputs).toHaveLength(5);
    const sum = p.outputs.reduce((a, b) => a + b, 0);
    expect(sum + p.fee).toBe(9_997_656_270); // nothing lost to an unplanned fee
    expect(new Set(p.outputs.slice(0, 4)).size).toBe(1); // first four equal
    expect(p.outputs[4]).toBeGreaterThanOrEqual(p.outputs[0]);
    expect(p.outputs[4] - p.outputs[0]).toBeLessThan(5);
  });

  it("uses every confirmed coin, largest first, and leaves unconfirmed ones out unless allowed", () => {
    const coins = [coin(1e8, true, 0), coin(3e8, true, 1), coin(2e8, false, 2)];
    const p = planSplit({ coins, parts: 2 });
    expect(p.inputs.map((c) => c.vout)).toEqual([1, 0]);
    const q = planSplit({ coins, parts: 2, allowUnconfirmed: true });
    expect(q.inputs.map((c) => c.vout)).toEqual([1, 2, 0]);
  });

  it("refuses when there is nothing spendable, saying why", () => {
    expect(() => planSplit({ coins: [], parts: 2 })).toThrow("no spendable coins");
    expect(() => planSplit({ coins: [coin(1e8, false)], parts: 2 })).toThrow("--allow-unconfirmed");
  });

  it("refuses parts that would be too small to be useful, or a silly number of parts", () => {
    expect(() => planSplit({ coins: [coin(3_000_000)], parts: 5 })).toThrow("minimum");
    expect(() => planSplit({ coins: [coin(1e8)], parts: 1 })).toThrow("2 to 50");
    expect(() => planSplit({ coins: [coin(1e8)], parts: 51 })).toThrow("2 to 50");
    expect(() => planSplit({ coins: [coin(1e8)], parts: 2.5 })).toThrow("2 to 50");
  });

  it("ignores malformed coins rather than building on them", () => {
    expect(() => planSplit({ coins: [coin(1e8, true, 0, "zz")], parts: 2 })).toThrow("no spendable coins");
    expect(() => planSplit({ coins: [coin(-5)], parts: 2 })).toThrow("no spendable coins");
  });

  it("describes the plan for a person, with the POP note", () => {
    const text = describeSplit(planSplit({ coins: [coin(5e8, true, 2)], parts: 2 }), "TbMELaDs18ANkWuF21iCWt7xYdmWx7GS9S");
    expect(text).toContain("Spends 1 coin(s) of TbMELaDs18ANkWuF21iCWt7xYdmWx7GS9S, 5 TXC in all");
    expect(text).toContain(`${T}:2  5 TXC`);
    expect(text).toContain("Makes 2 coins back to the same address");
    expect(text).toContain("No POP moves");
  });
});

describe("approval code (M2)", () => {
  const plan = () => planSplit({ coins: [coin(9_997_656_270, true, 2)], parts: 5 });
  it("is stable for the same plan and address", async () => {
    expect(await planCode(plan(), "TbMELaDs18ANkWuF21iCWt7xYdmWx7GS9S")).toBe(await planCode(plan(), "TbMELaDs18ANkWuF21iCWt7xYdmWx7GS9S"));
    expect(await planCode(plan(), "TbMELaDs18ANkWuF21iCWt7xYdmWx7GS9S")).toMatch(/^[0-9a-f]{12}$/);
  });
  it("changes when the coins, the parts, the amounts or the address change", async () => {
    const base = await planCode(plan(), "TbMELaDs18ANkWuF21iCWt7xYdmWx7GS9S");
    expect(await planCode(planSplit({ coins: [coin(9_997_656_270, true, 3)], parts: 5 }), "TbMELaDs18ANkWuF21iCWt7xYdmWx7GS9S")).not.toBe(base);
    expect(await planCode(planSplit({ coins: [coin(9_997_656_270, true, 2)], parts: 4 }), "TbMELaDs18ANkWuF21iCWt7xYdmWx7GS9S")).not.toBe(base);
    expect(await planCode(planSplit({ coins: [coin(9_997_656_271, true, 2)], parts: 5 }), "TbMELaDs18ANkWuF21iCWt7xYdmWx7GS9S")).not.toBe(base);
    expect(await planCode(plan(), "TiWTfUnX2ir14AiSqD98gvyp7pUMCqVoeR")).not.toBe(base);
  });
});

describe("reconciling the signed transaction with the plan (M1)", () => {
  const A = "TbMELaDs18ANkWuF21iCWt7xYdmWx7GS9S";
  const plan = planSplit({ coins: [coin(5e8, true, 2)], parts: 2 });
  const prev = new Map([[`${T}:2`, 5e8]]);
  const good = () => ({ inputs: [{ txid: T, vout: 2 }], outputs: plan.outputs.map((value) => ({ address: A, value })) });

  it("passes a transaction that spends the planned coins to the address in the planned amounts", () => {
    expect(reconcileSplit({ plan, address: A, tx: good(), prevValues: prev })).toEqual({ ok: true, fee: plan.fee });
  });
  it("stops on an extra or different input", () => {
    const tx = good(); tx.inputs.push({ txid: T, vout: 3 });
    expect(reconcileSplit({ plan, address: A, tx, prevValues: prev })).toMatchObject({ ok: false, reason: expect.stringContaining("spends 2 coin(s)") });
    const other = good(); other.inputs = [{ txid: T, vout: 3 }];
    expect(reconcileSplit({ plan, address: A, tx: other, prevValues: prev })).toMatchObject({ ok: false, reason: expect.stringContaining("not in the plan") });
  });
  it("stops when an output goes elsewhere, or is a different amount, or there are more or fewer", () => {
    const tx = good(); tx.outputs[1].address = "TiWTfUnX2ir14AiSqD98gvyp7pUMCqVoeR";
    expect(reconcileSplit({ plan, address: A, tx, prevValues: prev })).toMatchObject({ ok: false, reason: expect.stringContaining("pays TiWTfUnX2ir14AiSqD98gvyp7pUMCqVoeR") });
    const amt = good(); amt.outputs[0].value -= 1;
    expect(reconcileSplit({ plan, address: A, tx: amt, prevValues: prev })).toMatchObject({ ok: false, reason: expect.stringContaining("output #1 is") });
    const fewer = good(); fewer.outputs.pop();
    expect(reconcileSplit({ plan, address: A, tx: fewer, prevValues: prev })).toMatchObject({ ok: false, reason: expect.stringContaining("makes 1 coin(s)") });
  });
  it("takes the fee from the previous outputs, not from the plan: a wrong previous value fails", () => {
    expect(reconcileSplit({ plan, address: A, tx: good(), prevValues: new Map([[`${T}:2`, 5e8 + 1000]]) })).toMatchObject({ ok: false, reason: expect.stringContaining("fee is") });
    expect(reconcileSplit({ plan, address: A, tx: good(), prevValues: new Map() })).toMatchObject({ ok: false, reason: expect.stringContaining("no previous output value") });
  });
});

describe("reading the network's answer (M3)", () => {
  const id = T;
  it("only an exact echo of the built id is sent", () => {
    expect(readBroadcast(id, { kind: "id", id })).toEqual({ status: "sent" });
    expect(readBroadcast(id, { kind: "id", id: id.toUpperCase() })).toEqual({ status: "sent" });
  });
  it("a lost answer is unconfirmed and names the id to look up", () => {
    const r = readBroadcast(id, { kind: "lost", reason: "TimeoutError" });
    expect(r.status).toBe("unconfirmed");
    expect(r.status === "unconfirmed" && r.message).toContain(id);
    expect(r.status === "unconfirmed" && r.message).toContain("Do not run the split again");
  });
  it("a different id is unconfirmed, not sent", () => {
    const r = readBroadcast(id, { kind: "id", id: "92b3db486b21fb330533cae0a04ec4dda29d925361dc44e9ec1125916929aba8" });
    expect(r.status).toBe("unconfirmed");
    expect(r.status === "unconfirmed" && r.message).toContain("92b3db48");
  });
  it("a refusal is final and says nothing was sent", () => {
    expect(readBroadcast(id, { kind: "refused", reason: "txn-mempool-conflict" })).toMatchObject({ status: "refused", message: expect.stringContaining("Nothing was sent") });
  });
});

describe("judging a coin before it enters the plan (M2, re-review)", () => {
  const ex = (confirmed: unknown, value = 5e8) => ({ txid: T, vout: 2, value, confirmed });
  const dflt = { requireNode: true, allowUnconfirmed: false };
  it("default send mode: used only with explorer confirmed and node depth of one or more", () => {
    expect(judgeCoin(ex(true), { kind: "output", confirmations: 3, valueSats: 5e8 }, dflt)).toEqual({ use: true });
  });
  it("an absent explorer status is not confirmation", () => {
    expect(judgeCoin(ex(undefined), null, { requireNode: false, allowUnconfirmed: false })).toMatchObject({ use: false, why: expect.stringContaining("not confirmed by the explorer") });
    // and with a node that calls it confirmed, the disagreement stops the run rather than being guessed away
    expect(judgeCoin(ex(undefined), { kind: "output", confirmations: 2, valueSats: 5e8 }, dflt)).toMatchObject({ stop: expect.stringContaining("the explorer does not") });
  });
  it("zero or absent node depth is excluded; depth zero against an explorer 'confirmed' is a contradiction that stops", () => {
    expect(judgeCoin(ex(false), { kind: "output", confirmations: 0, valueSats: 5e8 }, dflt)).toMatchObject({ use: false, why: expect.stringContaining("0 confirmations") });
    expect(judgeCoin(ex(false), { kind: "output", confirmations: undefined, valueSats: 5e8 }, dflt)).toMatchObject({ use: false, why: expect.stringContaining("no confirmation depth") });
    expect(judgeCoin(ex(true), { kind: "output", confirmations: 0, valueSats: 5e8 }, dflt)).toMatchObject({ stop: expect.stringContaining("says 0 confirmations") });
  });
  it("a value the node and the explorer disagree on stops the run", () => {
    expect(judgeCoin(ex(true), { kind: "output", confirmations: 3, valueSats: 5e8 + 1 }, dflt)).toMatchObject({ stop: expect.stringContaining("the node says") });
  });
  it("a configured node that cannot be asked stops the run in send mode, and is only a preview caveat in plan mode", () => {
    expect(judgeCoin(ex(true), { kind: "unavailable", reason: "rpc gettxout http 502" }, dflt)).toMatchObject({ stop: expect.stringContaining("could not be asked") });
    expect(judgeCoin(ex(true), { kind: "unavailable", reason: "rpc gettxout http 502" }, { requireNode: false, allowUnconfirmed: false })).toEqual({ use: true });
  });
  it("send mode without node settings stops; a coin the node says is spent is left out", () => {
    expect(judgeCoin(ex(true), null, dflt)).toMatchObject({ stop: expect.stringContaining("node settings are not in the environment") });
    expect(judgeCoin(ex(true), { kind: "spent" }, dflt)).toMatchObject({ use: false, why: expect.stringContaining("already spent") });
  });
  it("--allow-unconfirmed accepts depth zero but still needs the node to answer and the values to agree", () => {
    const lax = { requireNode: true, allowUnconfirmed: true };
    expect(judgeCoin(ex(false), { kind: "output", confirmations: 0, valueSats: 5e8 }, lax)).toEqual({ use: true });
    expect(judgeCoin(ex(false), { kind: "unavailable", reason: "x" }, lax)).toMatchObject({ stop: expect.any(String) });
    expect(judgeCoin(ex(false), { kind: "output", confirmations: 0, valueSats: 1 }, lax)).toMatchObject({ stop: expect.stringContaining("the node says") });
  });
  it("the planner itself no longer treats an absent status as confirmed", () => {
    expect(() => planSplit({ coins: [{ txid: T, vout: 2, value: 5e8 }], parts: 2 })).toThrow("no spendable coins");
    expect(planSplit({ coins: [{ txid: T, vout: 2, value: 5e8 }], parts: 2, allowUnconfirmed: true }).inputs).toHaveLength(1);
  });
});

describe("the network's reply, from transport to operator message (M3, re-review)", () => {
  const id = T;
  const other = "92b3db486b21fb330533cae0a04ec4dda29d925361dc44e9ec1125916929aba8";
  it("explorer: an id is sent; a 408 timeout is unconfirmed, never a refusal", () => {
    expect(readBroadcast(id, readExplorerSend(200, `${id}\n`))).toEqual({ status: "sent" });
    const r = readBroadcast(id, readExplorerSend(408, "Request Timeout"));
    expect(r.status).toBe("unconfirmed");
    expect(r.status === "unconfirmed" && r.message).toContain(id);
    expect(r.status === "unconfirmed" && r.message).toContain("Do not run the split again");
  });
  it("explorer: 429, 5xx and an HTML error page are unconfirmed; a 400 with the node's reason is a refusal", () => {
    expect(readBroadcast(id, readExplorerSend(429, "Too Many Requests")).status).toBe("unconfirmed");
    expect(readBroadcast(id, readExplorerSend(502, "Bad Gateway")).status).toBe("unconfirmed");
    expect(readBroadcast(id, readExplorerSend(400, "<html>oops</html>")).status).toBe("unconfirmed");
    expect(readBroadcast(id, readExplorerSend(400, 'sendrawtransaction RPC error: {"code":-26,"message":"txn-mempool-conflict"}'))).toMatchObject({ status: "refused", message: expect.stringContaining("Nothing was sent") });
  });
  it("explorer and node: 'already known' means the network has it, which is sent, not refused", () => {
    expect(readBroadcast(id, readExplorerSend(400, 'RPC error: {"code":-27,"message":"txn-already-known"}'))).toMatchObject({ status: "sent", note: expect.stringContaining("already held") });
    expect(readBroadcast(id, readNodeSend(false, 500, { result: null, error: { code: -27, message: "transaction already in block chain" } }))).toMatchObject({ status: "sent" });
  });
  it("node: an echoed id is sent; a definitive error object is a refusal", () => {
    expect(readBroadcast(id, readNodeSend(true, 200, { result: id, error: null }))).toEqual({ status: "sent" });
    expect(readBroadcast(id, readNodeSend(false, 500, { result: null, error: { code: -26, message: "txn-mempool-conflict" } }))).toMatchObject({ status: "refused" });
  });
  it("node: a null result, a malformed body or a non-id result is unconfirmed, with the local id to reconcile", () => {
    for (const body of [{ result: null, error: null }, null, "garbage", { result: 42 }, { result: "not-a-hash" }, {}]) {
      const r = readBroadcast(id, readNodeSend(true, 200, body));
      expect(r.status).toBe("unconfirmed");
      expect(r.status === "unconfirmed" && r.message).toContain(id);
    }
  });
  it("a different id from either transport is unconfirmed and names both ids", () => {
    const r = readBroadcast(id, readNodeSend(true, 200, { result: other }));
    expect(r.status).toBe("unconfirmed");
    expect(r.status === "unconfirmed" && r.message).toContain(other);
    expect(r.status === "unconfirmed" && r.message).toContain(id);
  });
});

describe("re-review 1370722: a missing node amount, and error envelopes that are not rejections", () => {
  const ex = (confirmed: unknown, value = 5e8) => ({ txid: T, vout: 2, value, confirmed });
  const dflt = { requireNode: true, allowUnconfirmed: false };
  it("M2: in send mode the node must give a usable amount, even with positive depth", () => {
    expect(judgeCoin(ex(true), { kind: "output", confirmations: 1, valueSats: null }, dflt)).toMatchObject({ stop: expect.stringContaining("no usable amount") });
    // the CLI maps an absent or non-numeric amount to null, so both arrive here the same way
    expect(judgeCoin(ex(true), { kind: "output", confirmations: 5, valueSats: null }, { requireNode: true, allowUnconfirmed: true })).toMatchObject({ stop: expect.stringContaining("no usable amount") });
    // control: matching amount with depth is used; a disagreeing amount still stops; an unavailable node still stops
    expect(judgeCoin(ex(true), { kind: "output", confirmations: 1, valueSats: 5e8 }, dflt)).toEqual({ use: true });
    expect(judgeCoin(ex(true), { kind: "output", confirmations: 1, valueSats: 5e8 - 1 }, dflt)).toMatchObject({ stop: expect.stringContaining("the node says") });
    expect(judgeCoin(ex(true), { kind: "unavailable", reason: "x" }, dflt)).toMatchObject({ stop: expect.stringContaining("could not be asked") });
    // plan mode: left out, not a stop
    expect(judgeCoin(ex(true), { kind: "output", confirmations: 1, valueSats: null }, { requireNode: false, allowUnconfirmed: false })).toMatchObject({ use: false, why: expect.stringContaining("no usable amount") });
  });

  const id = T;
  const unconfirmedNamingId = (r: ReturnType<typeof readBroadcast>) => {
    expect(r.status).toBe("unconfirmed");
    expect(r.status === "unconfirmed" && r.message).toContain(id);
    expect(r.status === "unconfirmed" && r.message).toContain("Do not run the split again");
  };
  it("M3: an empty RPC error object is not a rejection", () => {
    unconfirmedNamingId(readBroadcast(id, readNodeSend(false, 500, { result: null, error: {} })));
  });
  it("M3: a generic upstream timeout error is not a rejection", () => {
    unconfirmedNamingId(readBroadcast(id, readNodeSend(false, 504, { result: null, error: { code: -1, message: "upstream request timeout" } })));
    unconfirmedNamingId(readBroadcast(id, readNodeSend(false, 500, { result: null, error: { code: -28, message: "Loading block index..." } })));
  });
  it("M3: a generic explorer HTTP 400 body is not a rejection", () => {
    unconfirmedNamingId(readBroadcast(id, readExplorerSend(400, "Bad Request")));
    unconfirmedNamingId(readBroadcast(id, readExplorerSend(400, "upstream request timeout")));
  });
  it("M3 controls: recognizable rejections are refused; already-held stays sent", () => {
    expect(readBroadcast(id, readNodeSend(false, 500, { result: null, error: { code: -26, message: "txn-mempool-conflict" } }))).toMatchObject({ status: "refused", message: expect.stringContaining("Nothing was sent") });
    expect(readBroadcast(id, readNodeSend(false, 500, { result: null, error: { code: -25, message: "Missing inputs" } }))).toMatchObject({ status: "refused" });
    expect(readBroadcast(id, readNodeSend(false, 500, { result: null, error: { code: -26, message: "" } }))).toMatchObject({ status: "refused" }); // the verify-rejected code alone is evidence
    expect(readBroadcast(id, readExplorerSend(400, 'sendrawtransaction RPC error: {"code":-26,"message":"txn-mempool-conflict"}'))).toMatchObject({ status: "refused" });
    expect(readBroadcast(id, readExplorerSend(400, 'RPC error: {"code":-26,"message":"bad-txns-inputs-missingorspent"}'))).toMatchObject({ status: "refused" });
    expect(readBroadcast(id, readNodeSend(false, 500, { result: null, error: { code: -27, message: "transaction already in block chain" } }))).toMatchObject({ status: "sent" });
    expect(readBroadcast(id, readExplorerSend(400, 'RPC error: {"code":-27,"message":"txn-already-known"}'))).toMatchObject({ status: "sent" });
  });
});

describe("re-review 313d71e: incidental 'version' text is not a rejection", () => {
  const id = T;
  const unconfirmedNamingId = (r: ReturnType<typeof readBroadcast>) => {
    expect(r.status).toBe("unconfirmed");
    expect(r.status === "unconfirmed" && r.message).toContain(id);
    expect(r.status === "unconfirmed" && r.message).toContain("Do not run the split again");
  };
  it("explorer 400 whose body has a 'version' field and a generic error is unconfirmed", () => {
    unconfirmedNamingId(readBroadcast(id, readExplorerSend(400, '{"version":"1","error":"upstream timeout"}')));
  });
  it("node error -1 'Upstream timeout (gateway version 2)' is unconfirmed", () => {
    unconfirmedNamingId(readBroadcast(id, readNodeSend(false, 504, { result: null, error: { code: -1, message: "Upstream timeout (gateway version 2)" } })));
  });
  it("other incidental mentions of one-word reasons inside unrelated text are not rejections either", () => {
    unconfirmedNamingId(readBroadcast(id, readNodeSend(false, 500, { result: null, error: { code: -1, message: "dust storm took the gateway down" } })));
    unconfirmedNamingId(readBroadcast(id, readExplorerSend(400, '{"scriptpubkey":"n/a","message":"service unavailable"}')));
  });
  it("controls: the node's standalone 'version' reason, hyphenated reasons, verification codes and the explorer's forwarded JSON are refused; already-held stays sent", () => {
    expect(readBroadcast(id, readNodeSend(false, 500, { result: null, error: { code: -1, message: "version" } }))).toMatchObject({ status: "refused" });
    expect(readBroadcast(id, readNodeSend(false, 500, { result: null, error: { code: -1, message: "dust" } }))).toMatchObject({ status: "refused" });
    expect(readBroadcast(id, readNodeSend(false, 500, { result: null, error: { code: -26, message: "txn-mempool-conflict" } }))).toMatchObject({ status: "refused", message: expect.stringContaining("Nothing was sent") });
    expect(readBroadcast(id, readNodeSend(false, 500, { result: null, error: { code: -26, message: "" } }))).toMatchObject({ status: "refused" });
    expect(readBroadcast(id, readExplorerSend(400, 'sendrawtransaction RPC error: {"code":-26,"message":"txn-mempool-conflict"}'))).toMatchObject({ status: "refused" });
    expect(readBroadcast(id, readExplorerSend(400, '{"code":-1,"message":"version"}'))).toMatchObject({ status: "refused" });
    expect(readBroadcast(id, readExplorerSend(400, "bad-txns-inputs-missingorspent"))).toMatchObject({ status: "refused" });
    expect(readBroadcast(id, readExplorerSend(400, '{"code":-27,"message":"txn-already-known"}'))).toMatchObject({ status: "sent" });
    expect(readBroadcast(id, readNodeSend(false, 500, { result: null, error: { code: -27, message: "transaction already in block chain" } }))).toMatchObject({ status: "sent" });
  });
});
