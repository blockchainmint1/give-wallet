import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hmeSiteCode, sendHubEvent, verifyHmeTicket } from "./hme.server";
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
function ticket(changes: Record<string, unknown> = {}) {
  vi.stubEnv("HME_ECOSYSTEM", "audit-test-only-site-key");
  const body = Buffer.from(JSON.stringify({ iss: "honest.money", site: "np-give", minerId: "test-member", email: "test@example.org", nonce: "test-nonce", exp: Math.floor(Date.now() / 1000) + 90, ...changes })).toString("base64url");
  return `${body}.${createHmac("sha256", "audit-test-only-site-key").update(body).digest("hex")}`;
}
it("accepts an np-give ticket from honest.money", async () => expect((await verifyHmeTicket(ticket())).site).toBe("np-give"));
it("rejects the source wallet's pop-wallet ticket", async () => expect(verifyHmeTicket(ticket({ site: "pop-wallet" }))).rejects.toThrow("wrong_ticket_destination"));
it("rejects a ticket for another app", async () => expect(verifyHmeTicket(ticket({ site: "other-app" }))).rejects.toThrow());
it("rejects a ticket from another issuer", async () => expect(verifyHmeTicket(ticket({ iss: "attacker" }))).rejects.toThrow());
it("rejects expired tickets", async () => expect(verifyHmeTicket(ticket({ exp: Math.floor(Date.now() / 1000) - 1 }))).rejects.toThrow());
it("reports activity with matching np-give header and service", async () => {
  vi.stubEnv("HME_ECOSYSTEM", "audit-test-only-site-key");
  const fetch = vi.fn().mockResolvedValue(Response.json({ ok: true }));
  vi.stubGlobal("fetch", fetch);
  await sendHubEvent({ event: "service_used", member_id: "test-member" });
  const init = fetch.mock.calls[0]?.[1] as RequestInit | undefined;
  expect(new Headers(init?.headers).get("X-HME-Site")).toBe("np-give");
  expect(JSON.parse(String(init?.body)).service).toBe("np-give");
});

describe("the site code comes from the HME_SITE_CODE setting", () => {
  it("is np-give when the setting is absent or blank", () => {
    vi.stubEnv("HME_SITE_CODE", "");
    expect(hmeSiteCode()).toBe("np-give");
    vi.stubEnv("HME_SITE_CODE", "   ");
    expect(hmeSiteCode()).toBe("np-give");
  });
  it("uses the setting, trimmed", () => {
    vi.stubEnv("HME_SITE_CODE", " give-wallet\n");
    expect(hmeSiteCode()).toBe("give-wallet");
  });
  it("refuses a value that could not be a site code, rather than send it anywhere", () => {
    for (const bad of ["Give Wallet", "a", "x".repeat(41), "give_wallet", "-give"]) {
      vi.stubEnv("HME_SITE_CODE", bad);
      expect(() => hmeSiteCode()).toThrow("Honest Money site code is not valid");
    }
  });
  it("a ticket for another site code is refused", async () => {
    vi.stubEnv("HME_SITE_CODE", "give-wallet");
    await expect(verifyHmeTicket(ticket())).rejects.toThrow("wrong_ticket_destination");
  });
  it("a ticket that is not JSON is refused as bad_ticket, not a crash", async () => {
    vi.stubEnv("HME_ECOSYSTEM", "audit-test-only-site-key");
    const body = Buffer.from("not json").toString("base64url");
    const sig = createHmac("sha256", "audit-test-only-site-key").update(body).digest("hex");
    await expect(verifyHmeTicket(`${body}.${sig}`)).rejects.toThrow("bad_ticket");
  });
});
