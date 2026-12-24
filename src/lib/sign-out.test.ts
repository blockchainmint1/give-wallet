import { afterEach, describe, expect, it, vi } from "vitest";
import { performSignOut, type SignOutAuth } from "./sign-out";

const ORIGIN = "https://wallet.give.nectar-pay.com";
const member = { user: { app_metadata: { hme_member_id: "11111111-1111-4111-8111-111111111111" } } };
const emailUser = { user: { app_metadata: { provider: "email" } } };

/** Fake client: `sessions` is what getSession returns on successive calls. */
function fake(sessions: Array<unknown>, signOut: SignOutAuth["signOut"]): SignOutAuth {
  const queue = [...sessions];
  return {
    getSession: async () => ({ data: { session: (queue.length > 1 ? queue.shift() : queue[0]) as never } }),
    signOut,
  };
}

const store = new Map<string, string>();
afterEach(() => { store.clear(); vi.unstubAllGlobals(); });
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
  });

  it("reports failure when signOut returns an error and the session remains", async () => {
    stubStorage();
    const auth = fake([member, member], async () => ({ error: { message: "network down" } }));
    expect(await performSignOut(auth, ORIGIN)).toEqual({ kind: "failed", detail: "network down" });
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

  it("never redirects to honest.money when the session cannot be read afterwards", async () => {
    let calls = 0;
    const auth: SignOutAuth = {
      getSession: async () => { if (++calls === 1) return { data: { session: member as never } }; throw new Error("storage"); },
      signOut: async () => ({ error: null }),
    };
    expect((await performSignOut(auth, ORIGIN)).kind).toBe("failed");
  });
});
