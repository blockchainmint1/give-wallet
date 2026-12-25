import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { rateLimitForPath } from "./lib/rate-limit.server";
import { runWithExecutionContext } from "./lib/background.server";
import {
  STRIPE_ONRAMP_PATH,
  isStripeOnrampOrigin,
  openerPolicyForDocument,
  stripeDocumentRedirect,
} from "./lib/bridge/stripe-onramp-origin";

type ServerEntry = {
  fetch: (request: Request, options?: { context: { nonce: string } }) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => ((m as { default?: ServerEntry }).default ?? (m as unknown as ServerEntry)),
    );
  }
  return serverEntryPromise;
}

function brandedErrorResponse(): Response {
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isCatastrophicSsrErrorBody(body: string, responseStatus: number): boolean {
  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return false;
  }

  if (!payload || Array.isArray(payload) || typeof payload !== "object") {
    return false;
  }

  const fields = payload as Record<string, unknown>;
  const expectedKeys = new Set(["message", "status", "unhandled"]);
  if (!Object.keys(fields).every((key) => expectedKeys.has(key))) {
    return false;
  }

  return (
    fields.unhandled === true &&
    fields.message === "HTTPError" &&
    (fields.status === undefined || fields.status === responseStatus)
  );
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isCatastrophicSsrErrorBody(body, response.status)) {
    return response;
  }

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return brandedErrorResponse();
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const originRedirect = stripeDocumentRedirect(request);
      if (originRedirect) return Response.redirect(originRedirect, 302);
      const throttled = rateLimitForPath(new URL(request.url).pathname, request.headers);
      if (throttled) return throttled;
      const handler = await getServerEntry();
      const nonce = crypto.randomUUID().replace(/-/g, "");
      const requestHeaders = new Headers(request.headers);
      requestHeaders.set("x-cryptopop-csp-nonce", nonce);
      const securedRequest = new Request(request.url, { method: request.method, headers: requestHeaders, body: request.body, ...(request.body ? { duplex: "half" } : {}) } as RequestInit);
      const response = await runWithExecutionContext(ctx, () => handler.fetch(securedRequest, { context: { nonce } }));
      const normalized = await normalizeCatastrophicSsrResponse(response);
      const headers = new Headers(normalized.headers);
      headers.set("Referrer-Policy", "no-referrer");
      headers.set("X-Content-Type-Options", "nosniff");
      headers.set("Permissions-Policy", "camera=(self), geolocation=(self), microphone=(), payment=()");
      if (!import.meta.env.DEV) headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
      if (headers.get("content-type")?.includes("text/html")) {
        const development = import.meta.env.DEV;
        const requestUrl = new URL(request.url);
        const stripeWindow = requestUrl.pathname === STRIPE_ONRAMP_PATH && isStripeOnrampOrigin(requestUrl.origin);
        // Audit report 29: another site that opens the wallet keeps no handle on it.
        const openerPolicy = openerPolicyForDocument(requestUrl.pathname);
        if (openerPolicy) headers.set("Cross-Origin-Opener-Policy", openerPolicy);
        headers.set("Content-Security-Policy", [
          "default-src 'self'",
          `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'wasm-unsafe-eval'${development ? " 'unsafe-eval'" : ""} https://maps.googleapis.com https://maps.gstatic.com${stripeWindow ? " https://js.stripe.com https://crypto-js.stripe.com" : ""}`,
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://api.fontshare.com",
          "font-src 'self' https://fonts.gstatic.com https://cdn.fontshare.com data:",
          "img-src 'self' https: data: blob:",
          `connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.lovable.app https://*.lovable.dev https://honest.money https://*.honest.money https://give.nectar-pay.com https://app.nectar-pay.com https://mempool.texitcoin.org https://maps.googleapis.com https://maps.gstatic.com https://*.googleapis.com https://*.gstatic.com${stripeWindow ? " https://api.stripe.com https://crypto.link.com" : ""}` + (development ? " ws: wss:" : ""),
          stripeWindow
            ? "frame-src 'self' https://crypto.link.com https://js.stripe.com https://crypto-js.stripe.com https://m.stripe.network"
            : "frame-src 'self' https://*.lovable.dev https://*.lovable.app https://honest.money https://accounts.google.com",
          "worker-src 'self' blob:",
          "object-src 'none'", "base-uri 'self'",
          // Security audit M1 + follow-up: only our own pages and the Lovable editor (lovable.dev,
          // which nobody else can publish on) may frame the live wallet. Anyone can publish on
          // *.lovable.app, so it may never frame production. The dev preview keeps the wider rule
          // so the editor's preview frame keeps working.
          development
            ? "frame-ancestors 'self' https://*.lovable.dev https://*.lovable.app"
            : "frame-ancestors 'self' https://lovable.dev https://*.lovable.dev",
          "form-action 'self' https://honest.money",
        ].join("; "));
      }
      return new Response(normalized.body, { status: normalized.status, statusText: normalized.statusText, headers });
    } catch (error) {
      console.error(error);
      return brandedErrorResponse();
    }
  },
};
