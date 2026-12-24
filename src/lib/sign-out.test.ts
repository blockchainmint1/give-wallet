import { afterEach, describe, expect, it, vi } from "vitest";
import { abandonSignOut, performSignOut, resetSignOutMemory, type SignOutAuth } from "./sign-out";
import { takeHmePromptLogin } from "./hme";

const ORIGIN = "https://wallet.give.nectar-pay.com";
const member = { user: { app_metadata: { hme_member_id: "11111111-1111-4111-8111-111111111111" } } };
const emailUser = { user: { app_metadata: { provider: "email" } } };

/** Fake client: `sessions` is what getSession returns on successive calls. */
function fake(sessions: Array<unknown>, signOut: SignOutAuth["signOut"], readError?: { message: string }): SignOutAuth {
  const queue = [...sessions];
  let reads = 0;
  return {
    getSession: async () => {
      reads += 1;
      const session = (queue.length > 1 ? queue.shift() : queue[0]) as never;
      // The error, when given, is returned on the confirmation read (the second one).
      return reads === 2 && readError ? { data: { session }, error: readError } : { data: { session }, error: null };
    },
    signOut,
  };
}

const store = new Map<string, string>();
afterEach(() => { store.clear(); resetSignOutMemory(); vi.unstubAllGlobals(); });
function stubStorage() {
  vi.stubGlobal("sessionStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  });
}

describe("sign-out sequence", () => {
  it("sends an email/Google user home once the session is gone", async () => {
    const auth = fake([emailUser, null], async () => ({ error: null }));
    expect(await performSignOut(auth, ORIGIN)).toEqual({ kind: "home" });
  });

  it("sends an Honest Money member on to honest.money/logout and flags the next sign-in", async () => {
    stubStorage();
    const auth = fake([member, null], async () => ({ error: null }));
    const out = await performSignOut(auth, ORIGIN);
    expect(out.kind).toBe("honest-money");
    if (out.kind === "honest-money") {
      const u = new URL(out.url);
      expect(u.origin + u.pathname).toBe("https://honest.money/logout");
      expect(u.searchParams.get("return_to")).toBe(`${ORIGIN}/`);
    }
    expect(store.get("hme:prompt-login")).toBe("1");
    // Completed, so nothing about this sign-out lingers for the next account.
    expect(store.has("hme:sign-out-pending")).toBe(false);
  });

  it("reports failure when signOut returns an error and the session remains", async () => {
    stubStorage();
    const auth = fake([member, member], async () => ({ error: { message: "network down" } }));
    expect(await performSignOut(auth, ORIGIN)).toEqual({ kind: "failed", detail: "network down" });
    // Membership is remembered for the retry, but sign-out has not completed,
    // so the next-login prompt is not set yet.
    expect(store.get("hme:sign-out-pending")).toBe("1");
    expect(store.has("hme:prompt-login")).toBe(false);
  });

  it("reports failure when signOut throws and the session remains", async () => {
    const auth = fake([emailUser, emailUser], async () => { throw new Error("fetch failed"); });
    expect(await performSignOut(auth, ORIGIN)).toEqual({ kind: "failed", detail: "fetch failed" });
  });

  it("treats a session that is still present as failure even if signOut claimed success", async () => {
    const auth = fake([emailUser, emailUser], async () => ({ error: null }));
    expect(await performSignOut(auth, ORIGIN)).toEqual({ kind: "failed", detail: "session_still_present" });
  });

  it("completes when the error was only the server refusing an already-dead session", async () => {
    // Supabase clears the local session for 401/403/404 and still returns the error.
    const auth = fake([emailUser, null], async () => ({ error: { message: "session_not_found" } }));
    expect(await performSignOut(auth, ORIGIN)).toEqual({ kind: "home" });
  });

  it("reports unknown, not success, when the read after sign-out throws", async () => {
    stubStorage();
    let calls = 0;
    const auth: SignOutAuth = {
      getSession: async () => { if (++calls === 1) return { data: { session: member as never } }; throw new Error("storage"); },
      signOut: async () => ({ error: null }),
    };
    expect(await performSignOut(auth, ORIGIN)).toEqual({ kind: "unknown", detail: "storage" });
  });

  it("reports unknown when the read resolves with an error and a null session (Honest Money member)", async () => {
    stubStorage();
    const auth = fake([member, null], async () => ({ error: null }), { message: "refresh_token_not_found" });
    expect(await performSignOut(auth, ORIGIN)).toEqual({ kind: "unknown", detail: "refresh_token_not_found" });
  });

  it("reports unknown when the read resolves with an error and a null session (email user)", async () => {
    const auth = fake([emailUser, null], async () => ({ error: null }), { message: "AuthRetryableFetchError" });
    expect(await performSignOut(auth, ORIGIN)).toEqual({ kind: "unknown", detail: "AuthRetryableFetchError" });
  });

  it("retry reaches the expected destination once the state can be confirmed", async () => {
    stubStorage();
    let reads = 0;
    const auth: SignOutAuth = {
      getSession: async () => {
        reads += 1;
        // attempt 1: member, then an errored read; attempt 2: no session either time, error-free
        if (reads === 1) return { data: { session: member as never }, error: null };
        if (reads === 2) return { data: { session: null }, error: { message: "flaky" } };
        return { data: { session: null }, error: null };
      },
      signOut: async () => ({ error: null }),
    };
    expect((await performSignOut(auth, ORIGIN)).kind).toBe("unknown");
    // Second attempt: the local session is already gone, but membership was
    // remembered on attempt 1, so the member still finishes at honest.money/logout.
    const second = await performSignOut(auth, ORIGIN);
    expect(second.kind).toBe("honest-money");
    if (second.kind === "honest-money") expect(new URL(second.url).pathname).toBe("/logout");
  });

  it("finding 4: a completed member sign-out never redirects a later email user in the same tab", async () => {
    stubStorage();
    // 1. Member signs out and completes.
    expect((await performSignOut(fake([member, null], async () => ({ error: null })), ORIGIN)).kind).toBe("honest-money");
    // 2. Someone signs in with email (storage continuous; the next-login prompt was not consumed).
    // 3. Email user signs out: destination is home, not honest.money.
    expect(await performSignOut(fake([emailUser, null], async () => ({ error: null })), ORIGIN)).toEqual({ kind: "home" });
    // The next Honest Money sign-in still asks for credentials exactly once.
    expect(takeHmePromptLogin()).toBe(true);
    expect(takeHmePromptLogin()).toBe(false);
  });

  it("finding 4: an unfinished member sign-out is retired by completion, not carried to the next account", async () => {
    stubStorage();
    const flaky = fake([member, null], async () => ({ error: null }), { message: "flaky" });
    expect((await performSignOut(flaky, ORIGIN)).kind).toBe("unknown");
    expect(store.get("hme:sign-out-pending")).toBe("1");
    // Retry completes at honest.money and retires the marker.
    expect((await performSignOut(fake([null, null], async () => ({ error: null })), ORIGIN)).kind).toBe("honest-money");
    expect(store.has("hme:sign-out-pending")).toBe(false);
    // A later email-only sign-out goes home.
    expect(await performSignOut(fake([emailUser, null], async () => ({ error: null })), ORIGIN)).toEqual({ kind: "home" });
  });

  it("member retry still reaches honest.money when browser storage is unavailable", async () => {
    vi.stubGlobal("sessionStorage", {
      getItem: () => { throw new Error("blocked"); },
      setItem: () => { throw new Error("blocked"); },
      removeItem: () => { throw new Error("blocked"); },
    });
    const flaky = fake([member, null], async () => ({ error: null }), { message: "flaky" });
    expect((await performSignOut(flaky, ORIGIN)).kind).toBe("unknown");
    // Same page, retry: membership is held in page memory.
    expect((await performSignOut(fake([null, null], async () => ({ error: null })), ORIGIN)).kind).toBe("honest-money");
    // And it is forgotten on completion.
    expect(await performSignOut(fake([emailUser, null], async () => ({ error: null })), ORIGIN)).toEqual({ kind: "home" });
  });

  it("finding 4: an abandoned member attempt never redirects a different account that signs in later", async () => {
    stubStorage();
    // 1. Member attempt: local session clears but the confirmation read errors → unknown; pending survives.
    expect((await performSignOut(fake([member, null], async () => ({ error: null }), { message: "flaky" }), ORIGIN)).kind).toBe("unknown");
    expect(store.get("hme:sign-out-pending")).toBe("1");
    // 2. No retry. An email-only account signs in, then signs out in the same tab.
    expect(await performSignOut(fake([emailUser, null], async () => ({ error: null })), ORIGIN)).toEqual({ kind: "home" });
    // 3. Pending state is cleared and no Honest Money prompt was set.
    expect(store.has("hme:sign-out-pending")).toBe(false);
    expect(takeHmePromptLogin()).toBe(false);
  });

  it("finding 4: the same abandoned-attempt sequence with storage blocked on the same page", async () => {
    vi.stubGlobal("sessionStorage", {
      getItem: () => { throw new Error("blocked"); },
      setItem: () => { throw new Error("blocked"); },
      removeItem: () => { throw new Error("blocked"); },
    });
    expect((await performSignOut(fake([member, null], async () => ({ error: null }), { message: "flaky" }), ORIGIN)).kind).toBe("unknown");
    expect(await performSignOut(fake([emailUser, null], async () => ({ error: null })), ORIGIN)).toEqual({ kind: "home" });
    // A member retry afterwards starts from nothing remembered: with no session it goes home.
    expect(await performSignOut(fake([null, null], async () => ({ error: null })), ORIGIN)).toEqual({ kind: "home" });
  });

  it("finding 4: a later member account also governs over an abandoned email attempt (no false negatives)", async () => {
    stubStorage();
    expect((await performSignOut(fake([emailUser, null], async () => ({ error: null }), { message: "flaky" }), ORIGIN)).kind).toBe("unknown");
    expect((await performSignOut(fake([member, null], async () => ({ error: null })), ORIGIN)).kind).toBe("honest-money");
  });

  it("leaving the sign-out page via Back to wallet forgets the attempt", async () => {
    stubStorage();
    expect((await performSignOut(fake([member, null], async () => ({ error: null }), { message: "flaky" }), ORIGIN)).kind).toBe("unknown");
    abandonSignOut();
    expect(store.has("hme:sign-out-pending")).toBe(false);
    // Nothing remembered: a retry with no session goes home rather than to honest.money.
    expect(await performSignOut(fake([null, null], async () => ({ error: null })), ORIGIN)).toEqual({ kind: "home" });
  });

  it("an email user is never sent to honest.money, even after a retry", async () => {
    stubStorage();
    const auth = fake([emailUser, null], async () => ({ error: null }), { message: "flaky" });
    expect((await performSignOut(auth, ORIGIN)).kind).toBe("unknown");
    expect(await performSignOut(fake([null, null], async () => ({ error: null })), ORIGIN)).toEqual({ kind: "home" });
  });
});
