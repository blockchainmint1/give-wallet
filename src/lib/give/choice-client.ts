import { CHOSEN_CHARITY_KEY, type Charity } from "./charities";

/** Where this phone keeps its own copy of the choice. */
export type ChoiceStore = { get: () => string | null; set: (code: string | null) => void };

/** This phone's own copy of the choice. Storage can be blocked or full; neither is ever an error here. */
export const phoneChoiceStore: ChoiceStore = {
  get: () => {
    try {
      return localStorage.getItem(CHOSEN_CHARITY_KEY);
    } catch {
      return null;
    }
  },
  set: (code) => {
    try {
      if (code) localStorage.setItem(CHOSEN_CHARITY_KEY, code);
      else localStorage.removeItem(CHOSEN_CHARITY_KEY);
    } catch {
      /* the cache is a convenience; the server's answer is what counts */
    }
  },
};

// A store handed in from elsewhere may still throw; the cache is never allowed to change what the server said.
function cached(store: ChoiceStore): string | null {
  try {
    return store.get();
  } catch {
    return null;
  }
}
function remember(store: ChoiceStore, code: string | null): void {
  try {
    store.set(code);
  } catch {
    /* optional */
  }
}

/**
 * How sure the page is about the saved choice:
 * - checking: asking the server now
 * - confirmed: the server answered
 * - unconfirmed: the server could not be asked or could not answer; what is shown is this phone's copy
 * - locked: the wallet is locked, so the server has not been asked
 */
export type ServerCheck = "checking" | "confirmed" | "unconfirmed" | "locked";

/**
 * Ask the server for the saved choice. Only a real answer changes this
 * phone's copy. When the server cannot answer, the copy is kept and the
 * result is marked unconfirmed, so the page never presents a failed check as
 * "no cause picked". When neither the server nor the copy can be read, the
 * answer is an unconfirmed "nothing known".
 *
 * `stillWanted` says whether the caller still cares when the answer arrives:
 * a lookup overtaken by a newer save or a wallet change must not write its
 * older answer over the phone's copy.
 */
export async function loadChoice(
  read: () => Promise<{ code: string | null }>,
  store: ChoiceStore,
  stillWanted: () => boolean = () => true,
): Promise<{ saved: string | null; check: "confirmed" | "unconfirmed" }> {
  let r: { code: string | null };
  try {
    r = await read();
  } catch {
    return { saved: cached(store), check: "unconfirmed" };
  }
  if (stillWanted()) remember(store, r.code);
  return { saved: r.code, check: "confirmed" };
}

export const STOP_FAILED = "Couldn't turn Give off. Your cause is still saved, so please try again.";

/**
 * Save a new choice, or clear it (next = null). The phone's copy and the
 * success message change only after the server confirms. On failure nothing
 * changes here, and the message says so. The server's answer is final: a
 * phone whose storage refuses the copy is still told the truth.
 */
export async function changeChoice(
  write: (code: string | null) => Promise<{ code: string | null }>,
  store: ChoiceStore,
  next: Charity | null,
): Promise<{ ok: true; saved: string | null; message: string } | { ok: false; message: string }> {
  let r: { code: string | null };
  try {
    r = await write(next?.code ?? null);
    // Clearing must come back empty, and choosing must come back with a choice; anything else is not a success.
    if (next === null ? r.code !== null : !r.code) throw new Error("unexpected_answer");
  } catch (e) {
    if (next === null) return { ok: false, message: STOP_FAILED };
    const detail = e instanceof Error && e.message && e.message !== "unexpected_answer" ? e.message : "Couldn't save your Give choice. Please try again.";
    return { ok: false, message: detail };
  }
  remember(store, r.code);
  return { ok: true, saved: r.code, message: next ? `You're supporting ${next.name}` : "Give is off. Store payments go fully to the store." };
}

/**
 * Keeps only the newest of several lookups. `start()` returns a check that is
 * true until a later `start()` or `invalidate()`; a save or a wallet change
 * invalidates every lookup still in flight.
 */
export function latestOnly(): { start: () => () => boolean; invalidate: () => void } {
  let n = 0;
  return {
    start: () => {
      const mine = ++n;
      return () => n === mine;
    },
    invalidate: () => {
      n++;
    },
  };
}
