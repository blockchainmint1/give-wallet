import { useEffect, useRef } from "react";
import {
  loadStripeOnramp,
  type OnrampSession,
  type OnrampSessionResult,
  type OnrampUIEventMap,
} from "@stripe/crypto";

/** Browser-only subtree: Stripe's required remote scripts load after a purchase tap. */
export default function StripeOnrampClient({
  publishableKey,
  clientSecret,
  onReady,
  onChange,
  onError,
}: {
  publishableKey: string;
  clientSecret: string;
  onReady: () => void;
  onChange: (session: OnrampSessionResult) => void;
  onError: () => void;
}) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    let cancelled = false;
    let session: OnrampSession | null = null;
    const handleReady = (event: OnrampUIEventMap["onramp_ui_loaded"]) => {
      onReady();
      onChange(event.payload.session);
    };
    const handleUpdate = (event: OnrampUIEventMap["onramp_session_updated"]) => {
      onChange(event.payload.session);
    };

    void loadStripeOnramp(publishableKey)
      .then((onramp) => {
        if (cancelled) return;
        if (!onramp) {
          console.warn("[stripe onramp] browser loader returned no widget");
          onError();
          return;
        }
        element.innerHTML = "";
        session = onramp.createSession({ clientSecret, appearance: { theme: "dark" } });
        session.addEventListener("onramp_ui_loaded", handleReady);
        session.addEventListener("onramp_session_updated", handleUpdate);
        session.mount(element);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        console.warn("[stripe onramp] widget initialization failed", error instanceof Error ? error.name : "unknown");
        onError();
      });

    return () => {
      cancelled = true;
      session?.removeEventListener("onramp_ui_loaded", handleReady);
      session?.removeEventListener("onramp_session_updated", handleUpdate);
      element.innerHTML = "";
    };
  }, [publishableKey, clientSecret, onReady, onChange, onError]);

  return <div ref={container} className="min-h-[420px] w-full rounded-2xl bg-background" data-testid="stripe-onramp-widget" />;
}
