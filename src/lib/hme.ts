/** Browser helpers for Sign in with Honest Money + referral tracking. */

const HME = "https://honest.money";
/** Set at sign-out so the next sign-in shows the sign-in box instead of
 *  silently continuing the honest.money session (honest.money/api, "Signing out"). */
const PROMPT_LOGIN_KEY = "hme:prompt-login";

export function hmeLoginUrl(origin: string, options: { promptLogin?: boolean } = {}) {
  const url = new URL(`${HME}/sso-login`);
  url.searchParams.set("popup", "1");
  if (options.promptLogin) url.searchParams.set("prompt", "login");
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

/** Opens the honest.money login popup; falls back to a full-page redirect. */
export function openHmeLogin() {
  const url = hmeLoginUrl(window.location.origin, { promptLogin: takeHmePromptLogin() });
  const w = window.open(url, "hme-sso", "width=460,height=680");
  if (!w) window.location.href = url;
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
