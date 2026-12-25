import { describe, expect, it } from "vitest";
import { describeSplit, planSplit, splitVsize } from "./txc-split";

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
