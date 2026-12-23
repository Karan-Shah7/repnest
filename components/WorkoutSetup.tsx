"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import type { Level, Place } from "@/lib/exercises";
import { DAYS, usualTraining } from "@/lib/plan";
import { type Answers, loadAnswers, saveAnswers, toProfile } from "@/lib/profile";
import { MINUTES, type Prefer, dateKey, loadWorkout, newWorkoutPlan, saveWorkout } from "@/lib/workout";
import { loadLog } from "@/lib/log";
import { recordMissed } from "@/lib/progress";
import { Icon } from "./Icon";
import { useSession } from "./Session";
import { Choices } from "./Setup";

const TIMES = [["morning", "Morning"], ["afternoon", "Afternoon"], ["evening", "Evening"]] as const;

export function WorkoutSetup() {
  const router = useRouter();
  const { version } = useSession();
  const [answers, setAnswers] = useState<Answers | null>(null);
  const [level, setLevel] = useState<Level | null>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const [prefer, setPrefer] = useState<Prefer>("mix");
  const [days, setDays] = useState<number[]>([]);
  const [minutes, setMinutes] = useState<number | null>(null);
  const [has, setHas] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const a = loadAnswers(), plan = loadWorkout();
    if (!toProfile(a)) { router.replace("/start"); return; }
    setAnswers(a);
    setHas(!!plan);
    setDays(plan?.setup.days ?? usualTraining(a.gymDays!).flatMap((on, i) => (on ? [i] : [])));
    if (plan) { setLevel(plan.setup.level); setPlace(plan.setup.place); setPrefer(plan.setup.prefer); setMinutes(plan.setup.minutes); }
  }, [router, version]);

  if (!answers) return <main className="app" aria-busy="true"><h1 className="wide">Workout plan</h1></main>;

  const told = answers.gymDays!, differs = days.length > 0 && days.length !== told;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!level) return setError("Choose how much experience you have.");
    if (!place) return setError("Choose where you train.");
    if (!days.length) return setError("Pick at least one day.");
    if (!answers.gymTime) return setError("Choose when you usually train.");
    if (!minutes) return setError("Choose how long you have.");
    const old = loadWorkout();
    if (old) recordMissed(old, loadLog(), new Date(), true);
    const saved = saveWorkout({ ...newWorkoutPlan({ prefer, level, place, days, minutes, goal: answers.goal! }), since: dateKey(new Date()) }) && saveAnswers({ ...answers, gymDays: days.length });
    if (saved) router.push("/workout"); else setError("This browser is not letting us save, so we cannot keep your plan. Try a normal window instead of a private one.");
  };

  return (
    <main className="app workout-setup">
      <h1 className="wide">{has ? "Change your workout plan" : "Let’s plan your workouts"}</h1>
      <p className="help">{has ? "Saving makes a new weekly plan, so changes you made to the old one are replaced." : "A few quick questions, then your week is ready. You can change everything later."}</p>
      <form onSubmit={submit} onChange={() => setError("")} noValidate>
        <section>
          <h2>How much experience do you have?</h2>
          <Choices name="level" legend="Experience" value={level && (String(level) as "1" | "2" | "3")} onPick={(v) => setLevel(Number(v) as Level)} options={[
            ["1", "New to it", "Less than 6 months, or coming back after a long break"],
            ["2", "Some experience", "6 months to 2 years of regular training"],
            ["3", "Experienced", "More than 2 years, and confident with barbells"],
          ]} />
        </section>
        <section>
          <h2>Where do you train?</h2>
          <Choices name="place" legend="Equipment" value={place} onPick={setPlace} options={[
            ["gym", "Full gym", "Machines, cables, barbells and dumbbells"],
            ["dumbbells", "Dumbbells only", "At home with a pair of dumbbells"],
            ["none", "No equipment", "Your own body, and a filled backpack for weight"],
          ]} />
        </section>
        {place === "gym" && (
          <section>
            <h2>What do you like to train with?</h2>
            <Choices name="prefer" legend="Favourite equipment" value={prefer} onPick={setPrefer} options={[
              ["mix", "A mix of everything", "Machines, cables, dumbbells and barbells"],
              ["guided", "Mostly machines and cables", "Good if dumbbells or barbells feel uncomfortable"],
              ["free", "Mostly dumbbells and barbells", "Free weights, with a few machines"],
            ]} />
          </section>
        )}
        <section>
          <fieldset className="chip-set day-pick">
            <legend>Which days suit you?</legend>
            <div>
              {DAYS.map((name, i) => (
                <label key={name} className="chip"><input type="checkbox" checked={days.includes(i)} onChange={() => setDays(days.includes(i) ? days.filter((d) => d !== i) : [...days, i])} /><span className="sr-only">{name}</span><span aria-hidden="true">{name.slice(0, 3)}</span></label>
              ))}
            </div>
          </fieldset>
          {differs && <p className="tip" role="status">{told ? `You told us you train ${told} ${told === 1 ? "day" : "days"} a week.` : "You told us you do not train yet."} Saving {days.length} {days.length === 1 ? "day" : "days"} also changes your calorie target and makes a new diet plan.</p>}
          {days.length === 7 && <p className="tip">That leaves no rest day. We keep one day short and light, but a full day off each week is a good idea.</p>}
        </section>
        {(told === 0 || !answers.gymTime) && (
          <fieldset className="chip-set">
            <legend>When do you usually train?</legend>
            <p>Your diet plan puts food around it.</p>
            <div>{TIMES.map(([id, title]) => <label key={id} className="chip"><input type="radio" name="gym-time" checked={answers.gymTime === id} onChange={() => setAnswers({ ...answers, gymTime: id })} /><span><Icon name="check" size={18} stroke={2.6} />{title}</span></label>)}</div>
          </fieldset>
        )}
        <fieldset className="chip-set">
          <legend>How long do you have?</legend>
          <p>Including a short warm-up.</p>
          <div>{MINUTES.map((n) => <label key={n} className="chip"><input type="radio" name="minutes" checked={minutes === n} onChange={() => setMinutes(n)} /><span><Icon name="check" size={18} stroke={2.6} />{n} min</span></label>)}</div>
        </fieldset>
        <p className="tip">If you have an injury, a heart condition, another health problem, or you are pregnant, talk to a doctor before you start.</p>
        <div>
          <p className="error" role="alert">{error}</p>
          <div className="own-actions">{has && <Link className="btn btn-line" href="/workout">Cancel</Link>}<button className="btn" type="submit">{has ? "Save and make a new plan" : "Make my plan"}</button></div>
        </div>
      </form>
    </main>
  );
}
