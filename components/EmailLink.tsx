"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useRef, useState } from "react";
import { explain, supabase } from "@/lib/account";
import { type LinkKind, askedHere, openLink } from "@/lib/email-link";
import { nextPage } from "@/lib/profile";
import { useSession } from "./Session";

const DONE: Record<LinkKind, [string, string]> = {
  email: ["Your email is confirmed", "Now log in with your email and the password you chose. You can do this on any device."],
  recovery: ["Your new password is saved", "Now log in with it. You can do this on any device."],
};
const EXPIRED: Record<LinkKind, string> = {
  email: "Links work once and only for a short time. If you have already confirmed your email, just log in. If not, create your account again and we will send a new link.",
  recovery: "Links work once and only for a short time. On the login page, choose “Forgot your password?” to get a new one.",
};

export function EmailLink({ token, kind }: { token: string; kind: LinkKind }) {
  const router = useRouter();
  const { enter } = useSession();
  const [step, setStep] = useState<"ask" | "done" | "expired">("ask");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const opened = useRef<Awaited<ReturnType<typeof openLink>>>(null); // Kept, so a refused password can be tried again without a new link.

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (kind === "recovery" && password.length < 8) { setError("Use at least 8 characters."); document.getElementById("new-password")?.focus(); return; }
    setBusy(true);
    try {
      const auth = opened.current ??= await openLink(token, kind);
      history.replaceState(null, "", "/auth");
      if (!auth) { setStep("expired"); return; }
      if (kind === "recovery") {
        const { error } = await auth.updateUser({ password });
        if (error && error.code !== "same_password") throw error;
      }
      const { session } = (await auth.getSession()).data;
      if (session && askedHere(session.user.email)) {
        const { error } = await (await supabase()).auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token });
        if (!error) { await enter(); router.replace(nextPage()); return; }
      }
      await auth.signOut({ scope: "local" }).catch(() => {});
      setStep("done");
    } catch (e) { setError(explain(e)); setBusy(false); }
  };

  if (step !== "ask") return (
    <div role="status">
      <h1 className="wide">{step === "done" ? DONE[kind][0] : "This link has run out"}</h1>
      <p className="help">{step === "done" ? DONE[kind][1] : EXPIRED[kind]}</p>
      <div className="login-more"><Link className="btn btn-wide" href={step === "expired" && kind === "email" ? "/login?new=1" : "/login"}>{step === "expired" && kind === "email" ? "Create account or log in" : "Go to login"}</Link></div>
    </div>
  );
  return (
    <>
      <h1 className="wide">{kind === "email" ? "Confirm your email" : "Choose a new password"}</h1>
      {kind === "email" && <p className="help">Press the button and your RepNest account is ready.</p>}
      <form onSubmit={submit} noValidate>
        {kind === "recovery" && (
          <div className="field"><label htmlFor="new-password">New password<small>At least 8 characters</small></label>
            <span className="with-btn"><input id="new-password" type={visible ? "text" : "password"} autoComplete="new-password" value={password} maxLength={72} aria-invalid={!!error} aria-describedby={error ? "link-error" : undefined} onChange={(e) => setPassword(e.target.value)} /><button type="button" aria-pressed={visible} aria-label="Show password" onClick={() => setVisible(!visible)}>{visible ? "Hide" : "Show"}</button></span>
          </div>
        )}
        {error && <p className="error" id="link-error" role="alert">{error}</p>}
        <button className="btn btn-wide" disabled={busy}>{busy ? "One moment" : kind === "email" ? "Confirm my email" : "Save password"}</button>
      </form>
    </>
  );
}
