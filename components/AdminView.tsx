"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { type Overview, type Person, find, readOverview, since, workText } from "@/lib/admin";
import { explain, supabase } from "@/lib/account";
import { useDemo } from "./Demo";
import { Icon } from "./Icon";
import { useSession } from "./Session";

type State = "busy" | "ready" | "refused" | { failed: string };

export function AdminView() {
  const { status } = useSession();
  const demo = useDemo();
  const [state, setState] = useState<State>("busy");
  const [data, setData] = useState<Overview | null>(null);
  const [text, setText] = useState("");
  const [now, setNow] = useState(0);

  const load = useCallback(async () => {
    setState("busy");
    try {
      const { data, error } = await (await supabase()).rpc("admin_overview");
      // The database decides who may see this. The page only shows its answer.
      if (error?.code === "42501") { setData(null); setState("refused"); return; }
      if (error) throw error;
      setData(readOverview(data)); setNow(Date.now()); setState("ready");
    } catch (e) { setState({ failed: explain(e) }); }
  }, []);
  useEffect(() => { if (status === "in" && !demo) void load(); }, [status, demo, load]);

  if (demo || status === "out" || status === "off" || state === "refused") return (
    <main className="app account">
      <h1 className="wide">Admin</h1>
      <p className="help">This page is only for the person who runs RepNest.</p>
      <div className="own-actions">{!demo && status === "out" ? <Link className="btn" href="/login">Log in</Link> : <Link className="btn" href="/plan">Go to my plan</Link>}</div>
    </main>
  );

  const shown = data ? find(data.people, text) : [];
  return (
    <main className="app admin" aria-busy={state === "busy"}>
      <div className="app-head"><h1 className="wide">Admin</h1>{data && <button type="button" className="btn btn-line" disabled={state === "busy"} onClick={() => void load()}>{state === "busy" ? "Loading" : "Refresh"}</button>}</div>
      {typeof state === "object" && <div className="tip" role="alert"><p>{state.failed}</p><button type="button" className="btn btn-line" onClick={() => void load()}>Try again</button></div>}
      {!data && state === "busy" && <p className="help" role="status">Loading</p>}
      {data && (
        <>
          <dl className="admin-totals">
            <div><dt>People</dt><dd className="wide">{data.total}</dd></div>
            <div><dt>Active this week</dt><dd className="wide">{data.active}</dd></div>
            <div><dt>New this week</dt><dd className="wide">{data.fresh}</dd></div>
          </dl>
          {data.people.length > 5 && <label className="search"><Icon name="search" size={20} /><span className="sr-only">Search people</span><input type="search" value={text} placeholder="Search a name or email" onChange={(e) => setText(e.target.value)} /></label>}
          <h2>{text.trim() ? `${shown.length} found` : "Everyone"}</h2>
          <ul className="admin-people">{shown.map((p) => <Row key={p.id} p={p} now={now} />)}</ul>
          {!shown.length && <p className="help">{text.trim() ? "Nobody matches. Try another name or email." : "Nobody has signed up yet."}</p>}
          <p className="small">{data.total > data.people.length ? `This shows the ${data.people.length} people who were active most recently. ` : ""}Workouts and food days are counted over the last 7 days. What people eat, lift or weigh is not shown here.</p>
        </>
      )}
    </main>
  );
}

function Row({ p, now }: { p: Person; now: number }) {
  return (
    <li>
      <div><strong>{p.name || p.email}</strong>{p.name && <span>{p.email}</span>}<span>Joined {new Date(p.joined).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span></div>
      <div><b data-active={now - Date.parse(p.active) < 7 * 864e5}>{since(p.active, now)}</b><span>{workText(p)}</span></div>
    </li>
  );
}
