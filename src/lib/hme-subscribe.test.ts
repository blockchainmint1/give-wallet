import { afterEach, describe, expect, it, vi } from "vitest";
import { HME_SUBSCRIBE_SOURCE, subscribeBody, subscribeInput } from "./hme-subscribe";
import { subscribeOnServer } from "./hme-subscribe.server";

afterEach(() => vi.unstubAllEnvs());

describe("mailing-list input", () => {
  it("normalises a plain email", () => {
    expect(subscribeInput.parse({ email: "  Jane@Example.ORG " }).email).toBe("jane@example.org");
  });
  it("rejects junk, including short addresses the browser's own check accepts", () => {
    for (const email of ["", "jane", "jane@", "@example.org", "a@b", "a".repeat(250) + "@x.io", 42, null]) {
      expect(subscribeInput.safeParse({ email }).success).toBe(false);
    }
  });
  it("sends only email, the wallet host as source, and listed interests", () => {
    const body = subscribeBody({ email: "jane@example.org" });
    expect(body).toEqual({ email: "jane@example.org", source: HME_SUBSCRIBE_SOURCE, interests: ["honest-money", "texitcoin"] });
    expect(HME_SUBSCRIBE_SOURCE).toBe("wallet.give.nectar-pay.com");
    expect(Object.keys(body).sort()).toEqual(["email", "interests", "source"]);
  });
});

describe("server call to honest.money", () => {
  it("refuses quietly when the site key is missing", async () => {
    vi.stubEnv("HME_ECOSYSTEM", "");
    const fetchMock = vi.fn();
    expect(await subscribeOnServer({ email: "jane@example.org" }, fetchMock)).toEqual({ ok: false, reason: "not_configured" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("authenticates with the np-give site key and header", async () => {
    vi.stubEnv("HME_ECOSYSTEM", "audit-test-only-site-key");
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ ok: true, id: "x", status: "active", existing: false }));
    const out = await subscribeOnServer({ email: "jane@example.org" }, fetchMock);
    expect(out).toEqual({ ok: true, existing: false });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://honest.money/api/public/subscribe");
    const headers = new Headers(init.headers);
    expect(headers.get("Authorization")).toBe("Bearer audit-test-only-site-key");
    expect(headers.get("X-HME-Site")).toBe("np-give");
    expect(JSON.parse(String(init.body))).toEqual(subscribeBody({ email: "jane@example.org" }));
  });

  it("sends the configured site code when HME_SITE_CODE names another site (audit P3)", async () => {
    vi.stubEnv("HME_ECOSYSTEM", "audit-test-only-site-key");
    vi.stubEnv("HME_SITE_CODE", "give-wallet");
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ ok: true, id: "x", status: "active", existing: false }));
    await subscribeOnServer({ email: "jane@example.org" }, fetchMock);
    expect(new Headers((fetchMock.mock.calls[0] as [string, RequestInit])[1].headers).get("X-HME-Site")).toBe("give-wallet");
  });

  it("reports an already-subscribed address as existing", async () => {
    vi.stubEnv("HME_ECOSYSTEM", "audit-test-only-site-key");
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ ok: true, id: "x", status: "active", existing: true }));
    expect(await subscribeOnServer({ email: "jane@example.org" }, fetchMock)).toEqual({ ok: true, existing: true });
  });

  it("maps upstream failures without throwing", async () => {
    vi.stubEnv("HME_ECOSYSTEM", "audit-test-only-site-key");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const [status, reason] of [[400, "invalid_email"], [429, "too_many_requests"], [503, "unavailable"], [500, "unavailable"]] as const) {
      const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status }));
      expect(await subscribeOnServer({ email: "jane@example.org" }, fetchMock)).toEqual({ ok: false, reason });
    }
    expect(warn.mock.calls.flat().join(" ")).not.toContain("jane@example.org");
    const thrower = vi.fn().mockRejectedValue(new Error("network"));
    expect(await subscribeOnServer({ email: "jane@example.org" }, thrower)).toEqual({ ok: false, reason: "unavailable" });
    warn.mockRestore();
  });
});
