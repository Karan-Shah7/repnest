"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { DAYS, type Meal, buildDay, dayMacros, kitchen, mealMacros, mealName, mealPortions, slotsFor } from "@/lib/plan";
import { loadMine } from "@/lib/my-recipes";
import { type SavedPlan, newPlan, openPlan, savePlan } from "@/lib/plan-store";
import { type Entry, type FoodLog, asBefore, asChange, ateMeal, changeId, eatenOn, fromPlan, loadFood, putFood, withChange } from "@/lib/food-log";
import { type Profile, loadAnswers, toProfile } from "@/lib/profile";
import { getRecipe, getSide, recipeHref } from "@/lib/recipes";
import { dateKey } from "@/lib/workout";
import { DishArt } from "./DishArt";
import { GuideCard } from "./GuideLink";
import { Icon } from "./Icon";
import { MacroLine, say } from "./Macros";
import { PlanTabs } from "./PlanTabs";
import { useSession } from "./Session";
import { SwapSheet, mealArt } from "./SwapSheet";

const DIET = { veg: "Pure veg", egg: "Eggetarian", nonveg: "Non-veg" };

export function PlanView() {
  const router = useRouter();
  const { version, day: calendarDay } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [plan, setPlan] = useState<SavedPlan | null>(null);
  const [before, setBefore] = useState<{ plan: SavedPlan | null; what: string; food?: { date: string; entries: Entry[] } } | null>(null);
  const [follows, setFollows] = useState(false);
  const [dates, setDates] = useState<Date[]>([]);
  const [food, setFood] = useState<FoodLog>({});
  const [today, setToday] = useState(0);
  const [day, setDay] = useState(0);
  const opened = useRef("");
  const [swapping, setSwapping] = useState<number | null>(null);
  const [saved, setSaved] = useState(true);
  const k = useMemo(() => profile && kitchen(profile), [profile]);

  useEffect(() => {
    const p = toProfile(loadAnswers());
    if (!p) { router.replace("/start"); return; }
    const now = new Date();
    const index = (now.getDay() + 6) % 7;
    setDates(DAYS.map((_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - index + i)));
    setFood(loadFood());
    setToday(index);
    if (opened.current !== now.toDateString()) setDay(index);
    opened.current = now.toDateString();
    loadMine();
    const cook = kitchen(p);
    const { plan: mine, changed, follows } = openPlan(cook, now);
    setFollows(follows);
    if (changed.length) setBefore({ plan: null, what: `${new Intl.ListFormat("en-GB").format(changed.map((i) => DAYS[i]))} now ${changed.length === 1 ? "matches" : "match"} your workout plan.` });
    setSaved(savePlan(mine));
    setProfile(p);
    setPlan(mine);
  }, [router, version, calendarDay]);

  if (!k || !plan || !profile) return <main className="app" aria-busy="true"><h1 className="wide">Diet plan</h1></main>;

  const date = dateKey(dates[day]), eaten = day <= today ? eatenOn(food, date) : [];
  // A change accepted in the food log counts for that date only.
  const { day: now, changed } = withChange(k, plan.days[day], food, date);
  const put = (entry: Entry, what: string) => {
    const { log, result } = putFood([entry], date);
    if (result === "saved") setFood(log);
    setBefore(result === "saved" ? { plan: null, what, food: { date, entries: [asBefore(food, date, entry.id)] } } : { plan: null, what: "This browser would not save this. Check that storage is not blocked or full." });
  };
  const change = (next: SavedPlan, what: string) => { setBefore({ plan, what }); setPlan(next); setSaved(savePlan(next)); };
  const setMeal = (index: number, meal: Meal) => changed ? put(asChange(plan.days[day], food, date, [meal]), `Swapped to ${mealName(meal)} for today.`) : change(
    { ...plan, days: plan.days.map((d, i) => (i === day ? { ...d, meals: d.meals.map((m, j) => (j === index ? meal : m)) } : d)) }, `Swapped to ${mealName(meal)}.`);
  const setTraining = (on: boolean) => change(
    { ...plan, days: plan.days.map((d, i) => (i === day ? buildDay(k, on, plan.days.filter((_, j) => j !== day), plan.seed * 1009 + day * 131 + (on ? 7 : 11)) : d)) },
    `${DAYS[day]} is now a ${on ? "training" : "rest"} day, with new meals.`);

  const eat = (meal: Meal, label: string) => {
    const list = fromPlan(k, meal, date), { log, result } = putFood(list, date);
    if (result === "saved") setFood(log);
    setBefore(result === "saved"
      ? { plan: null, what: `${label} added to your food log.`, food: { date, entries: list.map((e) => ({ kind: "gone", id: e.id, at: 0 })) } }
      : { plan: null, what: result === "full" ? "The food log for these days is full. Delete something in it first." : "This browser would not save this. Check that storage is not blocked or full." });
  };
  const undo = () => {
    if (before?.plan) { setPlan(before.plan); setSaved(savePlan(before.plan)); }
    if (before?.food) { const { log, result } = putFood(before.food.entries, before.food.date); if (result === "saved") setFood(log); }
    setBefore(null);
  };

  const t = k.target;
  const slots = slotsFor(profile, now.training);
  const total = dayMacros(k, now);
  const short = t.protein - total.protein;
  const sides = [...new Set(now.meals.flatMap((m) => m.items.map((i) => i.id)))].map(getSide).filter((s) => s?.note);
  const richest = (["whey", "soya", "tofu", "chicken", "egg", "hung", "dal"] as const).filter((id) => k.extras.has(id)).slice(0, 2).map((id) => getSide(`side:${id}`)!.name);
  const macros = [["Protein", total.protein, t.protein, "--yellow"], ["Carbs", total.carbs, t.carbs, "--teal"], ["Fat", total.fat, t.fat, "--purple"]] as const;

  return (
    <main className="app">
      <header className="app-head">
        <h1 className="wide">Diet plan</h1>
        <Link className="btn btn-line btn-small" href="/start?step=food&edit=1" aria-label={`${DIET[profile.diet]}, change food choices`}>{DIET[profile.diet]}</Link>
      </header>

      <PlanTabs />
      <GuideCard />
      <div className="week-strip" role="group" aria-label="Day of the week">
        {DAYS.map((name, i) => (
          <button key={name} type="button" aria-pressed={i === day} aria-label={`${name}${i === today ? ", today" : ""}, ${plan.days[i].training ? "training" : "rest"} day`} className={i === today ? "is-today" : ""} onClick={() => setDay(i)}>
            {name.slice(0, 3)}<b>{dates[i]?.getDate()}</b>
          </button>
        ))}
      </div>

      <div className="plan-grid">
        <section className="day-total" aria-label={`${DAYS[day]} totals`}>
          <h2>{DAYS[day]}</h2>
          <p className="day-kcal"><b className="wide">{say(total.kcal)}</b> kcal planned, target {say(t.kcal)}</p>
          <dl className="bars">
            {macros.map(([name, value, goal, color]) => (
              <div key={name}><dt style={{ color: `var(${color})` }}>{name}</dt><dd><b>{say(value)}</b> of {goal} g<i><i style={{ width: `${Math.min(100, (value / goal) * 100)}%`, background: `var(${color})` }} /></i></dd></div>
            ))}
          </dl>
          {changed && <div className="tip suggest"><p><strong>Changed to fit what you ate</strong>This is for {day === today ? "today" : "this date"} only. Your usual {DAYS[day]} stays the same.</p>
            {day === today && <div><button type="button" className="btn btn-line btn-small" onClick={() => put({ kind: "gone", id: changeId(date), at: 0 }, "Back to your plan.")}>Go back to my plan</button></div>}</div>}
          {!changed && short > t.protein * 0.1 && <p className="tip">This day is about {say(short)} g short on protein, which is hard to avoid with your calories and food choices.{richest.length > 0 && ` An extra portion of ${richest.join(" or ")} would help.`}</p>}
          {follows ? (
            <p className="tip"><strong>{now.training ? "Training day" : "Rest day"}</strong>{now.training && profile.gymTime ? "With food before and after your workout. " : ""}This follows your <Link href="/workout">workout plan</Link>.</p>
          ) : profile.gymTime && (
            <label className="switch train"><span><strong>Training day</strong><small>Adds food before and after your workout</small></span>
              <input type="checkbox" checked={now.training} onChange={(e) => setTraining(e.target.checked)} /><i />
            </label>
          )}
        </section>

        <section aria-label={`${DAYS[day]} meals`}>
          <ul className="meals">
            {now.meals.map((meal, i) => {
              const main = getRecipe(meal.items[0].id);
              const body = <><DishArt art={mealArt(meal)} /><span><small>{slots[i].label}, {slots[i].time}</small><strong>{mealName(meal)}</strong><small>{mealPortions(meal)}</small><MacroLine m={mealMacros(k, meal)} />{main && <small className="how"><Icon name="book" size={16} />See recipe</small>}</span></>;
              return (
                <li key={meal.slot}>
                  {main ? <Link className="meal" href={recipeHref(main.id, meal.items[0].n)}>{body}</Link> : <div className="meal">{body}</div>}
                  <button type="button" className="round" aria-label={`Swap ${slots[i].label.toLowerCase()}`} onClick={() => setSwapping(i)}><Icon name="swap" /></button>
                  {day <= today && (ateMeal(eaten, meal.slot)
                    ? <Link className="ate" href={`/plan/log?date=${date}`}><Icon name="check" size={18} stroke={2.6} />Eaten, see food log</Link>
                    : <button type="button" className="ate" aria-label={`I ate this: ${slots[i].label.toLowerCase()}`} onClick={() => eat(meal, slots[i].label)}>I ate this</button>)}
                </li>
              );
            })}
          </ul>
          {sides.length > 0 && (
            <details className="side-notes"><summary>How big are the side portions?</summary>
              <dl>{sides.map((s) => <div key={s!.id}><dt>{s!.name.charAt(0).toUpperCase() + s!.name.slice(1)}</dt><dd>{s!.note}</dd></div>)}</dl>
            </details>
          )}
          <button type="button" className="btn btn-line btn-wide" onClick={() => change(newPlan(k, plan.seed + 1, plan.days.map((d) => d.training)), "Here is a different week.")}>Make a different week</button>
          <Link className="btn btn-line btn-wide my-link" href="/recipes?show=mine">My recipes</Link>
          <p className="small">Calories and macros are estimates worked out from ingredients. If you have a food allergy, check every ingredient and label yourself.</p>
          {!saved && <p className="error">This browser is not letting us save, so your plan will be lost when you close the page.</p>}
        </section>
      </div>

      <div className="toast-slot" role="status">
        {before && <p className="toast"><span>{before.what}</span>{(before.plan || before.food) && <button type="button" onClick={undo}>Undo</button>}<button type="button" aria-label="Dismiss" onClick={() => setBefore(null)}><Icon name="close" size={20} /></button></p>}
      </div>
      {swapping !== null && now.meals[swapping] && (
        <SwapSheet kitchen={changed ? { ...k, target: { ...t, ...total } } : k} days={changed ? plan.days.map((d, i) => (i === day ? now : d)) : plan.days} day={day} meal={swapping} label={slots[swapping].label} onUse={(m) => setMeal(swapping, m)} onClose={() => setSwapping(null)} />
      )}
    </main>
  );
}
