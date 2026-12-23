"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { type Answers, EMPTY, LB, STEPS, type Step, firstUnfinished, heightCm, loadAnswers, problem, saveAnswers, toProfile, weightKg } from "@/lib/profile";
import { demoOn, endDemo } from "@/lib/store";
import { Icon } from "./Icon";
import { Ruler } from "./Ruler";
import { useSession } from "./Session";

type Set = (change: Partial<Answers>) => void;

const TITLES: Record<Step, [string, string]> = {
  sex: ["What is your sex?", "The calorie formula uses this, because it affects how much energy a body burns at rest."],
  age: ["How old are you?", "Calorie needs go down slowly with age."],
  height: ["How tall are you?", "We use this to work out your calories."],
  weight: ["How much do you weigh?", "We use this to work out your calories and protein."],
  activity: ["What is a normal day like?", "Leave out the gym. We ask about that next."],
  gym: ["How many days a week do you train?", "Count the days you plan to go, including home workouts."],
  goal: ["What is your main goal?", "This sets your daily calories. You can change it later."],
  food: ["What do you eat?", "We only plan meals that fit."],
};

const AVOID = [["peanuts", "Peanuts"], ["nuts", "Tree nuts"], ["milk", "Milk"], ["gluten", "Gluten"], ["soya", "Soya"], ["mushroom", "Mushroom"], ["onion-garlic", "Onion and garlic"], ["other", "Something else"]];

export function Choices<T extends string>({ name, legend, value, options, onPick }: { name: string; legend: string; value: T | null; options: [T, string, string?][]; onPick: (v: T) => void }) {
  return (
    <fieldset className="choices">
      <legend className="sr-only">{legend}</legend>
      {options.map(([id, title, help]) => (
        <label key={id} className="choice">
          <input type="radio" name={name} value={id} checked={value === id} onChange={() => onPick(id)} />
          <span><strong>{title}</strong>{help && <small>{help}</small>}</span>
          <i />
        </label>
      ))}
    </fieldset>
  );
}

function Units<T extends string>({ name, legend, value, options, onPick }: { name: string; legend: string; value: T; options: [T, string][]; onPick: (v: T) => void }) {
  return (
    <fieldset className="units">
      <legend className="sr-only">{legend}</legend>
      {options.map(([id, title]) => (
        <label key={id}><input type="radio" name={name} checked={value === id} onChange={() => onPick(id)} /><span>{title}</span></label>
      ))}
    </fieldset>
  );
}

function BigNumber({ id, label, unit, value, placeholder, decimal, bad, onChange }: { id: string; label: string; unit: string; value: string; placeholder: string; decimal?: boolean; bad: boolean; onChange: (v: string) => void }) {
  return (
    <label className="big-number">
      <span className="sr-only">{label}</span>
      <input
        id={id} className="wide" type="text" inputMode={decimal ? "decimal" : "numeric"} autoComplete="off" maxLength={5}
        value={value} placeholder={placeholder} aria-invalid={bad} aria-describedby={bad ? "step-error" : undefined}
        style={{ width: `${Math.max((value || placeholder).length, 1) * 0.74 + 0.15}em` }}
        onChange={(e) => onChange(e.target.value.replace(decimal ? /[^\d.,]/g : /\D/g, ""))}
      />
      <span aria-hidden="true">{unit}</span>
    </label>
  );
}

const tidy = (n: number) => String(Math.round(n * 10) / 10);
const feetLabel = (n: number) => `${Math.floor(n / 12)} ft${n % 12 ? ` ${n % 12}` : ""}`;

export function Fields({ step, a, set, bad }: { step: Step; a: Answers; set: Set; bad: boolean }): ReactNode {
  switch (step) {
    case "sex":
      return <Choices name="sex" legend="Sex" value={a.sex} onPick={(sex) => set({ sex })} options={[["female", "Female"], ["male", "Male"]]} />;
    case "age":
      return (
        <>
          <BigNumber id="age" label="Age in years" unit="years" value={a.age} placeholder="25" bad={bad} onChange={(age) => set({ age })} />
          <Ruler value={Number(a.age) || 25} min={18} max={100} step={1} major={5} label={String} onChange={(n) => set({ age: String(n) })} />
        </>
      );
    case "height": {
      const cm = heightCm(a);
      const inches = Math.round(cm / 2.54);
      const pickUnit = (heightUnit: "cm" | "ft") => {
        if (heightUnit === a.heightUnit) return;
        if (Number.isNaN(cm)) return set({ heightUnit });
        set(heightUnit === "cm" ? { heightUnit, cm: String(Math.round(cm)) } : { heightUnit, feet: String(Math.floor(inches / 12)), inches: String(inches % 12) });
      };
      return (
        <>
          {a.heightUnit === "cm" ? (
            <>
              <BigNumber id="cm" label="Height in centimetres" unit="cm" value={a.cm} placeholder="170" decimal bad={bad} onChange={(v) => set({ cm: v })} />
              <Ruler value={cm || 170} min={120} max={230} step={1} major={5} label={String} onChange={(n) => set({ cm: String(n) })} />
            </>
          ) : (
            <>
              <div className="pair">
                <BigNumber id="feet" label="Height, feet" unit="ft" value={a.feet} placeholder="5" bad={bad} onChange={(feet) => set({ feet })} />
                <BigNumber id="inches" label="Height, inches" unit="in" value={a.inches} placeholder="7" bad={bad} onChange={(v) => set({ inches: v })} />
              </div>
              <Ruler value={inches || 67} min={48} max={90} step={1} major={6} label={feetLabel} onChange={(n) => set({ feet: String(Math.floor(n / 12)), inches: String(n % 12) })} />
            </>
          )}
          <Units name="height-unit" legend="Height unit" value={a.heightUnit} onPick={pickUnit} options={[["cm", "cm"], ["ft", "ft and in"]]} />
        </>
      );
    }
    case "weight": {
      const kg = weightKg(a);
      const lb = a.weightUnit === "lb";
      const pickUnit = (weightUnit: "kg" | "lb") => {
        if (weightUnit === a.weightUnit) return;
        set({ weightUnit, ...(Number.isNaN(kg) ? {} : { weight: tidy(weightUnit === "lb" ? kg / LB : kg) }) });
      };
      return (
        <>
          <BigNumber id="weight" label={lb ? "Weight in pounds" : "Weight in kilograms"} unit={a.weightUnit} value={a.weight} placeholder={lb ? "154" : "70"} decimal bad={bad} onChange={(weight) => set({ weight })} />
          <Ruler value={(lb ? kg / LB : kg) || (lb ? 154 : 70)} min={lb ? 67 : 30} max={lb ? 661 : 300} step={lb ? 1 : 0.5} major={lb ? 5 : 10} label={String} onChange={(n) => set({ weight: String(n) })} />
          <Units name="weight-unit" legend="Weight unit" value={a.weightUnit} onPick={pickUnit} options={[["kg", "kg"], ["lb", "lb"]]} />
        </>
      );
    }
    case "activity":
      return (
        <Choices name="activity" legend="Everyday activity" value={a.activity} onPick={(activity) => set({ activity })} options={[
          ["sitting", "Mostly sitting", "Desk job, studying, driving"],
          ["light", "Some walking", "Sitting mixed with walking and housework"],
          ["feet", "On my feet most of the day", "Shop work, teaching, nursing"],
          ["physical", "Heavy physical work", "Building, farming, lifting all day"],
        ]} />
      );
    case "gym":
      return (
        <>
          <fieldset className="days">
            <legend className="sr-only">Training days a week</legend>
            {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => (
              <label key={n}><input type="radio" name="gym-days" checked={a.gymDays === n} onChange={() => set({ gymDays: n })} /><span>{n}</span></label>
            ))}
          </fieldset>
          {!!a.gymDays && (
            <fieldset className="chip-set">
              <legend>When do you usually train?</legend>
              <p>We place your pre- and post-workout food around it.</p>
              <div>
                {([["morning", "Morning"], ["afternoon", "Afternoon"], ["evening", "Evening"]] as const).map(([id, title]) => (
                  <label key={id} className="chip"><input type="radio" name="gym-time" checked={a.gymTime === id} onChange={() => set({ gymTime: id })} /><span><Icon name="check" size={18} stroke={2.6} />{title}</span></label>
                ))}
              </div>
            </fieldset>
          )}
        </>
      );
    case "goal":
      return (
        <Choices name="goal" legend="Goal" value={a.goal} onPick={(goal) => set({ goal })} options={[
          ["lose", "Lose fat", "About 20% below maintenance"],
          ["recomp", "Lose fat and build muscle", "About 10% below, with high protein"],
          ["maintain", "Stay the same", "Exactly at maintenance"],
          ["build", "Build muscle", "About 10% above maintenance"],
        ]} />
      );
    case "food": {
      const noMilk = a.avoid.includes("milk");
      const toggle = (id: string) => set({ avoid: a.avoid.includes(id) ? a.avoid.filter((x) => x !== id) : [...a.avoid, id] });
      return (
        <>
          <fieldset className="diets">
            <legend className="sr-only">Diet</legend>
            {([["veg", "Pure veg", "palak"], ["egg", "Eggetarian", "eggs"], ["nonveg", "Non-veg", "chicken"]] as const).map(([id, title, img]) => (
              <label key={id}><input type="radio" name="diet" checked={a.diet === id} onChange={() => set({ diet: id })} /><span><img src={`/food/${img}.svg`} width={90} height={90} alt="" />{title}</span></label>
            ))}
          </fieldset>
          <fieldset className="chip-set">
            <legend>Leave these out</legend>
            <p>Allergies or food you do not like. Skip this if there is nothing.</p>
            <div>
              {AVOID.map(([id, title]) => (
                <label key={id} className="chip"><input type="checkbox" checked={a.avoid.includes(id)} onChange={() => toggle(id)} /><span><Icon name="check" size={18} stroke={2.6} />{title}</span></label>
              ))}
            </div>
          </fieldset>
          {a.avoid.includes("other") && (
            <label className="field">What else should we leave out?
              <input type="text" value={a.avoidOther} maxLength={200} placeholder="Brinjal, okra" onChange={(e) => set({ avoidOther: e.target.value })} />
            </label>
          )}
          <label className={`switch${noMilk ? " is-off" : ""}`}>
            <span><strong>Include whey protein</strong><small>{noMilk ? "Whey is made from milk, so we leave it out." : "Helps you reach your protein target"}</small></span>
            <input type="checkbox" role="switch" checked={a.whey && !noMilk} disabled={noMilk} onChange={(e) => set({ whey: e.target.checked })} />
            <i />
          </label>
        </>
      );
    }
  }
}

export function Setup() {
  const router = useRouter();
  const params = useSearchParams();
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef<number | null>(null);
  const [answers, setAnswers] = useState<Answers>(EMPTY);
  const [ready, setReady] = useState(false);
  const [tried, setTried] = useState(false);
  const [unsaved, setUnsaved] = useState(false);

  const { status, copying } = useSession();
  const started = useRef(false);

  useEffect(() => {
    // "Get started" has no step in its address. It is always about the real person, so it ends the demo.
    const fresh = !new URLSearchParams(location.search).has("step");
    if (fresh) endDemo();
    const saved = loadAnswers(), done = !!toProfile(saved);
    // Someone who has answered everything is never asked again. Changing an answer always names its step.
    if (fresh && done) { router.replace("/plan"); return; }
    if (!done && !demoOn()) {
      // New people log in first. The account may also still be bringing answers from another device.
      if (status === "out") { router.replace("/login?new=1"); return; }
      if (!started.current && (status === "loading" || (status === "in" && copying === "busy"))) return;
    }
    if (started.current) return;
    started.current = true;
    setAnswers(saved);
    setReady(true);
  }, [status, copying, router]);

  const asked = STEPS.indexOf((params.get("step") ?? "sex") as Step);
  const index = Math.min(Math.max(asked, 0), firstUnfinished(answers), STEPS.length - 1);
  const step = STEPS[index];
  const editing = params.get("edit") === "1" && firstUnfinished(answers) >= index;
  const error = tried ? problem(step, answers) : null;

  useEffect(() => {
    if (!ready) return;
    if (shown.current !== null && shown.current !== index) { heading.current?.focus(); scrollTo(0, 0); }
    shown.current = index;
    setTried(false);
  }, [index, ready]);

  const set: Set = (change) => {
    const next = { ...answers, ...change };
    setAnswers(next);
    setUnsaved(!saveAnswers(next));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (problem(step, answers)) return setTried(true);
    if (index === STEPS.length - 1 || (editing && firstUnfinished(answers) === STEPS.length)) return router.push("/target");
    router.push(`/start?step=${STEPS[index + 1]}`);
  };

  if (!ready) return <main className="setup" aria-busy="true" />;

  const [title, help] = TITLES[step];
  const back = editing ? "/target" : index > 0 ? `/start?step=${STEPS[index - 1]}` : "/";
  return (
    <main className="setup">
      <form onSubmit={submit} noValidate>
        <div className="setup-top">
          <Link href={back} className="icon-link" aria-label="Go back"><Icon name="back" stroke={2.4} /></Link>
          <div className="progress" aria-hidden="true"><i style={{ width: `${((index + 1) / STEPS.length) * 100}%` }} /></div>
          <span><span className="sr-only">Step </span>{index + 1} of {STEPS.length}</span>
        </div>
        <h1 className="wide" ref={heading} tabIndex={-1}>{title}</h1>
        <p className="help">{help}</p>
        <div className="fields"><Fields step={step} a={answers} set={set} bad={!!error} /></div>
        <div className="setup-foot">
          <p id="step-error" className="error" role="alert">{error}</p>
          {unsaved && <p className="help">Your browser is not saving your answers, so they will be lost if you close this page.</p>}
          <button className="btn" type="submit">{editing ? "Save" : index === STEPS.length - 1 ? "See my daily target" : "Continue"}</button>
        </div>
      </form>
    </main>
  );
}
