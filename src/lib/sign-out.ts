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

/** Forget the sign-out under way: used when the user leaves the sign-out page
 *  without retrying, and by tests. */
export function abandonSignOut() {
  pendingMemberInPage = false;
  clearHmeSignOutPending();
}

/** Test hook: forget any sign-out remembered in this page (storage untouched). */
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
  // Who is signing out? A current account always governs: a member goes on
  // to honest.money, anyone else does not, and any earlier unfinished member
  // attempt is discarded at that point. Only when there is no current session
  // to read does the remembered membership apply, as the continuation of an
  // earlier attempt whose local session is already gone (retry after
  // "unknown"). It is kept in-page and, as a backup across reloads, in
  // sessionStorage, and retired when the sign-out completes.
  let hmeMember: boolean;
  try {
    const { data } = await auth.getSession();
    if (data.session) {
      hmeMember = Boolean(data.session.user?.app_metadata?.["hme_member_id"]);
      if (!hmeMember) abandonSignOut();
    } else {
      hmeMember = pendingMemberInPage || hasHmeSignOutPending();
    }
  } catch {
    // Unreadable session: continue an earlier member attempt if there was one.
    hmeMember = pendingMemberInPage || hasHmeSignOutPending();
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
