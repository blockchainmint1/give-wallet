import { createFileRoute } from "@tanstack/react-router";
import { StripeOnrampWindow } from "@/components/wallet/stripe-onramp-window";

export const Route = createFileRoute("/stripe-onramp-window")({
  head: () => ({
    meta: [
      { title: "Secure Stripe purchase — NectarGIVE" },
      { name: "description", content: "An isolated Stripe purchase window for a NectarGIVE wallet's verified USDC receiving address." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Secure Stripe purchase — NectarGIVE" },
      { property: "og:description", content: "An isolated Stripe purchase window for a verified NectarGIVE top-up." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StripeOnrampWindow,
});
