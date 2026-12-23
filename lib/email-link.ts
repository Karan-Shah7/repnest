// Links in our emails. They work in any browser, and are only used up when the person presses the button on the page.
import type { SupabaseClient } from "@supabase/supabase-js";
import { KEYS } from "./store.ts";

export type LinkKind = "email" | "recovery";
/** Reads the address our emails point to. Null when this is some other visit. */
export function readLink(search: string): { token: string; kind: LinkKind } | null {
  const query = new URLSearchParams(search), token = query.get("token_hash"), kind = query.get("type");
  return token && (kind === "email" || kind === "recovery") ? { token, kind } : null;
}

const same = (email: string) => email.trim().toLowerCase();
/** Remembers which address asked for an email in this browser. */
export const remember = (email: string) => { try { localStorage.setItem(KEYS.asked, same(email)); } catch { /* The link still works. The person logs in afterwards. */ } };
/** True once, when this browser asked for the email.
 *  Only then may a link log someone in. Otherwise a stranger could send their own link, and details saved here would be copied to the stranger's account. */
export function askedHere(email: string | undefined) {
  try {
    if (!email || localStorage.getItem(KEYS.asked) !== same(email)) return false;
    localStorage.removeItem(KEYS.asked);
    return true;
  } catch { return false; }
}

/** Uses the link up. The sign-in it gives stays in memory, so it never replaces whoever is logged in here. Null when the link has run out. */
export async function openLink(token: string, kind: LinkKind): Promise<SupabaseClient["auth"] | null> {
  const { createClient } = await import("@supabase/supabase-js");
  const { auth } = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "repnest.link" } });
  const { error } = await auth.verifyOtp({ token_hash: token, type: kind });
  if (error?.code === "otp_expired") return null;
  if (error) throw error;
  return auth;
}
