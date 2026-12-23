"use client";

import Link from "next/link";
import { type ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { accountsOn, maybeSignedIn, stopCopies, supabase, sync } from "@/lib/account";
import "@/lib/install";
import { CHANGED } from "@/lib/store";
import { wipe } from "@/lib/sync";
import { dateKey } from "@/lib/workout";

type Session = {
  /** "off" until the site owner has connected an account service. */
  status: "off" | "loading" | "out" | "in";
  email: string;
  copying: "busy" | "done" | "failed";
  /** Goes up when the account brings something new, so open screens know to read it. */
  version: number;
  /** The date now. It changes when a page is left open past midnight, so screens can move on to the new day. */
  day: string;
  /** Starts using the signed-in account and copies everything. Returns false when the copy failed. */
  enter: () => Promise<boolean>;
  retry: () => Promise<boolean>;
  /** Returns false, and stays signed in, when some changes are not in the account yet. */
  leave: (anyway?: boolean) => Promise<boolean>;
  remove: () => Promise<void>;
};
const Context = createContext<Session | null>(null);
export const useSession = () => useContext(Context)!;

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Session["status"]>(accountsOn ? "loading" : "off");
  const [email, setEmail] = useState("");
  const [copying, setCopying] = useState<Session["copying"]>("busy");
  const [version, setVersion] = useState(0);
  const [day, setDay] = useState("");
  const user = useRef<string | null>(null);

  useEffect(() => {
    const look = () => setDay(dateKey(new Date()));
    look();
    const timer = setInterval(look, 60000);
    addEventListener("focus", look); document.addEventListener("visibilitychange", look);
    return () => { clearInterval(timer); removeEventListener("focus", look); document.removeEventListener("visibilitychange", look); };
  }, []);

  const retry = useCallback(async () => {
    const id = user.current;
    if (!id) return false;
    setCopying("busy");
    try {
      const news = await sync(id);
      if (news) setVersion((v) => v + 1);
      setCopying("done");
      return true;
    } catch { setCopying("failed"); return false; }
  }, []);

  const enter = useCallback(async () => {
    const { data } = await (await supabase()).auth.getSession();
    user.current = data.session?.user.id ?? null;
    setEmail(data.session?.user.email ?? "");
    setStatus(data.session ? "in" : "out");
    return data.session ? retry() : false;
  }, [retry]);

  useEffect(() => {
    if (!accountsOn) return;
    if (maybeSignedIn()) void enter().catch(() => setStatus("out")); else setStatus("out");
  }, [enter]);

  // Copies shortly after each change, and again when the person comes back to the page or to the internet.
  useEffect(() => {
    if (status !== "in") return;
    let timer = 0, last = Date.now();
    const soon = () => { clearTimeout(timer); timer = window.setTimeout(() => { last = Date.now(); void retry(); }, 1200); };
    const back = () => { if (document.visibilityState === "visible" && Date.now() - last > 20000) soon(); };
    addEventListener(CHANGED, soon); addEventListener("online", soon); document.addEventListener("visibilitychange", back);
    let stop = () => {};
    void supabase().then((db) => {
      const { data } = db.auth.onAuthStateChange((event) => { if (event === "SIGNED_OUT") { user.current = null; setStatus("out"); setVersion((v) => v + 1); } });
      stop = () => data.subscription.unsubscribe();
    });
    return () => { clearTimeout(timer); stop(); removeEventListener(CHANGED, soon); removeEventListener("online", soon); document.removeEventListener("visibilitychange", back); };
  }, [status, retry]);

  const value = useMemo<Session>(() => {
    // Clears this browser, so the next person to use it does not see these details.
    const clear = async () => { user.current = null; stopCopies(); wipe(); await (await supabase()).auth.signOut({ scope: "local" }).catch(() => {}); setStatus("out"); };
    return {
      status, email, copying, version, day, enter, retry,
      leave: async (anyway) => { if (!anyway && !(await retry())) return false; await clear(); return true; },
      remove: async () => { const { error } = await (await supabase()).rpc("delete_my_account"); if (error) throw error; await clear(); },
    };
  }, [status, email, copying, version, day, enter, retry]);
  return <Context value={value}>{children}</Context>;
}

export function LoginLink() {
  const { status } = useSession();
  return status === "in" ? <Link className="text-link" href="/plan">My plan</Link> : <Link className="text-link" href="/login">Log in</Link>;
}
