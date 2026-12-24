/**
 * Sign-out sequence shared by /logout. Pure so it can be tested with a fake
 * auth client; the route only renders the outcome.
 *
 * Why it checks twice: Supabase's signOut can return an error (or throw) and
 * leave the local session in place. Leaving the page then, or sending an
 * Honest Money member to honest.money/logout, would tell them they are signed
 * out while this device still holds a live session.
 */
import { clearHmeSignOutPending, hasHmeSignOutPending, hmeLogoutUrl, markHmeSignedOut, markHmeSignOutPending } from "./hme";

/** In-page memory of the sign-out under way, for retries when storage is unavailable. */
let pendingMemberInPage = false;

/** Test hook: forget any sign-out remembered in this page. */
export function resetSignOutMemory() {
  pendingMemberInPage = false;
}

type SessionUser = { app_metadata?: Record<string, unknown> | null } | null | undefined;
/** Supabase returns { data, error }; an error with a null session is an unknown state, not an empty one. */
type SessionResult = { data: { session: { user: SessionUser } | null }; error?: { message?: string } | null };

export type SignOutAuth = {
  getSession(): Promise<SessionResult>;
  signOut(): Promise<{ error: { message?: string } | null }>;
};

export type SignOutOutcome =
  | { kind: "home" }
  | { kind: "honest-money"; url: string }
  /** A session is still present on this device. */
  | { kind: "failed"; detail: string }
  /** The session could not be read after sign-out, so completion is not established. */
  | { kind: "unknown"; detail: string };

export async function performSignOut(auth: SignOutAuth, origin: string): Promise<SignOutOutcome> {
  // Honest Money membership is learned from the session before it is cleared
  // and remembered only for this sign-out (in-page, and in sessionStorage as a
  // pending marker), so a retry after an unconfirmed attempt, when the local
  // session is already gone, still finishes at honest.money/logout. The marker
  // is retired on completion, so a later email-only account in the same tab is
  // never sent to honest.money.
  let hmeMember = pendingMemberInPage || hasHmeSignOutPending();
  try {
    const { data } = await auth.getSession();
    if (data.session?.user?.app_metadata?.["hme_member_id"]) hmeMember = true;
  } catch {
    // No readable session: a local sign-out can still be attempted below.
  }
  if (hmeMember) {
    pendingMemberInPage = true;
    markHmeSignOutPending();
  }

  let detail = "";
  try {
    const { error } = await auth.signOut();
    if (error) detail = error.message || "sign_out_error";
  } catch (e) {
    detail = e instanceof Error && e.message ? e.message : "sign_out_threw";
  }

  // Completion means an error-free read shows no session on this device,
  // whatever signOut reported. A read that errors, or throws, proves nothing
  // either way, so it is reported as unknown rather than as success.
  try {
    const { data, error } = await auth.getSession();
    if (error) return { kind: "unknown", detail: error.message || detail || "session_read_error" };
    if (data.session != null) return { kind: "failed", detail: detail || "session_still_present" };
  } catch (e) {
    return { kind: "unknown", detail: e instanceof Error && e.message ? e.message : detail || "session_read_threw" };
  }

  // Completed: retire the pending marker. For a member, set the independent
  // prompt-login flag so the next Honest Money sign-in asks for credentials once.
  pendingMemberInPage = false;
  clearHmeSignOutPending();
  if (hmeMember) {
    markHmeSignedOut();
    return { kind: "honest-money", url: hmeLogoutUrl(origin) };
  }
  return { kind: "home" };
}
