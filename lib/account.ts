// Talks to Supabase: signing in, and copying saved items to and from the account.
// The publishable key is meant to be seen in a browser. What it can reach is limited by the rules in supabase/setup.sql.
import type { SupabaseClient } from "@supabase/supabase-js";
import { newId } from "./my-recipes.ts";
import { KEYS } from "./store.ts";
import { type Items, gather, mark, merge, readMeta, readRaw, spread, tidy, wipe, writeMeta, writeRaw } from "./sync.ts";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
/** False until the project's address and key are set, so the rest of the site works without accounts. */
export const accountsOn = /^https?:\/\//.test(URL_) && KEY !== "" && !KEY.startsWith("sb_secret_");

let made: Promise<SupabaseClient> | undefined;
/** The library is only downloaded when someone signs in or is signed in. */
export const supabase = () => (made ??= import("@supabase/supabase-js").then(({ createClient }) =>
  createClient(URL_, KEY, { auth: { flowType: "pkce", storageKey: KEYS.session, detectSessionInUrl: false } })).catch((e) => { made = undefined; throw e; })); // A failed download is tried again next time.

/** Google is asked about first, because Supabase shows a raw error page when it is not switched on. */
export async function checkGoogle() {
  const answer = await fetch(`${URL_}/auth/v1/settings`, { headers: { apikey: KEY } });
  if (answer.ok && (await answer.json()).external?.google === false) throw { code: "provider_disabled" };
}

export const maybeSignedIn = () => { try { return accountsOn && !!localStorage.getItem(KEYS.session); } catch { return false; } };

let round = 0;
/** Called when someone logs out, so a copy that is still on its way cannot put their data back in this browser. */
export const stopCopies = () => { round++; };

/** Copies changes both ways. Returns whether this browser received anything new. Throws when it could not finish. */
async function copy(user: string, started: number): Promise<boolean> {
  const db = await supabase();
  const { data, error } = await db.from("saved_items").select("key,data").limit(1000);
  if (error) throw error;
  if (started !== round || !maybeSignedIn()) throw new Error("logged out");
  const there: Items = {}, damaged: string[] = [];
  for (const row of data as { key: string; data: unknown }[]) { const item = tidy(row.key, row.data); if (item) there[row.key] = item; else damaged.push(row.key); }

  // From here to the last write nothing waits, so a change made during the download is included.
  let meta = readMeta();
  if (meta && meta.user !== user) { wipe(); meta = null; } // Left behind by someone else whose sign-in ran out.
  const { items, lost } = gather(readRaw());
  // A damaged item in the account is not a deletion. Forgetting its mark lets a good copy here replace it.
  for (const key of damaged) delete meta?.marks[key];
  const m = merge(items, there, meta?.marks ?? {}, lost, newId);
  if (m.took) writeRaw(spread(m.local));
  writeMeta({ user, marks: m.marks });

  const send = Object.entries(m.send);
  // Workouts and food go on their own. A database set up before they existed refuses them, and that must not hold back the rest.
  const group = (key: string) => /^(workout|food)/.exec(key)?.[0] ?? "";
  const refused = new Map<string, unknown>();
  for (const name of ["", "workout", "food"]) {
    const part = send.filter(([key]) => group(key) === name);
    if (!part.length) continue;
    const { error } = await db.from("saved_items").upsert(part.map(([key, item]) => ({ user_id: user, key, data: item })), { onConflict: "user_id,key" });
    if (error && !name) throw error;
    if (error) refused.set(name, error);
  }
  if (m.remove.length) {
    const { error } = await db.from("saved_items").delete().eq("user_id", user).in("key", m.remove);
    if (error) throw error;
  }
  const after = readMeta();
  if (after?.user === user && (send.length || m.remove.length)) {
    for (const [key, item] of send) if (!refused.has(group(key))) after.marks[key] = mark(item);
    for (const key of m.remove) delete after.marks[key];
    writeMeta(after);
  }
  for (const error of refused.values()) throw error;
  return m.took;
}

/** One copy at a time, also across open tabs. */
export function sync(user: string): Promise<boolean> {
  const started = round;
  return navigator.locks ? navigator.locks.request("repnest-sync", () => copy(user, started)) as Promise<boolean> : copy(user, started);
}

/** Catches typing slips. Only the emailed link can prove that an address is real. */
export const looksLikeEmail = (text: string) => text.length <= 254 && /^[^\s@,;:<>()[\]"\\]+@([\p{L}\d]([\p{L}\d-]*[\p{L}\d])?\.)+[\p{L}\d-]*\p{L}[\p{L}\d-]*$/u.test(text) && !/\.\.|^\.|\.@/.test(text);

const SAY: Record<string, string> = {
  invalid_credentials: "That email and password do not match. Check them, or reset your password.",
  email_not_confirmed: "Your email is not confirmed yet. Open the link we sent you, then log in.",
  user_already_exists: "There is already an account with this email. Log in instead.",
  email_exists: "There is already an account with this email. Log in instead.",
  weak_password: "Choose a stronger password, with at least 8 characters.",
  same_password: "This is already your password. Choose a new one.",
  over_email_send_rate_limit: "Too many emails were sent. Wait an hour and try again, or continue with Google.",
  over_request_rate_limit: "Too many tries. Wait a few minutes, then try again.",
  email_address_invalid: "This email address is not accepted. Check it for a typing slip.",
  validation_failed: "That email address does not look right. Check it for a typing slip.",
  email_address_not_authorized: "We cannot send email to this address yet. Continue with Google instead.",
  signup_disabled: "New accounts are switched off right now.",
  provider_disabled: "Google sign-in is not switched on yet. Use your email instead.",
};
/** An error in words for the person. */
export function explain(error: unknown): string {
  const e = (error ?? {}) as { code?: string; name?: string; status?: number; message?: string };
  if (e.code === "over_email_send_rate_limit" && /after \d+ seconds?/.test(e.message ?? "")) return "We just sent you an email. Check your inbox, or wait a minute before asking for another.";
  if (e.code && SAY[e.code]) return SAY[e.code];
  if (e.name === "AuthRetryableFetchError" || /fetch|network/i.test(e.message ?? "")) return "We could not reach the server. Check your internet connection and try again.";
  return "Something went wrong on our side. Please try again in a minute.";
}
