import { createServerFn } from "@tanstack/react-start";
import { subscribeInput, type SubscribeResult } from "./hme-subscribe";

/**
 * Adds an email to the Honest Money mailing list on the member's request.
 * The per-site key and site header stay here on the server (AGENTS.md: HME
 * requests share the public site identity; the key only lives in server handlers).
 */
export const subscribeToHonestMoney = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const parsed = subscribeInput.safeParse(d);
    if (!parsed.success) throw new Error("invalid_email");
    return parsed.data;
  })
  .handler(async ({ data }): Promise<SubscribeResult> => {
    const { getRequestHeaders, setResponseHeader } = await import("@tanstack/react-start/server");
    setResponseHeader("Cache-Control", "no-store");
    const { clientIp, checkRateLimit } = await import("./rate-limit.server");
    // Someone's inbox is at stake: a few sign-ups a minute per address is plenty.
    const ip = clientIp(getRequestHeaders() as unknown as Headers);
    if (!checkRateLimit(`hme-subscribe:${ip}`, { limit: 5, windowMs: 10 * 60_000 }).allowed) {
      return { ok: false, reason: "too_many_requests" };
    }
    const { subscribeOnServer } = await import("./hme-subscribe.server");
    return subscribeOnServer(data);
  });
