import { describe, expect, it } from "vitest";
import { changeChoice, choiceFlow, latestOnly, loadChoice, STOP_FAILED, type ChoiceStore } from "./choice-client";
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

/**
 * Audit 12fb97e, P2 remaining cases, driven through the same sequencing the
 * hooks use (choiceFlow), with the server's answers held open and released in
 * the order the auditor described.
 */
describe("P2 in the flow the hooks run: overlapping saves and lookups", () => {
  function held<T>() {
    let resolve!: (v: T) => void;
    let reject!: (e: unknown) => void;
    const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
    return { promise, resolve, reject };
  }
  function screen(initial: string | null) {
    const p = phone(initial);
    const shown: Array<Record<string, unknown>> = [];
    let state: { saved: string | null; check: string } = { saved: initial, check: "unconfirmed" };
    const flow = choiceFlow(p.store, (s) => { shown.push(s); state = { ...state, ...s }; });
    return { p, flow, shown, get state() { return state; } };
  }
  const tick = () => new Promise((r) => setTimeout(r, 0));

  it("Check again during a pending Stop giving: the stale answer is dropped, screen and cache stay off", async () => {
    const s = screen(MONSON);
    const write = held<{ code: string | null }>();
    const read = held<{ code: string | null }>();
    const saving = s.flow.save(() => write.promise, null, async () => ({ code: null }));
    const rechecking = s.flow.recheck(() => read.promise); // tapped while the write is pending; it reads A before the stop commits
    expect(s.state.check).toBe("checking");
    write.resolve({ code: null });
    await saving;
    expect(s.state).toEqual({ saved: null, check: "confirmed" });
    read.resolve({ code: MONSON }); // the delayed A arrives afterwards
    expect(await rechecking).toBeNull();
    await tick();
    expect(s.state).toEqual({ saved: null, check: "confirmed" });
    expect(s.p.value).toBeNull();
  });

  it("Check again during a pending change to B: the stale A is dropped, screen and cache keep B", async () => {
    const s = screen(MONSON);
    const write = held<{ code: string | null }>();
    const read = held<{ code: string | null }>();
    const saving = s.flow.save(() => write.promise, canyon, async () => ({ code: CANYON }));
    const rechecking = s.flow.recheck(() => read.promise);
    write.resolve({ code: CANYON });
    await saving;
    read.resolve({ code: MONSON });
    expect(await rechecking).toBeNull();
    await tick();
    expect(s.state).toEqual({ saved: CANYON, check: "confirmed" });
    expect(s.p.value).toBe(CANYON);
  });

  it("a save that fails while the first lookup is open: a fresh lookup finishes, never stuck on checking (empty cache)", async () => {
    const s = screen(null);
    const first = held<{ code: string | null }>();
    const initial = s.flow.recheck(() => first.promise);
    expect(s.state.check).toBe("checking");
    const r = await s.flow.save(async () => { throw new Error("offline"); }, canyon, async () => ({ code: null }));
    expect(r?.ok).toBe(false);
    first.resolve({ code: null }); // the original read is discarded ...
    expect(await initial).toBeNull();
    await tick(); // ... and the fresh lookup started by the failed save has answered
    expect(s.state).toEqual({ saved: null, check: "confirmed" });
  });

  it("the same with a cached selection and a server that stays down: unconfirmed, with the copy, so Check again is offered", async () => {
    const s = screen(MONSON);
    const first = held<{ code: string | null }>();
    void s.flow.recheck(() => first.promise);
    const r = await s.flow.save(async () => { throw new Error("offline"); }, null, async () => { throw new Error("offline"); });
    expect(r).toEqual({ ok: false, message: STOP_FAILED });
    first.reject(new Error("offline"));
    await tick();
    expect(s.state).toEqual({ saved: MONSON, check: "unconfirmed" });
    expect(s.p.value).toBe(MONSON);
    // Check again works: the next lookup that succeeds confirms.
    expect(await s.flow.recheck(async () => ({ code: MONSON }))).toBe("confirmed");
    expect(s.state).toEqual({ saved: MONSON, check: "confirmed" });
  });

  it("locking the wallet drops a lookup in flight, and a later recheck still works", async () => {
    const s = screen(null);
    const read = held<{ code: string | null }>();
    const pending = s.flow.recheck(() => read.promise);
    await s.flow.recheck(null);
    expect(s.state.check).toBe("locked");
    read.resolve({ code: MONSON });
    expect(await pending).toBeNull();
    expect(s.p.value).toBeNull();
    expect(await s.flow.recheck(async () => ({ code: CANYON }))).toBe("confirmed");
    expect(s.state).toEqual({ saved: CANYON, check: "confirmed" });
  });
});

/**
 * Audit 0d73639, P4: a save still pending when the screen moves to another
 * wallet, locks or closes belongs to the earlier wallet. It must show nothing,
 * write nothing to the phone's copy, drop none of the new wallet's lookups,
 * and start no lookup of its own.
 */
describe("P4: a pending save from a previous wallet stays silent", () => {
  function held<T>() {
    let resolve!: (v: T) => void;
    let reject!: (e: unknown) => void;
    const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
    return { promise, resolve, reject };
  }
  function screen(initial: string | null) {
    const p = phone(initial);
    let state: { saved: string | null; check: string } = { saved: initial, check: "confirmed" };
    const flow = choiceFlow(p.store, (s) => { state = { ...state, ...s }; });
    return { p, flow, get state() { return state; } };
  }
  const tick = () => new Promise((r) => setTimeout(r, 0));
  /** Wallet B's read, counted so a recovery read for A would show up as an extra call. */
  const counted = (answer: { code: string | null }) => {
    const reads: number[] = [];
    return { reads, read: async () => { reads.push(1); return answer; } };
  };

  it("A's save succeeds after switching to B: only B's result is shown and cached, no recovery read starts", async () => {
    const s = screen(MONSON);
    const write = held<{ code: string | null }>();
    const saving = s.flow.save(() => write.promise, canyon, async () => ({ code: CANYON }));
    s.flow.reset(); // wallet B
    const b = counted({ code: null });
    const bLookup = s.flow.recheck(b.read);
    write.resolve({ code: CANYON }); // the server did save A's choice ...
    expect(await saving).toBeNull(); // ... but it is not this screen's to show
    expect(await bLookup).toBe("confirmed"); // B's lookup was not dropped
    await tick();
    expect(s.state).toEqual({ saved: null, check: "confirmed" });
    expect(s.p.value).toBeNull(); // the phone's copy is B's, not A's
    expect(b.reads).toHaveLength(1); // nothing read for A afterwards
  });

  it("A's save fails after switching to B: B's lookup completes and no recovery read for A starts", async () => {
    const s = screen(null);
    const write = held<{ code: string | null }>();
    const aReads: number[] = [];
    const saving = s.flow.save(() => write.promise, null, async () => { aReads.push(1); return { code: MONSON }; });
    s.flow.reset();
    const b = counted({ code: CANYON });
    const bLookup = s.flow.recheck(b.read);
    write.reject(new Error("offline"));
    expect(await saving).toBeNull();
    expect(await bLookup).toBe("confirmed");
    await tick();
    expect(s.state).toEqual({ saved: CANYON, check: "confirmed" });
    expect(s.p.value).toBe(CANYON);
    expect(aReads).toHaveLength(0);
    expect(b.reads).toHaveLength(1);
  });

  it("locking while A's save is pending: completing it leaves the screen locked, with no lookup and no cache write", async () => {
    for (const outcome of ["success", "failure"] as const) {
      const s = screen(MONSON);
      const write = held<{ code: string | null }>();
      const aReads: number[] = [];
      const saving = s.flow.save(() => write.promise, null, async () => { aReads.push(1); return { code: null }; });
      await s.flow.recheck(null); // locked
      expect(s.state.check).toBe("locked");
      if (outcome === "success") write.resolve({ code: null }); else write.reject(new Error("offline"));
      expect(await saving).toBeNull();
      await tick();
      expect(s.state).toEqual({ saved: MONSON, check: "locked" });
      expect(s.p.value).toBe(MONSON);
      expect(aReads).toHaveLength(0);
    }
  });

  it("the screen closes while A's save is pending: completing it does nothing", async () => {
    const s = screen(null);
    const write = held<{ code: string | null }>();
    const aReads: number[] = [];
    const saving = s.flow.save(() => write.promise, canyon, async () => { aReads.push(1); return { code: CANYON }; });
    s.flow.stop();
    write.resolve({ code: CANYON });
    expect(await saving).toBeNull();
    await tick();
    expect(s.state).toEqual({ saved: null, check: "confirmed" }); // untouched since before the save
    expect(s.p.value).toBeNull();
    expect(aReads).toHaveLength(0);
  });

  it("an ordinary recheck within the same wallet is not a reset: the pending save still wins (P2 kept)", async () => {
    const s = screen(MONSON);
    const write = held<{ code: string | null }>();
    const read = held<{ code: string | null }>();
    const saving = s.flow.save(() => write.promise, null, async () => ({ code: null }));
    const rechecking = s.flow.recheck(() => read.promise);
    write.resolve({ code: null });
    expect(await saving).toEqual({ ok: true, saved: null, message: "Give is off. Store payments go fully to the store." });
    read.resolve({ code: MONSON });
    expect(await rechecking).toBeNull();
    expect(s.state).toEqual({ saved: null, check: "confirmed" });
    expect(s.p.value).toBeNull();
  });
});
