import { afterEach, describe, expect, it, vi } from "vitest";
import { hmeLoginUrl, hmeLogoutUrl, markHmeSignedOut, takeHmePromptLogin } from "./hme";

const ORIGIN = "https://wallet.give.nectar-pay.com";

describe("Sign in with Honest Money URLs", () => {
  it("opens the popup login and returns to this site's /sso page", () => {
    const url = new URL(hmeLoginUrl(ORIGIN));
    expect(url.origin + url.pathname).toBe("https://honest.money/sso-login");
    expect(url.searchParams.get("popup")).toBe("1");
    expect(url.searchParams.get("return_to")).toBe(`${ORIGIN}/sso`);
    expect(url.searchParams.has("prompt")).toBe(false);
  });

  it("asks for credentials with prompt=login after a sign-out", () => {
    expect(new URL(hmeLoginUrl(ORIGIN, { promptLogin: true })).searchParams.get("prompt")).toBe("login");
  });

  it("ends the honest.money session and comes back to the wallet home", () => {
    const url = new URL(hmeLogoutUrl(ORIGIN));
    expect(url.origin + url.pathname).toBe("https://honest.money/logout");
    expect(url.searchParams.get("return_to")).toBe(`${ORIGIN}/`);
  });
});

describe("prompt-login flag", () => {
  const store = new Map<string, string>();
  afterEach(() => { store.clear(); vi.unstubAllGlobals(); });

  it("is set by a sign-out and consumed by exactly one sign-in", () => {
    vi.stubGlobal("sessionStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
    });
    expect(takeHmePromptLogin()).toBe(false);
    markHmeSignedOut();
    expect(takeHmePromptLogin()).toBe(true);
    expect(takeHmePromptLogin()).toBe(false);
  });

  it("fails quietly without storage", () => {
    vi.stubGlobal("sessionStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); }, removeItem: () => {} });
    markHmeSignedOut();
    expect(takeHmePromptLogin()).toBe(false);
  });
});
