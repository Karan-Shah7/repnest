"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { accountsOn, explain, supabase } from "@/lib/account";
import { type LinkKind, readLink } from "@/lib/email-link";
import { nextPage } from "@/lib/profile";
import { endDemo } from "@/lib/store";
import { EmailLink } from "./EmailLink";
import { Logo } from "./Logo";
import { useSession } from "./Session";

type Result = "ok" | "cancelled" | "expired" | "other-browser" | "failed";
let running: Promise<Result> | undefined; // The code in the link works once, so it is only ever sent once.

async function finish(query: URLSearchParams): Promise<Result> {
  if (!accountsOn) return "failed";
  if (query.get("error")) return query.get("error_code") === "otp_expired" ? "expired" : query.get("error") === "access_denied" ? "cancelled" : "failed";
  const code = query.get("code");
  if (!code) return "failed";
  const { error } = await (await supabase()).auth.exchangeCodeForSession(code);
  if (!error) return "ok";
  return /verifier/i.test(`${error.code} ${error.name} ${error.message}`) ? "other-browser" : "failed";
}

const SAY: Record<Exclude<Result, "ok">, [string, string]> = {
  cancelled: ["You are not logged in", "Google sign-in was cancelled. You can try again or use your email."],
  expired: ["This link has run out", "Links work once and only for a short time. Ask for a new one from the login page."],
  "other-browser": ["Almost there", "You opened the link in a different browser. If you were creating an account, your email is now confirmed, so just log in. If you were resetting your password, open the link in the browser where you asked for it."],
  failed: ["That did not work", "Go back to the login page and try again."],
};

export function AuthReturn() {
  const router = useRouter();
  const { enter } = useSession();
  const [result, setResult] = useState<Result | null>(null);
  const [link, setLink] = useState<{ token: string; kind: LinkKind } | null>(null);
  const [reset, setReset] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let here = true;
    endDemo();
    const found = accountsOn ? readLink(location.search) : null;
    if (found) { setLink(found); return; }
    const query = new URLSearchParams(location.search), choose = query.get("next") === "password";
    running ??= finish(query).catch(() => "failed" as const);
    void running.then(async (r) => {
      if (!here) return;
      if (r === "ok") {
        history.replaceState(null, "", "/auth");
        await enter();
        if (!here) return;
        if (choose) setReset(true); else { running = undefined; router.replace(nextPage()); return; }
      }
      running = undefined;
      setResult(r);
    });
    return () => { here = false; };
  }, [enter, router]);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) { setError("Use at least 8 characters."); return; }
    setBusy(true);
    try {
      const { error } = await (await supabase()).auth.updateUser({ password });
      if (error && error.code !== "same_password") throw error;
      router.replace(nextPage());
    } catch (e) { setError(explain(e)); setBusy(false); }
  };

  return (
    <main className="login">
      <Link href="/" aria-label="RepNest home"><Logo size={34} /></Link>
      {link ? <EmailLink {...link} /> : !result ? <p className="help" role="status">Logging you in</p> : result !== "ok" ? (
        <><h1 className="wide">{SAY[result][0]}</h1><p className="help">{SAY[result][1]}</p><Link className="btn btn-wide" href="/login">Go to login</Link></>
      ) : reset && (
        <><h1 className="wide">Choose a new password</h1>
          <form onSubmit={save} noValidate>
            <label className="field">New password<small>At least 8 characters</small><input type="password" autoComplete="new-password" value={password} maxLength={72} aria-invalid={!!error} aria-describedby={error ? "new-error" : undefined} onChange={(e) => setPassword(e.target.value)} />{error && <span className="error" id="new-error" role="alert">{error}</span>}</label>
            <button className="btn btn-wide" disabled={busy}>{busy ? "One moment" : "Save password"}</button>
          </form></>
      )}
    </main>
  );
}
