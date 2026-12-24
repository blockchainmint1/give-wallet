import { describe, expect, it } from "vitest";
import { CONNECTION_MESSAGE, subscribeNote } from "./hme-subscribe-messages";

describe("mailing-list form messages", () => {
  it("thanks a new and an existing subscriber differently", () => {
    expect(subscribeNote({ ok: true, existing: false }).tone).toBe("ok");
    expect(subscribeNote({ ok: true, existing: true }).text).toMatch(/already on the list/);
  });
  it("keeps the validation message for the validation result only", () => {
    expect(subscribeNote({ ok: false, reason: "invalid_email" }).text).toMatch(/email address/);
    for (const reason of ["too_many_requests", "not_configured", "unavailable"] as const) {
      expect(subscribeNote({ ok: false, reason }).text).not.toMatch(/look like an email/);
    }
  });
  it("tells a member with a valid address to retry when the wallet could not be reached", () => {
    expect(CONNECTION_MESSAGE).toMatch(/try again/i);
    expect(CONNECTION_MESSAGE).not.toMatch(/email/i);
  });
});
