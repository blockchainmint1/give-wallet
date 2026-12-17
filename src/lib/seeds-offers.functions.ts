import { createServerFn } from "@tanstack/react-start";
import { parseSeedsOffers, SEEDS_OFFERS_URL, type SeedsOffers } from "./seeds-offers";

/** Public read of TSD for sale on Seeds. No wallet data is sent. */
export const listSeedsTsdOffers = createServerFn({ method: "GET" }).handler(async (): Promise<SeedsOffers> => {
  try {
    const res = await fetch(SEEDS_OFFERS_URL, {
      headers: { Accept: "application/json" },
      // "manual", not "error": the published runtime rejects "error" outright. A redirect is then a non-OK reply.
      redirect: "manual",
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return { status: "unavailable" };
    return { status: "ok", offers: parseSeedsOffers(await res.json()) };
  } catch (e) {
    console.warn("[seeds offers] read failed", e instanceof Error ? e.name : "");
    return { status: "unavailable" };
  }
});
