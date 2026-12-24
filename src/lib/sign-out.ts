/**
 * Sign-out sequence shared by /logout. Pure so it can be tested with a fake
 * auth client; the route only renders the outcome.
 *
 * Why it checks twice: Supabase's signOut can return an error (or throw) and
 * leave the local session in place. Leaving the page then, or sending an
 * Honest Money member to honest.money/logout, would tell them they are signed
 * out while this device still holds a live session.
 */
import { hmeLogoutUrl, markHmeSignedOut } from "./hme";

type SessionUser = { app_metadata?: Record<string, unknown> | null } | null | undefined;
type SessionResult = { data: { session: { user: SessionUser } | null } };

export type SignOutAuth = {
  getSession(): Promise<SessionResult>;
  signOut(): Promise<{ error: { message?: string } | null }>;
};

export type SignOutOutcome =
  | { kind: "home" }
  | { kind: "honest-money"; url: string }
  | { kind: "failed"; detail: string };

export async function performSignOut(auth: SignOutAuth, origin: string): Promise<SignOutOutcome> {
  let hmeMember = false;
  try {
    const { data } = await auth.getSession();
    hmeMember = Boolean(data.session?.user?.app_metadata?.["hme_member_id"]);
  } catch {
    // No readable session: a local sign-out can still be attempted below.
  }

  let detail = "";
  try {
    const { error } = await auth.signOut();
    if (error) detail = error.message || "sign_out_error";
  } catch (e) {
    detail = e instanceof Error && e.message ? e.message : "sign_out_threw";
  }

  // Completion means no session remains on this device, whatever signOut reported.
  let remaining = true;
  try {
    const { data } = await auth.getSession();
    remaining = data.session != null;
  } catch {
    remaining = true;
  }
  if (remaining) return { kind: "failed", detail: detail || "session_still_present" };

  if (hmeMember) {
    markHmeSignedOut();
    return { kind: "honest-money", url: hmeLogoutUrl(origin) };
  }
  return { kind: "home" };
}
