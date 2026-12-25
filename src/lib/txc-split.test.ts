import { describe, expect, it } from "vitest";
import { describeSplit, planCode, planSplit, readBroadcast, reconcileSplit, splitVsize } from "./txc-split";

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
