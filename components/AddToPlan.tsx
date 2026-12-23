"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { DAYS, type Kitchen, fitDish, kitchen, mealName, mealPortions, slotsFor } from "@/lib/plan";
import { type SavedPlan, openPlan, savePlan } from "@/lib/plan-store";
import type { Profile } from "@/lib/profile";
import { allowed, getRecipe } from "@/lib/recipes";
import { Icon } from "./Icon";
import { MacroLine, say } from "./Macros";

export function AddToPlan({ id, profile }: { id: string; profile: Profile | null }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<{ k: Kitchen; plan: SavedPlan } | null>(null);
  const [day, setDay] = useState(0);
  const [meal, setMeal] = useState(0);
  const [note, setNote] = useState("");
  const recipe = getRecipe(id)!;

  if (!profile) return <Link className="btn btn-wide" href="/start">Set up a diet plan to add this</Link>;
  if (!allowed(recipe, profile.diet, profile.avoid)) return <p className="tip">This does not match the food choices you gave us, so it is not used in your diet plan. <Link href="/start?step=food&edit=1">Change food choices</Link></p>;

  const usual = (k: Kitchen, plan: SavedPlan, d: number) => Math.max(0, slotsFor(k.profile, plan.days[d].training).findIndex((s) => s.codes.some((c) => recipe.slots.includes(c))));
  const show = () => {
    const k = kitchen(profile), { plan } = openPlan(k, new Date()), today = (new Date().getDay() + 6) % 7;
    setOpen({ k, plan }); setDay(today); setMeal(usual(k, plan, today)); setNote("");
    ref.current?.showModal();
  };
  const now = open?.plan.days[day];
  const slots = now ? slotsFor(profile, now.training) : [];
  const fit = open && now ? fitDish(open.k, now, meal, id) : null;
  const twice = now?.meals.some((m, i) => i !== meal && m.items[0].id === id);

  const save = () => {
    if (!open || !fit) return;
    const days = open.plan.days.map((d, i) => (i === day ? { ...d, meals: d.meals.map((m, j) => (j === meal ? fit.meal : m)) } : d));
    setNote(savePlan({ ...open.plan, days }) ? `Added to ${DAYS[day]}, ${slots[meal].label.toLowerCase()}.` : "This browser would not save the change.");
    ref.current?.close();
  };

  return (
    <>
      <button type="button" className="btn btn-wide" onClick={show}>Add to my plan</button>
      <p className="added" role="status">{note}{note.startsWith("Added") && <> <Link href="/plan">See my plan</Link></>}</p>
      <dialog ref={ref} className="sheet" aria-labelledby="add-title" onClick={(e) => { if (e.target === e.currentTarget) ref.current?.close(); }}>
        {open && now && fit && (
          <div className="sheet-body">
            <header><h2 id="add-title" className="wide">Add to my plan</h2><button type="button" className="round" aria-label="Close" onClick={() => ref.current?.close()}><Icon name="close" /></button></header>
            <fieldset className="day-pick"><legend>Day</legend><div>
              {DAYS.map((name, i) => <label key={name} className="chip"><input type="radio" name="add-day" checked={day === i} onChange={() => { setDay(i); setMeal(usual(open.k, open.plan, i)); }} /><span aria-hidden="true">{name.slice(0, 3)}</span><span className="sr-only">{name}</span></label>)}
            </div></fieldset>
            <fieldset><legend>Meal to replace</legend>
              {now.meals.map((m, i) => (
                <label key={m.slot} className="swap-row">
                  <input type="radio" name="add-meal" checked={meal === i} onChange={() => setMeal(i)} />
                  <span><strong>{slots[i].label}</strong><small>Now: {mealName(m)}</small></span><i />
                </label>
              ))}
            </fieldset>
            <footer>
            <div className="tip" aria-live="polite">
              <strong>{mealPortions(fit.meal)}</strong><MacroLine m={fit.macros} />
              <small>{Math.abs(fit.change) < 5 ? "Your day stays on target." : `Your day ends ${say(Math.abs(fit.change))} kcal ${fit.change > 0 ? "over" : "under"} target.`}{twice && " This dish is already in another meal that day."}</small>
            </div>
              <button type="button" className="btn btn-wide" onClick={save}>Add to {DAYS[day]}</button>
            </footer>
          </div>
        )}
      </dialog>
    </>
  );
}
