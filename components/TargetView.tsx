"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { GOAL_CHANGE, PROTEIN_PER_KG, calculateTarget } from "@/lib/calculator";
import { type Answers, type Step, loadAnswers, toProfile } from "@/lib/profile";
import { BackupCard } from "./BackupCard";
import { BmiCard } from "./Bmi";
import { useDemo } from "./Demo";
import { Icon } from "./Icon";
import { useSession } from "./Session";

const GOAL = { lose: "Lose fat", recomp: "Lose fat and build muscle", maintain: "Stay the same", build: "Build muscle" };
const DAY = { sitting: "Mostly sitting", light: "Some walking", feet: "On my feet", physical: "Heavy physical work" };
const DIET = { veg: "Pure veg", egg: "Eggetarian", nonveg: "Non-veg" };
const AVOID: Record<string, string> = { peanuts: "peanuts", nuts: "tree nuts", milk: "milk", gluten: "gluten", soya: "soya", mushroom: "mushroom", "onion-garlic": "onion and garlic" };
const say = (n: number) => n.toLocaleString("en-US");

export function TargetView() {
  const router = useRouter();
  const { version } = useSession();
  const demo = useDemo();
  const [answers, setAnswers] = useState<Answers | null>(null);
  useEffect(() => {
    const saved = loadAnswers();
    if (toProfile(saved)) setAnswers(saved);
    else router.replace("/start");
  }, [router, version]);

  const profile = answers && toProfile(answers);
  if (!answers || !profile) return <main className="target" aria-busy="true" />;

  const t = calculateTarget(profile);
  const change = t.kcal - t.maintenance;
  const percent = Math.abs(GOAL_CHANGE[profile.goal] * 100);
  const without = profile.avoid.map((x) => AVOID[x] ?? x).join(", ");
  const list: [Step, string, string][] = [
    ["goal", "Goal", GOAL[profile.goal]],
    ["weight", "Weight", `${answers.weight} ${answers.weightUnit}`],
    ["height", "Height", answers.heightUnit === "cm" ? `${answers.cm} cm` : `${answers.feet} ft ${answers.inches || 0} in`],
    ["age", "Age", `${profile.age}`],
    ["sex", "Sex", profile.sex === "male" ? "Male" : "Female"],
    ["activity", "Normal day", DAY[profile.activity]],
    ["gym", "Training", profile.gymDays ? `${profile.gymDays} ${profile.gymDays === 1 ? "day" : "days"} a week, ${profile.gymTime}` : "None"],
    ["food", "Food", `${DIET[profile.diet]}${without ? `, no ${without}` : ""}${profile.whey ? ", with whey" : ""}`],
  ];

  return (
    <main className="target">
      <div className="target-grid">
        <section>
          <h1 className="wide">Your daily target</h1>
          <p className="target-kcal"><b className="wide">{say(t.kcal)}</b> kcal a day</p>

          {t.adjusted === "underweight" && <p className="notice">Your weight is low for your height, so we kept you at maintenance instead of cutting calories. Please talk to a doctor before trying to lose weight.</p>}
          {t.adjusted === "minimum" && <p className="notice">Your goal would go below the lowest amount we suggest, so we stopped at {say(t.kcal)} kcal.</p>}

          <dl className="sums">
            <div><dt>Maintenance</dt><dd>{say(t.maintenance)} kcal</dd></div>
            <div><dt>{GOAL[profile.goal]}{!t.adjusted && percent > 0 && `, ${percent}% ${change < 0 ? "less" : "more"}`}</dt><dd>{change === 0 ? "No change" : `${say(Math.abs(change))} kcal ${change < 0 ? "less" : "more"}`}</dd></div>
          </dl>
          <dl className="macro-cards">
            <div><dt style={{ color: "var(--yellow)" }}>Protein</dt><dd>{t.protein} g</dd></div>
            <div><dt style={{ color: "var(--teal)" }}>Carbs</dt><dd>{t.carbs} g</dd></div>
            <div><dt style={{ color: "var(--purple)" }}>Fat</dt><dd>{t.fat} g</dd></div>
          </dl>
          <Link className="btn" href="/plan">See my diet plan</Link>
          <div className="bmi-slot"><BmiCard kg={profile.weightKg} cm={profile.heightCm} unit={answers.weightUnit} /></div>
        </section>

        <section>
          <h2>Your answers</h2>
          <ul className="answers">
            {list.map(([step, name, value]) => (
              <li key={step}><Link href={`/start?step=${step}&edit=1`}><span>{name}</span><b>{value}</b><Icon name="edit" size={19} /><span className="sr-only">Change</span></Link></li>
            ))}
          </ul>
          <details>
            <summary>How we worked this out</summary>
            <p>At rest your body uses about {say(t.resting)} kcal a day. This comes from the Mifflin-St Jeor formula, which uses your sex, age, height and weight.</p>
            <p>We multiply that by {t.factor.toFixed(2)} for your normal day and training, which gives your maintenance calories. Then we adjust for your goal.</p>
            <p>Protein is about {PROTEIN_PER_KG} g for each kg of body weight, with a limit for higher body weights. Fat is a quarter of your calories, and carbs make up the rest.</p>
            <p>Real needs vary from person to person. Weigh yourself for two or three weeks, and if nothing changes the way you want, adjust by 100 to 200 kcal.</p>
          </details>
          <p className="small">This is an estimate, not medical advice. If you are pregnant or breastfeeding, have a health condition, or have had an eating disorder, ask a doctor before changing your diet.</p>
          {!demo && <BackupCard />}
        </section>
      </div>
    </main>
  );
}
