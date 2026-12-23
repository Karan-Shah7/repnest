"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/account";
import { type NameAnswer, NAMES_A_DAY } from "@/lib/estimate";
import type { Portion } from "@/lib/food-log";
import { useDemo } from "./Demo";
import { useSession } from "./Session";

/** The daily number starts again at midnight UTC, shown here in the person's own time. */
export const freshAt = () => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1)).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }); };

/** Asks the AI for the calories of a food that is not in the list. Give it a key with the name, so a new name starts again. */
export function Estimate({ name, unit, g, onDone }: { name: string; unit?: string; g?: number; onDone: (p: Portion) => void }) {
  const demo = useDemo(), { status } = useSession();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const work = useRef<AbortController | null>(null);
  useEffect(() => () => work.current?.abort(), []);

  async function ask() {
    if (busy) return;
    const job = (work.current = new AbortController());
    setBusy(true); setProblem("");
    let answer: NameAnswer | null = null;
    try {
      const { data } = await (await supabase()).auth.getSession();
      const r = await fetch("/api/food-name", { method: "POST", headers: { authorization: `Bearer ${data.session?.access_token ?? ""}`, "content-type": "application/json" }, body: JSON.stringify({ name, unit, g }), signal: job.signal });
      answer = await r.json();
    } catch { /* Shown below. */ }
    if (job.signal.aborted) return;
    setBusy(false);
    if (answer?.ok) return onDone({ ...answer.food, name: name[0].toUpperCase() + name.slice(1) });
    setProblem(!answer ? "We could not reach the server. Check your internet connection and try again." : {
      login: "Your login has ended. Log in again to use estimates.",
      limit: `You have used your ${NAMES_A_DAY} estimates for today. You can use more after ${freshAt()}. Until then, choose a similar food or type the numbers.`,
      busy: `The free AI service has reached its limit for today. Estimates work again after ${freshAt()}. Until then, choose a similar food or type the numbers.`,
      name: "Enter the name of a food, using letters.",
      notfood: "The AI does not know this as a food. Check the spelling, choose a similar food or type the numbers.",
      off: "Estimates are not switched on for this site.",
      failed: "The AI service did not answer properly. Try again, choose a similar food or type the numbers.",
    }[answer.why]);
  }

  if (demo || status === "out") return <p className="small estimate-off">With a free account, an AI can estimate the calories for a food that is not in the list.{!demo && <> <Link href="/login">Log in or sign up</Link></>}</p>;
  if (status !== "in") return null;
  return (
    <div className="estimate">
      <button type="button" className="btn btn-line btn-wide" aria-disabled={busy} onClick={ask}>{busy ? "Estimating the calories" : `Estimate calories for “${name}”`}</button>
      {problem ? <p className="error" role="alert">{problem}</p> : <p className="small" role="status">{busy ? "This usually takes a few seconds." : `An AI guesses from the name. Only the name and portion size are sent to it. Up to ${NAMES_A_DAY} a day.`}</p>}
    </div>
  );
}
