/** Browser helpers for Sign in with Honest Money + referral tracking. */

const HME = "https://honest.money";
/** Set at sign-out so the next sign-in shows the sign-in box instead of
 *  silently continuing the honest.money session (honest.money/api, "Signing out"). */
const PROMPT_LOGIN_KEY = "hme:prompt-login";
const RETURN_KEY = "hme.sso.return";
const CONFIRM_KEY = "hme.sso.confirm";

/**
 * A place inside this app that sign-in may send the member back to: a path on
 * this site, never another site, and never one of the sign-in pages themselves.
 */
export function safeReturnPath(value: unknown): string | null {
  if (typeof value !== "string" || value.length === 0 || value.length > 512) return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  // No backslashes (some browsers read them as slashes) and no control characters.
  for (let i = 0; i < value.length; i++) if (value[i] === "\\" || value.charCodeAt(i) < 0x20) return null;
  const path = value.split(/[?#]/)[0]!;
  if (path === "/sso" || path === "/login" || path === "/logout" || path.startsWith("/auth/callback")) return null;
  return value;
}

/** The Honest Money sign-in address for this site. `prompt` always shows their sign-in box. */
export function hmeLoginUrl(origin: string, options: { promptLogin?: boolean; prompt?: boolean } = {}) {
  const url = new URL(`${HME}/sso-login`);
  url.searchParams.set("popup", "1");
  if (options.promptLogin || options.prompt) url.searchParams.set("prompt", "login");
  url.searchParams.set("return_to", `${origin}/sso`);
  return url.toString();
}

/** Ends the honest.money session too, then returns the member to this site. */
export function hmeLogoutUrl(origin: string) {
  const url = new URL(`${HME}/logout`);
  url.searchParams.set("return_to", `${origin}/`);
  return url.toString();
}

export function markHmeSignedOut() {
  try { sessionStorage.setItem(PROMPT_LOGIN_KEY, "1"); } catch { /* storage unavailable */ }
}

/** Marks a sign-out that belongs to an Honest Money member while it is in
 *  progress (including retries). Separate from the prompt-login flag: this one
 *  is retired the moment the sign-out completes, so it can never describe a
 *  later account in the same tab. */
const SIGN_OUT_PENDING_KEY = "hme:sign-out-pending";

export function markHmeSignOutPending() {
  try { sessionStorage.setItem(SIGN_OUT_PENDING_KEY, "1"); } catch { /* storage unavailable */ }
}

export function clearHmeSignOutPending() {
  try { sessionStorage.removeItem(SIGN_OUT_PENDING_KEY); } catch { /* storage unavailable */ }
}

/** Peek without consuming: true only while an Honest Money member's sign-out is unfinished. */
export function hasHmeSignOutPending(): boolean {
  try { return sessionStorage.getItem(SIGN_OUT_PENDING_KEY) === "1"; } catch { return false; }
}

/** True once after a sign-out, so the first sign-in afterwards asks for credentials. */
export function takeHmePromptLogin(): boolean {
  try {
    const flagged = sessionStorage.getItem(PROMPT_LOGIN_KEY) === "1";
    if (flagged) sessionStorage.removeItem(PROMPT_LOGIN_KEY);
    return flagged;
  } catch {
    return false;
  }
}

/**
 * A separate sign-in window only suits a desktop browser tab. In the installed
 * app and on phones a second window opens as a browser tab the member is left
 * in, so there the app itself goes to Honest Money and comes back.
 */
export function signInOpensWindow(env: { finePointer: boolean; installed: boolean }): boolean {
  return env.finePointer && !env.installed;
}

function environment() {
  const media = (q: string) => {
    try {
      return window.matchMedia(q).matches;
    } catch {
      return false;
    }
  };
  const nav = navigator as Navigator & { standalone?: boolean };
  return {
    finePointer: media("(pointer: fine)") && !media("(pointer: coarse)"),
    installed: media("(display-mode: standalone)") || media("(display-mode: fullscreen)") || nav.standalone === true,
  };
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const session = (): Store | null => {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
};

/** Remember where the member was, so sign-in can bring them back there. */
export function rememberReturnPath(path: unknown, store: Store | null = session()): void {
  const safe = safeReturnPath(path);
  try {
    if (safe) store?.setItem(RETURN_KEY, safe);
    else store?.removeItem(RETURN_KEY);
  } catch {
    /* storage is optional: without it sign-in returns to the wallet's first screen */
  }
}

/** Where to go after sign-in. Read once, then forgotten. */
export function takeReturnPath(store: Store | null = session()): string {
  try {
    const saved = safeReturnPath(store?.getItem(RETURN_KEY));
    store?.removeItem(RETURN_KEY);
    return saved ?? "/";
  } catch {
    return "/";
  }
}

/**
 * A code has been emailed and this tab is waiting for it. Kept for this tab
 * only, so the member can go and read the email, come back (even to a reloaded
 * page) and still be asked for the code. Holds no secret: the code is in the email.
 */
export type PendingConfirmation = { id: string; sentTo: string; until: number };

export function rememberConfirmation(c: { id: string; sentTo: string; minutes: number }, store: Store | null = session(), now = Date.now()): PendingConfirmation {
  const pending = { id: c.id, sentTo: c.sentTo, until: now + c.minutes * 60_000 };
  try {
    store?.setItem(CONFIRM_KEY, JSON.stringify(pending));
  } catch {
    /* optional: without it a reload means signing in again */
  }
  return pending;
}

export function pendingConfirmation(store: Store | null = session(), now = Date.now()): PendingConfirmation | null {
  try {
    const raw = store?.getItem(CONFIRM_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<PendingConfirmation> | null;
    const ok =
      !!v && typeof v.id === "string" && /^[0-9a-f-]{36}$/i.test(v.id) && typeof v.sentTo === "string" && v.sentTo.length <= 320 &&
      typeof v.until === "number" && v.until > now && v.until <= now + 3600_000;
    if (ok) return { id: v!.id!, sentTo: v!.sentTo!, until: v!.until! };
    store?.removeItem(CONFIRM_KEY);
    return null;
  } catch {
    return null;
  }
}

export function clearConfirmation(store: Store | null = session()): void {
  try {
    store?.removeItem(CONFIRM_KEY);
  } catch {
    /* optional */
  }
}

/**
 * Start Sign in with Honest Money and come back to `returnTo` (default: the
 * page the member is on). Safe to use directly as a click handler. After a
 * sign-out the first sign-in asks for credentials (see markHmeSignedOut).
 */
export function openHmeLogin(returnTo?: unknown, opts: { sameWindow?: boolean; prompt?: boolean } = {}) {
  const here = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  const back = safeReturnPath(typeof returnTo === "string" ? returnTo : here);
  const url = hmeLoginUrl(window.location.origin, { promptLogin: opts.prompt || takeHmePromptLogin() });
  if (!opts.sameWindow && signInOpensWindow(environment())) {
    // The page that asked stays open and picks the session up; nothing to return to.
    const w = window.open(url, "hme-sso", "width=460,height=680");
    if (w) return;
  }
  rememberReturnPath(back);
  window.location.assign(url);
}

/** The ?ref affiliate code saved by honest.money/hm.js (30-day cookie). */
export function hmeRef(): string | null {
  try {
    const incoming = new URL(window.location.href).searchParams.get("ref");
    if (incoming && /^[A-Za-z0-9_-]{1,64}$/.test(incoming)) {
      document.cookie = `hm_ref=${encodeURIComponent(incoming)}; Max-Age=2592000; Path=/; Secure; SameSite=Lax`;
      return incoming;
    }
    const m = document.cookie.match(/(?:^|;\s*)hm_ref=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : null;
  } catch {
    return null;
  }
}
