"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { calculateTarget } from "@/lib/calculator";
import { SAMPLES } from "@/lib/demo";
import { nextPage, toProfile } from "@/lib/profile";
import { DEMO_CHANGED, demoOn, endDemo, startDemo } from "@/lib/store";
import { sampleFood, saveFood } from "@/lib/food-log";
import { sampleLog, saveLog } from "@/lib/log";
import { kitchen } from "@/lib/plan";
import { openPlan, savePlan } from "@/lib/plan-store";
import { dateKey, newWorkoutPlan, saveWorkout } from "@/lib/workout";
import { Logo } from "./Logo";
import { say } from "./Macros";

const listen = (tell: () => void) => { addEventListener(DEMO_CHANGED, tell); return () => removeEventListener(DEMO_CHANGED, tell); };
export const useDemo = () => useSyncExternalStore(listen, demoOn, () => false);

/** A full page load, so nothing from the demo stays in memory. */
export const leaveDemo = () => { endDemo(); location.assign(nextPage()); };

export function DemoBar() {
  if (!useDemo()) return null;
  return <aside className="demo-bar" aria-label="Demo"><p>Demo with sample data</p><button type="button" onClick={leaveDemo}>Use my own details</button></aside>;
}

/** Pages outside the demo, such as the home page, end it. */
export function EndDemo() {
  useEffect(endDemo, []);
  return null;
}

export function DemoStart() {
  const router = useRouter();
  const [blocked, setBlocked] = useState(false);
  return (
    <main className="demo">
      <Link href="/" aria-label="RepNest home"><Logo size={34} /></Link>
      <h1 className="wide">Try RepNest as someone else</h1>
      <p className="help">Pick a sample person and look around. Swap meals, log food, plan workouts, add recipes. Nothing you do here is kept, and your own plan is not touched.</p>
      <ul>
        {SAMPLES.map((s) => (
          <li key={s.id}>
            <button type="button" onClick={() => { if (!startDemo(s.answers)) return setBlocked(true); const now = new Date(), plan = { ...newWorkoutPlan({ ...s.workout, goal: s.answers.goal! }), since: dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) - 57)) }; saveWorkout(plan); saveLog(sampleLog(plan, now, s.strength, s.half, 8)); const k = kitchen(toProfile(s.answers)!), meals = openPlan(k, now).plan; savePlan(meals); saveFood(sampleFood(k, meals.days, now)); router.push("/plan"); }}>
              <span><strong>{s.name}</strong><span>{s.about}</span><span>{s.food}</span></span>
              <b><span className="wide">{say(calculateTarget(toProfile(s.answers)!).kcal)}</span> kcal a day</b>
            </button>
          </li>
        ))}
      </ul>
      {blocked && <p className="error" role="alert">Your browser is blocking storage, so the demo cannot open. Try a normal window instead of a private one.</p>}
      <p className="small">These people are made up.</p>
    </main>
  );
}
