"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { checkGoogle, explain, looksLikeEmail, supabase } from "@/lib/account";
import { remember } from "@/lib/email-link";
import { nextPage } from "@/lib/profile";
import { endDemo } from "@/lib/store";
import { Logo } from "./Logo";
import { useSession } from "./Session";

type Mode = "login" | "join" | "forgot";
const TEXT: Record<Mode, [string, string, string]> = {
  login: ["Log in", "Your plans, workouts and recipes, on every device.", "Log in"],
  join: ["Create your account", "Free. Your plans, workouts and recipes stay private to you.", "Create account"],
  forgot: ["Reset your password", "We will email you a link to choose a new one.", "Send link"],
};
const back = (more = "") => `${location.origin}/auth${more}`;

const Google = () => <svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M45.1 24.500c0-1.600-.1-3.100-.4-4.500H24v8.500h11.800a10.100 10.100 0 0 1-4.400 6.600v5.500h7.100c4.200-3.800 6.600-9.500 6.600-16.100Z" /><path fill="#34A853" d="M24 46c5.900 0 10.900-2 14.500-5.400l-7.100-5.500c-2 1.300-4.500 2.100-7.400 2.100-5.700 0-10.500-3.900-12.300-9H4.300v5.700A22 22 0 0 0 24 46Z" /><path fill="#FBBC05" d="M11.700 28.200a13.200 13.200 0 0 1 0-8.400v-5.700H4.300a22 22 0 0 0 0 19.800l7.400-5.700Z" /><path fill="#EA4335" d="M24 10.700c3.200 0 6.100 1.100 8.400 3.300l6.300-6.300A22 22 0 0 0 4.300 14.100l7.400 5.700c1.800-5.200 6.600-9.100 12.300-9.100Z" /></svg>;

export function Login() {
  const router = useRouter();
  const { status, enter } = useSession();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [wrong, setWrong] = useState<{ email?: string; password?: string; all?: string }>({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<"join" | "forgot" | null>(null);
  const [again, setAgain] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const own = useRef(false);

  useEffect(() => { endDemo(); if (new URLSearchParams(location.search).get("new") === "1") setMode("join"); }, []);
  useEffect(() => { if (status === "in" && !own.current) router.replace(nextPage()); }, [status, router]);

  if (status === "off") return (
    <main className="login"><Link href="/" aria-label="RepNest home"><Logo size={34} /></Link>
      <h1 className="wide">Accounts are not switched on yet</h1>
      <p className="help">You can still use everything. Your plans, workouts and recipes are saved in this browser.</p>
      <Link className="btn btn-wide" href="/plan">Go to my plan</Link>
    </main>
  );

  const go = (to: Mode) => { setMode(to); setWrong({}); setSent(null); setTimeout(() => heading.current?.focus()); };
  const run = async (work: () => Promise<void>) => { setBusy(true); try { await work(); } catch (e) { own.current = false; setWrong({ all: explain(e) }); } setBusy(false); };

  const google = () => run(async () => {
    await checkGoogle();
    const { error } = await (await supabase()).auth.signInWithOAuth({ provider: "google", options: { redirectTo: back() } });
    if (error) throw error;
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const to = email.trim();
    const bad = {
      ...(!looksLikeEmail(to) && { email: "Enter your email address, like name@example.com." }),
      ...(mode === "join" && password.length < 8 && { password: "Use at least 8 characters." }),
      ...(mode === "login" && !password && { password: "Enter your password." }),
    };
    setWrong(bad);
    if (bad.email || bad.password) { document.getElementById(bad.email ? "email" : "password")?.focus(); return; }
    void run(async () => {
      const { auth } = await supabase();
      if (mode === "forgot") {
        const { error } = await auth.resetPasswordForEmail(to, { redirectTo: back("?next=password") });
        if (error) throw error;
        remember(to);
        setSent("forgot");
        return;
      }
      own.current = true;
      const { data, error } = mode === "join" ? await auth.signUp({ email: to, password, options: { emailRedirectTo: back() } }) : await auth.signInWithPassword({ email: to, password });
      if (error) throw error;
      if (!data.session) { own.current = false; remember(to); setSent("join"); return; }
      await enter();
      router.replace(nextPage());
    });
  };
  const resend = () => run(async () => {
    setAgain("");
    const { auth } = await supabase();
    const { error } = sent === "join" ? await auth.resend({ type: "signup", email: email.trim(), options: { emailRedirectTo: back() } }) : await auth.resetPasswordForEmail(email.trim(), { redirectTo: back("?next=password") });
    if (error) throw error;
    setAgain("Sent again.");
  });

  const [title, help, action] = TEXT[mode];
  return (
    <main className="login" aria-busy={status === "loading"}>
      <Link href="/" aria-label="RepNest home"><Logo size={34} /></Link>
      {sent ? (
        <div role="status">
          <h1 className="wide">Check your email</h1>
          <p className="help">{sent === "join" ? <>We sent a link to <b>{email.trim()}</b>. Open it on any device to finish.</> : <>If <b>{email.trim()}</b> has an account, a link is on its way. You can open it on any device.</>}</p>
          <p className="help">Nothing after a few minutes? Look in your spam folder.{sent === "join" && " If you already have an account, log in instead."}</p>
          {wrong.all && <p className="error" role="alert">{wrong.all}</p>}
          <div className="login-more"><button type="button" className="btn btn-line btn-wide" disabled={busy} onClick={resend}>Send it again</button><button type="button" className="link-btn" onClick={() => go("login")}>Back to login</button></div>
          <p>{again}</p>
        </div>
      ) : (
        <>
          <h1 className="wide" ref={heading} tabIndex={-1}>{title}</h1>
          <p className="help">{help}</p>
          {mode !== "forgot" && <><button type="button" className="btn btn-google btn-wide" disabled={busy} onClick={google}><Google />Continue with Google</button><p className="or">or use your email</p></>}
          <form onSubmit={submit} noValidate>
            <label className="field">Email<input id="email" type="email" autoComplete="email" value={email} maxLength={254} aria-invalid={!!wrong.email} aria-describedby={wrong.email ? "email-error" : undefined} onChange={(e) => setEmail(e.target.value)} />{wrong.email && <span className="error" id="email-error">{wrong.email}</span>}</label>
            {mode !== "forgot" && (
              <div className="field"><label htmlFor="password">Password{mode === "join" && <small>At least 8 characters</small>}</label>
                <span className="with-btn"><input id="password" type={visible ? "text" : "password"} autoComplete={mode === "join" ? "new-password" : "current-password"} value={password} maxLength={72} aria-invalid={!!wrong.password} aria-describedby={wrong.password ? "password-error" : undefined} onChange={(e) => setPassword(e.target.value)} /><button type="button" aria-pressed={visible} aria-label="Show password" onClick={() => setVisible(!visible)}>{visible ? "Hide" : "Show"}</button></span>
                {wrong.password && <span className="error" id="password-error">{wrong.password}</span>}
              </div>
            )}
            {wrong.all && <p className="error" role="alert">{wrong.all}</p>}
            <button className="btn btn-wide" disabled={busy || status === "loading"}>{busy ? "One moment" : action}</button>
          </form>
          <div className="login-more">
            {mode === "login" && <button type="button" className="link-btn" onClick={() => go("forgot")}>Forgot your password?</button>}
            <button type="button" className="link-btn" onClick={() => go(mode === "login" ? "join" : "login")}>{mode === "login" ? "New here? Create an account" : mode === "join" ? "Already have an account? Log in" : "Back to login"}</button>
          </div>
          <p className="small">{mode === "join" && "What you have already set up in this browser moves to your account. "}<Link href="/privacy">How we handle your data</Link></p>
        </>
      )}
    </main>
  );
}
