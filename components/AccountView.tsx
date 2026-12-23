"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { explain, supabase } from "@/lib/account";
import { remember } from "@/lib/email-link";
import { GuideLink } from "./GuideLink";
import { Icon } from "./Icon";
import { InstallCard } from "./InstallCard";
import { BackupCard } from "./BackupCard";
import { leaveDemo, useDemo } from "./Demo";
import { useSession } from "./Session";

export function AccountView() {
  const router = useRouter();
  const { status, email, copying, retry, leave, remove } = useSession();
  const demo = useDemo();
  const [busy, setBusy] = useState(false);
  const [unsaved, setUnsaved] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const ask = useRef<HTMLDialogElement>(null);
  const [admin, setAdmin] = useState(false);
  // Only decides whether the button shows. The database checks again when the page is opened.
  useEffect(() => {
    if (status !== "in" || demo) return;
    let here = true;
    void supabase().then((db) => db.rpc("is_admin")).then(({ data }) => { if (here) setAdmin(data === true); }, () => {});
    return () => { here = false; };
  }, [status, demo]);

  if (demo) return (
    <main className="app account">
      <h1 className="wide">Account</h1>
      <p className="help">You are looking around the demo, so there is no account here. Leave the demo to see your own plan or start one.</p>
      <div className="own-actions"><button type="button" className="btn" onClick={leaveDemo}>Use my own details</button><Link className="btn btn-line" href="/demo">Pick another person</Link></div>
      <GuideLink />
    </main>
  );
  if (status === "loading") return <main className="app" aria-busy="true"><h1 className="wide">Account</h1></main>;
  if (status !== "in") return (
    <main className="app account">
      <h1 className="wide">Account</h1>
      <p className="help">{status === "off" ? "Accounts are not switched on yet. Your plans, workouts and recipes are saved in this browser." : "Log in or create a free account to make your plan. You can then open it on any device."}</p>
      {status === "out" && <div className="own-actions"><Link className="btn" href="/login?new=1">Create a free account</Link><Link className="btn btn-line" href="/login">Log in</Link></div>}
      <GuideLink />
      <InstallCard place="account" />
      <BackupCard />
    </main>
  );

  const out = async (anyway?: boolean) => { setBusy(true); if (await leave(anyway)) router.replace("/"); else { setUnsaved(true); setBusy(false); } };
  const password = async () => {
    setBusy(true); setNote("");
    const { error } = await (await supabase()).auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/auth?next=password` });
    if (!error) remember(email);
    setNote(error ? explain(error) : "We emailed you a link to choose a new password. You can open it on any device.");
    setBusy(false);
  };
  const erase = async () => { setBusy(true); setError(""); try { await remove(); router.replace("/"); } catch (e) { setError(explain(e)); setBusy(false); } };

  return (
    <main className="app account">
      <h1 className="wide">Account</h1>
      <p className="help">Logged in as <b>{email}</b></p>
      <p className="copying" role="status" data-state={copying}>{copying === "busy" ? "Saving to your account" : copying === "done" ? "Everything is saved to your account" : "Some changes are not saved to your account yet"}{copying === "failed" && <button type="button" className="link-btn" onClick={() => void retry()}>Try again</button>}</p>
      {admin && <Link className="btn btn-line btn-wide" href="/admin"><Icon name="chart" size={20} />Admin</Link>}
      <GuideLink />
      {unsaved ? (
        <div className="tip" role="alert"><p>We could not save your latest changes. If you log out now, they will be lost.</p><div className="own-actions"><button type="button" className="btn btn-line" onClick={() => setUnsaved(false)}>Stay logged in</button><button type="button" className="btn" disabled={busy} onClick={() => void out(true)}>Log out anyway</button></div></div>
      ) : <button type="button" className="btn btn-line btn-wide" disabled={busy} onClick={() => void out()}>Log out</button>}
      <button type="button" className="btn btn-line btn-wide" disabled={busy} onClick={() => void password()}>Change or set a password</button>
      <p role="status">{note}</p>
      <InstallCard place="account" />
      <BackupCard />
      <p><Link href="/privacy">How we handle your data</Link></p>
      <button type="button" className="btn btn-line btn-wide btn-delete" onClick={() => { setError(""); ask.current?.showModal(); }}><Icon name="bin" size={20} />Delete my account</button>
      <dialog ref={ask} className="sheet" aria-labelledby="erase-title">
        <div className="sheet-body">
          <h2 id="erase-title" className="wide">Delete your account?</h2>
          <p className="help">This permanently deletes your account, answers, diet plan, workout plan, workout logs, food log and own recipes, here and on every device. It cannot be undone. Download a backup first if you might want them.</p>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="own-actions"><button type="button" className="btn btn-line" onClick={() => ask.current?.close()}>Keep my account</button><button type="button" className="btn" disabled={busy} onClick={() => void erase()}>Delete account</button></div>
        </div>
      </dialog>
    </main>
  );
}
