import { describe, expect, it } from "vitest";
import { changeChoice, latestOnly, loadChoice, STOP_FAILED, type ChoiceStore } from "./choice-client";
import type { Charity } from "./charities";

/**
 * Audit 45d2427 findings P1 and P2: the server's answer is what counts. A
 * phone whose storage refuses the copy is still told the truth, and a lookup
 * overtaken by a newer save can neither show nor cache its older answer.
 */
const MONSON = "Tni4twubgTnpAWSTuKGgNqMj83dEF1yh6L";
const CANYON = "Ttc7sFybgHmuzqg3hFQDZJE9HGawnwQ3gj";
const monson: Charity = { code: MONSON, name: "Monson Church", city: "", blurb: "", address: MONSON, featured: true };
const canyon: Charity = { code: CANYON, name: "Canyon Church of Christ", city: "", blurb: "", address: CANYON, featured: false };

/** A phone whose storage can be made to throw on read, on write, or both. */
function phone(initial: string | null = null, broken: { get?: boolean; set?: boolean } = {}) {
  let value = initial;
  const store: ChoiceStore = {
    get: () => { if (broken.get) throw new Error("storage blocked"); return value; },
    set: (v) => { if (broken.set) throw new Error("QuotaExceededError"); value = v; },
  };
  return { store, get value() { return value; } };
}

describe("P1: the cache never changes what the server said", () => {
  it("a confirmed stop is reported as off even when the phone cannot forget the copy", async () => {
    const p = phone(MONSON, { set: true });
    const r = await changeChoice(async () => ({ code: null }), p.store, null);
    expect(r).toEqual({ ok: true, saved: null, message: "Give is off. Store payments go fully to the store." });
    expect(r.message).not.toBe(STOP_FAILED);
  });
  it("a confirmed selection is reported as the new cause even when the phone cannot keep the copy", async () => {
    const p = phone(MONSON, { set: true });
    const r = await changeChoice(async () => ({ code: CANYON }), p.store, canyon);
    expect(r).toEqual({ ok: true, saved: CANYON, message: "You're supporting Canyon Church of Christ" });
    expect(p.value).toBe(MONSON); // the copy is stale, and the page shows the server's answer regardless
  });
  it("a confirmed read stays confirmed when the phone cannot keep the copy", async () => {
    const p = phone(MONSON, { set: true });
    expect(await loadChoice(async () => ({ code: null }), p.store)).toEqual({ saved: null, check: "confirmed" });
    expect(await loadChoice(async () => ({ code: CANYON }), p.store)).toEqual({ saved: CANYON, check: "confirmed" });
  });
  it("when neither the server nor the copy can be read, the answer is an unconfirmed unknown, not a crash", async () => {
    const p = phone(MONSON, { get: true });
    await expect(loadChoice(async () => { throw new Error("offline"); }, p.store)).resolves.toEqual({ saved: null, check: "unconfirmed" });
  });
  it("the server-failure cases are unchanged: the copy is kept and marked unconfirmed, a failed stop says so", async () => {
    const p = phone(MONSON);
    expect(await loadChoice(async () => { throw new Error("offline"); }, p.store)).toEqual({ saved: MONSON, check: "unconfirmed" });
    expect(await changeChoice(async () => { throw new Error("offline"); }, p.store, null)).toEqual({ ok: false, message: STOP_FAILED });
    expect(p.value).toBe(MONSON);
  });
});

describe("P2: a lookup overtaken by a newer save is dropped", () => {
  /** What the Give hook does: start a lookup, let the member save, then let the lookup answer. */
  async function race(saveNext: Charity | null) {
    const p = phone(MONSON);
    const lookups = latestOnly();
    let answer!: (v: { code: string | null }) => void;
    const slow = new Promise<{ code: string | null }>((resolve) => { answer = resolve; });
    const wanted = lookups.start();
    const shown: Array<{ saved: string | null; check: string }> = [];
    const pending = loadChoice(() => slow, p.store, wanted).then((r) => { if (wanted()) shown.push(r); });

    lookups.invalidate(); // the member saves
    const saved = await changeChoice(async (code) => ({ code }), p.store, saveNext);
    expect(saved.ok).toBe(true);

    answer({ code: MONSON }); // the old answer arrives afterwards
    await pending;
    return { p, shown };
  }
  it("choosing another cause: the screen and the copy keep the new cause", async () => {
    const { p, shown } = await race(canyon);
    expect(shown).toEqual([]);
    expect(p.value).toBe(CANYON);
  });
  it("stop giving: the screen and the copy stay off", async () => {
    const { p, shown } = await race(null);
    expect(shown).toEqual([]);
    expect(p.value).toBeNull();
  });
  it("a wallet change (or a newer lookup) invalidates the older one, and the newest still writes", async () => {
    const p = phone(null);
    const lookups = latestOnly();
    const first = lookups.start();
    const second = lookups.start(); // the wallet changed, so the hook asked again
    await loadChoice(async () => ({ code: MONSON }), p.store, first);
    expect(p.value).toBeNull();
    await loadChoice(async () => ({ code: CANYON }), p.store, second);
    expect(p.value).toBe(CANYON);
    expect(first()).toBe(false);
    expect(second()).toBe(true);
    lookups.invalidate();
    expect(second()).toBe(false);
  });
  it("without a guard, a lookup still writes its answer (the checkout's one-off read)", async () => {
    const p = phone(null);
    await loadChoice(async () => ({ code: monson.code }), p.store);
    expect(p.value).toBe(MONSON);
  });
});
