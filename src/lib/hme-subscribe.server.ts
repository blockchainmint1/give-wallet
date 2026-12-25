/** Server-only: posts a mailing-list sign-up to honest.money with the site key. */
import { hmeSiteCode } from "./hme.server";
import { HME_SUBSCRIBE_URL, subscribeBody, type SubscribeInput, type SubscribeResult } from "./hme-subscribe";

export async function subscribeOnServer(input: SubscribeInput, fetchImpl: typeof fetch = fetch): Promise<SubscribeResult> {
  const key = process.env["HME_ECOSYSTEM"];
  if (!key) return { ok: false, reason: "not_configured" };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10_000);
  try {
    const res = await fetchImpl(HME_SUBSCRIBE_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "X-HME-Site": hmeSiteCode(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(subscribeBody(input)),
      signal: ctrl.signal,
    });
    if (res.status === 400) return { ok: false, reason: "invalid_email" };
    if (res.status === 429) return { ok: false, reason: "too_many_requests" };
    if (!res.ok) {
      // Status only: never the address, never the key.
      console.warn("[hme subscribe]", res.status);
      return { ok: false, reason: "unavailable" };
    }
    const json = (await res.json().catch(() => null)) as { ok?: unknown; existing?: unknown } | null;
    if (!json || json.ok !== true) return { ok: false, reason: "unavailable" };
    return { ok: true, existing: json.existing === true };
  } catch {
    return { ok: false, reason: "unavailable" };
  } finally {
    clearTimeout(timer);
  }
}
